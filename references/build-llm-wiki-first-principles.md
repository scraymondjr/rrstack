---
title: Build an LLM Wiki From First Principles
url: https://www.decodingai.com/p/build-llm-wiki-first-principles
author: Paul Iusztin
saved: 2026-12-05
tags: llm-wiki, knowledge-base, context-engineering
related_skills:
---

# Build an LLM Wiki From First Principles

Paul Iusztin, Decoding AI. Published 2026-10-20. Saved 2026-12-05.

## Summary

- An LLM wiki is a knowledge graph made of markdown. Sources go in, and the model writes derived pages that link to each other and back to the sources. Karpathy describes the wiki as a persistent, compounding artifact. Iusztin keeps one wiki per project and deletes it when the project ends.
- On disk, `raw/` is an immutable copy of what was ingested, and `wiki/` holds the derived pages: an index, an overview, one source page per raw file, plus entities (things you can point at) and concepts (ideas). An append-only log records what changed. The agent queries `wiki/`, not the raw pile. Obsidian can draw the graph, but any editor works.
- Ingest copies each item once, keyed by slug, then writes its source page. An entity or concept gets its own page only after at least two distinct sources mention it. A later edit rewrites that source page and the pages linked to it. It does not rebuild the whole wiki, and it never edits `raw/`.
- Folder indexes are rebuilt by a script from page front matter, not by the model. A query climbs a short ladder and stops early: the root index, one or two section indexes, then one to three already-synthesized pages, and only then a source page or a raw file. Each claim should cite the page it came from. If the wiki does not know, the agent says so.
- Counting mentions and rebuilding indexes stay in scripts, because that work is deterministic and a model will sometimes miscount. A smaller model can do ingestion. A larger model then queries a few curated pages instead of the whole corpus. The skill file stays thin and loads layout and page templates only when it is about to write.
- New origins (local files, articles, repos, video, threads) are small adapters that each emit one raw artifact with the same fields. After `raw/`, the rest of the pipeline does not care where the item came from. A repo is summarized in a short architecture page and read more deeply only when a question needs it. Fetching and source-page writes can run in parallel. Pages that combine sources wait until every source page exists.
- Questions are themselves data. A single-concept answer stays an answer. A synthesis across two or more pages, or an answer you ask to keep, becomes a note. A question the wiki cannot answer is recorded as open. A repo question the architecture page cannot answer sends the agent into the clone, and the note it writes can re-enter ingest. Saving every answer would bury the graph.
- The pattern fits personal memory scoped to one project, article, or feature, then thrown away. It is a poor fit for a one-off question over a pile of files, for product memory that has to serve many users (use a database), and for mirroring a codebase. The repo is already the graph a coding agent knows how to walk.

## How we use it

When a skill in this repo needs project-scoped agent memory, follow this shape: immutable sources, derived markdown pages, script-built indexes, and a query path that reads the index before any raw file.
