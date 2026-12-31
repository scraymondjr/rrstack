---
type: principle
title: Product shapes
status: active
tags:
  - product
  - applications
  - platforms
  - services
  - agents
related:
  - "[[principles/product-ux-pillars]]"
  - "[[principles/agent-commerce-and-portable-footprint]]"
related_skills:
  - product-discovery
  - product-model
  - mcp-server-design
---

# Product shapes

A **product** is the whole thing someone pays for and that earns revenue: the software plus pricing, onboarding, support, and the promise of what it solves. One product can span several apps, and one app can serve several products.

## Three ways to deliver a product

The shapes differ by who does the job. They overlap, and a product often grows from one into another: Shopify and Slack started as applications and added platforms.

| | Application | Platform | Service |
| --- | --- | --- | --- |
| **Who does the job** | The user, with a tool | Builders, who build their own thing on it | You do it for the customer |
| **User** | End user | Developers, partners, agents | The customer paying for the result |
| **Value** | Direct: "I got my task done" | Indirect: "I built something on it" | Direct: the job is done for them |
| **Surface** | UI first | APIs, SDKs, MCP, extension points | The delivered result |
| **Sold as** | Seats or subscriptions | Usage or revenue share | Outcomes: "books closed", "PR merged" |
| **Grows by** | More users | More things built on it (network effects) | More outcomes delivered |

- A narrow API product is an early form of a platform.
- Services were historically done by people, as in agencies, at low margins. Agents make this "service as software": outcomes delivered by agents at software margins.

## Service as a building block

"Service" also means a backend capability with a contract, such as an API or an MCP tool. Applications, platforms, and service offerings are all built from these components. A building-block service sold by itself is a narrow API product, the early platform above.

```mermaid
flowchart TB
  P["Product: sold, earns revenue"] --> A["Application: user does it"]
  P --> PL["Platform: builders build on it"]
  P --> S["Service: done for you, by agents"]
  A --> SV["Services: capabilities with API and MCP contracts"]
  PL --> SV
  S --> SV
  AG["Outside agents"] -->|call directly| SV
```

## How agents change this

Outside agents skip the UI and call services directly. Fully supporting agents means every job a person can do in the app is also a well-designed service (an API or MCP tool) with:

- scoped agent authorization
- safe retries (idempotency)
- clear errors
- limits
- per-call or per-outcome pricing

Every product built this way is partly a platform by default.

- When providers expose their services this way, a personal agent can switch providers, which breaks lock-in: [[principles/agent-commerce-and-portable-footprint]].
- For what makes those tools easy for agents, see delight for agents in [[principles/product-ux-pillars]].

## Rule of thumb

Build the service layer first. Put the app (for people) and the MCP server (for agents) on top as two equal front ends.

Example: each [App Factory](../../tooling/app-factory/README.md) output is a product, usually an application. App Factory itself is an internal platform for now.

Related skills:

- [product-discovery](../../core/skills/product-discovery/SKILL.md): decide whether the product is worth building.
- [product-model](../../core/skills/product-model/SKILL.md): record the data, interfaces, and use cases for people and agents.
- [mcp-server-design](../../core/skills/mcp-server-design/SKILL.md): design the tools agents call.

---

## Timeline

- **2026-12-28:** Seeded with the definition of a product, three delivery shapes, the two meanings of service, and the service-first rule for supporting agents.
