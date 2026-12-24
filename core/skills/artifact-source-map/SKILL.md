---
name: artifact-source-map
description: >-
  Use when showing what was extracted or claimed from any artifact (a document,
  codebase, API, dataset, workflow, design file, or product) and where each
  field came from, with missing evidence marked instead of guessed.
---
# Artifact source map

Build a two-pane provenance view: the artifact on the left, typed fields on the right, and a line from each field to the exact words it came from. A field the artifact does not support shows **Not in input**.

You choose the fields and quotes. `scripts/build.py` checks them and renders the page, so do not write the HTML yourself.

Not for a source list under a chat answer (use citations), an architecture diagram, or a JavaScript source map.

## Inputs to ask for or infer

- **Artifact(s):** path, URL, pasted text, or screenshot plus transcript. Give each artifact its own entry in `docs`.
- **Schema:** the fields to extract. If none is given, infer a short one and state it.
- **Extractor label:** the model, agent, or script that produced the fields. Default: `Field extractor`.

## Process

1. **Copy the source text exactly** into `text`, or a faithful excerpt labeled as one in `meta`. Never a summary.
2. **Fix the schema.** 4 to 8 fields work best. Over 12, split into another map. Use `snake_case` labels, in the order they appear in the source.
3. **Bind evidence.** For each field the source supports, set `value` and `quote`. Otherwise leave both out, even when the answer seems obvious from general knowledge.
4. **Build:** `python <skill-dir>/scripts/build.py <name>.source-map.json`. It writes `<name>.source-map.html` next to the JSON. Use `--check` when the user wants JSON only.
5. **Fix every error and rerun.** If a quote is not found, correct it from the source. If the source does not say it, drop the value. Never edit `text` to make a quote match.
6. **Check what the script cannot:** each quote really supports its value. Open the page and look at it.

## JSON

```json
{
  "model": { "name": "Field extractor", "subtitle": "Typed output" },
  "docs": [
    {
      "source": { "name": "Gmail" },
      "title": "Invoice 1042",
      "meta": "Optional locator or timestamp",
      "text": "Exact text shown on the left. Payment is due December 15, 2026.",
      "fields": [
        {
          "id": "due",
          "label": "due_date",
          "type": "date",
          "value": "2026-12-15",
          "quote": "December 15, 2026",
          "locator": { "page": 1 }
        },
        { "id": "po", "label": "po_number", "type": "string" }
      ]
    }
  ]
}
```

- **`type`:** `string`, `number`, `date` (ISO), `boolean`, or `enum`.
- **`value`** may be normalized: `$4,280.00` becomes `4280`, and `I'd like my money back` becomes `true` for `wants_refund`.
- **`quote`** is one unbroken run of characters from `text`. If a value needs two separate phrases, split the field or pick the phrase that justifies it.
- **`occurrence`** (1, 2, …) picks which match to use when the quote appears more than once.
- **`locator`** is optional: `page`, `file`, `line`, `sheet`, `layer`, or similar.

[assets/example.source-map.json](assets/example.source-map.json) maps a CI workflow with 6 of 7 fields found. `deploy_job` stays empty because the file has no deploy job.

## Credit

Pattern from Flo (@flohoeller), [affectUI Source Map](https://www.affectui.com/components/source-map), announced in [this post](https://x.com/flohoeller/status/2128439382818345045). That is a Pro component. This is a separate implementation: do not copy its source, and use the official one only if the user has a license and asks for it.
