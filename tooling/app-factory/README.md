# App Factory

App Factory is the plan and product model for building apps that any AI agent can safely operate through open standards, and that can take part in agent-to-agent coordination. Nothing is built yet. Every design decision in the model is proposed.

Start with [`OVERVIEW.md`](OVERVIEW.md), then the execution plan, then [`product/decisions.md`](product/decisions.md). Agent rules for working on the model are in [`AGENTS.md`](AGENTS.md).

## Execution plan

[`docs/EXECUTION-PLAN.md`](docs/EXECUTION-PLAN.md) is the Dec 24, 2026 plan for making App Factory real. It recommends building the chore chart by hand first, extracting a small agent-ready kit from it, proving that kit on listkit as app #2, and deferring the no-code runtime until three real apps show what is shared. It proposes superseding the model's earlier sequence (D8 and D11). Stephen has not confirmed that change yet.

## Contents

- `OVERVIEW.md`: what it is, positioning, users, pricing hypotheses, risks, open questions.
- `docs/EXECUTION-PLAN.md`: phased build plan with go/no-go checkpoints, approval tiers, and open decisions.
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
