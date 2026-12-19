# Agents working in rrstack

This repository is public. It holds Stephen Raymond Jr's shared agent skills and configs for Claude Code, Codex, Cursor, and other clients.

## Do not commit

- Secrets, tokens, passwords, private keys, or live connection strings
- Private personal notes
- Employer content: internal URLs, hostnames, customer names, prompts, or policies

MCP examples may contain `${ENV_VAR}` or `op://vault/item/field` only. If a task needs a real credential, stop and ask. Do not invent one and do not paste one into the tree.

## Where a change goes

- Generic skill, command, or agent: `core/`
- Publishable personal preference: `personal/`
- Employer material: not in this repo. `work/README.md` explains the private repo and `bin/sync --from`

`core/skills/product-model/` was imported intact (skill, install notes, reference, templates, examples, `scripts/status.py`). Do not reformat or trim those files unless you are intentionally updating that skill and you keep `scripts/status.py --check` passing on both examples.

## Add a skill

```bash
bin/new-skill personal your-skill-name
```

Frontmatter `name` must match the folder name. `description` says when to load the skill. `bin/new-skill work ...` is refused.

## Before you finish

```bash
python bin/validate
python bin/validate --self-test
python bin/check-privacy
python bin/check-privacy --self-test
python bin/check-version-bump --self-test
python core/skills/product-model/scripts/status.py --check core/skills/product-model/examples/invoicing-app
python core/skills/product-model/scripts/status.py --check core/skills/product-model/examples/inbox-triage-agent
```

Run `bin/smoke-sync` if you changed `bin/sync`. It uses a temporary `HOME` and must leave this working tree clean.

## Plugin versions

Claude Code caches plugins by version, so any change under `core/` or `.claude-plugin/` must bump the plugin version, or `claude plugin update` will not pick it up. Bump all three together: `version` at the top of `.claude-plugin/marketplace.json`, the `rrstack` entry in it, and `core/.claude-plugin/plugin.json`. CI runs `python bin/check-version-bump origin/main` on pull requests and fails if the version is not greater than the base branch's or the three disagree.

## Pull request review

`REVIEW.md` is the rubric. `.github/workflows/claude-review.yml` runs only when `scraymondjr` or `scjr-grok-bot[bot]` comments `@claude` on a pull request. Claude reviews and does not merge. Auto-merge happens outside this repo, and only when the verdict is `approve`, the risk is not `high`, CI is green, the author is one of those two logins, and the pull request has no `no-automerge` label. The README lists the one-time secret and app setup.

## Sync behavior

`bin/sync` symlinks layers into `~/.claude/skills`, `~/.claude/commands`, `~/.claude/agents`, `~/.agents/skills`, and `~/.cursor/skills`. A `rules/` directory, if one exists, links to `~/.cursor/rules`. Real files are moved to `~/.rrstack-backup/<relative path>`, outside the client directories, and a warning is printed. Symlinks may be retargeted. `--dry-run` prints the plan and writes nothing. `--uninstall` removes only symlinks whose target sits inside a selected layer.
