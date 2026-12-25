"""Scopes, read-only SQL, prune, and where the database lives."""

from __future__ import annotations

import json
import sqlite3
import subprocess
import tempfile
import unittest
from pathlib import Path

import support
from agent_history.db import global_db


class MaintainTest(unittest.TestCase):
    def test_scope_excludes_later_sessions_and_later_events(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            claude = root / "claude"
            subprocess.run(["cp", "-a", str(support.FIXTURES / "review"), str(claude)], check=True)
            db = root / "history.sqlite"
            self._ingest(db, claude)
            created = support.run_json(["--db", str(db), "scope", "create", "weekly", "--json"])
            self.assertEqual(created["count"], 5)

            extra_id = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"
            project = claude / "projects" / "-tmp-widget-shop"
            extra = {
                "type": "user",
                "uuid": "extra-user",
                "sessionId": extra_id,
                "timestamp": "2026-12-12T12:00:00.000Z",
                "cwd": "/tmp/widget-shop",
                "version": "2.1.50",
                "message": {"role": "user", "content": "A later review session"},
            }
            (project / f"{extra_id}.jsonl").write_text(json.dumps(extra) + "\n", encoding="utf-8")
            runaway = project / "cccccccc-cccc-4ccc-8ccc-ccccccccccc5.jsonl"
            later = {
                "type": "assistant",
                "uuid": "later-tool",
                "sessionId": "cccccccc-cccc-4ccc-8ccc-ccccccccccc5",
                "timestamp": "2099-01-01T00:00:00.000Z",
                "cwd": "/tmp/widget-shop",
                "version": "2.1.50",
                "message": {
                    "id": "msg-later",
                    "model": "claude-opus-4-5",
                    "role": "assistant",
                    "content": [
                        {
                            "type": "tool_use",
                            "id": "toolu_later",
                            "name": "Bash",
                            "input": {"command": "echo future-marker"},
                        }
                    ],
                },
            }
            with runaway.open("a", encoding="utf-8") as handle:
                handle.write(json.dumps(later) + "\n")
            self._ingest(db, claude)

            scoped = support.run_json(["--db", str(db), "sessions", "--scope", "weekly", "--json"])
            self.assertEqual(scoped["count"], 5)
            self.assertNotIn(extra_id, [item["session"] for item in scoped["sessions"]])
            open_list = support.run_json(["--db", str(db), "sessions", "--json"])
            self.assertEqual(open_list["count"], 6)
            scoped_actions = support.run_json(
                ["--db", str(db), "actions", "--scope", "weekly", "--search", "future-marker", "--json"]
            )
            self.assertEqual(scoped_actions["actions"], [])
            later_actions = support.run_json(
                ["--db", str(db), "actions", "--search", "future-marker", "--json"]
            )
            self.assertEqual(len(later_actions["actions"]), 1)

    def test_sql_is_read_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            db = Path(tmp) / "history.sqlite"
            self._ingest(db, support.FIXTURES / "review")
            counted = support.run_json(["--db", str(db), "sql", "--json", "SELECT COUNT(*) AS n FROM sessions"])
            self.assertEqual(counted["rows"][0]["n"], 5)
            code, _out, err = support.run(["--db", str(db), "sql", "DELETE FROM sessions"])
            self.assertEqual(code, 2)
            self.assertIn("SELECT", err)
            conn = sqlite3.connect(db)
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM sessions").fetchone()[0], 5)
            conn.close()

    def test_prune_before_a_date(self):
        with tempfile.TemporaryDirectory() as tmp:
            db = Path(tmp) / "history.sqlite"
            self._ingest(db, support.FIXTURES / "review")
            dry = support.run_json(["--db", str(db), "prune", "--before", "2026-12-11", "--dry-run", "--json"])
            self.assertEqual(dry["sessions_deleted"], 4)
            self.assertTrue(dry["dry_run"])
            conn = sqlite3.connect(db)
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM sessions").fetchone()[0], 5)
            conn.close()
            done = support.run_json(["--db", str(db), "prune", "--before", "2026-12-11", "--json"])
            self.assertEqual(done["sessions_deleted"], 4)
            conn = sqlite3.connect(db)
            remaining = [row[0] for row in conn.execute("SELECT external_id FROM sessions")]
            self.assertEqual(remaining, ["cccccccc-cccc-4ccc-8ccc-ccccccccccc5"])
            conn.close()

    def test_init_gitignore_and_path(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "repo"
            root.mkdir()
            subprocess.run(["git", "init"], cwd=root, check=True, capture_output=True)
            support.run_json(["--cwd", str(root), "init", "--json"])
            ignore = (root / ".gitignore").read_text(encoding="utf-8")
            self.assertIn(".agent-history/", ignore)
            self.assertTrue((root / ".agent-history").is_dir())
            support.run_json(["--cwd", str(root), "init", "--json"])
            self.assertEqual((root / ".gitignore").read_text(encoding="utf-8").count(".agent-history/"), 1)
            located = support.run_json(["--cwd", str(root), "path", "--json"])
            self.assertEqual(located["kind"], "project")
            self.assertTrue(located["db"].endswith("/.agent-history/events.sqlite"))

            elsewhere = Path(tmp) / "loose"
            elsewhere.mkdir()
            global_path = support.run_json(["--cwd", str(elsewhere), "path", "--json"])
            self.assertEqual(global_path["kind"], "global")
            self.assertEqual(global_path["db"], str(global_db()))

    def _ingest(self, db: Path, claude: Path) -> dict:
        return support.run_json(
            [
                "--db",
                str(db),
                "ingest",
                "--only",
                "claude",
                "--claude-root",
                str(claude),
                "--json",
            ]
        )


if __name__ == "__main__":
    unittest.main()
