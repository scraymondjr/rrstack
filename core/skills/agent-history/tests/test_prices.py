"""Price file matching for current Claude model ids."""

from __future__ import annotations

import unittest

import support  # noqa: F401  inserts the skill on sys.path
from agent_history.prices import TokenTotals, cost_of, load_prices
from agent_history.query import money


class PriceTest(unittest.TestCase):
    def setUp(self):
        self.prices = load_prices()
        self.million = TokenTotals(input_tokens=1_000_000)

    def test_longest_prefix_and_snapshot_dates(self):
        self.assertEqual(money(cost_of("claude-opus-4", self.million, self.prices)), "15.0000")
        self.assertEqual(money(cost_of("claude-opus-4-5", self.million, self.prices)), "5.0000")
        self.assertEqual(money(cost_of("claude-opus-4.5", self.million, self.prices)), "5.0000")
        self.assertEqual(money(cost_of("claude-sonnet-4-5-20250929", self.million, self.prices)), "3.0000")
        self.assertEqual(money(cost_of("claude-fable-5", self.million, self.prices)), "10.0000")
        self.assertEqual(money(cost_of("claude-fable-5-2", self.million, self.prices)), "8.0000")
        self.assertIsNone(cost_of("gpt-5.4", self.million, self.prices))

    def test_haiku_long_context_threshold(self):
        short = TokenTotals(input_tokens=100_000)
        long = TokenTotals(input_tokens=100_001)
        self.assertEqual(money(cost_of("claude-haiku-5-5", short, self.prices)), "0.0100")
        self.assertEqual(money(cost_of("claude-haiku-5-5", long, self.prices)), "0.0500")


if __name__ == "__main__":
    unittest.main()
