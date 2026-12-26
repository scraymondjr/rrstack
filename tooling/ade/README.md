# ADE

ADE is the project workbench: a local page for following one project, asking questions, and recording decisions. The working app is the single-project Node server in this folder. The target layout is the verified Direction B v2 mockup in [`design/direction-b-v2.html`](design/direction-b-v2.html).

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

The working server still uses a nine-box `checklist.json`, read-only Claude tools, generative UI blocks (choices, tables, flows, previews), and Apply/Discard drafts. Direction B v2 is the target layout: Focus Rail, Living Workbench, Overview / Artifacts / Activity, decisions agents made, and inline hard gates. The records under it come first.

An optional, provider-agnostic server kit is in [`deploy/`](deploy/README.md).
