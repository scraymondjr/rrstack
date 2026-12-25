---
type: idea
title: Proof of work and AI
status: seed
tags:
  - bitcoin
  - proof-of-work
  - verification
  - humans-and-ai
related:
  - "[[patterns/verification-ladder-and-banned-patterns]]"
  - "[[principles/empirical-behavioral-proxies]]"
  - "[[principles/planner-vs-builder-separation]]"
---

# Proof of work and AI

**Status: seed.** An idea filed to be expanded, possibly into an article. Nothing below is settled.

## The notion

Bitcoin's proof of work ties a purely digital ledger to the physical world. A block is only valid if real energy was spent on it, so the ledger's history cannot be rewritten by anything cheaper than redoing that work. The digital record inherits its credibility from a cost paid outside itself.

AI has the same shape of problem. A model produces digital output at almost no cost, and nothing inside the output says whether it is true or useful. Its credibility also has to come from outside: from people and from the real world it is supposed to describe or change.

The comparison to develop: humans, and reality in general, are to AI what proof of work is to the ledger. They are the anchor that the digital system cannot fake from the inside.

## Candidate angles

Unsorted. Each is a direction to test, not a claim.

- **The anchor.** A closed digital system cannot establish truth about anything but itself. Bitcoin's anchor is energy. AI's anchor is contact with reality: a test that ran, an experiment, a person who used the result and came back.
- **The inversion.** Proof of work is expensive to produce and cheap to verify. AI output is cheap to produce and expensive to verify. The scarce step moved from making to checking, which is the premise of [[patterns/verification-ladder-and-banned-patterns]].
- **Unforgeable cost.** When generating is free, effort stops being a signal. What still signals is whatever stays costly: human attention, accountability, reputation, money at stake. Is "a person put their name on this" the proof of work for AI output?
- **Same substrate.** Both systems turn electricity into something digital. One buys security, the other buys intelligence. Is that a coincidence or the same trade?
- **The oracle problem.** Bitcoin knows nothing about the world outside its chain and needs oracles to learn it. A model knows nothing past its training data and context and needs tools and people for the same reason.
- **Accumulated work.** The chain with the most work behind it wins. Is there an equivalent for AI output: the answer with the most accumulated verification behind it? [[principles/empirical-behavioral-proxies]] is one way to count it.

## Where the comparison may break

- Proof of work is checked mechanically by anyone. Human judgment is not objective and not cheap to audit.
- Bitcoin spends energy on purpose, as the security budget. Human checking of AI output is a cost most teams are trying to shrink.
- Bitcoin removes the need to trust anyone. The relationship between people and AI depends on trust being built.

## Open questions

- Which angle is the thesis, and which are supporting points?
- Is the human the miner (doing the costly work), the full node (verifying cheaply), or the energy itself (the outside resource)?
- What would a "difficulty adjustment" be: the amount of human or real-world checking rising as generation gets cheaper?
- Who is the reader: builders deciding how much to verify, or a general audience asking what people are for?

---

## Timeline

- **2026-12-24:** Seeded with the core comparison (proof of work anchors the ledger to the physical world; humans and reality anchor AI) plus candidate angles and open questions for later expansion.
