# Workflow (triggers, routines, allowed steps)

When the agent runs, what it is allowed to do, and what must happen as a result. Describe routines and boundaries, not the model's chain of thought.

## Workflows

### Example: Triage new mail

- **Id:** triage-new-mail
- **Trigger:** a new message arrives, or the user asks the agent to catch up
- **Preconditions:** the message belongs to this user and has not already been triaged
- **Allowed steps:** read the message, classify it, apply a label, archive or flag it, write an ActionLog entry, escalate if confidence is low
- **Forbidden steps:** send, delete, share with anyone else
- **Side effects:** the mailbox and the ActionLog change; the user may be notified if the message is urgent
- **On failure or uncertainty:** leave the message in the inbox, record the uncertainty, and escalate

### Example: Learn from a correction

- **Id:** learn-from-a-correction
- **Trigger:** the user undoes or corrects a triage action, in chat or in the mailbox
- **Allowed steps:** revert the action if it is reversible, record or update a Preference, confirm the correction to the user
- **Side effects:** future triage of similar messages follows the new preference
- **On failure:** the correction still sticks as a one-off; tell the user if a lasting preference could not be saved

<!-- One heading per routine. Approval-gated routines (send a draft, propose a calendar hold) start when the user approves, not when the agent feels ready. -->
