#!/usr/bin/env python3
"""trace-vault: keep AI coding-agent session traces for the long term.

Commands:
  audit     read-only table of installed harnesses, sessions, and retention
  keep      propose (and, only with approval, apply) settings that stop pruning
  archive   incremental copy of sessions into a local staging archive
  sync      push the staging archive to a remote with rclone, verify, optionally
            drop staged copies that are verified remotely
  schedule  print (never install) a launchd plist and a cron line

Python 3.9+ standard library only. See README.md.
"""

from __future__ import annotations

import argparse
import datetime as dt
import difflib
import gzip
import hashlib
import json
import os
import platform
import re
import shlex
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable, Iterable

VERSION = "0.1.0"
MANIFEST = "manifest.jsonl"
STATE_DIR = ".trace-vault"
DEFAULT_DEST = "~/agent-traces"
KEEP_FOREVER_DAYS = 3650  # Claude Code rejects 0; docs suggest a large value.


# --------------------------------------------------------------------------
# helpers
# --------------------------------------------------------------------------


def now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()


def human_size(n: int) -> str:
    units = ["B", "KB", "MB", "GB", "TB"]
    f = float(n)
    for u in units:
        if f < 1024 or u == units[-1]:
            return f"{int(f)} {u}" if u == "B" else f"{f:.1f} {u}"
        f /= 1024
    return f"{n} B"


def expand(p: str | Path, home: Path) -> Path:
    s = str(p)
    if s == "~":
        return home
    if s.startswith("~/"):
        return home / s[2:]
    return Path(s).expanduser()


def tilde(p: Path, home: Path) -> str:
    try:
        return "~/" + str(p.relative_to(home))
    except ValueError:
        return str(p)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def sha256_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def load_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return None
    except (json.JSONDecodeError, UnicodeDecodeError):
        return "invalid"


def walk_files(root: Path, match: Callable[[Path], bool]) -> list[Path]:
    out: list[Path] = []
    if not root.is_dir():
        return out
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if not d.startswith(".trace-vault")]
        for name in filenames:
            p = Path(dirpath) / name
            if p.is_file() and match(p):
                out.append(p)
    return sorted(out)


def app_support(home: Path, app: str) -> Path:
    if platform.system() == "Darwin":
        return home / "Library" / "Application Support" / app
    xdg = os.environ.get("XDG_CONFIG_HOME")
    base = Path(xdg) if xdg and home == Path.home() else home / ".config"
    return base / app


# --------------------------------------------------------------------------
# redaction (best effort)
# --------------------------------------------------------------------------

REDACTED = "[REDACTED]"
_PEM = re.compile(r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----.*?-----END [A-Z0-9 ]*PRIVATE KEY-----", re.DOTALL)
_PEM_ESCAPED = re.compile(r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----\\n.*?-----END [A-Z0-9 ]*PRIVATE KEY-----", re.DOTALL)
_JWT = re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b")
_URL_USERINFO = re.compile(r"(?i)([a-z][a-z0-9+.-]*://[^\s/:@]+:)([^@\s/]+)(@)")
_BEARER = re.compile(r"(?i)\b(Bearer\s+)([A-Za-z0-9\-._~+/=]{8,})")
_TOKENS = [
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\bASIA[0-9A-Z]{16}\b"),
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{36}\b"),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{22,}\b"),
    re.compile(r"\bglpat-[A-Za-z0-9\-_]{20,}\b"),
    re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b"),
    re.compile(r"https://hooks\.slack\.com/services/T[A-Z0-9]+/B[A-Z0-9]+/[A-Za-z0-9]+"),
    re.compile(r"\bsk-ant-[A-Za-z0-9\-_]{20,}\b"),
    re.compile(r"\bsk-(?:proj-|live-)?[A-Za-z0-9_\-]{20,}\b"),
    re.compile(r"\b[sr]k_live_[A-Za-z0-9]{16,}\b"),
    re.compile(r"\bAIza[0-9A-Za-z\-_]{35}\b"),
    re.compile(r"\bnpm_[A-Za-z0-9]{36}\b"),
    re.compile(r"\bhf_[A-Za-z0-9]{30,}\b"),
    re.compile(r"\bgsk_[A-Za-z0-9]{20,}\b"),
    re.compile(r"\bop_[A-Za-z0-9]{20,}\b"),
]
_SECRET_KEY = (
    r"(?:[A-Za-z0-9_\-]*?(?:api[_-]?key|api[_-]?secret|secret[_-]?key|secret|access[_-]?token|"
    r"auth[_-]?token|refresh[_-]?token|id[_-]?token|client[_-]?secret|password|passwd|passphrase|"
    r"private[_-]?key|credentials?|token))"
)
# KEY=value lines, as in .env files or shell exports, including inside JSON strings.
_ENV_LINE = re.compile(
    r"(?im)(?P<prefix>(?:^|(?<=\\n)|(?<=[\"'\s]))(?:export\s+)?)" + r"(?P<key>" + _SECRET_KEY + r")"
    r'''(?P<sep>\s*=\s*)(?P<value>[^\s\\n\\r"']{4,})'''
)
_ASSIGN = re.compile(
    r"(?i)(?P<key>" + _SECRET_KEY + r")(?P<sep>[\"']?\s*[:=]\s*[\"']?)(?P<value>[^\s\"']{8,})"
)


def redact_text(text: str) -> tuple[str, int]:
    count = 0

    def sub_all(pattern, repl, s):
        nonlocal count
        s, n = pattern.subn(repl, s)
        count += n
        return s

    text = sub_all(_PEM, REDACTED, text)
    text = sub_all(_PEM_ESCAPED, REDACTED, text)
    text = sub_all(_JWT, REDACTED, text)
    text = sub_all(_URL_USERINFO, lambda m: m.group(1) + REDACTED + m.group(3), text)
    text = sub_all(_BEARER, lambda m: m.group(1) + REDACTED, text)
    for tok in _TOKENS:
        text = sub_all(tok, REDACTED, text)

    def env_repl(m):
        v0 = m.group("value")
        if REDACTED in v0 or v0.startswith("$") or v0.startswith("op://") or v0.startswith("<"):
            return m.group(0)
        return m.group("prefix") + m.group("key") + m.group("sep") + REDACTED

    text = sub_all(_ENV_LINE, env_repl, text)

    def assign_repl(m):
        v = m.group("value")
        if REDACTED in v or v.startswith("$") or v.startswith("<") or v.startswith("op://"):
            return m.group(0)
        return m.group("key") + m.group("sep") + REDACTED

    text = sub_all(_ASSIGN, assign_repl, text)
    return text, count


def redact_bytes(data: bytes) -> tuple[bytes, int]:
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        return data, 0  # binary (e.g. compressed) content is left as is
    out, n = redact_text(text)
    return out.encode("utf-8"), n


# --------------------------------------------------------------------------
# harness definitions
# --------------------------------------------------------------------------


@dataclass
class SourceFile:
    path: Path
    root: Path  # the directory the relative archive path is computed from
    harness: str


@dataclass
class Retention:
    setting: str
    cadence: str
    needs_change: bool = False
    verified: str = "verified"


@dataclass
class Harness:
    key: str
    name: str
    detect_paths: list[Path]
    binaries: list[str]
    collect: Callable[["Harness", Path], list[SourceFile]]
    retention: Callable[["Harness", Path], Retention]
    propose: Callable[["Harness", Path], "Proposal | None"] | None = None
    notes: str = ""
    roots: list[Path] = field(default_factory=list)


@dataclass
class Proposal:
    harness: str
    path: Path
    before: str | None  # None when the file does not exist
    after: str
    summary: str

    def diff(self) -> str:
        a = (self.before or "").splitlines(keepends=True)
        b = self.after.splitlines(keepends=True)
        return "".join(
            difflib.unified_diff(a, b, fromfile=str(self.path) + ("" if self.before is not None else " (new file)"), tofile=str(self.path))
        )


def _rel_collect(harness: str, roots: Iterable[Path], match: Callable[[Path], bool]) -> list[SourceFile]:
    files: list[SourceFile] = []
    for root in roots:
        for p in walk_files(root, match):
            files.append(SourceFile(p, root, harness))
    return files


def _is_jsonl(p: Path) -> bool:
    n = p.name
    return n.endswith(".jsonl") or n.endswith(".jsonl.zst") or n.endswith(".jsonl.gz")


# Claude Code ---------------------------------------------------------------


def claude_dir(home: Path) -> Path:
    env = os.environ.get("CLAUDE_CONFIG_DIR")
    return Path(env) if env else home / ".claude"


def collect_claude(h: Harness, home: Path) -> list[SourceFile]:
    root = claude_dir(home) / "projects"
    h.roots = [root]
    files = _rel_collect("claude", [root], _is_jsonl)
    hist = claude_dir(home) / "history.jsonl"
    if hist.is_file():
        files.append(SourceFile(hist, claude_dir(home), "claude"))
    return files


def _claude_settings_files(home: Path) -> list[Path]:
    files = [claude_dir(home) / "settings.json"]
    if platform.system() == "Darwin":
        files.append(Path("/Library/Application Support/ClaudeCode/managed-settings.json"))
    else:
        files.append(Path("/etc/claude-code/managed-settings.json"))
    return files


def retention_claude(h: Harness, home: Path) -> Retention:
    user, managed = _claude_settings_files(home)
    mdata = load_json(managed)
    udata = load_json(user)
    source = "default"
    value = 30
    if isinstance(udata, dict) and "cleanupPeriodDays" in udata:
        value, source = udata["cleanupPeriodDays"], tilde(user, home)
    if isinstance(mdata, dict) and "cleanupPeriodDays" in mdata:
        value, source = mdata["cleanupPeriodDays"], f"managed settings {managed}"
    if udata == "invalid":
        return Retention(f"{tilde(user, home)} is not valid JSON", "unknown (sweep pauses on settings errors)", False)
    try:
        days = int(value)
    except (TypeError, ValueError):
        return Retention(f"cleanupPeriodDays={value!r} ({source})", "unknown (invalid value)", False)
    needs = days < KEEP_FOREVER_DAYS
    return Retention(
        f"cleanupPeriodDays={days} ({source})",
        f"deletes transcripts older than {days} days, swept at startup",
        needs,
    )


def propose_claude(h: Harness, home: Path) -> Proposal | None:
    ret = retention_claude(h, home)
    if not ret.needs_change:
        return None
    path = claude_dir(home) / "settings.json"
    data = load_json(path)
    if data == "invalid":
        raise RuntimeError(f"{path} is not valid JSON; fix it by hand first")
    before = path.read_text(encoding="utf-8") if path.exists() else None
    data = dict(data or {})
    data["cleanupPeriodDays"] = KEEP_FOREVER_DAYS
    after = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    return Proposal("claude", path, before, after, f"set cleanupPeriodDays to {KEEP_FOREVER_DAYS} (about 10 years; 0 is rejected by Claude Code)")


# Codex ---------------------------------------------------------------------


def codex_dir(home: Path) -> Path:
    env = os.environ.get("CODEX_HOME")
    return Path(env) if env else home / ".codex"


def collect_codex(h: Harness, home: Path) -> list[SourceFile]:
    base = codex_dir(home)
    roots = [base / "sessions", base / "archived_sessions"]
    h.roots = roots
    files = _rel_collect("codex", roots, _is_jsonl)
    hist = base / "history.jsonl"
    if hist.is_file():
        files.append(SourceFile(hist, base, "codex"))
    return files


def retention_codex(h: Harness, home: Path) -> Retention:
    return Retention("none found (no retention key in config)", "no scheduled deletion found; old rollouts are zstd-compressed in place, not deleted")


# Cursor --------------------------------------------------------------------


def collect_cursor(h: Harness, home: Path) -> list[SourceFile]:
    proj = home / ".cursor" / "projects"
    chats = home / ".cursor" / "chats"
    user = app_support(home, "Cursor") / "User"
    h.roots = [proj, chats, user]
    files = _rel_collect("cursor", [proj], lambda p: "agent-transcripts" in p.parts and p.suffix in {".jsonl", ".txt", ".json"})
    files += _rel_collect("cursor", [chats], lambda p: p.name.startswith("store.db"))
    db_roots = [user / "globalStorage"]
    ws = user / "workspaceStorage"
    if ws.is_dir():
        db_roots += sorted(d for d in ws.iterdir() if d.is_dir())
    files += _rel_collect("cursor", db_roots, lambda p: p.name.startswith("state.vscdb"))
    # keep relative paths distinct per root
    return files


def retention_cursor(h: Harness, home: Path) -> Retention:
    return Retention("none known", "no scheduled deletion known; manual 'Developer: Delete Old Chats' only", verified="partially verified")


# opencode ------------------------------------------------------------------


def opencode_data_dirs(home: Path) -> list[Path]:
    dirs = []
    xdg = os.environ.get("XDG_DATA_HOME")
    dirs.append(Path(xdg) / "opencode" if xdg else home / ".local" / "share" / "opencode")
    if platform.system() == "Darwin":
        dirs.append(home / "Library" / "Application Support" / "opencode")
    return dirs


def collect_opencode(h: Harness, home: Path) -> list[SourceFile]:
    files: list[SourceFile] = []
    roots: list[Path] = []
    env_db = os.environ.get("OPENCODE_DB")
    for d in opencode_data_dirs(home):
        roots.append(d)
        if env_db and env_db != ":memory:":
            db = Path(env_db) if os.path.isabs(env_db) else d / env_db
            if db.is_file():
                files.append(SourceFile(db, db.parent, "opencode"))
        else:
            files += _rel_collect("opencode", [d], lambda p: p.name.startswith("opencode") and ".db" in p.name and p.parent == d)
        storage = d / "storage"
        roots.append(storage)
        files += _rel_collect("opencode", [storage], lambda p: p.suffix == ".json")
    h.roots = roots
    seen = set()
    uniq = []
    for f in files:
        if f.path not in seen:
            seen.add(f.path)
            uniq.append(f)
    return uniq


def retention_opencode(h: Harness, home: Path) -> Retention:
    return Retention("none found", "no scheduled deletion of sessions found")


# Gemini CLI ----------------------------------------------------------------


def collect_gemini(h: Harness, home: Path) -> list[SourceFile]:
    root = home / ".gemini" / "tmp"
    h.roots = [root]
    return _rel_collect("gemini", [root], lambda p: "chats" in p.parts and p.suffix in {".json", ".jsonl"})


def _gemini_retention(home: Path) -> tuple[dict, Path]:
    path = home / ".gemini" / "settings.json"
    data = load_json(path)
    if isinstance(data, dict):
        g = data.get("general")
        if isinstance(g, dict) and isinstance(g.get("sessionRetention"), dict):
            return g["sessionRetention"], path
    return {}, path


def retention_gemini(h: Harness, home: Path) -> Retention:
    sr, path = _gemini_retention(home)
    enabled = sr.get("enabled", True)
    max_age = sr.get("maxAge", "30d")
    max_count = sr.get("maxCount")
    where = tilde(path, home) if sr else "default"
    setting = f"general.sessionRetention enabled={json.dumps(enabled)} maxAge={max_age}" + (f" maxCount={max_count}" if max_count is not None else "") + f" ({where})"
    if not enabled:
        return Retention(setting, "cleanup disabled")
    cadence = f"deletes chats older than {max_age}"
    if max_count is not None:
        cadence += f", and oldest beyond {max_count} sessions"
    return Retention(setting, cadence, True)


def propose_gemini(h: Harness, home: Path) -> Proposal | None:
    if not retention_gemini(h, home).needs_change:
        return None
    path = home / ".gemini" / "settings.json"
    data = load_json(path)
    if data == "invalid":
        raise RuntimeError(f"{path} is not valid JSON; fix it by hand first")
    before = path.read_text(encoding="utf-8") if path.exists() else None
    data = dict(data or {})
    general = dict(data.get("general") or {})
    sr = dict(general.get("sessionRetention") or {})
    sr["enabled"] = False
    general["sessionRetention"] = sr
    data["general"] = general
    after = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    return Proposal("gemini", path, before, after, "set general.sessionRetention.enabled to false")


# Aider ---------------------------------------------------------------------

AIDER_SKIP = {"Library", "node_modules", ".git", ".Trash", ".cache", ".npm", ".bun", "Applications", ".venv", "venv"}


def find_aider_histories(home: Path, extra_roots: list[Path], max_depth: int = 6) -> list[Path]:
    found: list[Path] = []
    roots = [home] + extra_roots
    for start in roots:
        start = start.resolve()
        if not start.is_dir():
            continue
        base_depth = len(start.parts)
        for dirpath, dirnames, filenames in os.walk(start):
            depth = len(Path(dirpath).parts) - base_depth
            dirnames[:] = [d for d in dirnames if d not in AIDER_SKIP and not (d.startswith(".") and d != ".")]
            if depth >= max_depth:
                dirnames[:] = []
            if ".aider.chat.history.md" in filenames:
                found.append(Path(dirpath) / ".aider.chat.history.md")
    return sorted(set(found))


def collect_aider(h: Harness, home: Path) -> list[SourceFile]:
    extra = [Path(p) for p in os.environ.get("TRACE_VAULT_AIDER_ROOTS", "").split(os.pathsep) if p]
    files = []
    for p in find_aider_histories(home, extra):
        files.append(SourceFile(p, p.parent.parent, "aider"))
    h.roots = sorted({f.path.parent for f in files})
    return files


def retention_aider(h: Harness, home: Path) -> Retention:
    return Retention("none (appends to .aider.chat.history.md in each repo)", "no automatic deletion; files live in project dirs and can be lost with the checkout", verified="verified (source)")


# Cline / Roo (VS Code extensions) -----------------------------------------


def _vscode_global_storage(home: Path) -> list[Path]:
    out = []
    for app in ("Code", "Code - Insiders", "Cursor", "VSCodium"):
        out.append(app_support(home, app) / "User" / "globalStorage")
    return out


def collect_cline(h: Harness, home: Path) -> list[SourceFile]:
    roots = []
    env = os.environ.get("CLINE_DIR")
    roots.append((Path(env) if env else home / ".cline") / "data")
    for gs in _vscode_global_storage(home):
        roots.append(gs / "saoudrizwan.claude-dev")
    h.roots = roots
    return _rel_collect("cline", roots, lambda p: p.suffix in {".json", ".jsonl"} or p.name.startswith(("sessions.db", "tasks.db")))


def collect_roo(h: Harness, home: Path) -> list[SourceFile]:
    roots = [gs / "rooveterinaryinc.roo-cline" for gs in _vscode_global_storage(home)]
    h.roots = roots
    return _rel_collect("roo", roots, lambda p: p.suffix in {".json", ".jsonl"})


def retention_none(h: Harness, home: Path) -> Retention:
    return Retention("none found", "no scheduled deletion found", verified="partially verified")


# OMP (Oh My Pi) ------------------------------------------------------------


def omp_agent_dir(home: Path) -> Path:
    for var in ("PI_CODING_AGENT_DIR",):
        if os.environ.get(var):
            return Path(os.environ[var])
    if os.environ.get("PI_CONFIG_DIR"):
        return home / os.environ["PI_CONFIG_DIR"] / "agent"
    return home / ".omp" / "agent"


def collect_omp(h: Harness, home: Path) -> list[SourceFile]:
    agent = omp_agent_dir(home)
    roots = [agent / "sessions", agent / "archive" / "sessions"]
    h.roots = roots
    return _rel_collect("omp", roots, lambda p: p.name.endswith((".jsonl", ".jsonl.gz", ".jsonl.zst")) or "sessions" in p.parts and p.is_file() and not p.name.startswith("."))


def _omp_config(home: Path) -> tuple[Path | None, str]:
    agent = omp_agent_dir(home)
    for name in ("config.yml", "config.yaml"):
        p = agent / name
        if p.is_file():
            return p, p.read_text(encoding="utf-8", errors="replace")
    return None, ""


def _yaml_gc_value(text: str, key: str):
    """Tiny reader for a top-level 'gc:' block. Returns the scalar or None."""
    in_gc = False
    for line in text.splitlines():
        if re.match(r"^gc:\s*(#.*)?$", line):
            in_gc = True
            continue
        if in_gc:
            if line.strip() and not line.startswith((" ", "\t")):
                in_gc = False
                continue
            m = re.match(r"^\s+" + re.escape(key) + r":\s*([^#\s]+)", line)
            if m:
                return m.group(1)
    m = re.search(r"^gc\." + re.escape(key) + r":\s*([^#\s]+)", text, re.M)
    return m.group(1) if m else None


def retention_omp(h: Harness, home: Path) -> Retention:
    path, text = _omp_config(home)
    archive = _yaml_gc_value(text, "archive")
    days = _yaml_gc_value(text, "coldArchiveAfterDays") or "30"
    strip = _yaml_gc_value(text, "strip")
    where = tilde(path, home) if path else "default"
    on = archive is None or archive.lower() == "true"
    setting = f"gc.archive={'true' if on else 'false'} gc.coldArchiveAfterDays={days} gc.strip={strip or 'false'} ({where})"
    if on:
        cadence = f"omp gc --apply moves sessions idle {days}+ days to ~/.omp/agent/archive/sessions as .jsonl.gz (kept, not deleted); runs only when gc runs"
    else:
        cadence = "archive phase off; sessions stay in place"
    if strip and strip.lower() == "true":
        cadence += "; gc.strip rewrites idle transcripts without provider replay data"
    return Retention(setting, cadence, verified="verified (source)")


def harnesses() -> list[Harness]:
    H = Harness
    return [
        H("claude", "Claude Code", [], ["claude"], collect_claude, retention_claude, propose_claude),
        H("codex", "OpenAI Codex CLI", [], ["codex"], collect_codex, retention_codex),
        H("cursor", "Cursor", [], ["cursor", "cursor-agent"], collect_cursor, retention_cursor),
        H("opencode", "opencode", [], ["opencode"], collect_opencode, retention_opencode),
        H("gemini", "Gemini CLI", [], ["gemini"], collect_gemini, retention_gemini, propose_gemini),
        H("aider", "Aider", [], ["aider"], collect_aider, retention_aider),
        H("cline", "Cline", [], ["cline"], collect_cline, retention_none),
        H("roo", "Roo Code", [], [], collect_roo, retention_none),
        H("omp", "OMP (Oh My Pi)", [], ["omp"], collect_omp, retention_omp),
    ]


def detect_paths(h: Harness, home: Path) -> list[Path]:
    table = {
        "claude": [claude_dir(home)],
        "codex": [codex_dir(home)],
        "cursor": [home / ".cursor", app_support(home, "Cursor")],
        "opencode": opencode_data_dirs(home) + [home / ".config" / "opencode"],
        "gemini": [home / ".gemini"],
        "aider": [home / ".aider.conf.yml"],
        "cline": [home / ".cline"] + [gs / "saoudrizwan.claude-dev" for gs in _vscode_global_storage(home)],
        "roo": [gs / "rooveterinaryinc.roo-cline" for gs in _vscode_global_storage(home)],
        "omp": [omp_agent_dir(home).parent],
    }
    return table[h.key]


# --------------------------------------------------------------------------
# audit
# --------------------------------------------------------------------------


def sqlite_session_count(path: Path) -> int | None:
    if path.suffix != ".db" and not path.name.endswith(".vscdb") and path.name != "store.db":
        return None
    try:
        conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
        try:
            names = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            if "session" in names:
                return int(conn.execute("SELECT COUNT(*) FROM session").fetchone()[0])
        finally:
            conn.close()
    except sqlite3.Error:
        return None
    return None


def count_sessions(h: Harness, files: list[SourceFile]) -> int:
    if h.key == "opencode":
        total = 0
        counted_db = False
        for f in files:
            if f.path.suffix == ".db":
                n = sqlite_session_count(f.path)
                if n is not None:
                    total += n
                    counted_db = True
        if counted_db:
            return total
        return sum(1 for f in files if "session" in f.path.parts)
    if h.key == "claude":
        # one session per top-level <session>.jsonl; subagent files belong to it
        n = 0
        for f in files:
            if f.path.name == "history.jsonl":
                continue
            rel = f.path.relative_to(f.root)
            if len(rel.parts) == 2:
                n += 1
        return n
    if h.key == "cursor":
        ids = set()
        other = 0
        for f in files:
            if "agent-transcripts" in f.path.parts:
                i = f.path.parts.index("agent-transcripts")
                ids.add(f.path.parts[i + 1] if len(f.path.parts) > i + 2 else str(f.path))
            elif f.path.name == "store.db":
                other += 1
        return len(ids) + other
    if h.key in {"cline", "roo"}:
        return len({f.path.parent for f in files})
    return len(files)


@dataclass
class AuditRow:
    harness: Harness
    installed: bool
    files: list[SourceFile]
    sessions: int
    size: int
    oldest: str
    retention: Retention


def audit_rows(home: Path, only: list[str] | None = None) -> list[AuditRow]:
    rows = []
    for h in harnesses():
        if only and h.key not in only:
            continue
        files = h.collect(h, home)
        installed = bool(files) or any(p.exists() for p in detect_paths(h, home)) or any(shutil.which(b) for b in h.binaries)
        size = 0
        oldest = None
        for f in files:
            try:
                st = f.path.stat()
            except OSError:
                continue
            size += st.st_size
            oldest = st.st_mtime if oldest is None else min(oldest, st.st_mtime)
        rows.append(
            AuditRow(
                h,
                installed,
                files,
                count_sessions(h, files),
                size,
                dt.date.fromtimestamp(oldest).isoformat() if oldest else "-",
                h.retention(h, home),
            )
        )
    return rows


def print_table(headers: list[str], rows: list[list[str]]) -> None:
    widths = [len(x) for x in headers]
    for r in rows:
        for i, c in enumerate(r):
            widths[i] = max(widths[i], len(c))
    fmt = "  ".join("{:<%d}" % w for w in widths)
    print(fmt.format(*headers).rstrip())
    print(fmt.format(*["-" * w for w in widths]).rstrip())
    for r in rows:
        print(fmt.format(*r).rstrip())


def cmd_audit(args) -> int:
    home = Path(args.home).expanduser() if args.home else Path.home()
    rows = audit_rows(home, args.harness)
    if args.json:
        print(json.dumps([
            {
                "harness": r.harness.key,
                "name": r.harness.name,
                "installed": r.installed,
                "paths": [tilde(p, home) for p in r.harness.roots if p.exists()],
                "files": len(r.files),
                "sessions": r.sessions,
                "bytes": r.size,
                "oldest": r.oldest,
                "retention_setting": r.retention.setting,
                "pruning": r.retention.cadence,
                "verified": r.retention.verified,
            }
            for r in rows
        ], indent=2))
        return 0
    table = []
    for r in rows:
        if not r.installed and not args.all:
            continue
        paths = ", ".join(tilde(p, home) for p in r.harness.roots if p.exists()) or "-"
        table.append([
            r.harness.key,
            "yes" if r.installed else "no",
            paths,
            str(r.sessions),
            human_size(r.size),
            r.oldest,
            r.retention.setting,
            r.retention.cadence,
        ])
    if not table:
        print("No harnesses detected. Use --all to list every known harness.")
        return 0
    print_table(["harness", "found", "paths", "sessions", "size", "oldest", "retention setting", "pruning"], table)
    print()
    print("Read-only. 'keep' proposes settings that stop pruning; 'archive' copies sessions to the staging archive.")
    return 0


# --------------------------------------------------------------------------
# keep
# --------------------------------------------------------------------------


def cmd_keep(args) -> int:
    home = Path(args.home).expanduser() if args.home else Path.home()
    targets = [h for h in harnesses() if not args.harness or h.key in args.harness]
    if args.yes and (not args.harness or len(args.harness) != 1):
        print("keep: --yes approves one harness at a time; pass exactly one --harness with --yes", file=sys.stderr)
        return 2
    rc = 0
    for h in targets:
        if h.propose is None:
            if args.harness:
                print(f"{h.key}: no pruning setting to change ({h.retention(h, home).cadence})")
            continue
        try:
            p = h.propose(h, home)
        except RuntimeError as e:
            print(f"{h.key}: {e}", file=sys.stderr)
            rc = 1
            continue
        if p is None:
            print(f"{h.key}: already set to keep ({h.retention(h, home).setting})")
            continue
        print(f"{h.key}: {p.summary}")
        print(p.diff(), end="" if p.diff().endswith("\n") else "\n")
        if args.dry_run:
            print(f"{h.key}: dry run, nothing written")
            continue
        approved = False
        if args.yes:
            approved = True
        elif sys.stdin.isatty():
            ans = input(f"Apply this change to {tilde(p.path, home)}? [y/N] ").strip().lower()
            approved = ans in {"y", "yes"}
        if not approved:
            print(f"{h.key}: not approved, nothing written (rerun with --harness {h.key} --yes, or answer y)")
            continue
        backup = None
        if p.path.exists():
            stamp = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
            backup = p.path.with_name(p.path.name + f".trace-vault-backup-{stamp}")
            shutil.copy2(p.path, backup)
        p.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = p.path.with_name(p.path.name + ".trace-vault-tmp")
        tmp.write_text(p.after, encoding="utf-8")
        if p.path.exists():
            shutil.copymode(p.path, tmp)
        os.replace(tmp, p.path)
        print(f"{h.key}: wrote {tilde(p.path, home)}" + (f" (backup {tilde(backup, home)})" if backup else ""))
    return rc


# --------------------------------------------------------------------------
# archive safety
# --------------------------------------------------------------------------


def find_git_root(path: Path) -> Path | None:
    p = path.resolve()
    for cand in [p] + list(p.parents):
        if (cand / ".git").exists():
            return cand
    return None


def git_remotes(root: Path) -> list[str]:
    try:
        out = subprocess.run(["git", "-C", str(root), "remote", "-v"], capture_output=True, text=True, timeout=10)
        return out.stdout.splitlines()
    except (OSError, subprocess.SubprocessError):
        return []


TOOL_REPO_ROOT = Path(__file__).resolve().parents[2]


def check_dest(dest: Path) -> str | None:
    dest = dest.resolve()
    try:
        dest.relative_to(TOOL_REPO_ROOT)
        return f"refusing archive dest {dest}: it is inside the rrstack checkout {TOOL_REPO_ROOT}"
    except ValueError:
        pass
    root = find_git_root(dest)
    if root is not None:
        for line in git_remotes(root):
            if re.search(r"[:/]scraymondjr/rrstack(\.git)?(\s|$)", line):
                return f"refusing archive dest {dest}: it is inside a checkout of scraymondjr/rrstack ({root})"
        return f"warning: archive dest {dest} is inside the git repo {root}; make sure traces can never be committed there"
    return None


# --------------------------------------------------------------------------
# archive
# --------------------------------------------------------------------------


def compressor() -> tuple[str, Callable[[bytes], bytes]]:
    zstd = shutil.which("zstd")
    if zstd:
        def z(data: bytes) -> bytes:
            return subprocess.run([zstd, "-q", "-c", "-3"], input=data, capture_output=True, check=True).stdout
        return ".zst", z
    return ".gz", (lambda data: gzip.compress(data, compresslevel=6, mtime=0))


def decompress(path: Path) -> bytes:
    if path.suffix == ".zst":
        zstd = shutil.which("zstd")
        if not zstd:
            raise RuntimeError("zstd is needed to read .zst archive files")
        return subprocess.run([zstd, "-q", "-d", "-c", str(path)], capture_output=True, check=True).stdout
    if path.suffix == ".gz":
        with gzip.open(path, "rb") as fh:
            return fh.read()
    return path.read_bytes()


def read_manifest(dest: Path) -> list[dict]:
    path = dest / MANIFEST
    rows = []
    if not path.exists():
        return rows
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError:
                pass
    return rows


def snapshot_sqlite(src: Path) -> bytes:
    """Consistent copy of a SQLite database (includes WAL contents) via the backup API."""
    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td) / "snap.db"
        s = sqlite3.connect(f"file:{src}?mode=ro", uri=True)
        try:
            d = sqlite3.connect(str(tmp))
            try:
                s.backup(d)
            finally:
                d.close()
        finally:
            s.close()
        return tmp.read_bytes()


def is_sqlite(path: Path) -> bool:
    try:
        with open(path, "rb") as fh:
            return fh.read(16) == b"SQLite format 3\x00"
    except OSError:
        return False


def load_pruned(dest: Path) -> set[str]:
    path = dest / STATE_DIR / "pruned.jsonl"
    out: set[str] = set()
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            try:
                out.add(json.loads(line)["archive_path"])
            except (json.JSONDecodeError, KeyError):
                pass
    return out


def cmd_archive(args) -> int:
    home = Path(args.home).expanduser() if args.home else Path.home()
    dest = expand(args.dest or os.environ.get("TRACE_VAULT_DEST") or DEFAULT_DEST, home)
    problem = check_dest(dest)
    if problem and problem.startswith("refusing"):
        print(problem, file=sys.stderr)
        return 2
    if problem:
        print(problem, file=sys.stderr)
    dest.mkdir(parents=True, exist_ok=True)
    try:
        os.chmod(dest, 0o700)
    except OSError:
        pass
    manifest = read_manifest(dest)
    # latest archived version per (harness, original path)
    latest: dict[tuple[str, str], dict] = {}
    used_paths: dict[str, str] = {}
    by_content: dict[tuple[str, bool], str] = {}
    pruned_paths = load_pruned(dest)
    for row in manifest:
        latest[(row["harness"], row["original_path"])] = row
        used_paths[row["archive_path"]] = row["sha256"]
        by_content[(row.get("archived_sha256") or row["sha256"], bool(row.get("redacted")))] = row["archive_path"]

    suffix, compress = compressor()
    new_rows = []
    stats = {"copied": 0, "unchanged": 0, "restaged": 0, "deduplicated": 0, "errors": 0, "redactions": 0, "bytes": 0}
    for h in harnesses():
        if args.harness and h.key not in args.harness:
            continue
        for f in h.collect(h, home):
            src = f.path
            try:
                st = src.stat()
                if is_sqlite(src) and not src.name.endswith(("-wal", "-shm")):
                    data = snapshot_sqlite(src)
                elif src.name.endswith(("-wal", "-shm")):
                    continue  # folded into the database snapshot
                else:
                    data = src.read_bytes()
            except (OSError, sqlite3.Error) as e:
                stats["errors"] += 1
                print(f"warning: cannot read {src}: {e}", file=sys.stderr)
                continue
            digest = sha256_bytes(data)
            key = (h.key, str(src))
            prev = latest.get(key)
            if prev and prev["sha256"] == digest and bool(prev.get("redacted")) == bool(args.redact):
                if (dest / prev["archive_path"]).exists():
                    stats["unchanged"] += 1
                    continue
                if prev["archive_path"] in pruned_paths and not args.restage_missing:
                    stats["unchanged"] += 1  # verified remotely and pruned from staging
                    continue
                stats["restaged"] += 1
            redactions = 0
            if args.redact:
                data, redactions = redact_bytes(data)
                stats["redactions"] += redactions
            mtime = dt.datetime.fromtimestamp(st.st_mtime)
            try:
                rel = src.relative_to(f.root)
            except ValueError:
                rel = Path(src.name)
            base = Path(h.key) / f"{mtime.year:04d}" / f"{mtime.month:02d}" / rel
            archive_rel = str(base) + suffix
            if archive_rel in used_paths and used_paths[archive_rel] != digest:
                archive_rel = str(base) + f".{digest[:12]}" + suffix
            archived_digest = sha256_bytes(data)
            duplicate_of = by_content.get((archived_digest, bool(args.redact)))
            if duplicate_of and ((dest / duplicate_of).exists() or (duplicate_of in pruned_paths and not args.restage_missing)):
                archive_rel = duplicate_of  # same bytes already archived: reuse that copy
                stats["deduplicated"] += 1
            else:
                out = dest / archive_rel
                out.parent.mkdir(parents=True, exist_ok=True)
                tmp = out.with_name(out.name + ".partial")
                tmp.write_bytes(compress(data))
                os.chmod(tmp, 0o600)
                os.replace(tmp, out)
            row = {
                "harness": h.key,
                "original_path": str(src),
                "sha256": digest,
                "size": len(data) if args.redact else st.st_size,
                "source_size": st.st_size,
                "mtime": dt.datetime.fromtimestamp(st.st_mtime, dt.timezone.utc).replace(microsecond=0).isoformat(),
                "archived_at": now_iso(),
                "archive_path": archive_rel,
                "redacted": bool(args.redact),
                "redactions": redactions,
                "archived_sha256": archived_digest,
            }
            by_content[(archived_digest, bool(args.redact))] = archive_rel
            new_rows.append(row)
            latest[key] = row
            used_paths[archive_rel] = digest
            stats["copied"] += 1
            stats["bytes"] += st.st_size
    if new_rows:
        with open(dest / MANIFEST, "a", encoding="utf-8") as fh:
            for row in new_rows:
                fh.write(json.dumps(row, sort_keys=True) + "\n")
    if args.json:
        print(json.dumps({"dest": str(dest), **stats}))
    else:
        print(
            f"archive -> {dest}: {stats['copied']} copied ({human_size(stats['bytes'])} source), "
            f"{stats['unchanged']} unchanged, {stats['deduplicated']} deduplicated, {stats['errors']} errors"
            + (f", {stats['redactions']} redactions (best effort)" if args.redact else "")
        )
    return 1 if stats["errors"] else 0


# --------------------------------------------------------------------------
# sync
# --------------------------------------------------------------------------


def rclone_remote_type(remote: str) -> str | None:
    name = remote.split(":", 1)[0]
    try:
        out = subprocess.run(["rclone", "config", "dump"], capture_output=True, text=True, timeout=30)
        cfg = json.loads(out.stdout or "{}")  # only the remote 'type' field is read; secrets are never printed
        entry = cfg.get(name)
        return entry.get("type") if isinstance(entry, dict) else None
    except Exception:
        return None


def cmd_sync(args) -> int:
    home = Path(args.home).expanduser() if args.home else Path.home()
    dest = expand(args.dest or os.environ.get("TRACE_VAULT_DEST") or DEFAULT_DEST, home)
    problem = check_dest(dest)
    if problem and problem.startswith("refusing"):
        print(problem, file=sys.stderr)
        return 2
    if not dest.is_dir():
        print(f"sync: staging archive {dest} does not exist; run archive first", file=sys.stderr)
        return 2
    remote = args.remote or os.environ.get("TRACE_VAULT_REMOTE")
    if not remote or ":" not in remote:
        print("sync: pass --remote <rclone-remote:path>, e.g. gdrive-crypt:agent-traces", file=sys.stderr)
        return 2
    if not shutil.which("rclone"):
        print("sync: rclone is not installed (brew install rclone)", file=sys.stderr)
        return 2
    # 'copy', never 'sync': remote files are never deleted because a local staged copy is gone.
    extra = ["--password-command", args.password_command] if args.password_command else []
    cp = subprocess.run(["rclone", "copy", str(dest), remote] + extra, text=True, capture_output=True)
    if cp.returncode != 0:
        print(f"sync: rclone copy failed:\n{cp.stderr.strip()}", file=sys.stderr)
        return 1
    rtype = rclone_remote_type(remote)
    order = ["cryptcheck", "check"] if rtype == "crypt" else ["check", "cryptcheck"]
    chk = None
    check_cmd = order[0]
    for check_cmd in order:
        chk = subprocess.run(["rclone", check_cmd, "--one-way", str(dest), remote] + extra, text=True, capture_output=True)
        if chk.returncode == 0:
            break
        # A crypt remote needs cryptcheck; a plain remote rejects it. Try the other.
        if not re.search(r"crypt|hash|checksum|not support", chk.stderr, re.I):
            break
    verified = chk.returncode == 0
    print(f"sync: copied {dest} to {remote}; rclone {check_cmd} --one-way {'passed' if verified else 'FAILED'}")
    if not verified:
        print(chk.stderr.strip(), file=sys.stderr)
    state = dest / STATE_DIR
    state.mkdir(exist_ok=True)
    (state / "last-sync.json").write_text(json.dumps({"remote": remote, "verified": verified, "at": now_iso(), "check": check_cmd}, indent=2) + "\n")
    if not verified:
        return 1
    if args.prune_local_after_sync:
        removed, kept, freed = prune_staged(dest)
        print(f"sync: removed {removed} verified staged copies ({human_size(freed)}); kept {kept}; harness originals untouched")
    return 0


def prune_staged(dest: Path) -> tuple[int, int, int]:
    """Delete staged copies that the remote has, verified one file at a time by hash."""
    manifest = read_manifest(dest)
    removed = kept = freed = 0
    pruned_log = dest / STATE_DIR / "pruned.jsonl"
    for row in manifest:
        p = dest / row["archive_path"]
        if not p.exists():
            continue
        # Re-archive of a changed file can share a path only with identical content; verify content hash.
        try:
            content = decompress(p)
        except Exception:
            kept += 1
            continue
        if not row.get("redacted") and sha256_bytes(content) != row["sha256"]:
            kept += 1
            continue
        size = p.stat().st_size
        p.unlink()
        removed += 1
        freed += size
        with open(pruned_log, "a", encoding="utf-8") as fh:
            fh.write(json.dumps({"archive_path": row["archive_path"], "sha256": row["sha256"], "pruned_at": now_iso()}) + "\n")
    for dirpath, dirnames, filenames in os.walk(dest, topdown=False):
        d = Path(dirpath)
        if d != dest and d.name != STATE_DIR and not any(d.iterdir()):
            d.rmdir()
    return removed, kept, freed


# --------------------------------------------------------------------------
# schedule
# --------------------------------------------------------------------------


def cmd_schedule(args) -> int:
    home = Path(args.home).expanduser() if args.home else Path.home()
    script = Path(__file__).resolve()
    dest = expand(args.dest or os.environ.get("TRACE_VAULT_DEST") or DEFAULT_DEST, home)
    remote = args.remote or "gdrive-crypt:agent-traces"
    python = sys.executable or "python3"
    log = home / "Library" / "Logs" / "trace-vault.log"
    prune = " --prune-local-after-sync" if args.prune_local_after_sync else ""
    redact = " --redact" if args.redact else ""
    path_env = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
    pw = ""
    if args.password_command:
        pw = f" --password-command {json.dumps(args.password_command)}"
    chain = (
        f"{python} {script} archive --dest {dest}{redact} && "
        f"{python} {script} sync --dest {dest} --remote {remote}{prune}"
    )
    label = "com.rrstack.trace-vault"
    plist = f"""<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>{label}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/sh</string>
    <string>-c</string>
    <string>{chain.replace('&', '&amp;').replace('<', '&lt;')}</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>{path_env}</string>
  </dict>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>{args.hour}</integer>
    <key>Minute</key><integer>15</integer>
  </dict>
  <key>StandardOutPath</key><string>{log}</string>
  <key>StandardErrorPath</key><string>{log}</string>
</dict>
</plist>
"""
    if pw:
        plist = plist.replace(f"{python} {script} sync", f"{python} {script} sync")
        chain_pw = chain.replace(f"sync --dest {dest}", f"sync{pw} --dest {dest}")
        plist = plist.replace(chain.replace('&', '&amp;'), chain_pw.replace('&', '&amp;'))
        chain = chain_pw
    print("# macOS launchd: save as ~/Library/LaunchAgents/" + label + ".plist, then:")
    print(f"#   launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/{label}.plist")
    print(plist)
    print("# cron (Linux or macOS): crontab -e, then add:")
    print(f"15 {args.hour} * * * PATH={path_env} /bin/sh -c {shlex.quote(chain)} >> {home}/.trace-vault.log 2>&1")
    print()
    print("# Nothing was installed. If the rclone config is password-encrypted, pass --password-command")
    print("# so the scheduled run can unlock it, e.g. --password-command 'security find-generic-password -s rclone-config -w'.")
    return 0


# --------------------------------------------------------------------------
# main
# --------------------------------------------------------------------------


def build_parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(prog="trace_vault.py", description="Keep AI coding-agent traces for the long term.")
    ap.add_argument("--version", action="version", version=VERSION)
    sub = ap.add_subparsers(dest="cmd", required=True)

    def common(p):
        p.add_argument("--home", help="home directory to scan (default: $HOME)")

    a = sub.add_parser("audit", help="read-only: harnesses, sessions, retention")
    common(a)
    a.add_argument("--harness", action="append", help="limit to a harness (repeatable)")
    a.add_argument("--all", action="store_true", help="include harnesses that were not found")
    a.add_argument("--json", action="store_true")
    a.set_defaults(func=cmd_audit)

    k = sub.add_parser("keep", help="propose settings that stop pruning; writes only after approval")
    common(k)
    k.add_argument("--harness", action="append")
    k.add_argument("--yes", action="store_true", help="approve the change for the one --harness given")
    k.add_argument("--dry-run", action="store_true", help="show diffs and never write")
    k.set_defaults(func=cmd_keep)

    r = sub.add_parser("archive", help="incremental copy of sessions into the local staging archive")
    common(r)
    r.add_argument("--dest", help=f"staging archive dir (default {DEFAULT_DEST} or $TRACE_VAULT_DEST)")
    r.add_argument("--harness", action="append")
    r.add_argument("--redact", action="store_true", help="mask obvious secrets in the archived copy (best effort)")
    r.add_argument("--restage-missing", action="store_true", help="re-copy files that were archived and later pruned locally")
    r.add_argument("--json", action="store_true")
    r.set_defaults(func=cmd_archive)

    s = sub.add_parser("sync", help="push the staging archive to an rclone remote and verify it")
    common(s)
    s.add_argument("--dest", help="staging archive dir")
    s.add_argument("--remote", help="rclone remote, e.g. gdrive-crypt:agent-traces (or $TRACE_VAULT_REMOTE)")
    s.add_argument("--prune-local-after-sync", action="store_true", help="delete staged copies after the remote copy is verified")
    s.add_argument("--password-command", help="passed to rclone as --password-command")
    s.set_defaults(func=cmd_sync)

    c = sub.add_parser("schedule", help="print a launchd plist and cron line that run archive then sync")
    common(c)
    c.add_argument("--dest")
    c.add_argument("--remote")
    c.add_argument("--hour", type=int, default=3)
    c.add_argument("--redact", action="store_true")
    c.add_argument("--prune-local-after-sync", action="store_true")
    c.add_argument("--password-command")
    c.set_defaults(func=cmd_schedule)
    return ap


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    if getattr(args, "password_command", None) and args.cmd == "sync":
        os.environ["RCLONE_PASSWORD_COMMAND"] = args.password_command
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
