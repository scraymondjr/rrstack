import json

from hsupport import CliCase


class Currency(CliCase):
    def seed(self):
        self.ok("add", "10", "food", "--date", "2026-03-01")
        self.ok("add", "30", "food", "--date", "2026-03-02", "--currency", "eur")
        self.ok("add", "1000", "hotel", "--date", "2026-03-03", "--currency", "JPY")

    def test_add_stores_code_and_defaults_to_usd(self):
        self.seed()
        self.assertEqual(self.ok("list", "--currency", "EUR"), "2\t2026-03-02\t30.00\tfood\t\n")
        self.assertEqual(self.ok("list", "--currency", "usd"), "1\t2026-03-01\t10.00\tfood\t\n")

    def test_old_records_count_as_usd(self):
        with open(self.env["TALLY_FILE"], "w") as f:
            json.dump({"expenses": [{"id": 1, "date": "2026-01-01", "amount": 4, "category": "misc", "note": ""}]}, f)
        self.assertEqual(self.ok("list", "--currency", "USD"), "1\t2026-01-01\t4.00\tmisc\t\n")
        self.assertEqual(self.ok("list", "--in", "USD"), "1\t2026-01-01\t4.00\tmisc\t\n")

    def test_bad_code(self):
        for bad in ("EURO", "E1R", "eu"):
            self.assertEqual(self.run_cli("add", "5", "food", "--currency", bad).returncode, 2, bad)
        self.assertEqual(self.ok("list"), "")

    def test_plain_list_unchanged(self):
        self.seed()
        self.assertEqual(
            self.ok("list"),
            "1\t2026-03-01\t10.00\tfood\t\n2\t2026-03-02\t30.00\tfood\t\n3\t2026-03-03\t1000.00\thotel\t\n",
        )

    def test_rates(self):
        self.assertEqual(self.ok("rates", "set", "jpy", "0.0067"), "rate JPY 0.0067\n")
        self.assertEqual(self.ok("rates", "set", "eur", "1.1"), "rate EUR 1.1000\n")
        self.assertEqual(self.ok("rates", "set", "EUR", "1.25"), "rate EUR 1.2500\n")
        self.assertEqual(self.ok("rates", "list"), "EUR\t1.2500\nJPY\t0.0067\n")

    def test_bad_rates(self):
        for args in (("eur", "0"), ("eur", "-1"), ("eur", "x"), ("euro", "1.1"), ("usd", "1")):
            self.assertEqual(self.run_cli("rates", "set", *args).returncode, 2, args)
        self.assertEqual(self.ok("rates", "list"), "")

    def test_list_converted(self):
        self.seed()
        self.ok("rates", "set", "eur", "1.1")
        self.ok("rates", "set", "jpy", "0.0067")
        self.assertEqual(
            self.ok("list", "--in", "USD"),
            "1\t2026-03-01\t10.00\tfood\t\n2\t2026-03-02\t33.00\tfood\t\n3\t2026-03-03\t6.70\thotel\t\n",
        )
        self.assertEqual(self.ok("list", "--in", "USD", "--currency", "EUR"), "2\t2026-03-02\t33.00\tfood\t\n")

    def test_missing_rate(self):
        self.seed()
        self.ok("rates", "set", "eur", "1.1")
        result = self.run_cli("list", "--in", "USD")
        self.assertEqual(result.returncode, 2)
        self.assertIn("JPY", result.stderr)
        self.assertEqual(result.stdout, "")
