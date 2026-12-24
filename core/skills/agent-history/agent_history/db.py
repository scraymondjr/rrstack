"""Where the database lives, and how a connection is opened.

Default is one global database with a project column. Claude Code already
keeps every project under the home directory, and the review questions span
projects. `init` opts a git checkout into a private project database that
later commands prefer when run from that checkout.
"""

from __future__ import annotations

import os
import sqlite3
from pathlib import Path

from agent_history.schema import SCHEMA

GITIGNORE_LINE = ".agent-history/"


def global_db() -> Path:
    xdg = os.environ.get("XDG_DATA_HOME")
    base = Path(xdg).expanduser() if xdg else Path.home() / ".local" / "share"
    return base / "rrstack" / "agent-history.sqlite"


def git_root(cwd: Path) -> Path | None:
    for parent in [cwd, *cwd.parents]:
        if (parent / ".git").exists():
            return parent
    return None


def find_project_root(cwd: Path) -> Path | None:
    """Repo or directory that already has `.agent-history/`, else None.

    Walking stops at the git root so a parent checkout's database is not used
    for a nested repo that has not run `init`.
    """
    for parent in [cwd, *cwd.parents]:
        if (parent / ".agent-history").is_dir():
            return parent
        if (parent / ".git").exists():
            return None
    return None


def resolve_db(explicit: str | None, cwd: Path) -> tuple[Path, str]:
    if explicit:
        return Path(explicit).expanduser(), "explicit"
    env = os.environ.get("AGENT_HISTORY_DB")
    if env:
        return Path(env).expanduser(), "env"
    project = find_project_root(cwd)
    if project is not None:
        return project / ".agent-history" / "events.sqlite", "project"
    return global_db(), "global"


def project_limit_for(db_path: Path) -> Path | None:
    """Project root when `db_path` is a per-project database."""
    if db_path.parent.name == ".agent-history":
        return db_path.parent.parent
    return None


def connect(path: Path) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(SCHEMA)
    row = conn.execute("SELECT value FROM schema_meta WHERE key = 'version'").fetchone()
    if row is None or row["value"] != "1":
        found = None if row is None else row["value"]
        conn.close()
        raise SystemExit(f"unsupported agent-history schema version: {found}")
    return conn


def ensure_gitignore(root: Path) -> bool:
    """Add `.agent-history/` to `.gitignore`. Return True when the file changed."""
    path = root / ".gitignore"
    existing = path.read_text(encoding="utf-8") if path.is_file() else ""
    lines = [line.strip() for line in existing.splitlines()]
    if GITIGNORE_LINE in lines or ".agent-history" in lines:
        return False
    if existing and not existing.endswith("\n"):
        existing += "\n"
    path.write_text(existing + GITIGNORE_LINE + "\n", encoding="utf-8")
    return True


def init_project(cwd: Path) -> tuple[Path, bool]:
    """Create `.agent-history/` and gitignore it when this directory is a checkout."""
    root = git_root(cwd) or cwd
    (root / ".agent-history").mkdir(exist_ok=True)
    changed = False
    if (root / ".git").exists() or (root / ".gitignore").exists():
        changed = ensure_gitignore(root)
    return root / ".agent-history" / "events.sqlite", changed
