---
name: rrstack
description: >
  Use when installing or syncing rrstack, packaging skills for upload,
  adding a skill, choosing the core, personal, or work layer, or deciding
  whether something is safe to commit to this public repository.
---

# rrstack

rrstack is a public library of agent skills and configs shared across Claude Code, Codex, Cursor, and other clients. Layers keep generic material separate from personal material and from employer material.

## Layers

- `core/` is generic. Skills here should be useful in any repo and on any machine.
- `personal/` is for the owner's preferences that are still safe to publish. Private notes do not belong in this public repository. Setup notes live here too, including [How I use Grok Bot](../../../personal/how-i-use-grok-bot.md).
- `work/` in this repository is a placeholder. Employer content belongs in a private repository under the employer's org. Layer that repo in with `bin/sync --from`.

## Adding a skill

Scaffold with `bin/new-skill <layer> <name>`. The folder name and the frontmatter `name` must match. The `description` says when an agent should load the skill.

## Sync and upload

`bin/sync` links skills into Claude Code (`~/.claude/skills`), Codex and the ChatGPT desktop app (`~/.agents/skills`), and Cursor (`~/.cursor/skills`). Gemini links stay off unless you pass `--gemini` or set `RRSTACK_GEMINI=1`. That adds `~/.gemini/skills`, `~/.gemini/config/skills`, and `~/.gemini/antigravity-cli/skills`.

`bin/package` writes `dist/skills/<name>.zip` for apps that cannot read those folders. The zip's top entry is `<name>/SKILL.md`, which is the layout Claude's upload guide asks for. Upload it at claude.ai > Customize > Skills. A skill uploaded there reaches your other devices and syncs down into Claude Code. The script prints the Gemini, Grok, and ChatGPT notes after it zips.

## Citing another repo

When you copy, adapt, or summarize another repository, record the full commit SHA you read and link its license at that commit (`https://github.com/<owner>/<repo>/blob/<sha>/LICENSE`). The license can change later, and the pinned link shows the terms we used it under. `AGENTS.md` in the rrstack repo has the format for each kind of file.

## Public repository

Never write secrets, tokens, credentials, private notes, or employer content into this tree. MCP examples may use environment variables or `op://` 1Password references only.

Before finishing a change here, run `python bin/validate`. If you touched a product model, also run `python scripts/status.py --check` in that product repo.
