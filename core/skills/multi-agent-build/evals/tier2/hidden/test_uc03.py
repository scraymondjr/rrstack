from hsupport import CliCase


class Totals(CliCase):
    def seed(self):
        self.ok("add", "10", "food", "--date", "2026-03-01")
        self.ok("add", "2.25", "food", "--date", "2026-03-15")
        self.ok("add", "40", "fuel", "--date", "2026-03-31")
        self.ok("add", "7", "books", "--date", "2026-04-01")
        self.ok("add", "5", "food", "--date", "2025-03-09")

    def test_all_time_sorted(self):
        self.seed()
        self.assertEqual(self.ok("totals"), "books\t7.00\nfood\t17.25\nfuel\t40.00\n")

    def test_month(self):
        self.seed()
        self.assertEqual(self.ok("totals", "--month", "2026-03"), "food\t12.25\nfuel\t40.00\n")

    def test_month_omits_empty_categories(self):
        self.seed()
        self.assertEqual(self.ok("totals", "--month", "2026-04"), "books\t7.00\n")

    def test_empty(self):
        self.assertEqual(self.ok("totals"), "")
        self.seed()
        self.assertEqual(self.ok("totals", "--month", "2024-01"), "")

    def test_invalid_month(self):
        for value in ("2026-13", "March", "2026", "2026-3-1"):
            result = self.run_cli("totals", "--month", value)
            self.assertEqual(result.returncode, 2, value)
            self.assertTrue(result.stderr)
