import json
import re
import sys
import unittest
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(SKILL / "scripts"))
import build


def problems(text, **field):
    return build.check({"docs": [{"text": text, "fields": [{"id": "a", "label": "a", "type": "string", **field}]}]})[0]


class BuildTest(unittest.TestCase):
    def test_example_is_valid(self):
        data = json.loads((SKILL / "assets/example.source-map.json").read_text())
        found, warnings, summary = build.check(data)
        self.assertEqual((found, warnings), ([], []))
        self.assertIn("6/7 from input", summary[0])

    def test_guesses_and_paraphrases_fail(self):
        self.assertTrue(problems("Due May 1", value="x"))
        self.assertTrue(problems("Due May 1", value="x", quote="due May 1"))
        self.assertEqual(problems("Due May 1"), [])

    def test_repeated_quote_needs_an_occurrence(self):
        self.assertTrue(problems("ok, ok", value="ok", quote="ok"))
        self.assertTrue(problems("ok, ok", value="ok", quote="ok", occurrence=3))
        data = {"docs": [{"text": "ok, ok", "fields": [
            {"id": "a", "label": "a", "type": "string", "value": "ok", "quote": "ok", "occurrence": 2}]}]}
        self.assertEqual(build.check(data)[0], [])
        self.assertEqual(data["docs"][0]["fields"][0]["start"], 4)

    def test_value_must_match_its_type(self):
        self.assertTrue(problems("Total $5", type="number", value="5", quote="$5"))
        self.assertTrue(problems("May 1", type="date", value="May 1", quote="May 1"))

    def test_artifact_text_cannot_break_out_of_the_page(self):
        text = "</script><script>alert(1)</script>"
        html = build.render({"docs": [{"text": text, "fields": []}]})
        self.assertNotIn(text, html)
        payload = re.search(r'id="data">(.*?)</script>', html, re.S)[1]
        self.assertEqual(json.loads(payload)["docs"][0]["text"], text)


if __name__ == "__main__":
    unittest.main()
