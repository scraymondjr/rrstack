---
name: decision-tree
description: >
  Use when making a decision about what to do or how much design effort to
  spend, such as choosing between acting now and planning first, or breaking a
  risky effort into checkpointed steps.
---

# Decision tree

Run this to decide what to do and how much design effort it deserves. Risk sets the effort.

```mermaid
flowchart TD
  D[Decision: what to do or how much design effort to spend] --> R[First: evaluate, understand, and categorize the risks]
  R --> L{Risk level?}
  L -->|Low| J[Just do it: little time on design, act, keep it easy to undo]
  L -->|High| V{Expected value there?}
  V -->|No| S[Stop or reshape]
  V -->|Yes| P[Plan: break into many low-risk chunks, biggest unknowns first]
  P --> C[Run next chunk]
  C --> K{Checkpoint: go, no-go, or reshape?}
  K -->|Go| E[Re-evaluate the whole problem with new evidence]
  K -->|Reshape| E
  K -->|No-go| S
  E -->|Risk now low| J
  E -->|Plan done| F[Done]
  E -->|Risk still high, value still holds| P
  E -->|Value no longer holds| S
```

## Categorize the risks

1. List what could be wrong, by [product-discovery](../product-discovery/SKILL.md) assumption type: desirability, usability, feasibility, viability, ethics-safety.
2. Rank each by impact × uncertainty. The top ones are the biggest unknowns.
3. Set the level of the decision: low or high.

**Working rubric:**

| Question | Low | High |
| --- | --- | --- |
| Reversibility: can it be undone? | Easily | Hard or not at all |
| Blast radius: what does it touch? | Small and contained | Wide: many people or systems |
| Cost of being wrong | Cheap, and a test, check, or reviewer would show it quickly | Expensive, or nobody would notice |

Low means all three answers are in the Low column. Otherwise it is high.

**Answer with facts, not with how the work feels:**

- **Undo:** name the one step that puts everything back. If you cannot name it, the answer is not "easily".
- **Blast radius:** count who or what is affected before that undo: other people, live users, money, private data.
- **These do not make work high risk alone:** a large diff, unfamiliar code, or a scary word such as "auth" or "delete".
- **Not sure is not high risk.** It is a missing fact. Look it up, test it, or ask a fresh reviewer, then answer again.

**High is often a fixable state.** Before you treat a step as high risk, try to make it low: take a backup, use a branch or a preview, do a dry run, ship it switched off, or split it. Never split or reword work to hide a step that stays high risk.

## Low risk

Just do it. Spend little time thinking and designing a perfect solution. Act, and keep the work easy to undo.

## High risk

1. **Confirm the expected value is there.** If it is not, stop or reshape before planning. To name the value: revenue, lower costs (including risk reduction), or quality ([feature value hierarchy](https://github.com/scraymondjr/rrstack/blob/main/brain/principles/feature-value-hierarchy.md)).
2. **Plan in chunks.** Break the problem into many low-risk items. A chunk that is still high risk needs splitting. Put first the chunks that retire the biggest unknowns.
3. **Set each checkpoint before running its chunk:** the evidence to collect and the threshold it must meet.
4. **At each checkpoint,** call it:
   - **Go:** continue.
   - **No-go:** stop.
   - **Reshape:** change the remaining plan.
5. **Re-evaluate the whole problem** with the new evidence (after a go or a reshape). Is the risk still high? Does the expected value still hold? If the risk is now low, just do the rest. If the value no longer holds, stop. If the risk is still high and the value holds, re-plan the remaining chunks.

## Output

```markdown
**Decision:** <what is being decided>
**Risk category:** <desirability / usability / feasibility / viability / ethics-safety, with the biggest unknowns>
**Risk level:** <low | high> because <reversibility, blast radius, cost of being wrong>
**Expected value:** <value, and whether it justifies the work>

| # | Chunk | Unknown it retires | Evidence and threshold | Result (go / no-go / reshape) |
| --- | --- | --- | --- | --- |
| 1 | | | | |
```

For low risk, write the decision and risk lines, then act.

## Related

- [product-discovery](../product-discovery/SKILL.md): whether it is the right thing to build, and how to test assumptions.
- [first-principles](../first-principles/SKILL.md): when the framing itself may hide a false assumption.
- [Risk-based decision tree](https://github.com/scraymondjr/rrstack/blob/main/brain/patterns/risk-based-decision-tree.md): the brain page.
