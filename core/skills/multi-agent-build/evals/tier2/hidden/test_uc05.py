from hsupport import CliCase


class Budget(CliCase):
    def seed(self):
        self.ok("budget", "set", "food", "20")
        self.ok("budget", "set", "fuel", "40")
        self.ok("add", "15", "food", "--date", "2026-03-01")
        self.ok("add", "5.5", "food", "--date", "2026-03-20")
        self.ok("add", "40", "fuel", "--date", "2026-03-05")
        self.ok("add", "99", "books", "--date", "2026-03-05")
        self.ok("add", "500", "fuel", "--date", "2026-04-01")

    def test_set_and_replace(self):
        self.assertEqual(self.ok("budget", "set", "food", "200"), "budget food 200.00\n")
        self.assertEqual(self.ok("budget", "set", "food", "50.5"), "budget food 50.50\n")
        self.ok("add", "60", "food", "--date", "2026-03-01")
        result = self.run_cli("budget", "check", "--month", "2026-03")
        self.assertEqual(result.stdout, "food\t60.00\t50.50\tover\n")

    def test_set_rejects_bad_amount(self):
        self.ok("budget", "set", "food", "20")
        for amount in ("0", "-1", "lots"):
            self.assertEqual(self.run_cli("budget", "set", "food", amount).returncode, 2)
        self.assertEqual(self.ok("budget", "check", "--month", "2026-03"), "food\t0.00\t20.00\tok\n")

    def test_check_lines_and_exit_one_when_over(self):
        self.seed()
        result = self.run_cli("budget", "check", "--month", "2026-03")
        self.assertEqual(result.stdout, "food\t20.50\t20.00\tover\nfuel\t40.00\t40.00\tok\n")
        self.assertEqual(result.returncode, 1)

    def test_exit_zero_when_none_over(self):
        self.seed()
        self.assertEqual(self.ok("budget", "check", "--month", "2026-02"), "food\t0.00\t20.00\tok\nfuel\t0.00\t40.00\tok\n")

    def test_no_budgets(self):
        self.ok("add", "15", "food", "--date", "2026-03-01")
        self.assertEqual(self.ok("budget", "check", "--month", "2026-03"), "")
