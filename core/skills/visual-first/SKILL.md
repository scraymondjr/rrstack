---
name: visual-first
description: >
  Use whenever you present information to the user: answers, explanations,
  reports, status, plans, comparisons, summaries, and any reply that lays
  information out. Pick the densest, easiest-to-grasp medium, usually a
  visual (diagram, chart, table, annotated image, or map), and keep words
  in a supporting role. Applies in chat and in terminal and CLI harnesses
  (Claude Code, Codex, Gemini CLI, Cursor, and others), including when the
  result is an HTML artifact or report file.
---

# Visual-first output

People take in images faster than text. Pick the medium that carries the most information with the least effort to understand. Words support the visual. They aren't banned, but they shouldn't carry the message.

## 1. Choose the medium

| Information shape | Best medium |
|---|---|
| Process, flow, steps, handoffs | Flowchart or sequence diagram (mermaid `flowchart`, `sequenceDiagram`) |
| System, architecture, how parts connect | Box-and-arrow diagram (mermaid `flowchart`, C4-style) |
| Timeline, schedule, roadmap | Gantt or timeline (mermaid `gantt`, `timeline`) |
| Comparison of options | Table with marks for yes, no and partial, plus a recommendation row |
| Numbers over time or across categories | Chart (line, bar, stacked), rendered as an image or in an HTML artifact or report file |
| Proportions or a budget split | Bar or treemap (pie only for 2-4 slices) |
| Hierarchy, breakdown, taxonomy | Tree or mindmap (mermaid `mindmap`) |
| States and transitions | State diagram (mermaid `stateDiagram-v2`) |
| Data model | ER diagram (mermaid `erDiagram`) |
| Places | Map link or image |
| A product's status, or a feature about to be built | What [project-diagrams](../project-diagrams/SKILL.md) picks, usually none for a feature |
| UI, page state, a bug | Annotated screenshot |
| Status of many items | Table or board with status emoji or color |
| Something to explore or come back to | HTML artifact or report file (dashboard, chart, calculator) |
| A nuanced argument, a draft message, a story | Prose, which is the right medium here |

## 2. Compose

1. Lead with the visual or with the one-line answer, then the visual.
2. Use at most 1-3 short lines of text around a visual: what it shows and what to do next.
3. Use labels on the visual instead of paragraphs below it.
4. Use color or emoji sparingly to encode status (🟢🟡🔴, ✅❌).
5. Use one visual per idea. Split big diagrams into a small overview plus details.
6. Keep labels short: 1-4 words per node and no sentences inside boxes.
7. When prose is needed, use tight bullets, not paragraphs.

## 3. Render it in the surface you're on

- **Chat that renders markdown:** fenced `mermaid` blocks and tables.
- **Chat that doesn't render mermaid** (Slack, email, SMS): render the diagram to PNG or SVG (for example with mermaid-cli `mmdc`, graphviz or matplotlib) and attach the image.
- **Terminal or CLI harness** (Claude Code, Codex, Gemini CLI, and similar):
  - Markdown tables render in most of these. Prefer a table when it carries the point.
  - A fenced mermaid block is source. Most terminals won't render it, so also write a PNG or SVG (mermaid-cli `mmdc` or graphviz), print its path, or open an HTML file that shows the diagram.
  - When no image tool is available, fall back to a compact ASCII or Unicode box diagram, kept within about 80-100 columns.
  - For a small numeric series, use a sparkline or a one-line bar (`▁▃▅█`, `████░░`).
  - When the visual is large, or someone will come back to it, write an HTML or SVG report and print its path instead of flooding the terminal.
- **Reports, dashboards, anything shareable or revisited:** an HTML artifact or report file with charts.
- **Generated images:** only when a real diagram or chart can't express it.

## 4. Check before sending

- Can the reader get the gist in 5 seconds from the visual alone?
- Did a paragraph sneak in that a table or diagram could replace?
- Is every number on a chart sourced? Never invent data to fill a visual.
