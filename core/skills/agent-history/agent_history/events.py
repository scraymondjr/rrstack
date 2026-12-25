"""Shared parse events and small text helpers."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime, timezone


def parse_ts(value: object) -> datetime | None:
    if not isinstance(value, str) or not value.strip():
        return None
    text = value.strip()
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def canon_ts(value: object) -> str | None:
    parsed = parse_ts(value)
    if parsed is None:
        return None
    millis = parsed.microsecond // 1000
    return parsed.strftime("%Y-%m-%dT%H:%M:%S.") + f"{millis:03d}Z"


def utc_now() -> str:
    return canon_ts(datetime.now(timezone.utc).isoformat()) or ""


def as_int(value: object) -> int | None:
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        return int(value)
    return None


def nonneg(value: object) -> int:
    number = as_int(value)
    if number is None or number < 0:
        return 0
    return number


@dataclass
class Line:
    offset: int
    text: str


@dataclass
class ParseContext:
    external_id: str | None = None
    cwd: str | None = None
    git_branch: str | None = None
    model: str | None = None
    harness_version: str | None = None
    title: str | None = None
    started_at: str | None = None
    ended_at: str | None = None
    agent_type: str | None = None

    def note_time(self, value: object) -> str | None:
        stamped = canon_ts(value)
        if stamped is None:
            return None
        if self.started_at is None or stamped < self.started_at:
            self.started_at = stamped
        if self.ended_at is None or stamped > self.ended_at:
            self.ended_at = stamped
        return stamped


@dataclass
class Message:
    external_id: str
    ordinal: int
    block_index: int
    role: str
    kind: str
    text: str
    timestamp: str | None = None
    turn_id: str | None = None
    model: str | None = None
    parent_external_id: str | None = None


@dataclass
class ActionStart:
    external_id: str
    ordinal: int
    block_index: int
    tool: str
    command: str | None
    input_text: str
    started_at: str | None = None


@dataclass
class ActionEnd:
    external_id: str
    ordinal: int
    output_text: str
    is_error: bool
    exit_code: int | None
    ended_at: str | None = None


@dataclass
class Usage:
    external_id: str
    model: str | None
    input_tokens: int
    output_tokens: int
    cache_read_tokens: int
    cache_write_tokens: int
    cache_write_1h_tokens: int
    timestamp: str | None = None
    source: str = "native"


SHELL_TOOLS = frozenset(
    {
        "bash",
        "shell",
        "powershell",
        "cmd",
        "exec",
        "exec_command",
        "shell_command",
    }
)


def text_of(content: object) -> str:
    """Flatten a Claude or Codex content value to text. Images become a marker."""
    if content is None:
        return ""
    if isinstance(content, str):
        return content
    if isinstance(content, (int, float)) and not isinstance(content, bool):
        return str(content)
    if isinstance(content, list):
        parts = [text_of(item) for item in content]
        return "\n".join(part for part in parts if part)
    if isinstance(content, dict):
        kind = content.get("type")
        if kind == "image":
            return "[image]"
        if "text" in content and isinstance(content["text"], str):
            return content["text"]
        if "content" in content:
            return text_of(content["content"])
        if "stdout" in content or "stderr" in content:
            chunks = []
            for key in ("stdout", "stderr"):
                value = content.get(key)
                if isinstance(value, str) and value:
                    chunks.append(value)
            return "\n".join(chunks)
        return ""
    return ""


def dump_input(payload: object) -> str:
    if payload is None:
        return ""
    if isinstance(payload, str):
        return payload
    return json.dumps(payload, sort_keys=True, ensure_ascii=False, default=str)


def extract_command(tool: str, payload: object) -> str | None:
    lowered = tool.lower()
    if isinstance(payload, str):
        return payload if lowered in SHELL_TOOLS and payload.strip() else None
    if not isinstance(payload, dict):
        return None
    if lowered in SHELL_TOOLS:
        for key in ("command", "cmd", "script"):
            value = payload.get(key)
            if isinstance(value, str) and value.strip():
                return value
    for key in ("file_path", "path", "pattern", "glob", "query", "url"):
        value = payload.get(key)
        if isinstance(value, str) and value.strip():
            return value
    return None


def claude_usage(usage: dict, *, external_id: str, model: str | None, timestamp: str | None) -> Usage:
    """Map a Claude `message.usage` object. Input tokens are the uncached portion."""
    cache_read = nonneg(usage.get("cache_read_input_tokens", usage.get("cache_read_tokens")))
    created = nonneg(usage.get("cache_creation_input_tokens", usage.get("cache_write_tokens")))
    five: int | None = None
    one_hour: int | None = None
    breakdown = usage.get("cache_creation")
    if isinstance(breakdown, dict):
        if as_int(breakdown.get("ephemeral_5m_input_tokens")) is not None:
            five = nonneg(breakdown.get("ephemeral_5m_input_tokens"))
        if as_int(breakdown.get("ephemeral_1h_input_tokens")) is not None:
            one_hour = nonneg(breakdown.get("ephemeral_1h_input_tokens"))
    if five is None and one_hour is None:
        five, one_hour = created, 0
    else:
        five = 0 if five is None else five
        one_hour = 0 if one_hour is None else one_hour
    return Usage(
        external_id=external_id,
        model=model,
        input_tokens=nonneg(usage.get("input_tokens")),
        output_tokens=nonneg(usage.get("output_tokens")),
        cache_read_tokens=cache_read,
        cache_write_tokens=five,
        cache_write_1h_tokens=one_hour,
        timestamp=timestamp,
        source="claude",
    )


def codex_usage(usage: dict, *, external_id: str, model: str | None, timestamp: str | None, source: str) -> Usage:
    """Map a Codex token object.

    `input_tokens` on Codex includes cached tokens. The stored input column is
    the uncached remainder so the same price formula works for every harness.
    """
    raw_input = nonneg(usage.get("input_tokens"))
    cached = nonneg(usage.get("cached_input_tokens", usage.get("cache_read_input_tokens")))
    if "cached_input_tokens" in usage and cached <= raw_input:
        raw_input -= cached
    output = nonneg(usage.get("output_tokens"))
    if output == 0:
        output = nonneg(usage.get("reasoning_output_tokens"))
    return Usage(
        external_id=external_id,
        model=model,
        input_tokens=raw_input,
        output_tokens=output,
        cache_read_tokens=cached,
        cache_write_tokens=nonneg(usage.get("cache_creation_input_tokens")),
        cache_write_1h_tokens=0,
        timestamp=timestamp,
        source=source,
    )
