# Agent rules for the product model

This file may be named `AGENTS.md` or copied as `CLAUDE.md`. It is the source of rules for Claude Code, Codex, and any other coding agent working in this repo.

## Before you write code

1. Read `product/` first: `product.yaml` and the direction it names, `milestones.md`, the current milestone's use cases, their specs, and the technical files those use cases point at (`data.md`, `interface.md`, `workflow.md`, and `policy.md` if it exists).
2. Run `python scripts/status.py` (or `python scripts/status.py --next`) and start from the **next unverified use case in the current milestone**. Do not start a planned use case in a later milestone while the current one is still open, unless the human explicitly redirects you.
3. Stay at the "what exists" level in every `product/` file. Describe entities, screens or tools, workflows, and outcomes. Do not put frameworks, table names, component names, queue libraries, prompt text, or folder paths into the model.

## While you work

- Implement only what the use case and its spec (or evals) require. If you need a new entity, screen, tool, workflow, or policy, add it to the technical files first, then reference it from the use case traceability block.
- Do not invent product behavior that is not in a use case or spec. If you notice a gap, add an idea or a new use case to the **backlog** in `milestones.md`. Do not slip it into the current milestone.
- Keep use case status current: `planned` → `building` when you start; `done` when the implementation is in place; `verified` only when the definition below is met.
- When a use case statement or traceability block changes, update its spec (or evals) in the same change. IDs stay stable (`UC-12` remains `UC-12`).
- For agentic products, treat `product/technical/policy.md` as binding: never implement an autonomous action that policy marks as approval-required, and never weaken a guardrail in code without a matching policy change the human has accepted.

## What "verified" means

Default: a use case is `verified` only when its spec criteria are mapped to passing tests or evals, **or** a human has explicitly signed off in the use case file (a `verified_by` field, or a short note with a name and date). Compiling, a demo that was not checked against the spec, or "the code looks right" is not enough. A project may tighten or loosen this rule; if it does, write the rule here.

## Before you consider the work done

A change is not done, and a PR must not be treated as ready to merge, until all of the following are true:

- Every use case you touched has an updated `status` and an accurate traceability block (screens or tools/channels, entities, workflows, and policies when relevant).
- The technical files reflect what now exists. If you added or removed a screen, tool, entity, workflow, or policy, you updated the matching Markdown file.
- The matching spec or eval file still describes how to verify the use case.
- When `product/diagrams/` exists, you updated any diagram whose trigger in `product/diagrams/README.md` fired.
- `python scripts/status.py --check` exits 0. Fix any warnings you introduced.

## What not to do

- Do not rewrite the whole of `product/` because you touched one use case.
- Every milestone has a demo flow in `flows.md`, marked `Demo: yes`. Walk it before you call the milestone complete.
- Every use case says which problem it `solves` or what `delights`, for its person, agent, or program.
- Do not move backlog items into the current milestone on your own.
- Do not mark a use case `verified` because the code compiles or looks right.
- Do not use the product model as a place to debate implementation. If two designs satisfy the same use case and spec, pick one and keep the model unchanged.
