"""SQLite schema. Version 1.

`usage_events.input_tokens` is uncached input. Cache reads and cache writes
are their own columns and are not included in `input_tokens`. `harness` is
`claude-code`, `codex`, or a later adapter. Sessions are keyed by source file
so an incremental ingest updates one row instead of inserting a second copy.
"""

SCHEMA = """
CREATE TABLE IF NOT EXISTS schema_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY,
    path TEXT NOT NULL UNIQUE,
    slug TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES projects(id),
    harness TEXT NOT NULL,
    external_id TEXT NOT NULL,
    parent_external_id TEXT,
    parent_session_id INTEGER REFERENCES sessions(id) ON DELETE SET NULL,
    agent_id TEXT,
    agent_type TEXT,
    is_subagent INTEGER NOT NULL DEFAULT 0,
    title TEXT,
    cwd TEXT,
    git_branch TEXT,
    model TEXT,
    harness_version TEXT,
    started_at TEXT,
    ended_at TEXT,
    source_path TEXT NOT NULL UNIQUE,
    source_offset INTEGER NOT NULL DEFAULT 0,
    source_prefix_hash TEXT,
    ingested_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    external_id TEXT NOT NULL,
    parent_external_id TEXT,
    ordinal INTEGER NOT NULL,
    block_index INTEGER NOT NULL DEFAULT 0,
    role TEXT NOT NULL,
    kind TEXT NOT NULL,
    turn_id TEXT,
    model TEXT,
    text TEXT,
    timestamp TEXT,
    UNIQUE(session_id, external_id)
);

CREATE TABLE IF NOT EXISTS actions (
    id INTEGER PRIMARY KEY,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    external_id TEXT NOT NULL,
    ordinal INTEGER NOT NULL,
    block_index INTEGER NOT NULL DEFAULT 0,
    tool TEXT NOT NULL,
    command TEXT,
    input TEXT,
    output TEXT,
    is_error INTEGER NOT NULL DEFAULT 0,
    exit_code INTEGER,
    started_at TEXT,
    ended_at TEXT,
    duration_ms INTEGER,
    UNIQUE(session_id, external_id)
);

CREATE TABLE IF NOT EXISTS usage_events (
    id INTEGER PRIMARY KEY,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    external_id TEXT NOT NULL,
    model TEXT,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    cache_read_tokens INTEGER NOT NULL DEFAULT 0,
    cache_write_tokens INTEGER NOT NULL DEFAULT 0,
    cache_write_1h_tokens INTEGER NOT NULL DEFAULT 0,
    timestamp TEXT,
    UNIQUE(session_id, external_id)
);

CREATE TABLE IF NOT EXISTS scopes (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    cutoff TEXT NOT NULL,
    project_path TEXT,
    note TEXT
);

CREATE TABLE IF NOT EXISTS scope_sessions (
    scope_id INTEGER NOT NULL REFERENCES scopes(id) ON DELETE CASCADE,
    harness TEXT NOT NULL,
    external_id TEXT NOT NULL,
    PRIMARY KEY (scope_id, harness, external_id)
);

CREATE INDEX IF NOT EXISTS idx_sessions_project ON sessions(project_id);
CREATE INDEX IF NOT EXISTS idx_sessions_started ON sessions(started_at);
CREATE INDEX IF NOT EXISTS idx_sessions_external ON sessions(harness, external_id);
CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id, ordinal);
CREATE INDEX IF NOT EXISTS idx_actions_session ON actions(session_id, ordinal);
CREATE INDEX IF NOT EXISTS idx_actions_tool ON actions(tool);
CREATE INDEX IF NOT EXISTS idx_usage_session ON usage_events(session_id);

INSERT OR IGNORE INTO schema_meta(key, value) VALUES ('version', '1');
"""
