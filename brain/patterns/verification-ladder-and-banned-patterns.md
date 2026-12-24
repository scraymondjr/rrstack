---
type: pattern
title: Verification ladder and banned patterns
status: active
tags:
  - verification
  - lint
  - testing
related:
  - "[[patterns/deterministic-risk-floors]]"
---

# Verification ladder and banned patterns

When AI makes generating code cheap, verification becomes the product. Spend roughly 30% of the effort building and 70% verifying.

Climb a ladder from cheapest to strongest:

1. Static checks: types and linters.
2. Tests: unit, property, contract, golden, differential, fuzz, and mutation.
3. Runtime assertions and observability.
4. Formal methods, such as Lean or TLA+, where the invariants justify the effort.

## Banned-pattern loop

Mine incidents, bug-fix commits, reverts, and review comments. Identify bug-prone patterns and language features. Rank them by bug rate. Codify hard lint rules with safer alternatives. Auto-fix existing usages. Retire rules that do not earn their keep.

A concrete copy-in example is [tooling/react/no-use-effect](../../tooling/react/no-use-effect/): a hard ban on React `useEffect` in a repo that opted in.

Related: [[patterns/deterministic-risk-floors]].

---

## Timeline

- **2026-12-20:** Seeded with the 30/70 build-verify split, the verification ladder, and the banned-pattern loop.
