# Tuning the product model

The model only works if it stays small enough that someone will actually edit it. Let agents draft updates; a human edits and approves. If it becomes a tool you have to maintain, it will go stale within a week.

## Signals to watch

- **Drift / staleness** — code exists that the model does not mention, or the model describes something as `verified` that cannot be demoed against its spec. If you only patch the model at a weekly review, the daily loop is not working.
- **Use cases too big or too small** — a UC that cannot be built and verified in about a session is too big (split it). A UC that is only a single field with no independent outcome is too small (fold it).
- **Statuses lying** — items sitting in `done` for days with no verification pass; `verified` because the code compiled; mocks, canvases, or marketing pages counted as the real product.
- **Agents ignoring the rules** — they start a later-milestone UC, invent a screen not in `interface.md`, or skip the status update. Tighten `AGENTS.md` and add `python scripts/status.py --check` as a CI or pre-merge hook before adding more ceremony.

## Knobs

| Knob | Default | When to change it |
| ---- | ------- | ----------------- |
| Granularity | One user-visible outcome per UC; 1 to about 9 UCs per milestone | Split when a UC spans more than one flow or cannot be verified in a session |
| Definition of `verified` | Spec criteria mapped to passing tests/evals, or a human sign-off noted in the UC | Record any other rule in `AGENTS.md` |
| Current milestone | Inferred: first milestone whose exit test is not ready | Pin it in `milestones.md` if you need to pause one milestone and work another on purpose |
| `dropped` status | Not included; unused UCs can sit on the backlog | Add if cancelled work keeps cluttering the board |
| Codegen from the model | Off. Files are documentation, not a schema | Revisit only after the loop is habit and the technical files are stable |
| JSON export or MCP | Off. The Markdown and YAML are already agent-readable | Add only if file-reading becomes real friction |

## Recommended habit

Start every session with `python scripts/status.py --next`. Finish every session with `python scripts/status.py --check`. Once a week, review which use cases moved, whether statuses got ahead of the evidence, whether any UC was the wrong size, and whether new ideas leaked into the current milestone.
