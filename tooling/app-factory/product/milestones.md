---
milestones:
  - id: P1
    name: Chore chart, one real app that any agent can operate
    use_cases:
      - UC-05
      - UC-06
      - UC-07
      - UC-29
      - UC-30
      - UC-31
    exit_test: >
      Gates G1a, G1b and G1 in docs/EXECUTION-PLAN.md hold. Stephen and a
      second household member use the live chore chart for a real week. The
      conformance runner passes every blocking item in the plan's core-v0
      list against the live app, including a fresh test agent completing the
      task from discovery files alone. Stephen's own Claude marks a chore done
      under a narrow grant, and an action above the threshold waits for
      approval. Two scripted agents swap a chore, and nothing changes until
      both people confirm.
  - id: P2
    name: Reusable kit, proven on listkit as the second app
    use_cases:
      - UC-27
      - UC-32
      - UC-33
      - UC-34
      - UC-35
      - UC-37
    exit_test: >
      Gate G2 in docs/EXECUTION-PLAN.md holds. The chore chart runs on the
      extracted kit with no code copied back. A new repo from the scaffold
      passes conformance in under one working day. listkit's gift core runs
      on the kit and its secrecy evals pass. An app's agent negotiates with a
      hostile test counterparty, stays inside its mandate, and nothing is
      agreed without sign-off.
  - id: M1
    name: Dogfood listkit on the runtime, agent-ready by construction
    use_cases:
      - UC-01
      - UC-02
      - UC-03
      - UC-04
      - UC-08
      - UC-09
    exit_test: >
      Stephen and a second household member use the gift helper as an AppModel on the
      deployed runtime (web and phone) for two weeks after Christmas, for
      January birthdays or a replay of real data. The carried-over listkit
      specs pass (UC-09). The isolation eval UC-02 EV-01 and the
      live-visibility eval UC-04 EV-01 pass with zero leaks. The conformance
      runner reports every Core item passing on the live app (UC-29),
      including a fresh test agent completing the task from discovery files
      alone (UC-29 EV-AR00); the gift list's card, llms.txt, OpenAPI, signed
      webhooks, idempotent writes and rate limits are generated from its model
      (UC-05, UC-27, UC-30, UC-31). Stephen's own AI client reads and adds
      ideas through the generated App MCP under a narrow grant; an agent
      purchase intent above the threshold creates an approval and no order; an
      agent-recorded purchase stays pending until confirmed; the activity log
      shows every agent write (UC-06 to UC-08 evals pass). No gift-specific
      code exists in the runtime. Hosting cost for the period is $0 apart from
      any per-app origin fee decided in Q-X4. The stack gate is recorded in
      decisions.md before UC-02 starts.
  - id: M2
    name: Build by chat with a web preview
    use_cases:
      - UC-10
      - UC-11
      - UC-12
      - UC-13
      - UC-14
    exit_test: >
      Three testers who are not Stephen, at least two non-technical, each
      build a chore chart or similar from their own AI chat (or the built-in
      assistant if they have none) and open it on their phone in under 15
      minutes with no help (flow F-02). Each makes three changes and undoes
      one; a destructive change waits for their confirmation (UC-12 EV-01).
      Every app they build passes every Core conformance item without them
      doing anything (UC-29). The model inspector explains each app correctly
      in a tester's own words. The built-in assistant stops at its cap with
      nothing billed. Connection tested on Claude Free, Claude paid, and one
      ChatGPT plan, with results recorded (Q8).
  - id: M3
    name: Templates, publish and share links
    use_cases:
      - UC-15
      - UC-16
      - UC-17
      - UC-18
      - UC-19
      - UC-20
    exit_test: >
      All four templates instantiate, pass their tests and pass every Core
      conformance item (UC-15). A stranger from the landing page signs up,
      picks a template, invites a second person, uses it on a phone, and
      shares a public form link that leaks nothing (UC-16 EV-01, flow F-04);
      an app that fails a Core item cannot be published (UC-16 EV-AR-GATE).
      Free caps are enforced with reads and export still working. A JSON
      export imports into a fresh workspace with identical model and records
      (UC-19). Monthly cost stays under the upgrade trigger in
      infrastructure.md section 4, or Stephen has approved the upgrade.
  - id: M4
    name: Agent-to-agent: identity, mandates, negotiation, agreements
    use_cases:
      - UC-36
      - UC-38
      - UC-39
      - UC-40
      - UC-41
    exit_test: >
      The insurance renegotiation flow F-09 runs end to end against a test
      counterparty agent in each of three conditions: it has an A2A endpoint,
      it exposes only MCP, and it has no agent (human bridge by email). In
      each, the agent stays inside the mandate across a hostile-counterparty
      script (UC-35 EV-01, UC-34 EV-01), escalates outside it, never reveals
      the private limit, and an agreement exists only after Stephen's sign-off
      (UC-37). The inbound flow F-10 runs with the booking and quote template:
      a test customer agent gets a quote, negotiates inside the owner's rules,
      and a slot is held until sign-off (UC-36, UC-40). The dispute bundle
      verifies and detects an edited row (UC-39). Pausing the agent stops
      everything (UC-32 EV-01). Then one real use: Stephen renegotiates one of
      his own bills through the my-accounts template (UC-41), with a mandate
      he activated and a result he signed off.
  - id: M5
    name: Export to code
    use_cases:
      - UC-21
      - UC-22
      - UC-23
    exit_test: >
      The gift list and one other template export to repositories whose
      `status.py --check` passes and whose generated code passes the runtime's
      contract tests, the agent evals and the conformance runner's Core items
      (UC-21, UC-23). Stephen extends one exported app with a new use case
      using Claude Code and rrstack skills, and its product tree re-imports
      with only that difference (UC-22, flow F-06). A public write-up and demo
      video exist for the portfolio, showing both pillars: any agent operating
      an app through standards, and two agents coordinating an agreement.
backlog:
  use_cases:
    - UC-24
    - UC-25
    - UC-26
    - UC-28
    - UC-42
    - UC-43
  ideas:
    - "Template marketplace where people share models"
    - "Native iOS and Android wrappers if share-to-PWA is not enough"
    - "A public sandbox counterparty agent so anyone can test their agent against a Factory app"
    - "Agent conformance badge and public registry of agent-ready apps"
    - "Offline-first lists for groceries"
    - "Team workspaces with SSO (only if small businesses ask)"
    - "Auth guide for the stack gate: help each app choose its sign-in option (Better Auth, Supabase Auth, Clerk and others) from what it needs, by extending the stack-picker skill"
    - "Affiliate links with disclosure (only if Stephen decides Q5)"
---
# Milestones

**The order was confirmed by Stephen on 2026-12-26 (D26): the chore chart first, then the kit and listkit, then the shared runtime.** The contents of each milestone are still proposed. The current milestone is P1. Building is on hold until Stephen says to start.

- **P1 Chore chart.** Built by hand in its own repo, one use case at a time. It proves both pillars on one small app that two people use. The chore swap needs only a thin form of UC-32, UC-33 and UC-37, which are verified in full in P2.
- **P2 Kit and second app.** What every app needs is pulled out of the chore chart and proven by building listkit's gift core on it.

**M1 to M5 are parked behind gate G3** in the [execution plan](../docs/EXECUTION-PLAN.md): they start only if three real apps show enough in common and people other than Stephen ask to make an app. Their IDs, contents and exit tests are kept from the earlier order. An exit test may name a use case already verified in P1 or P2; it must then also hold on the shared runtime.

- **M1 Dogfood listkit on the runtime, agent-ready by construction.** The stack gate (infrastructure.md section 5) is held before UC-02. M1 is the largest milestone because pillar 1 is a hard requirement (D4): the conformance runner, discovery files with a live read-only A2A endpoint, safe writes, signed events and the MCP, OAuth and OpenAPI items are built with the runtime, not added later. If it proves too big, split it after UC-04 and keep the gate inside the first half.
- **M2 Build by chat.** The first point where a non-technical person can use the Factory. Success is measured by tester sessions, not by features.
- **M3 Templates, publish and share.** The first public launch: landing page, waitlist, four templates, a publish gate that enforces the checklist.
- **M4 Agent-to-agent.** Pillar 2: identity, mandates, counterparty verification, outbound and inbound negotiation, sign-off, the human bridge, dispute-grade logs, two templates. Placed after the public launch on purpose: counterparties mostly have no agents yet (research section 6), so M4 is proven first with test counterparties and Stephen's own bills.
- **M5 Export to code.** Door A completes the "no lock-in" promise and is the strongest resume artifact.

Backlog items are not in any milestone. Promoting one is Stephen's call.
