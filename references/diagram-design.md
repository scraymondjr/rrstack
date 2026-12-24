---
title: Diagram Design
url: https://github.com/cathrynlavery/diagram-design
commit: bba73a8115d619bf7b48256b1bf81d5351f26463
license: https://github.com/cathrynlavery/diagram-design/blob/bba73a8115d619bf7b48256b1bf81d5351f26463/LICENSE
author: Cathryn Lavery
saved: 2026-12-07
tags: diagrams, svg, editorial-design
related_skills:
---

# Diagram Design

Cathryn Lavery. Saved 2026-12-07.

## Summary

- Diagrams are single HTML files with the drawing inline as SVG. The look is editorial: a paper background, ink for most marks, and one or two accent nodes. Shadows, glow, and a default diagram-tool layout are treated as failures.
- Choose a semantic pattern when the point is behavior, state, or risk, then a visual type for the layout. The skill ships references for architecture, sequence, state, data models, charts, and many other types. Load the matching reference before drawing.
- Keep a diagram sparse. A handful of nodes and connections is the budget, and a table or a paragraph is the right output when a picture would not teach more.
- Connectors stay orthogonal, labels sit on opaque gaps, and arrows do not travel through unrelated boxes. Scripts in the skill check geometry, accessible SVG markup, and a single self-contained file.
- Color and type live in a style guide that a project can replace with its own brand. Light, dark, and long-form templates are the starting points. Motion is optional and the still frame has to carry the whole meaning.
- draw.io, Mermaid, Excalidraw, and PlantUML imports keep the content (nodes, links, groups) and redraw it. They do not reuse the source coordinates or the source styling.
- The icon snippets are monochrome and credited per icon. Stroked marks come from Tabler Icons, filled brand marks from Simple Icons, log-z/logos, and Devicon, each under that project's license.

## How we use it

The `diagram-design` skill in `core/skills/diagram-design/` is this source, copied in so an agent can draw an editorial HTML/SVG diagram from the installed skill. We added a layered architecture type to it, with a worked example.
