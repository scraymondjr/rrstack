---
name: artifact-source-map
description: >-
  Use when showing what was extracted or claimed from any artifact (a document,
  codebase, API, dataset, workflow, design file, or product) and where each
  field came from, with missing evidence marked instead of guessed.
---
# Artifact source map

Build a two-pane provenance view: the artifact on the left, a typed extraction on the right, and a line from every field to the exact span it came from. If the artifact does not support a field, show **Not in input** — never a guessed value.

Inspired by [affectUI Source Map](https://www.affectui.com/components/source-map) ([demo](https://x.com/flohoeller/status/2128439382818345045)). Recreate the pattern; do not copy Pro source. Use the official component only if the user has a Pro license and asks for it.

## When to use

- Extraction people have to trust (invoices, contracts, orders, policies)
- Reviewing what a model or agent pulled from a doc, email, chat, PDF, API, codebase, dataset, workflow, or design
- Making "no guessing" visible: grounded fields vs fields the source does not contain

## When not to use

- A footnote-style source list under a chat answer (use citations)
- A decision with rules between input and action (use a decision/loop view)
- Routing work to agents (use a router view)
- A JavaScript/bundler source map (different concept)

## Inputs to ask for or infer

- **Artifact(s):** path, URL, pasted text, or screenshot-plus-transcript. Multiple artifacts are a sequence, not a mash-up.
- **Schema:** the fields to extract (name, type, meaning). If none is given, infer a short schema from the artifact and state it.
- **Extractor label:** who or what produced the fields (model, agent, script). Default: `Field extractor`.
- **Output:** self-contained HTML (default), JSON only, or affectUI `<SourceMap>` if licensed and requested.

## Process

1. **Analyze the artifact.** Identify kind, title, source system (Gmail, repo, OpenAPI, Figma, …), and a locator (filename, page, path, commit). Copy the exact source text (or a faithful excerpt) that the map will display. Do not paraphrase the left pane.
2. **Fix the schema.** 4–8 fields is the sweet spot; over ~12, split into another map. Types: `string`, `number`, `date`, `boolean`, `enum`. Keep field keys stable (`snake_case`).
3. **Extract and bind evidence.** For each field:
   - If the source supports it, set `value` (normalized) and `quote` (verbatim substring of the displayed text).
   - Optional `locator` for non-prose artifacts: `file`, `lines`, `pointer`, `page`, `sheet`, `layer`.
   - If it does not, omit `value` and `quote`. Do not infer.
   - One primary span per field. If two spans are required, split into two fields or pick the span that justifies the value.
   - Order fields in reading / source order so connectors cross less.
4. **Generate the output** (JSON always; HTML unless JSON-only was requested).
5. **Verify** with the checks below. Fix failures before delivering.

## Output

Always write a provenance JSON file. Unless the user asked for JSON only, also write a self-contained HTML file that renders the map.

### JSON

```json
{
  "model": { "id": "field-extractor", "name": "Field extractor", "subtitle": "Typed output" },
  "docs": [
    {
      "id": "unique-id",
      "source": { "name": "Gmail" },
      "title": "Visible title",
      "meta": "Optional locator or timestamp",
      "text": "Exact text shown on the left.",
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

`quote` must appear as a contiguous substring of `text`. A missing or unfound `quote` means **Not in input**, even if `value` was set — drop the value.

### HTML visual contract

Two cards on a light (and, if straightforward, dark) background:

- **Left — Input.** Source name, title, meta, and the artifact text. Wrap each grounded `quote` in a mark with a shared color and `data-field` id. Long text scrolls inside the card.
- **Right — Typed output.** Extractor name, a count pill `N/M from input`, then one row per field: color key, label, type, value. Missing fields are muted and read **Not in input**.
- **Connectors.** A soft curve (cubic bezier is fine) from the quote’s box to the field row, with a small endpoint dot on each side. Same color as the mark.
- **Interaction.** Hover or focus on a field *or* its quote: emphasize that pair, fade the others, scroll the quote into view. Each field is a button named `{label}: {value}` or `{label}: not in input`.
- **Motion.** Fields may fill one by one; honor `prefers-reduced-motion` by showing every field at once with no animation. If there are several docs, support previous/next and a pause control.
- **Narrow layout.** Below ~640px, stack the cards and drop the curves; color pairing still carries the link.
- No external services or build step. Inline CSS/JS is fine. Do not depend on affectUI unless licensed and requested.

## Quality bar

- Every `quote` is a verbatim, contiguous substring of that doc’s `text` (same spelling, punctuation, and spacing).
- Values may be normalized (`$4,280.00` → `4280`, `December 15, 2026` → `2026-12-15`, `I'd like my money back` → `wants_refund: true`); the quote stays raw.
- No field shows a value without a found quote.
- The count `N/M from input` matches the data.
- Colors are unique per field in a doc and identical on mark, line, and key.
- Keyboard focus works; a screen reader can learn which fields were found.
- The left pane is the real artifact (or a labeled excerpt), not a summary.

## Worked example

Artifact: `.github/workflows/test.yml`

```yaml
name: test
on:
  pull_request:
    branches: [main]
jobs:
  unit:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
      - run: npm test
```

Schema and bindings:

| Field | Type | Value | Quote | Notes |
| --- | --- | --- | --- | --- |
| `workflow_name` | string | `test` | `name: test` | |
| `trigger` | enum | `pull_request` | `pull_request:` | |
| `target_branch` | string | `main` | `branches: [main]` | |
| `runner` | string | `ubuntu-latest` | `runs-on: ubuntu-latest` | |
| `timeout_minutes` | number | `15` | `timeout-minutes: 15` | normalized number |
| `test_command` | string | `npm test` | `run: npm test` | |
| `deploy_job` | string | — | — | **Not in input** |

Deliver `test-workflow.source-map.json` (7 fields, `6/7 from input`) and the HTML map. Do not invent a deploy job because "CI workflows often deploy."

## Pitfalls

- **Paraphrased quotes.** If `quote` is not an exact substring, the line cannot be drawn — treat it as missing and fix the quote.
- **Helpful guessing.** Filling `po_number`, `order_total`, or `auto_renews` from world knowledge destroys trust. Leave them empty.
- **Combined spans.** Don't concatenate two distant phrases into one fake quote. Split fields or choose one span.
- **Hairball of lines.** Too many fields, or fields out of source order, make the map unreadable.
- **Excerpt drift.** Mapping to text that is not what's on the left pane. The displayed `text` is the search corpus.
- **Ambiguous repeats.** If the quote appears twice, bind the occurrence that supports the value (or add an index in `locator`) and highlight only that mark.
- **Wrong metaphor.** This is field-to-span provenance, not a citation list, architecture diagram, or JS source map.
- **Licensing.** affectUI Source Map is a Pro component. Rebuild the pattern or use it with a license; don't paste or reconstruct its source.

## Credit

Pattern from Flo (@flohoeller), [affectUI Source Map](https://www.affectui.com/components/source-map), announced in [this post](https://x.com/flohoeller/status/2128439382818345045). Official guidance worth keeping: give every field the exact words it came from as `quote`; leave `quote` out when the value isn't in the text; don't fill `value` with a guess; keep fields in reading order so the lines cross less.
