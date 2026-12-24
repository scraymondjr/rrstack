---
type: principle
title: Dependencies as first-class risks
status: active
tags:
  - dependencies
  - risk
  - delivery
related:
  - "[[principles/risk-first-discovery]]"
---

# Dependencies as first-class risks

External and cross-team dependencies are a recurring silent project killer. Track them inside a broader risk taxonomy, alongside technical, compliance, data quality, capacity, and partner risks, from intake through delivery. Each dependency needs an owner, likelihood, impact, and mitigation.

## Gate rule

No plan is delivery-ready while it has an unconfirmed critical dependency. A critical dependency needs a named owner and a confirmed commitment, or an explicit fallback or mock.

Related: [[principles/risk-first-discovery]].

---

## Timeline

- **2026-12-20:** Seeded with the intake-to-delivery tracking rule and the unconfirmed-dependency gate.
