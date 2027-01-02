# References

One markdown file per external source. The file is a pointer and a short restatement, not a copy of the source.

The repository is public, and the sources are copyrighted. Do not paste an article, a paper, a thread, or a transcript. A short quote is fine when the wording itself matters. The summary is in our own words: 3 to 8 bullets of the ideas we want to keep.

## File name

`<kebab-case-slug>.md`, usually the slug of the URL. `README.md` is this index, not a source.

## Front matter

```yaml
---
title: The source's title
url: https://example.com/the-source
author: Name, if known
saved: 2026-12-05
tags: topic-one, topic-two
related_skills:
---
```

When the source is a repository, add two more fields:

```yaml
commit: <full SHA of the commit you read>
license: https://github.com/<owner>/<repo>/blob/<sha>/LICENSE
```

Use `license: none` when the repo has no license file at that commit. `bin/validate` requires both fields when `url` is a GitHub repo. The steps are in [AGENTS.md](../AGENTS.md#cite-another-repo-at-a-commit).

`title` and `url` are required. `bin/validate` checks both. `author` may be omitted when it is unknown. `saved` is the date we wrote the note, not the source's publish date. `tags` are kebab-case labels. `related_skills` lists skill folder names when a skill depends on this note, and stays empty until one does.

## Body

A few bullets of the key ideas, then one line:

```markdown
## Summary

- ...

## How we use it

One line on what we do with this in rrstack.
```

## Index

| File | Title | Tags |
| --- | --- | --- |
| [atel.md](atel.md) | Atel | agent-history, telemetry, claude-code |
| [benkuhn-running-major-projects.md](benkuhn-running-major-projects.md) | How I've run major projects | project-management, dri, multi-agent, coordination |
| [build-llm-wiki-first-principles.md](build-llm-wiki-first-principles.md) | Build an LLM Wiki From First Principles | llm-wiki, knowledge-base, context-engineering |
| [cloudflare-patterns.md](cloudflare-patterns.md) | Cloudflare Patterns | cloudflare, architecture, patterns, mcp, app-factory |
| [diagram-design.md](diagram-design.md) | Diagram Design | diagrams, svg, editorial-design |
| [ghost-brand-guidance-for-agents.md](ghost-brand-guidance-for-agents.md) | ghost: brand intelligence for your agents | brand-consistency, design-system, ui-reference |
| [gwevans6-ai-ui-corrections.md](gwevans6-ai-ui-corrections.md) | Repeated AI UI corrections from 4,000+ Claude Code sessions | ui-design, ux, ai-generated-ui, frontend |
| [gwevans6-remove-ai-slop-prompt.md](gwevans6-remove-ai-slop-prompt.md) | Add this prompt to your design prompts to remove the AI slop from them | ui-design, ux, ai-generated-ui, space-efficiency, progressive-disclosure |
| [icm-architect.md](icm-architect.md) | ICM Architect (Interpretable Context Methodology) | context-engineering, folder-architecture, agent-workflows |
| [jwolasupo-hermes-clean-ux.md](jwolasupo-hermes-clean-ux.md) | Hermes: clean UX for an AI client-work assistant | ui-design, ux, ai-ux, agents, ui-reference |
| [mcp-server-cleanup-prompt.md](mcp-server-cleanup-prompt.md) | MCP Server Cleanup Prompt | mcp, tool-design, context-engineering |
| [motion-ui-november-recap-delightful-ux.md](motion-ui-november-recap-delightful-ux.md) | November recap 🍂 Used @motiondotdev | delightful-ux, motion, interaction-design, ui-reference |
| [nurijanian-prompt-stack.md](nurijanian-prompt-stack.md) | A three-prompt stack for deeper work | prompting, prompt-engineering, reasoning, critique |
| [rileycx-better-microcopy.md](rileycx-better-microcopy.md) | better-microcopy | ux, ui-writing, microcopy, agent-skill |
| [visual-explainer.md](visual-explainer.md) | visual-explainer | diagrams, html, agent-skill |
| [yashsehgaldev-clear-agent-responses.md](yashsehgaldev-clear-agent-responses.md) | Agent responses that are easy to read and act on | communication, chat, writing, ux |

## Skill-local copies

This folder is the library-wide shelf. When a reference is tied to a specific skill, a copy or a shorter summary can also live in that skill's own `references/` directory, which is the [Agent Skills](https://agentskills.io) place for material the skill reads while it runs. The file here stays the canonical note. The skill copy should point back at it instead of pasting the original source.
