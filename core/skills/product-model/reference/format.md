# File format reference

Keep every `product/` file at the "what exists" level. Table names, frameworks, component names, queue libraries, and prompt text do not belong here.

## What the product is — `product/product.yaml` and `product/direction.md`

These two files are the first thing a person, an agent or a tool reads about the product.

```yaml
# product/product.yaml
name: Short name
about: One sentence that says what it is and who it is for.
direction: docs/VISION.md      # optional; default product/direction.md
decisions: docs/decisions/     # optional; default product/decisions/ or product/discovery/decisions.md
live: https://app.example.com/api/health   # optional; addresses that should answer
stays_off: https://old.example.com         # optional; addresses that should not
builds: "Workers Builds: app"              # optional; the build check's name on GitHub
launch: npm ci && npm run deploy            # optional; the command that puts it online, or: on merge
launch_in: apps/web                         # optional; the folder to run it in
online: https://app.example.com/version.json # optional; an address that says which commit is online
```

`live`, `stays_off` and `builds` let a tool show what is really running next to what the documents say. List several addresses with commas. Use public `https` addresses only, and never put a key or a private address here.

`launch`, `launch_in` and `online` let a tool put the product online when the owner says so.

- `launch` is one command. A tool reads it from the main branch only, and runs it in a clean copy of the commit that goes online. So nothing is installed yet, and files that are not committed are not there, such as a saved link to a hosting project. Put `npm ci` and the project and service flags in the command. Never put a key in it. A variable such as `$DEPLOY_TOKEN` is fine.
- Write `launch: on merge` when a merge already puts the product online by itself.
- `launch_in` starts at the folder that holds `product/`, and must stay inside it. Leave it out to run there.
- `online` returns JSON with the full commit as `commit`, `sha` or `version`, such as `{"commit": "4f2a..."}`. Without it, nothing can confirm which version is online.

Keep each value on one line. `direction` is one Markdown file. `decisions` is a folder with one Markdown file per decision, or one file with a `##` heading per decision. Paths start at the folder that holds `product/`, and must stay inside it. If the repo already has these documents, point at them. Do not move or copy them.

A decision can say what it is about, in optional lines inside its entry. Keep each on one line:

```markdown
## D-39: Ratings use half stars

People rated almost everything four, because whole stars could not show a small difference.

- **Use cases:** UC-42 AC-08, UC-43
- **Replaces:** D-7
- **Changes:** D-29
```

- `Use cases` names use cases, each with the requirements (criteria in its spec) it settles.
- `Replaces` names decisions that no longer hold. Leave the old entry where it is.
- `Changes` names decisions that still hold, except for a part.

Start each heading with an ID that is used once, such as `D-39`. Use these exact lines where you can. Without them, a tool reads the text by this rule:

- A decision is replaced only by a statement with nothing left over, such as "Supersedes D-7." or "Status: Superseded by D-39".
- Anything that limits it ("for phones", "in part") means the old decision still holds and is partly changed. Doubt, plans and denials change nothing.
- An entry that is proposed, a draft, rejected or withdrawn replaces nothing. When unsure, the old decision still holds.

"UC-40 to UC-42" means every one between. IDs in inline code, file paths or quoted text are not read. "Replaced by" on one bullet means only that part was replaced.

`product/direction.md` says where the product is going, under these headings: The problem, Who it is for, What it becomes, Principles, What it is not. Rename a heading if the product needs it. Keep it to what has been decided. Untested beliefs go in `product/discovery/assumptions.md`, and the order of work goes in `milestones.md`.

## Use cases — `product/functional/use-cases/UC-n-slug.yaml`

One file per use case. The filename must start with the stable ID. Files starting with `_` are templates and are ignored by `scripts/status.py`.

```yaml
id: UC-01
title: Short name
statement: As a [role], I can [do X] so that [Y].
solves: The problem the role has without this.   # or delights
status: planned          # planned | building | done | verified
milestone: M1            # omit, or use backlog, if unassigned
roles:
  - role
traceability:
  screens:               # classic / mixed
    - screen-id
  tools:                 # agentic / mixed
    - tool_name
  channels:
    - email
  entities:
    - Entity
  workflows:
    - workflow-id
  policies:              # when policy applies
    - policy-name
verified_by:             # optional; used when verifying by human sign-off
notes: Optional. Keep short.
```

For agentic use cases, prefer an outcome statement: "As a [role], I get [outcome X] so that [Y]," and add an `outcome:` line if it helps.

Every use case says why it is worth having, in one line, with at least one of these:

- `solves`: the problem the role has without it.
- `delights`: what is better than the role expects. Name what they notice, not "a nice experience".

The role can be a person, an agent, or a program. Hold all three to the same standard:

| Role | Example |
| --- | --- |
| Person | `solves: Late invoices go unnoticed until money is short.` |
| Agent using a tool | `solves: It cannot tell a bad input from an outage, so it retries calls that can never work.` |
| Agent using a tool | `delights: One call returns everything the next step needs.` |
| Developer using an API | `delights: Every error code says what went wrong and how to fix it, so the first call works without asking anyone.` |

If you cannot fill in either line, the use case is not ready to build. Ask, or leave it on the backlog.

Status values:

| Status     | Meaning                                              |
| ---------- | ---------------------------------------------------- |
| `planned`  | Agreed, not started                                  |
| `building` | Work in progress                                     |
| `done`     | Implemented, not yet verified against the spec/evals |
| `verified` | Spec criteria passed tests/evals, or a human signed off in this file |

Default verification rule (tunable; record changes in `AGENTS.md`): tests or evals mapped to the spec, **or** `verified_by` / a dated sign-off note.

`traceability` must name at least one of: screens, tools, channels, entities, workflows, policies. IDs should match a heading or `**Id:**` slug in `product/technical/`. If `policies` is used, `technical/policy.md` must exist. Individual policy slugs are checked only when `policy.md` declares `**Id:**` values.

## Specs — `product/functional/specs/UC-n.md`

One Markdown file per use case, same ID. Each criterion is one requirement of that use case. Given / When / Then, written so they can be turned into tests. For agentic products, treat scenarios as evals and include at least one **never do Z** case when the use case has side effects.

```markdown
# UC-01: Short name

## AC-01: Happy path

Given a starting situation
When the actor does something
Then an observable result
And any additional result

## AC-02: A failure or edge case

Given ...
When ...
Then ...
And no unwanted side effect happens
```

Name eval-style scenarios `EV-01` if you prefer that prefix. Keep IDs stable when you add cases.

A suggested test mapping: `tests/UC-01-ac-01.test.ts` (or your repo's test layout) corresponding to `AC-01`. `verified` then means those tests or evals passed.

## Flows — `product/functional/flows.md`

Numbered end-to-end journeys. Cite use case IDs and screen, tool, or channel names. For agents, write handoffs: where the agent acts alone, where it must stop, and how a person takes it from there.

```markdown
## F-01: Send the first invoice

Covers: UC-08, UC-01, UC-02, UC-03
Milestone: M1
Demo: yes

1. Sign up and land on the empty dashboard (UC-08, screen: dashboard).
```

`Demo: yes` marks a demo flow: the happy path through what the milestone adds. Every milestone needs at least one. Leave the line out for other flows, such as fixing a mistake.

## Technical files — `product/technical/`

Markdown, with a stable `**Id:**` slug on each screen, tool, channel, and workflow so traceability can point at them. Entities are named by their heading (`### Client`).

- `data.md` — entities, fields, relationships, ownership / visibility (or memory and state).
- `interface.md` — screens, endpoints, integrations; or tools and channels.
- `workflow.md` — triggers, steps, side effects, jobs, allowed routines.
- `policy.md` — optional for classic apps; required for agentic or mixed apps.

If you add something a use case needs, add it here first, then reference it from the use case.

## Milestones — `product/milestones.md`

YAML frontmatter the status script parses, plus short prose notes underneath. Each milestone lists at least one use case and has at least one demo flow in `flows.md`.

```yaml
---
milestones:
  - id: M1
    name: First useful outcome
    use_cases:
      - UC-01
      - UC-02
    exit_test: >
      UC-01 and UC-02 are verified, and flow F-01 passes end to end.
      The latest flow-walk audit has no open drift.
    diagram_updates:     # optional; expected when product/diagrams/ exists
      architecture: no change
      infrastructure: add hosted database, remove local file store
      product_map: UC-01 and UC-02 move to now
projects:                # optional, after milestones; leave out when no larger effort needs tracking
  - id: P1
    name: What the larger effort achieves
    milestones:          # usually at least two
      - M1
      - M2
backlog:
  use_cases: []
  ideas:
    - An idea that is not a use case yet.
---
```

The current milestone is the first whose listed use cases are not all `verified` (empty milestones count as not ready). When `product/discovery/` exists, the exit test also requires that the latest flow-walk audit (`product/discovery/audits/`) has no open drift. The companion skill is [product-discovery](../../product-discovery/SKILL.md). New ideas go under `backlog`, not into the current milestone. Quote backlog idea strings if they contain a colon, so the script parses them as text.

`diagram_updates` says what will be different in each core diagram when the milestone is complete, or `no change`. Fill in all three keys, each on one line or as a `>` block. It is required only when `product/diagrams/` exists; see [project-diagrams](../../project-diagrams/SKILL.md).

## Status script

```bash
python scripts/status.py                  # board: next UC, milestones, warnings
python scripts/status.py --next           # one line: next unverified UC
python scripts/status.py --check          # CI; exit 1 on warnings
python scripts/status.py path/to/product
```

`--check` fails on a `product.yaml` that lacks a name or one-line summary or points at a missing file, missing IDs or specs, invalid statuses, empty traceability, broken technical references, milestone or backlog entries with no use-case file, and milestone-field mismatches. When `product/diagrams/` exists, it also fails on a milestone whose `diagram_updates` does not cover all three core diagrams. It does not yet check `solves`, `delights`, demo flows or projects. No third-party packages. Python 3.10+.
