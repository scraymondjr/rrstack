"""Parser and incremental ingest for Claude Code transcripts."""

from __future__ import annotations

import json
import shutil
import sqlite3
import tempfile
import unittest
from pathlib import Path

import generate_fixtures as fixtures
import support


class ClaudeParserTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.claude = self.root / "claude"
        shutil.copytree(support.FIXTURES / "claude_basic", self.claude)
        self.db = self.root / "history.sqlite"

    def tearDown(self):
        self.tmp.cleanup()

    def test_ingest_pairs_tools_usage_and_subagent(self):
        summary = self._ingest()
        self.assertEqual(summary["files_ingested"], 2)
        self.assertEqual(summary["sessions"], 2)

        conn = sqlite3.connect(self.db)
        conn.row_factory = sqlite3.Row
        parent = conn.execute(
            "SELECT * FROM sessions WHERE external_id = ?", (fixtures.BASIC_SESSION,)
        ).fetchone()
        child = conn.execute(
            "SELECT * FROM sessions WHERE external_id = ?",
            (f"{fixtures.BASIC_SESSION}:explorer",),
        ).fetchone()
        self.assertIsNotNone(parent)
        self.assertIsNotNone(child)
        self.assertEqual(parent["title"], "Add a status command")
        self.assertEqual(parent["cwd"], "/tmp/widget-shop")
        self.assertEqual(parent["model"], "claude-sonnet-4-5")
        self.assertEqual(parent["git_branch"], "main")
        self.assertEqual(child["is_subagent"], 1)
        self.assertEqual(child["agent_id"], "explorer")
        self.assertEqual(child["agent_type"], "Explore")
        self.assertEqual(child["parent_session_id"], parent["id"])
        self.assertEqual(child["model"], "claude-haiku-4-5")

        actions = conn.execute(
            "SELECT * FROM actions WHERE session_id = ? ORDER BY ordinal, block_index",
            (parent["id"],),
        ).fetchall()
        self.assertEqual([row["external_id"] for row in actions], ["toolu_status", "toolu_read", "toolu_false"])
        status, read, failed = actions
        self.assertEqual(status["command"], "git status")
        self.assertEqual(status["duration_ms"], 2000)
        self.assertEqual(status["is_error"], 0)
        self.assertEqual(status["exit_code"], 0)
        self.assertIn("On branch main", status["output"])
        self.assertEqual(read["command"], "src/app.py")
        self.assertEqual(read["output"], "alpha\nbeta\n[image]")
        self.assertEqual(failed["command"], "false")
        self.assertEqual(failed["is_error"], 1)
        self.assertEqual(failed["exit_code"], 1)

        prompts = conn.execute(
            "SELECT COUNT(*) AS n FROM messages WHERE session_id = ? AND external_id = ?",
            (parent["id"], fixtures.PROMPT_UUID),
        ).fetchone()
        self.assertEqual(prompts["n"], 1)
        kinds = {
            row["kind"]
            for row in conn.execute("SELECT kind FROM messages WHERE session_id = ?", (parent["id"],))
        }
        self.assertEqual(kinds, {"prompt", "assistant", "system"})

        usage = conn.execute(
            "SELECT * FROM usage_events WHERE session_id = ? AND external_id = 'msg_1'",
            (parent["id"],),
        ).fetchone()
        self.assertEqual(usage["input_tokens"], 10)
        self.assertEqual(usage["output_tokens"], 4)
        self.assertEqual(usage["cache_read_tokens"], 100)
        self.assertEqual(usage["cache_write_tokens"], 20)
        self.assertEqual(usage["cache_write_1h_tokens"], 10)
        usage_count = conn.execute(
            "SELECT COUNT(*) AS n FROM usage_events WHERE session_id = ?", (parent["id"],)
        ).fetchone()
        self.assertEqual(usage_count["n"], 3)

        blob = self.db.read_bytes()
        self.assertNotIn(b"DISTINCTIVE-THINKING-TEXT", blob)
        self.assertNotIn(b"IMAGEDATA", blob)
        conn.close()

    def test_reingest_does_not_duplicate_and_partial_line_is_held(self):
        self._ingest()
        second = self._ingest()
        self.assertEqual(second["files_ingested"], 0)
        self.assertEqual(second["files_unchanged"], 2)
        conn = sqlite3.connect(self.db)
        self.assertEqual(conn.execute("SELECT COUNT(*) FROM actions").fetchone()[0], 4)
        conn.close()

        session_path = self.claude / "projects" / "-tmp-widget-shop" / f"{fixtures.BASIC_SESSION}.jsonl"
        raw = session_path.read_bytes()
        self.assertFalse(raw.endswith(b"\n"))
        text = raw.decode()
        head, sep, tail = text.rpartition("\n")
        self.assertTrue(tail.startswith('{"type":"assistant","uuid":"partial"'))
        completed = {
            "type": "assistant",
            "uuid": "11111111-2222-4333-8444-555555555510",
            "sessionId": fixtures.BASIC_SESSION,
            "timestamp": "2026-12-01T15:00:09.000Z",
            "cwd": "/tmp/widget-shop",
            "gitBranch": "main",
            "version": "2.1.50",
            "message": {
                "id": "msg_4",
                "model": "claude-sonnet-4-5",
                "role": "assistant",
                "content": [{"type": "tool_use", "id": "toolu_echo", "name": "Bash", "input": {"command": "echo done"}}],
            },
        }
        session_path.write_bytes((head + sep + json.dumps(completed) + "\n").encode())
        third = self._ingest()
        self.assertEqual(third["files_ingested"], 1)
        conn = sqlite3.connect(self.db)
        echo = conn.execute("SELECT command FROM actions WHERE external_id = 'toolu_echo'").fetchone()
        self.assertEqual(echo[0], "echo done")
        self.assertEqual(conn.execute("SELECT COUNT(*) FROM actions WHERE external_id = 'toolu_status'").fetchone()[0], 1)
        conn.close()
        fourth = self._ingest()
        self.assertEqual(fourth["files_unchanged"], 2)

    def test_rewritten_prefix_rebuilds_instead_of_duplicating(self):
        self._ingest()
        session_path = self.claude / "projects" / "-tmp-widget-shop" / f"{fixtures.BASIC_SESSION}.jsonl"
        text = session_path.read_text(encoding="utf-8")
        parts = text.split("\n")
        first = json.loads(parts[0])
        first["message"]["content"] = "Ship the status command"
        parts[0] = json.dumps(first, separators=(",", ":"))
        session_path.write_bytes(("\n".join(parts[:-1]) + "\n" + parts[-1]).encode())
        self._ingest()
        conn = sqlite3.connect(self.db)
        rows = conn.execute(
            "SELECT title FROM sessions WHERE external_id = ?", (fixtures.BASIC_SESSION,)
        ).fetchall()
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0][0], "Ship the status command")
        parent_actions = conn.execute(
            """
            SELECT COUNT(*) FROM actions
            WHERE session_id = (SELECT id FROM sessions WHERE external_id = ?)
            """,
            (fixtures.BASIC_SESSION,),
        ).fetchone()[0]
        self.assertEqual(parent_actions, 3)
        conn.close()

    def _ingest(self) -> dict:
        return support.run_json(
            [
                "--db",
                str(self.db),
                "--cwd",
                str(self.root),
                "ingest",
                "--only",
                "claude",
                "--claude-root",
                str(self.claude),
                "--json",
            ]
        )


if __name__ == "__main__":
    unittest.main()
