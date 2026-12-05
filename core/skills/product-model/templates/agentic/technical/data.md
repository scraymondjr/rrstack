# Data (memory and state)

What the agent can remember, read, and write. Not the vendor of the mailbox, the vector store, or the table layout. Say who the memory belongs to and how long it is kept when that matters.

## Entities

### Example: Message

- **Owner:** the user whose mailbox it came from
- **Visibility:** the agent may read it only in that user's context
- **Fields:**

  | Field          | Type    | Notes                                      |
  | -------------- | ------- | ------------------------------------------ |
  | source_id      | text    | stable id in the source channel            |
  | from           | text    |                                            |
  | subject        | text    |                                            |
  | received_at    | time    |                                            |
  | classification | enum    | e.g. newsletter, urgent, routine, unknown  |
  | confidence     | number  |                                            |

- **Relationships:**
  - belongs to Thread
  - may have one Draft
  - has many ActionLog entries

### Example: Preference

- **Owner:** the user
- **Visibility:** the agent and the user
- **Fields:**

  | Field     | Type | Notes                                      |
  | --------- | ---- | ------------------------------------------ |
  | key       | text | e.g. "sender:news@example.com"             |
  | rule      | text | e.g. "file as newsletter"                  |
  | source    | enum | explicit or learned-from-correction        |

- **Relationships:** none required

### Example: ActionLog

- **Owner:** the user
- **Visibility:** the agent, the user, and the digest
- **Purpose:** a record of what the agent did, so actions can be explained, undone, and summarized.
- **Fields:** action, target, when, reversible

<!-- Replace the examples. Add every kind of state the agent is allowed to persist. If the agent must not remember something, say that here. -->
