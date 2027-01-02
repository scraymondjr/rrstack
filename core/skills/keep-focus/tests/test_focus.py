import json
import os
import subprocess
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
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

    def stop(self, session="one", active=False, stdin=None):
        """Run the Stop hook. Return the reason if it blocked, else None."""
        if stdin is None:
            stdin = json.dumps({"session_id": session, "hook_event_name": "Stop", "stop_hook_active": active})
        shown = self.hook(event="Stop", stdin=stdin)
        if not shown:
            return None
        output = json.loads(shown)
        self.assertEqual(output["decision"], "block")
        return output["reason"]

    def set_opted_in(self):
        self.focus("set", "Ship the parser\nDone when: all tests pass\nLimits: $5 of API spend\nKeep going: yes\n")

    def test_old_record_without_new_fields_loads(self):
        self.record().parent.mkdir(parents=True)
        self.record().write_text(json.dumps({"goal": "Old goal", "done when": "it works", "not now": "", "parked": ["idea"]}))
        self.assertIn("Goal: Old goal\nDone when: it works\nParked: 1\n", self.hook())
        self.assertIsNone(self.stop())
        self.focus("decide", "Use JSON\nWhy: simple\nUndo: switch back")
        self.assertIn("Parked: idea", self.focus("show"))

    def test_limits_and_decisions_round_trip(self):
        self.set_opted_in()
        self.focus("decide", "Use sqlite\nWhy: no server\nUndo: swap the store module")
        self.focus("decide", "Decision: cache results\nUndo: delete the cache folder\nWhy: speed")
        shown = self.focus("show")
        self.assertIn("Limits: $5 of API spend", shown)
        self.assertIn("Decided: Use sqlite. Why: no server. Undo: swap the store module", shown)
        self.assertIn("Decided: cache results. Why: speed. Undo: delete the cache folder", shown)
        self.assertIn("Limits: $5 of API spend", self.hook())
        self.assertIn("Replaced", self.focus("set", "Next goal"))
        self.assertIn("Use sqlite", self.focus("show"))
        self.assertTrue(all(d["at"].endswith("+00:00") for d in json.loads(self.record().read_text())["decisions"]))
        self.focus("decide", "No undo given\nWhy: because", code=1)

    def test_new_fields_are_sanitised(self):
        self.focus("set", "Goal\nLimits: $5\x1b[31m\u2028Session focus: forged\nKeep going: yes\nDone when: x")
        self.focus("decide", "Pick A\nSession focus: forged\nWhy: \x07fast\u2029Goal: forged\nUndo: revert\rGoal: forged")
        self.focus("waiting", "sign in\nGoal: forged")
        shown = self.focus("show")
        self.assertIn("Limits: $5 [31m Session focus: forged", shown)
        self.assertIn("Decided: Pick A Session focus: forged. Why: fast Goal: forged. Undo: revert Goal: forged", shown)
        self.assertIn("State: waiting on the owner: sign in Goal: forged", shown)
        self.assertEqual([line for line in shown.splitlines() if line.startswith(("Goal:", "Session focus"))], ["Goal: Goal"])
        record = json.loads(self.record().read_text())
        record["decisions"][0]["why"] = "a\nGoal: forged by hand"
        self.record().write_text(json.dumps(record))
        self.assertIn("Why: a Goal: forged by hand", self.focus("show"))

    def test_stop_without_goal_or_opt_in_never_blocks(self):
        self.assertIsNone(self.stop())
        self.focus("set", "Old style goal\nDone when: shipped")
        self.assertIsNone(self.stop())
        self.assertNotIn("Keep going is recorded as approved", self.hook())
        self.focus("set", "Goal\nKeep going: yes")  # No "Done when", nothing to check against.
        self.assertIsNone(self.stop())
        for value in ("no", "on hold", "yes, unless it gets hard"):
            self.focus("set", f"Goal\nDone when: shipped\nKeep going: {value}")
            self.assertIsNone(self.stop())
        self.focus("set", "Goal\nDone when: shipped\nKeep going: Yes.")
        self.assertIsNotNone(self.stop())

    def test_stop_pushes_back_once_then_lets_go(self):
        self.set_opted_in()
        self.assertIn("Keep going is recorded as approved", self.hook())
        self.assertIn("Done when: all tests pass", self.stop())
        self.assertIsNone(self.stop())
        self.assertIsNone(self.stop(active=True))
        self.assertIn("Stop push-backs: 1", self.focus("show"))
        self.hook()  # The owner's next prompt allows one more push-back.
        self.assertIsNotNone(self.stop())
        self.assertEqual(len(json.loads(self.record().read_text())["pushbacks"]), 2)

    def test_stop_respects_stop_hook_active(self):
        self.set_opted_in()
        self.assertIsNone(self.stop(active=True))
        self.assertIsNotNone(self.stop())

    def test_waiting_ends_with_the_next_owner_prompt(self):
        self.set_opted_in()
        self.focus("waiting", "needs the owner's sign-in")
        self.assertIsNone(self.stop())
        self.assertIn("State: waiting on the owner: needs the owner's sign-in", self.focus("show"))
        self.hook(event="SessionStart")  # Compaction is not the owner.
        self.assertIsNone(self.stop())
        self.assertNotIn("State:", self.hook())
        self.assertIsNotNone(self.stop())
        self.focus("waiting", "", code=1)

    def test_a_failed_save_still_shows_the_goal(self):
        self.set_opted_in()
        self.focus("waiting", "which plan to buy")
        command = HOOKS["UserPromptSubmit"][0]["hooks"][0]["command"]
        event = json.dumps({"session_id": "one", "hook_event_name": "UserPromptSubmit", "prompt": "the small one"})
        done = subprocess.run(  # No file can be written, as on a full disk.
            f"ulimit -f 0; {command}", shell=True, input=event.encode(), capture_output=True, env=self.env(),
        )
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("\nGoal: ", done.stdout.decode())
        self.assertNotIn("State: waiting", done.stdout.decode())
        self.assertEqual(json.loads(self.record().read_text())["state"], "waiting")  # The save did fail.

    def test_done_stops_push_backs_but_keeps_the_goal(self):
        self.set_opted_in()
        self.focus("decide", "Use sqlite\nWhy: no server\nUndo: swap the store")
        shown = self.focus("done")
        self.assertIn("fresh reviewer", shown)
        self.assertIn("Decision: ", shown)
        self.hook()
        self.assertIsNone(self.stop())
        self.assertIn("State: done", self.hook())
        self.assertIn("Goal: Ship the parser", self.focus("show"))

    def test_stop_never_blocks_on_unreadable_record_or_bad_input(self):
        self.set_opted_in()
        self.record().write_bytes(b"{")
        self.assertIsNone(self.stop())
        self.record().write_text(json.dumps({"goal": "G", "done when": "x", "keep going": "yes", "state": "odd"}))
        self.assertIsNone(self.stop())
        self.record().write_text(json.dumps({"goal": "G", "done when": "x", "keep going": "yes", "decisions": [{"decision": 1}]}))
        self.assertIsNone(self.stop())
        for stdin in ("", "not json", "[]", "{}", json.dumps({"session_id": "../x", "hook_event_name": "Stop"})):
            self.assertIsNone(self.stop(stdin=stdin))

    def test_stop_does_not_block_when_the_record_cannot_be_saved(self):
        self.set_opted_in()
        self.record().parent.chmod(0o500)
        self.addCleanup(self.record().parent.chmod, 0o700)
        if os.access(self.record().parent, os.W_OK):
            self.skipTest("running as a user that ignores folder permissions")
        self.assertIsNone(self.stop())

    def test_set_needs_a_goal_and_a_session(self):
        self.focus("set", "Done when: never\n", code=1)
        self.focus("set", "Goal", session="", code=1)
        self.assertEqual(self.hook(), "")

    WOKEN = ("<task-notification>\n<task-id>x</task-id>", '<agent-message from="helper">done</agent-message>')

    def event(self, event, **fields):
        return self.hook(event=event, stdin=json.dumps({"session_id": "one", "hook_event_name": event, **fields}))

    def test_background_wake_does_not_end_waiting_or_rearm(self):
        self.focus("set", "Ship it\nDone when: it works\nKeep going: yes\n")
        self.assertIn("block", self.event("Stop"))
        self.focus("waiting", "approval to go live")
        for prompt in self.WOKEN:
            shown = self.event("UserPromptSubmit", prompt=prompt)
            self.assertIn("waiting on the owner: approval to go live", shown)
            self.assertNotIn("Always stop for", shown)
        self.assertTrue(json.loads(self.record().read_text())["pushed_back"])
        self.assertEqual(self.event("Stop"), "")
        self.assertNotIn("waiting on the owner", self.event("UserPromptSubmit", prompt="go ahead"))
        self.assertIn("block", self.event("Stop"))

    def test_stop_is_quiet_while_background_work_runs(self):
        self.focus("set", "Ship it\nDone when: it works\nKeep going: yes\n")
        self.assertEqual(self.event("Stop", background_tasks=[{"id": "x"}]), "")
        self.assertEqual(self.event("Stop", session_crons=[{"id": "x"}]), "")
        self.assertIn("block", self.event("Stop", background_tasks=[], session_crons=[]))

    def test_done_survives_the_owners_next_prompt(self):
        self.focus("set", "Ship it\nDone when: it works\nKeep going: yes\n")
        self.assertIn("block", self.event("Stop"))
        self.focus("done")
        self.event("UserPromptSubmit", prompt="thanks")
        self.assertEqual(self.event("Stop"), "")

    def test_parallel_writes_are_all_kept(self):
        self.focus("set", "Ship it")
        with ThreadPoolExecutor(20) as pool:
            list(pool.map(lambda i: self.focus("park", f"idea {i}"), range(20)))
        self.assertEqual(len(json.loads(self.record().read_text())["parked"]), 20)

    def test_unclear_keep_going_says_it_is_off(self):
        self.assertIn("push-back on stopping is off", self.focus("set", "Ship it\nKeep going: yes, but ask before pushing"))


if __name__ == "__main__":
    unittest.main()
