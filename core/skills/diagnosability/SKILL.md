---
name: diagnosability
description: >
  Use when designing, building, or reviewing a feature that can fail in ways
  that matter (sign-in, money, data, sync, integrations, background jobs,
  agents), before launching one, or after a bug that was slow to explain.
  Defines how each failure is noticed, how its causes are told apart, and what
  must never be recorded, then tests that with a drill. Covers debugging,
  monitoring, logs, alerts, and error messages.
---

# Diagnosability

A feature is diagnosable when someone who did not build it can tell that it is failing, and which cause it is, from what the feature itself leaves behind.

**The test for everything here:** for each way it can fail, name who notices, what they see, and what tells the causes apart. If two causes that need different fixes look the same, the feature is not done.

Observability (logs, metrics, traces) is one source of evidence. A clear message or a visible state is often better: it costs less, reveals less, and reaches the person who is stuck. Do not answer a gap with "add logging" until you can say which two causes the log line would separate.

## How much to do

Go by the worst believable failure, not by the size of the change.

| Level | When | Do |
| --- | --- | --- |
| None | Copy, styling, a refactor with no change in behavior | Nothing. Say so in a few words |
| Light | A failure is obvious, harmless, and easily retried | One distinct message per cause. No table |
| Full | It can lock someone out, lose or expose data, move money, use up something limited, fail silently, or depends on a system you do not control | The table, the build criteria, and a drill |

Aim for the 3 to 8 rows that matter most. Rank by: cannot be undone, then silent, then misleading, then merely annoying. Say what you left out.

## Design: the failure table

Copy [templates/failure-table.md](templates/failure-table.md) into the feature's spec under `## Diagnosis`. In a [product-model](../product-model/SKILL.md) repo that is `product/functional/specs/UC-<n>.md`. Otherwise use the design doc or the pull request.

1. Walk the feature as the person using it, then as each system it touches, in every place it runs (device, server, each kind of install). At every step ask what happens when it is:
   - **interrupted**: closed, reloaded, locked, or offline halfway
   - **repeated**: pressed twice, retried, opened in two places
   - **late or stale**: expired, replaced, out of order, based on an old copy
   - **refused**: no permission, over a limit, wrong or missing configuration
   - **answered badly**: a dependency is slow, down, or returns something new
   - **quietly wrong**: reports success, does nothing or the wrong thing
   - **done by someone else**: could another person, a stranger, or a second copy have caused this, and would the owner know?
   - **left half done**: what did the failed attempt leave behind, here and in other systems, and does a retry make it worse?
   - for an agent, also: picks the wrong tool, acts on bad input, stops early, or claims work it did not do
2. Write one row per **cause**, even when several show the same thing. Then list the ones that look alike under **Look alike** and give each something that separates it. Causes with the same fix can share a row.
3. For each row choose the cheapest evidence that works, in this order:
   1. what the person sees at that moment
   2. state they, or whoever helps them, can look up afterwards
   3. a check that can be run on demand
   4. a recorded event, on the side where the failure happens
   5. a measure over time with an alert
4. Say who notices, and how soon. "The user tells us" is a valid answer for a loud failure. It is not one for a silent failure: that needs a check or an alert.
5. List what must never be recorded: secrets, personal content, amounts, anything that could rebuild them. Then find evidence that works without it: a cause code, a count, an age, a version, "matches the current one: no".

Evidence must exist where the failure happens. A check that runs on the device leaves nothing on the server.

## Build criteria

- Every row has its own message or code. A catch-all ("something went wrong") covers only the causes nobody listed, and carries a code that leads somewhere.
- A message says what happened and what to do next. It is true for every cause that can produce it, and in every place the feature runs. The next step it names is possible from that screen.
- When the system changes something the person relies on (replaces, expires, resets, signs out), it says so at that moment.
- Every row has a test that triggers the cause and asserts its evidence, not only that an error appeared.
- Something shows which version is running and whether each dependency is reachable, without needing the feature to work and without exposing anything private.
- Every alert names the action to take. If there is none, it is not an alert.
- A test proves the "never recorded" list stays out of messages, logs, and events.

## Review: the drill

Reading the code is not a review of this. Run the drill with [templates/drill.md](templates/drill.md):

1. One person or agent picks rows, and at least one failure that is **not** in the table, and causes them for real on a safe copy with made-up data.
2. Another, who has not read the code or the table, gets only what the user would report plus the evidence the feature leaves. They name the cause and the next action.
3. Record whether the cause was right, how long it took, and what they had to guess.

Pass when every listed cause is named correctly without reading the code, and the unlisted one is at least narrowed to a part of the system. A miss is fixed in the feature, not by explaining it to the person who missed it. If the drill was not run, say "not drilled". Do not call it passed.

## After launch

When something breaks, before closing it:

1. Was this cause in the table? If not, add the row.
2. Did the evidence name the cause? If someone had to read code or guess, fix the evidence in the same change as the bug.
3. Who noticed, and should it have been someone sooner?
4. Do the same gaps exist in features built the same way? List them, and do not fix them all unasked.

Remove alerts nobody acted on and events nobody used to answer a question.

## When reviewing something that already exists

Build the table from the code, and from the running app if you may use it. Report only the gaps, worst first, with these columns instead of the template's:

| Cause | Today (exact message, `file:line`) | Confused with | Smallest change | Ran or only read |
| --- | --- | --- | --- | --- |

For every message, look up each path that produces it and check it is true for all of them. Compare what the screen claims with what the code and its comments say. Skip the Test column and the after-launch steps. If the reader is using the feature now, tell them first about anything that could cost them something.

## Guardrails

- Never weaken privacy or security to make debugging easier. Propose evidence that is safe to keep, or say that the cause cannot be told apart and why that is accepted.
- Do not add a vendor, a dashboard, or a logging library because of this skill. Use what the project has. A missing tool is a decision for the project's owner.
- Never cause failures in a live system or with real data without the owner's yes.

[A worked example](example.md) shows one feature before and after.
