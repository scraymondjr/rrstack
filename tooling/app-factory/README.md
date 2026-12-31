# App Factory

App Factory is the plan and product model for building apps that any AI agent can safely operate through open standards, and that can take part in agent-to-agent coordination. Nothing in the Factory itself is built yet. The first app, the chore chart, is started in its own repo. Most design decisions are still proposed; `product/decisions.md` marks the ones Stephen stated or confirmed.

Start with [`OVERVIEW.md`](OVERVIEW.md), then the execution plan, then [`product/decisions.md`](product/decisions.md). Agent rules for working on the model are in [`AGENTS.md`](AGENTS.md).

## Execution plan

[`docs/EXECUTION-PLAN.md`](docs/EXECUTION-PLAN.md) is the Dec 24, 2026 plan for making App Factory real. It builds the chore chart by hand first, then extracts a small agent-ready kit from it, proves that kit on listkit as app #2, and defers the no-code runtime until three real apps show what is shared. Stephen confirmed that order on 2026-12-26 (D26). The rest of the plan is still proposed, and building has not started here.

## Contents

- `OVERVIEW.md`: what it is, positioning, users, pricing hypotheses, risks, open questions.
- `docs/EXECUTION-PLAN.md`: phased build plan with go/no-go checkpoints, approval tiers, and open decisions.
- `docs/DEPLOYMENT-PATHS.md`: four ways to put an app live (Cloudflare, Vercel + Supabase, your own server, AWS), and how to mix them.
- `docs/CLOUDFLARE-STARTER.md`: a starter guide to Cloudflare accounts, multiple products, key services and deploying.
- `product/`: the model (technical, functional, milestones, decisions, research). `product/technical/agent-ready.md` is the agent-ready conformance checklist.
- `schema/`: draft App Model JSON schema v0 and two examples (gift list, my accounts).
- `scripts/status.py`: product model status. Run it from this folder.
- `.claude/commands/`: `next-uc` and `update-model` commands from the product-model skill.

```bash
cd tooling/app-factory
python3 scripts/status.py --check
python3 scripts/status.py --next
```

This folder is documentation and a draft schema. It is not installed by `bin/sync` or the Claude Code plugin.
