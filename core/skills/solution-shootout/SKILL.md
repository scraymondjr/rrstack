---
name: solution-shootout
description: >-
  Use when the user asks for multiple options, a shootout, or 'give me solutions
  to pick from', or for product/feature design work where the user wants
  options: generate 3-5 distinct solutions, have a judge pick the best 2, build
  them as working prototypes when feasible, and present them side by side for
  the user to choose.
---
# Solution shootout

Default bias: working implementations over write-ups. Most solutions should end as something the user can run or click, not only a description.

## 1. Frame
- Restate the problem in one line, plus constraints and success criteria (what 'best' means: cost, speed, revenue, risk, fit with existing plans).
- Decide if prototyping is feasible (code, UI, workflow, script, data pipeline: usually yes; strategy, pricing, legal: usually no). Default to yes when in doubt.

## 2. Generate 3-5 solutions
- Genuinely different approaches, not variations of one idea (build vs buy vs partner vs skip; simple vs ambitious; one wild AI-native option).
- Generate each independently (separate subagents or passes) so they don't converge.
- Each: one-line summary, how it works (3-5 bullets), effort, main risk, and what a minimal prototype would prove.

## 3. Judge
- A separate pass (fresh subagent if possible) scores each against the criteria, 1-5, one line of reasoning per score.
- Picks the top 2 and says in one line why each other lost. If the top 2 are near-identical, swap in the next most different option.

## 4. Prototype the finalists (when feasible)
- Build each finalist as a small working prototype in a throwaway location (scratch dir, branch, or other throwaway environment), never merged to main or deployed publicly without approval.
- Smallest thing that proves the idea works: runnable script, clickable HTML page, API stub with tests, demo flow. Hours, not days.
- Capture proof: how to run it, screenshot or recording, test output. Note what was faked or stubbed.
- If prototyping fails or isn't feasible, say so and present the design instead.
- Optional: let the judge re-score after seeing the prototypes.

## 5. Present (consumable)
- Lead with the judge's recommendation in one sentence.
- Side-by-side table of the 2 finalists: what it is, prototype link/run command, effort to productionize, upside, main risk, best if...
- Screenshots or a small diagram where they clarify the difference.
- One line listing eliminated options and why.
- End by asking the user to choose: Option A, Option B, combine, or see an eliminated option.

## Rules
- Don't use by default for quick questions; only when asked or when the user's standing rules say to.
- Never fabricate numbers or results; mark estimates as estimates and stubs as stubs.
- No spending, contacting people, production deploys, or merges to protected branches without sign-off.
- After the user picks, continue with only the chosen option, building on its prototype.
