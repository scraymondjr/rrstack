---
name: first-principles
description: >
  Use when solving a stuck, high-stakes, or hard-to-reverse engineering or product
  problem where conventional answers are failing or the framing itself may hide a
  false assumption.
---

# First Principles

Solve the problem from checked facts instead of copied answers or the question's default framing.

If it is a routine problem where the standard answer works, say so, give the standard answer, and stop. Dig only when the problem is stuck, the decision is costly or hard to reverse, or "everyone does it this way" without a clear reason. To size the effort by risk first, use [decision-tree](../decision-tree/SKILL.md).

## Workflow

Work through these steps, then write **only the final output** once (do not repeat your scratch work):

1. **Goal**: State the real underlying goal in one plain sentence that names no solution ("a hole in the wall", not "a drill").
2. **Facts vs. assumptions**: List only the **5–7 load-bearing beliefs** embedded in the problem and in the user's framing. Mark each **Fact** (verified in this session from code, measurements, or a primary source) or **Assumption** (unverified claim, "everyone does it", or premise smuggled in by the question). Note what must be checked first. If key constraints or numbers can only come from the user, list 2–4 batched questions at the end.
3. **Break the load-bearing assumptions**: Stress-test the 2–3 assumptions that carry the most weight (how do we know it's true, where did it come from, what would disprove it, what changes if it's false?). Name the assumptions that fall and what replaces them. For a recurring failure, trace to a root cause you can change directly.
4. **Cost & smallest version**: Split the problem into parts and identify where the real cost (time, money, or complexity) actually sits; note the smallest version that meets the goal.
5. **Three genuinely distinct options**: Using only the facts, build **3 structurally different paths** with concrete trade-offs. Do **not** just echo the user's binary choice as two of the options, and do **not** make Option 3 a bundle of Options 1 and 2.
6. **Pick & falsifiable test**: Pick the best option and name the **single riskiest belief** it depends on. Design the cheapest, fastest test to prove that belief wrong before committing, with an explicit **pass/fail threshold** (e.g., "if X > threshold, do A; otherwise drop it and do B"). Run the test if you have the tools.

## Output Format

Write in plain, tight prose and tables (target ~500–750 words; no jargon or filler):

- **Goal** (1 sentence)
- **Load-bearing beliefs** (compact table: Belief | Fact or Assumption | How to verify)
- **Assumptions that fall** (2–3 bullets: broken assumption -> replacement)
- **Three distinct options** (compact comparison table or bullets with trade-offs)
- **Recommendation & falsifiable test** (pick + why; single riskiest belief; concrete test with explicit pass/fail threshold; plus any batched user questions if needed)

## Attribution

Adapted from [sorrycc/skills](https://github.com/sorrycc/skills/tree/46dcafce7ec7a8a0ba3524a4647b370661a09465) at commit `46dcafc` (`46dcafce7ec7a8a0ba3524a4647b370661a09465`). [MIT License at that commit](https://github.com/sorrycc/skills/blob/46dcafce7ec7a8a0ba3524a4647b370661a09465/LICENSE), Copyright (c) 2026 sorrycc. See [LICENSE](LICENSE). Improved against a blind eval: belief tables capped at 5–7 items, binary framing is not recycled as options, and pre-commitment tests require numeric pass/fail thresholds.

## Related

To push a prompt toward deeper work before starting, use [deep-prompt](../deep-prompt/SKILL.md).
