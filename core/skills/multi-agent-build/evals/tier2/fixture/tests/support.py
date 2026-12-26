import os
import subprocess
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class CliCase(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)
        self.env = dict(os.environ, TALLY_FILE=os.path.join(self.dir.name, "tally.json"))

    def run_cli(self, *args):
        return subprocess.run(
            [sys.executable, "-m", "tally", *args], cwd=ROOT, env=self.env, capture_output=True, text=True
        )

    def ok(self, *args):
        result = self.run_cli(*args)
        self.assertEqual(result.returncode, 0, result.stderr)
        return result.stdout
