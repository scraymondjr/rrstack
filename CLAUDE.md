# rrstack

Follow `AGENTS.md`. The rules below are the ones that matter if you read nothing else.

This repository is public. Never add secrets, tokens, private notes, or employer content. MCP examples use `${ENV_VAR}` or `op://` references only.

- Generic material goes in `core/`. Publishable personal preferences go in `personal/`.
- `work/` is a placeholder. Employer skills belong in a private repo under the employer's org, layered in with `bin/sync --from`.
- Scaffold a skill with `bin/new-skill <layer> <name>`. Do not scaffold into `work`.
- Leave `core/skills/product-model/` intact unless you are updating that skill on purpose.
- Before you finish, run `python bin/validate` and `python bin/check-privacy`. If a product-model example changes, run `scripts/status.py --check` on it.
