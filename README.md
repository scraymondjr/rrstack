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
work/                         README only, on purpose
references/                   one short note per external source, never a full copy
bin/sync                      link layers into client directories
bin/package                   zip skills into dist/skills/<name>.zip
bin/new-skill                 scaffold skills/<name>/SKILL.md
bin/validate                  frontmatter, names, secrets, manifests
bin/smoke-sync                exercise sync and package against a temporary HOME
```

Skills use the [Agent Skills](https://agentskills.io) layout: a directory named after the skill, with `SKILL.md` whose YAML frontmatter sets `name` and `description`. `name` matches the directory name.

`core/skills/product-model/` is the product-model skill, checked in intact, including `INSTALL.md`, `reference/`, `templates/`, `examples/`, and `scripts/status.py`.

[`core/skills/product-discovery/`](core/skills/product-discovery/SKILL.md) is the companion to product-model. It checks that an app is the right thing to build, and that what is being built still matches. Its notes live in the project repo's `product/discovery/`.

[`core/skills/multi-agent-build/`](core/skills/multi-agent-build/SKILL.md) is the multi-agent build workflow: a coordinator owns that product model and the discovery notes, and writes specs, an orchestrator queues and reviews tasks, and workers build one task each. The queue path, which session fills each role, and who merges stay in the project repo's `AGENTS.md`.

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
bin/sync --gemini                  # also link Gemini CLI and Antigravity
RRSTACK_GEMINI=1 bin/sync
bin/sync --uninstall               # remove symlinks that point into the selected layers
bin/sync --gemini --uninstall      # include the Gemini links
bin/sync --uninstall --dry-run
# Links created from an extra checkout are removed only if you pass that checkout again:
bin/sync --from ~/src/employer-agents --layers work --uninstall
```

Destinations, relative to `$HOME`:

| Source in a layer | Claude Code | Codex and ChatGPT desktop | Cursor |
| --- | --- | --- | --- |
| `skills/<name>/` | `~/.claude/skills/<name>` | `~/.agents/skills/<name>` | `~/.cursor/skills/<name>` |
| `commands/*.md` | `~/.claude/commands/` | | |
| `agents/*.md` | `~/.claude/agents/` | | |
| `rules/*.{md,mdc}` | | | `~/.cursor/rules/` |

Codex and the ChatGPT desktop app read user skills from `~/.agents/skills`. `bin/sync` already links that directory.

Gemini stays off unless you pass `--gemini` or set `RRSTACK_GEMINI=1`. That also links each skill into `~/.gemini/skills` (Gemini CLI), `~/.gemini/config/skills` (Antigravity app, IDE, and CLI), and `~/.gemini/antigravity-cli/skills` (Antigravity CLI). Gemini CLI prefers `~/.agents/skills` when the same skill name is in both. A later `bin/sync` without `--gemini` leaves the Gemini links in place. Remove them with `bin/sync --gemini --uninstall`.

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

## Package for upload

`bin/package` writes `dist/skills/<name>.zip` for chat apps that cannot sync from a folder. `dist/` is gitignored.

```bash
bin/package               # skills changed vs origin/main
bin/package --base <ref>
bin/package --all         # core/skills and personal/skills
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

## Work and personal

- `personal/` in this repo is for preferences you are willing to publish. Edit `personal/skills/personal-defaults/` or add a skill beside it.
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
python core/skills/product-model/scripts/status.py --check core/skills/product-model/examples/invoicing-app
python core/skills/product-model/scripts/status.py --check core/skills/product-model/examples/inbox-triage-agent
bin/smoke-sync
```

GitHub Actions runs those checks on push and pull request. `scripts/status.py` is Python 3.10+ and uses the standard library only. `--check` exits non-zero when a product model has warnings. Both checked-in examples are clean.

## License

[MIT](LICENSE). Copyright 2026 Stephen Raymond Jr.
