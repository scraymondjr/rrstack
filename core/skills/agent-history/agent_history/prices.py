"""Token prices. Rates are USD per million tokens, longest model prefix wins."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path

DEFAULT_PRICES = Path(__file__).with_name("prices.json")
_SNAPSHOT_DATE = re.compile(r"-\d{8}$")


@dataclass(frozen=True)
class Price:
    name: str
    match: tuple[str, ...]
    input: Decimal
    output: Decimal
    cache_read: Decimal
    cache_write: Decimal
    cache_write_1h: Decimal
    long_threshold: int | None = None
    input_long: Decimal | None = None
    output_long: Decimal | None = None
    cache_read_long: Decimal | None = None
    cache_write_long: Decimal | None = None
    cache_write_1h_long: Decimal | None = None


@dataclass
class TokenTotals:
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_tokens: int = 0
    cache_write_tokens: int = 0
    cache_write_1h_tokens: int = 0

    def add(
        self,
        *,
        input_tokens: int = 0,
        output_tokens: int = 0,
        cache_read_tokens: int = 0,
        cache_write_tokens: int = 0,
        cache_write_1h_tokens: int = 0,
    ) -> None:
        self.input_tokens += input_tokens
        self.output_tokens += output_tokens
        self.cache_read_tokens += cache_read_tokens
        self.cache_write_tokens += cache_write_tokens
        self.cache_write_1h_tokens += cache_write_1h_tokens

    @property
    def total(self) -> int:
        return (
            self.input_tokens
            + self.output_tokens
            + self.cache_read_tokens
            + self.cache_write_tokens
            + self.cache_write_1h_tokens
        )

    @property
    def prompt_tokens(self) -> int:
        return (
            self.input_tokens
            + self.cache_read_tokens
            + self.cache_write_tokens
            + self.cache_write_1h_tokens
        )


def load_prices(path: Path | None = None) -> list[Price]:
    source = path or DEFAULT_PRICES
    data = json.loads(source.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or not isinstance(data.get("models"), list):
        raise ValueError(f"price file must contain a models array: {source}")
    prices: list[Price] = []
    for entry in data["models"]:
        if not isinstance(entry, dict):
            raise ValueError(f"price entry is not an object in {source}")
        match = entry.get("match")
        if not isinstance(match, list) or not match:
            raise ValueError(f"price entry {entry.get('name')!r} is missing match")
        threshold = entry.get("long_context_threshold")
        prices.append(
            Price(
                name=str(entry.get("name") or match[0]),
                match=tuple(str(item) for item in match),
                input=_decimal(entry, "input"),
                output=_decimal(entry, "output"),
                cache_read=_decimal(entry, "cache_read"),
                cache_write=_decimal(entry, "cache_write"),
                cache_write_1h=_decimal(entry, "cache_write_1h"),
                long_threshold=int(threshold) if isinstance(threshold, int) else None,
                input_long=_optional_decimal(entry, "input_long"),
                output_long=_optional_decimal(entry, "output_long"),
                cache_read_long=_optional_decimal(entry, "cache_read_long"),
                cache_write_long=_optional_decimal(entry, "cache_write_long"),
                cache_write_1h_long=_optional_decimal(entry, "cache_write_1h_long"),
            )
        )
    return prices


def canonical_model(model: str) -> str:
    text = model.strip().lower().replace(".", "-")
    text = _SNAPSHOT_DATE.sub("", text)
    if "/" in text:
        text = text.rsplit("/", 1)[-1]
    return text


def match_price(model: str | None, prices: list[Price]) -> Price | None:
    if not model:
        return None
    candidate = canonical_model(model)
    best: Price | None = None
    best_len = -1
    for price in prices:
        for key in price.match:
            if candidate == key or candidate.startswith(key + "-"):
                if len(key) > best_len:
                    best = price
                    best_len = len(key)
    return best


def cost_of(model: str | None, tokens: TokenTotals, prices: list[Price]) -> Decimal | None:
    price = match_price(model, prices)
    if price is None:
        return None
    use_long = (
        price.long_threshold is not None
        and tokens.prompt_tokens > price.long_threshold
        and price.input_long is not None
        and price.output_long is not None
        and price.cache_read_long is not None
        and price.cache_write_long is not None
        and price.cache_write_1h_long is not None
    )
    if use_long:
        rates = (
            price.input_long,
            price.output_long,
            price.cache_read_long,
            price.cache_write_long,
            price.cache_write_1h_long,
        )
    else:
        rates = (price.input, price.output, price.cache_read, price.cache_write, price.cache_write_1h)
    amounts = (
        tokens.input_tokens,
        tokens.output_tokens,
        tokens.cache_read_tokens,
        tokens.cache_write_tokens,
        tokens.cache_write_1h_tokens,
    )
    total = Decimal(0)
    million = Decimal(1_000_000)
    for amount, rate in zip(amounts, rates, strict=True):
        total += Decimal(amount) * rate
    return total / million


def _decimal(entry: dict, key: str) -> Decimal:
    if key not in entry:
        raise ValueError(f"price entry {entry.get('name')!r} is missing {key}")
    return Decimal(str(entry[key]))


def _optional_decimal(entry: dict, key: str) -> Decimal | None:
    if key not in entry or entry[key] is None:
        return None
    return Decimal(str(entry[key]))
