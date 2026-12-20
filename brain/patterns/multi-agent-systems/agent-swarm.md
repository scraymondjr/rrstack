---
type: pattern
title: Agent swarm
status: active
tags:
  - agents
  - swarm
  - orchestration
related:
  - "[[patterns/multi-agent-systems/swarm-vs-team-topologies]]"
  - "[[patterns/multi-agent-systems/agent-team]]"
  - "[[patterns/multi-agent-systems/swarm-for-research]]"
  - "[[patterns/multi-agent-systems/phased-best-of-n]]"
  - "[[patterns/verification-ladder-and-banned-patterns]]"
---

# Agent swarm

Many near-identical agents work in parallel on the same problem or on slices of it, with little direct coordination. Agents share a task pool, a blackboard, or nothing at all, and a reducer (code or a judge agent) collects their output. Value comes from breadth and redundancy, not from specialization.

Compare with a team in [[patterns/multi-agent-systems/swarm-vs-team-topologies]].

## Shape

- **Fan-out:** one prompt or task template, many instances, varied by seed, slice, or starting point.
- **Shared state (optional):** a queue of open branches, a findings log, a dedupe set.
- **Reducer:** merge, rank, vote, or select. Without a good reducer, a swarm is just expensive noise.

## Use cases

| Use case | Why a swarm fits | Example |
| --- | --- | --- |
| Open-ended research | Solution path is unknown; parallel branches cut wall-clock time | Literature sweep, root-cause hunt across many hypotheses. See [[patterns/multi-agent-systems/swarm-for-research]] |
| Embarrassingly parallel work | Items are independent; one template applies to all | Classify 10k tickets, migrate 500 files, extract fields from a document set |
| Search and optimization | Many candidates beat one careful guess when a scorer exists | Prompt variants, query plans, config tuning, test-input fuzzing |
| Best-of-N generation | Sampling diversity raises the ceiling when a judge can pick | N drafts of a design or fix, keep the best. See [[patterns/multi-agent-systems/phased-best-of-n]] |
| Adversarial coverage | Independent attackers find different holes | Red-teaming, security review, edge-case and eval generation |
| Ensemble judgment | Independent votes reduce single-agent variance | Grading, triage, fact-checking with majority or quorum |
| Monitoring and scanning | Many cheap watchers over wide surfaces | Repo-wide lint-style audits, dependency or log scans |

### Poor fits

- Tightly coupled work where each step depends on the last (use a team or a single agent).
- Tasks with no cheap way to score or merge output.
- Work needing one coherent voice or design (a spec, an architecture).
- Small problems where coordination overhead exceeds the gain.

## Failure modes and mitigations

### 1. Duplicate work

Agents converge on the same branches or produce near-identical output.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Partition the space up front (by slice, hypothesis, seed) | Simple, zero runtime coordination | Needs a known partition; bad splits leave gaps |
| Shared claimed-work registry or dedupe set | Adapts as the search unfolds | Adds shared state, contention, and a failure point |
| Diversity prompting (persona, strategy, temperature) | Cheap, no infrastructure | Diversity is soft; agents still drift together |
| Post-hoc dedupe in the reducer | Keeps agents fully independent | Pays for the duplicate work before discarding it |

### 2. Cost blowup

Fan-out multiplies tokens and tool calls; recursive spawning can grow geometrically.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Hard caps on agents, depth, and budget | Predictable spend | May stop before the answer is found |
| Prune early on a cheap score | Spend flows to promising branches | Cheap scores misjudge; good branches die young |
| Tiered models (small model explores, large model confirms) | Large savings on wide stages | Small model misses subtle leads |
| Progressive widening (start narrow, widen on failure) | Pay for breadth only when needed | Slower when breadth was needed from the start |

### 3. Weak or absent reducer

Many outputs, no reliable way to choose or merge. The swarm's value collapses to whatever the judge's taste is.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Executable checks (tests, schema, eval set) | Objective and repeatable | Only exists for some task types |
| Rubric-scored judge agent | Works on fuzzy output | Judge bias and drift; needs calibration |
| Majority vote or quorum | Simple, reduces variance | Correlated errors win the vote |
| Pairwise tournament | More reliable than absolute scoring | O(N log N) judge calls |

See [[patterns/verification-ladder-and-banned-patterns]] for building checks.

### 4. Correlated errors

Same model, same prompt, same context means the same blind spot, repeated N times. Agreement looks like confidence but is not.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Mix models or providers | Truly independent failure modes | More integrations, uneven quality |
| Vary context and framing per agent | Cheap decorrelation | Some agents get worse context |
| Seed a devil's-advocate subset | Forces dissent on purpose | Can add noise to clear answers |
| Ground in external evidence (tools, sources) | Anchors claims outside the model | Slower; depends on tool quality |

### 5. Shared-state corruption

When agents write to a common blackboard, one bad write (a hallucinated finding, a wrong "solved" flag) propagates to all.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Append-only log with provenance | Bad entries are traceable and revertible | Readers must filter; log grows |
| Verify before publish to shared state | Keeps the pool clean | Adds latency per write |
| No shared state (pure fan-out and reduce) | Nothing to corrupt | Loses cross-agent learning mid-run |

### 6. Premature convergence

Early high scorers attract all the budget; the true path was a slow starter.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Reserve an exploration budget (epsilon) | Keeps long shots alive | Spends on branches that mostly fail |
| Score on trajectory, not snapshot | Rewards improving branches | Harder to define and compute |
| Restart with fresh seeds | Escapes local optima | Throws away partial progress |

### 7. Rate limits and infrastructure

Parallel bursts hit API limits, tool quotas, or a shared repo or database.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Concurrency cap with a queue | Stays under limits | Less parallelism, longer wall clock |
| Isolated workspaces (worktrees, sandboxes) | No write conflicts | Setup cost; merge step needed |
| Backoff and idempotent tasks | Survives transient failures | Must design tasks to be retry-safe |

### 8. Lost observability

Hundreds of transcripts nobody reads; failures hide in volume.

| Mitigation | Pros | Cons |
| --- | --- | --- |
| Structured per-agent result records | Queryable, aggregatable | Agents must comply with the schema |
| Sample and review a few transcripts per run | Catches systemic issues cheaply | Misses rare failures |
| Swarm-level metrics (pruned, cost, hit rate) | Spot regressions across runs | Needs a dashboard or log pipeline |

## Checklist

- Is there a cheap, trustworthy reducer? If not, build that first.
- Is the space partitionable, or do agents need shared claims?
- Are caps on agents, depth, and spend set?
- Are agents decorrelated (models, framing, context)?
- Can one bad agent poison shared state?

---

## Timeline

- **2026-12-20:** Seeded with use cases, failure modes, and mitigations with pros and cons.
