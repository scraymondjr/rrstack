---
name: product-discovery
description: >
  Use when deciding whether an app, agent, or feature is the right thing to
  build (who it's for, what problem, how success is measured, riskiest
  assumptions), and while building or after launch to check that what is being
  built still matches what should be built (dogfood log, flow-walk audits,
  launch signals, keep/change/kill calls). Pairs with product-model, which
  covers how and what to build.
---

# Product discovery

[product-model](../product-model/SKILL.md) answers "what are we building and is it built?" This skill answers "is it the right thing, and does the app still match it?" It runs before the first spec, alongside the build, and after launch. Its output lives in the repo next to the model, in `product/discovery/`, so humans and coding agents read the same source.

Keep it small. Each file is a page or less. Write evidence, not opinions; mark anything unverified as unverified. Discovery never edits code; it changes the product model (use cases, milestones, backlog) through the coordinator ([multi-agent-build](../multi-agent-build/SKILL.md)). To decide how much design effort a decision deserves, use [decision-tree](../decision-tree/SKILL.md).

## Files (`product/discovery/`)

- `brief.md` — who it's for, the problem, whether it is worth solving, the return pull, the job they hire it for, current alternatives and why they fall short, why now, what it is NOT.
- `success.md` — the one north-star outcome and 3–5 signals with numeric thresholds and a time window (e.g. "40% of signups invite a partner within 48h"). Each signal names how it's measured (event, query, interview). Include guardrails that must not get worse (secrecy, cost per user, support load).
- `assumptions.md` — a table: ID `A-n`, assumption, type (desirability / usability / feasibility / viability / ethics-safety), evidence so far, risk (impact × uncertainty: high/med/low), test, status (`untested`, `testing`, `supported`, `refuted`).
- `tests.md` — one entry per experiment: assumption IDs, method, pass/fail threshold set BEFORE running, cost/time, result with date, decision.
- `log.md` — dated dogfood and user-feedback notes: who, what they tried, what happened, quote, severity, linked UC/flow or `new`.
- `audits/YYYY-MM-DD.md` — flow-walk audit results (procedure C).
- `decisions.md` — keep / change / kill calls per feature or module, and go / reshape / stop calls per milestone, with the evidence that drove them.

Blank copies live in `templates/`. Copy them into `product/discovery/` before filling them in. Save a filled audit as `audits/YYYY-MM-DD.md` (the blank is `templates/audits/_template.md`).

## Procedures

### A. Frame (before specs, or when starting a new product/module)

1. Interview the human (and any provided notes) briefly. Fill `brief.md`. Do not invent users or pain; leave gaps as open questions.
   - **Request arrives as a solution ("build X"):** ask who has the problem and what happens today. Fill `brief.md` from the answer, and list X under Open questions as one candidate.
   - **Problem worth solving:** is the problem worth a product? Weigh pain intensity and the value of solving it, not just frequency. Record the answer in `brief.md`.
   - **Feeling:** what worry does the user bring to this product, and what should they feel after using it (reassured, capable, clear on the next step)? Record both in `brief.md`; later reviews check that the true state is framed to leave that feeling without hiding anything.
   - **Return pull:** what part of the product, or the product as a whole, makes users come back often? Name the pull: functional need, habit/reward loop, companion mechanics built around the core feature, or intentionally infrequent. Record it in `brief.md` so later reviews can check against it. Full definitions and examples are in the rrstack repo, [product UX pillars](https://github.com/scraymondjr/rrstack/blob/main/brain/principles/product-ux-pillars.md).
2. Write `success.md`. Every signal needs a number, a window, and a measurement. If it can't be measured yet, add a use case to instrument it.
3. List assumptions behind the brief and success signals. Rank them. The top 1–3 high-risk, high-uncertainty ones are the riskiest assumptions.
4. Check for prior art: competing products, existing apps, names, and why people still have the problem. Cite URLs; label unchecked claims unverified.
5. Hand to product-model: use cases should trace to the brief's job and at least one success signal (add `discovery:` refs in the use case `notes`). Anything that doesn't trace goes to the backlog or gets cut.

### B. Test the riskiest assumption (before or during the build)

Pick the cheapest test that could prove it wrong: a conversation with 3–5 target users, a fake-door or landing page, a concierge/manual version, a clickable prototype, a technical spike, or dogfooding a thin slice. Set the threshold first, run it, record the result and the decision in `tests.md`, and update `assumptions.md`. A refuted desirability assumption is a stop-and-rethink, not a backlog item.

### C. Flow-walk audit (during the build, at least each milestone and weekly during fast builds)

An agent or human who did not write the code uses the running app as a real user, starting cold:

1. Walk each flow in the current milestone's exit test plus the brief's core job, on the target devices.
2. For each step, record expected (from the flow/spec) vs actual, with a screenshot or log.
3. Classify each gap: `bug` (spec says X, app does Y), `spec gap` (spec silent or wrong), `drift` (built thing no longer serves the brief's job or a success signal), `ux friction`.
4. Score the core job: could a new user complete it unaided, how many steps, where they got stuck.
5. Write `audits/<date>.md`; bugs become tasks for the orchestrator; spec gaps and drift go to the coordinator to change the model. A milestone with open `drift` findings is not done.

Use an LLM-as-judge only as a first pass (rubric = the brief, the flows, the specs); a human confirms anything that changes scope.

### D. Dogfood and feedback loop (continuous)

The builders use the product for the real job. Every friction, surprise, or workaround goes in `log.md` the same day. Weekly: cluster the log, link clusters to UCs or new candidate UCs, and update assumptions. Repeated pain beats a single loud request.

### E. Launch and read the signals

1. Before launch: confirm each success signal is instrumented and has a baseline or target; set a review date.
2. After launch: at the review date compare signals to thresholds, read the log and support messages, and write a keep / change / kill call per feature or module in `decisions.md`.
3. Feed changes back through product-model: new or changed use cases, re-ordered milestones, backlog cuts.

## Guardrails

- Thresholds are set before results are seen.
- Builders' enthusiasm is not evidence; a signal or a user's behavior is.
- Discovery does not block a build by default; it changes what is next. Only a refuted riskiest assumption or a guardrail breach stops work.
- Never invent user quotes, metrics, or competitor facts. Unverified stays labeled.

## Checklist before calling a milestone done (adds to product-model's exit test)

- [ ] Latest flow-walk audit is after the last merge and has no open `drift`.
- [ ] Every UC in the milestone traces to the brief's job or a success signal.
- [ ] Riskiest assumptions for this milestone are `supported` or explicitly accepted as risk by the human.
- [ ] Success signals this milestone affects are instrumented.
- [ ] A go, reshape, or stop call on opening the next milestone is recorded in `decisions.md` with its evidence and confirmed by the human (see [decision-tree](../decision-tree/SKILL.md)). Skip this when no milestone follows.

## Templates

Copy a template into `product/discovery/` when you write that file. Fill it from evidence. Leave gaps as open questions.

- [templates/brief.md](templates/brief.md)
- [templates/success.md](templates/success.md)
- [templates/assumptions.md](templates/assumptions.md)
- [templates/tests.md](templates/tests.md)
- [templates/log.md](templates/log.md)
- [templates/audits/_template.md](templates/audits/_template.md) — save the filled copy as `audits/YYYY-MM-DD.md`
- [templates/decisions.md](templates/decisions.md)
