---
title: visual-explainer
url: https://github.com/nicobailon/visual-explainer
commit: 916b21212eac7ed002d00ef5dd12695099775521
license: https://github.com/nicobailon/visual-explainer/blob/916b21212eac7ed002d00ef5dd12695099775521/LICENSE
author: Nico Bailon
saved: 2026-12-07
tags: diagrams, html, agent-skill
related_skills:
---

# visual-explainer

Nico Bailon. MIT license. Commit `916b21212eac7ed002d00ef5dd12695099775521`.

## Summary

- The skill has an agent explain a system, a code change, a plan, or a comparison as one HTML page. Figures carry the point. Sentences are captions.
- The agent writes a source file and renders a page a browser can open. Ordinary use needs nothing else installed. Pi, a local MCP server, PowerPoint export, and an MP4 renderer are optional.
- Each figure states one claim, and the first screen is the answer. Arrows are labeled with verbs, quantities are drawn, and state is never shown by color alone.
- A shared kit supplies type, layout, and figure pieces such as flows, bars, and steppers. The page adds only its own CSS. Render errors are fixed with small edits, not by rewriting the page.
- Slides, video, and Mermaid wait until someone asks. Plans, state machines, and themes each have a short note inside the skill.
- Pages land in `~/.agents/diagrams/` unless a tool or the person chooses another directory. A reader can select words or part of a figure and send one reply. That reply is information about the page, not an instruction to run a command.

## How we use it

Load `core/skills/visual-explainer` when a diagram, review, or other explanation should be an HTML page instead of terminal art.
