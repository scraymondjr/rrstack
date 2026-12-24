"""Secret redaction, including the ingest path, and fixture hygiene."""

from __future__ import annotations

import importlib.machinery
import importlib.util
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

import support
from agent_history.redact import REDACTED, redact


def github_pat() -> str:
    return "ghp_" + ("a" * 36)


def anthropic_key() -> str:
    return "sk-ant-" + ("b" * 24)


def openai_key() -> str:
    return "sk-" + ("c" * 24)


def aws_key() -> str:
    return "AKIA" + ("A" * 16)


def slack_webhook() -> str:
    return "https://hooks.slack.com/services/" + "T" + ("A" * 8) + "/B" + ("B" * 8) + "/" + ("c" * 12)


def private_key() -> str:
    begin = "-----BEGIN " + "PRIVATE KEY-----"
    end = "-----END " + "PRIVATE KEY-----"
    return begin + "\n" + ("M" * 48) + "\n" + end


def jwt() -> str:
    import base64

    def part(payload: dict) -> str:
        raw = json.dumps(payload, separators=(",", ":")).encode()
        return base64.urlsafe_b64encode(raw).decode().rstrip("=")

    return ".".join([part({"alg": "none"}), part({"sub": "x" * 16}), "sig" + ("a" * 16)])


class RedactTest(unittest.TestCase):
    def test_patterns_are_removed_and_ordinary_text_stays(self):
        samples = {
            github_pat(): REDACTED,
            "Bearer " + anthropic_key(): "Bearer " + REDACTED,
            "API_KEY=" + openai_key(): "API_KEY=" + REDACTED,
            'token: "' + aws_key() + '"': 'token: "' + REDACTED + '"',
            slack_webhook(): REDACTED,
            private_key(): REDACTED,
            "curl " + jwt(): "curl " + REDACTED,
            "https://user:supersecret@example.com/resource": "https://user:" + REDACTED + "@example.com/resource",  # privacy-allow: fake credentials for the redaction test
        }
        for raw, expected in samples.items():
            cleaned = redact("prefix " + raw + " suffix")
            self.assertNotIn(raw, cleaned)
            self.assertIn(REDACTED, cleaned)
            self.assertIn(expected, cleaned)
            self.assertEqual(redact(cleaned), cleaned)
        kept = "git status\nSee the README and session 11111111-1111-4111-8111-111111111111"  # privacy-allow: synthetic session id
        self.assertEqual(redact(kept), kept)

    def test_ingest_stores_redacted_text_only(self):
        secret = github_pat()  # privacy-allow: generated fake token
        other = anthropic_key()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            claude = root / "claude" / "projects" / "-tmp-widget-shop"
            claude.mkdir(parents=True)
            record_user = {
                "type": "user",
                "uuid": "u1",
                "sessionId": "33333333-3333-4333-8333-333333333333",
                "timestamp": "2026-12-02T12:00:00.000Z",
                "cwd": "/tmp/widget-shop",
                "version": "2.1.50",
                "message": {"role": "user", "content": "The key is " + secret},
            }
            record_tool = {
                "type": "assistant",
                "uuid": "a1",
                "sessionId": "33333333-3333-4333-8333-333333333333",
                "timestamp": "2026-12-02T12:00:01.000Z",
                "cwd": "/tmp/widget-shop",
                "version": "2.1.50",
                "message": {
                    "id": "msg_secret",
                    "model": "claude-sonnet-4-5",
                    "role": "assistant",
                    "content": [
                        {
                            "type": "tool_use",
                            "id": "toolu_secret",
                            "name": "Bash",
                            "input": {"command": "curl -H 'Authorization: Bearer " + other + "' https://example.com"},
                        }
                    ],
                },
            }
            record_result = {
                "type": "user",
                "uuid": "u2",
                "sessionId": "33333333-3333-4333-8333-333333333333",
                "timestamp": "2026-12-02T12:00:02.000Z",
                "cwd": "/tmp/widget-shop",
                "version": "2.1.50",
                "message": {
                    "role": "user",
                    "content": [{"type": "tool_result", "tool_use_id": "toolu_secret", "content": "password=" + secret}],
                },
            }
            path = claude / "33333333-3333-4333-8333-333333333333.jsonl"
            path.write_text(
                "\n".join(json.dumps(item) for item in (record_user, record_tool, record_result)) + "\n",
                encoding="utf-8",
            )
            db = root / "history.sqlite"
            support.run_json(
                ["--db", str(db), "ingest", "--only", "claude", "--claude-root", str(root / "claude"), "--json"]
            )
            blob = db.read_bytes()
            self.assertNotIn(secret.encode(), blob)
            self.assertNotIn(other.encode(), blob)
            self.assertIn(REDACTED.encode(), blob)
            conn = sqlite3.connect(db)
            command = conn.execute("SELECT command, input, output FROM actions").fetchone()
            self.assertNotIn(other, command[0])
            self.assertNotIn(other, command[1])
            self.assertNotIn(secret, command[2])
            self.assertIn(REDACTED, command[0])
            title = conn.execute("SELECT title FROM sessions").fetchone()[0]
            self.assertNotIn(secret, title)
            self.assertIn(REDACTED, title)
            conn.close()

    def test_omit_outputs_keeps_status_and_drops_the_body(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            claude = root / "claude" / "projects" / "-tmp-widget-shop"
            claude.mkdir(parents=True)
            secret = openai_key()  # privacy-allow: generated fake token
            records = [
                {
                    "type": "assistant",
                    "uuid": "a1",
                    "sessionId": "44444444-4444-4444-8444-444444444444",
                    "timestamp": "2026-12-02T12:00:01.000Z",
                    "cwd": "/tmp/widget-shop",
                    "message": {
                        "id": "msg",
                        "model": "claude-sonnet-4-5",
                        "role": "assistant",
                        "content": [
                            {
                                "type": "tool_use",
                                "id": "toolu_out",
                                "name": "Bash",
                                "input": {"command": "echo hello"},
                            }
                        ],
                    },
                },
                {
                    "type": "user",
                    "uuid": "u1",
                    "sessionId": "44444444-4444-4444-8444-444444444444",
                    "timestamp": "2026-12-02T12:00:02.000Z",
                    "cwd": "/tmp/widget-shop",
                    "message": {
                        "role": "user",
                        "content": [
                            {
                                "type": "tool_result",
                                "tool_use_id": "toolu_out",
                                "is_error": True,
                                "content": "boom " + secret,
                            }
                        ],
                    },
                    "toolUseResult": {"exitCode": 2},
                },
            ]
            (claude / "44444444-4444-4444-8444-444444444444.jsonl").write_text(
                "\n".join(json.dumps(item) for item in records) + "\n",
                encoding="utf-8",
            )
            db = root / "history.sqlite"
            support.run_json(
                [
                    "--db",
                    str(db),
                    "ingest",
                    "--only",
                    "claude",
                    "--claude-root",
                    str(root / "claude"),
                    "--omit-outputs",
                    "--json",
                ]
            )
            conn = sqlite3.connect(db)
            row = conn.execute("SELECT command, output, is_error, exit_code FROM actions").fetchone()
            self.assertEqual(row[0], "echo hello")
            self.assertIsNone(row[1])
            self.assertEqual(row[2], 1)
            self.assertEqual(row[3], 2)
            self.assertNotIn(secret.encode(), db.read_bytes())
            conn.close()

    def test_fixtures_do_not_contain_token_shapes(self):
        path = support.REPO / "bin" / "validate"
        loader = importlib.machinery.SourceFileLoader("rrstack_validate", str(path))
        spec = importlib.util.spec_from_loader("rrstack_validate", loader)
        module = importlib.util.module_from_spec(spec)
        loader.exec_module(module)
        hits = []
        for fixture in support.FIXTURES.rglob("*"):
            if fixture.is_file():
                text = fixture.read_text(encoding="utf-8")
                hits.extend(f"{fixture.name}:{hit}" for hit in module.scan_text(text))
        self.assertEqual(hits, [])


if __name__ == "__main__":
    unittest.main()
