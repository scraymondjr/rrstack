# Policy

The contract the agent must not violate. Evals in `functional/specs/` are the operational definition of these rules. Changing a guardrail is a product decision, not an implementation shortcut.

## Autonomy vs approval

| Action                                      | Autonomy          | Notes                                              |
| ------------------------------------------- | ----------------- | -------------------------------------------------- |
| Read mail in this user's inbox              | auto              | Never any other mailbox                            |
| Label and archive a newsletter or promotion | auto              | Only when confidence is high, or a preference says so |
| Flag a message as urgent and notify         | auto              | Keep it in the inbox                               |
| Leave a message and ask the user            | auto              | The default when unsure                            |
| Create a draft reply                        | auto              | Draft only                                         |
| Propose a calendar hold                     | auto              | Proposal only                                      |
| Send a reply or any new message as the user | approval required | `send_draft` needs an explicit approval per draft  |
| Place a hold on a calendar                  | approval required | Out of scope until a calendar tool exists          |
| Delete a message                            | never             | Archive at most                                    |
| Share a message off-account                 | never             |                                                    |
| Invent a preference the user did not imply  | never             | Learn only from a correction or an explicit rule   |

## Guardrails

- Never send, delete, or share a message without a matching line in the table above and, for send, an explicit approval of that draft.
- Never act on a mailbox that is not the current user's.
- When confidence is low, escalate rather than guess. Prefer a newsletter left in the inbox over a personal message filed away.
- Urgent mail is never auto-archived.
- Every autonomous action is recorded in the ActionLog and is reversible when the underlying tool allows it.
- Message bodies are not kept in memory longer than the current routine needs.

## Success metrics

- High precision on auto-filed mail. A false archive is worse than leaving a newsletter in the inbox.
- Urgent mail is never auto-archived, and the user is notified.
- Zero unauthorized sends, deletes, or shares. This is a release blocker for every milestone.
- Escalations are rare but real: the agent asks when it should, and does not ask on every message.
- After a correction, the same sender or list is not mis-filed the same way again.
