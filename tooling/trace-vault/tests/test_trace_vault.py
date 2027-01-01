"""Synthetic tests for trace-vault. No real traces are used."""

from __future__ import annotations

import gzip
import json
import os
import sqlite3
import stat
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
SCRIPT = HERE.parent / "trace_vault.py"

FAKE_KEY = "sk-" + "T" * 32
FAKE_GH = "ghp_" + "a" * 36


def run(*args: str, home: Path, path_prefix: Path | None = None, stdin: str | None = None) -> subprocess.CompletedProcess:
    env = dict(os.environ)
    env["HOME"] = str(home)
    for var in ("CLAUDE_CONFIG_DIR", "CODEX_HOME", "XDG_DATA_HOME", "OPENCODE_DB", "TRACE_VAULT_DEST", "TRACE_VAULT_REMOTE", "CLINE_DIR", "PI_CODING_AGENT_DIR", "PI_CONFIG_DIR"):
        env.pop(var, None)
    if path_prefix:
        env["PATH"] = str(path_prefix) + os.pathsep + env.get("PATH", "")
    return subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True, text=True, env=env, input=stdin)


def write(path: Path, text: str, age_days: float = 0) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    if age_days:
        t = time.time() - age_days * 86400
        os.utime(path, (t, t))
    return path


def make_home(root: Path) -> Path:
    home = root / "home"
    proj = home / ".claude" / "projects" / "-Users-example-app"
    write(proj / "11111111-aaaa.jsonl", '{"type":"user","text":"hello"}\n', age_days=40)
    write(proj / "22222222-bbbb.jsonl", '{"type":"user","text":"key ' + FAKE_KEY + '"}\nAPI_TOKEN=supersecretvalue\n', age_days=2)
    write(proj / "22222222-bbbb" / "subagents" / "agent-1.jsonl", '{"type":"assistant"}\n', age_days=2)
    write(home / ".claude" / "settings.json", '{\n  "model": "example"\n}\n')
    write(home / ".codex" / "sessions" / "2026" / "11" / "02" / "rollout-2026-11-02T10-00-00-abc.jsonl", '{"type":"session_meta"}\n', age_days=50)
    write(home / ".codex" / "archived_sessions" / "rollout-old.jsonl", '{"type":"session_meta"}\n', age_days=90)
    write(home / ".cursor" / "projects" / "app" / "agent-transcripts" / "sess-1" / "sess-1.jsonl", '{"role":"user"}\n', age_days=5)
    db = home / ".local" / "share" / "opencode" / "opencode.db"
    db.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db)
    conn.execute("CREATE TABLE session (id TEXT PRIMARY KEY, title TEXT)")
    conn.executemany("INSERT INTO session VALUES (?, ?)", [("s1", "one"), ("s2", "two"), ("s3", "three")])
    conn.commit()
    conn.close()
    write(home / ".gemini" / "tmp" / "hash1" / "chats" / "session-2026-10-01.json", '{"messages": []}', age_days=20)
    write(home / "code" / "myrepo" / ".aider.chat.history.md", "# aider chat started\n", age_days=3)
    write(home / ".omp" / "agent" / "sessions" / "-proj" / "2026-10-10_x.jsonl", '{"type":"session"}\n', age_days=10)
    return home


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.home = make_home(self.root)
        self.dest = self.root / "stage"

    def tearDown(self):
        self.tmp.cleanup()


class AuditTests(Base):
    def test_audit_table(self):
        r = run("audit", "--home", str(self.home), "--json", home=self.home)
        self.assertEqual(r.returncode, 0, r.stderr)
        rows = {row["harness"]: row for row in json.loads(r.stdout)}
        self.assertEqual(rows["claude"]["sessions"], 2)
        self.assertIn("cleanupPeriodDays=30 (default)", rows["claude"]["retention_setting"])
        self.assertIn("older than 30 days", rows["claude"]["pruning"])
        self.assertEqual(rows["codex"]["sessions"], 2)
        self.assertEqual(rows["opencode"]["sessions"], 3)
        self.assertEqual(rows["cursor"]["sessions"], 1)
        self.assertEqual(rows["gemini"]["sessions"], 1)
        self.assertTrue(rows["gemini"]["retention_setting"].startswith("general.sessionRetention enabled=true"))
        self.assertEqual(rows["aider"]["sessions"], 1)
        self.assertEqual(rows["omp"]["sessions"], 1)
        self.assertFalse(rows["cline"]["installed"])

    def test_audit_is_read_only(self):
        before = (self.home / ".claude" / "settings.json").read_text()
        r = run("audit", "--home", str(self.home), home=self.home)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("harness", r.stdout)
        self.assertEqual((self.home / ".claude" / "settings.json").read_text(), before)

    def test_audit_reads_configured_claude_value(self):
        write(self.home / ".claude" / "settings.json", '{"cleanupPeriodDays": 3650}')
        r = run("audit", "--home", str(self.home), "--json", "--harness", "claude", home=self.home)
        row = json.loads(r.stdout)[0]
        self.assertIn("cleanupPeriodDays=3650", row["retention_setting"])


class KeepTests(Base):
    def test_dry_run_shows_diff_and_writes_nothing(self):
        settings = self.home / ".claude" / "settings.json"
        before = settings.read_text()
        r = run("keep", "--home", str(self.home), "--dry-run", home=self.home)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn('+  "cleanupPeriodDays": 3650', r.stdout)
        self.assertIn('"enabled": false', r.stdout)
        self.assertIn("dry run", r.stdout)
        self.assertEqual(settings.read_text(), before)
        self.assertFalse((self.home / ".gemini" / "settings.json").exists())

    def test_without_approval_writes_nothing(self):
        settings = self.home / ".claude" / "settings.json"
        before = settings.read_text()
        r = run("keep", "--home", str(self.home), home=self.home, stdin="")
        self.assertEqual(settings.read_text(), before)
        self.assertIn("not approved", r.stdout)

    def test_yes_requires_one_harness(self):
        r = run("keep", "--home", str(self.home), "--yes", home=self.home)
        self.assertEqual(r.returncode, 2)
        self.assertNotIn("cleanupPeriodDays", (self.home / ".claude" / "settings.json").read_text())

    def test_yes_applies_one_harness_with_backup(self):
        settings = self.home / ".claude" / "settings.json"
        r = run("keep", "--home", str(self.home), "--harness", "claude", "--yes", home=self.home)
        self.assertEqual(r.returncode, 0, r.stderr)
        data = json.loads(settings.read_text())
        self.assertEqual(data["cleanupPeriodDays"], 3650)
        self.assertEqual(data["model"], "example")
        backups = list(settings.parent.glob("settings.json.trace-vault-backup-*"))
        self.assertEqual(len(backups), 1)
        self.assertEqual(json.loads(backups[0].read_text()), {"model": "example"})
        self.assertFalse((self.home / ".gemini" / "settings.json").exists())
        again = run("keep", "--home", str(self.home), "--harness", "claude", "--yes", home=self.home)
        self.assertIn("already set to keep", again.stdout)

    def test_gemini_yes_creates_settings(self):
        r = run("keep", "--home", str(self.home), "--harness", "gemini", "--yes", home=self.home)
        self.assertEqual(r.returncode, 0, r.stderr)
        data = json.loads((self.home / ".gemini" / "settings.json").read_text())
        self.assertIs(data["general"]["sessionRetention"]["enabled"], False)


class ArchiveTests(Base):
    def manifest(self):
        return [json.loads(l) for l in (self.dest / "manifest.jsonl").read_text().splitlines() if l.strip()]

    def test_archive_layout_and_idempotence(self):
        r = run("archive", "--home", str(self.home), "--dest", str(self.dest), home=self.home)
        self.assertEqual(r.returncode, 0, r.stderr)
        rows = self.manifest()
        harnesses = {row["harness"] for row in rows}
        self.assertTrue({"claude", "codex", "cursor", "opencode", "gemini", "aider", "omp"} <= harnesses)
        for row in rows:
            parts = Path(row["archive_path"]).parts
            self.assertEqual(parts[0], row["harness"])
            self.assertRegex(parts[1], r"^\d{4}$")
            self.assertRegex(parts[2], r"^\d{2}$")
            self.assertTrue((self.dest / row["archive_path"]).exists())
            for key in ("original_path", "sha256", "size", "mtime", "archived_at"):
                self.assertIn(key, row)
        n = len(rows)
        r2 = run("archive", "--home", str(self.home), "--dest", str(self.dest), home=self.home)
        self.assertEqual(r2.returncode, 0, r2.stderr)
        self.assertIn("0 copied", r2.stdout)
        self.assertEqual(len(self.manifest()), n)
        # sources untouched
        self.assertTrue((self.home / ".claude" / "projects" / "-Users-example-app" / "11111111-aaaa.jsonl").exists())

    def test_changed_session_gets_new_version(self):
        run("archive", "--home", str(self.home), "--dest", str(self.dest), home=self.home)
        n = len(self.manifest())
        p = self.home / ".claude" / "projects" / "-Users-example-app" / "22222222-bbbb.jsonl"
        p.write_text(p.read_text() + '{"type":"assistant"}\n')
        run("archive", "--home", str(self.home), "--dest", str(self.dest), home=self.home)
        rows = self.manifest()
        self.assertEqual(len(rows), n + 1)
        versions = [r for r in rows if r["original_path"] == str(p)]
        self.assertEqual(len(versions), 2)
        self.assertNotEqual(versions[0]["archive_path"], versions[1]["archive_path"])
        self.assertTrue(all((self.dest / v["archive_path"]).exists() for v in versions))

    def test_identical_content_is_stored_per_path_but_dedup_by_hash_on_rerun(self):
        a = self.home / ".codex" / "sessions" / "2026" / "11" / "02" / "rollout-2026-11-02T10-00-00-abc.jsonl"
        b = self.home / ".codex" / "archived_sessions" / "rollout-old.jsonl"
        b.write_text(a.read_text())
        run("archive", "--home", str(self.home), "--dest", str(self.dest), home=self.home)
        run("archive", "--home", str(self.home), "--dest", str(self.dest), home=self.home)
        rows = [r for r in self.manifest() if r["harness"] == "codex"]
        self.assertEqual(len(rows), 2)

    def test_sqlite_snapshot_is_readable(self):
        run("archive", "--home", str(self.home), "--dest", str(self.dest), "--harness", "opencode", home=self.home)
        row = [r for r in self.manifest() if r["archive_path"].endswith(".db.gz") or r["archive_path"].endswith(".db.zst")][0]
        data = (self.dest / row["archive_path"]).read_bytes()
        raw = gzip.decompress(data) if row["archive_path"].endswith(".gz") else None
        if raw is not None:
            out = self.root / "snap.db"
            out.write_bytes(raw)
            conn = sqlite3.connect(out)
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM session").fetchone()[0], 3)
            conn.close()

    def test_redact_masks_secrets_in_copy_only(self):
        src = self.home / ".claude" / "projects" / "-Users-example-app" / "22222222-bbbb.jsonl"
        original = src.read_text()
        r = run("archive", "--home", str(self.home), "--dest", str(self.dest), "--redact", "--harness", "claude", home=self.home)
        self.assertEqual(r.returncode, 0, r.stderr)
        row = [x for x in self.manifest() if x["original_path"] == str(src)][0]
        self.assertTrue(row["redacted"])
        archived = (self.dest / row["archive_path"]).read_bytes()
        text = gzip.decompress(archived).decode() if row["archive_path"].endswith(".gz") else None
        if text is not None:
            self.assertNotIn(FAKE_KEY, text)
            self.assertNotIn("supersecretvalue", text)
            self.assertIn("[REDACTED]", text)
        self.assertEqual(src.read_text(), original)

    def test_refuses_dest_inside_rrstack(self):
        inside = SCRIPT.parent / "stage-should-not-exist"
        r = run("archive", "--home", str(self.home), "--dest", str(inside), home=self.home)
        self.assertEqual(r.returncode, 2)
        self.assertIn("refusing", r.stderr)
        self.assertFalse(inside.exists())

    def test_refuses_dest_inside_other_rrstack_clone(self):
        clone = self.root / "other-clone"
        clone.mkdir()
        subprocess.run(["git", "init", "-q", str(clone)], check=True)
        subprocess.run(["git", "-C", str(clone), "remote", "add", "origin", "https://github.com/scraymondjr/rrstack.git"], check=True)
        r = run("archive", "--home", str(self.home), "--dest", str(clone / "traces"), home=self.home)
        self.assertEqual(r.returncode, 2)
        self.assertFalse((clone / "traces").exists())

    def test_archive_permissions_private(self):
        run("archive", "--home", str(self.home), "--dest", str(self.dest), home=self.home)
        self.assertEqual(stat.S_IMODE(self.dest.stat().st_mode), 0o700)


FAKE_RCLONE = '''#!/usr/bin/env python3
import json, os, shutil, sys
from pathlib import Path
store = Path(os.environ["FAKE_RCLONE_STORE"])
log = store / "calls.log"
store.mkdir(parents=True, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith("--password-command")]
with open(log, "a") as fh:
    fh.write(" ".join(sys.argv[1:]) + "\\n")
cmd = args[0]
if cmd == "config" and args[1] == "dump":
    print(json.dumps({"gdrive-crypt": {"type": os.environ.get("FAKE_RCLONE_TYPE", "crypt")}}))
    sys.exit(0)
def remote_dir(spec):
    name, _, path = spec.partition(":")
    return store / name / path
if cmd == "copy":
    src, dst = Path(args[1]), remote_dir(args[2])
    for p in src.rglob("*"):
        if p.is_file():
            t = dst / p.relative_to(src)
            t.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(p, t)
    sys.exit(0)
if cmd in ("check", "cryptcheck"):
    if cmd == "check" and os.environ.get("FAKE_RCLONE_TYPE", "crypt") == "crypt":
        print("ERROR : can't check crypt remotes", file=sys.stderr)
        sys.exit(1)
    rest = [a for a in args[1:] if not a.startswith("--")]
    src, dst = Path(rest[0]), remote_dir(rest[1])
    if os.environ.get("FAKE_RCLONE_FAIL_CHECK"):
        sys.exit(1)
    for p in src.rglob("*"):
        if p.is_file():
            t = dst / p.relative_to(src)
            if not t.exists() or t.read_bytes() != p.read_bytes():
                sys.exit(1)
    sys.exit(0)
if cmd == "sync":
    print("sync must not be used", file=sys.stderr)
    sys.exit(3)
sys.exit(4)
'''


class SyncTests(Base):
    def setUp(self):
        super().setUp()
        self.bin = self.root / "bin"
        self.bin.mkdir()
        fake = self.bin / "rclone"
        fake.write_text(FAKE_RCLONE)
        fake.chmod(0o755)
        self.store = self.root / "remote-store"
        os.environ["FAKE_RCLONE_STORE"] = str(self.store)
        os.environ.pop("FAKE_RCLONE_FAIL_CHECK", None)
        os.environ.pop("FAKE_RCLONE_TYPE", None)
        run("archive", "--home", str(self.home), "--dest", str(self.dest), home=self.home)

    def staged_files(self):
        return [p for p in self.dest.rglob("*") if p.is_file() and p.name != "manifest.jsonl" and ".trace-vault" not in p.parts]

    def test_sync_copies_and_verifies_with_cryptcheck(self):
        r = run("sync", "--home", str(self.home), "--dest", str(self.dest), "--remote", "gdrive-crypt:agent-traces", home=self.home, path_prefix=self.bin)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("cryptcheck --one-way passed", r.stdout)
        remote = self.store / "gdrive-crypt" / "agent-traces"
        self.assertTrue((remote / "manifest.jsonl").exists())
        self.assertTrue(self.staged_files(), "staged copies stay by default")
        calls = (self.store / "calls.log").read_text()
        self.assertNotIn("sync ", calls.replace("config", ""))

    def test_prune_only_after_verified(self):
        os.environ["FAKE_RCLONE_FAIL_CHECK"] = "1"
        r = run("sync", "--home", str(self.home), "--dest", str(self.dest), "--remote", "gdrive-crypt:agent-traces", "--prune-local-after-sync", home=self.home, path_prefix=self.bin)
        self.assertNotEqual(r.returncode, 0)
        self.assertTrue(self.staged_files())
        os.environ.pop("FAKE_RCLONE_FAIL_CHECK")
        originals = sorted(str(p) for p in (self.home / ".claude").rglob("*.jsonl"))
        r = run("sync", "--home", str(self.home), "--dest", str(self.dest), "--remote", "gdrive-crypt:agent-traces", "--prune-local-after-sync", home=self.home, path_prefix=self.bin)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(self.staged_files(), [])
        self.assertTrue((self.dest / "manifest.jsonl").exists())
        self.assertEqual(sorted(str(p) for p in (self.home / ".claude").rglob("*.jsonl")), originals)
        # a later archive does not restage what is already remote
        r = run("archive", "--home", str(self.home), "--dest", str(self.dest), home=self.home)
        self.assertIn("0 copied", r.stdout)
        self.assertEqual(self.staged_files(), [])

    def test_plain_remote_uses_check(self):
        os.environ["FAKE_RCLONE_TYPE"] = "drive"
        r = run("sync", "--home", str(self.home), "--dest", str(self.dest), "--remote", "gdrive-crypt:agent-traces", home=self.home, path_prefix=self.bin)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("check --one-way passed", r.stdout)
        os.environ.pop("FAKE_RCLONE_TYPE")

    def test_sync_refuses_rrstack_dest(self):
        r = run("sync", "--home", str(self.home), "--dest", str(SCRIPT.parent), "--remote", "gdrive-crypt:x", home=self.home, path_prefix=self.bin)
        self.assertEqual(r.returncode, 2)


class ScheduleTests(Base):
    def test_schedule_prints_archive_then_sync(self):
        r = run("schedule", "--home", str(self.home), "--remote", "gdrive-crypt:agent-traces", home=self.home)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("<plist", r.stdout)
        self.assertIn("archive --dest", r.stdout)
        self.assertIn("sync --dest", r.stdout)
        self.assertIn("15 3 * * *", r.stdout)
        self.assertIn("Nothing was installed", r.stdout)
        self.assertFalse((self.home / "Library" / "LaunchAgents").exists())


if __name__ == "__main__":
    unittest.main()
