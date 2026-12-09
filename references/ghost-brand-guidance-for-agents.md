---
title: ghost: brand intelligence for your agents
url: https://x.com/writesdavid/status/2130673788492607988
author: David Hamilton
saved: 2026-12-09
tags: brand-consistency, design-system, ui-reference
related_skills: ux-review
---

# ghost: brand intelligence for your agents

David Hamilton (@writesdavid), open source at Block, on X, 2026-12-09. The post links to the open-source repo [block/ghost](https://github.com/block/ghost) (Apache-2.0, early preview). Stephen shared it as a reference for keeping a homogeneous, brand-aware UI. Saved 2026-12-09.

## Summary

- The post's argument is that you don't need a special "design" model to get good, on-brand UI. If the team can say what it wants, an open-source tool that feeds that intent to the agents you already use is enough. ghost's command-line tool doesn't call a model itself and needs no API key. In the replies, the author sums it up as models producing the most likely thing, while ghost tries to make your brand the most likely thing.
- ghost is a brand-guidance package kept in the repo, plus a small CLI and an agent skill. The package is a folder of markdown files, `.ghost/`, holding a manifest, a glossary of the brand's own terms, a `brand.md` that applies to every task, guidance files for broad decisions (color, type, layout, motion, voice, controls, composition) or for single situations, a `materials/` folder pointing at tokens, examples and source files, and optional review checks.
- Each guidance file says in a `for` line which situations it applies to, and its body states the decision. A decision is written once, at the broadest level where it holds. Starter guidance the agent drafts is treated as provisional until a person confirms it, and brand-defining choices should be asked about, not invented.
- Selection is done by the agent, not by a search engine. Before a task, `ghost gather` lists the complete menu of guidance without ranking or filtering it. The agent picks every item that applies, and `ghost pull` delivers the full text plus the linked materials. That way the agent sees what exists but loads only what the task needs, instead of stuffing a whole style guide into every prompt.
- Review is kept apart from generation. Optional checks in `.ghost/checks/` are review instructions that point at the guidance they enforce, and `ghost review` assembles the diff, the relevant guidance and the checks into a packet for an agent to assess. Checks never go into the generation menu, so the model isn't writing to the test. A person still judges the result.
- It sits next to other consistency tools rather than replacing them: repo-wide rules in `AGENTS.md`, machine-readable values in design tokens, implementation in a component library, and artwork in design files. ghost holds the broad brand stance and the situational decisions that tie those together.
- The starter package includes checks for the common "AI-looking" defaults: cards that lift on hover, default indigo or purple accents, unrequested dark themes, gradients and gradient text, glassmorphism, one-sided color stripes, cream backgrounds, emoji as icons, stock headings, celebratory success copy, and the big-number hero template. Its own example guidance also writes down anti-goals (what the brand is not) next to what it is.
- Caveats: ghost is an early preview and can ship breaking changes in minor versions. In the thread, the author says brand intent still comes from humans, and positions ghost as codifying that intent so it can be reflected in code and checked like code. It does not learn a brand on its own.

## How we use it

Reference for keeping app UI consistent and on-brand: write down each app's confirmed brand decisions as markdown in its repo, have the agent pick and read the relevant ones before building UI, and review the result against checks tied to those decisions. It is reference material, not a requirement.
