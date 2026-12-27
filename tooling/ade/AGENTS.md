# ADE agent handoff

**Start here:** read [`CHARTER.md`](CHARTER.md), then [`ONTOLOGY.md`](ONTOLOGY.md) and [`REQUIREMENTS.md`](REQUIREMENTS.md), then work on the first of the [milestones](#milestones) whose test has not passed. The charter is decided. Do not reopen it unless the owner asks.

This folder is the Agent Development Environment workbench. A later agent should be able to run it, test it, and keep building it with no chat history.

## What ADE is

ADE is a local workbench for one person and several coding or product agents. Files stay the source of truth. Agents log what they do and stop at the hard gates in the project's charter. The ADE itself does not decide what an agent may do.

Two layers live here:

1. **Working app (now).** A Node 24 server with no extra packages. It follows one project through a nine-box `checklist.json`, answers questions with read-only Claude tools, can show generative UI blocks, and writes a draft only after Apply.
2. **Workspace (target layout).** The mockup in `design/mockup.html`: a chief of staff in front, products and their projects to go into, side chats, tracked direction, and work under way. The older `design/workspace.html` still shows chats about one thing. See `DESIGN.md`.

Do not treat the mockup as the running server. Build the records it needs first, then the layout.

## Commands

```bash
cd tooling/ade
./start.sh
./stop.sh
npm test
node --test test/*.test.mjs
node log.mjs --help   # add, search, or correct activity log entries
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

## Target file contract

Each project should keep:

**`CHARTER.md`** with five guardrail fields:

1. Problem & Customer
2. Target Outcomes
3. Non-Goals (Anti-Scope)
4. Tradeoff Rules
5. Hard Gates

**`STATUS.md`**: where the project stands, last run, next step.

**One activity log**: what the person, agents, and rules did. `BUILD-LOG.md`, if a project keeps one, is a readable view of it. Badges are `You`, `Rule`, `Orchestrator`, `Worker`, and `Reviewer`, not model names.

A project's hard gates are the ones its charter lists. The ADE has no default list and never adds one. They show **inline** on the project. There is no Map tab and no Decision Inbox.

[`CHARTER.md`](CHARTER.md) in this folder is the charter for building the ADE itself, so its hard gates apply to you.

## Provider-agnostic rule

Hosting and infrastructure docs stay provider-agnostic. Do not lock the workbench to a cloud, database, or DNS vendor. The app binds to `127.0.0.1`. A private HTTPS reverse proxy is optional and unnamed.

This repository is public. Do not commit secrets, `.env` files, logs, runtime `data/`, personal names, machine paths, or private project content.

## Milestones

Work on the first milestone whose test has not passed. Each one keeps `npm test` green, including the safety tests, and uses generic demo data only.

| # | Milestone | Passes when |
| --- | --- | --- |
| 1 | One activity log | The person and an agent each add an entry, and one search finds both |
| 2 | Records for many projects | Two products and three projects load from files, and one project has no product |
| 3 | Asks | The person says a task is finished, gets a drafted entry, and confirms it |
| 4 | Commands | Everything the web page can do also works from the command line, and an agent can call it |
| 5 | Services | Each product lists what it runs on, and a check against the code finds nothing missing |
| 6 | Agent definitions and events | A new log entry starts an agent described only by a definition file |
| 7 | Views | The first screen, the project page and the page for one thing in [`DESIGN.md`](DESIGN.md) run on the new records, and every check in [R-4](REQUIREMENTS.md#r-4-go-into-any-project) passes |
| 8 | Topic threads | Every check in [R-1](REQUIREMENTS.md#r-1-one-long-chat-that-splits-into-topic-threads) passes |
| 9 | Pictures | Every check in [R-2](REQUIREMENTS.md#r-2-pictures-first-and-kept) passes, once the owner has confirmed them |
| 10 | Chief of staff | Every check in [R-3](REQUIREMENTS.md#r-3-a-chief-of-staff-in-front) passes, once the owner has confirmed them |
| 11 | Chats about one thing | Every check in [R-5](REQUIREMENTS.md#r-5-chats-about-one-thing) passes, once the owner has confirmed them |
| 12 | Direction and history | Every check in [R-6](REQUIREMENTS.md#r-6-direction-that-is-tracked-called-and-remembered) passes, once the owner has confirmed them |
| 13 | Work under way | Every check in [R-7](REQUIREMENTS.md#r-7-see-what-is-being-worked-on) passes, once the owner has confirmed them |

The [Pi Roam trial](DISCOVERY.md#pi-roam-trial) comes after milestone 1. Its first result, on 2026-12-26, [recommends Pi Roam for chats and threads](roam-trial/README.md). The owner has not decided yet. That decision may change the order or provide parts of milestones 3, 6, 7, 8, and 9.

Before starting milestone 2, ask the owner for the result of assumption A-1 in [`DISCOVERY.md`](DISCOVERY.md).

### Milestone 1: one activity log

**Outcome:** the person can find what they did on a project, and why, next to what agents did.

**What exists:** `log.jsonl` in the data folder, written through `lib/store.mjs`. It holds approvals, change requests, undos, applied drafts, and plain entries. `core/skills/agent-history` holds agent sessions in SQLite.

**Build:**

- [x] One entry shape: ID, time, project, actor (the person, an agent, or a rule), what happened, why, and optional links to a session, commit, or file. In `lib/activity.mjs`. Older records are translated when read and never rewritten.
- [x] A command to add an entry and a command to search entries by text, actor, project, and date. In `log.mjs`, which also corrects entries.
- Moved: the same search on a screen. On 2026-12-26 the owner moved it to the Pi Roam trial. Do not build it on the web page.

Plain entries have `kind: "entry"`. `view()` in `lib/checklist.mjs` leaves them out, because in `recent` they would push the latest decision out of Undo's reach. Keep it that way.

**Acceptance** (tests in `test/activity.test.mjs`):

- Given an entry from the person and one from an agent, when searching a word they share, then both appear and each shows its actor.
- Given a filter for the person, when searching, then no agent entries appear.
- Given a log written by today's app, when it is read, then every old record still appears, and approvals still pass boxes.
- Given a wrong entry, when it is corrected, then a new entry is added and the old one is unchanged.
- Given four processes adding 200 entries at once, when the log is read, then none are lost or garbled. This settles assumption A-4.
- An added entry never passes a box. Only the person's click on Approve does.

**Not in this milestone:** reading terminal or browser history, drafting entries from finished tasks, more than one project folder, and layout changes.

### Milestone 7: layout

Build these screens from [`DESIGN.md`](DESIGN.md), in this order:

1. The project page, which needs only the records.
2. The page for one thing in a project.
3. The first screen, with every project and what is being worked on. The chat on it comes with milestone 10.

Settle the open questions in `DESIGN.md` with the owner as each screen needs them.

