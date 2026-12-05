# Interface (tools and channels)

How the agent acts on the world, and how people (or other agents) talk to it. This replaces screens as the primary interface. A small review UI is still a channel if one exists.

Each tool lists what it does, what it reads or writes, and whether policy allows it to run autonomously.

## Channels

### Example: Email

- **Id:** email
- **Direction:** inbound (new mail as a trigger) and outbound (notifications, never a user-looking message unless policy allows)
- **Used for:** the source of work; optional digest delivery

### Example: Chat

- **Id:** chat
- **Direction:** both
- **Used for:** approvals, corrections, questions, and the daily digest

<!-- ### Example: Another agent
- **Direction:** both
- **Used for:** handing off a specialized task, with a named contract
-->

## Tools

### Example: archive_message

- **Id:** archive_message
- **Does:** archives a message in the source mailbox
- **Reads:** Message
- **Writes:** Message, ActionLog
- **Autonomy:** auto, when policy classifies the message as safe to file
- **Must not:** delete the message

### Example: create_draft

- **Id:** create_draft
- **Does:** writes a reply draft attached to a message or thread
- **Reads:** Message, Thread, Preference
- **Writes:** Draft, ActionLog
- **Autonomy:** auto (creating a draft). Sending is a different tool and is approval-required.

### Example: ask_user

- **Id:** ask_user
- **Does:** asks the user a question or presents a proposal on a channel
- **Reads:** Message, Proposal
- **Writes:** none, other than the outbound question
- **Autonomy:** auto

<!-- One heading per tool. If a tool can send, delete, pay, or share, its autonomy must match policy.md. -->
