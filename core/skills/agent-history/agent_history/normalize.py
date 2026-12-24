"""Collapse volatile parts of a shell command so repeats can group."""

from __future__ import annotations

import re

_PYTHON_C = re.compile(r"\bpython3?\s+-c\b.*", re.IGNORECASE)
_PATH = re.compile(r"(?:(?:/|~/)[^\s'\"|;]+)")
_UUID = re.compile(
    r"\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b"
)
_HEX = re.compile(r"\b[0-9a-fA-F]{16,}\b")
_SPACE = re.compile(r"\s+")


def normalize_command(command: str | None) -> str:
    """Return a stable signature for a command.

    One-off `python -c` scripts collapse to one signature. Absolute paths,
    UUIDs, and long hex strings collapse too. `git status` stays `git status`.
    """
    if not command:
        return ""
    text = command.strip()
    text = _PYTHON_C.sub("python3 -c <script>", text)
    text = _PATH.sub("<path>", text)
    text = _UUID.sub("<id>", text)
    text = _HEX.sub("<hex>", text)
    text = _SPACE.sub(" ", text).strip()
    return text[:500]
