"""Codex rollout ingest, including not double-counting usage."""

from __future__ import annotations

import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

import generate_fixtures as fixtures
import support


class CodexTest(unittest.TestCase):
    def test_rollout_usage_is_uncached_input_and_unpriced(self):
        with tempfile.TemporaryDirectory() as tmp:
            db = Path(tmp) / "history.sqlite"
            support.run_json(
                [
                    "--db",
                    str(db),
                    "ingest",
                    "--only",
                    "codex",
                    "--codex-root",
                    str(support.FIXTURES / "codex_basic"),
                    "--json",
                ]
            )
            conn = sqlite3.connect(db)
            conn.row_factory = sqlite3.Row
            session = conn.execute("SELECT * FROM sessions").fetchone()
            self.assertEqual(session["external_id"], fixtures.CODEX_SESSION)
            self.assertEqual(session["harness"], "codex")
            self.assertEqual(session["model"], "gpt-5.4")
            self.assertEqual(session["title"], "Run the tests")
            self.assertEqual(session["cwd"], "/tmp/widget-shop")
            action = conn.execute("SELECT command, output FROM actions").fetchone()
            self.assertEqual(action["command"], "git status")
            self.assertEqual(action["output"], "clean\n")
            usage = conn.execute("SELECT * FROM usage_events").fetchone()
            self.assertEqual(usage["input_tokens"], 60)
            self.assertEqual(usage["cache_read_tokens"], 40)
            self.assertEqual(usage["output_tokens"], 10)
            conn.close()
            cost = support.run_json(["--db", str(db), "cost", "--json"])
            self.assertEqual(cost["priced"], False)
            self.assertIn("gpt-5.4", cost["unpriced_models"])
            self.assertIsNone(cost["by_session"][0]["usd"])

    def test_token_usage_record_suppresses_token_count(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            sessions = root / "sessions" / "2026" / "12" / "10"
            sessions.mkdir(parents=True)
            session_id = "55555555-5555-4555-8555-555555555555"
            records = [
                {
                    "timestamp": "2026-12-10T15:00:00.000Z",
                    "type": "session_meta",
                    "payload": {"id": session_id, "cwd": "/tmp/widget-shop", "originator": "codex"},
                },
                {
                    "timestamp": "2026-12-10T15:00:01.000Z",
                    "type": "turn_context",
                    "payload": {"model": "gpt-5.4"},
                },
                {
                    "timestamp": "2026-12-10T15:00:02.000Z",
                    "type": "event_msg",
                    "payload": {
                        "type": "token_count",
                        "info": {"last_token_usage": {"input_tokens": 10, "cached_input_tokens": 0, "output_tokens": 1}},
                    },
                },
                {
                    "timestamp": "2026-12-10T15:00:03.000Z",
                    "type": "token_usage_record",
                    "payload": {
                        "response_id": "resp_1",
                        "token_usage": {"input_tokens": 30, "cached_input_tokens": 10, "output_tokens": 4},
                    },
                },
            ]
            (sessions / f"rollout-both-{session_id}.jsonl").write_text(
                "\n".join(json.dumps(item) for item in records) + "\n",
                encoding="utf-8",
            )
            db = root / "history.sqlite"
            support.run_json(
                ["--db", str(db), "ingest", "--only", "codex", "--codex-root", str(root), "--json"]
            )
            conn = sqlite3.connect(db)
            rows = conn.execute("SELECT external_id, input_tokens, output_tokens FROM usage_events").fetchall()
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0][0], "record:resp_1")
            self.assertEqual(rows[0][1], 20)
            self.assertEqual(rows[0][2], 4)
            conn.close()


if __name__ == "__main__":
    unittest.main()
