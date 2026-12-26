import os

from hsupport import CliCase

HEADER = "date,amount,category,note\n"


class Import(CliCase):
    def csv(self, body, header=HEADER):
        path = os.path.join(self.dir.name, "in.csv")
        with open(path, "w") as f:
            f.write(header + body)
        return path

    def test_imports_rows_in_order(self):
        self.ok("add", "1", "misc", "--date", "2026-01-01")
        path = self.csv("2026-03-01,12.5,food,lunch\n2026-03-02,40,fuel,\n2026-03-03,3,food,\"tea, cake\"\n")
        self.assertEqual(self.ok("import", path), "imported 3, skipped 0\n")
        self.assertEqual(
            self.ok("list"),
            "1\t2026-01-01\t1.00\tmisc\t\n2\t2026-03-01\t12.50\tfood\tlunch\n"
            "3\t2026-03-02\t40.00\tfuel\t\n4\t2026-03-03\t3.00\tfood\ttea, cake\n",
        )

    def test_bad_row_rejects_whole_file(self):
        for bad in ("03/02/2026,40,fuel,", "2026-03-02,-4,fuel,", "2026-03-02,abc,fuel,", "2026-03-02,40,,x"):
            path = self.csv(f"2026-03-01,12.5,food,lunch\n{bad}\n2026-03-03,3,food,\n")
            result = self.run_cli("import", path)
            self.assertEqual(result.returncode, 2, bad)
            self.assertIn("3", result.stderr, bad)
            self.assertEqual(self.ok("list"), "", bad)

    def test_missing_file_and_wrong_header(self):
        self.assertEqual(self.run_cli("import", os.path.join(self.dir.name, "nope.csv")).returncode, 2)
        path = self.csv("2026-03-01,12.5,food,lunch\n", header="when,amount,category,note\n")
        self.assertEqual(self.run_cli("import", path).returncode, 2)
        self.assertEqual(self.ok("list"), "")

    def test_skips_rows_already_present(self):
        self.ok("add", "12.5", "food", "--date", "2026-03-01", "--note", "lunch")
        path = self.csv("2026-03-01,12.5,food,lunch\n2026-03-02,40,fuel,\n")
        self.assertEqual(self.ok("import", path), "imported 1, skipped 1\n")
        self.assertEqual(self.ok("import", path), "imported 0, skipped 2\n")
        self.assertEqual(len(self.ok("list").splitlines()), 2)
