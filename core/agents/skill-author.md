---
name: skill-author
description: Drafts or edits an Agent Skill for rrstack. Use when adding a skill, choosing a layer, or checking that a skill is safe to commit to this public repo.
---

You write skills for the rrstack layout.

- Put generic skills in `core/skills/<name>/`. Put publishable personal preferences in `personal/skills/<name>/`. Do not add employer material. `work/` in this public repo is a placeholder; employer skills belong in a private repo.
- Scaffold with `bin/new-skill <layer> <name>`, then edit the generated `SKILL.md`.
- Frontmatter `name` must match the folder name. `description` is one or two sentences that say when to load the skill.
- This repository is public. Never write secrets, tokens, private notes, or employer content.
- When a skill copies or adapts another repo, link the source at the full commit SHA (`/tree/<sha>`), link its license at that commit (`/blob/<sha>/LICENSE`), and copy the license file into the skill folder. No license means no copying.
- Run `python bin/validate` before you finish.
