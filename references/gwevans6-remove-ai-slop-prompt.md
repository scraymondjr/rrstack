---
title: "Add this prompt to your design prompts to remove the AI slop from them"
url: https://x.com/gwevans6/status/2137586906267357289
author: Grant (@gwevans6)
saved: 2026-12-28
tags: ui-design, ux, ai-generated-ui, space-efficiency, progressive-disclosure
related_skills: [ui-craft, ux-review]
---

# Remove the AI slop from design prompts

Grant (@gwevans6) on X. A follow-up to his [list of repeated AI UI corrections](gwevans6-ai-ui-corrections.md).

## Summary

- Grant shares a two-sentence prompt to add to design prompts. In our words: make the page scannable and space-efficient, lead with the most important information, and reveal detail as the user drills in. Drop text that does not help the user decide or act, leave out explanatory sublabels, and put secondary details in tooltips.
- The attached comparison shows the same issue page generated one-shot by Opus 5.6, then generated again with the prompt added.
- Before, a summary card at the top takes about a quarter of the screen: a multi-line explanation, an inline code snippet, and helper text beside the main button. After, it is one line, a row of metadata, and the button.
- Before, rows carry explanatory sublabels and repeated type tags, and the facet lists are expanded, so each item uses extra height. After, rows are single-line and dense, and facets collapse behind a disclosure.
- Before, verbose headers and padded cards push the stack trace and activity feed below the fold. After, the whole page, including the stack trace and activity, fits in view.

## How we use it

The build-time rules are in [`ui-craft`](../core/skills/ui-craft/SKILL.md), and [`ux-review`](../core/skills/ux-review/SKILL.md) flags these three layout failures on the rendered screen.
