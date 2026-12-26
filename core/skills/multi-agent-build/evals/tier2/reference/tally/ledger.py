"""Expense storage: one JSON file, path from TALLY_FILE."""
import json
import os


def path():
    return os.environ.get("TALLY_FILE", "tally.json")


def load():
    try:
        with open(path()) as f:
            return json.load(f)
    except FileNotFoundError:
        return {"expenses": []}


def save(data):
    with open(path(), "w") as f:
        json.dump(data, f, indent=2)


def add(amount, category, date, note=""):
    data = load()
    expense = {
        "id": len(data["expenses"]) + 1,
        "date": date,
        "amount": amount,
        "category": category,
        "note": note,
    }
    data["expenses"].append(expense)
    save(data)
    return expense


def expenses():
    return load()["expenses"]
