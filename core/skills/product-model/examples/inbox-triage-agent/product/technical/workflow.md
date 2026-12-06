# Workflow (triggers, routines, allowed steps)

Routines and boundaries, not a script of the model's thoughts. Approval-gated work starts when the user approves, not when the agent feels ready.

## Triage new mail

- **Id:** triage-new-mail
- **Trigger:** a new message arrives, or the user asks the agent to catch up
- **Preconditions:** the message belongs to this user and is still `pending`
- **Allowed steps:** list and read messages; classify; apply a label; archive or flag; write an ActionLog entry; notify if urgent; escalate if confidence is low
- **Forbidden steps:** send, delete, share with anyone else, invent a preference
- **Side effects:** the mailbox and the ActionLog change; the user may be notified
- **On failure or uncertainty:** leave the message in the inbox, mark it `escalated` or leave it `pending`, and ask the user

## Escalate when uncertain

- **Id:** escalate-when-uncertain
- **Trigger:** triage cannot classify a message with high confidence, or two rules conflict
- **Allowed steps:** leave the message in the inbox, mark it escalated, ask the user on chat (and include a short reason)
- **Forbidden steps:** archive, flag as urgent without saying why, draft a reply as if the meaning were clear
- **Side effects:** the user sees a question; no lasting preference is written until they answer
- **On failure:** the message stays in the inbox untouched

## Draft a reply

- **Id:** draft-a-reply
- **Trigger:** a message is classified as routine and looks like it needs a short reply, or the user asks for a draft
- **Preconditions:** M2; the message is not a newsletter, promotion, or escalation
- **Allowed steps:** create a Draft, record the ActionLog, optionally mention it in chat
- **Forbidden steps:** send the draft
- **Side effects:** a draft is waiting for review
- **On failure:** no draft is stored; the message stays as it was

## Propose a meeting hold

- **Id:** propose-a-meeting-hold
- **Trigger:** a message is classified as a meeting request with a usable time or a clear request to pick one
- **Allowed steps:** create a Proposal of kind `calendar_hold`, ask the user to accept or decline
- **Forbidden steps:** write to a calendar; send a reply accepting the meeting
- **Side effects:** a proposal is waiting on chat
- **On failure:** escalate instead of proposing

## Learn from a correction

- **Id:** learn-from-a-correction
- **Trigger:** the user undoes or corrects a triage action, in chat or in the mailbox, or answers an escalation with a rule
- **Allowed steps:** undo the reversible action, record or update a Preference, confirm the correction in chat
- **Side effects:** future similar messages follow the new preference
- **On failure:** the one-off correction still sticks; tell the user if a lasting preference could not be saved

## Compile the daily digest

- **Id:** compile-the-daily-digest
- **Trigger:** a scheduled time the user chose, or the user asks for a summary now
- **Allowed steps:** compile a Digest from the ActionLog and deliver it on the preferred channel
- **Side effects:** the user sees what was filed, flagged, drafted, proposed, and escalated
- **On failure:** no digest is sent; the actions themselves are unchanged
