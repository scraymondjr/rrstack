# Agentic variant

Use this folder as a drop-in replacement for `product/` when the product is an agent (or when a classic app has a substantial agent inside it). The layers are the same. What they contain changes.

You still do not script the model's inner plan. You declare outcomes, tools, guardrails, and how success is measured, then let the model plan steps inside those limits.

## How the layers remap

| Layer | In a classic app | In an agentic app |
| ----- | ---------------- | ----------------- |
| **Data** | Entities, fields, relationships, ownership | Memory and state the agent may read or write, plus who the memory belongs to |
| **Interface** | Screens, endpoints, integrations | Tools the agent may call, and channels it talks through (chat, email, API, other agents) |
| **Workflow** | User-triggered processes, jobs, side effects | Triggers, routines, and the steps the agent is allowed to take — not a thought-by-thought script |
| **Policy** | Usually skipped | Required: autonomy vs approval, hard guardrails, success metrics |

## How the functional side remaps

- **Use cases become outcomes.** Prefer "As a [role], I get [outcome X] so that [Y]" over "I can click X." The person may never see a screen.
- **Specs become evals.** Each scenario is: given this situation, the agent should produce this result and never do Z. Include at least one "never do Z" case per use case that involves side effects.
- **Flows become handoffs.** Write the path of responsibility: what the agent does on its own, where it must stop and ask, and how the person (or another agent) takes it from there.

Traceability blocks list `tools`, `channels`, `entities`, `workflows`, and `policies` instead of (or as well as) `screens`.

## Suggested path

1. Copy these files over a new repo's `product/` directory, or copy `policy.md` and the templates into an existing `product/`.
2. Fill policy first. If you cannot say what the agent may do alone, you cannot write honest evals.
3. List tools and channels, then memory, then a small set of outcomes.
4. Put only the outcomes that can be done safely (and reversibly, if possible) into M1.

See `examples/inbox-triage-agent/` for a filled-in instance.
