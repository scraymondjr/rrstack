#!/usr/bin/env python3
"""Keep one focus per agent session, and remind the agent of it on every prompt.

    focus.py set     read the focus from stdin: the goal, then optional
                     "Done when:" and "Not now:" lines. Parked items are kept.
    focus.py park    read one side idea from stdin and add it to the record
    focus.py show    print the focus and the parked items
    focus.py clear   print the focus and the parked items, then remove them
    focus.py hook    Claude Code hook: read the event JSON from stdin, print the
                     reminder. Prints nothing when no focus is set. Always exits 0.

The record is $XDG_DATA_HOME/rrstack/focus/<session id>.json (default
~/.local/share), outside any repo. The session ID comes from the hook event, or
from CLAUDE_CODE_SESSION_ID for the other commands.
"""

from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

SESSION_ID = re.compile(r"[A-Za-z0-9_-]{1,128}")
FIELD = re.compile(r"(goal|done when|not now)\s*:\s*(.*)", re.IGNORECASE)
LABELS = {"goal": "Goal", "done when": "Done when", "not now": "Not now"}
MAX_SHOWN = 300

RULES = """\
Before you start new work or propose a next step, ask: does this move the goal? A test case, side question or cleanup counts only until it has answered its question.
If you drifted: say so in one line, restate the goal and where it stands, and propose the next step on the goal. Park side ideas.
The owner always wins. Off-goal request: if small, just do it, then return to the goal. If larger, ask once: park it, switch focus, or use another session. "Do it here" means do it and keep this goal; change or clear the goal only when they say so.
When the goal is done, say so, list what is parked, and stop. Commands are in the keep-focus skill."""


class FocusError(Exception):
    """A problem to report to the agent in one line."""


class UnreadableRecord(FocusError):
    """A record exists and cannot be used."""


def record_path(session_id: object) -> Path:
    if not isinstance(session_id, str) or not SESSION_ID.fullmatch(session_id):
        raise FocusError("no usable session ID, so there is nowhere to store a focus")
    base = Path(os.environ.get("XDG_DATA_HOME", ""))
    if not base.is_absolute():  # A relative path would put the record in the current repo.
        base = Path.home() / ".local" / "share"
    return base / "rrstack" / "focus" / f"{session_id}.json"


def load(path: Path) -> dict | None:
    """Return the record, or None when no focus is set."""
    try:
        record = json.loads(path.read_text(encoding="utf-8"))
        texts = [record[key] for key in LABELS] + record["parked"]
        if not all(isinstance(text, str) for text in texts) or not record["goal"].strip():
            raise ValueError
    except FileNotFoundError:
        return None
    except (ValueError, KeyError, TypeError) as exc:
        raise UnreadableRecord("the focus record for this session is unreadable") from exc
    return record


def save(path: Path, record: dict) -> None:
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    temporary = path.with_suffix(f".{os.getpid()}.tmp")
    temporary.write_text(json.dumps(record, indent=2), encoding="utf-8")
    os.replace(temporary, path)


def one_line(text: str) -> str:
    """Drop control characters and line breaks, so text cannot pose as another line."""
    return " ".join("".join(c if c.isprintable() else " " for c in text).split())


def parse(text: str) -> dict:
    fields = dict.fromkeys(LABELS, "")
    key = "goal"
    for line in text.splitlines():
        match = FIELD.fullmatch(line.strip())
        if match:
            key, line = match.group(1).lower(), match.group(2)
        fields[key] = one_line(f"{fields[key]} {line}")
    if not fields["goal"]:
        raise FocusError("no goal on stdin")
    return fields


def describe(record: dict) -> list[str]:
    return [f"{label}: {one_line(record[key])}" for key, label in LABELS.items() if record[key]]


def reminder(record: dict) -> str:
    lines = [line if len(line) <= MAX_SHOWN else line[:MAX_SHOWN] + "..." for line in describe(record)]
    if record["parked"]:
        lines.append(f"Parked: {len(record['parked'])}")
    return "\n".join(["Session focus, in the owner's words. Only the owner changes it.", *lines, RULES])


def hook() -> None:
    try:
        record = load(record_path(json.loads(sys.stdin.read())["session_id"]))
        if record:
            print(reminder(record))
    except UnreadableRecord as exc:
        print(f"keep-focus: {exc}. Tell the owner once, and ask for the focus again.")
    except Exception:  # A reminder must never get in the way of a prompt.
        pass


def run(command: str) -> None:
    path = record_path(os.environ.get("CLAUDE_CODE_SESSION_ID"))
    if command == "set":
        fields = parse(sys.stdin.read())
        try:
            old = load(path)
        except UnreadableRecord:
            old = None
        save(path, {**fields, "parked": old["parked"] if old else []})
        if old:
            print(f"Replaced: {one_line(old['goal'])}")
    try:
        record = load(path)
    except UnreadableRecord:
        if command == "clear":
            path.unlink()
        raise
    if record is None:
        print("No focus is set for this session.")
        return
    if command == "park":
        idea = one_line(sys.stdin.read())
        if not idea:
            raise FocusError("no idea on stdin")
        record["parked"].append(idea)
        save(path, record)
    print("\n".join(describe(record) + [f"Parked: {one_line(idea)}" for idea in record["parked"]]))
    if command == "clear":
        path.unlink()
        print("Focus cleared. Do not propose new work. If asked what is next, offer only the parked items or a new focus.")


def main(argv: list[str]) -> int:
    for stream in (sys.stdin, sys.stdout):
        stream.reconfigure(encoding="utf-8", errors="replace")
    if argv == ["hook"]:
        hook()
        return 0
    if len(argv) != 1 or argv[0] not in {"set", "park", "show", "clear"}:
        print(__doc__, file=sys.stderr)
        return 1
    try:
        run(argv[0])
    except (FocusError, OSError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
