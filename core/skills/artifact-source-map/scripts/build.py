#!/usr/bin/env python3
"""Check a provenance JSON file and render it as a self-contained HTML map.

    python build.py invoice.source-map.json            # writes invoice.source-map.html
    python build.py invoice.source-map.json --check    # check only

Exits 1 and writes nothing when a quote or value breaks the rules.
"""
import argparse
import json
import sys
from datetime import date
from pathlib import Path

TEMPLATE = Path(__file__).resolve().parent.parent / "assets" / "template.html"
MAX_FIELDS = 12


def find_all(text, quote):
    starts, at = [], text.find(quote)
    while at != -1:
        starts.append(at)
        at = text.find(quote, at + 1)
    return starts


def value_matches(kind, value):
    if kind == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    if kind == "boolean":
        return isinstance(value, bool)
    if kind == "date":
        try:
            date.fromisoformat(value)
            return True
        except (TypeError, ValueError):
            return False
    return isinstance(value, str)


def check_field(field, text):
    """Return a list of problems. Sets field["start"] when the quote is found."""
    kind = field.get("type")
    if kind not in ("string", "number", "date", "boolean", "enum"):
        return [f"unknown type {kind!r}"]
    has_value = field.get("value") is not None
    quote = field.get("quote")
    if not quote:
        return ["has a value but no quote; add the quote or drop the value"] if has_value else []
    problems = []
    if not has_value:
        problems.append("has a quote but no value")
    elif not value_matches(kind, field["value"]):
        problems.append(f"value {field['value']!r} is not a {kind}")
    starts = find_all(text, quote)
    nth = field.get("occurrence")
    if not starts:
        problems.append(f"quote is not in the text: {quote!r}")
    elif nth is None and len(starts) > 1:
        problems.append(f"quote appears {len(starts)} times; set occurrence (1 to {len(starts)}) or use a longer quote")
    elif nth is not None and (type(nth) is not int or not 1 <= nth <= len(starts)):
        problems.append(f"occurrence must be 1 to {len(starts)}")
    else:
        field["start"] = starts[(nth or 1) - 1]
    return problems


def check(data):
    """Return (problems, warnings, summary lines)."""
    problems, warnings, summary = [], [], []
    if not data.get("docs"):
        return ["docs is empty"], warnings, summary
    for number, doc in enumerate(data["docs"], 1):
        name = doc.get("title") or f"doc {number}"
        text, fields = doc.get("text"), doc.get("fields")
        if not text or not fields:
            problems.append(f"{name}: needs text and fields")
            continue
        seen = set()
        for field in fields:
            label = field.get("label")
            if not label or not field.get("id"):
                problems.append(f"{name}: every field needs an id and a label")
                continue
            if field["id"] in seen:
                problems.append(f"{name}: duplicate field id {field['id']!r}")
            seen.add(field["id"])
            problems += [f"{name}: {label}: {p}" for p in check_field(field, text)]
        starts = [f["start"] for f in fields if "start" in f]
        if starts != sorted(starts):
            warnings.append(f"{name}: fields are not in source order, so lines will cross")
        if len(fields) > MAX_FIELDS:
            warnings.append(f"{name}: {len(fields)} fields; split a map over {MAX_FIELDS}")
        summary.append(f"{name}: {len(starts)}/{len(fields)} from input")
    return problems, warnings, summary


def render(data):
    # "<" is escaped so artifact text cannot close the script element.
    payload = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    return TEMPLATE.read_text(encoding="utf-8").replace("__DATA__", payload)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("json_file", type=Path)
    parser.add_argument("-o", "--output", type=Path, help="default: the JSON path with .html")
    parser.add_argument("--check", action="store_true", help="check only, write nothing")
    args = parser.parse_args()

    data = json.loads(args.json_file.read_text(encoding="utf-8"))
    problems, warnings, summary = check(data)
    for line in warnings:
        print(f"warning: {line}", file=sys.stderr)
    if problems:
        for line in problems:
            print(f"error: {line}", file=sys.stderr)
        return 1
    print("\n".join(summary))
    if not args.check:
        output = args.output or args.json_file.with_suffix(".html")
        output.write_text(render(data), encoding="utf-8")
        print(f"wrote {output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
