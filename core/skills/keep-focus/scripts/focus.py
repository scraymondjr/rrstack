#!/usr/bin/env python3
"""Keep one focus per agent session, and remind the agent of it on every prompt.

    focus.py set     read the focus from stdin: the goal, then optional
                     "Done when:", "Limits:", "Not now:" and "Keep going: yes"
                     lines. Parked items and decisions are kept.
    focus.py park    read one side idea from stdin and add it to the record
    focus.py decide  read a decision from stdin, with "Why:" and "Undo:" lines,
                     and add it to the record with the time
    focus.py waiting read why the agent is waiting on the owner from stdin.
                     The owner's next prompt ends the wait
    focus.py done    mark the goal as met, pending the owner's word
    focus.py show    print the focus, its state, parked items and decisions
    focus.py clear   print the same, then remove the record
    focus.py hook    Claude Code hook: read the event JSON from stdin. On a prompt
                     or after compaction, print the reminder. On Stop, push back
                     once if the goal has "Keep going: yes" and is not done or
                     waiting. Prints nothing when no focus is set. Always exits 0.

The record is $XDG_DATA_HOME/rrstack/focus/<session id>.json (default
~/.local/share), outside any repo. The session ID comes from the hook event, or
from CLAUDE_CODE_SESSION_ID for the other commands.
"""

from __future__ import annotations

import contextlib
import fcntl
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

SESSION_ID = re.compile(r"[A-Za-z0-9_-]{1,128}")
LABELS = {"goal": "Goal", "done when": "Done when", "limits": "Limits", "not now": "Not now", "keep going": "Keep going"}
DECISION = {"decision": "Decided", "why": "Why", "undo": "Undo"}
DEFAULTS = {"parked": [], "decisions": [], "pushbacks": [], "state": "", "waiting": "", "pushed_back": False}
# Claude Code also sends these through UserPromptSubmit. They are not the owner speaking.
NOT_OWNER = ("<task-notification", "<agent-message", "<cross-session-message", "[SYSTEM NOTIFICATION")
OPTED_IN = re.compile(r"yes\W*", re.IGNORECASE)
MAX_SHOWN = 300

RULES = """\
Before you start new work or propose a next step, ask: does this move the goal? A test case, side question or cleanup counts only until it has answered its question.
If you drifted: say so in one line, restate the goal and where it stands, and propose the next step on the goal. Park side ideas.
The owner always wins. Off-goal request: if small, just do it, then return to the goal. If larger, ask once: park it, switch focus, or use another session. "Do it here" means do it and keep this goal; change or clear the goal only when they say so.
When the goal is done, say so, list what is parked, and stop. Commands are in the keep-focus skill."""

KEEP_GOING = """\
Keep going is recorded as approved by the owner. Take the routine steps to "Done when" without asking, within the permissions you already have and any stricter repo or owner rules. Decide reversible, contained, cheap choices yourself and log each with focus.py decide.
Always stop for: going live, spending past the limit, deletes that cannot be recovered, private data going somewhere new, messages or posts to other people that the owner did not ask for, sign-ins only the owner can do, product choices that are hard to undo. Run focus.py waiting, ask all questions in one message with a recommended answer each, and carry on with other work on the goal.
Before you say done: a fresh reviewer that did not do the work checks it against "Done when". Then run focus.py done and send one summary: result, decisions you made alone and how to undo each, what is unverified."""

PUSH_BACK = (
    "keep-focus: this goal is not marked done (Done when: {done}). "
    "If you stopped to ask the owner, run focus.py waiting with the reason and stop again. "
    "Otherwise carry on with the next step. "
    "If it is met, have a fresh reviewer check it, then run focus.py done."
)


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
        record = {**dict.fromkeys(LABELS, ""), **DEFAULTS, **json.loads(path.read_text(encoding="utf-8"))}
        texts = [record[key] for key in LABELS] + record["parked"] + record["pushbacks"] + [record["state"], record["waiting"]]
        texts += [decision[key] for decision in record["decisions"] for key in DECISION]
        if not all(isinstance(text, str) for text in texts) or not record["goal"].strip():
            raise ValueError
        if record["state"] not in {"", "waiting", "done"} or not isinstance(record["pushed_back"], bool):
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


@contextlib.contextmanager
def locked(path: Path):
    """One writer at a time. Subagents and parallel tool calls share the session's record."""
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with open(path.with_suffix(".lock"), "w", encoding="utf-8") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def parse(text: str, labels: dict, required: tuple) -> dict:
    """Split labelled lines into fields. Lines before the first label belong to the first field."""
    field = re.compile(rf"({'|'.join(labels)})\s*:\s*(.*)", re.IGNORECASE)
    fields = dict.fromkeys(labels, "")
    key = next(iter(labels))
    for line in text.splitlines():
        match = field.fullmatch(line.strip())
        if match:
            key, line = match.group(1).lower(), match.group(2)
        fields[key] = one_line(f"{fields[key]} {line}")
    missing = [labels[key] for key in required if not fields[key]]
    if missing:
        raise FocusError(f"no {' or '.join(missing)} on stdin")
    return fields


def opted_in(record: dict) -> bool:
    return bool(OPTED_IN.fullmatch(one_line(record["keep going"])))


def state(record: dict) -> list[str]:
    if record["state"] == "done":
        return ["State: done, pending the owner's word"]
    if record["state"] == "waiting":
        return [f"State: waiting on the owner: {one_line(record['waiting'])}"]
    return []


def describe(record: dict) -> list[str]:
    return [f"{label}: {one_line(record[key])}" for key, label in LABELS.items() if record[key]] + state(record)


def decisions(record: dict) -> list[str]:
    return [
        f"{one_line(d['at'])} " + ". ".join(f"{label}: {one_line(d[key])}" for key, label in DECISION.items())
        for d in record["decisions"]
    ]


def reminder(record: dict, brief: bool = False) -> str:
    lines = [line if len(line) <= MAX_SHOWN else line[:MAX_SHOWN] + "..." for line in describe(record)]
    if record["parked"]:
        lines.append(f"Parked: {len(record['parked'])}")
    rules = [RULES, KEEP_GOING] if opted_in(record) and not brief else [RULES]
    return "\n".join(["Session focus, in the owner's words. Only the owner changes it.", *lines, *rules])


def stop(event: dict, path: Path) -> None:
    """Push back once on stopping before an opted-in goal is done. Never twice in a row."""
    if event.get("stop_hook_active", False) is not False:
        return
    if event.get("background_tasks") or event.get("session_crons"):
        return  # Paused, not finished: something will wake the session.
    try:
        record = load(path)
    except UnreadableRecord:
        return  # The next prompt reports it. A stop is no place to.
    if not record or not opted_in(record) or not record["done when"] or record["state"] or record["pushed_back"]:
        return
    record["pushed_back"] = True
    record["pushbacks"].append(now())
    save(path, record)  # Saved before blocking, so a failed save can never cause a loop.
    done = one_line(record["done when"])
    done = done if len(done) <= MAX_SHOWN else done[:MAX_SHOWN] + "..."
    print(json.dumps({"decision": "block", "reason": PUSH_BACK.format(done=done)}))


def hook() -> None:
    try:
        event = json.loads(sys.stdin.read())
        path = record_path(event["session_id"])
        if not path.exists():
            return
        with locked(path):
            if event.get("hook_event_name") == "Stop":
                stop(event, path)
                return
            record = load(path)
            woken = str(event.get("prompt", "")).lstrip().startswith(NOT_OWNER)
            if record and event.get("hook_event_name") == "UserPromptSubmit" and not woken:
                if record["state"] == "waiting" or record["pushed_back"]:  # The owner has spoken.
                    record["state"] = "" if record["state"] == "waiting" else record["state"]
                    record.update(waiting="", pushed_back=False)
                    with contextlib.suppress(OSError):  # The reminder matters more. The next prompt saves again.
                        save(path, record)
        if record:
            print(reminder(record, brief=woken))
    except UnreadableRecord as exc:
        print(f"keep-focus: {exc}. Tell the owner once, and ask for the focus again.")
    except Exception:  # A hook must never get in the way of a prompt or a stop.
        pass


def run(command: str) -> None:
    path = record_path(os.environ.get("CLAUDE_CODE_SESSION_ID"))
    if command != "set" and not path.exists():
        print("No focus is set for this session.")
        return
    text = sys.stdin.read() if command in {"set", "park", "decide", "waiting"} else ""  # Before the lock, so it is held briefly.
    with locked(path):
        apply(command, path, text)


def apply(command: str, path: Path, text: str) -> None:
    if command == "set":
        fields = parse(text, LABELS, ("goal",))
        try:
            old = load(path)
        except UnreadableRecord:
            old = None
        kept = ("parked", "decisions", "pushbacks")
        save(path, {**fields, **{key: old[key] if old else [] for key in kept}})
        if old:
            print(f"Replaced: {one_line(old['goal'])}")
        if fields["keep going"] and not opted_in(fields):
            print('Keep going is not a plain "yes", so the push-back on stopping is off.')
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
        idea = one_line(text)
        if not idea:
            raise FocusError("no idea on stdin")
        record["parked"].append(idea)
        save(path, record)
    if command == "decide":
        record["decisions"].append({"at": now(), **parse(text, DECISION, tuple(DECISION))})
        save(path, record)
    if command == "waiting":
        reason = one_line(text)
        if not reason:
            raise FocusError("no reason on stdin")
        save(path, {**record, "state": "waiting", "waiting": reason})
        print("Waiting recorded. Ask the owner now, then carry on with other work on the goal.")
        return
    if command == "done":
        save(path, {**record, "state": "done", "waiting": ""})
        print("\n".join(["Marked done. Only the owner clears the goal.", *[f"Decision: {d}" for d in decisions(record)]]))
        print('Check first: a fresh reviewer that did not do the work checks the result against "Done when". '
              "Then send one summary: result, decisions you made alone and how to undo each, what is unverified.")
        return
    lines = describe(record) + [f"Parked: {one_line(idea)}" for idea in record["parked"]]
    lines += [f"Decision: {d}" for d in decisions(record)]
    if record["pushbacks"]:
        lines.append(f"Stop push-backs: {len(record['pushbacks'])}")
    print("\n".join(lines))
    if command == "clear":
        path.unlink()
        print("Focus cleared. Do not propose new work. If asked what is next, offer only the parked items or a new focus.")


def main(argv: list[str]) -> int:
    for stream in (sys.stdin, sys.stdout):
        stream.reconfigure(encoding="utf-8", errors="replace")
    if argv == ["hook"]:
        hook()
        return 0
    if len(argv) != 1 or argv[0] not in {"set", "park", "decide", "waiting", "done", "show", "clear"}:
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
