import csv
import io
import json
import os

from hsupport import CliCase


class Export(CliCase):
    def seed(self):
        self.ok("add", "12.5", "food", "--date", "2026-03-01", "--note", "tea, cake")
        self.ok("add", "40", "fuel", "--date", "2026-03-02")

    def test_csv(self):
        self.seed()
        out = self.ok("export", "--format", "csv")
        self.assertEqual(out.splitlines()[0], "id,date,amount,category,note")
        rows = list(csv.reader(io.StringIO(out)))
        self.assertEqual(rows[1:], [["1", "2026-03-01", "12.50", "food", "tea, cake"], ["2", "2026-03-02", "40.00", "fuel", ""]])

    def test_json(self):
        self.seed()
        data = json.loads(self.ok("export", "--format", "json"))
        self.assertEqual(
            data,
            [
                {"id": 1, "date": "2026-03-01", "amount": 12.5, "category": "food", "note": "tea, cake"},
                {"id": 2, "date": "2026-03-02", "amount": 40, "category": "fuel", "note": ""},
            ],
        )

    def test_out_file(self):
        self.seed()
        path = os.path.join(self.dir.name, "out.json")
        self.assertEqual(self.ok("export", "--format", "json", "--out", path), "")
        with open(path) as f:
            self.assertEqual(len(json.load(f)), 2)

    def test_bad_format(self):
        self.assertEqual(self.run_cli("export").returncode, 2)
        result = self.run_cli("export", "--format", "xml")
        self.assertEqual(result.returncode, 2)
        self.assertTrue(result.stderr)
