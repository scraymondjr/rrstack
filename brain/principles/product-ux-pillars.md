---
type: principle
title: Product UX pillars
status: active
tags:
  - ux
  - product
  - delight
  - retention
  - emotional-framing
related:
  - "[[principles/feature-value-hierarchy]]"
  - "[[principles/risk-first-discovery]]"
related_skills:
  - product-discovery
  - ux-review
  - mcp-server-design
---

# Product UX pillars

Three minimum questions to ask of any product or feature. Delight has a second half that is easy to miss: how the person feels after looking.

## Delight (human + agent)

Is the product a delight to use?

- **Humans:** it feels smooth, responsive, and rewarding, not merely usable or bug-free.
- **Agents (API / MCP):** tools are straightforward, predictable, and accessible, and cover all the real things an agent is trying to do in that server's domain, without awkward workarounds.

Delight is mostly a human requirement, but it can matter for agents too.

### Feeling (what the person is left with)

What does someone feel after using it? Design so the true state leaves them reassured, capable, or clear on the next step, not anxious, ashamed, or judged. This matters most for things people check often and for subjects that carry worry: money, health, deadlines, performance.

- **Answer the worry first.** When the reassuring fact is true, say it before the raw figure. A lab result page that opens with "All results in the normal range" and then lists the values, not a table the patient has to decode.
- **Give a number its fair context.** A bare number invites the worst reading. "18% battery" is alarming; "18%, about 3 hours, enough to get home" is not.
- **Do not make a normal cycle look like failure.** Some figures always fall: a monthly budget, a battery, a data allowance. Falling is not a problem, so it should not turn red. Keep alarm for when the person will actually run out.
- **Bad news comes with one action.** "Storage is full" plus "Free up 4 GB" beats a warning banner and a percentage.
- **Reward what the person did, not their circumstances.** A fitness app that praises the walk taken, not one that scolds a low step count on a sick day.
- **Framing is not spin.** Change order, context, and tone. Never hide, soften, or delay the truth; the person came for the real answer. The same honesty rule as return pull applies.

## Problem worth solving (pain x value x frequency)

Is a real, worthwhile problem being solved or identified? Ideally it is a core problem someone has day to day, but also weigh how much pain it causes and how much value the person gets from solving it. Do not mistake frequency for worth solving.

- **Cooking breakfast** is daily but not a great product problem: everyone already has a way to do it, pain is low, and the added value, though real, is small.
- **Filing non-W2 taxes** is infrequent but often painful because of the effort and thought involved, and the stakes and value are high.

## Return pull (frequent / daily need)

What part of the product, or the product as a whole, makes someone feel the need to use it frequently? State which pull applies, or that the product is intentionally episodic.

- **Functional need (utility):** email. People need to check who is trying to reach them.
- **Habit / emotional pull (reward, dopamine loop):** a social feed. People open it every day for the reward, not out of need, until it feels necessary though it is not.
- **Intentionally episodic / high-pain:** tax software. Not every product should force a daily hook.

The pull does not have to come only from the core feature. It can be built around the core feature, or as a companion to an existing one: streak tracking, leaderboards, progress tracking, or achievements that bring users back to keep progressing or to outperform others. Keep these honest, not manipulative.

Related: [[principles/feature-value-hierarchy]], [[principles/risk-first-discovery]].

Related skills: `product-discovery`, `ux-review`, `mcp-server-design`.

---

## Timeline

- **2026-12-24:** Recorded the three minimum product and UX questions: delight, problem worth solving, and return pull, including companion features as a source of return pull.
- **2026-12-24:** Added "Feeling" under delight: frame the true state so it leaves people reassured or able to act, not anxious. Prompted by a balance that counts down to payday, which reads as loss when shown as a bare number.
