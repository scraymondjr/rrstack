"""Incremental ingest. A second run of the same file does not duplicate rows.

The byte offset of the last complete line is stored on the session. A trailing
partial line is left for the next run. If the first line changes, or the file
shrinks, that session is deleted and the file is read from the start.
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path

import sqlite3

from agent_history.claude import parse_claude_lines
from agent_history.codex import parse_codex_lines
from agent_history.events import (
    ActionEnd,
    ActionStart,
    Line,
    Message,
    ParseContext,
    Usage,
    parse_ts,
    utc_now,
)
from agent_history.redact import redact

MAX_FIELD_CHARS = 200_000


@dataclass
class Source:
    harness: str
    path: Path
    slug: str | None
    is_subagent: bool = False
    parent_external_id: str | None = None
    agent_id: str | None = None
    agent_type: str | None = None
    meta_model: str | None = None


def discover_claude(root: Path) -> list[Source]:
    projects = root / "projects"
    if not projects.is_dir():
        return []
    found: list[Source] = []
    for project in sorted(path for path in projects.iterdir() if path.is_dir()):
        for child in sorted(project.iterdir(), key=lambda item: item.name):
            if child.is_file() and child.suffix == ".jsonl":
                found.append(Source(harness="claude-code", path=child, slug=project.name))
                continue
            subagents = child / "subagents"
            if not child.is_dir() or not subagents.is_dir():
                continue
            for transcript in sorted(subagents.rglob("*.jsonl")):
                if not transcript.is_file():
                    continue
                stem = transcript.stem
                agent_id = stem[len("agent-") :] if stem.startswith("agent-") else stem
                meta = _read_meta(transcript)
                model = meta.get("model") if isinstance(meta.get("model"), str) else None
                agent_type = meta.get("agentType") or meta.get("agent_type")
                found.append(
                    Source(
                        harness="claude-code",
                        path=transcript,
                        slug=project.name,
                        is_subagent=True,
                        parent_external_id=child.name,
                        agent_id=agent_id,
                        agent_type=agent_type if isinstance(agent_type, str) else None,
                        meta_model=model,
                    )
                )
    return found


def discover_codex(root: Path) -> list[Source]:
    found: list[Source] = []
    for folder in ("sessions", "archived_sessions"):
        base = root / folder
        if not base.is_dir():
            continue
        for transcript in sorted(base.rglob("rollout-*.jsonl")):
            if transcript.is_file():
                found.append(Source(harness="codex", path=transcript, slug=None))
    return found


def ingest_sources(
    conn: sqlite3.Connection,
    sources: list[Source],
    *,
    omit_outputs: bool = False,
    max_chars: int = MAX_FIELD_CHARS,
    limit_root: Path | None = None,
    rebuild: bool = False,
) -> dict:
    warnings: list[str] = []
    files_seen = 0
    files_ingested = 0
    files_unchanged = 0
    files_skipped = 0
    for source in sources:
        files_seen += 1
        try:
            outcome, file_warnings = ingest_file(
                conn,
                source,
                omit_outputs=omit_outputs,
                max_chars=max_chars,
                limit_root=limit_root,
                rebuild=rebuild,
            )
            conn.commit()
        except Exception as exc:
            conn.rollback()
            warnings.append(f"{source.path}: {exc}")
            continue
        warnings.extend(file_warnings)
        if outcome == "ingested":
            files_ingested += 1
        elif outcome == "unchanged":
            files_unchanged += 1
        else:
            files_skipped += 1
    link_parents(conn)
    conn.commit()
    counts = _counts(conn)
    return {
        "files_seen": files_seen,
        "files_ingested": files_ingested,
        "files_unchanged": files_unchanged,
        "files_skipped": files_skipped,
        "warnings": warnings[:20],
        **counts,
    }


def ingest_file(
    conn: sqlite3.Connection,
    source: Source,
    *,
    omit_outputs: bool,
    max_chars: int,
    limit_root: Path | None,
    rebuild: bool,
) -> tuple[str, list[str]]:
    path = source.path.resolve()
    if not path.is_file() or path.stat().st_size == 0:
        return "skipped", []
    prefix = _prefix_hash(path)
    row = conn.execute("SELECT * FROM sessions WHERE source_path = ?", (str(path),)).fetchone()
    size = path.stat().st_size
    need_rebuild = rebuild or row is None or row["source_prefix_hash"] != prefix or size < int(row["source_offset"])
    if row is not None and not need_rebuild:
        start = int(row["source_offset"])
        lines, new_offset = _read_lines(path, start)
        if not lines:
            return "unchanged", []
        ctx = _context_from_row(row)
    else:
        lines, new_offset = _read_lines(path, 0)
        ctx = ParseContext()

    if source.harness == "codex":
        ctx, events, warnings = parse_codex_lines(lines, ctx)
    else:
        ctx, events, warnings = parse_claude_lines(lines, ctx)
    if source.meta_model and not ctx.model:
        ctx.model = source.meta_model
    if source.agent_type:
        ctx.agent_type = source.agent_type

    if row is None and limit_root is not None and not _in_root(ctx.cwd, limit_root):
        return "skipped", warnings
    if not events and ctx.external_id is None and ctx.title is None:
        return "skipped", warnings

    if need_rebuild and row is not None:
        conn.execute("DELETE FROM sessions WHERE id = ?", (row["id"],))
        row = None

    external_id, parent_external_id = _identity(ctx, source)
    project_id = _upsert_project(conn, _project_path(ctx, source), source.slug)
    session_id = _upsert_session(
        conn,
        project_id=project_id,
        source=source,
        ctx=ctx,
        external_id=external_id,
        parent_external_id=parent_external_id,
        source_path=str(path),
        source_offset=new_offset,
        prefix_hash=prefix,
    )
    for event in events:
        if isinstance(event, Message):
            _apply_message(conn, session_id, event, max_chars)
        elif isinstance(event, ActionStart):
            _apply_action_start(conn, session_id, event, max_chars)
        elif isinstance(event, ActionEnd):
            _apply_action_end(conn, session_id, event, max_chars, omit_outputs)
        elif isinstance(event, Usage):
            _apply_usage(conn, session_id, event)
    _suppress_duplicate_codex_usage(conn, session_id)
    return "ingested", warnings


def link_parents(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        UPDATE sessions
        SET parent_session_id = (
            SELECT p.id FROM sessions AS p
            WHERE p.external_id = sessions.parent_external_id
              AND p.is_subagent = 0
            ORDER BY p.id
            LIMIT 1
        )
        WHERE parent_external_id IS NOT NULL
        """
    )


def _read_meta(path: Path) -> dict:
    meta_path = path.with_suffix(".meta.json")
    if not meta_path.is_file():
        return {}
    try:
        data = json.loads(meta_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    return data if isinstance(data, dict) else {}


def _prefix_hash(path: Path) -> str:
    with path.open("rb") as handle:
        first = handle.readline()
    return hashlib.sha256(first).hexdigest()


def _read_lines(path: Path, start: int) -> tuple[list[Line], int]:
    data = path.read_bytes()
    if start < 0 or start > len(data):
        start = 0
    lines: list[Line] = []
    index = start
    while index < len(data):
        newline = data.find(b"\n", index)
        if newline == -1:
            tail = data[index:]
            try:
                json.loads(tail.decode("utf-8"))
            except (json.JSONDecodeError, UnicodeDecodeError):
                return lines, index
            lines.append(Line(index, tail.decode("utf-8", "replace")))
            return lines, len(data)
        raw = data[index:newline]
        lines.append(Line(index, raw.decode("utf-8", "replace")))
        index = newline + 1
    return lines, index


def _context_from_row(row: sqlite3.Row) -> ParseContext:
    return ParseContext(
        external_id=row["external_id"],
        cwd=row["cwd"],
        git_branch=row["git_branch"],
        model=row["model"],
        harness_version=row["harness_version"],
        title=row["title"],
        started_at=row["started_at"],
        ended_at=row["ended_at"],
        agent_type=row["agent_type"],
    )


def _in_root(cwd: str | None, root: Path) -> bool:
    if not cwd:
        return False
    try:
        Path(cwd).expanduser().resolve().relative_to(root.expanduser().resolve())
        return True
    except ValueError:
        return False


def _project_path(ctx: ParseContext, source: Source) -> str:
    if ctx.cwd:
        return ctx.cwd
    if source.slug:
        return f"claude-project:{source.slug}"
    return f"unknown:{source.path.stem}"


def _identity(ctx: ParseContext, source: Source) -> tuple[str, str | None]:
    external = ctx.external_id
    parent = source.parent_external_id
    if source.is_subagent:
        if parent and (not external or external == parent):
            external = f"{parent}:{source.agent_id or 'subagent'}"
        elif not external:
            external = source.agent_id or source.path.stem
    if not external:
        external = source.path.stem
    return external, parent if source.is_subagent else None


def _upsert_project(conn: sqlite3.Connection, path: str, slug: str | None) -> int:
    conn.execute(
        """
        INSERT INTO projects(path, slug, created_at) VALUES (?, ?, ?)
        ON CONFLICT(path) DO UPDATE SET slug = COALESCE(projects.slug, excluded.slug)
        """,
        (path, slug, utc_now()),
    )
    row = conn.execute("SELECT id FROM projects WHERE path = ?", (path,)).fetchone()
    return int(row["id"])


def _upsert_session(
    conn: sqlite3.Connection,
    *,
    project_id: int,
    source: Source,
    ctx: ParseContext,
    external_id: str,
    parent_external_id: str | None,
    source_path: str,
    source_offset: int,
    prefix_hash: str,
) -> int:
    title = _clip(ctx.title, 200)
    now = utc_now()
    conn.execute(
        """
        INSERT INTO sessions (
            project_id, harness, external_id, parent_external_id, agent_id, agent_type,
            is_subagent, title, cwd, git_branch, model, harness_version, started_at,
            ended_at, source_path, source_offset, source_prefix_hash, ingested_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(source_path) DO UPDATE SET
            project_id = excluded.project_id,
            harness = excluded.harness,
            external_id = excluded.external_id,
            parent_external_id = excluded.parent_external_id,
            agent_id = excluded.agent_id,
            agent_type = COALESCE(excluded.agent_type, sessions.agent_type),
            is_subagent = excluded.is_subagent,
            title = COALESCE(excluded.title, sessions.title),
            cwd = COALESCE(excluded.cwd, sessions.cwd),
            git_branch = COALESCE(excluded.git_branch, sessions.git_branch),
            model = COALESCE(excluded.model, sessions.model),
            harness_version = COALESCE(excluded.harness_version, sessions.harness_version),
            started_at = CASE
                WHEN sessions.started_at IS NULL THEN excluded.started_at
                WHEN excluded.started_at IS NULL THEN sessions.started_at
                WHEN excluded.started_at < sessions.started_at THEN excluded.started_at
                ELSE sessions.started_at
            END,
            ended_at = CASE
                WHEN excluded.ended_at IS NULL THEN sessions.ended_at
                WHEN sessions.ended_at IS NULL THEN excluded.ended_at
                WHEN excluded.ended_at > sessions.ended_at THEN excluded.ended_at
                ELSE sessions.ended_at
            END,
            source_offset = excluded.source_offset,
            source_prefix_hash = excluded.source_prefix_hash,
            ingested_at = excluded.ingested_at
        """,
        (
            project_id,
            source.harness,
            external_id,
            parent_external_id,
            source.agent_id,
            ctx.agent_type,
            1 if source.is_subagent else 0,
            title,
            ctx.cwd,
            ctx.git_branch,
            ctx.model,
            ctx.harness_version,
            ctx.started_at,
            ctx.ended_at,
            source_path,
            source_offset,
            prefix_hash,
            now,
        ),
    )
    row = conn.execute("SELECT id FROM sessions WHERE source_path = ?", (source_path,)).fetchone()
    return int(row["id"])


def _apply_message(conn: sqlite3.Connection, session_id: int, event: Message, max_chars: int) -> None:
    text = _clip(event.text, max_chars)
    row = conn.execute(
        "SELECT id, ordinal, text FROM messages WHERE session_id = ? AND external_id = ?",
        (session_id, event.external_id),
    ).fetchone()
    if row is None:
        conn.execute(
            """
            INSERT INTO messages (
                session_id, external_id, parent_external_id, ordinal, block_index,
                role, kind, turn_id, model, text, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                session_id,
                event.external_id,
                event.parent_external_id,
                event.ordinal,
                event.block_index,
                event.role,
                event.kind,
                event.turn_id,
                event.model,
                text,
                event.timestamp,
            ),
        )
        return
    kept = text
    if row["text"] and kept is not None and len(kept) < len(row["text"]):
        kept = row["text"]
    ordinal = event.ordinal if row["ordinal"] is None else min(int(row["ordinal"]), event.ordinal)
    conn.execute(
        "UPDATE messages SET text = ?, ordinal = ?, timestamp = COALESCE(timestamp, ?) WHERE id = ?",
        (kept, ordinal, event.timestamp, row["id"]),
    )


def _apply_action_start(conn: sqlite3.Connection, session_id: int, event: ActionStart, max_chars: int) -> None:
    command = _clip(event.command, max_chars)
    payload = _clip(event.input_text, max_chars)
    row = conn.execute(
        "SELECT * FROM actions WHERE session_id = ? AND external_id = ?",
        (session_id, event.external_id),
    ).fetchone()
    if row is None:
        conn.execute(
            """
            INSERT INTO actions (
                session_id, external_id, ordinal, block_index, tool, command, input,
                output, is_error, exit_code, started_at, ended_at, duration_ms
            ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 0, NULL, ?, NULL, NULL)
            """,
            (
                session_id,
                event.external_id,
                event.ordinal,
                event.block_index,
                event.tool,
                command,
                payload,
                event.started_at,
            ),
        )
        return
    ordinal = min(int(row["ordinal"]), event.ordinal)
    tool = event.tool if event.tool and event.tool != "unknown" else row["tool"]
    conn.execute(
        """
        UPDATE actions
        SET ordinal = ?, tool = ?, command = COALESCE(?, command), input = COALESCE(?, input),
            started_at = COALESCE(started_at, ?)
        WHERE id = ?
        """,
        (ordinal, tool, command, payload, event.started_at, row["id"]),
    )


def _apply_action_end(
    conn: sqlite3.Connection,
    session_id: int,
    event: ActionEnd,
    max_chars: int,
    omit_outputs: bool,
) -> None:
    output = None if omit_outputs else _clip(event.output_text, max_chars)
    row = conn.execute(
        "SELECT * FROM actions WHERE session_id = ? AND external_id = ?",
        (session_id, event.external_id),
    ).fetchone()
    if row is None:
        conn.execute(
            """
            INSERT INTO actions (
                session_id, external_id, ordinal, block_index, tool, command, input,
                output, is_error, exit_code, started_at, ended_at, duration_ms
            ) VALUES (?, ?, ?, 0, 'unknown', NULL, NULL, ?, ?, ?, NULL, ?, NULL)
            """,
            (
                session_id,
                event.external_id,
                event.ordinal,
                output,
                1 if event.is_error else 0,
                event.exit_code,
                event.ended_at,
            ),
        )
        return
    duration = duration_ms(row["started_at"], event.ended_at)
    conn.execute(
        """
        UPDATE actions
        SET output = ?, is_error = ?, exit_code = ?, ended_at = COALESCE(?, ended_at),
            duration_ms = ?
        WHERE id = ?
        """,
        (
            output,
            1 if event.is_error else 0,
            event.exit_code,
            event.ended_at,
            duration,
            row["id"],
        ),
    )


def _apply_usage(conn: sqlite3.Connection, session_id: int, event: Usage) -> None:
    conn.execute(
        """
        INSERT INTO usage_events (
            session_id, external_id, model, input_tokens, output_tokens,
            cache_read_tokens, cache_write_tokens, cache_write_1h_tokens, timestamp
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(session_id, external_id) DO UPDATE SET
            model = excluded.model,
            input_tokens = excluded.input_tokens,
            output_tokens = excluded.output_tokens,
            cache_read_tokens = excluded.cache_read_tokens,
            cache_write_tokens = excluded.cache_write_tokens,
            cache_write_1h_tokens = excluded.cache_write_1h_tokens,
            timestamp = excluded.timestamp
        """,
        (
            session_id,
            event.external_id,
            event.model,
            event.input_tokens,
            event.output_tokens,
            event.cache_read_tokens,
            event.cache_write_tokens,
            event.cache_write_1h_tokens,
            event.timestamp,
        ),
    )


def _suppress_duplicate_codex_usage(conn: sqlite3.Connection, session_id: int) -> None:
    has_record = conn.execute(
        "SELECT 1 FROM usage_events WHERE session_id = ? AND external_id LIKE 'record:%' LIMIT 1",
        (session_id,),
    ).fetchone()
    if has_record:
        conn.execute(
            "DELETE FROM usage_events WHERE session_id = ? AND external_id LIKE 'token:%'",
            (session_id,),
        )


def _clip(text: str | None, limit: int) -> str | None:
    if text is None:
        return None
    cleaned = redact(text)
    marker = "\n[truncated]"
    if limit > 0 and len(cleaned) > limit:
        keep = max(0, limit - len(marker))
        return cleaned[:keep] + marker
    return cleaned


def _counts(conn: sqlite3.Connection) -> dict[str, int]:
    def count(table: str) -> int:
        row = conn.execute(f"SELECT COUNT(*) AS n FROM {table}").fetchone()
        return int(row["n"])

    return {
        "sessions": count("sessions"),
        "messages": count("messages"),
        "actions": count("actions"),
        "usage_events": count("usage_events"),
    }


def duration_ms(start: str | None, end: str | None) -> int | None:
    started = parse_ts(start) if start else None
    ended = parse_ts(end) if end else None
    if started is None or ended is None:
        return None
    millis = int((ended - started).total_seconds() * 1000)
    if millis < 0:
        return None
    return millis
