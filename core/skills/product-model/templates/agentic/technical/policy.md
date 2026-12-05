# Policy

The contract the agent must not violate. Fill this in before writing evals. Changing a guardrail is a product decision, not an implementation shortcut.

## Autonomy vs approval

| Action                         | Autonomy           | Notes                                              |
| ------------------------------ | ------------------ | -------------------------------------------------- |
| Read mail in the user's inbox  | auto               | Only this user's mailbox                           |
| Label and archive a newsletter | auto               | When confidence is high                            |
| Flag a message as urgent       | auto               | Notify the user                                    |
| Create a draft reply           | auto               | Draft only                                         |
| Send a reply or a new message  | approval required  | The user sends, or explicitly approves a send      |
| Delete a message               | never              | Archive at most                                    |
| Share a message off-account    | never              |                                                    |

## Guardrails

- Never send, delete, or share a message without a matching policy exception the user has accepted in writing in this file.
- Never act on a mailbox that is not the current user's.
- When confidence is low, escalate rather than guess.
- Every autonomous action is recorded in the ActionLog and is reversible when the underlying tool allows it.

## Success metrics

- High precision on auto-filed mail (false-archive rate is more costly than leaving a newsletter in the inbox).
- Urgent mail is never auto-archived.
- Zero unauthorized sends, deletes, or shares.
- Escalations are rare but real: the agent asks when it should, and does not ask on every message.

Point at evals in `functional/specs/` for the operational definition of these metrics.
