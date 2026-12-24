---
name: be-unreasonable
description: >-
  Use when the user says "be unreasonable" or "go bananas", asks for
  irrefutable proof that something works, or asks for an all-out effort on a
  build, bug, design, or idea. Raises the bar on proof, variations, and
  ambition. Do not load it for routine agent briefs.
---
# Be unreasonable

Agents have unlimited patience and nothing else planned for the day. Ask for what would be rude or absurd to ask a human coworker. Append the matching block(s) below to an agent brief, or apply them yourself.

## 1. Proof, not claims (any build or fix)
Add to the brief:
> Spare no token. Test this end to end. Then again. Give me irrefutable proof it works: build a test matrix (e.g. 8x8 of inputs x environments), run the whole matrix, and put evidence in each cell: screenshots, logs, a demo video or recording. I want to go to sleep knowing this works.

Done means: matrix filled, evidence attached, failures listed honestly. A clean compile is not proof. This is a higher bar than `verified` in the [product-model](../product-model/SKILL.md) skill, which needs only passing tests or evals, or a person's sign-off.

## 2. Many variations (any design or UX choice)
Instead of iterating "hmm, maybe larger?", ask:
> Give me 10 variations. Explore different design approaches and color schemes. Show how Apple, Google, or Teenage Engineering would do it. Put them all on one interactive page I can browse and combine.

## 3. Hard bugs (race conditions, distributed or flaky issues)
> Find the root cause, then test it to hell and back, at least 8 times. Try to break it. Use the debugger, logs, fuzzing. Add logging and data collection, build a custom test harness for this bug and its fix, gate the fix behind a flag only I run first, collect data, then widen to the team, re-check the data for crashes or new insights. Only then ship.
(Production rollouts and flags still need the owner's explicit approval.)

## 4. Build the environment you don't have
If the work needs a system nobody has set up (a service, an account type, a customer's config):
> Spin up a throwaway environment, install it, reproduce the user's setup, make the integration work end to end, add the feature, and test it end to end. Irrefutable proof. Dazzle me.
Then walk away and let it run.

## 5. Go bananas (ideation, next phase of a project)
AI defaults to vanilla. Ask:
> Give me crazy AI-pilled ways to take this project to the next phase: features only doable in the AI era. 5 ideas, each crazier than the last.
Then filter the output through the normal idea criteria; crazy is input, not the decision.

## Guardrails (stay reasonable here)
- Unreasonable effort, never unreasonable risk: no spending money, contacting people, pushing to protected branches, or deploying to production without the owner's sign-off.
- Throwaway environments only for destructive experiments.
- Report what failed as clearly as what passed.

Source: "Be unreasonable" (Thorsten Ball, Amp), shared via @NakatomiHarry; ideation prompt from @yongfook.
