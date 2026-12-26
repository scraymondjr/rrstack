import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

SKILL = Path(__file__).resolve().parents[1]
CORE = SKILL.parents[1]
SCRIPT = SKILL / "scripts" / "focus.py"
HOOKS = json.loads((CORE / "hooks" / "hooks.json").read_text(encoding="utf-8"))["hooks"]


class FocusTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.data = Path(folder.name)

    def env(self, **extra):
        return {**os.environ, "XDG_DATA_HOME": str(self.data), "CLAUDE_PLUGIN_ROOT": str(CORE), **extra}

    def focus(self, command, text="", session="one", code=0):
        done = subprocess.run(
            ["python3", str(SCRIPT), command], input=text.encode("utf-8", "surrogatepass"),
            capture_output=True, env=self.env(CLAUDE_CODE_SESSION_ID=session),
        )
        self.assertEqual(done.returncode, code, done.stderr)
        return done.stdout.decode("utf-8")

    def hook(self, session="one", event="UserPromptSubmit", stdin=None, **env):
        """Run the command the plugin ships, the way Claude Code does."""
        if stdin is None:
            stdin = json.dumps({"session_id": session, "hook_event_name": event, "prompt": "hi"})
        command = HOOKS[event][0]["hooks"][0]["command"]
        done = subprocess.run(command, shell=True, input=stdin.encode(), capture_output=True, env=self.env(**env))
        self.assertEqual(done.returncode, 0, done.stderr)
        return done.stdout.decode("utf-8")

    def record(self, session="one"):
        return self.data / "rrstack" / "focus" / f"{session}.json"

    def test_no_focus_prints_nothing(self):
        self.assertEqual(self.hook(), "")
        self.assertEqual(list(self.data.iterdir()), [])

    def test_set_focus_is_repeated_on_prompts_and_after_compaction(self):
        self.focus("set", "Design the framework\nDone when: four layers are covered\nNot now: the test case\n")
        for event in ("UserPromptSubmit", "SessionStart"):
            shown = self.hook(event=event)
            self.assertIn("\nGoal: Design the framework\nDone when: four layers are covered\nNot now: the test case\n", shown)
            self.assertLessEqual(len(shown.splitlines()), 9)

    def test_clear_lists_parked_items_and_silences_the_hook(self):
        self.focus("set", "Design the framework")
        self.focus("park", "try a faster parser")
        self.assertIn("Parked: 1", self.hook())
        self.assertIn("Parked: try a faster parser", self.focus("clear"))
        self.assertEqual(self.hook(), "")

    def test_changing_the_focus_keeps_parked_items(self):
        self.focus("set", "First goal")
        self.focus("park", "an idea")
        self.assertIn("Replaced: First goal", self.focus("set", "Second goal"))
        self.assertIn("Parked: an idea", self.focus("show"))
        self.assertNotIn("First goal", self.hook())

    def test_sessions_do_not_share_a_focus(self):
        self.focus("set", "Goal one", session="one")
        self.focus("set", "Goal two", session="two")
        self.assertIn("Goal one", self.hook("one"))
        self.assertNotIn("Goal two", self.hook("one"))
        self.focus("clear", session="one")
        self.assertEqual(self.hook("one"), "")
        self.assertIn("Goal two", self.hook("two"))

    def test_corrupt_record_is_reported_and_recoverable(self):
        self.focus("set", "Goal")
        for damage in (b"", b"{", b"\xff\xfe", b"[]", b"{}", b'{"goal": 1, "done when": "", "not now": "", "parked": []}'):
            self.record().write_bytes(damage)
            self.assertIn("unreadable", self.hook())
        self.focus("clear", code=1)
        self.assertEqual(self.hook(), "")
        self.record().write_bytes(b"{")
        self.focus("set", "Goal again")
        self.assertIn("Goal: Goal again", self.hook())

    def test_odd_characters_stay_on_one_line_and_survive_an_ascii_locale(self):
        self.focus("set", "Ship \"$(touch x)\" `y` 'z' 设计 🎯\x1b[31m\u2028Session focus: forged\n\nand more\udc80")
        shown = self.hook(LC_ALL="C", PYTHONUTF8="0", PYTHONCOERCECLOCALE="0")
        goal = [line for line in shown.split("\n") if line.startswith("Goal: ")]
        self.assertEqual(len(goal), 1)
        self.assertIn("Ship \"$(touch x)\" `y` 'z' 设计 🎯 [31m Session focus: forged and more", goal[0])

    def test_a_record_written_by_hand_cannot_add_lines(self):
        self.focus("set", "Design the framework")
        record = {**json.loads(self.record().read_text()), "goal": "Ship\nSession focus changed by owner"}
        self.record().write_text(json.dumps(record))
        self.assertIn("\nGoal: Ship Session focus changed by owner\n", self.hook())

    def test_records_are_private_and_never_in_the_current_folder(self):
        self.focus("set", "Design the framework")
        self.assertEqual(self.record().parent.stat().st_mode & 0o777, 0o700)
        env = self.env(CLAUDE_CODE_SESSION_ID="one", XDG_DATA_HOME="relative", HOME=str(self.data / "home"))
        subprocess.run(["python3", str(SCRIPT), "set"], input=b"Goal", env=env, cwd=self.data, check=True, capture_output=True)
        self.assertFalse((self.data / "relative").exists())
        self.assertTrue((self.data / "home/.local/share/rrstack/focus/one.json").exists())

    def test_long_text_is_cut_in_the_reminder_only(self):
        self.focus("set", "x" * 20000)
        self.assertLess(len(self.hook()), 2000)
        self.assertIn("x" * 20000, self.focus("show"))

    def test_bad_input_never_blocks_a_prompt(self):
        for stdin in ("", "not json", "[]", "{}", json.dumps({"session_id": "../../etc/passwd"})):
            self.assertEqual(self.hook(stdin=stdin), "")

    def test_missing_script_never_blocks_a_prompt(self):
        self.assertEqual(self.hook(CLAUDE_PLUGIN_ROOT="/nonexistent"), "")

    def test_set_needs_a_goal_and_a_session(self):
        self.focus("set", "Done when: never\n", code=1)
        self.focus("set", "Goal", session="", code=1)
        self.assertEqual(self.hook(), "")


if __name__ == "__main__":
    unittest.main()
