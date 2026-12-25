"""Repeated commands, cost, and runaway detection on the review fixtures."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

import generate_fixtures as fixtures
import support
from agent_history.normalize import normalize_command


class RepeatsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = Path(self.tmp.name) / "history.sqlite"
        self._ingest()

    def tearDown(self):
        self.tmp.cleanup()

    def test_normalize_collapses_scripts_and_paths_only(self):
        self.assertEqual(normalize_command("python3 -c 'print(1)'"), "python3 -c <script>")
        self.assertEqual(normalize_command('python3  -c "print(3)"'), "python3 -c <script>")
        self.assertEqual(normalize_command("git -C /tmp/widget-shop status"), "git -C <path> status")
        self.assertEqual(normalize_command("git status"), "git status")
        self.assertEqual(normalize_command("git diff --stat"), "git diff --stat")

    def test_repeated_commands_and_sequences(self):
        payload = support.run_json(["--db", str(self.db), "repeats", "--json"])
        commands = payload["commands"]
        self.assertEqual(
            [(item["command"], item["count"], item["sessions"], item["errors"]) for item in commands],
            [
                ("git status", 4, 4, 0),
                ("git diff --stat", 3, 3, 0),
                ("python3 -c <script>", 3, 3, 0),
                ("npm test", 6, 1, 6),
            ],
        )
        sequence = payload["sequences"][0]
        self.assertEqual(
            sequence["steps"],
            [
                {"tool": "Bash", "command": "git status"},
                {"tool": "Bash", "command": "git diff --stat"},
                {"tool": "Bash", "command": "python3 -c <script>"},
            ],
        )
        self.assertEqual(sequence["sessions"], 3)
        self.assertEqual(sequence["count"], 3)
        human = support.run(["--db", str(self.db), "repeats"])[1]
        self.assertIn("python3 -c <script>", human)
        self.assertIn("git status", human)

    def test_reingest_does_not_double_counts(self):
        before = support.run_json(["--db", str(self.db), "repeats", "--json"])
        second = self._ingest()
        self.assertEqual(second["files_ingested"], 0)
        after = support.run_json(["--db", str(self.db), "repeats", "--json"])
        self.assertEqual(before, after)

    def test_cost_and_runaway(self):
        cost = support.run_json(["--db", str(self.db), "cost", "--json"])
        self.assertEqual(cost["total_usd"], "4.6586")
        self.assertEqual(cost["total_tokens"], 2416800)
        self.assertEqual(cost["priced"], True)
        self.assertEqual(cost["unpriced_models"], [])
        by_day = {item["day"]: item for item in cost["by_day"]}
        self.assertEqual(by_day["2026-12-10"]["sessions"], 4)
        self.assertEqual(by_day["2026-12-10"]["tokens"], 36800)
        self.assertEqual(by_day["2026-12-10"]["usd"], "0.0336")
        self.assertEqual(by_day["2026-12-11"]["sessions"], 1)
        self.assertEqual(by_day["2026-12-11"]["tokens"], 2380000)
        self.assertEqual(by_day["2026-12-11"]["usd"], "4.6250")
        by_project = {item["project"]: item for item in cost["by_project"]}
        self.assertEqual(by_project["/tmp/widget-shop"]["usd"], "4.6502")
        self.assertEqual(by_project["/tmp/widget-shop"]["tokens"], 2407600)
        self.assertEqual(by_project["/tmp/other-app"]["usd"], "0.0084")
        runaway = {item["session"]: item["usd"] for item in cost["by_session"]}
        self.assertEqual(runaway[fixtures.REVIEW_RUNAWAY], "4.6250")

        flagged = support.run_json(["--db", str(self.db), "runaway", "--json"])
        sessions = {item["session"]: item for item in flagged["sessions"]}
        self.assertEqual(set(sessions), {fixtures.REVIEW_RUNAWAY})
        self.assertEqual(sessions[fixtures.REVIEW_RUNAWAY]["reasons"], ["tokens", "loop"])
        self.assertEqual(sessions[fixtures.REVIEW_RUNAWAY]["tokens"], 2380000)
        self.assertEqual(sessions[fixtures.REVIEW_RUNAWAY]["token_threshold"], 50000)
        self.assertEqual(sessions[fixtures.REVIEW_RUNAWAY]["loops"], [{"tool": "Bash", "command": "npm test", "repeats": 6}])
        days = {item["day"]: item for item in flagged["days"]}
        self.assertEqual(set(days), {"2026-12-11"})
        self.assertEqual(days["2026-12-11"]["tokens"], 2380000)
        self.assertEqual(days["2026-12-11"]["token_threshold"], 184000)

    def _ingest(self) -> dict:
        return support.run_json(
            [
                "--db",
                str(self.db),
                "ingest",
                "--only",
                "claude",
                "--claude-root",
                str(support.FIXTURES / "review"),
                "--json",
            ]
        )


if __name__ == "__main__":
    unittest.main()
