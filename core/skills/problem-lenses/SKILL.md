---
name: problem-lenses
description: >
  Use when the user wants a problem, plan, or idea broken down or thought
  through from several angles before solutions are compared, asks what a plan
  is getting wrong or missing, or wants its knowns, unknowns, and risks mapped.
  Works through five frameworks and merges them into one ranked page. Not for
  routine questions, code review (review-lenses), sizing effort (decision-tree), one deep
  first-principles pass (first-principles), or choosing between solutions
  (solution-shootout).
---

# Problem lenses

Break a problem down with several frameworks, then merge the results into one page. The frameworks **find** things. Known or unknown, high or low risk, and obvious or non-obvious **sort** what they found, so never run those as frameworks of their own.

Skip this for a low-risk or routine question. Size the risk with [decision-tree](../decision-tree/SKILL.md) if unsure.

```mermaid
flowchart LR
  B[Brief: one question] --> L[Five frameworks, in turn]
  L --> M[Merge duplicates]
  M --> C[Check claims]
  C --> S[Sort: known, risk, non-obvious]
  S --> P[One ranked page and the first test]
```

## 1. Brief

Write one question, the sources to read, and what is already decided. If the question is unclear and a wrong guess would waste the work, ask. Read the sources before step 2.

## 2. Work through the frameworks

One agent does all five in turn. Finish each one's notes before starting the next, and do not drop a finding because an earlier framework disagrees with it.

| Framework | Ask |
| --- | --- |
| First principles | What is the goal without naming a solution? Which beliefs carry the plan, and which are checked facts? |
| Premortem | It is six months later and this failed. What killed it, and what was the earliest sign? |
| User's job | Walk the person's real day. When would they reach for this, what do they use now, and where would they stop? |
| Systems and incentives | Who does the upkeep, and what do they get for it? Where does the bottleneck move? How could each target be met while the goal is missed? |
| Inversion and outsider | How would you guarantee failure, and what already resembles that? What would an expert from another field find strange? |

Swap one out when another framework clearly fits the problem better. For a deeper run of the first, use [first-principles](../first-principles/SKILL.md).

**Fan out only when** the decision is costly to reverse, or the user asks. Then run one agent per framework in parallel, each with the same brief and its own row of the table, on a cheaper model. Have each return one-line claims with evidence, and merge them yourself. In one informal, unblinded trial (one plan, one model), fanning out cost about five times the tokens: five agents found five plan-changing points, and one agent found four of them.

## 3. Merge and check

1. Combine findings that make the same claim. Keep the names of the frameworks behind each one.
2. Drop anything the sources already say, unless it is wrong or ranked wrong there, or the user asked for the knowns to be listed. A question the sources raise but leave open is not said: keep it if it could change the plan.
3. Check each claim that would change the plan if true against the code, the documents, or a primary source. Drop a claim the check disproves. Agreement between frameworks is not proof.
4. Mark a finding **non-obvious** when the sources do not say it and a plain first read of the problem would miss it.
5. Keep real disagreements. Show both sides instead of averaging them.

## 4. Sort

**Known** means you confirmed it, in step 3 or directly in the sources. Everything else is unknown, including a claim you could not check. If the fact is confirmed but its effect on the plan is a guess, mark it known and label the effect "inference" in the evidence. Risk is impact × uncertainty for an unknown, and impact × likelihood for a known. **High** means it could change the plan or make the work fail. Everything else is low.

| | High risk | Low risk |
| --- | --- | --- |
| **Known** | Fix it or design around it | Just act |
| **Unknown** | Test first | Learn it while building |

## 5. Output

One page, at most 10 findings, highest risk first, and unknown before known at the same risk:

```markdown
**Bottom line:** <one sentence: what should change>

| # | Finding | Known? | Risk | Evidence |
| --- | --- | --- | --- | --- |
| 1 | ★ <claim> (<frameworks that raised it>) | Unknown | High | <file and line, source, or "inference"> |

★ = non-obvious

**Disagreements:** <both sides, or leave this line out>
**Do first:** <the fix for the top finding if it is known, or its cheapest test if unknown, with a pass/fail threshold set before running it>
```

## Related

- [review-lenses](../review-lenses/SKILL.md): the partner skill for reviewing a code change.
- [solution-shootout](../solution-shootout/SKILL.md): comparing solutions once the problem is clear.
- [product-discovery](../product-discovery/SKILL.md): where product assumptions and tests are recorded.
