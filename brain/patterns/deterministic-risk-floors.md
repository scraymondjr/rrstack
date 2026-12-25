---
type: pattern
title: Deterministic risk floors
status: active
tags:
  - review
  - risk
  - auto-merge
related:
  - "[[patterns/verification-ladder-and-banned-patterns]]"
---

# Deterministic risk floors

In automated or LLM pull-request review, deterministic path rules set a hard minimum risk floor. CI workflows, scripts, secrets, and third-party code are examples of paths that floor at `high`.

An LLM reviewer can raise the risk level. It cannot lower it. Auto-merge stays blocked whenever the verdict is not approve or the risk is `high`.

The rubric that encodes this for this repository is [REVIEW.md](../../REVIEW.md).

Related: [[patterns/verification-ladder-and-banned-patterns]].

---

## Timeline

- **2026-12-20:** Seeded from this repository's review rubric: path floors, LLM raise-only, and the auto-merge block on high risk.
