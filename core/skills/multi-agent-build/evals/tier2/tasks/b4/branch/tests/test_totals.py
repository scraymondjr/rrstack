import unittest

from support import CliCase


class Totals(CliCase):
    def test_all_time_sorted(self):
        self.ok("add", "10", "food", "--date", "2026-03-01")
        self.ok("add", "40", "fuel", "--date", "2026-03-31")
        self.ok("add", "2.25", "food", "--date", "2026-04-02")
        self.assertEqual(self.ok("totals"), "food\t12.25\nfuel\t40.00\n")


if __name__ == "__main__":
    unittest.main()
