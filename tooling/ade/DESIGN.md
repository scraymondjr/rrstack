# Direction B v2

Verified interactive mockup: [`design/direction-b-v2.html`](design/direction-b-v2.html). Open that file in a browser. Sample projects are generic demo data.

This page covers layout only. [`CHARTER.md`](CHARTER.md) and [`ONTOLOGY.md`](ONTOLOGY.md) win where they disagree. The mockup still shows two older names: "Working assumptions" are decisions an agent made, and "Coding agent" is a worker.

## Settled layout

- **Focus Rail** on the left. Active projects, backlog, and grooming.
- **Living Workbench** is the full-width center stage.
- **Park** lives inside the `⋯` header menu, not as a top-level button.
- No **Map** tab.
- No **Decision Inbox**. Use **decisions agents made** and **inline hard gates** only.

## Project tabs

Three tabs:

1. **Overview** — north star, progress, decisions agents made, and the open hard gate when one is waiting.
2. **Artifacts** — Project Charter pinned and collapsed by default, plus live search over the other artifacts.
3. **Activity** — badges `You`, `Rule`, `Orchestrator`, `Worker`, and `Reviewer`. Model names stay off the list. An entry opens full details. `Ask about this` attaches a contextual chip to the AI bar.

## Charter

The Project Charter has five fields:

1. Problem & Customer
2. Target Outcomes
3. Non-Goals (Anti-Scope)
4. Tradeoff Rules
5. Hard Gates

A project's hard gates are the ones its charter lists. The ADE adds none of its own. The person picks an option on the gate itself.

## Open question: where Generative UI lives

The working app already renders verified generative UI blocks: choices, tables, flows, previews, and tests.

Direction B has not settled where those blocks live. Current proposal:

- Keep the Direction B shell deterministic.
- Put Generative UI in AI-bar visual responses, with **Save to Artifacts**.
- Use per-project Overview lenses for the few views a project needs every day.
- Use interactive Gate and Activity evidence when a decision or a log entry needs a picture, not a paragraph.

Do not add a Map tab or a Decision Inbox to resolve this.

## What the working app still is

The Node server in this folder is still the single-project nine-box workbench. Direction B v2 is the target architecture. `AGENTS.md` lists the milestones, and the layout is the last one.
