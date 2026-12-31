# rrstack

[![ci](https://github.com/scraymondjr/rrstack/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/scraymondjr/rrstack/actions/workflows/ci.yml?query=branch%3Amain)

The skills and working knowledge I, Stephen Raymond Jr, use to build products and businesses with AI agents. It covers the whole loop: deciding what to build, modeling the product, running several agents on one repo, and verifying what they made.

It has two parts:

- **Skills** an agent can run, in the open [Agent Skills](https://agentskills.io) format, so the same folder works in Claude Code, Codex, Cursor, and any other client that reads `SKILL.md`.
- **A brain**: short pages on how I think about building with AI. Read it if you want the reasoning and not the tooling.

## Quick start

A new machine, in one command. It checks your tools, installs the skills, asks how agents should get API keys (the default is a local proxy that adds the key, so commands do not receive it; a program running as you can still get at it), and offers a small marked block for your global agent instructions. It asks before it installs anything, stores a secret, or edits your instructions, and saves your answers in `~/.config/rrstack/setup.json` without asking; `--dry-run` shows every change first. macOS first; on Linux everything works except the proxy. [How secrets are handled](docs/secrets.md).

```bash
git clone https://github.com/scraymondjr/rrstack.git && cd rrstack && bin/setup
```

Claude Code, as a plugin:

```text
/plugin marketplace add scraymondjr/rrstack
/plugin install rrstack@rrstack
```

Claude Code, Codex, and Cursor together, as symlinks:

```bash
git clone https://github.com/scraymondjr/rrstack.git && cd rrstack && bin/sync
```

Any other agent: every skill is a self-contained folder under [`core/skills/`](core/skills/). Copy or symlink the folder into the directory your client reads skills from, or point the agent at the `SKILL.md` directly.

Just reading: start at [How I think](#how-i-think).

## Skills

Each links to its `SKILL.md`. The frontmatter `description` says when an agent should load it.

### Decide what to build

| Skill | What it does |
| --- | --- |
| [product-discovery](core/skills/product-discovery/SKILL.md) | Checks that an app, agent, or feature is the right thing to build, and that the build still matches: who it is for, the riskiest assumptions, success measures, keep/change/kill calls. |
| [product-model](core/skills/product-model/SKILL.md) | Keeps a lightweight model of the product (data, interface, workflow, use cases, specs, milestones) above the code so people and agents share one view of what exists and what is left. |
| [first-principles](core/skills/first-principles/SKILL.md) | Solves a stuck or hard-to-reverse problem from checked facts instead of copied answers or the question's default framing. |
| [decision-tree](core/skills/decision-tree/SKILL.md) | Decides how much design effort to spend, starting from the risks: just do low-risk work, and run high-risk work in small chunks with go/no-go checkpoints. |
| [problem-lenses](core/skills/problem-lenses/SKILL.md) | Thinks a problem through with five frameworks, then merges the findings into one page sorted by known or unknown and by risk. |
| [solution-shootout](core/skills/solution-shootout/SKILL.md) | Lays out a few distinct options side by side before one is chosen. |
| [stack-picker](core/skills/stack-picker/SKILL.md) | Makes a sourced stack decision, with a free-to-paid path and an exit plan. |
| [idea-teardown](core/skills/idea-teardown/SKILL.md) | Works out how a linked product or idea functions, and what it suggests building. |
| [be-unreasonable](core/skills/be-unreasonable/SKILL.md) | Pushes a brief further: proof, variations, and ambition. |

### Build with agents

| Skill | What it does |
| --- | --- |
| [multi-agent-build](core/skills/multi-agent-build/SKILL.md) | Runs several agents on one repo: a lead owns the product model, writes specs, and builds what fits in one session. Larger work goes to workers on a cheaper model, one task each, and the lead's checks or a fresh reviewer accept each result. Ships an eval suite. |
| [ui-craft](core/skills/ui-craft/SKILL.md) | A build-time routine for clean UI: start from what exists, cut what the user does not need, arrange, settle the states, then check the rendered screen. |
| [better-microcopy](core/skills/better-microcopy/SKILL.md) | Writes and reviews the text inside a product: buttons, labels, errors, empty states, confirmations, and notifications. Adapted from rileycx/better-microcopy (0BSD). |
| [deep-prompt](core/skills/deep-prompt/SKILL.md) | Aims and deepens a costly-to-get-wrong task before running it: check the goal and unstated assumptions, ask for deeper work, and for high stakes add a blind critique. |
| [prompt-breakdown](core/skills/prompt-breakdown/SKILL.md) | Breaks down a larger coding prompt: intent before coding, then the outcome, decisions, and talking points. Needs [one line in your agent instructions](#prompt-breakdown). |
| [mcp-server-design](core/skills/mcp-server-design/SKILL.md) | Builds or audits an MCP server's tools: measure the live tool list, check that a model picks the right tool, then apply the design checklist. |
| [eval-skill](core/skills/eval-skill/SKILL.md) | Evaluates a skill or a change to one with blind runs, an A/A noise floor, swapped-order A/B, and a held-out set. |
| [agent-history](core/skills/agent-history/SKILL.md) | Ingests Claude Code and Codex session logs into SQLite, redacts secrets, and reports repeated commands, token cost, and runaway sessions. [Details](#agent-session-history). |
| [artifact-source-map](core/skills/artifact-source-map/SKILL.md) | Records where each extracted field in an artifact came from. |
| [keep-focus](core/skills/keep-focus/SKILL.md) | Holds a session to one main goal you set, parks side ideas, and names drift. Approve a goal once and the agent carries it to "Done when", stopping only for your decisions. In Claude Code a hook repeats the goal on every prompt. [Turn on the hook](#keep-focus). |
| [layered-architecture](core/skills/layered-architecture/SKILL.md) | Puts every package in a numbered layer and fails on upward dependencies, package cycles, and unassigned packages, checked against the real import graph. |

### Review and verify

| Skill | What it does |
| --- | --- |
| [ux-review](core/skills/ux-review/SKILL.md) | Reviews a UI change the way a UX researcher would: users and goals first, then the rendered result, with heuristics as a last check. |
| [review-lenses](core/skills/review-lenses/SKILL.md) | Reviews a change to code, docs, or skills through nine ways it can fail in real use, starting with what still relies on the old behavior. Not a style review. |
| [prune-tests](core/skills/prune-tests/SKILL.md) | Cuts a test suite to the smallest set that still kills every mutant it kills today. |
| [prune-complexity](core/skills/prune-complexity/SKILL.md) | Cuts accidental complexity with strict types, exhaustive unions, and behavior-preserving refactors. |
| [prune-dead](core/skills/prune-dead/SKILL.md) | Deletes code and files that have no live path from a real entry point. |
| [go-faster](core/skills/go-faster/SKILL.md) | Makes an app faster on every path users wait on, proven by benchmarks. |

### Communicate

| Skill | What it does |
| --- | --- |
| [clear-chat](core/skills/clear-chat/SKILL.md) | Writes chat messages, status updates, and replies to humans that are clear, easy to read, and to the point. |
| [visual-first](core/skills/visual-first/SKILL.md) | Presents information in the densest medium (diagram, chart, table, image) and keeps words in a supporting role. |
| [visual-explainer](core/skills/visual-explainer/SKILL.md) | Turns an architecture, a diff, a plan, or a comparison into an HTML page. |
| [diagram-design](core/skills/diagram-design/SKILL.md) | Draws editorial HTML and SVG diagrams. |
| [project-diagrams](core/skills/project-diagrams/SKILL.md) | Keeps a small living set of diagrams (architecture, infrastructure, product map) that shows what exists and what is planned, and ties updates to milestones. |
| [pr-description](core/skills/pr-description/SKILL.md) | Writes a pull request title and description that can be reviewed on a phone in about a minute. |
| [catch-me-up](core/skills/catch-me-up/SKILL.md) | Catches you up after time away: what was done, decided, and left open, checked against live state. |
| [learn-80-20](core/skills/learn-80-20/SKILL.md) | Teaches the few ideas that explain most of a new topic: a picture first, the load-bearing 20%, what to skip for now, common traps, and where to go next. |

Also in `core/`: the [rrstack](core/skills/rrstack/SKILL.md) skill for working in this repo, three Claude Code commands (`/open`, `/next-uc`, `/update-model`), two subagents (`product-model-keeper`, `skill-author`), and [example MCP configs](core/mcp/README.md).

### Credits

- `prune-tests`, `prune-complexity`, `prune-dead`, `go-faster`, `eval-skill`, and `first-principles` are adapted from [sorrycc/skills](https://github.com/sorrycc/skills/tree/46dcafce7ec7a8a0ba3524a4647b370661a09465) ([MIT](https://github.com/sorrycc/skills/blob/46dcafce7ec7a8a0ba3524a4647b370661a09465/LICENSE), Copyright (c) 2026 sorrycc).
- `diagram-design` is Cathryn Lavery's [diagram-design](https://github.com/cathrynlavery/diagram-design/tree/bba73a8115d619bf7b48256b1bf81d5351f26463) skill, copied under the [MIT license](https://github.com/cathrynlavery/diagram-design/blob/bba73a8115d619bf7b48256b1bf81d5351f26463/LICENSE).
- `visual-explainer` is by Nico Bailon (MIT).
- `agent-history` is inspired by [Atel](https://github.com/grahamhelton/atel/tree/33cec48b66efe43659087c74a75d5e0455596f25) and does not include Atel's code.
- `review-lenses` is inspired by [a post by @cto_junior](https://x.com/cto_junior/status/2136894779598450762). Its wording and examples are our own.
- `learn-80-20` is inspired by [a post by @suraj_sharma14](https://x.com/suraj_sharma14/status/2137031714115600591).
- `better-microcopy` is adapted from Riley Hennigh's [better-microcopy](https://github.com/rileycx/better-microcopy/tree/f9b2acd00367720aee73ebc77cc2619f1fd75f0e) ([0BSD](https://github.com/rileycx/better-microcopy/blob/f9b2acd00367720aee73ebc77cc2619f1fd75f0e/LICENSE)).

Each imported folder carries its license.

### prompt-breakdown

Agents rarely load this skill from its description alone. Add this line to your global `AGENTS.md` or `CLAUDE.md`, or to a repo's:

```text
Before coding a prompt that adds a feature or has several requirements, load the prompt-breakdown skill. Skip it for questions, small fixes, and follow-ups.
```

### keep-focus

`/keep-focus design the general framework` sets the goal for this session (`/rrstack:keep-focus` if another command has the short name). With no text, the agent proposes a goal and you confirm it. Add `Keep going: yes` and a "Done when" to approve the routine steps once: the agent logs its own decisions and stops only for yours.

The plugin installs the hook that repeats the goal. `bin/sync` links files and does not edit your settings, so add the hook once from [What enforces it](core/skills/keep-focus/SKILL.md#what-enforces-it). Without the hook, including in Codex, Cursor, and Gemini CLI, the skill works by instruction only and is not enforced.

## How I think

[`brain/`](brain/README.md) is where the reasoning lives. Each page is current best thinking above a line and a dated timeline below it. Start at [`brain/index.md`](brain/index.md).

| Page | The claim |
| --- | --- |
| [Risk-first discovery](brain/principles/risk-first-discovery.md) | Discovery retires risk before building. Give it a budget and stop when the next question costs more to answer than to absorb. |
| [Feature value hierarchy](brain/principles/feature-value-hierarchy.md) | Rank work by the lever it moves: revenue, then cost (risk reduction is a cost), then quality. |
| [Product UX pillars](brain/principles/product-ux-pillars.md) | Three minimum questions: is it a delight, is the problem worth solving, and what brings people back. |
| [Planner vs builder separation](brain/principles/planner-vs-builder-separation.md) | Keep research, specs, and coordination away from the agent that writes the code. |
| [Swarm-shaped problems](brain/principles/swarm-shaped-problems.md) | Check the shape of a problem before adding agents. Default to one agent; most "swarms" are map-reduce. |
| [Empirical behavioral proxies](brain/principles/empirical-behavioral-proxies.md) | Measure subjective quality with three behaviors: an immediate positive action, immediate friction, and return. |
| [Dependencies as first-class risks](brain/principles/dependencies-as-first-class-risks.md) | No plan is delivery-ready with an unconfirmed critical dependency. |
| [Acyclic layered dependencies](brain/principles/acyclic-layered-dependencies.md) | Dependencies form a DAG that points toward lower layers. Check for inversions and for cycles; one does not imply the other. |
| [Visual-first communication](brain/principles/visual-first-communication.md) | Default to the densest visual medium. Prose supports it. |
| [Verification ladder and banned patterns](brain/patterns/verification-ladder-and-banned-patterns.md) | When generating code is cheap, verification is the product. |
| [Deterministic risk floors](brain/patterns/deterministic-risk-floors.md) | In automated review, path rules set a minimum risk. A model can raise it and cannot lower it. |
| [Risk-based decision tree](brain/patterns/risk-based-decision-tree.md) | Let the risk set the design effort. Low risk: act. High risk: confirm the value, then proceed in checkpointed chunks. |
| [System One model selection](brain/patterns/system-one-model-selection.md) | Route each pipeline step by the shape of its answer: code for exact rules, an extraction model for typed values, a decision model for a pick among listed options, an LLM for open-ended work. |
| [Agent tool feedback](brain/patterns/agent-tool-feedback.md) | Give agents a tool for reporting friction with their other tools. |
| [Catalog, Config Store and Secret Vault](brain/patterns/catalog-config-secrets.md) | *Draft.* One list of what each project runs on, with plain settings beside it and secrets listed by name only. |
| [Three-zone autonomous codebase](brain/patterns/three-zone-autonomous-codebase.md) | *Draft.* Slow human-reviewed shell, fast autonomous core, contracts between them. |
| [Agent commerce and the portable user footprint](brain/principles/agent-commerce-and-portable-footprint.md) | *Draft.* A personal agent should switch providers for you, working from a private, portable profile you own. |

**Ideas in progress** are seeds I intend to expand, not settled positions:

- [Proof of work and AI](brain/ideas/proof-of-work-and-ai.md): Bitcoin's proof of work anchors a digital ledger to the physical world. People and reality may play the same role for AI.

This repo also runs on its own advice. [REVIEW.md](REVIEW.md) is the deterministic-risk-floor rubric an automated reviewer applies to every pull request here, and [`tooling/`](tooling/README.md) holds a banned-pattern linter, the ADE project workbench, and the [`app-factory`](tooling/app-factory/README.md) product model and execution plan.

[`references/`](references/README.md) is the reading shelf: one short note per outside source, in my own words.

## Works with

| Client | How | What you get |
| --- | --- | --- |
| Claude Code | Plugin, or `bin/sync` | Skills, commands, subagents. The plugin also installs the `keep-focus` hook |
| Codex | `bin/sync` to `~/.agents/skills` | Skills |
| Cursor | `bin/sync` to `~/.cursor/skills` | Skills |
| Gemini CLI | `bin/sync` to `~/.agents/skills`, which Gemini CLI already reads. `--gemini` is only for setups that do not. | Skills |
| Chat apps with skill upload | `bin/package`, then upload `dist/skills/<name>.zip` | Skills |
| Anything that reads Agent Skills | Copy or symlink a folder from `core/skills/` | Skills |
| Anything else | Point the agent at a `SKILL.md` or a `brain/` page | Plain Markdown |

MCP: [`core/mcp/`](core/mcp/README.md) holds example configs only. Nothing here installs a live MCP server.

## Layers

Material is split so the same sync tool can install a different mix on each machine.

| Layer | What belongs here |
| --- | --- |
| `core/` | Generic skills and configs that are useful anywhere. This is what the Claude Code plugin installs. |
| `personal/` | Personal preferences that are still safe to publish. Installed by default, after `core`, so a personal name overrides a core name. |
| `work/` | A placeholder in this repository. Employer content lives in a private repo under the employer's org and is layered in on a work machine. |

`bin/sync` walks the selected layers from left to right. Later layers win when two skills, commands, or agents share a destination name. An extra checkout passed with `--from` (or `RRSTACK_FROM`) is applied after this repo and wins the same way.

```text
core/         generic skills, commands, agents, hooks, MCP examples; the plugin root
personal/     same shape, publishable personal material
work/         README only, on purpose
brain/        principles, patterns, ideas, and source notes
references/   one short note per external source, never a full copy
templates/    scaffolding copied into a project repo
tooling/      copy-in linters and checks for a target repo
bin/          setup, vault-run, sync, package, new-skill, validate, check-privacy, smoke-sync, merge-gate, enroll-repos
```

`brain/`, `references/`, `templates/`, and `tooling/` are not installed by `bin/sync` or the plugin. [`templates/skill/SKILL.md`](templates/skill/SKILL.md) is the blank skill `bin/new-skill` copies. [`tooling/react/no-use-effect/`](tooling/react/no-use-effect/README.md) is a copy-in linter that fails CI when a React project uses `useEffect`; copy it into a repo that has opted in instead of installing it globally.

## Install and sync

Clone the repo, then link the default layers (`core` and `personal`) into your home directory:

```bash
git clone https://github.com/scraymondjr/rrstack.git
cd rrstack
bin/sync
```

`bin/sync` is idempotent. Running it again leaves correct symlinks alone. It will not overwrite a real file or directory: it moves that path to `~/.rrstack-backup/<same relative path>` (adding `.N` if a backup already exists there), prints a warning, and then creates the symlink.

```bash
bin/sync --dry-run                 # print actions only
bin/sync --layers core             # one layer
RRSTACK_LAYERS="core personal" bin/sync
bin/sync --gemini                  # also link Gemini CLI and Antigravity
RRSTACK_GEMINI=1 bin/sync
bin/sync --uninstall               # remove symlinks that point into the selected layers
bin/sync --gemini --uninstall      # include the Gemini links
bin/sync --no-claude               # skip ~/.claude, when Claude Code has the plugin
bin/sync --uninstall --dry-run
# Links created from an extra checkout are removed only if you pass that checkout again:
bin/sync --from ~/src/employer-agents --layers work --uninstall
```

Destinations, relative to `$HOME`:

| Source in a layer | Claude Code | Codex, ChatGPT desktop, and Gemini CLI | Cursor | Gemini, only with `--gemini` |
| --- | --- | --- | --- | --- |
| `skills/<name>/` | `~/.claude/skills/<name>` | `~/.agents/skills/<name>` | `~/.cursor/skills/<name>` | `~/.gemini/skills/<name>`, `~/.gemini/config/skills/<name>`, `~/.gemini/antigravity-cli/skills/<name>` |
| `commands/*.md` | `~/.claude/commands/` | | | |
| `agents/*.md` | `~/.claude/agents/` | | | |
| `rules/*.{md,mdc}` | | | `~/.cursor/rules/` | |

Codex and the ChatGPT desktop app read user skills from `~/.agents/skills`. `bin/sync` already links that directory.

Gemini CLI already picks skills up from `~/.agents/skills`, so it needs no flag. `--gemini` (or `RRSTACK_GEMINI=1`) is only for setups that do not read that directory, and it stays off by default. It also links each skill into `~/.gemini/skills` (Gemini CLI), `~/.gemini/config/skills` (Antigravity app, IDE, and CLI), and `~/.gemini/antigravity-cli/skills` (Antigravity CLI). Gemini CLI prefers `~/.agents/skills` when the same skill name is in both. A later `bin/sync` without `--gemini` leaves the Gemini links in place. Remove them with `bin/sync --gemini --uninstall`.

Cursor rules are linked only when a layer contains a `rules/` directory. This repo does not ship rules. Skills stay skills; they are not rewritten into rule files.

`mcp/*.json` is not linked anywhere. See [core/mcp/README.md](core/mcp/README.md). Copy an example into the client config on your machine if you want it, and keep real tokens out of git.

Pass `--home` to target a directory other than `$HOME`. That is how the smoke test runs.

### Claude Code plugin

You can install the core layer as a plugin instead of, or in addition to, `bin/sync`. The marketplace file is `.claude-plugin/marketplace.json`. The plugin manifest is `core/.claude-plugin/plugin.json`, and the plugin source is `./core`, which is the standard skills / commands / agents / hooks layout.

In a Claude Code session:

```text
/plugin marketplace add scraymondjr/rrstack
/plugin install rrstack@rrstack
```

From a shell, the same steps are `claude plugin marketplace add scraymondjr/rrstack` and `claude plugin install rrstack@rrstack`. The name before `@` is the plugin. The name after `@` is the marketplace name in `marketplace.json`, which is also `rrstack`.

The plugin exposes `core/` only. Personal skills and a private work checkout still need `bin/sync`.

### Layer a private repo

On a work machine, clone the employer repo (private, under their org) and pass it to sync. This public `work/` directory stays empty of employer files.

```bash
bin/sync --from ~/src/employer-agents --layers core personal work
```

See [work/README.md](work/README.md) for what that private repo should look like, and [personal/README.md](personal/README.md) for the same pattern with private personal notes.

### Package for upload

`bin/package` writes `dist/skills/<name>.zip` for chat apps that cannot sync from a folder. The repo-root `dist/` is gitignored. A zip holds only the files git tracks in the skill folder, plus untracked files git does not ignore, so `.env` and other ignored files stay out. A symlink inside a skill folder is an error.

```bash
bin/package               # skills changed vs origin/main
bin/package --base <ref>
bin/package --all         # core/skills and personal/skills
bin/package --all --out <dir>   # write the zips somewhere else
```

The zip's top entry is `<name>/`, with `SKILL.md` inside that folder. The folder name must match the frontmatter `name`. [Claude's packaging guide](https://support.claude.com/en/articles/12512198-how-to-create-custom-skills) asks for that layout. [Gemini's upload page](https://support.google.com/gemini/answer/17094296) asks for `SKILL.md` in the zip's main folder; the script's checklist says what to do if an upload is rejected. ChatGPT workspace skills are left out.

On a pull request, GitHub Actions packages the skills changed against the base and uploads `dist/skills`. A push to `main` packages every skill.

## Add a skill

```bash
bin/new-skill personal review-notes
```

That creates `personal/skills/review-notes/SKILL.md` from [templates/skill/SKILL.md](templates/skill/SKILL.md). Edit the description so it says when the skill should load, then run `python bin/validate`.

`bin/new-skill work ...` is refused. Scaffold employer skills in the private repo, not here.

The layer must already exist (`core` or `personal` in this checkout). The name is lowercase words separated by hyphens, and it becomes both the folder name and the frontmatter `name`.

## Agent session history

[`core/skills/agent-history/`](core/skills/agent-history/SKILL.md) records what coding agents did. The idea comes from Graham Helton's [Atel](https://github.com/grahamhelton/atel/tree/33cec48b66efe43659087c74a75d5e0455596f25) (MIT): pair each tool call with its result, query that log, and freeze a review scope so the reviewer is not counted. Atel does not read Claude Code transcripts and does not redact. This tool does both, and it does not vendor Atel.

Install the skill with `bin/sync` or the Claude Code plugin, then run it. From this checkout the CLI is `bin/agent-history`. After sync it is also `bin/agent-history` inside the installed skill directory.

The default database is one global file, `$XDG_DATA_HOME/rrstack/agent-history.sqlite` (or `~/.local/share/rrstack/agent-history.sqlite`), with a project column. Claude Code already keeps every project under the home directory, and the review questions span projects. `bin/agent-history init` opts the current git checkout into `<repo>/.agent-history/events.sqlite` and gitignores that directory. Pass `--db` to choose a file. Do not commit the database.

```bash
bin/agent-history ingest
bin/agent-history repeats --json
bin/agent-history cost --json
bin/agent-history runaway --json
bin/agent-history scope create weekly-review
bin/agent-history prune --older-than 90d --dry-run
```

`ingest` reads `~/.claude/projects/<encoded-cwd>/*.jsonl`, including `subagents/**/*.jsonl`, and Codex rollouts under `~/.codex/sessions`. It is incremental. `--omit-outputs` skips tool output. Secrets are redacted before insert. `sql` runs one read-only `SELECT`. The skill states that captured text is untrusted.

The synthetic review fixtures are `core/skills/agent-history/fixtures/review`. This is the repeated-command, cost, and runaway output from those fixtures, with the shorter sequence prefixes omitted:

```text
$ bin/agent-history --db /tmp/agent-history-demo.sqlite ingest \
    --only claude --claude-root core/skills/agent-history/fixtures/review
$ bin/agent-history --db /tmp/agent-history-demo.sqlite repeats
Repeated commands
sessions  count  errors  tool  command
       4      4       0  Bash  git status
       3      3       0  Bash  git diff --stat
       3      3       0  Bash  python3 -c <script>
       1      6       6  Bash  npm test

Repeated sequences
sessions  count  sequence
       3      3  Bash(git status) -> Bash(git diff --stat) -> Bash(python3 -c <script>)

$ bin/agent-history --db /tmp/agent-history-demo.sqlite cost
Cost by day
day         sessions   tokens     usd
2026-12-10         4    36800  0.0336
2026-12-11         1  2380000  4.6250

Cost by project
project           sessions   tokens     usd
/tmp/widget-shop         4  2407600  4.6502
/tmp/other-app           1     9200  0.0084
total usd 4.6586  tokens 2416800

$ bin/agent-history --db /tmp/agent-history-demo.sqlite runaway
session cccccccc-cccc-4ccc-8ccc-ccccccccccc5  /tmp/widget-shop  reasons tokens,loop  tokens 2380000  threshold 50000  Bash(npm test) x6
day 2026-12-11  sessions 1  tokens 2380000  threshold 184000
```

Prices are USD per million tokens for current Claude models, in `core/skills/agent-history/agent_history/prices.json`. An unknown model is reported as unpriced rather than guessed.

## Work and personal

- `personal/` in this repo is for preferences you are willing to publish. Edit `personal/skills/personal-defaults/` or add a skill beside it.
- [How I use Grok Bot](personal/how-i-use-grok-bot.md) is the personal setup note for Grok bots.
- Private personal material does not go in this git history. Put it in a private repo and pass that repo to `bin/sync --from`.
- Employer material does not go in `work/` here, or anywhere else in this repository. `work/README.md` is the whole layer. The private employer repo is what you layer on.

## Contributing

This repository is public. Do not commit secrets, tokens, credentials, private notes, or employer content. [CONTRIBUTING.md](CONTRIBUTING.md) covers the validation and privacy checks and how pull requests are reviewed. [AGENTS.md](AGENTS.md) is the same guidance for agents.

## License

[MIT](LICENSE). Copyright 2026 Stephen Raymond Jr.
