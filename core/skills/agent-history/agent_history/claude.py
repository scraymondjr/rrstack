"""Parse Claude Code JSONL transcripts into events.

The format is not a published spec. This parser follows the shape observed in
current Claude Code sessions: one JSON object per line, assistant messages
split across lines that share `message.id`, and tool results recorded as
later `user` lines. Unknown fields and unknown line types are ignored.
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
    as_int,
    claude_usage,
    dump_input,
    extract_command,
    text_of,
)

Event = Message | ActionStart | ActionEnd | Usage


def parse_claude_lines(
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
        _absorb(ctx, obj)
        kind = obj.get("type")
        if kind == "assistant":
            events.extend(_assistant(obj, line.offset, ctx))
        elif kind == "user":
            events.extend(_user(obj, line.offset, ctx))
        elif kind == "system":
            events.extend(_system(obj, line.offset, ctx))
    return ctx, events, warnings


def _absorb(ctx: ParseContext, obj: dict) -> None:
    session_id = obj.get("sessionId")
    if isinstance(session_id, str) and session_id:
        ctx.external_id = session_id
    cwd = obj.get("cwd")
    if isinstance(cwd, str) and cwd:
        ctx.cwd = cwd
    branch = obj.get("gitBranch")
    if isinstance(branch, str) and branch:
        ctx.git_branch = branch
    version = obj.get("version")
    if isinstance(version, str) and version:
        ctx.harness_version = version
    ctx.note_time(obj.get("timestamp"))
    message = obj.get("message")
    if isinstance(message, dict):
        model = message.get("model")
        if isinstance(model, str) and model:
            ctx.model = model


def _parent(obj: dict) -> str | None:
    parent = obj.get("parentUuid")
    return parent if isinstance(parent, str) and parent else None


def _turn(obj: dict) -> str | None:
    prompt = obj.get("promptId")
    return prompt if isinstance(prompt, str) and prompt else None


def _assistant(obj: dict, offset: int, ctx: ParseContext) -> list[Event]:
    message = obj.get("message") if isinstance(obj.get("message"), dict) else {}
    model = message.get("model") if isinstance(message.get("model"), str) else None
    timestamp = ctx.note_time(obj.get("timestamp"))
    events: list[Event] = []
    usage = message.get("usage")
    msg_id = message.get("id") if isinstance(message.get("id"), str) else None
    if isinstance(usage, dict):
        events.append(
            claude_usage(
                usage,
                external_id=msg_id or f"usage:{offset}",
                model=model,
                timestamp=timestamp,
            )
        )
    content = message.get("content")
    if isinstance(content, str):
        blocks: list = [{"type": "text", "text": content}]
    elif isinstance(content, list):
        blocks = content
    else:
        blocks = []
    texts: list[str] = []
    tool_index = 0
    for block in blocks:
        if not isinstance(block, dict):
            continue
        block_type = block.get("type")
        if block_type in {"thinking", "redacted_thinking"}:
            continue
        if block_type == "tool_use":
            tool_id = block.get("id")
            name = block.get("name") if isinstance(block.get("name"), str) else "unknown"
            if not isinstance(tool_id, str) or not tool_id:
                tool_index += 1
                continue
            payload = block.get("input")
            events.append(
                ActionStart(
                    external_id=tool_id,
                    ordinal=offset,
                    block_index=tool_index,
                    tool=name,
                    command=extract_command(name, payload),
                    input_text=dump_input(payload),
                    started_at=timestamp,
                )
            )
            tool_index += 1
            continue
        if block_type == "image":
            texts.append("[image]")
            continue
        piece = text_of(block)
        if piece:
            texts.append(piece)
    joined = "\n".join(texts).strip()
    if joined:
        external = obj.get("uuid") if isinstance(obj.get("uuid"), str) else f"assistant:{offset}"
        events.append(
            Message(
                external_id=external,
                ordinal=offset,
                block_index=0,
                role="assistant",
                kind="assistant",
                text=joined,
                timestamp=timestamp,
                turn_id=_turn(obj),
                model=model,
                parent_external_id=_parent(obj),
            )
        )
    return events


def _user(obj: dict, offset: int, ctx: ParseContext) -> list[Event]:
    message = obj.get("message") if isinstance(obj.get("message"), dict) else {}
    content = message.get("content")
    blocks = content if isinstance(content, list) else []
    tool_blocks = [block for block in blocks if isinstance(block, dict) and block.get("type") == "tool_result"]
    if tool_blocks:
        return _tool_results(obj, offset, ctx, tool_blocks)
    if obj.get("isMeta"):
        return []
    text = text_of(content)
    if not text.strip():
        return []
    kind = "summary" if obj.get("isCompactSummary") else "prompt"
    if kind == "prompt" and not ctx.title:
        ctx.title = " ".join(text.split())[:200]
    external = obj.get("uuid") if isinstance(obj.get("uuid"), str) else f"user:{offset}"
    return [
        Message(
            external_id=external,
            ordinal=offset,
            block_index=0,
            role="user",
            kind=kind,
            text=text,
            timestamp=ctx.note_time(obj.get("timestamp")),
            turn_id=_turn(obj),
            parent_external_id=_parent(obj),
        )
    ]


def _tool_results(obj: dict, offset: int, ctx: ParseContext, blocks: list[dict]) -> list[Event]:
    timestamp = ctx.note_time(obj.get("timestamp"))
    events: list[Event] = []
    for index, block in enumerate(blocks):
        tool_id = block.get("tool_use_id")
        if not isinstance(tool_id, str) or not tool_id:
            continue
        is_error, exit_code = _status(obj, block)
        output = text_of(block.get("content"))
        if not output and len(blocks) == 1:
            output = text_of(obj.get("toolUseResult"))
        events.append(
            ActionEnd(
                external_id=tool_id,
                ordinal=offset,
                output_text=output,
                is_error=is_error,
                exit_code=exit_code,
                ended_at=timestamp,
            )
        )
    return events


def _status(obj: dict, block: dict) -> tuple[bool, int | None]:
    is_error = bool(block.get("is_error"))
    exit_code: int | None = None
    extra = obj.get("toolUseResult")
    if isinstance(extra, dict):
        for key in ("exitCode", "exit_code", "code"):
            number = as_int(extra.get(key))
            if number is not None:
                exit_code = number
                break
        if extra.get("interrupted"):
            is_error = True
    if exit_code is None:
        exit_code = 1 if is_error else 0
    elif exit_code != 0:
        is_error = True
    return is_error, exit_code


def _system(obj: dict, offset: int, ctx: ParseContext) -> list[Event]:
    subtype = obj.get("subtype") if isinstance(obj.get("subtype"), str) else "system"
    content = obj.get("content")
    if isinstance(content, str) and content.strip():
        text = content.strip()
    else:
        text = subtype
    kind = "summary" if "compact" in subtype else "system"
    external = obj.get("uuid") if isinstance(obj.get("uuid"), str) else f"system:{offset}"
    return [
        Message(
            external_id=external,
            ordinal=offset,
            block_index=0,
            role="system",
            kind=kind,
            text=text,
            timestamp=ctx.note_time(obj.get("timestamp")),
            parent_external_id=_parent(obj),
        )
    ]
