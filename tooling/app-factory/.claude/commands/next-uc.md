---
description: Start work from the next unverified use case in the current milestone.
---

Run the product-model session-start procedure.

1. From the repo root, run `python scripts/status.py --next` (and `python scripts/status.py` if you need the full board). If `scripts/status.py` is not in the repo yet, follow the product-model skill and bootstrap first.
2. Read that use case file under `product/functional/use-cases/`, its matching spec under `product/functional/specs/`, and every technical file its traceability block names (`product/technical/data.md`, `interface.md`, `workflow.md`, and `policy.md` when listed).
3. Work **only** on that use case, or on the remaining acceptance criteria / evals for it. Do not start a planned use case in a later milestone while the current one is still open, unless the human explicitly redirects you.
4. If you need a new entity, screen, tool, workflow, or policy, add it to the technical files first, then reference it from the use case traceability block.
5. When you start, set the use case status to `building` if it was `planned`.

If `--next` says there are no use cases yet, or that all use cases in the current milestone are verified, tell the human and stop. Do not invent a new use case just to have work.
