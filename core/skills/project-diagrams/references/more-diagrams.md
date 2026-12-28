# Choosing diagrams

Start from none. Job B uses the pick rule. Job A uses the same table to find extras, then the four keep checks.

## Pick rule

Stop at the first line that applies.

1. **The user named a diagram:** draw it, even if a line below says none. The evidence rules still apply. If its source does not exist, say so and mark those boxes `?`. Never invent content.
2. **The user said no diagrams, or asked for text:** none.
3. **Small work:** none for a bug fix, refactor, copy or style change, dependency bump, or a change to one screen and one rule. Also none when a sentence or an existing diagram answers the question.
4. **Otherwise** find the moment, then the first matching signals. No moment or no signal means none.

| Moment | Pictures | Max |
| --- | --- | --- |
| Model or explain a whole product | Product map, plus a coverage grid if use case files exist, plus one by signal if the request asks about its subject | 3 |
| Before building a feature or use case | By signal | 2 |
| After building, or closing a milestone | No new picture. Update kept diagrams whose trigger fired. At a milestone check, refresh the coverage grid if one is kept | 0 new |

- **Over the max:** keep the one whose subject the request names (a state, a role, a screen, what the agent does), then the lowest numbers. The max is a limit, not a target. Each separate map or table counts as one, so draw one product map, for the main kind of user.
- **Several features requested:** apply the rule to each feature as it starts, not to all at once.
- **Product map:** [establish the destination](../SKILL.md#establish-the-destination-first) first.
- **Coverage grid:** a plain table, one row per use case, with columns for spec, built, and tested. The requirement traceability type in diagram-design holds only 6 rows.

## Selection table

For job A, read "the change" as "the product".

| # | Signal | Picture and its question | Source | Draw with | If kept, update when |
| --- | --- | --- | --- | --- | --- |
| 1 | The change's spec has an open question, or 3+ rules (a rule is a condition that changes the outcome, not every criterion) | **Example map:** which rules and examples define this, and what is still open? When 3+ conditions combine into one outcome, a **decision table** instead | `specs/UC-n.md`. No written spec: no match, ask your questions in words | Table | A rule or an answer changes |
| 2 | An entity has states, and the change adds a state or a move between states | **Lifecycle**, one per entity: what states exist, and what moves between them? | `data.md`, or the state code | State machine | A state or transition changes |
| 3 | The change alters who may see or do something, or who sees sensitive data: 2+ roles, shared links, or agents | **Who can do what:** who can see or change what? | Policy, use cases, auth code. Counting `roles:` alone misses shared-link access | DP security matrix | A role, permission, link, or sensitive field changes |
| 4 | The change's path crosses 3+ screens, or adds a screen | **Screen flow:** how does a user get through this? | `interface.md`, `flows.md`, routes | Flowchart | A screen or step changes |
| 5 | An agent can act in this change, or `policy.md` changes | **Agent limits:** what does the agent do alone, ask about first, and never do? Covers the agent, so do not also draw 3 for it | `policy.md` | Flowchart | A tool, policy, or approval rule changes |
| 6 | A job, queue, webhook, or vendor does work the user never sees | **Behind the scenes:** what happens after X, and where can it fail? | `workflow.md` | Sequence, or Service blueprint. Swimlane when people hand off | A step, retry, or handoff changes |
| – | Complex data model | **Data model:** what do we store, how does it relate, and who owns it? | `data.md`, schema | ER / data model | An entity or relationship changes |
| – | Many integrations | **Integration map:** what data goes to which vendor, and what stops if one is down? | `interface.md`, config | Architecture | An integration is added, removed, or gets new data |
| – | Multiple teams or services | **Ownership:** who owns this, and what breaks if it changes? | Service and owner files | Dependency graph, or Org chart | A service, owner, or dependency changes |
| – | Migration in progress | **Migration:** what moves, what stays, and what is left? | Migration plan, config | Architecture delta | A migration step lands |

Rows marked – are for job A extras and direct requests. Job B does not pick them.

**No product model?** Read the same signals from code: validation branches and tests (1), a status enum (2), role checks and share tokens (3), the route count (4), the agent's tool list and approval checks (5), cron, queue, and webhook config (6).

**On request only:** impact map, opportunity tree, assumption map, user journey (where do users get stuck or drop off?), object map, event model. A repo rarely holds real evidence for them, so an unasked one would be mostly guesses.

## Keep one only if all are true

- [ ] Someone has asked this question more than once, or will at every milestone or onboarding.
- [ ] No core diagram can answer it, even with one more box or label.
- [ ] A table or an existing file does not already answer it.
- [ ] You can name the event that makes it out of date, and who or what will notice.

If any is false, draw it once for the conversation and do not keep it. When several qualify, keep the one or two whose questions come up most. More than three extras usually means some are one-offs.

An extra follows the same rules as the core set: status legend, as-of date, sources, and a row in the index.

## Retire one when

- Its question stopped coming up, or its trait is gone (the migration finished).
- Its trigger fired and nobody updated it or missed it.
- A core diagram now answers it.

Delete the file and its index row in one commit. Git keeps the old version. The core set is never retired, only skipped with a reason.
