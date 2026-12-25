"""Read-only questions over an ingested database, plus scope, prune, and SQL."""

from __future__ import annotations

import re
import sqlite3
from collections import defaultdict
from dataclasses import dataclass
from datetime import timedelta
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from urllib.parse import quote

from agent_history.events import canon_ts, parse_ts, utc_now
from agent_history.normalize import normalize_command
from agent_history.prices import TokenTotals, cost_of, load_prices

LOOP_MIN = 4
TOKEN_MULTIPLE = 5
TOKEN_FLOOR = 50_000
TURN_MULTIPLE = 4
TURN_FLOOR = 40
MIN_SESSIONS = 3
MIN_DAYS = 2
SCOPE_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$")
_AGE = re.compile(r"^(\d+)([hwd])$")
_READ_SQL = re.compile(r"(?is)^(select|with|explain)\b")


@dataclass
class Filters:
    scope: str | None = None
    project: str | None = None
    since: str | None = None
    until: str | None = None
    session: str | None = None
    include_subagents: bool = True


def money(value: Decimal | None) -> str | None:
    if value is None:
        return None
    quantized = value.quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
    return format(quantized, "f")


def list_sessions(conn: sqlite3.Connection, filters: Filters, prices: list, *, limit: int = 50) -> dict:
    cutoff = _cutoff(conn, filters.scope)
    rows = _sessions(conn, filters)
    prompts = _prompt_counts(conn, cutoff)
    action_counts = _action_counts(conn, cutoff)
    costs = _cost_by_session(conn, filters, prices)
    items = []
    for row in rows:
        cost = costs.get(row["id"])
        items.append(
            {
                "id": row["id"],
                "session": row["external_id"],
                "harness": row["harness"],
                "project": row["project"],
                "model": row["model"],
                "started_at": row["started_at"],
                "ended_at": row["ended_at"],
                "title": row["title"],
                "is_subagent": bool(row["is_subagent"]),
                "agent_id": row["agent_id"],
                "prompts": prompts.get(row["id"], 0),
                "actions": action_counts.get(row["id"], 0),
                "tokens": 0 if cost is None else cost["tokens"],
                "usd": None if cost is None else cost["usd"],
                "priced": True if cost is None else cost["priced"],
            }
        )
    items.sort(key=lambda item: item["started_at"] or "", reverse=True)
    return {"sessions": items[:limit], "count": len(items)}


def summary(conn: sqlite3.Connection, token: str, prices: list, *, scope: str | None = None) -> dict:
    row = find_session(conn, token)
    _require_scope_member(conn, row, scope)
    filters = Filters(scope=scope, session=row["external_id"])
    listed = list_sessions(conn, filters, prices, limit=5)["sessions"]
    item = next(entry for entry in listed if entry["session"] == row["external_id"])
    cutoff = _cutoff(conn, scope)
    tools = conn.execute(
        f"""
        SELECT a.tool AS tool, COUNT(*) AS n, SUM(a.is_error) AS errors
        FROM actions AS a
        WHERE a.session_id = ? AND {_event_sql("a.started_at")}
        GROUP BY a.tool
        ORDER BY n DESC, a.tool
        """,
        [row["id"], *(_event_params(cutoff))],
    ).fetchall()
    item["top_tools"] = [
        {"tool": tool["tool"], "count": tool["n"], "errors": tool["errors"] or 0} for tool in tools
    ]
    item["git_branch"] = row["git_branch"]
    item["source_path"] = row["source_path"]
    item["parent_session_id"] = row["parent_session_id"]
    return item


def timeline(conn: sqlite3.Connection, token: str, *, scope: str | None = None) -> dict:
    row = find_session(conn, token)
    _require_scope_member(conn, row, scope)
    cutoff = _cutoff(conn, scope)
    messages = conn.execute(
        f"""
        SELECT ordinal, block_index, role, kind, text, timestamp
        FROM messages
        WHERE session_id = ? AND {_event_sql("timestamp")}
        ORDER BY ordinal, block_index
        """,
        [row["id"], *_event_params(cutoff)],
    ).fetchall()
    actions = conn.execute(
        f"""
        SELECT id, ordinal, block_index, tool, command, is_error, exit_code,
               started_at, duration_ms
        FROM actions
        WHERE session_id = ? AND {_event_sql("started_at")}
        ORDER BY ordinal, block_index
        """,
        [row["id"], *_event_params(cutoff)],
    ).fetchall()
    events = [
        {
            "kind": "message",
            "ordinal": item["ordinal"],
            "block_index": item["block_index"],
            "timestamp": item["timestamp"],
            "role": item["role"],
            "message_kind": item["kind"],
            "text": item["text"],
        }
        for item in messages
    ]
    events.extend(
        {
            "kind": "action",
            "id": item["id"],
            "ordinal": item["ordinal"],
            "block_index": item["block_index"],
            "timestamp": item["started_at"],
            "tool": item["tool"],
            "command": item["command"],
            "is_error": bool(item["is_error"]),
            "exit_code": item["exit_code"],
            "duration_ms": item["duration_ms"],
        }
        for item in actions
    )
    events.sort(key=lambda item: (item["ordinal"], item["block_index"], item["kind"] != "message"))
    return {"session": row["external_id"], "events": events}


def search_actions(
    conn: sqlite3.Connection,
    filters: Filters,
    *,
    search: str | None = None,
    tool: str | None = None,
    command: str | None = None,
    errors_only: bool = False,
    limit: int = 50,
) -> dict:
    cutoff = _cutoff(conn, filters.scope)
    where, params = _session_clause(filters)
    event_sql, event_params = _event_clause("a.started_at", cutoff)
    extra = [event_sql]
    extra_params = list(event_params)
    if tool:
        extra.append("LOWER(a.tool) = LOWER(?)")
        extra_params.append(tool)
    if command:
        extra.append("IFNULL(a.command, '') LIKE ? ESCAPE '\\'")
        extra_params.append("%" + _escape_like(command) + "%")
    if search:
        extra.append(
            "(a.tool LIKE ? ESCAPE '\\' OR IFNULL(a.command, '') LIKE ? ESCAPE '\\' "
            "OR IFNULL(a.input, '') LIKE ? ESCAPE '\\' OR IFNULL(a.output, '') LIKE ? ESCAPE '\\')"
        )
        needle = "%" + _escape_like(search) + "%"
        extra_params.extend([needle, needle, needle, needle])
    if errors_only:
        extra.append("a.is_error = 1")
    rows = conn.execute(
        f"""
        SELECT a.id, s.external_id AS session, s.harness, p.path AS project, a.tool, a.command,
               a.is_error, a.exit_code, a.started_at, a.ended_at, a.duration_ms, a.input, a.output
        FROM actions AS a
        JOIN sessions AS s ON s.id = a.session_id
        JOIN projects AS p ON p.id = s.project_id
        WHERE {where} AND {' AND '.join(extra)}
        ORDER BY a.started_at, a.id
        LIMIT ?
        """,
        [*params, *extra_params, limit],
    ).fetchall()
    return {
        "actions": [
            {
                "id": row["id"],
                "session": row["session"],
                "harness": row["harness"],
                "project": row["project"],
                "tool": row["tool"],
                "command": row["command"],
                "is_error": bool(row["is_error"]),
                "exit_code": row["exit_code"],
                "started_at": row["started_at"],
                "ended_at": row["ended_at"],
                "duration_ms": row["duration_ms"],
                "input": row["input"],
                "output": row["output"],
            }
            for row in rows
        ]
    }


def get_action(conn: sqlite3.Connection, action_id: int) -> dict:
    row = conn.execute(
        """
        SELECT a.*, s.external_id AS session, s.harness, p.path AS project
        FROM actions AS a
        JOIN sessions AS s ON s.id = a.session_id
        JOIN projects AS p ON p.id = s.project_id
        WHERE a.id = ?
        """,
        (action_id,),
    ).fetchone()
    if row is None:
        raise LookupError(f"unknown action {action_id}")
    return {
        "id": row["id"],
        "session": row["session"],
        "harness": row["harness"],
        "project": row["project"],
        "tool": row["tool"],
        "command": row["command"],
        "is_error": bool(row["is_error"]),
        "exit_code": row["exit_code"],
        "started_at": row["started_at"],
        "ended_at": row["ended_at"],
        "duration_ms": row["duration_ms"],
        "input": row["input"],
        "output": row["output"],
    }


def repeated(
    conn: sqlite3.Connection,
    filters: Filters,
    *,
    min_count: int = 2,
    limit: int = 20,
) -> dict:
    cutoff = _cutoff(conn, filters.scope)
    where, params = _session_clause(filters)
    event_sql, event_params = _event_clause("a.started_at", cutoff)
    rows = conn.execute(
        f"""
        SELECT s.external_id AS session, a.tool, a.command, a.is_error, a.ordinal, a.block_index
        FROM actions AS a
        JOIN sessions AS s ON s.id = a.session_id
        JOIN projects AS p ON p.id = s.project_id
        WHERE {where} AND {event_sql}
        ORDER BY s.id, a.ordinal, a.block_index, a.id
        """,
        [*params, *event_params],
    ).fetchall()
    by_session: dict[str, list[tuple[str, str, bool]]] = defaultdict(list)
    for row in rows:
        by_session[row["session"]].append((row["tool"], normalize_command(row["command"]), bool(row["is_error"])))

    commands: dict[tuple[str, str], dict] = {}
    sequences: dict[tuple, dict] = {}
    for session, steps in by_session.items():
        signatures = []
        for tool, command, is_error in steps:
            signatures.append((tool, command))
            if not command:
                continue
            bucket = commands.setdefault(
                (tool, command),
                {"tool": tool, "command": command, "count": 0, "sessions": set(), "errors": 0, "example_session": session},
            )
            bucket["count"] += 1
            bucket["sessions"].add(session)
            if is_error:
                bucket["errors"] += 1
        for size in (2, 3):
            if len(signatures) < size:
                continue
            for index in range(len(signatures) - size + 1):
                gram = tuple(signatures[index : index + size])
                bucket = sequences.setdefault(
                    gram,
                    {"steps": [{"tool": tool, "command": command} for tool, command in gram], "count": 0, "sessions": set(), "example_session": session},
                )
                bucket["count"] += 1
                bucket["sessions"].add(session)

    command_rows = [
        {
            "tool": item["tool"],
            "command": item["command"],
            "count": item["count"],
            "sessions": len(item["sessions"]),
            "errors": item["errors"],
            "example_session": item["example_session"],
        }
        for item in commands.values()
        if item["count"] >= min_count
    ]
    command_rows.sort(key=lambda item: (-item["sessions"], -item["count"], item["tool"], item["command"]))
    sequence_rows = [
        {
            "steps": item["steps"],
            "length": len(item["steps"]),
            "count": item["count"],
            "sessions": len(item["sessions"]),
            "example_session": item["example_session"],
        }
        for item in sequences.values()
        if item["count"] >= min_count
    ]
    sequence_rows.sort(key=lambda item: (-item["sessions"], -item["count"], -item["length"], _sequence_label(item)))
    return {"commands": command_rows[:limit], "sequences": sequence_rows[:limit]}


def cost_report(conn: sqlite3.Connection, filters: Filters, prices: list) -> dict:
    by_session = list(_cost_by_session(conn, filters, prices).values())
    by_session.sort(key=lambda item: (item["usd"] is None, _usd_sort(item["usd"]), -item["tokens"], item["session"]))
    days: dict[str, dict] = {}
    projects: dict[str, dict] = {}
    total_tokens = 0
    total_cost = Decimal(0)
    any_priced = False
    any_unpriced = False
    unpriced: set[str] = set()
    for item in by_session:
        total_tokens += item["tokens"]
        if item["usd"] is not None:
            total_cost += Decimal(item["usd"])
            any_priced = True
        if not item["priced"]:
            any_unpriced = True
            unpriced.update(item["unpriced_models"])
        day = (item["started_at"] or "")[:10]
        _accumulate(days, day or "unknown", item)
        _accumulate(projects, item["project"], item)
    return {
        "by_session": by_session,
        "by_day": [_finish_bucket("day", key, value) for key, value in sorted(days.items())],
        "by_project": sorted(
            (_finish_bucket("project", key, value) for key, value in projects.items()),
            key=lambda item: (item["usd"] is None, _usd_sort(item["usd"]), item["project"]),
        ),
        "total_tokens": total_tokens,
        "total_usd": money(total_cost) if any_priced else None,
        "priced": not any_unpriced,
        "unpriced_models": sorted(unpriced),
    }


def runaway(conn: sqlite3.Connection, filters: Filters) -> dict:
    cutoff = _cutoff(conn, filters.scope)
    sessions = _sessions(conn, filters)
    prompts = _prompt_counts(conn, cutoff)
    usage = _usage_totals(conn, filters, cutoff)
    action_rows = _ordered_actions(conn, filters, cutoff)
    per_session = []
    for row in sessions:
        tokens = usage.get(row["id"], TokenTotals()).total
        turns = prompts.get(row["id"], 0)
        found = _loops(action_rows.get(row["external_id"], []))
        per_session.append(
            {
                "id": row["id"],
                "session": row["external_id"],
                "harness": row["harness"],
                "project": row["project"],
                "started_at": row["started_at"],
                "tokens": tokens,
                "turns": turns,
                "loops": found,
            }
        )
    flagged = []
    for item in per_session:
        others_tokens = [other["tokens"] for other in per_session if other["id"] != item["id"]]
        others_turns = [other["turns"] for other in per_session if other["id"] != item["id"]]
        reasons = []
        token_threshold = None
        turn_threshold = None
        median_tokens = None
        median_turns = None
        if len(per_session) >= MIN_SESSIONS:
            median_tokens = _number(_median(others_tokens))
            token_threshold = _number(max(TOKEN_FLOOR, TOKEN_MULTIPLE * median_tokens))
            if item["tokens"] > token_threshold:
                reasons.append("tokens")
            median_turns = _number(_median(others_turns))
            turn_threshold = _number(max(TURN_FLOOR, TURN_MULTIPLE * median_turns))
            if item["turns"] > turn_threshold:
                reasons.append("turns")
        if item["loops"]:
            reasons.append("loop")
        if not reasons:
            continue
        flagged.append(
            {
                "session": item["session"],
                "harness": item["harness"],
                "project": item["project"],
                "started_at": item["started_at"],
                "tokens": item["tokens"],
                "turns": item["turns"],
                "reasons": reasons,
                "loops": item["loops"],
                "token_threshold": token_threshold if "tokens" in reasons else None,
                "median_other_tokens": median_tokens if "tokens" in reasons else None,
                "turn_threshold": turn_threshold if "turns" in reasons else None,
                "median_other_turns": median_turns if "turns" in reasons else None,
            }
        )
    days: dict[str, int] = defaultdict(int)
    day_sessions: dict[str, int] = defaultdict(int)
    for item in per_session:
        day = (item["started_at"] or "")[:10]
        if not day:
            continue
        days[day] += item["tokens"]
        day_sessions[day] += 1
    flagged_days = []
    if len(days) >= MIN_DAYS:
        for day, tokens in sorted(days.items()):
            others = [other for key, other in days.items() if key != day]
            median_tokens = _number(_median(others))
            threshold = _number(max(TOKEN_FLOOR, TOKEN_MULTIPLE * median_tokens))
            if tokens > threshold:
                flagged_days.append(
                    {
                        "day": day,
                        "sessions": day_sessions[day],
                        "tokens": tokens,
                        "reasons": ["tokens"],
                        "token_threshold": threshold,
                        "median_other_tokens": median_tokens,
                    }
                )
    return {
        "sessions": flagged,
        "days": flagged_days,
        "rules": {
            "loop_consecutive": LOOP_MIN,
            "token_multiple": TOKEN_MULTIPLE,
            "token_floor": TOKEN_FLOOR,
            "turn_multiple": TURN_MULTIPLE,
            "turn_floor": TURN_FLOOR,
            "min_sessions": MIN_SESSIONS,
            "min_days": MIN_DAYS,
        },
    }


def create_scope(
    conn: sqlite3.Connection,
    name: str,
    *,
    project: str | None = None,
    note: str | None = None,
    force: bool = False,
) -> dict:
    if not SCOPE_NAME.fullmatch(name):
        raise ValueError("scope name must start with a letter or number and use only letters, numbers, ., _, -")
    rows = _sessions(conn, Filters(project=project))
    existing = conn.execute("SELECT id FROM scopes WHERE name = ?", (name,)).fetchone()
    if existing and not force:
        raise ValueError(f"scope already exists: {name}")
    if existing:
        conn.execute("DELETE FROM scopes WHERE id = ?", (existing["id"],))
    cutoff = utc_now()
    conn.execute(
        "INSERT INTO scopes(name, created_at, cutoff, project_path, note) VALUES (?, ?, ?, ?, ?)",
        (name, cutoff, cutoff, project, note),
    )
    scope_id = conn.execute("SELECT id FROM scopes WHERE name = ?", (name,)).fetchone()["id"]
    conn.executemany(
        "INSERT OR IGNORE INTO scope_sessions(scope_id, harness, external_id) VALUES (?, ?, ?)",
        [(scope_id, row["harness"], row["external_id"]) for row in rows],
    )
    conn.commit()
    return {
        "name": name,
        "cutoff": cutoff,
        "project": project,
        "count": len(rows),
        "sessions": [row["external_id"] for row in rows],
    }


def list_scopes(conn: sqlite3.Connection) -> dict:
    rows = conn.execute(
        """
        SELECT sc.name, sc.created_at, sc.cutoff, sc.project_path, sc.note, COUNT(ss.external_id) AS sessions
        FROM scopes AS sc
        LEFT JOIN scope_sessions AS ss ON ss.scope_id = sc.id
        GROUP BY sc.id
        ORDER BY sc.created_at
        """
    ).fetchall()
    return {
        "scopes": [
            {
                "name": row["name"],
                "created_at": row["created_at"],
                "cutoff": row["cutoff"],
                "project": row["project_path"],
                "note": row["note"],
                "sessions": row["sessions"],
            }
            for row in rows
        ]
    }


def show_scope(conn: sqlite3.Connection, name: str) -> dict:
    row = conn.execute("SELECT * FROM scopes WHERE name = ?", (name,)).fetchone()
    if row is None:
        raise LookupError(f"unknown scope: {name}")
    members = conn.execute(
        "SELECT harness, external_id FROM scope_sessions WHERE scope_id = ? ORDER BY external_id",
        (row["id"],),
    ).fetchall()
    return {
        "name": row["name"],
        "created_at": row["created_at"],
        "cutoff": row["cutoff"],
        "project": row["project_path"],
        "note": row["note"],
        "sessions": [{"harness": item["harness"], "session": item["external_id"]} for item in members],
    }


def prune(
    conn: sqlite3.Connection,
    *,
    now: str | None = None,
    older_than: str | None = None,
    before: str | None = None,
    outputs: bool = False,
    dry_run: bool = False,
) -> dict:
    if not older_than and not before and not outputs:
        raise ValueError("pass --older-than, --before, or --outputs")
    if older_than and before:
        raise ValueError("pass either --older-than or --before")
    cutoff = None
    if older_than:
        moment = parse_ts(now or utc_now())
        if moment is None:
            raise ValueError("could not read the clock")
        cutoff = canon_ts((moment - _parse_age(older_than)).isoformat())
    elif before:
        cutoff = _parse_before(before)
    victims = []
    if cutoff:
        victims = conn.execute(
            """
            SELECT id, external_id, harness, started_at
            FROM sessions
            WHERE COALESCE(started_at, ended_at) < ?
            ORDER BY started_at
            """,
            (cutoff,),
        ).fetchall()
    output_row = conn.execute("SELECT COUNT(*) AS n FROM actions WHERE output IS NOT NULL").fetchone()
    if not dry_run:
        if victims:
            conn.executemany("DELETE FROM sessions WHERE id = ?", [(row["id"],) for row in victims])
            conn.execute("DELETE FROM projects WHERE id NOT IN (SELECT project_id FROM sessions)")
        if outputs:
            conn.execute("UPDATE actions SET output = NULL")
        conn.commit()
    return {
        "dry_run": dry_run,
        "cutoff": cutoff,
        "sessions_deleted": len(victims),
        "sessions": [row["external_id"] for row in victims],
        "outputs_cleared": int(output_row["n"]) if outputs else 0,
    }


def is_read_query(sql: str) -> bool:
    stripped = sql.strip()
    if stripped.endswith(";"):
        stripped = stripped[:-1].strip()
    if not stripped or ";" in stripped:
        return False
    return _READ_SQL.match(stripped) is not None


def run_sql(db_path: Path, sql: str) -> list[dict]:
    if not is_read_query(sql):
        raise ValueError("only a single SELECT, WITH, or EXPLAIN query is allowed")
    if not db_path.is_file():
        raise ValueError(f"database does not exist: {db_path}")
    uri = "file:" + quote(str(db_path.resolve()), safe="/:") + "?mode=ro"
    conn = sqlite3.connect(uri, uri=True)
    conn.row_factory = sqlite3.Row
    try:
        try:
            conn.execute("PRAGMA query_only = ON")
        except sqlite3.Error:
            pass
        cursor = conn.execute(sql)
        return [{key: row[key] for key in row.keys()} for row in cursor.fetchall()]
    finally:
        conn.close()


def find_session(conn: sqlite3.Connection, token: str) -> sqlite3.Row:
    if token.isdigit():
        row = conn.execute("SELECT * FROM sessions WHERE id = ?", (int(token),)).fetchone()
        if row is not None:
            return row
    exact = conn.execute(
        """
        SELECT s.*, p.path AS project
        FROM sessions AS s JOIN projects AS p ON p.id = s.project_id
        WHERE s.external_id = ?
        """,
        (token,),
    ).fetchall()
    if len(exact) == 1:
        return exact[0]
    if len(exact) > 1:
        raise LookupError(f"ambiguous session {token}")
    prefix = conn.execute(
        """
        SELECT s.*, p.path AS project
        FROM sessions AS s JOIN projects AS p ON p.id = s.project_id
        WHERE s.external_id LIKE ? ESCAPE '\\'
        """,
        (_escape_like(token) + "%",),
    ).fetchall()
    if len(prefix) == 1:
        return prefix[0]
    if not prefix:
        raise LookupError(f"unknown session {token}")
    raise LookupError(f"ambiguous session prefix {token} ({len(prefix)} matches)")


def _sessions(conn: sqlite3.Connection, filters: Filters) -> list[sqlite3.Row]:
    where, params = _session_clause(filters)
    return conn.execute(
        f"""
        SELECT s.*, p.path AS project
        FROM sessions AS s
        JOIN projects AS p ON p.id = s.project_id
        WHERE {where}
        ORDER BY s.started_at, s.id
        """,
        params,
    ).fetchall()


def _session_clause(filters: Filters) -> tuple[str, list]:
    clauses = ["1 = 1"]
    params: list = []
    if filters.scope:
        clauses.append(
            """EXISTS (
                SELECT 1 FROM scope_sessions AS ss
                JOIN scopes AS sc ON sc.id = ss.scope_id
                WHERE sc.name = ? AND ss.harness = s.harness AND ss.external_id = s.external_id
            )"""
        )
        params.append(filters.scope)
    if filters.project:
        raw = str(Path(filters.project).expanduser())
        resolved = str(Path(raw).resolve())
        parts = []
        for candidate in dict.fromkeys([raw.rstrip("/"), resolved.rstrip("/")]):
            parts.append("p.path = ?")
            params.append(candidate)
            parts.append("p.path LIKE ? ESCAPE '\\'")
            params.append(_escape_like(candidate) + "/%")
        clauses.append("(" + " OR ".join(parts) + ")")
    if filters.since:
        clauses.append("COALESCE(s.started_at, '') >= ?")
        params.append(_bound(filters.since, end=False))
    if filters.until:
        clauses.append("COALESCE(s.started_at, '') <= ?")
        params.append(_bound(filters.until, end=True))
    if not filters.include_subagents:
        clauses.append("s.is_subagent = 0")
    if filters.session:
        clauses.append(
            "(s.external_id = ? OR CAST(s.id AS TEXT) = ? OR s.external_id LIKE ? ESCAPE '\\')"
        )
        params.extend([filters.session, filters.session, _escape_like(filters.session) + "%"])
    return " AND ".join(clauses), params


def _cutoff(conn: sqlite3.Connection, scope: str | None) -> str | None:
    if not scope:
        return None
    row = conn.execute("SELECT cutoff FROM scopes WHERE name = ?", (scope,)).fetchone()
    if row is None:
        raise LookupError(f"unknown scope: {scope}")
    return row["cutoff"]


def _require_scope_member(conn: sqlite3.Connection, row: sqlite3.Row, scope: str | None) -> None:
    if not scope:
        return
    _cutoff(conn, scope)
    found = conn.execute(
        """
        SELECT 1 FROM scope_sessions AS ss
        JOIN scopes AS sc ON sc.id = ss.scope_id
        WHERE sc.name = ? AND ss.harness = ? AND ss.external_id = ?
        """,
        (scope, row["harness"], row["external_id"]),
    ).fetchone()
    if found is None:
        raise LookupError(f"session {row['external_id']} is outside scope {scope}")


def _event_sql(column: str) -> str:
    return f"({column} IS NULL OR ? IS NULL OR {column} <= ?)"


def _event_params(cutoff: str | None) -> list:
    return [cutoff, cutoff]


def _event_clause(column: str, cutoff: str | None) -> tuple[str, list]:
    return _event_sql(column), _event_params(cutoff)


def _prompt_counts(conn: sqlite3.Connection, cutoff: str | None) -> dict[int, int]:
    rows = conn.execute(
        f"""
        SELECT session_id, COUNT(*) AS n
        FROM messages
        WHERE kind = 'prompt' AND {_event_sql("timestamp")}
        GROUP BY session_id
        """,
        _event_params(cutoff),
    ).fetchall()
    return {row["session_id"]: row["n"] for row in rows}


def _action_counts(conn: sqlite3.Connection, cutoff: str | None) -> dict[int, int]:
    rows = conn.execute(
        f"""
        SELECT session_id, COUNT(*) AS n
        FROM actions
        WHERE {_event_sql("started_at")}
        GROUP BY session_id
        """,
        _event_params(cutoff),
    ).fetchall()
    return {row["session_id"]: row["n"] for row in rows}


def _usage_rows(conn: sqlite3.Connection, filters: Filters, cutoff: str | None) -> list[sqlite3.Row]:
    where, params = _session_clause(filters)
    event_sql, event_params = _event_clause("u.timestamp", cutoff)
    return conn.execute(
        f"""
        SELECT s.id AS session_id, s.external_id, s.harness, s.model AS session_model,
               s.started_at, s.is_subagent, p.path AS project,
               u.model AS usage_model, u.input_tokens, u.output_tokens, u.cache_read_tokens,
               u.cache_write_tokens, u.cache_write_1h_tokens, u.timestamp
        FROM sessions AS s
        JOIN projects AS p ON p.id = s.project_id
        LEFT JOIN usage_events AS u ON u.session_id = s.id AND {event_sql}
        WHERE {where}
        """,
        [*event_params, *params],
    ).fetchall()


def _cost_by_session(conn: sqlite3.Connection, filters: Filters, prices: list) -> dict[int, dict]:
    cutoff = _cutoff(conn, filters.scope)
    grouped: dict[int, dict] = {}
    for row in _usage_rows(conn, filters, cutoff):
        item = grouped.get(row["session_id"])
        if item is None:
            item = {
                "id": row["session_id"],
                "session": row["external_id"],
                "harness": row["harness"],
                "project": row["project"],
                "model": row["session_model"],
                "started_at": row["started_at"],
                "is_subagent": bool(row["is_subagent"]),
                "tokens_obj": TokenTotals(),
                "cost": Decimal(0),
                "priced": True,
                "unpriced_models": set(),
                "had_usage": False,
            }
            grouped[row["session_id"]] = item
        if row["input_tokens"] is None and row["usage_model"] is None and row["output_tokens"] is None:
            continue
        item["had_usage"] = True
        totals = TokenTotals(
            input_tokens=row["input_tokens"] or 0,
            output_tokens=row["output_tokens"] or 0,
            cache_read_tokens=row["cache_read_tokens"] or 0,
            cache_write_tokens=row["cache_write_tokens"] or 0,
            cache_write_1h_tokens=row["cache_write_1h_tokens"] or 0,
        )
        item["tokens_obj"].add(
            input_tokens=totals.input_tokens,
            output_tokens=totals.output_tokens,
            cache_read_tokens=totals.cache_read_tokens,
            cache_write_tokens=totals.cache_write_tokens,
            cache_write_1h_tokens=totals.cache_write_1h_tokens,
        )
        model = row["usage_model"] or row["session_model"]
        amount = cost_of(model, totals, prices)
        if amount is None:
            item["priced"] = False
            if model:
                item["unpriced_models"].add(model)
        else:
            item["cost"] += amount
    result = {}
    for session_id, item in grouped.items():
        tokens = item["tokens_obj"]
        result[session_id] = {
            "session": item["session"],
            "harness": item["harness"],
            "project": item["project"],
            "model": item["model"],
            "started_at": item["started_at"],
            "is_subagent": item["is_subagent"],
            "input_tokens": tokens.input_tokens,
            "output_tokens": tokens.output_tokens,
            "cache_read_tokens": tokens.cache_read_tokens,
            "cache_write_tokens": tokens.cache_write_tokens,
            "cache_write_1h_tokens": tokens.cache_write_1h_tokens,
            "tokens": tokens.total,
            "usd": money(item["cost"]) if item["priced"] or item["cost"] else None,
            "priced": item["priced"],
            "unpriced_models": sorted(item["unpriced_models"]),
        }
        if item["had_usage"] and item["priced"]:
            result[session_id]["usd"] = money(item["cost"])
        elif item["had_usage"] and item["cost"]:
            result[session_id]["usd"] = money(item["cost"])
        elif not item["had_usage"]:
            result[session_id]["usd"] = money(Decimal(0))
            result[session_id]["priced"] = True
    return result


def _usage_totals(conn: sqlite3.Connection, filters: Filters, cutoff: str | None) -> dict[int, TokenTotals]:
    totals: dict[int, TokenTotals] = {}
    for row in _usage_rows(conn, filters, cutoff):
        bucket = totals.setdefault(row["session_id"], TokenTotals())
        if row["input_tokens"] is None:
            continue
        bucket.add(
            input_tokens=row["input_tokens"] or 0,
            output_tokens=row["output_tokens"] or 0,
            cache_read_tokens=row["cache_read_tokens"] or 0,
            cache_write_tokens=row["cache_write_tokens"] or 0,
            cache_write_1h_tokens=row["cache_write_1h_tokens"] or 0,
        )
    return totals


def _ordered_actions(conn: sqlite3.Connection, filters: Filters, cutoff: str | None) -> dict[str, list[sqlite3.Row]]:
    where, params = _session_clause(filters)
    event_sql, event_params = _event_clause("a.started_at", cutoff)
    rows = conn.execute(
        f"""
        SELECT s.external_id AS session, a.tool, a.command, a.ordinal, a.block_index
        FROM actions AS a
        JOIN sessions AS s ON s.id = a.session_id
        JOIN projects AS p ON p.id = s.project_id
        WHERE {where} AND {event_sql}
        ORDER BY s.id, a.ordinal, a.block_index, a.id
        """,
        [*params, *event_params],
    ).fetchall()
    grouped: dict[str, list[sqlite3.Row]] = defaultdict(list)
    for row in rows:
        grouped[row["session"]].append(row)
    return grouped


def _loops(actions: list[sqlite3.Row]) -> list[dict]:
    found = []
    current: tuple[str, str] | None = None
    run = 0
    for action in actions:
        signature = (action["tool"], normalize_command(action["command"]))
        if signature == current:
            run += 1
            continue
        if current is not None and run >= LOOP_MIN and current[1]:
            found.append({"tool": current[0], "command": current[1], "repeats": run})
        current = signature
        run = 1
    if current is not None and run >= LOOP_MIN and current[1]:
        found.append({"tool": current[0], "command": current[1], "repeats": run})
    return found


def _accumulate(buckets: dict[str, dict], key: str, item: dict) -> None:
    bucket = buckets.get(key)
    if bucket is None:
        bucket = {"sessions": 0, "tokens": 0, "cost": Decimal(0), "priced": True, "unpriced": set()}
        buckets[key] = bucket
    bucket["sessions"] += 1
    bucket["tokens"] += item["tokens"]
    if item["usd"] is not None:
        bucket["cost"] += Decimal(item["usd"])
    if not item["priced"]:
        bucket["priced"] = False
        bucket["unpriced"].update(item["unpriced_models"])


def _finish_bucket(label: str, key: str, bucket: dict) -> dict:
    return {
        label: key,
        "sessions": bucket["sessions"],
        "tokens": bucket["tokens"],
        "usd": money(bucket["cost"]) if bucket["priced"] or bucket["cost"] else None,
        "priced": bucket["priced"],
        "unpriced_models": sorted(bucket["unpriced"]),
    }


def _usd_sort(value: str | None) -> Decimal:
    if value is None:
        return Decimal(0)
    return -Decimal(value)


def _number(value: float) -> int | float:
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def _median(values: list[int]) -> float:
    if not values:
        return 0
    ordered = sorted(values)
    mid = len(ordered) // 2
    if len(ordered) % 2:
        return float(ordered[mid])
    return (ordered[mid - 1] + ordered[mid]) / 2


def _sequence_label(item: dict) -> str:
    return " -> ".join(
        f"{step['tool']}({step['command']})" if step["command"] else step["tool"] for step in item["steps"]
    )


def _bound(value: str, *, end: bool) -> str:
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return value + ("T23:59:59.999Z" if end else "T00:00:00.000Z")
    return canon_ts(value) or value


def _parse_age(text: str) -> timedelta:
    match = _AGE.fullmatch(text.strip())
    if not match:
        raise ValueError("expected a duration like 48h, 30d, or 12w")
    number = int(match.group(1))
    unit = match.group(2)
    if unit == "h":
        return timedelta(hours=number)
    if unit == "d":
        return timedelta(days=number)
    return timedelta(weeks=number)


def _parse_before(text: str) -> str:
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", text):
        return text + "T00:00:00.000Z"
    stamped = canon_ts(text)
    if stamped is None:
        raise ValueError(f"could not read date {text}")
    return stamped


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def default_prices(path: str | None):
    return load_prices(Path(path).expanduser() if path else None)
