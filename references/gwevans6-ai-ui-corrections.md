---
title: Repeated AI UI corrections from 4,000+ Claude Code sessions
url: https://x.com/gwevans6/status/2135441238375489556
author: Grant (@gwevans6)
saved: 2026-12-22
tags: ui-design, ux, ai-generated-ui, frontend
related_skills: [ui-craft, ux-review]
---

# Repeated AI UI corrections from 4,000+ Claude Code sessions

Grant, founding engineer at Gauge, on X.

## Summary

- The source is Opus 5.6's analysis of more than 4,000 of Grant's Claude Code sessions, covering over 7,000 UI corrections across 12 months. It lists the mistakes AI repeats and how to fix them.
- Generated screens say too much. Cut helper text and repeated facts, and use plain words the customer knows.
- They also show too much. Remove data nobody acts on, extra borders and badges, and decoration that carries no meaning.
- Layout should show what belongs together, keep controls beside what they change, and stay still while states change.
- Behavior should be predictable: whole rows click, loading does not flicker, one action is primary, and views survive a refresh.
- Reuse what the product already has, and have the agent critique and trim its own work before showing it.

## How we use it

We restated the general observations, in our own words and order, in [`core/skills/ui-craft`](../core/skills/ui-craft/SKILL.md), applied at build time, and linked it from [`ux-review`](../core/skills/ux-review/SKILL.md), which covers the review after building.

We intentionally left out three taste-specific items. A project can still adopt them in its own `USER_EXPERIENCE.md`.

- Straight-line charts with square marks, and always showing isolated points.
- Logos instead of words for brands, dependencies, and integrations.
- Studying Mobbin or similar for inspiration.
