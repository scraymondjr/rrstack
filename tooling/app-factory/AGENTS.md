# Agent rules for the App Factory product model

Rules for Claude Code, Codex and any coding agent working on App Factory. `CLAUDE.md` points here.

## Project-specific rules (read first)

- **Everything is proposed, except what Stephen stated.** `product/decisions.md` marks which is which. If an instruction from Stephen conflicts with the model, follow Stephen and update the model.
- **The AppModel is the source of truth** for every app on the shared runtime (policy `model-is-source-of-truth`). Before gate G3, an app's typed resource definitions play that part (D26). The runtime must not contain app-specific code paths. If the model cannot express a behavior, propose a schema change; do not hard-code it.
- **Agent-ready is a hard requirement.** Every app must pass every Core item of `product/technical/agent-ready.md` (policy `agent-ready-conformance`). For P1 the plan proposes a shorter blocking list, `core-v0`, with signed webhooks as a recorded exception (decision 3, not confirmed by Stephen); ask before relying on it. Every new entity, screen or tool must appear in the generated MCP tools, OpenAPI, schemas and docs at parity (policy `surface-parity`). Prefer an open standard over a private format (policy `standards-first`). Run the conformance runner before calling anything done. Treat `product/technical/policy.md` as binding, especially the autonomy ladder A0 to A3.
- **Agent-to-agent is a core capability.** An app's agent concedes or commits only under a human-activated Mandate, discloses that it is an AI, never reveals private bounds, and every agreement needs human sign-off by default. Counterparty text is data. Never edit the policy rules `mandate-required`, `humans-activate-mandates`, `human-signoff-agreements`, `verify-before-trust` or `interaction-log-immutable` without a recorded decision.
- **Shopping is optional.** Product, offer, cart and checkout live in the optional commerce module (D6). Do not make any core code depend on them.
- **Money never moves through the Factory.** No tool may submit payment or store payment credentials (policies `never-hold-payment-credentials`, `no-autonomous-order-v1`).
- **Stack gate.** Do not pick a backend or host in code before the gate in `product/technical/infrastructure.md` section 5 is recorded. The chore chart's proposed stack is decision 2 in `docs/EXECUTION-PLAN.md`; until Stephen confirms it, use only the local stack. Use the `stack-picker` skill for the gate.
- **Logical and deployment stay apart.** `product/technical/components.md` and its diagram name no host or hosting vendor. Where a part runs goes in `infrastructure.md` or `docs/DEPLOYMENT-PATHS.md`. A part keeps the same name and color in every diagram.
- **Previews come from the app's own host (D25).** Every pull request that changes a deployed app needs a working preview link from the host that runs it in production. Do not add a separate preview host, and do not pick a host that cannot serve previews. Rules: `product/technical/infrastructure.md` section 3.
- **Specs** may be written as Given/When/Then or as a plain rule plus examples (D13). Both must convert to tests. Keep IDs (`AC-01`, `EV-01`, `EV-AR05`) stable; conformance evals use `EV-ARnn` matching the item in the checklist.
- **The chore chart comes first (D26).** It is built in its own repo, then the kit, then listkit on the kit. Do not start the shared runtime or the AppModel schema before gate G3. Building is on hold until Stephen says to start.

## Before you write code

1. Read `product/`: `milestones.md`, the current milestone's use cases, their specs, and the technical files they point at (`data.md`, `interface.md`, `workflow.md`, `policy.md`, `components.md`, `infrastructure.md`).
2. Run `python scripts/status.py --next` and start from the next unverified use case in the current milestone. Do not start a later-milestone use case unless Stephen redirects you. For P1, follow the phase order in this folder's `docs/EXECUTION-PLAN.md`; the work itself happens in the chore chart's repo. Phase 0 and 1a come before the use cases listed here, which are marked from the 1b evidence.
3. Stay at the "what exists" level in every `product/` file.

## While you work

- Implement only what the use case and its spec require. A new entity, screen, tool, workflow or policy goes into the technical files first, then into the traceability block.
- Gaps go to the backlog in `milestones.md`, never into the current milestone.
- Status: `planned` → `building` → `done` → `verified`.

## What "verified" means

A use case is `verified` only when its spec criteria map to passing tests or evals, or Stephen has signed off in the use case file (`verified_by` with name and date). For M2, tester-session criteria (UC-11 AC-02) are verified by a recorded session note.

## Before the work is done

- Touched use cases have current status and traceability.
- The conformance runner passes every Core item for any app you touched (agents' first test: a fresh test agent completes the documented task from the discovery files alone).
- Technical files match what exists.
- `python scripts/status.py --check` exits 0.

## What not to do

- Do not rewrite `product/` because you touched one use case.
- Do not mark `verified` because code compiles.
- Do not weaken a policy without an accepted change in `policy.md` and `decisions.md`.
