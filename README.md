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
references/                   one short note per external source, never a full copy
bin/sync                      link layers into client directories
bin/new-skill                 scaffold skills/<name>/SKILL.md
bin/validate                  frontmatter, names, secrets, manifests
bin/smoke-sync                exercise sync against a temporary HOME
REVIEW.md                     pull request review rubric
```

Skills use the [Agent Skills](https://agentskills.io) layout: a directory named after the skill, with `SKILL.md` whose YAML frontmatter sets `name` and `description`. `name` matches the directory name.

`core/skills/product-model/` is the product-model skill, checked in intact, including `INSTALL.md`, `reference/`, `templates/`, `examples/`, and `scripts/status.py`.

[`core/skills/product-discovery/`](core/skills/product-discovery/SKILL.md) is the companion to product-model. It checks that an app is the right thing to build, and that what is being built still matches. Its notes live in the project repo's `product/discovery/`.

[`core/skills/multi-agent-build/`](core/skills/multi-agent-build/SKILL.md) is the multi-agent build workflow: a coordinator owns that product model and the discovery notes, and writes specs, an orchestrator queues and reviews tasks, and workers build one task each. The queue path, which session fills each role, and who merges stay in the project repo's `AGENTS.md`.

[`core/skills/visual-first/`](core/skills/visual-first/SKILL.md) tells an agent to present information visually first: pick the densest medium (a diagram, chart, table, or image) and keep words in a supporting role, including in a terminal or CLI.

[`core/skills/agent-history/`](core/skills/agent-history/SKILL.md) ingests Claude Code and Codex session logs into SQLite, redacts secrets before storing them, and queries repeated commands, token cost, and runaway sessions. It is inspired by [Atel](https://github.com/grahamhelton/atel/tree/33cec48b66efe43659087c74a75d5e0455596f25) and does not include Atel's code.

## Install and sync

Clone the repo, then link the default layers (`core` and `personal`) into your home directory:

```bash
git clone https://github.com/scraymondjr/rrstack.git
cd rrstack
bin/sync
```

`bin/sync` is idempotent. Running it again leaves correct symlinks alone. It will not overwrite a real file or directory: it renames that path to `name.rrstack-backup` (or `name.rrstack-backup.N`), prints a warning, and then creates the symlink.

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
- marketplace and plugin manifests agree on the `rrstack` plugin
- MCP example JSON parses, and sensitive fields are references rather than literal secrets
- tracked text does not contain obvious tokens (GitHub, AWS, Slack, OpenAI, Anthropic, private keys) or a credential assignment whose value is not a reference or a placeholder

```bash
python bin/validate
python bin/validate --self-test
python -m unittest discover -s core/skills/agent-history/tests
python core/skills/product-model/scripts/status.py --check core/skills/product-model/examples/invoicing-app
python core/skills/product-model/scripts/status.py --check core/skills/product-model/examples/inbox-triage-agent
bin/smoke-sync
```

GitHub Actions runs those checks on push and pull request. `scripts/status.py` is Python 3.10+ and uses the standard library only. `--check` exits non-zero when a product model has warnings. Both checked-in examples are clean.

## Pull request review

[REVIEW.md](REVIEW.md) is the rubric. When `scraymondjr` or `scjr-grok-bot[bot]` comments `@claude` on a pull request, `.github/workflows/claude-review.yml` runs Claude Code against that rubric. Other commenters do not start the job. Claude posts one comment that ends in a `review-verdict` block. It does not push or merge. Fork pull requests are not reviewed.

The Grok coordinator (the `scjr-grok-bot` GitHub App) writes the `@claude` brief when a pull request opens or updates, reads the verdict, and merges from outside this repository. It auto-merges only when the verdict is `approve`, the risk is not `high`, CI is green, the author is `scraymondjr` or `scjr-grok-bot[bot]`, and the pull request has no `no-automerge` label. High risk goes to the owner. Anything else goes back to the author agent. The app merges. A `GITHUB_TOKEN` merge would not start downstream workflows.

One-time setup:

1. Run `claude setup-token` and add the token as the Actions secret `CLAUDE_CODE_OAUTH_TOKEN`.
2. Allow the `scjr-grok-bot` app to merge on this repository (Contents and Pull requests write).
3. Create a `no-automerge` label. Add it to a pull request to opt out of auto-merge.

Until the secret exists, a trusted `@claude` comment fails the review job. The `ci` workflow does not need the secret.

## License

[MIT](LICENSE). Copyright 2026 Stephen Raymond Jr.
