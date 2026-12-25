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

Read the three together. A rise in exports with a rise in negative follow-ups is not a win. Stable exports with falling returns is not a win either. The [worked examples](#worked-examples) below apply this to three different objectives.

## Caveats

- Perceived utility is not ground truth. A confidently wrong output still gets exported. Pair the triad with periodic ground-truth spot checks.
- The triad is a strong regression guardrail and a dangerous direct optimization target. Once a team tunes for export rate or return rate, Goodhart's Law applies: the number moves and the underlying quality may not.

Source: [[sources/harvey-command-center-analytics-agent]].

## Worked examples

Each example uses the same walk from a hard-to-measure objective to a small set of monitored signals.

```mermaid
flowchart LR
  O[Hard-to-measure objective] --> B[List behaviors that differ when it is met]
  B --> S[Sort: causal or merely correlated]
  S --> T[Pick one signal per timescale]
  T --> G[Ground-truth spot check]
  G -->|signals disagree with truth| S
```

Sorting rule for a candidate signal:

- **Closer to causal.** The behavior only happens because the objective was met: the person relied on the output and took on a cost or a risk by doing so. Degrade quality and this signal should fall.
- **Merely correlated.** The signal moves with volume, UI placement, or user mix, and can be pushed without quality changing. Keep it as context or reject it.

The sort is a hypothesis until a spot check or a holdout confirms it.

### 1. Developer product: docs search

**Objective:** the developer found the answer they needed. Nobody fills in a "was this helpful" form.

**Naive proxies to reject:** click-through rate (a click is a guess, not an answer), searches per session (more searching often means failing), time on page (reading and being lost look the same).

| Timescale | Signal to monitor | Causal or correlated | Trap |
| --- | --- | --- | --- |
| Immediate positive | Copies a code block or command from the opened result | Closer to causal: they took the answer into their own work | A larger copy button lifts the rate with no better answers |
| Immediate negative | Rewords the query soon after opening a result, or files a support ticket in the same session | Closer to causal: the result did not answer | Low rephrasing can also mean people gave up |
| Long-term trust | Next question starts in search again, not in the support channel | Correlated: also moves with team habits and new hires | Removing the support link "improves" it |

**Read together:** copies up and rephrasing up means partial answers. Both flat while return-to-search falls means people stopped trying.

**Validate and re-calibrate:** on a regular cadence, sample queries and have a maintainer judge whether the top result answers the question. Compare the judged rate with the copy and rephrase signals on the same sample. If they disagree, such as copied snippets that were out of date, change the signal definition, not the target.

### 2. Agent workflow: coding agent

**Objective:** the delegated task was done correctly and to the intent of the request, not just reported as done.

**Naive proxies to reject:** tasks the agent marks complete (self-report), tests passing (the agent can weaken or delete the test), lines or tokens produced (volume).

| Timescale | Signal to monitor | Causal or correlated | Trap |
| --- | --- | --- | --- |
| Immediate positive | Change is merged with little human rewriting | Closer to causal: a person accepted responsibility for it | Tuning for merge rate favors small, safe tasks and rubber-stamp reviews |
| Immediate negative | Same task re-prompted, human takes over mid-task, or the change is reverted | Closer to causal: each is a direct cost of a bad result | Reverts lag, so a quiet week is not a clean week |
| Long-term trust | The same person delegates again, and hands over larger tasks over time | Correlated: also moves with workload and mandates | Required usage makes return rate meaningless |

**Read together:** merge rate up while task size shrinks is a retreat, not a win. Merge rate up with later reverts up is confidently wrong work getting through review.

**Validate and re-calibrate:** audit a sample of merged tasks against the original request and against acceptance checks the agent could not edit. Track what the audit finds that review missed. If audited correctness drops while merge rate holds, the proxy has drifted: tighten "little rewriting" or add the audit result as a guardrail.

### 3. Business and ops: incident runbooks

**Objective:** an on-call responder who is not the system expert can resolve the incident from the runbook.

**Naive proxies to reject:** number of runbooks, page views, last-updated date (all activity, none are outcomes), and time to resolve on its own (confounded by incident severity and who happened to be on call).

| Timescale | Signal to monitor | Causal or correlated | Trap |
| --- | --- | --- | --- |
| Immediate positive | Responder runs the runbook's commands and reaches the last step | Closer to causal: the steps were usable under pressure | Step check-offs can be clicked through without doing them |
| Immediate negative | Escalates to the expert after opening the runbook, or abandons it partway | Closer to causal: the runbook failed at a known step | Penalizing escalations suppresses them and lengthens incidents |
| Long-term trust | In later incidents of the same kind, responders open the runbook first and resolve without escalation | Correlated: also moves with incident mix and team turnover | Fewer incidents of that kind looks like falling use |

**Read together:** completion up while escalation stays flat means steps are followed but do not fix the problem. Escalation down while first-open falls means responders now skip the runbook and message the expert directly.

**Validate and re-calibrate:** ask one question in each post-incident review: did the runbook resolve it, and if not, at which step did it fail. Periodically run a drill with a responder who has never handled that system. Where the drill and the signals disagree, fix the signal definition first, then the runbook.

### What the examples share

- The causal candidates are costly actions: copying into real work, merging, acting during an incident. Cheap actions such as views and clicks are correlated at best.
- The long-term signal is the easiest to confound. Use it to catch silent churn, not to rank changes.
- Every example monitors the triad as a guardrail and puts the ground-truth sample, not the proxy, in charge of what the proxy means.

---

## Timeline

- **2026-12-20:** Seeded from the Harvey Command Center note on export rate, negative follow-up, and return rate as quality signals.
- **2026-12-24:** Added worked example use cases walking through choosing causal and correlated proxy metrics for hard-to-measure objectives.
