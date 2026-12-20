---
type: principle
title: Empirical behavioral proxies
status: active
tags:
  - measurement
  - quality
  - evals
sources:
  - "[[sources/harvey-command-center-analytics-agent]]"
related:
  - "[[principles/risk-first-discovery]]"
  - "[[patterns/agent-tool-feedback]]"
---

# Empirical behavioral proxies

Measure subjective quality with a three-timescale behavioral triad. Use it for AI responses and for UI or product changes when surveys get little response and a single usage metric is noisy.

1. **Immediate positive action.** Export, copy, or apply rate. The output was useful enough to take out of the tool.
2. **Immediate negative friction.** Negative-sentiment follow-up, undo, or retry. Catches frustration and errors quickly.
3. **Long-term retention or trust.** Return rate. Catches silent churn after people have relied on the output.

Read the three together. A rise in exports with a rise in negative follow-ups is not a win. Stable exports with falling returns is not a win either.

## Caveats

- Perceived utility is not ground truth. A confidently wrong output still gets exported. Pair the triad with periodic ground-truth spot checks.
- The triad is a strong regression guardrail and a dangerous direct optimization target. Once a team tunes for export rate or return rate, Goodhart's Law applies: the number moves and the underlying quality may not.

Source: [[sources/harvey-command-center-analytics-agent]].

---

## Timeline

- **2026-12-20:** Seeded from the Harvey Command Center note on export rate, negative follow-up, and return rate as quality signals.
