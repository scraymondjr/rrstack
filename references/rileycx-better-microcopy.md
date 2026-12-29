---
title: better-microcopy
url: https://github.com/rileycx/better-microcopy/tree/main/skills/better-microcopy
commit: f9b2acd00367720aee73ebc77cc2619f1fd75f0e
license: https://github.com/rileycx/better-microcopy/blob/f9b2acd00367720aee73ebc77cc2619f1fd75f0e/LICENSE
author: Riley Hennigh (rileycx)
saved: 2026-12-28
tags: ux, ui-writing, microcopy, agent-skill
related_skills: [better-microcopy, ui-craft, ux-review]
---

# better-microcopy

Riley Hennigh. License: Zero-Clause BSD (0BSD), a permissive license that does not require attribution; we still include it. [License at the pinned commit](https://github.com/rileycx/better-microcopy/blob/f9b2acd00367720aee73ebc77cc2619f1fd75f0e/LICENSE). Upstream commit `f9b2acd00367720aee73ebc77cc2619f1fd75f0e`.

## Summary

- A single-file skill for writing, implementing, and reviewing the text inside desktop and mobile products. The goal is text short enough to scan that still lets people predict the result of an action.
- The agent first checks the real behavior in code or existing strings, and asks rather than inventing a policy, date, or promise.
- It writes the control labels first, then keeps only the supporting details needed to avoid a misunderstanding.
- Its checklist covers what data an action touches, who gets access, the consequences of cancelling or deleting, and the difference between empty, loading, failed, and completed states.
- The author derived the rules from 200 desktop web and iOS screens and compared model answers on paired writing tasks. Upstream reports better results with the skill, while noting that a one-sentence prompt came close and that no human comprehension study was run.

## How we use it

Adapted as `core/skills/better-microcopy/`; `ui-craft` and `ux-review` point to it for the words inside a product.
