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
| [build-llm-wiki-first-principles.md](build-llm-wiki-first-principles.md) | Build an LLM Wiki From First Principles | llm-wiki, knowledge-base, context-engineering |
| [gwevans6-ai-ui-corrections.md](gwevans6-ai-ui-corrections.md) | Repeated AI UI corrections from 4,000+ Claude Code sessions | ui-design, ux, ai-generated-ui, frontend |
| [icm-architect.md](icm-architect.md) | ICM Architect (Interpretable Context Methodology) | context-engineering, folder-architecture, agent-workflows |
| [mcp-server-cleanup-prompt.md](mcp-server-cleanup-prompt.md) | MCP Server Cleanup Prompt | mcp, tool-design, context-engineering |

## Skill-local copies

This folder is the library-wide shelf. When a reference is tied to a specific skill, a copy or a shorter summary can also live in that skill's own `references/` directory, which is the [Agent Skills](https://agentskills.io) place for material the skill reads while it runs. The file here stays the canonical note. The skill copy should point back at it instead of pasting the original source.
