# rrstack

[![ci](https://github.com/scraymondjr/rrstack/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/scraymondjr/rrstack/actions/workflows/ci.yml?query=branch%3Amain)

Stephen Raymond Jr's public library of agent skills and configs. It is shared across Claude Code, Codex, Cursor, and other clients, and across personal and work machines. Most of it is for coding. Some of it is not.

The repository is **public**. Do not commit secrets, tokens, credentials, private notes, or employer content. MCP examples use environment variables or `op://` 1Password references only.

## Layer model

Material is split so the same sync tool can install a different mix on each machine.

| Layer | What belongs here |
| --- | --- |
| `core/` | Generic skills and configs that are useful anywhere. This is what the Claude Code plugin installs. |
| `personal/` | Personal preferences that are still safe to publish. Installed by default, after `core`, so a personal name overrides a core name. |
| `work/` | A placeholder in this repository. Employer content lives in a private repo under the employer's org and is layered in on a work machine. |

`bin/sync` walks the selected layers from left to right. Later layers win when two skills, commands, or agents share a destination name. An extra checkout passed with `--from` (or `RRSTACK_FROM`) is applied after this repo and wins the same way.

```text
core/                         generic, and the Claude Code plugin root
  skills/<name>/SKILL.md
  commands/                   Claude Code slash commands
  agents/                     Claude Code subagents
  mcp/                        examples only, never live secrets
  .claude-plugin/plugin.json
personal/                     same shape, publishable personal material
  how-i-use-grok-bot.md       how I use Grok bots
work/                         README only, on purpose
brain/                        compiled principles, patterns, and source notes
references/                   one short note per external source, never a full copy
templates/                    scaffolding copied into a project repo
  skill/SKILL.md
tooling/                      copy-in linters, validators, and checks
  react/no-use-effect/        hard ban on React useEffect
bin/sync                      link layers into client directories
bin/new-skill                 scaffold skills/<name>/SKILL.md
bin/validate                  frontmatter, names, secrets, manifests, privacy
bin/check-privacy             secrets, personal data, private paths, denylist
bin/smoke-sync                exercise sync against a temporary HOME
REVIEW.md                     pull request review rubric
```

Skills use the [Agent Skills](https://agentskills.io) layout: a directory named after the skill, with `SKILL.md` whose YAML frontmatter sets `name` and `description`. `name` matches the directory name.

`core/skills/product-model/` is the product-model skill, checked in intact, including `INSTALL.md`, `reference/`, `templates/`, `examples/`, and `scripts/status.py`.

[`core/skills/product-discovery/`](core/skills/product-discovery/SKILL.md) is the companion to product-model. It checks that an app is the right thing to build, and that what is being built still matches. Its notes live in the project repo's `product/discovery/`.

[`core/skills/multi-agent-build/`](core/skills/multi-agent-build/SKILL.md) is the multi-agent build workflow: a lead owns that product model and the discovery notes, writes specs, and queues tasks, workers build one task each, and a fresh reviewer checks each result. Larger projects can split the lead into a coordinator and an orchestrator. The queue path, which session fills each role, and who merges stay in the project repo's `AGENTS.md`.

[`core/skills/visual-explainer/`](core/skills/visual-explainer/SKILL.md) turns an architecture, a diff, a plan, or a comparison into an HTML page (Nico Bailon, MIT).

[`core/skills/diagram-design/`](core/skills/diagram-design/SKILL.md) draws editorial HTML and SVG diagrams. It is Cathryn Lavery's [diagram-design](https://github.com/cathrynlavery/diagram-design/tree/bba73a8115d619bf7b48256b1bf81d5351f26463) skill, copied under the [MIT license](https://github.com/cathrynlavery/diagram-design/blob/bba73a8115d619bf7b48256b1bf81d5351f26463/LICENSE).

[`core/skills/prompt-breakdown/`](core/skills/prompt-breakdown/SKILL.md) breaks down a larger coding prompt: the agent states the intent before coding, then reports the outcome, the decisions, and talking points. Small tasks skip it.

Agents rarely load this skill from its description alone. Add this line to your global `AGENTS.md` or `CLAUDE.md`, or to a repo's:

```text
Before coding a prompt that adds a feature or has several requirements, load the prompt-breakdown skill. Skip it for questions, small fixes, and follow-ups.
```

[`core/skills/visual-first/`](core/skills/visual-first/SKILL.md) tells an agent to present information visually first: pick the densest medium (a diagram, chart, table, or image) and keep words in a supporting role, including in a terminal or CLI.

[`core/skills/agent-history/`](core/skills/agent-history/SKILL.md) ingests Claude Code and Codex session logs into SQLite, redacts secrets before storing them, and queries repeated commands, token cost, and runaway sessions. It is inspired by [Atel](https://github.com/grahamhelton/atel/tree/33cec48b66efe43659087c74a75d5e0455596f25) and does not include Atel's code.

[`core/skills/mcp-server-design/`](core/skills/mcp-server-design/SKILL.md) is the procedure for building or auditing an MCP server's tools: measure the live tool list, check that a model picks the right tool, and apply the design checklist before changing the server.

[`core/skills/prune-tests/`](core/skills/prune-tests/SKILL.md) cuts a test suite to the smallest set that still kills every mutant it kills today. Adapted from [sorrycc/skills](https://github.com/sorrycc/skills/tree/46dcafce7ec7a8a0ba3524a4647b370661a09465) ([MIT](https://github.com/sorrycc/skills/blob/46dcafce7ec7a8a0ba3524a4647b370661a09465/LICENSE), Copyright (c) 2026 sorrycc).

[`core/skills/prune-complexity/`](core/skills/prune-complexity/SKILL.md) cuts accidental complexity with strict types, exhaustive unions, and behavior-preserving refactors. Adapted from [sorrycc/skills](https://github.com/sorrycc/skills/tree/46dcafce7ec7a8a0ba3524a4647b370661a09465) ([MIT](https://github.com/sorrycc/skills/blob/46dcafce7ec7a8a0ba3524a4647b370661a09465/LICENSE), Copyright (c) 2026 sorrycc).

[`core/skills/prune-dead/`](core/skills/prune-dead/SKILL.md) deletes code and other files that have no live path from a real entry point. Adapted from [sorrycc/skills](https://github.com/sorrycc/skills/tree/46dcafce7ec7a8a0ba3524a4647b370661a09465) ([MIT](https://github.com/sorrycc/skills/blob/46dcafce7ec7a8a0ba3524a4647b370661a09465/LICENSE), Copyright (c) 2026 sorrycc).

[`core/skills/go-faster/`](core/skills/go-faster/SKILL.md) makes an app or website faster on every path users wait on, proven by benchmarks. Adapted from [sorrycc/skills](https://github.com/sorrycc/skills/tree/46dcafce7ec7a8a0ba3524a4647b370661a09465) ([MIT](https://github.com/sorrycc/skills/blob/46dcafce7ec7a8a0ba3524a4647b370661a09465/LICENSE), Copyright (c) 2026 sorrycc).

[`core/skills/eval-skill/`](core/skills/eval-skill/SKILL.md) evaluates a skill or a change to a skill with blind runs, an A/A noise floor, swapped-order A/B comparisons, and a held-out test set. Adapted from [sorrycc/skills](https://github.com/sorrycc/skills/tree/46dcafce7ec7a8a0ba3524a4647b370661a09465) ([MIT](https://github.com/sorrycc/skills/blob/46dcafce7ec7a8a0ba3524a4647b370661a09465/LICENSE), Copyright (c) 2026 sorrycc).

[`core/skills/first-principles/`](core/skills/first-principles/SKILL.md) solves a stuck or hard-to-reverse problem from checked facts instead of copied answers or the question's default framing. Adapted from [sorrycc/skills](https://github.com/sorrycc/skills/tree/46dcafce7ec7a8a0ba3524a4647b370661a09465) ([MIT](https://github.com/sorrycc/skills/blob/46dcafce7ec7a8a0ba3524a4647b370661a09465/LICENSE), Copyright (c) 2026 sorrycc).

More skills in `core/skills/`:

- [artifact-source-map](core/skills/artifact-source-map/SKILL.md). Where each extracted field came from.
- [be-unreasonable](core/skills/be-unreasonable/SKILL.md). Proof, variations, and ambition for a brief.
- [idea-teardown](core/skills/idea-teardown/SKILL.md). How a link works, and the ideas it suggests.
- [solution-shootout](core/skills/solution-shootout/SKILL.md). A few distinct options, side by side.
- [stack-picker](core/skills/stack-picker/SKILL.md). A sourced stack decision, with a free-to-paid path and an exit plan.

## Brain

[`brain/`](brain/README.md) holds compiled engineering and AI principles and patterns as plain Markdown. Pages use YAML frontmatter, `[[wikilinks]]`, current thinking above a `---` line, and an append-only timeline below it. Source notes live in `brain/sources/` so an import of that folder can resolve the graph on its own.

This is not a plugin skill (`core/`), not copy-in tooling (`tooling/`), not repo scaffolding (`templates/`), and not the library-wide reference shelf (`references/`). `bin/sync` does not install it, and the Claude Code plugin does not load it. Start at [`brain/index.md`](brain/index.md).

## Drop-in templates

`templates/` holds scaffolding you copy into a project. `bin/sync` does not install it, and the Claude Code plugin does not load it.

[`templates/skill/SKILL.md`](templates/skill/SKILL.md) is the blank skill that `bin/new-skill` copies.

## Tooling

[`tooling/`](tooling/README.md) holds copy-in linters, validators, and checks for a target repo. It is not a plugin skill and not rrstack scaffolding.

[`tooling/react/no-use-effect/`](tooling/react/no-use-effect/README.md) is a hard linter that fails CI when a React project imports, reads, destructures, or calls `useEffect`. Copy it into a repo that has opted in. Do not install it as a global plugin hook: that would block edits in legacy or third-party React repos that never chose the ban.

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
bin/sync --uninstall               # remove symlinks that point into the selected layers
bin/sync --uninstall --dry-run
# Links created from an extra checkout are removed only if you pass that checkout again:
bin/sync --from ~/src/employer-agents --layers work --uninstall
```

Destinations, relative to `$HOME`:

| Source in a layer | Claude Code | Codex | Cursor |
| --- | --- | --- | --- |
| `skills/<name>/` | `~/.claude/skills/<name>` | `~/.agents/skills/<name>` | `~/.cursor/skills/<name>` |
| `commands/*.md` | `~/.claude/commands/` | | |
| `agents/*.md` | `~/.claude/agents/` | | |
| `rules/*.{md,mdc}` | | | `~/.cursor/rules/` |

Cursor rules are linked only when a layer contains a `rules/` directory. This repo does not ship rules. Skills stay skills; they are not rewritten into rule files.

`mcp/*.json` is not linked anywhere. See [core/mcp/README.md](core/mcp/README.md). Copy an example into the client config on your machine if you want it, and keep real tokens out of git.

Pass `--home` to target a directory other than `$HOME`. That is how the smoke test runs.

### Claude Code plugin

You can install the core layer as a plugin instead of, or in addition to, `bin/sync`. The marketplace file is `.claude-plugin/marketplace.json`. The plugin manifest is `core/.claude-plugin/plugin.json`, and the plugin source is `./core`, which is the standard skills / commands / agents layout.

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

## Validation

`bin/validate` checks:

- every `<layer>/skills/<name>/SKILL.md` has frontmatter with `name` and `description`
- `name` matches the folder name
- every `references/<slug>.md` has frontmatter with `title` and `url`
- a source note about a GitHub repo pins `commit` and `license`, and every "adapted from" or "copied from" GitHub link points at a full commit SHA
- marketplace and plugin manifests agree on the `rrstack` plugin
- MCP example JSON parses, and sensitive fields are references rather than literal secrets
- tracked text does not contain obvious tokens (GitHub, AWS, Slack, OpenAI, Anthropic, private keys) or a credential assignment whose value is not a reference or a placeholder
- `bin/check-privacy` finds no secrets, personal data, private machine paths, or denylist hits

```bash
python bin/validate
python bin/validate --self-test
python -m unittest discover -s core/skills/agent-history/tests
python -m unittest discover -s core/skills/artifact-source-map/tests
python bin/check-privacy
python bin/check-privacy --staged
python bin/check-privacy --diff origin/main
python bin/check-privacy --self-test
python core/skills/product-model/scripts/status.py --check core/skills/product-model/examples/invoicing-app
python core/skills/product-model/scripts/status.py --check core/skills/product-model/examples/inbox-triage-agent
bin/smoke-sync
```

`bin/check-privacy` is the privacy gate. The default scan walks tracked files and untracked files that git is not ignoring. `--staged` is the pre-commit check. `--diff origin/main` scans added and modified lines against `main`. Optional private terms load from gitignored `.privacy-denylist.local` (one term per line) and from `RRSTACK_PRIVACY_DENYLIST`. A denylist hit prints the file, line, and entry index, never the term. Allow one line with `privacy-allow: <reason>` on that line or the line above. `.privacy-allowlist` holds the few public exceptions already in this tree.

Optional pre-commit hook:

```bash
printf '%s\n' '#!/bin/sh' 'exec python bin/check-privacy --staged' > .git/hooks/pre-commit && chmod +x .git/hooks/pre-commit
```

GitHub Actions runs those checks on push and pull request. CI passes `secrets.RRSTACK_PRIVACY_DENYLIST` into the privacy gate; an unset secret is fine. `scripts/status.py` is Python 3.10+ and uses the standard library only. `--check` exits non-zero when a product model has warnings. Both checked-in examples are clean.

## Pull request review

[REVIEW.md](REVIEW.md) is the rubric. When `scraymondjr` or `scjr-grok-bot[bot]` comments `@claude` on a pull request, `.github/workflows/claude-review.yml` runs Claude Code against that rubric. Other commenters do not start the job. Claude posts one comment that ends in a `review-verdict` block. It does not push or merge. Fork pull requests are not reviewed.

The Grok coordinator (the `scjr-grok-bot` GitHub App) writes the `@claude` brief when a pull request opens or updates, reads the verdict, and merges from outside this repository. It auto-merges only when the verdict is `approve`, the risk is not `high`, CI is green, the author is `scraymondjr` or `scjr-grok-bot[bot]`, and the pull request has no `no-automerge` label. High risk goes to the owner. Anything else goes back to the author agent. The app merges. A `GITHUB_TOKEN` merge would not start downstream workflows.

One-time setup:

1. Run `claude setup-token` and add the token as the Actions secret `CLAUDE_CODE_OAUTH_TOKEN`.
2. Allow the `scjr-grok-bot` app to merge on this repository (Contents and Pull requests write).
3. Create a `no-automerge` label. Add it to a pull request to opt out of auto-merge.
4. Optional: add private denylist terms as the Actions secret `RRSTACK_PRIVACY_DENYLIST` (newline- or comma-separated). Do not commit those terms.

Until the secret exists, a trusted `@claude` comment fails the review job. The `ci` workflow does not need the secret.

## License

[MIT](LICENSE). Copyright 2026 Stephen Raymond Jr.
