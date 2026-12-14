#!/usr/bin/env python3
"""Write the synthetic JSONL fixtures. Run from anywhere:

    python3 core/skills/agent-history/tests/generate_fixtures.py

Nothing in these files is a real secret. Token-shaped strings are not used;
redaction tests build those in memory.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "fixtures"

BASIC_SESSION = "11111111-1111-4111-8111-111111111111"
PROMPT_UUID = "11111111-2222-4333-8444-555555555555"
REVIEW_STATUS = [
    "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
    "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
    "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4",
]
REVIEW_RUNAWAY = "cccccccc-cccc-4ccc-8ccc-ccccccccccc5"
CODEX_SESSION = "22222222-2222-4222-8222-222222222222"

SMALL_USAGE = {
    "input_tokens": 1000,
    "output_tokens": 200,
    "cache_read_input_tokens": 8000,
    "cache_creation_input_tokens": 0,
}
LARGE_USAGE = {
    "input_tokens": 200000,
    "output_tokens": 80000,
    "cache_read_input_tokens": 2000000,
    "cache_creation_input_tokens": 100000,
}
BASIC_USAGE_1 = {
    "input_tokens": 10,
    "output_tokens": 4,
    "cache_read_input_tokens": 100,
    "cache_creation_input_tokens": 30,
    "cache_creation": {"ephemeral_5m_input_tokens": 20, "ephemeral_1h_input_tokens": 10},
}
BASIC_USAGE_2 = {
    "input_tokens": 12,
    "output_tokens": 6,
    "cache_read_input_tokens": 100,
    "cache_creation_input_tokens": 0,
}
BASIC_USAGE_3 = {
    "input_tokens": 14,
    "output_tokens": 3,
    "cache_read_input_tokens": 100,
    "cache_creation_input_tokens": 0,
}


def main() -> None:
    _basic()
    _review()
    _codex()
    print(FIXTURES)


def _basic() -> None:
    project = FIXTURES / "claude_basic" / "projects" / "-tmp-widget-shop"
    records = [
        _claude(
            "user",
            PROMPT_UUID,
            "2026-12-01T15:00:00.000Z",
            message={"role": "user", "content": "Add a status command"},
            promptId="prompt-1",
        ),
        _claude(
            "assistant",
            "11111111-2222-4333-8444-555555555501",
            "2026-12-01T15:00:01.000Z",
            parentUuid=PROMPT_UUID,
            message={
                "id": "msg_1",
                "model": "claude-sonnet-4-5",
                "role": "assistant",
                "content": [{"type": "thinking", "thinking": "DISTINCTIVE-THINKING-TEXT"}],
                "usage": BASIC_USAGE_1,
            },
        ),
        _claude(
            "assistant",
            "11111111-2222-4333-8444-555555555502",
            "2026-12-01T15:00:01.000Z",
            parentUuid="11111111-2222-4333-8444-555555555501",
            message={
                "id": "msg_1",
                "model": "claude-sonnet-4-5",
                "role": "assistant",
                "content": [{"type": "tool_use", "id": "toolu_status", "name": "Bash", "input": {"command": "git status"}}],
                "usage": BASIC_USAGE_1,
            },
        ),
        _claude(
            "user",
            "11111111-2222-4333-8444-555555555503",
            "2026-12-01T15:00:03.000Z",
            parentUuid="11111111-2222-4333-8444-555555555502",
            message={
                "role": "user",
                "content": [{"type": "tool_result", "tool_use_id": "toolu_status", "content": "On branch main\nnothing to commit"}],
            },
        ),
        _claude(
            "assistant",
            "11111111-2222-4333-8444-555555555504",
            "2026-12-01T15:00:04.000Z",
            message={
                "id": "msg_2",
                "model": "claude-sonnet-4-5",
                "role": "assistant",
                "content": [{"type": "text", "text": "I'll read the entry point."}],
                "usage": BASIC_USAGE_2,
            },
        ),
        _claude(
            "assistant",
            "11111111-2222-4333-8444-555555555505",
            "2026-12-01T15:00:04.000Z",
            message={
                "id": "msg_2",
                "model": "claude-sonnet-4-5",
                "role": "assistant",
                "content": [{"type": "tool_use", "id": "toolu_read", "name": "Read", "input": {"file_path": "src/app.py"}}],
                "usage": BASIC_USAGE_2,
            },
        ),
        _claude(
            "user",
            "11111111-2222-4333-8444-555555555506",
            "2026-12-01T15:00:05.000Z",
            message={
                "role": "user",
                "content": [
                    {
                        "type": "tool_result",
                        "tool_use_id": "toolu_read",
                        "content": [
                            {"type": "text", "text": "alpha"},
                            {"type": "text", "text": "beta"},
                            {"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": "IMAGEDATA"}},
                        ],
                    }
                ],
            },
        ),
        _claude(
            "assistant",
            "11111111-2222-4333-8444-555555555507",
            "2026-12-01T15:00:06.000Z",
            message={
                "id": "msg_3",
                "model": "claude-sonnet-4-5",
                "role": "assistant",
                "content": [{"type": "tool_use", "id": "toolu_false", "name": "Bash", "input": {"command": "false"}}],
                "usage": BASIC_USAGE_3,
            },
        ),
        _claude(
            "user",
            "11111111-2222-4333-8444-555555555508",
            "2026-12-01T15:00:07.000Z",
            message={"role": "user", "content": [{"type": "tool_result", "tool_use_id": "toolu_false", "content": "command failed", "is_error": True}]},
            toolUseResult={"stdout": "", "stderr": "command failed", "exitCode": 1},
        ),
        _claude(
            "system",
            "11111111-2222-4333-8444-555555555509",
            "2026-12-01T15:00:08.000Z",
            subtype="turn_duration",
            durationMs=8000,
            content="turn took 4s",
        ),
        _claude(
            "user",
            PROMPT_UUID,
            "2026-12-01T15:00:00.000Z",
            message={"role": "user", "content": "Add a status command"},
            promptId="prompt-1",
        ),
    ]
    _write_jsonl(project / f"{BASIC_SESSION}.jsonl", records, partial='{"type":"assistant","uuid":"partial"')
    sub = project / BASIC_SESSION / "subagents"
    _write_jsonl(
        sub / "agent-explorer.jsonl",
        [
            _claude(
                "user",
                "11111111-2222-4333-8444-555555555601",
                "2026-12-01T15:01:00.000Z",
                session_id=BASIC_SESSION,
                message={"role": "user", "content": "Find the entry point"},
            ),
            _claude(
                "assistant",
                "11111111-2222-4333-8444-555555555602",
                "2026-12-01T15:01:01.000Z",
                session_id=BASIC_SESSION,
                message={
                    "id": "msg_sub",
                    "model": "claude-haiku-4-5",
                    "role": "assistant",
                    "content": [{"type": "tool_use", "id": "toolu_sub_read", "name": "Read", "input": {"file_path": "README.md"}}],
                    "usage": {"input_tokens": 5, "output_tokens": 1, "cache_read_input_tokens": 0, "cache_creation_input_tokens": 0},
                },
            ),
            _claude(
                "user",
                "11111111-2222-4333-8444-555555555603",
                "2026-12-01T15:01:02.000Z",
                session_id=BASIC_SESSION,
                message={"role": "user", "content": [{"type": "tool_result", "tool_use_id": "toolu_sub_read", "content": "widget shop"}]},
            ),
        ],
    )
    meta = {
        "agentType": "Explore",
        "description": "Find the entry point",
    }
    (sub / "agent-explorer.meta.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")


def _review() -> None:
    widget = FIXTURES / "review" / "projects" / "-tmp-widget-shop"
    other = FIXTURES / "review" / "projects" / "-tmp-other-app"
    scripts = [
        "python3 -c 'print(1)'",
        "python3 -c 'print(2)'",
        'python3  -c "print(3)"',
    ]
    starts = [
        datetime(2026, 12, 10, 15, tzinfo=timezone.utc),
        datetime(2026, 12, 10, 16, tzinfo=timezone.utc),
        datetime(2026, 12, 10, 17, tzinfo=timezone.utc),
    ]
    for session_id, script, start in zip(REVIEW_STATUS[:3], scripts, starts, strict=True):
        _write_jsonl(
            widget / f"{session_id}.jsonl",
            _tool_session(
                session_id=session_id,
                cwd="/tmp/widget-shop",
                start=start,
                model="claude-sonnet-4-5",
                title="Check status and diff",
                commands=["git status", "git diff --stat", script],
                usage=SMALL_USAGE,
            ),
        )
    _write_jsonl(
        other / f"{REVIEW_STATUS[3]}.jsonl",
        _tool_session(
            session_id=REVIEW_STATUS[3],
            cwd="/tmp/other-app",
            start=datetime(2026, 12, 10, 18, tzinfo=timezone.utc),
            model="claude-sonnet-4-5",
            title="Check the other app",
            commands=["git status"],
            usage=SMALL_USAGE,
        ),
    )
    _write_jsonl(
        widget / f"{REVIEW_RUNAWAY}.jsonl",
        _tool_session(
            session_id=REVIEW_RUNAWAY,
            cwd="/tmp/widget-shop",
            start=datetime(2026, 12, 11, 9, tzinfo=timezone.utc),
            model="claude-opus-4-5",
            title="Keep running the tests",
            commands=["npm test"] * 6,
            usage=LARGE_USAGE,
            errors=True,
        ),
    )


def _codex() -> None:
    path = (
        FIXTURES
        / "codex_basic"
        / "sessions"
        / "2026"
        / "12"
        / "10"
        / f"rollout-2026-12-10T15-04-01.000Z-{CODEX_SESSION}.jsonl"
    )
    records = [
        {
            "timestamp": "2026-12-10T15:04:01.000Z",
            "type": "session_meta",
            "payload": {
                "id": CODEX_SESSION,
                "cwd": "/tmp/widget-shop",
                "originator": "Codex Desktop",
                "cli_version": "0.50.0",
            },
        },
        {
            "timestamp": "2026-12-10T15:04:02.000Z",
            "type": "turn_context",
            "payload": {"model": "gpt-5.4", "cwd": "/tmp/widget-shop"},
        },
        {
            "timestamp": "2026-12-10T15:04:03.000Z",
            "type": "response_item",
            "payload": {"role": "user", "content": [{"type": "input_text", "text": "Run the tests"}]},
        },
        {
            "timestamp": "2026-12-10T15:04:04.000Z",
            "type": "response_item",
            "payload": {
                "type": "function_call",
                "name": "exec_command",
                "call_id": "call_1",
                "arguments": json.dumps({"cmd": "git status"}),
            },
        },
        {
            "timestamp": "2026-12-10T15:04:05.000Z",
            "type": "response_item",
            "payload": {"type": "function_call_output", "call_id": "call_1", "output": "clean\n"},
        },
        {
            "timestamp": "2026-12-10T15:04:06.000Z",
            "type": "event_msg",
            "payload": {
                "type": "token_count",
                "info": {
                    "last_token_usage": {
                        "input_tokens": 100,
                        "cached_input_tokens": 40,
                        "output_tokens": 10,
                    }
                },
            },
        },
    ]
    _write_jsonl(path, records)


def _tool_session(*, session_id, cwd, start, model, title, commands, usage, errors=False):
    records = [
        _claude(
            "user",
            f"{session_id}-user",
            _stamp(start),
            session_id=session_id,
            cwd=cwd,
            message={"role": "user", "content": title},
        )
    ]
    for index, command in enumerate(commands):
        tool_id = f"{session_id}-t{index}"
        message = {
            "id": f"{session_id}-m{index}",
            "model": model,
            "role": "assistant",
            "content": [{"type": "tool_use", "id": tool_id, "name": "Bash", "input": {"command": command}}],
        }
        if index == 0:
            message["usage"] = usage
        records.append(
            _claude(
                "assistant",
                f"{session_id}-a{index}",
                _stamp(start + timedelta(seconds=1 + index * 2)),
                session_id=session_id,
                cwd=cwd,
                message=message,
            )
        )
        block = {"type": "tool_result", "tool_use_id": tool_id, "content": "failed" if errors else "ok"}
        extra = {}
        if errors:
            block["is_error"] = True
            extra["toolUseResult"] = {"exitCode": 1, "stderr": "failed"}
        records.append(
            _claude(
                "user",
                f"{session_id}-r{index}",
                _stamp(start + timedelta(seconds=2 + index * 2)),
                session_id=session_id,
                cwd=cwd,
                message={"role": "user", "content": [block]},
                **extra,
            )
        )
    return records


def _claude(kind, uuid, timestamp, session_id=BASIC_SESSION, cwd="/tmp/widget-shop", **extra):
    record = {
        "type": kind,
        "uuid": uuid,
        "sessionId": session_id,
        "timestamp": timestamp,
        "cwd": cwd,
        "gitBranch": "main",
        "version": "2.1.50",
        "isSidechain": False,
    }
    record.update(extra)
    return record


def _stamp(moment: datetime) -> str:
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def _write_jsonl(path: Path, records: list[dict], partial: str | None = None) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    body = "".join(json.dumps(record, separators=(",", ":"), ensure_ascii=True) + "\n" for record in records)
    data = body.encode("ascii")
    if partial is not None:
        data += partial.encode("ascii")
    path.write_bytes(data)


if __name__ == "__main__":
    main()
