# ADE agent handoff

This folder is the Agent Development Environment workbench. A later agent should be able to run it, test it, and keep building it with no chat history.

## What ADE is

ADE is a local workbench for one person and several coding or product agents. Files stay the source of truth. The person approves irreversible steps. Agents draft, log, and stop at hard gates.

Two layers live here:

1. **Working app (now).** A Node 24 server with no extra packages. It follows one project through a nine-box `checklist.json`, answers questions with read-only Claude tools, can show generative UI blocks, and writes a draft only after Apply.
2. **Direction B v2 (target).** The verified interactive mockup in `design/direction-b-v2.html`. Combined Dashboard + Living Workbench. See `DESIGN.md`.

Do not treat the mockup as the running server. Upgrade the server toward that design.

## Commands

```bash
cd tooling/ade
./start.sh
./stop.sh
npm test
node --test test/*.test.mjs
```

`./start.sh` uses `fixtures/project` when no project root is set. Point `ADE_PROJECT_ROOT` at a real project to follow that project instead.

Repo checks from the rrstack root:

```bash
python bin/validate
python bin/validate --self-test
python bin/check-privacy
python bin/check-privacy --self-test
```

## Current file contract (working app)

The working server reads:

| Path | Role |
|---|---|
| `checklist.json` | Nine boxes, the open ask, and source links |
| `docs/` | Writable markdown, including `docs/CURRENT.md` |
| `notes/` | Writable markdown: brief, decisions, questions, status |
| `plan/` | Read-only plans |
| `product-model/` | Read-only product model (`ADE_MODEL_DIR`) |
| `data/` | Runtime log, threads, drafts. Gitignored |

A box passes only when the person clicks Approve. Writing `passed` in the checklist does nothing.

Claude may read those folders with Read, Grep, and Glob. Apply may write `checklist.json` and existing `.md` files in `docs/` and `notes/`.

## Target file contract (Direction B v2)

Each project should keep:

**`CHARTER.md`** with five guardrail fields:

1. Problem & Customer
2. Target Outcomes
3. Non-Goals (Anti-Scope)
4. Tradeoff Rules
5. Hard Gates

**`STATUS.md`**: where the project stands, last run, next step.

**`BUILD-LOG.md`**: activity with role badges (`Rule`, `Orchestrator`, `Coding agent`, `Reviewer`), not model names.

Hard Gates stay **inline** on the project. There is no Map tab and no Decision Inbox. Working Assumptions plus inline Hard Gates are the decision surface.

Default Hard Gates: spending money, emailing or texting real people, using live credentials, going public or deploying for real users, deleting data.

## Provider-agnostic rule

Hosting and infrastructure docs stay provider-agnostic. Do not lock the workbench to a cloud, database, or DNS vendor. The app binds to `127.0.0.1`. A private HTTPS reverse proxy is optional and unnamed.

This repository is public. Do not commit secrets, `.env` files, logs, runtime `data/`, personal names, machine paths, or private project content.

## Next milestones

Read [`CHARTER.md`](CHARTER.md) and [`ONTOLOGY.md`](ONTOLOGY.md) first. They are proposed, and they differ from this page in two places: [`DISCOVERY.md`](DISCOVERY.md) builds the activity log and file contract before the layout, and the charter puts hard gates in each project's charter instead of an ADE default. Ask the owner before starting work that depends on either.

Upgrade the single-project server to Direction B v2 without losing the safety tests:

1. Multi-project Focus Rail, with a WIP cap and Park inside the `⋯` header menu.
2. Full-width Living Workbench as the center stage.
3. Three project tabs: Overview, Artifacts, Activity.
4. Pin and collapse the Project Charter on Artifacts, with live search.
5. Working Assumptions and inline Hard Gates in place of a Map tab or Decision Inbox.
6. Activity entries that open full details and attach an `Ask about this` chip to the AI bar.
7. Settle where Generative UI lives. Current proposal: deterministic shell, Generative UI in AI-bar visual responses with `Save to Artifacts`, per-project Overview lenses, and interactive Gate/Activity evidence. See `DESIGN.md`.
8. Move the file contract from the nine-box checklist to `CHARTER.md`, `STATUS.md`, and `BUILD-LOG.md`.

Keep `npm test` green while doing this. Keep the public-repo scrub: generic demo data only.
