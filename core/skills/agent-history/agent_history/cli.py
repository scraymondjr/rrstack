"""Command line for agent-history. Every command accepts --json."""

from __future__ import annotations

import argparse
import json
import os
import sqlite3
import sys
from pathlib import Path

from agent_history.db import connect, init_project, project_limit_for, resolve_db
from agent_history.ingest import discover_claude, discover_codex, ingest_sources
from agent_history.query import (
    Filters,
    cost_report,
    create_scope,
    default_prices,
    get_action,
    list_scopes,
    list_sessions,
    prune,
    repeated,
    runaway,
    run_sql,
    search_actions,
    show_scope,
    summary,
    timeline,
)

DESCRIPTION = """\
Query local coding-agent session history.

Inspired by Graham Helton's Atel (MIT), https://github.com/grahamhelton/atel/tree/33cec48b66efe43659087c74a75d5e0455596f25.
This tool does not include Atel's code. It reads Claude Code transcripts,
redacts secrets before storing them, and prices sessions from a local rate file.

Global flags (--db, --json, --prices, --cwd) may appear before or after the command.
"""


def main(argv: list[str] | None = None) -> int:
    raw = list(sys.argv[1:] if argv is None else argv)
    pre = argparse.ArgumentParser(add_help=False)
    pre.add_argument("--json", action="store_true")
    pre.add_argument("--db")
    pre.add_argument("--prices")
    pre.add_argument("--cwd")
    known, rest = pre.parse_known_args(raw)

    parser = argparse.ArgumentParser(prog="agent-history", description=DESCRIPTION, parents=[_common()])
    sub = parser.add_subparsers(dest="command", required=True)

    ingest = sub.add_parser("ingest", parents=[_common()], help="read transcripts into the database")
    ingest.add_argument("--claude-root", help="directory that contains projects/ (default ~/.claude)")
    ingest.add_argument("--codex-root", help="Codex home (default ~/.codex)")
    ingest.add_argument("--only", choices=("all", "claude", "codex"), default="all")
    ingest.add_argument("--omit-outputs", action="store_true", help="do not store tool outputs")
    ingest.add_argument("--max-field-chars", type=int, default=200_000)
    ingest.add_argument("--rebuild", action="store_true", help="re-read each file from the start")
    ingest.add_argument("--project", help="only ingest sessions whose cwd is inside PATH")
    ingest.add_argument("--all-projects", action="store_true", help="ingest every project into a project database")

    init = sub.add_parser("init", parents=[_common()], help="create a gitignored project database")
    path = sub.add_parser("path", parents=[_common()], help="print the database path this command would use")

    sessions = sub.add_parser("sessions", parents=[_common()], help="list sessions")
    _add_filters(sessions)
    sessions.add_argument("--limit", type=int, default=50)

    summary_cmd = sub.add_parser("summary", parents=[_common()], help="summarize one session")
    summary_cmd.add_argument("--session", required=True)
    summary_cmd.add_argument("--scope")

    timeline_cmd = sub.add_parser("timeline", parents=[_common()], help="prompts and actions in order")
    timeline_cmd.add_argument("--session", required=True)
    timeline_cmd.add_argument("--scope")

    actions = sub.add_parser("actions", parents=[_common()], help="search tool actions")
    _add_filters(actions)
    actions.add_argument("--search", help="literal substring of tool, command, input, or output")
    actions.add_argument("--tool")
    actions.add_argument("--command", dest="command_substr", help="literal substring of the extracted command")
    actions.add_argument("--errors-only", action="store_true")
    actions.add_argument("--limit", type=int, default=50)

    action = sub.add_parser("action", parents=[_common()], help="show one action")
    action.add_argument("action_id", type=int)
    action.add_argument("--input", dest="show_input", action="store_true")
    action.add_argument("--output", dest="show_output", action="store_true")

    repeats = sub.add_parser("repeats", parents=[_common()], help="repeated commands and tool sequences")
    _add_filters(repeats)
    repeats.add_argument("--min", dest="min_count", type=int, default=2)
    repeats.add_argument("--limit", type=int, default=20)

    cost = sub.add_parser("cost", parents=[_common()], help="token and dollar totals")
    _add_filters(cost)
    cost.add_argument("--by", choices=("all", "session", "day", "project"), default="all")

    runaway_cmd = sub.add_parser("runaway", parents=[_common()], help="sessions or days with unusual spend or loops")
    _add_filters(runaway_cmd)

    report = sub.add_parser("report", parents=[_common()], help="repeats, cost, and runaway together")
    _add_filters(report)
    report.add_argument("--min", dest="min_count", type=int, default=2)
    report.add_argument("--limit", type=int, default=10)

    scope = sub.add_parser("scope", parents=[_common()], help="frozen review sets")
    scope_sub = scope.add_subparsers(dest="scope_command", required=True)
    scope_create = scope_sub.add_parser("create", parents=[_common()], help="snapshot current sessions")
    scope_create.add_argument("name")
    scope_create.add_argument("--project")
    scope_create.add_argument("--note")
    scope_create.add_argument("--force", action="store_true")
    scope_sub.add_parser("list", parents=[_common()], help="list scopes")
    scope_show = scope_sub.add_parser("show", parents=[_common()], help="show one scope")
    scope_show.add_argument("name")

    prune_cmd = sub.add_parser("prune", parents=[_common()], help="delete old sessions or drop stored outputs")
    prune_cmd.add_argument("--older-than", help="duration such as 48h, 30d, or 12w")
    prune_cmd.add_argument("--before", help="ISO date or timestamp; sessions that started earlier are deleted")
    prune_cmd.add_argument("--outputs", action="store_true", help="set every stored tool output to null")
    prune_cmd.add_argument("--dry-run", action="store_true")

    sql = sub.add_parser("sql", parents=[_common()], help="run one read-only SELECT")
    sql.add_argument("query")

    try:
        args = parser.parse_args(rest)
    except SystemExit as exc:
        return int(exc.code) if exc.code is not None else 1
    if known.json:
        args.json = True
    if known.db:
        args.db = known.db
    if known.prices:
        args.prices = known.prices
    if known.cwd:
        args.cwd = known.cwd

    cwd = Path(args.cwd).expanduser() if getattr(args, "cwd", None) else Path.cwd()
    try:
        if args.command == "init":
            return _emit(args, _cmd_init(cwd))
        if args.command == "path":
            db_path, kind = resolve_db(args.db, cwd)
            return _emit(args, {"db": str(db_path), "kind": kind})
        if args.command == "sql":
            db_path, _kind = resolve_db(args.db, cwd)
            rows = run_sql(db_path, args.query)
            return _emit(args, {"rows": rows, "count": len(rows)}, human=_render_sql)
        db_path, _kind = resolve_db(args.db, cwd)
        conn = connect(db_path)
        try:
            payload = _dispatch(args, conn, db_path)
        finally:
            conn.close()
    except (LookupError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    except sqlite3.Error as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    return _emit(args, payload, human=_RENDER.get(args.command))


def _dispatch(args, conn, db_path: Path) -> dict:
    prices = default_prices(getattr(args, "prices", None))
    if args.command == "ingest":
        return _cmd_ingest(args, conn, db_path)
    if args.command == "sessions":
        return list_sessions(conn, _filters(args), prices, limit=args.limit)
    if args.command == "summary":
        return summary(conn, args.session, prices, scope=args.scope)
    if args.command == "timeline":
        return timeline(conn, args.session, scope=args.scope)
    if args.command == "actions":
        return search_actions(
            conn,
            _filters(args),
            search=args.search,
            tool=args.tool,
            command=args.command_substr,
            errors_only=args.errors_only,
            limit=args.limit,
        )
    if args.command == "action":
        data = get_action(conn, args.action_id)
        if not args.show_input:
            data.pop("input", None)
        if not args.show_output:
            data.pop("output", None)
        return data
    if args.command == "repeats":
        return repeated(conn, _filters(args), min_count=args.min_count, limit=args.limit)
    if args.command == "cost":
        report = cost_report(conn, _filters(args), prices)
        if args.by == "session":
            return {"by_session": report["by_session"], "unpriced_models": report["unpriced_models"]}
        if args.by == "day":
            return {"by_day": report["by_day"], "total_usd": report["total_usd"], "unpriced_models": report["unpriced_models"]}
        if args.by == "project":
            return {"by_project": report["by_project"], "total_usd": report["total_usd"], "unpriced_models": report["unpriced_models"]}
        return report
    if args.command == "runaway":
        return runaway(conn, _filters(args))
    if args.command == "report":
        filters = _filters(args)
        return {
            "repeats": repeated(conn, filters, min_count=args.min_count, limit=args.limit),
            "cost": cost_report(conn, filters, prices),
            "runaway": runaway(conn, filters),
        }
    if args.command == "scope":
        if args.scope_command == "create":
            return create_scope(conn, args.name, project=args.project, note=args.note, force=args.force)
        if args.scope_command == "list":
            return list_scopes(conn)
        return show_scope(conn, args.name)
    if args.command == "prune":
        return prune(
            conn,
            older_than=args.older_than,
            before=args.before,
            outputs=args.outputs,
            dry_run=args.dry_run,
        )
    raise LookupError(f"unknown command {args.command}")


def _cmd_init(cwd: Path) -> dict:
    db_path, changed = init_project(cwd)
    return {"db": str(db_path), "kind": "project", "gitignore_updated": changed}


def _cmd_ingest(args, conn, db_path: Path) -> dict:
    warnings: list[str] = []
    sources = []
    if args.only in {"all", "claude"}:
        root = _optional_root(args.claude_root, _default_claude(), "claude root", warnings)
        if root is not None:
            sources.extend(discover_claude(root))
    if args.only in {"all", "codex"}:
        root = _optional_root(args.codex_root, _default_codex(), "codex root", warnings)
        if root is not None:
            sources.extend(discover_codex(root))
    limit = None
    if args.project:
        limit = Path(args.project).expanduser().resolve()
    elif not args.all_projects:
        candidate = project_limit_for(db_path)
        if candidate is not None:
            limit = candidate.resolve()
    summary = ingest_sources(
        conn,
        sources,
        omit_outputs=args.omit_outputs,
        max_chars=args.max_field_chars,
        limit_root=limit,
        rebuild=args.rebuild,
    )
    summary["db"] = str(db_path)
    summary["warnings"] = (warnings + summary["warnings"])[:20]
    summary["omit_outputs"] = args.omit_outputs
    return summary


def _filters(args) -> Filters:
    return Filters(
        scope=getattr(args, "scope", None),
        project=getattr(args, "project", None),
        since=getattr(args, "since", None),
        until=getattr(args, "until", None),
        session=getattr(args, "session", None),
        include_subagents=not getattr(args, "no_subagents", False),
    )


def _optional_root(explicit: str | None, default: Path, label: str, warnings: list[str]) -> Path | None:
    if explicit:
        path = Path(explicit).expanduser()
        if not path.is_dir():
            raise ValueError(f"{label} not found: {path}")
        return path
    if default.is_dir():
        return default
    warnings.append(f"{label} not found, skipped: {default}")
    return None


def _default_claude() -> Path:
    env = os.environ.get("CLAUDE_CONFIG_DIR")
    return Path(env).expanduser() if env else Path.home() / ".claude"


def _default_codex() -> Path:
    env = os.environ.get("CODEX_HOME")
    return Path(env).expanduser() if env else Path.home() / ".codex"


def _common() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--db", help="SQLite file (default: project .agent-history, else the global database)")
    parser.add_argument("--json", action="store_true", help="print JSON")
    parser.add_argument("--prices", help="price file (default: the file shipped with this tool)")
    parser.add_argument("--cwd", help="working directory used to find a project database")
    return parser


def _add_filters(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--scope", help="limit to a frozen scope and its cutoff")
    parser.add_argument("--project", help="project cwd, or a directory prefix of it")
    parser.add_argument("--since", help="session start date or timestamp, inclusive")
    parser.add_argument("--until", help="session start date or timestamp, inclusive")
    parser.add_argument("--session", help="session id, external id, or a unique prefix")
    parser.add_argument("--no-subagents", action="store_true")


def _emit(args, payload, human=None) -> int:
    if getattr(args, "json", False) or human is None:
        json.dump(payload, sys.stdout, indent=2, ensure_ascii=False, default=str)
        sys.stdout.write("\n")
        return 0
    text = human(payload)
    sys.stdout.write(text)
    if not text.endswith("\n"):
        sys.stdout.write("\n")
    return 0


def _render_path(payload: dict) -> str:
    lines = [f"{payload['kind']}  {payload['db']}"]
    if "gitignore_updated" in payload:
        lines.append("gitignore " + ("updated" if payload["gitignore_updated"] else "unchanged"))
    return "\n".join(lines) + "\n"


def _render_ingest(payload: dict) -> str:
    lines = [
        f"db {payload['db']}",
        (
            f"files {payload['files_seen']}  ingested {payload['files_ingested']}  "
            f"unchanged {payload['files_unchanged']}  skipped {payload['files_skipped']}"
        ),
        (
            f"sessions {payload['sessions']}  messages {payload['messages']}  "
            f"actions {payload['actions']}  usage {payload['usage_events']}"
        ),
    ]
    if payload.get("omit_outputs"):
        lines.append("tool outputs were not stored")
    for warning in payload.get("warnings") or []:
        lines.append(f"warning: {warning}")
    return "\n".join(lines) + "\n"


def _render_sessions(payload: dict) -> str:
    rows = [
        [
            item["session"],
            item["harness"],
            item["project"],
            item["started_at"] or "",
            item["model"] or "",
            item["prompts"],
            item["actions"],
            item["tokens"],
            item["usd"] or "",
            "sub" if item["is_subagent"] else "",
            _snip(item["title"], 48),
        ]
        for item in payload["sessions"]
    ]
    header = ["session", "harness", "project", "started", "model", "prompts", "actions", "tokens", "usd", "sub", "title"]
    align = ["l", "l", "l", "l", "l", "r", "r", "r", "r", "l", "l"]
    return _table(header, rows, align) + f"\n{payload['count']} sessions\n"


def _render_summary(payload: dict) -> str:
    tools = ", ".join(f"{item['tool']} {item['count']}" for item in payload.get("top_tools") or []) or "none"
    return (
        f"{payload['session']}\n"
        f"project {payload.get('project', '')}  {payload['harness']}  {payload.get('model') or ''}\n"
        f"started {payload.get('started_at') or ''}  ended {payload.get('ended_at') or ''}\n"
        f"prompts {payload['prompts']}  actions {payload['actions']}  tokens {payload['tokens']}  usd {payload['usd'] or 'n/a'}\n"
        f"title {payload.get('title') or ''}\n"
        f"tools {tools}\n"
    )


def _render_timeline(payload: dict) -> str:
    lines = [payload["session"]]
    for event in payload["events"]:
        stamp = event.get("timestamp") or ""
        if event["kind"] == "message":
            lines.append(f"{stamp}  {event['role']:<9} {_snip(event.get('text'), 100)}")
        else:
            status = "error" if event["is_error"] else "ok"
            duration = "" if event["duration_ms"] is None else f"  {event['duration_ms']}ms"
            command = event["command"] or event["tool"]
            lines.append(f"{stamp}  {event['tool']:<9} {_snip(command, 80)}  {status}{duration}")
    return "\n".join(lines) + "\n"


def _render_actions(payload: dict) -> str:
    rows = [
        [
            item["id"],
            item["tool"],
            "error" if item["is_error"] else "ok",
            item["exit_code"] if item["exit_code"] is not None else "",
            item["duration_ms"] if item["duration_ms"] is not None else "",
            _snip(item["command"] or "", 72),
            item["session"],
        ]
        for item in payload["actions"]
    ]
    header = ["id", "tool", "status", "exit", "ms", "command", "session"]
    align = ["r", "l", "l", "r", "r", "l", "l"]
    text = _table(header, rows, align)
    return text + f"\n{len(payload['actions'])} actions\n"


def _render_action(payload: dict) -> str:
    lines = [
        f"action {payload['id']}  {payload['tool']}  session {payload['session']}",
        f"command {payload.get('command') or ''}",
        f"status {'error' if payload['is_error'] else 'ok'}  exit {payload['exit_code']}  {payload.get('duration_ms')}ms",
    ]
    if "input" in payload:
        lines.append("input:")
        lines.append(payload["input"] or "")
    if "output" in payload:
        lines.append("output:")
        lines.append(payload["output"] or "")
    return "\n".join(lines) + "\n"


def _render_repeats(payload: dict) -> str:
    lines = ["Repeated commands"]
    rows = [
        [item["sessions"], item["count"], item["errors"], item["tool"], item["command"]]
        for item in payload["commands"]
    ]
    lines.append(_table(["sessions", "count", "errors", "tool", "command"], rows, ["r", "r", "r", "l", "l"]).rstrip("\n"))
    lines.append("")
    lines.append("Repeated sequences")
    sequence_rows = [
        [item["sessions"], item["count"], _sequence(item["steps"])] for item in payload["sequences"]
    ]
    lines.append(_table(["sessions", "count", "sequence"], sequence_rows, ["r", "r", "l"]).rstrip("\n"))
    return "\n".join(lines) + "\n"


def _render_cost(payload: dict) -> str:
    parts = []
    if "by_session" in payload:
        parts.append("Cost by session")
        rows = [
            [item["session"], item["project"], item["model"] or "", item["tokens"], item["usd"] or "n/a"]
            for item in payload["by_session"]
        ]
        parts.append(_table(["session", "project", "model", "tokens", "usd"], rows, ["l", "l", "l", "r", "r"]).rstrip("\n"))
    if "by_day" in payload:
        parts.append("")
        parts.append("Cost by day")
        rows = [[item["day"], item["sessions"], item["tokens"], item["usd"] or "n/a"] for item in payload["by_day"]]
        parts.append(_table(["day", "sessions", "tokens", "usd"], rows, ["l", "r", "r", "r"]).rstrip("\n"))
    if "by_project" in payload:
        parts.append("")
        parts.append("Cost by project")
        rows = [
            [item["project"], item["sessions"], item["tokens"], item["usd"] or "n/a"] for item in payload["by_project"]
        ]
        parts.append(_table(["project", "sessions", "tokens", "usd"], rows, ["l", "r", "r", "r"]).rstrip("\n"))
    if payload.get("total_usd") is not None:
        parts.append("")
        parts.append(f"total usd {payload['total_usd']}  tokens {payload.get('total_tokens', '')}")
    if payload.get("unpriced_models"):
        parts.append("unpriced " + ", ".join(payload["unpriced_models"]))
    return "\n".join(part for part in parts if part != "") + "\n" if any(parts) else "no usage\n"


def _render_runaway(payload: dict) -> str:
    lines = []
    if not payload["sessions"] and not payload["days"]:
        lines.append("No runaway sessions or days.")
    for item in payload["sessions"]:
        loops = ", ".join(f"{loop['tool']}({loop['command']}) x{loop['repeats']}" for loop in item["loops"])
        threshold = "" if item.get("token_threshold") is None else f"  threshold {item['token_threshold']}"
        lines.append(
            f"session {item['session']}  {item['project']}  reasons {','.join(item['reasons'])}  "
            f"tokens {item['tokens']}{threshold}  {loops}".rstrip()
        )
    for item in payload["days"]:
        lines.append(
            f"day {item['day']}  sessions {item['sessions']}  tokens {item['tokens']}  "
            f"threshold {item['token_threshold']}"
        )
    rules = payload["rules"]
    lines.append(
        f"Rule: consecutive identical command >= {rules['loop_consecutive']}, or tokens > "
        f"max({rules['token_floor']}, {rules['token_multiple']}x the median of the others) "
        f"when at least {rules['min_sessions']} sessions exist. A day uses the same token rule "
        f"against other days."
    )
    return "\n".join(lines) + "\n"


def _render_report(payload: dict) -> str:
    return _render_repeats(payload["repeats"]) + "\n" + _render_cost(payload["cost"]) + "\n" + _render_runaway(payload["runaway"])


def _render_scope(payload: dict) -> str:
    if "scopes" in payload:
        rows = [
            [item["name"], item["cutoff"], item["sessions"], item["project"] or ""]
            for item in payload["scopes"]
        ]
        return _table(["name", "cutoff", "sessions", "project"], rows, ["l", "l", "r", "l"])
    if "sessions" in payload and payload["sessions"] and isinstance(payload["sessions"][0], dict):
        lines = [f"{payload['name']}  cutoff {payload['cutoff']}  {len(payload['sessions'])} sessions"]
        for item in payload["sessions"]:
            lines.append(f"{item['harness']}  {item['session']}")
        return "\n".join(lines) + "\n"
    lines = [f"{payload['name']}  cutoff {payload['cutoff']}  {payload['count']} sessions"]
    for session in payload["sessions"]:
        lines.append(session)
    return "\n".join(lines) + "\n"


def _render_prune(payload: dict) -> str:
    mode = "would delete" if payload["dry_run"] else "deleted"
    lines = [f"{mode} {payload['sessions_deleted']} sessions"]
    if payload.get("cutoff"):
        lines.append(f"cutoff {payload['cutoff']}")
    if payload["outputs_cleared"]:
        verb = "would clear" if payload["dry_run"] else "cleared"
        lines.append(f"{verb} {payload['outputs_cleared']} tool outputs")
    return "\n".join(lines) + "\n"


def _render_sql(payload: dict) -> str:
    if not payload["rows"]:
        return "0 rows\n"
    header = list(payload["rows"][0].keys())
    rows = [[row.get(column) for column in header] for row in payload["rows"]]
    return _table(header, rows, ["l"] * len(header)) + f"\n{payload['count']} rows\n"


def _sequence(steps: list[dict]) -> str:
    parts = []
    for step in steps:
        if step["command"]:
            parts.append(f"{step['tool']}({step['command']})")
        else:
            parts.append(step["tool"])
    return " -> ".join(parts)


def _snip(text: str | None, limit: int) -> str:
    if not text:
        return ""
    flat = " ".join(text.split())
    if len(flat) <= limit:
        return flat
    return flat[: limit - 3] + "..."


def _table(header: list[str], rows: list[list], align: list[str]) -> str:
    cells = [["" if value is None else str(value) for value in row] for row in rows]
    widths = [len(column) for column in header]
    for row in cells:
        for index, value in enumerate(row):
            widths[index] = max(widths[index], len(value))

    def format_row(row: list[str]) -> str:
        parts = []
        for index, value in enumerate(row):
            parts.append(value.rjust(widths[index]) if align[index] == "r" else value.ljust(widths[index]))
        return "  ".join(parts)

    lines = [format_row(header), format_row(["-" * width for width in widths])]
    lines.extend(format_row(row) for row in cells)
    return "\n".join(lines) + "\n"


_RENDER = {
    "init": _render_path,
    "path": _render_path,
    "ingest": _render_ingest,
    "sessions": _render_sessions,
    "summary": _render_summary,
    "timeline": _render_timeline,
    "actions": _render_actions,
    "action": _render_action,
    "repeats": _render_repeats,
    "cost": _render_cost,
    "runaway": _render_runaway,
    "report": _render_report,
    "scope": _render_scope,
    "prune": _render_prune,
    "sql": _render_sql,
}
