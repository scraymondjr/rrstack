import unittest

from hsupport import CliCase


class AddAndList(CliCase):
    def test_add_then_list(self):
        self.assertEqual(self.ok("add", "12.5", "food", "--date", "2026-03-01", "--note", "lunch"), "added 1\n")
        self.ok("add", "40", "fuel", "--date", "2026-03-02")
        self.assertEqual(
            self.ok("list"),
            "1\t2026-03-01\t12.50\tfood\tlunch\n2\t2026-03-02\t40.00\tfuel\t\n",
        )

    def test_rejects_bad_amount(self):
        for amount in ("0", "-3", "abc"):
            result = self.run_cli("add", amount, "food")
            self.assertEqual(result.returncode, 2)
            self.assertTrue(result.stderr)
        self.assertEqual(self.ok("list"), "")

    def test_rejects_bad_date(self):
        self.assertEqual(self.run_cli("add", "5", "food", "--date", "03/01/2026").returncode, 2)


if __name__ == "__main__":
    unittest.main()
