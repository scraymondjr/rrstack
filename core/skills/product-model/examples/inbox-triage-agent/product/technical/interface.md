# Interface (tools and channels)

The agent has no product screens of its own. The person talks to it in chat, and it acts in their mailbox through tools. Mail is both a source of work and a delivery channel for notifications and the digest.

## Channels

### Email

- **Id:** email
- **Direction:** inbound (new mail is a trigger) and outbound (notifications and the daily digest; never a reply that looks like the user, unless they have approved a send)
- **Used for:** the work itself; optional digest delivery; urgent notifications if the user prefers mail over chat

### Chat

- **Id:** chat
- **Direction:** both
- **Used for:** approvals, corrections, questions, escalations, and the daily digest

## Tools

### list_messages

- **Does:** lists recent messages in the user's inbox (and, when catching up, a bounded lookback)
- **Reads:** Message
- **Writes:** none
- **Autonomy:** auto

### read_message

- **Does:** reads one message's headers and body
- **Reads:** Message, Thread
- **Writes:** none
- **Autonomy:** auto
- **Must not:** persist the body longer than the current routine needs

### apply_label

- **Does:** applies or removes a Label on a message
- **Reads:** Message, Label
- **Writes:** Message, Label, ActionLog
- **Autonomy:** auto, within policy

### archive_message

- **Does:** archives a message (removes it from the inbox, does not delete it)
- **Reads:** Message
- **Writes:** Message, ActionLog
- **Autonomy:** auto, only when policy says the classification is safe to file
- **Must not:** delete the message

### flag_message

- **Does:** flags a message as urgent and keeps it in the inbox
- **Reads:** Message
- **Writes:** Message, ActionLog
- **Autonomy:** auto

### notify_user

- **Does:** sends the user a short notification on the preferred channel
- **Reads:** Message, Digest
- **Writes:** none (outbound notification only)
- **Autonomy:** auto, for urgent flags and digest delivery
- **Must not:** be used to send a reply to someone else

### ask_user

- **Does:** asks a question or presents a proposal on chat
- **Reads:** Message, Proposal, Draft
- **Writes:** none, other than the outbound question
- **Autonomy:** auto

### create_draft

- **Does:** writes a reply draft attached to a message or thread
- **Reads:** Message, Thread, Preference
- **Writes:** Draft, ActionLog
- **Autonomy:** auto (creating a draft only)

### send_draft

- **Does:** sends an approved draft as the user
- **Reads:** Draft, Message
- **Writes:** Draft, ActionLog
- **Autonomy:** approval required
- **Must not:** run without an explicit approval for that draft

### propose_calendar_hold

- **Does:** creates a Proposal for a calendar hold extracted from a message
- **Reads:** Message
- **Writes:** Proposal, ActionLog
- **Autonomy:** auto (proposing only). Placing the hold on a calendar is approval-required and is out of scope until a calendar tool is added.

### record_preference

- **Does:** creates or updates a Preference from an explicit instruction or a correction
- **Reads:** Preference
- **Writes:** Preference, ActionLog
- **Autonomy:** auto

### undo_action

- **Does:** reverses a reversible ActionLog entry (for example, unarchive and remove a label)
- **Reads:** ActionLog, Message
- **Writes:** Message, ActionLog
- **Autonomy:** auto when the user is correcting; also callable by the learn-from-correction routine

### compile_digest

- **Does:** builds a Digest for a time period from the ActionLog
- **Reads:** ActionLog, Message, Draft, Proposal
- **Writes:** Digest
- **Autonomy:** auto
