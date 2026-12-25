"""Best-effort secret redaction applied before anything is written to SQLite.

This is not a guarantee. New key shapes will get through. Callers still treat
stored text as sensitive, and they still keep the database out of git.
"""

from __future__ import annotations

import re

REDACTED = "[REDACTED]"

_PEM = re.compile(
    r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----.*?-----END [A-Z0-9 ]*PRIVATE KEY-----",
    re.DOTALL,
)
_PEM_ESCAPED = re.compile(
    r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----(?:\\n|\\r\\n).*?-----END [A-Z0-9 ]*PRIVATE KEY-----"
)
_JWT = re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b")
_URL_USERINFO = re.compile(r"(?i)(https?://[^\s/@]+?:)([^@\s/]+)(@)")
_BEARER = re.compile(r"(?i)\b(Bearer\s+)([A-Za-z0-9\-._~+/=]{8,})")
_TOKENS = (
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\bASIA[0-9A-Z]{16}\b"),
    re.compile(r"\bghp_[A-Za-z0-9]{36}\b"),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{22,}\b"),
    re.compile(r"\bgho_[A-Za-z0-9]{36}\b"),
    re.compile(r"\bghu_[A-Za-z0-9]{36}\b"),
    re.compile(r"\bghs_[A-Za-z0-9]{36}\b"),
    re.compile(r"\bglpat-[A-Za-z0-9\-_]{20,}\b"),
    re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b"),
    re.compile(r"https://hooks\.slack\.com/services/T[A-Z0-9]+/B[A-Z0-9]+/[A-Za-z0-9]+"),
    re.compile(r"\bsk-ant-[A-Za-z0-9\-_]{20,}\b"),
    re.compile(r"\bsk-(?:proj-)?[A-Za-z0-9]{20,}\b"),
    re.compile(r"\bAIza[0-9A-Za-z\-_]{35}\b"),
    re.compile(r"\bnpm_[A-Za-z0-9]{36}\b"),
    re.compile(r"\bsk_live_[A-Za-z0-9]{16,}\b"),
    re.compile(r"\brk_live_[A-Za-z0-9]{16,}\b"),
    re.compile(r"\bhf_[A-Za-z0-9]{30,}\b"),
    re.compile(r"\bgsk_[A-Za-z0-9]{20,}\b"),
)
_ASSIGN = re.compile(
    r"""(?ix)
    \b(?P<key>api[_-]?key|api[_-]?secret|secret[_-]?key|access[_-]?token|auth[_-]?token
        |refresh[_-]?token|id[_-]?token|client[_-]?secret|password|passwd|authorization|token)
    \b['"]?\s*[:=]\s*['"]?(?P<value>[^\s'"]{8,})
    """
)


def _assign_repl(match: re.Match[str]) -> str:
    raw = match.group(0)
    value = match.group("value")
    start = raw.rfind(value)
    if start < 0:
        return raw
    return raw[:start] + REDACTED


def redact(text: str) -> str:
    """Replace secrets in `text`. Safe to run more than once."""
    if not text:
        return text
    cleaned = _PEM.sub(REDACTED, text)
    cleaned = _PEM_ESCAPED.sub(REDACTED, cleaned)
    cleaned = _JWT.sub(REDACTED, cleaned)
    cleaned = _URL_USERINFO.sub(lambda match: match.group(1) + REDACTED + match.group(3), cleaned)
    cleaned = _BEARER.sub(lambda match: match.group(1) + REDACTED, cleaned)
    for pattern in _TOKENS:
        cleaned = pattern.sub(REDACTED, cleaned)
    cleaned = _ASSIGN.sub(_assign_repl, cleaned)
    return cleaned
