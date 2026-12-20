---
type: principle
title: Risk-first discovery
status: active
tags:
  - discovery
  - risk
  - evals
related:
  - "[[principles/dependencies-as-first-class-risks]]"
  - "[[principles/feature-value-hierarchy]]"
  - "[[principles/empirical-behavioral-proxies]]"
related_skills:
  - product-discovery
  - product-model
---

# Risk-first discovery

Delivery verifies that software matches the spec. Discovery retires risk before building.

Discovery outputs a decision plus evidence: a validated spec, a budget, and retired risks. Use assumption checks, spec linters, cheap throwaway spikes, and adversarial premortems.

## Uncertainty stop rule

Give discovery a budget, not an estimate. Stop the moment the next question costs more to answer upfront than to absorb in delivery. Over-discovery is a failure mode too.

## Inner and outer loop

Evals are the outer loop. They verify and adjust the inner loop that generates outputs. That split applies to discovery and to delivery.

Related: [[principles/dependencies-as-first-class-risks]], [[principles/feature-value-hierarchy]], [[principles/empirical-behavioral-proxies]].

Related skills: `product-discovery`, `product-model`.

---

## Timeline

- **2026-12-20:** Seeded with the delivery-vs-discovery split, the uncertainty stop rule, and the eval outer loop.
