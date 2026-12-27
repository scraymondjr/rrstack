---
description: Update the product model after finishing work, then run status.py --check.
---

Run the product-model finish-work procedure before claiming the work is done.

1. For every use case you touched, update `status` and the traceability block (screens or tools/channels, entities, workflows, and policies when relevant). Use `building` while work continues, `done` when the implementation is in place, and `verified` only when the spec's tests or evals passed, or a human signed off in the use case file.
2. Update `product/technical/` so it reflects what now exists. If you added or removed a screen, tool, entity, workflow, or policy, edit the matching Markdown file. Stay at the "what exists" level; do not add implementation detail.
3. Keep the matching spec or eval file in `product/functional/specs/` in sync with the use case. Do not change a stable use case ID.
4. If you discovered a new idea that is out of scope, add it to the **backlog** in `product/milestones.md`. Do not slip it into the current milestone.
5. From the repo root, run `python scripts/status.py --check` and fix every warning you introduced. When `product/diagrams/` exists, also update any diagram whose trigger in `product/diagrams/README.md` fired. Then run `python scripts/status.py` and report the next unverified use case and whether the current milestone's exit test is ready.

A PR is not ready to merge until `--check` exits 0 and the statuses above are honest.
