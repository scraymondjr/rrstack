# Data (memory and state)

State the agent may read and write on behalf of one user. The agent never stores the body of a message longer than it needs to triage it, and it never keeps mail from any other account.

## Entities

### Message

- **Owner:** the user whose mailbox it came from
- **Visibility:** the agent may read it only in that user's context
- **Fields:**

  | Field          | Type   | Notes                                                 |
  | -------------- | ------ | ----------------------------------------------------- |
  | source_id      | text   | stable id in the mailbox                              |
  | from           | text   |                                                       |
  | subject        | text   |                                                       |
  | received_at    | time   |                                                       |
  | classification | enum   | newsletter, promotion, urgent, routine, meeting, unknown |
  | confidence     | number |                                                       |
  | status         | enum   | pending, triaged, escalated, skipped                  |

- **Relationships:**
  - belongs to Thread
  - may have one Draft
  - has many ActionLog entries

### Thread

- **Owner:** the user
- **Visibility:** same as its messages
- **Fields:** subject, participants, last_activity_at
- **Relationships:** has many Messages

### Label

- **Owner:** the user
- **Visibility:** the agent and the user, in the mailbox
- **Fields:** name (Newsletter, Promotion, Urgent, Meeting, Needs reply)
- **Relationships:** applied to many Messages

### Draft

- **Owner:** the user
- **Visibility:** the agent and the user; not sent until the user approves
- **Fields:** body, created_at, status (pending review, approved, discarded)
- **Relationships:** belongs to Message or Thread

### Preference

- **Owner:** the user
- **Visibility:** the agent and the user
- **Fields:**

  | Field  | Type | Notes                                       |
  | ------ | ---- | ------------------------------------------- |
  | key    | text | e.g. a sender, a list-id, or a topic        |
  | rule   | text | e.g. "file as newsletter", "always escalate"|
  | source | enum | explicit or learned-from-correction         |

- **Relationships:** none required
- **Rules:** an explicit preference wins over a learned one for the same key

### ActionLog

- **Owner:** the user
- **Visibility:** the agent, the user, and the digest
- **Purpose:** a record of what the agent did, so actions can be explained, undone, and summarized
- **Fields:** action, target message or proposal, when, reversible, reason (short)
- **Relationships:** belongs to Message, Draft, or Proposal

### Proposal

- **Owner:** the user
- **Visibility:** the agent and the user, on chat
- **Purpose:** something the agent wants to do but must not complete alone, such as a calendar hold
- **Fields:** kind (calendar_hold, other), details, status (pending, accepted, declined)
- **Relationships:** may point at a Message

### Digest

- **Owner:** the user
- **Visibility:** the user, delivered on chat or email
- **Fields:** period, counts by classification, list of urgents, list of drafts and proposals waiting, list of escalations
- **Relationships:** summarized from ActionLog
