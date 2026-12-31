# ADE

**The app in daily use is in [`live/`](live/README.md).** It shows every project, runs agents, and has steps, chats and terminals. The rest of this page is about the older single-project app.

ADE is the project workbench: a local page for following one project, asking questions, and recording decisions. The working app is the single-project Node server in this folder. The target is a chief of staff that works across every project, shown in [`DESIGN.md`](DESIGN.md).

Read [`AGENTS.md`](AGENTS.md) before changing the app. Design decisions live in [`DESIGN.md`](DESIGN.md).

What the ADE is for is in [`CHARTER.md`](CHARTER.md), its terms are in [`ONTOLOGY.md`](ONTOLOGY.md), the features it must have are in [`REQUIREMENTS.md`](REQUIREMENTS.md), and the evidence is in [`DISCOVERY.md`](DISCOVERY.md). The milestones, and what to build next, are in [`AGENTS.md`](AGENTS.md#milestones).

## Run locally

Needs Node 24. Nothing to install.

```bash
cd tooling/ade
./start.sh     # http://127.0.0.1:4747
./stop.sh
npm test
```

`./start.sh` loads the demo project in `fixtures/project` unless you set a project root. `npm start` runs the server in the foreground.

Questions use the `claude` command on `PATH`, which must be signed in (`claude auth login`). Everything else works without it.

## Activity log

One log holds what the person, agents, and rules did, and why. It is `log.jsonl` in the data folder, next to the decisions made in the app.

```bash
node log.mjs add --actor person --what "Moved the nightly job to 2am" --why "It slowed the site"
node log.mjs add --actor agent --name reviewer --what "Checked the nightly job" --session s-12 --commit abc123 --file docs/CURRENT.md
node log.mjs search "nightly job" --actor person --from 2026-01-01 --to 2026-01-31
node log.mjs correct <id> --actor person --what "Moved the nightly job to 3am"
```

- **Settings:** the command reads the same variables as the server, below. Set the same ones, or it writes to a different log. `./start.sh` sets only the demo project root, so the default log is shared.
- **Actor:** `add` and `correct` need `--actor person`, `agent`, or `rule`. The caller states it, so it does not prove who ran the command. Search shows how each record was made: `via command line` for an entry, `via click in the workbench` for a real decision. An undone decision is marked.
- **Project:** the checklist's project name unless `--project` is given. Decisions made in the app do not store a project, so they show the checklist's current name, even after a rename.
- **Search:** matches the words as one phrase in what, why, and links, ignoring case. `--actor`, `--name`, `--project`, `--from`, and `--to` narrow it. Dates are whole UTC days, and both ends count.
- **Correct:** adds a new entry and leaves the old line as it was. Search shows both and marks the old one. Correcting a decision made in the app does not undo it. Use Undo on the page.
- **Agents:** add `--json` to any of the three. A refused command prints the reason, exits with 1, and writes nothing.
- **Approvals:** an entry never passes a box. Only a click on Approve does. Entries do not show on the page.

## Environment

`ADE_*` names win when both are set. The older `WORKBENCH_*` names still work.

| Variable | Default |
|---|---|
| `ADE_PROJECT_ROOT` / `WORKBENCH_PROJECT_ROOT` | `process.cwd()` |
| `ADE_MODEL_DIR` / `WORKBENCH_MODEL_DIR` | `<project>/product-model` |
| `ADE_CLAUDE_BIN` / `WORKBENCH_CLAUDE_BIN` | `claude` on `PATH` |
| `ADE_STATE` / `WORKBENCH_STATE` | `checklist.json` in this folder |
| `ADE_DATA` / `WORKBENCH_DATA` | `data/` in this folder |
| `ADE_REAL_ROOT` / `WORKBENCH_REAL_ROOT` | unset; names the folder that counts as the real project |
| `ADE_PUBLIC_ORIGIN` / `WORKBENCH_PUBLIC_ORIGIN` | unset; one `https://host` or `https://host:port` |
| `PORT` | `4747` |
| `ADE_CLAUDE_MODEL` / `WORKBENCH_CLAUDE_MODEL` | `claude-sonnet-5-6` |
| `ADE_CLAUDE_TIMEOUT_MS` / `WORKBENCH_CLAUDE_TIMEOUT_MS` | `180000` |

To try the demo without touching other files:

```bash
PORT=4748 ADE_PROJECT_ROOT=$PWD/fixtures/project ADE_STATE=$PWD/fixtures/project/checklist.json ADE_DATA=$PWD/data-practice npm start
```

## Current app

The working server still uses a nine-box `checklist.json`, read-only Claude tools, generative UI blocks (choices, tables, flows, previews), and Apply/Discard drafts. The target layout is in [`DESIGN.md`](DESIGN.md).

An optional, provider-agnostic server kit is in [`deploy/`](deploy/README.md).
