---
name: product-model
description: >
  Use when starting or continuing work on an app or agent repo, planning
  features, deciding what to build next, after finishing work to update
  status, or defining milestones and releases. Maintains a lightweight
  product model (data, interface, workflow, use cases, specs, flows,
  milestones) above the code so humans and coding agents share one view
  of what exists and what is left.
---

# Product model

A small set of Markdown and YAML files in the repo describes what the product is, what a user or agent can accomplish, and whether that is actually built. The code can be regenerated. This model is the durable asset. Keep it at the "what exists" level — not frameworks, table names, component names, or prompt text.

If the repo has no `product/` directory yet, bootstrap first (procedure A). Otherwise start with the procedure that matches the request.

Read `reference/breakdown.md` when deciding what is a use case, a requirement, a milestone, or a project, `reference/format.md` when writing or editing files, `reference/agentic.md` when the product is an agent or a mixed app (screens plus tools), and `reference/tuning.md` when the model is going stale or use cases feel the wrong size. Templates live in `templates/`. Worked examples live in `examples/`.

The companion skill is [product-discovery](../product-discovery/SKILL.md). It checks whether this is the right thing to build, and whether what is being built still matches, before the first spec, during the build, and after launch. Its notes live in `product/discovery/`.

## The model

**What it is** (`product/product.yaml` and `product/direction.md`): the name, one sentence, and where the product is going. `product.yaml` can point at a vision or decision documents the repo already has, so nothing has to move. See `reference/format.md`.

**Technical** (Markdown in `product/technical/`):

- **Data** — entities, fields, relationships, ownership and visibility. For an agent: memory and state it may read or write.
- **Interface** — screens, endpoints, and integrations; each lists what it shows, actions, and entities read or written. For an agent: tools and channels (chat, email, API, other agents).
- **Workflow** — triggers, steps, and side effects, including jobs and agent actions. For an agent: triggers, routines, and allowed steps — not a script of the model's thoughts. Start steps on an LLM and move each toward a classifier, then code, as its behavior becomes clear (see `reference/agentic.md`).
- **Policy** — required for agentic or mixed apps, optional for a classic click-path app. What may run autonomously, what needs approval, hard guardrails, and success metrics.

**Functional** (in `product/functional/`):

- **Use cases** — one YAML file per use case, stable ID `UC-n`. Classic: "As a [role], I can [X] so that [Y]." Agentic: "As a [role], I get [outcome X] so that [Y]." Each one also says which problem it `solves` or what `delights`, and the role can be a person, an agent, or a program.
- **Specs** — one Markdown file per use case, same ID. Given / When / Then acceptance criteria, which double as test definitions. For agents: evals, including at least one "never do Z" case when there are side effects.
- **Flows** — end-to-end journeys that cite use case IDs and screens, or human/agent handoffs.

**The connection:** every use case has a **traceability** block naming the screens or tools, channels, entities, workflows, and policies it touches, plus a **status**: `planned` (agreed, not started), `building` (in progress), `done` (implemented, not yet verified), `verified` (see definition below).

**Milestones** (`product/milestones.md`): one or more use case IDs, at least one **demo flow**, and an **exit test**. The demo flow is the happy path through what is new, and someone can walk it when the milestone is complete. When defining or re-planning milestones, put first those that retire the biggest unknowns (impact × uncertainty; see [decision-tree](../decision-tree/SKILL.md)), each still the smallest slice that delivers a real outcome. For an agentic product, order this way only among outcomes the agent can perform safely; approval-gated outcomes still wait until the safe loop is verified. Reordering after work starts is a human decision. The current milestone is the first one whose exit test is not ready (not every listed use case is `verified`). When `product/discovery/` exists, the exit test also requires that the latest flow-walk audit has no open drift. New ideas go on the **backlog**, not into the current milestone.

**Projects** (optional, also in `milestones.md`): a larger effort that tracks several milestones together, usually at least two. Most milestones need none.

## What "verified" means

Default: mark a use case `verified` only when its spec criteria are mapped to passing tests or evals, **or** a human has explicitly signed off in the use case file (a `verified_by` field, or a short note with a name and date). Compiling or "the code looks right" is not enough. This definition is tunable; if the project uses a different rule, record it in `AGENTS.md`.

## Status script

From the repo root, after bootstrap:

```bash
python scripts/status.py
python scripts/status.py --next
python scripts/status.py --check
```

`--next` prints the next unverified use case in the current milestone, preferring `done` (needs verification), then `building`, then `planned`. `--check` exits non-zero on warnings (missing specs or traceability, broken technical references, a milestone naming an unknown use case, or, when `product/diagrams/` exists, a milestone whose `diagram_updates` is incomplete). Use `--check` before you call the work done, and in CI when you can.

The script is in this skill at `scripts/status.py` (Python 3.10+, stdlib only). Copy it into the repo as `scripts/status.py`.

## Procedures

### A. Bootstrap a repo

1. Copy `templates/product/` to the repo's `product/` for a classic app. For an agentic product, copy `templates/agentic/` to `product/` instead (policy included). For a mixed app (screens plus an operator agent), start from `templates/product/`, keep `policy.md`, and add tools and channels to `interface.md` — one `product/` tree, not two models.
2. Copy `templates/AGENTS.md` and `templates/CLAUDE.md` to the repo root. Copy `scripts/status.py` to the repo's `scripts/status.py`.
3. Optionally copy `templates/claude-commands/` into `.claude/commands/` so `/next-uc` and `/update-model` are available in Claude Code.
4. Fill `product.yaml` and `direction.md` from what the human told you. Fill data, interface, and workflow (and policy if an agent can act). Write use cases and specs, assign a first milestone with a demo flow, leave the rest on the backlog.
5. Run `python scripts/status.py --check`. A brand-new scaffold with no use cases yet should pass and tell you to add one.

### B. Model an existing idea or codebase

1. Read the existing docs and code. Do not invent product decisions. If something is unspecified or sources disagree, record it as an **open question** in the relevant technical or milestone file (and in the use case `notes` if it blocks that UC).
2. Write `product.yaml`. If the repo already has a vision, roadmap or decision documents, point at them. Write `direction.md` only when there is none, and only from what the sources say.
3. Draft the technical files from what actually exists or is explicitly specified. Stay at "what exists."
4. Write use cases, specs, and flows that cover the stated jobs. Give each use case a `solves` or `delights` line and a traceability block.
5. Set statuses **honestly**. A mock, a canvas, a marketing page, or an illustrative screenshot is not `verified`, and is not `done` for the real product. If only a prototype of a slice exists, `building` or a noted prototype-level `done` may be fair; say so in `notes`. Prefer `planned` when nothing runnable exists.
6. Group use cases into milestones, each with a demo flow, and with exit tests taken from the sources, or drafted as open questions if no exit test was written.
7. Run `python scripts/status.py --check` and fix warnings. Report the next unverified use case, the open questions, and any contradictions you found.

### C. Session start

1. Run `python scripts/status.py --next` (and the full status view if you need context).
2. Read that use case, its spec, and the technical files it points at.
3. Work only on that use case, or on its remaining acceptance criteria or evals. Do not start a later-milestone UC while the current milestone is open, unless the human redirects you.
4. If the use case was `planned`, set it to `building` when you begin.
5. If `--next` says there are no use cases, or that the current milestone is fully verified, tell the human and stop.

### D. Finish work

1. Update every touched use case: status and traceability. Use `done` when the implementation is in place; `verified` only under the definition above.
2. Update technical files to match what now exists. If you needed a new entity, screen, tool, workflow, or policy, it must already be in the technical files and in the traceability block.
3. Keep the matching spec or evals in sync. Do not change a stable use case ID.
4. Run `python scripts/status.py --check` and fix every warning you introduced. When `product/diagrams/` exists, also update any diagram whose trigger in `product/diagrams/README.md` fired. Then show the status view. A change is not done, and a PR is not ready to merge, until `--check` exits 0.

### E. Add an idea

1. Capture the idea as a backlog stub in `product/milestones.md`, or as a new use case file with `milestone` unset (or `backlog`) and an entry under `backlog.use_cases`.
2. Do not add it to the current milestone on your own. Promoting it into a milestone is a human decision (or an explicit request).
3. If the idea implies a new entity, screen, or tool, you may draft it in the technical files as planned, but do not treat it as built.

### F. Milestone or release check

1. Run `python scripts/status.py`. The current milestone's exit test is ready only when every listed use case is `verified` and `--check` is clean.
2. Walk the milestone's demo flow and the flows named in the exit test. If a flow fails, the milestone is not ready even if statuses say `verified` — fix the gap or revert the status.
3. When `product/discovery/` exists, read the latest flow-walk audit in `product/discovery/audits/`. Open drift means the milestone is not ready.
4. When `product/diagrams/` exists, make the milestone's `diagram_updates` and check them against what was built, using [project-diagrams](../project-diagrams/SKILL.md). Until then the milestone is not ready.
5. If it is ready, stop and release, or ask the human whether to open the next milestone. When `product/discovery/` exists, record their go / reshape / stop call in `product/discovery/decisions.md`. Do not pull backlog items in to "use the time."

## Rules that always apply

- Never invent behavior that is not in a use case or spec. Gaps go to the backlog or to an open question.
- Never weaken a policy guardrail in code without a matching, accepted change in `policy.md`.
- Never mark `verified` because the code compiles.
- Do not rewrite all of `product/` because you touched one use case.
- IDs stay stable. Filenames start with the ID (`UC-01-add-a-client.yaml`). Files starting with `_` are templates and are ignored by the status script.
