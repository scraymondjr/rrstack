"""Parse Codex rollout JSONL into the same events Claude Code produces.

Codex writes `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl`. Each line is an
envelope `{timestamp, type, payload}`. Usage is read from `token_count`
events. A `token_usage_record` with a response id wins when both are present,
so a rollout that writes the same usage twice is stored once.
"""

from __future__ import annotations

import json

from agent_history.events import (
    ActionEnd,
    ActionStart,
    Line,
    Message,
    ParseContext,
    Usage,
    codex_usage,
    dump_input,
    extract_command,
    text_of,
)

Event = Message | ActionStart | ActionEnd | Usage


def parse_codex_lines(
    lines: list[Line], ctx: ParseContext
) -> tuple[ParseContext, list[Event], list[str]]:
    events: list[Event] = []
    warnings: list[str] = []
    for line in lines:
        text = line.text.strip().lstrip("\ufeff")
        if not text:
            continue
        try:
            obj = json.loads(text)
        except json.JSONDecodeError:
            warnings.append(f"skipping invalid JSON at byte {line.offset}")
            continue
        if not isinstance(obj, dict):
            warnings.append(f"skipping non-object JSON at byte {line.offset}")
            continue
        events.extend(_envelope(obj, line.offset, ctx))
    return ctx, events, warnings


def _envelope(obj: dict, offset: int, ctx: ParseContext) -> list[Event]:
    timestamp = ctx.note_time(obj.get("timestamp"))
    kind = obj.get("type")
    payload = obj.get("payload") if isinstance(obj.get("payload"), dict) else {}
    if kind == "session_meta":
        _session_meta(payload, ctx)
        return []
    if kind == "turn_context":
        model = payload.get("model")
        if isinstance(model, str) and model:
            ctx.model = model
        cwd = payload.get("cwd")
        if isinstance(cwd, str) and cwd:
            ctx.cwd = cwd
        return []
    if kind == "response_item":
        return _response_item(payload, offset, timestamp, ctx)
    if kind == "event_msg":
        return _event_msg(payload, offset, timestamp, ctx)
    if kind == "token_usage_record":
        return _usage_record(payload, offset, timestamp, ctx)
    if kind == "compacted":
        return [
            Message(
                external_id=f"compact:{offset}",
                ordinal=offset,
                block_index=0,
                role="system",
                kind="summary",
                text="compacted",
                timestamp=timestamp,
            )
        ]
    return []


def _session_meta(payload: dict, ctx: ParseContext) -> None:
    session_id = payload.get("id") or payload.get("session_id")
    if isinstance(session_id, str) and session_id:
        ctx.external_id = session_id
    cwd = payload.get("cwd")
    if isinstance(cwd, str) and cwd:
        ctx.cwd = cwd
    version = payload.get("cli_version")
    if isinstance(version, str) and version:
        ctx.harness_version = version
    model = payload.get("model")
    if isinstance(model, str) and model and not ctx.model:
        ctx.model = model


def _response_item(payload: dict, offset: int, timestamp: str | None, ctx: ParseContext) -> list[Event]:
    item_type = payload.get("type")
    if item_type in {"function_call", "custom_tool_call"}:
        return [_tool_call(payload, offset, timestamp)]
    if item_type in {"function_call_output", "custom_tool_call_output"}:
        return [_tool_output(payload, offset, timestamp)]
    if item_type in {None, "message", "agent_message"} or payload.get("role") or payload.get("message"):
        return _message(payload, offset, timestamp, ctx)
    return []


def _tool_call(payload: dict, offset: int, timestamp: str | None) -> ActionStart:
    name = payload.get("name") if isinstance(payload.get("name"), str) else "unknown"
    call_id = payload.get("call_id") or payload.get("id") or f"call:{offset}"
    raw = payload.get("arguments", payload.get("input"))
    parsed: object = raw
    if isinstance(raw, str):
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            parsed = raw
    return ActionStart(
        external_id=str(call_id),
        ordinal=offset,
        block_index=0,
        tool=name,
        command=extract_command(name, parsed if isinstance(parsed, dict) else raw),
        input_text=dump_input(parsed),
        started_at=timestamp,
    )


def _tool_output(payload: dict, offset: int, timestamp: str | None) -> ActionEnd:
    call_id = payload.get("call_id") or payload.get("id") or f"call:{offset}"
    output, exit_code, is_error = _output_fields(payload)
    return ActionEnd(
        external_id=str(call_id),
        ordinal=offset,
        output_text=output,
        is_error=is_error,
        exit_code=exit_code,
        ended_at=timestamp,
    )


def _output_fields(payload: dict) -> tuple[str, int | None, bool]:
    raw = payload.get("output", payload.get("content"))
    exit_code = _exit_code(payload)
    if isinstance(raw, dict):
        nested = _exit_code(raw)
        if nested is not None:
            exit_code = nested
        if "content" in raw:
            text = text_of(raw.get("content"))
        else:
            text = text_of(raw)
    else:
        text = text_of(raw)
    is_error = bool(payload.get("is_error"))
    if exit_code is None:
        exit_code = 1 if is_error else 0
    elif exit_code != 0:
        is_error = True
    return text, exit_code, is_error


def _exit_code(payload: dict) -> int | None:
    for key in ("exit_code", "exitCode", "code"):
        value = payload.get(key)
        if isinstance(value, int) and not isinstance(value, bool):
            return value
    return None


def _message(payload: dict, offset: int, timestamp: str | None, ctx: ParseContext) -> list[Event]:
    role = payload.get("role")
    if not isinstance(role, str) or not role:
        if payload.get("type") == "agent_message":
            role = "assistant"
        else:
            role = "user"
    text = text_of(payload.get("content"))
    if not text and isinstance(payload.get("message"), str):
        text = payload["message"]
    if not text.strip():
        return []
    if role == "user" and not ctx.title:
        ctx.title = " ".join(text.split())[:200]
    external = payload.get("id") if isinstance(payload.get("id"), str) else f"msg:{offset}"
    kind = "assistant" if role == "assistant" else "prompt"
    return [
        Message(
            external_id=external,
            ordinal=offset,
            block_index=0,
            role=role,
            kind=kind,
            text=text,
            timestamp=timestamp,
            model=ctx.model if role == "assistant" else None,
        )
    ]


def _event_msg(payload: dict, offset: int, timestamp: str | None, ctx: ParseContext) -> list[Event]:
    if payload.get("type") == "token_usage_record":
        return _usage_record(payload, offset, timestamp, ctx)
    if payload.get("type") != "token_count":
        return []
    info = payload.get("info") if isinstance(payload.get("info"), dict) else {}
    last = info.get("last_token_usage")
    if not isinstance(last, dict):
        return []
    stamp = timestamp or "none"
    signature = (
        f"{last.get('input_tokens')}:{last.get('cached_input_tokens')}:"
        f"{last.get('output_tokens')}:{stamp}"
    )
    return [
        codex_usage(
            last,
            external_id=f"token:{signature}",
            model=ctx.model,
            timestamp=timestamp,
            source="token_count",
        )
    ]


def _usage_record(payload: dict, offset: int, timestamp: str | None, ctx: ParseContext) -> list[Event]:
    response_id = payload.get("response_id") or payload.get("id")
    usage = payload.get("token_usage") or payload.get("last_token_usage") or payload
    if not isinstance(usage, dict) or not isinstance(response_id, str) or not response_id:
        return []
    if "input_tokens" not in usage and "output_tokens" not in usage:
        return []
    return [
        codex_usage(
            usage,
            external_id=f"record:{response_id}",
            model=ctx.model,
            timestamp=timestamp,
            source="record",
        )
    ]
