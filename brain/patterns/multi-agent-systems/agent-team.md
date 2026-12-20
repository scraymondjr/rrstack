---
type: pattern
title: Agent team
status: active
tags:
  - agents
  - team
  - orchestration
related:
  - "[[patterns/multi-agent-systems/swarm-vs-team-topologies]]"
  - "[[patterns/multi-agent-systems/agent-swarm]]"
  - "[[patterns/multi-agent-systems/phased-best-of-n]]"
  - "[[principles/planner-vs-builder-separation]]"
  - "[[patterns/verification-ladder-and-banned-patterns]]"
  - "[[patterns/deterministic-risk-floors]]"
---

# Agent team

A small set of agents, each with a distinct role, tools, and context, coordinate through explicit hand-offs to deliver one outcome. Value comes from specialization and separation of concerns, not from breadth. Often called a team of agents.

Compare with a swarm in [[patterns/multi-agent-systems/swarm-vs-team-topologies]].

## Shape

Common arrangements:

| Topology | How it works | Typical use |
| --- | --- | --- |
| Lead and specialists | A lead plans, delegates, and integrates | General project work |
| Pipeline | Fixed stages hand off in order | Spec, build, test, release |
| Maker and checker | One agent produces, another reviews or tests | Code, content, data changes |
| Peer roundtable | Roles debate and converge | Design decisions, tradeoff analysis |

Roles are defined by instructions, tools, and permissions, not just a name. A "reviewer" that can also edit code is not a reviewer.

## Use cases

| Use case | Why a team fits | Example roles |
| --- | --- | --- |
| Software delivery | Distinct skills per stage; quality gates between them | Planner, builder, tester, reviewer. See [[principles/planner-vs-builder-separation]] |
| Long multi-stage workflows | Each stage needs its own context and tools | Intake, research, draft, edit, publish |
| Work needing checks and balances | Separating maker from checker catches more errors | Author and reviewer; trader and risk officer |
| Tool or permission isolation | Least privilege per role limits blast radius | Read-only researcher, write-scoped builder, deploy-only releaser |
| Cross-domain problems | One agent cannot hold every domain's context well | Data engineer, analyst, product writer |
| Human-in-the-loop processes | Clear roles give humans clear approval points | Agent drafts, human approves, agent ships |
| Ongoing operations | Standing roles handle recurring work | Triage, on-call, reporting agents |

### Poor fits

- Broad search with unknown paths (use a swarm).
- Simple tasks one agent can finish; hand-offs add latency and loss.
- Work where roles cannot be cleanly separated, so agents step on each other.

## Failure modes and mitigations

### 1. Lead bottleneck

Every decision routes through one coordinator, which becomes the slowest and most context-loaded part of the system.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Delegate decisions within a role's scope | Fewer round trips | Roles may make inconsistent calls |
| Pipeline instead of hub-and-spoke | No central chokepoint | Rigid; hard to handle exceptions |
| Lead holds only summaries, not full transcripts | Keeps the lead's context small | Loses detail needed for some decisions |

### 2. Lossy hand-offs

Context, intent, or constraints get dropped between agents. The builder never learns why the planner chose a design.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Structured hand-off artifacts (spec, checklist, schema) | Explicit, checkable, versioned | Upfront design work; can feel bureaucratic |
| Shared persistent workspace (repo, doc, task board) | Single source of truth | Agents must read it; can grow noisy |
| Pass full upstream context | Nothing lost | Token cost; buries the important parts |
| Receiving agent restates its understanding first | Catches misreads early | Extra turn per hand-off |

### 3. Role drift and overlap

Agents step outside their role: a reviewer rewrites code, a planner starts implementing. Accountability blurs.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Enforce roles with tool permissions, not just prompts | Hard boundary | Less flexibility for edge cases |
| Narrow, explicit role instructions with "do not" lists | Cheap | Prompt-only rules leak under pressure |
| Output schemas per role | Easy to detect off-role output | Schema design overhead |

### 4. Rubber-stamp review

The checker agrees with the maker because they share a model, a framing, or the maker's own explanation.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Checker sees the artifact, not the maker's reasoning | Independent judgment | May miss intent behind odd choices |
| Different model or provider for the checker | Decorrelated blind spots | Integration cost, uneven quality |
| Executable checks before agent review | Objective floor | Not every quality is testable |
| Deterministic gates on high-risk changes | Review cannot be talked past. See [[patterns/deterministic-risk-floors]] | Needs rules maintained over time |

### 5. Cascading errors

An early-stage mistake flows downstream and every later agent builds on it confidently.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Gate each stage with checks before hand-off | Stops errors at the source | Adds latency per stage |
| Best-of-N inside risky stages | Higher floor where it matters. See [[patterns/multi-agent-systems/phased-best-of-n]] | Multiplies cost for those stages |
| Allow downstream agents to bounce work back | Late detection still fixes the root | Loops can ping-pong without a limit |
| Order work risk-first | Failures surface before investment. See [[principles/risk-first-discovery]] | Not always possible to reorder |

### 6. Deadlock and ping-pong loops

Maker and checker cycle forever; two agents wait on each other.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Iteration cap with escalation to lead or human | Guaranteed termination | May escalate solvable problems |
| Checker gives a ranked, finite list of issues | Converges faster | May miss issues to keep the list short |
| Explicit done criteria agreed up front | Clear stop condition | Hard to define for fuzzy work |

### 7. Groupthink in peer debate

Peers converge on the first confident view; debate becomes agreement theater.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Independent first drafts before discussion | Preserves diverse starting views | More total tokens |
| Assigned dissent role | Forces counterarguments | Can argue for weak positions |
| Judge decides from written positions, not live debate | Reduces persuasion effects | Loses back-and-forth refinement |

### 8. Over-engineering

Five agents for a job one agent could do. Each hand-off adds latency, cost, and a place to lose context.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Start with one agent; split only at a measured pain point | Minimal complexity | Refactoring later when the split is needed |
| Merge roles that always run back-to-back | Fewer hand-offs | Larger per-agent context |
| Track per-role value (errors caught, time saved) | Evidence for keeping or cutting roles | Needs instrumentation |

### 9. Accountability gaps

When the outcome is wrong, nobody can tell which agent caused it.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Log hand-off artifacts with role and version | Traceable lineage | Storage and log hygiene |
| Single owner role for the final outcome | Clear responsibility | Owner becomes another bottleneck |
| Per-role evals | Pinpoints weak roles | Eval suite to build and maintain |

## Checklist

- Does each role have distinct tools, permissions, and outputs?
- Is every hand-off a structured, checkable artifact?
- Is the checker independent of the maker's reasoning?
- Are there iteration caps and an escalation path?
- Could one agent do this? If yes, start there.

---

## Timeline

- **2026-12-20:** Seeded with topologies, use cases, failure modes, and mitigations with pros and cons.
