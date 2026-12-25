# ADE discovery

The evidence behind [`CHARTER.md`](CHARTER.md): what to build in which order, what could prove the plan wrong, and what already exists. It follows the [product-discovery](../../core/skills/product-discovery/SKILL.md) skill. Checked on 2026-12-25.

## What the ADE needs, in order

Build the records before the screens. [`AGENTS.md`](AGENTS.md#milestones) turns this into milestones.

| Order | Need | Exists | Missing |
| --- | --- | --- | --- |
| 1 | One activity log | An add-only log of approvals and applied drafts, and agent sessions in SQLite from agent-history | The person as an actor, and links between the two |
| 2 | Records for many projects | One project folder and nine boxes | Products, projects, and milestones as files |
| 3 | Asks | Approve or change on a box, tied to the exact words shown | Tasks for the person, and a drafted entry when one is finished |
| 4 | Commands | A web page and its server | A command line and an agent tool for every action |
| 5 | Services | Nothing | A record per service, checked against the code |
| 6 | Agent definitions and events | Written roles in multi-agent-build, and one read-only Claude helper | A definition file, triggers, and something to run them |
| 7 | Views | Checked choices, tables, flows, and previews | Views that read the new records |

Needs 1 to 3 are enough to stop losing track of work done by hand.

## Riskiest assumptions

A-1 matters most, because it could mean most of this does not need building. The owner chose to start with the activity log, so A-1 does not block milestone 1. Test it before starting milestone 2.

| ID | Assumption | Type | Evidence so far | Risk | Test | Passes if | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A-1 | An existing tool plus a little glue is not enough | viability | Mixed, see below | high | Run one real project in Linear for a week | It misses 2 or more of the 5 target outcomes | untested |
| A-2 | People confirm drafted entries instead of ignoring them | usability | Requested by the owner, not tried | high | Have agents draft entries in a plain file for 5 days | 8 of 10 finished tasks get logged | untested |
| A-3 | One log can answer "what did I do?" | desirability | None | high | Ask 10 questions about last month using git and agent-history | 8 of 10 answered. The misses show what to capture | untested |
| A-4 | Plain files hold up with several agents writing | feasibility | None | med | 4 agents add 200 entries at once | None lost or garbled | untested |
| A-5 | Agents can keep the services list right | feasibility | None | med | Scan two real repos and compare with a list made by hand | Nothing missing | untested |

## What already exists

- **Agent runners are crowded.** A [GitKraken comparison](https://www.gitkraken.com/blog/6-agentic-development-environments-compared-2026) covers six, and GitKraken sells one of them. It describes them in terms of tasks, sessions, and worktrees. It does not say whether any track work done by hand, services, or product decisions.
- **Linear is the closest match.** [Its agent](https://linear.app/docs/linear-agent) works with projects, milestones, documents, and activity history, and automations can start from events. That page does not mention recording work done outside Linear or tracking services.

The gap to aim at is one record of the person's work, the agents' work, and what each product runs on. Running agents in parallel is already well served.
