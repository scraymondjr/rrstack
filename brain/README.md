# brain

Compiled engineering and AI principles and patterns. Each page is plain Markdown an agent can load, search, and follow by wikilink.

This folder is not a plugin skill, not copy-in tooling, and not repo scaffolding.

| Folder | What belongs there |
| --- | --- |
| `core/` | Plugin skills, commands, and agents. Procedures an agent runs. |
| `tooling/` | Copy-in repo checks a project vendors into its own lint and CI. |
| `templates/` | Scaffolding copied into a project repo. |
| `references/` | Library-wide notes on external sources. One short restatement per source. |
| `brain/` | Current best thinking: principles, patterns, the source notes those pages cite, and ideas still being worked out. |

`bin/sync` does not install `brain/`. The Claude Code plugin does not load it. Query [index.md](index.md) first, then one or two pages, then a source note only when a claim needs the citation.

## Layout

```text
brain/
  README.md       this file
  index.md        catalog of principles, patterns, and sources
  log.md          append-only change log
  principles/     durable rules for deciding and measuring
  patterns/       reusable designs for building and reviewing
  ideas/          seeds meant to be expanded, often toward an article
  sources/        source notes cited by pages in this folder
```

## Page format

Pages in `principles/` and `patterns/` use this shape so `gbrain import brain/ --no-embed` can split compiled truth from the timeline and resolve graph edges.

```markdown
---
type: principle
title: Example title
status: active
tags:
  - kebab-case
sources:
  - "[[sources/harvey-command-center-analytics-agent]]"
related:
  - "[[principles/risk-first-discovery]]"
related_skills:
  - example-skill
---

Compiled truth: current best thinking, in concise prose and bullets.

---

## Timeline

- **YYYY-MM-DD:** Evidence that produced or changed the compiled truth.
```

- YAML frontmatter sets `type` (`principle` or `pattern`), `title`, `status` (`active` or `draft`), and kebab-case `tags`. Optional `sources` and `related` are arrays of quoted wikilinks. Optional `related_skills` lists skill folder names.
- Compiled truth sits above the `---` that immediately precedes `## Timeline`. Rewrite that section when the thinking changes.
- The timeline is append-only. Add a dated bullet. Do not rewrite old entries.
- Wikilinks of the form `principles/slug`, `patterns/slug`, and `sources/slug` are the graph edges. Prefer those over bare names.
- A page may have a picture beside it with the same name: a `.png`, and its editable `.html` or `.svg` source.
- Source notes live in `brain/sources/` so an import of this folder resolves every cited source inside the same tree. A source note is a short restatement in our own words, plus the URL. Do not paste the original. When the source is a repository, its frontmatter also sets `commit` and `license`, as in [references/README.md](../references/README.md#front-matter).

`status: draft` means the page is filed for later revision. Do not treat a draft as settled practice.

## Ideas

Pages in `ideas/` use the same shape with `type: idea` and `status: seed`. An idea is a question or comparison worth expanding, not a rule to follow. The section above the `---` holds the notion, candidate angles, where it may break, and open questions. Expand it in place and add a timeline bullet each time. When an idea settles into something to act on, move it to `principles/` or `patterns/` and leave a timeline note. When it becomes a published article, add the URL to the page.

An agent should not apply an idea page as practice.

## Log

Record seeds and later edits in [log.md](log.md). Keep dated lines there and in each page's `## Timeline`.
