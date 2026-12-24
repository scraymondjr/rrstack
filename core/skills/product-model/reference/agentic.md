# Agentic and mixed products

The same product model applies when the product is an agent, or when a classic app has a substantial agent inside it. You do not script the model's inner plan. You declare outcomes, tools, guardrails, and how success is measured.

## How the layers remap

| Layer     | Classic app                                | Agentic app                                                     |
| --------- | ------------------------------------------ | --------------------------------------------------------------- |
| Data      | Entities, fields, relationships, ownership | Memory and state the agent may read or write                    |
| Interface | Screens, endpoints, integrations           | Tools and channels (chat, email, API, other agents)             |
| Workflow  | Triggers, steps, side effects, jobs        | Triggers, routines, allowed steps                               |
| Policy    | Rarely needed                              | Required: autonomy vs approval, guardrails, success metrics     |
| Use cases | As a [role], I can [X] so that [Y]         | As a [role], I get [outcome X] so that [Y]                      |
| Specs     | Given / When / Then acceptance tests       | Evals: given this situation, produce this result and never do Z |
| Flows     | End-to-end user journeys                   | Human/agent (and agent/agent) handoffs                          |

## Stochastic to deterministic

The goal of building an agentic system is to start from a design that requires, or leans heavily on, stochastic tools (LLMs) and iterate toward deterministic ones:

**LLM → decision model or classifier → code**

- Start with the LLM wherever the right behavior is not yet known. It is the fastest way to get a working outcome and to learn what the step really does.
- As a step's behavior becomes clear and repeatable, replace it with a narrower decision model or classifier, then with plain code once the rule can be written down.
- Use evals and run history to find candidates: steps whose outputs are stable, enumerable, or always resolved the same way.
- Each move toward determinism must keep the step's evals passing. The LLM stays only where judgment is still needed.

Record in `workflow.md` which tier each step uses today, and add a backlog item when a step is ready to move down a tier.

## Bootstrapping

Copy `templates/agentic/` to the repo's `product/`. Fill **policy first**. If you cannot say what the agent may do alone, you cannot write honest evals.

Traceability lists `tools`, `channels`, `entities`, `workflows`, and `policies`. Give each tool and channel a stable `**Id:**`.

## Mixed apps

If the product has both screens (for example a manager portal) and an operator agent (tools, drafts, a control-plane feed), use **one** `product/` tree: start from `templates/product/`, keep `policy.md`, and add tools and channels alongside screens. Do not maintain two parallel models.

## Policy is binding

Never implement an autonomous action that policy marks as approval-required. Never weaken a guardrail in code without a matching policy change the human has accepted. Approval-gated work starts when the user approves, not when the agent feels ready.

## Evals

Each spec scenario is an eval. Include at least one "never do Z" case for any use case with side effects (send, delete, share, pay, dispatch). "Verified" means those evals (or mapped tests) passed, or a human signed off in the use case file.

A worked agentic example is in `examples/inbox-triage-agent/`. A worked classic example is in `examples/invoicing-app/`.
