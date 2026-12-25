---
type: principle
title: Agent commerce and the portable user footprint
status: active
tags:
  - agent-commerce
  - switching-cost
  - portability
  - personal-agents
---

# Agent commerce and the portable user footprint

Agent-to-agent commerce should remove the need for people to manage their own digital accounts, tools, and migrations.

## Switching cost holds the moat

Many big consumer and enterprise companies keep effective monopolies largely through switching cost, not product superiority. Consumers especially will not spend the effort or money to move to a clearly better product when moving is painful. Staying with Google across Gmail, Docs, and Calendar is easy, and the bundle keeps it that way.

## The agent does the switching

A person's personal agent should be able to move and switch between underlying products with extreme ease, eventually invisibly. The person should not have to notice or care which provider runs underneath.

## The footprint belongs to the user

The key enabler is a private, portable user footprint: the core profile of preferences, state, history, and identity context. It can and should be stored privately and portably. This was historically hard to standardize and maintain. AI makes it straightforward to translate, migrate, and operate over a portable personal profile.

```mermaid
flowchart TB
  subgraph today["Today: locked-in bundle"]
    person1[Person] --> bundle["One provider: mail, docs, calendar, and the user's footprint"]
  end
  subgraph next["Agent commerce: swappable providers"]
    person2[Person] --> agent[Personal agent]
    footprint[("Private portable footprint")] <--> agent
    agent --> providerA[Provider A]
    agent -. "switches" .-> providerB[Provider B]
  end
```

---

## Timeline

- **2026-12-24:** Seeded from Stephen's thesis on agent-to-agent commerce, switching costs, and a private portable user footprint.
