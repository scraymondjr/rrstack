"""Command line for tally. Usage errors exit 2 with a message on stderr."""
import argparse
import datetime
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
    if value <= 0:
        raise argparse.ArgumentTypeError(f"amount must be a positive number: {text}")
    return value


def iso_date(text):
    try:
        return datetime.date.fromisoformat(text).isoformat()
    except ValueError:
        raise argparse.ArgumentTypeError(f"date must be YYYY-MM-DD: {text}")


def line(expense):
    return "\t".join(
        [str(expense["id"]), expense["date"], f"{expense['amount']:.2f}", expense["category"], expense["note"]]
    )


def cmd_add(args):
    expense = ledger.add(args.amount, args.category, args.date or datetime.date.today().isoformat(), args.note)
    print(f"added {expense['id']}")
    return 0


def cmd_list(args):
    for expense in ledger.expenses():
        print(line(expense))
    return 0


def cmd_totals(args):
    sums = {}
    for expense in ledger.expenses():
        sums[expense["category"]] = sums.get(expense["category"], 0) + expense["amount"]
    for category in sorted(sums):
        print(f"{category}\t{sums[category]:.2f}")
    return 0


def build_parser():
    parser = argparse.ArgumentParser(prog="tally")
    sub = parser.add_subparsers(dest="command", required=True)

    add = sub.add_parser("add")
    add.add_argument("amount", type=positive)
    add.add_argument("category")
    add.add_argument("--date", type=iso_date)
    add.add_argument("--note", default="")
    add.set_defaults(run=cmd_add)

    listing = sub.add_parser("list")
    listing.set_defaults(run=cmd_list)

    totals = sub.add_parser("totals")
    totals.set_defaults(run=cmd_totals)

    return parser


def main(argv=None):
    args = build_parser().parse_args(argv)
    return args.run(args)
