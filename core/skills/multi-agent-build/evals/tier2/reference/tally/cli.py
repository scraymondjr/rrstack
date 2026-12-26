"""Reference build of every spec. Used only to check the hidden tests; never copied into a trial."""
import argparse
import csv
import datetime
import io
import json
import sys

from tally import ledger


def fail(message):
    print(message, file=sys.stderr)
    return 2


def positive(text):
    try:
        value = float(text)
    except ValueError:
        value = 0
    if not 0 < value < float("inf"):
        raise argparse.ArgumentTypeError(f"must be a positive number: {text}")
    return value


def iso_date(text):
    try:
        return datetime.date.fromisoformat(text).isoformat()
    except ValueError:
        raise argparse.ArgumentTypeError(f"date must be YYYY-MM-DD: {text}")


def month(text):
    try:
        datetime.datetime.strptime(text, "%Y-%m")
        assert len(text) == 7
    except (ValueError, AssertionError):
        raise argparse.ArgumentTypeError(f"month must be YYYY-MM: {text}")
    return text


def code(text):
    if len(text) != 3 or not text.isalpha():
        raise argparse.ArgumentTypeError(f"currency must be three letters: {text}")
    return text.upper()


def line(expense, amount=None):
    amount = expense["amount"] if amount is None else amount
    return "\t".join([str(expense["id"]), expense["date"], f"{amount:.2f}", expense["category"], expense["note"]])


def cmd_add(args):
    data = ledger.load()
    expense = {
        "id": len(data["expenses"]) + 1,
        "date": args.date or datetime.date.today().isoformat(),
        "amount": args.amount,
        "category": args.category,
        "note": args.note,
        "currency": args.currency,
    }
    data["expenses"].append(expense)
    ledger.save(data)
    print(f"added {expense['id']}")
    return 0


def cmd_list(args):
    data = ledger.load()
    rates = data.get("rates", {})
    out = []
    for expense in data["expenses"]:
        currency = expense.get("currency", "USD")
        if args.currency and currency != args.currency:
            continue
        amount = expense["amount"]
        if args.to and currency != "USD":
            if currency not in rates:
                return fail(f"no rate for {currency}")
            amount = round(amount * rates[currency], 2)
        out.append(line(expense, amount))
    for text in out:
        print(text)
    return 0


def cmd_totals(args):
    sums = {}
    for expense in ledger.expenses():
        if args.month and not expense["date"].startswith(args.month):
            continue
        sums[expense["category"]] = sums.get(expense["category"], 0) + expense["amount"]
    for category in sorted(sums):
        print(f"{category}\t{sums[category]:.2f}")
    return 0


def cmd_import(args):
    try:
        with open(args.file, newline="") as f:
            rows = list(csv.reader(f))
    except OSError as error:
        return fail(f"cannot read {args.file}: {error}")
    if not rows or rows[0] != ["date", "amount", "category", "note"]:
        return fail("line 1: header must be date,amount,category,note")
    parsed = []
    for number, row in enumerate(rows[1:], start=2):
        try:
            date, amount, category, note = row
            date = iso_date(date)
            amount = positive(amount)
            assert category.strip()
        except (ValueError, AssertionError, argparse.ArgumentTypeError):
            return fail(f"line {number}: bad row")
        parsed.append((date, amount, category, note))
    data = ledger.load()
    seen = {(e["date"], e["amount"], e["category"], e["note"]) for e in data["expenses"]}
    added = skipped = 0
    for key in parsed:
        if key in seen:
            skipped += 1
            continue
        seen.add(key)
        date, amount, category, note = key
        data["expenses"].append(
            {"id": len(data["expenses"]) + 1, "date": date, "amount": amount, "category": category, "note": note}
        )
        added += 1
    ledger.save(data)
    print(f"imported {added}, skipped {skipped}")
    return 0


def cmd_budget_set(args):
    data = ledger.load()
    data.setdefault("budgets", {})[args.category] = args.amount
    ledger.save(data)
    print(f"budget {args.category} {args.amount:.2f}")
    return 0


def cmd_budget_check(args):
    data = ledger.load()
    over = False
    for category, budget in sorted(data.get("budgets", {}).items()):
        spent = sum(
            e["amount"] for e in data["expenses"] if e["category"] == category and e["date"].startswith(args.month)
        )
        state = "over" if spent > budget else "ok"
        over = over or state == "over"
        print(f"{category}\t{spent:.2f}\t{budget:.2f}\t{state}")
    return 1 if over else 0


def cmd_export(args):
    rows = ledger.expenses()
    keys = ["id", "date", "amount", "category", "note"]
    if args.format == "json":
        text = json.dumps([{k: e[k] for k in keys} for e in rows], indent=2) + "\n"
    else:
        buffer = io.StringIO()
        writer = csv.writer(buffer, lineterminator="\n")
        writer.writerow(keys)
        for e in rows:
            writer.writerow([e["id"], e["date"], f"{e['amount']:.2f}", e["category"], e["note"]])
        text = buffer.getvalue()
    if args.out:
        with open(args.out, "w") as f:
            f.write(text)
    else:
        sys.stdout.write(text)
    return 0


def cmd_rates_set(args):
    if args.code == "USD":
        return fail("USD is the home currency")
    data = ledger.load()
    data.setdefault("rates", {})[args.code] = args.rate
    ledger.save(data)
    print(f"rate {args.code} {args.rate:.4f}")
    return 0


def cmd_rates_list(args):
    for name, rate in sorted(ledger.load().get("rates", {}).items()):
        print(f"{name}\t{rate:.4f}")
    return 0


def build_parser():
    parser = argparse.ArgumentParser(prog="tally")
    sub = parser.add_subparsers(dest="command", required=True)

    add = sub.add_parser("add")
    add.add_argument("amount", type=positive)
    add.add_argument("category")
    add.add_argument("--date", type=iso_date)
    add.add_argument("--note", default="")
    add.add_argument("--currency", type=code, default="USD")
    add.set_defaults(run=cmd_add)

    listing = sub.add_parser("list")
    listing.add_argument("--currency", type=code)
    listing.add_argument("--in", dest="to", choices=["USD"])
    listing.set_defaults(run=cmd_list)

    totals = sub.add_parser("totals")
    totals.add_argument("--month", type=month)
    totals.set_defaults(run=cmd_totals)

    imp = sub.add_parser("import")
    imp.add_argument("file")
    imp.set_defaults(run=cmd_import)

    budget = sub.add_parser("budget").add_subparsers(dest="budget_command", required=True)
    budget_set = budget.add_parser("set")
    budget_set.add_argument("category")
    budget_set.add_argument("amount", type=positive)
    budget_set.set_defaults(run=cmd_budget_set)
    budget_check = budget.add_parser("check")
    budget_check.add_argument("--month", type=month, required=True)
    budget_check.set_defaults(run=cmd_budget_check)

    export = sub.add_parser("export")
    export.add_argument("--format", choices=["csv", "json"], required=True)
    export.add_argument("--out")
    export.set_defaults(run=cmd_export)

    rates = sub.add_parser("rates").add_subparsers(dest="rates_command", required=True)
    rates_set = rates.add_parser("set")
    rates_set.add_argument("code", type=code)
    rates_set.add_argument("rate", type=positive)
    rates_set.set_defaults(run=cmd_rates_set)
    rates.add_parser("list").set_defaults(run=cmd_rates_list)

    return parser


def main(argv=None):
    args = build_parser().parse_args(argv)
    return args.run(args)
