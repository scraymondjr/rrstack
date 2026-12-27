# Choosing other diagrams

Start from zero extras. Match the project's traits, then apply the test.

| Project trait | Diagram (diagram-design type) | Question it answers | Update when |
| --- | --- | --- | --- |
| Complex data model | ER / data model | What do we store, how does it relate, and who owns it? | An entity or relationship changes |
| Multi-step or async workflow | Sequence, or Swimlane when people hand off | What happens after X, and where can it fail? | A step, retry, or handoff changes |
| Many integrations | Architecture, drawn as an integration map | What data goes to which vendor, and what stops if one is down? | An integration is added, removed, or gets new data |
| Sensitive data or multiple roles | DP security matrix | Who can see or change what? | A role, permission, or sensitive field changes |
| AI agents that act | Flowchart | What may the agent do alone, what needs approval, and what is blocked? | A tool, policy, or approval rule changes |
| State-heavy entity | State machine, one per entity | What states exist, and what moves between them? | A state or transition changes |
| Multiple teams or services | Dependency graph, or Org chart for ownership | Who owns this, and what breaks if it changes? | A service, owner, or dependency changes |
| User journey across several stages or channels | User journey | Where do users get stuck or drop off? | A stage changes, or new user evidence arrives |
| Migration in progress | Architecture delta | What moves, what stays, and what is left? | A migration step lands |

## Add one only if all are true

- [ ] Someone has asked this question more than once, or will at every milestone or onboarding.
- [ ] No core diagram can answer it, even with one more box or label.
- [ ] A table or an existing file does not already answer it.
- [ ] You can name the event that makes it out of date, and who or what will notice.

If any is false, draw it once for the conversation and do not keep it. When several traits match, keep the one or two whose questions come up most. More than three extras usually means some are one-offs.

An extra follows the same rules as the core set: status legend, as-of date, sources, and a row in the index.

## Retire one when

- Its question stopped coming up, or its trait is gone (the migration finished).
- Its trigger fired and nobody updated it or missed it.
- A core diagram now answers it.

Delete the file and its index row in one commit. Git keeps the old version. The core set is never retired, only skipped with a reason.
