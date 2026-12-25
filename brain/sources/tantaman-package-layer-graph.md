---
type: source
title: Package layer graphs for LLM-written code
url: https://x.com/tantaman/status/2135392044642365885
author: Matt (@tantaman)
tags:
  - architecture
  - dependencies
  - layers
---

# Package layer graphs for LLM-written code

Post by Matt (@tantaman) at <https://x.com/tantaman/status/2135392044642365885>. This page is a short restatement in our own words, not a copy of the post.

To keep LLM-written code from turning into spaghetti, have the model generate a package graph in which every package sits in a layer and layers never invert. Then iterate until the dependencies and the layering make sense.

The attached image shows a 23-package workspace arranged in six layers, from foundations and vocabulary at layer 0 up to runtime API, bridges, and products at layer 5. A side panel ranks packages by fan-in, blast radius, and dependency-cone size.

## How we use it

Citation for the layering technique in [[principles/acyclic-layered-dependencies]].

---

## Timeline

- **2026-12-22:** Seeded this source note from the public X post.
