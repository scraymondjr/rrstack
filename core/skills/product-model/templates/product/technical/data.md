# Data

What exists in the world of this product: entities, fields, relationships, and who owns or can see them. Not tables, ORMs, or storage.

For an agentic product, treat this file as **memory and state**: what the agent can remember, read, and write. For an agentic product, start from the agentic templates bundled with this skill (tools and channels instead of screens; policy required).

## Entities

### Example: Client

- **Owner:** the User who created it
- **Visibility:** owner only
- **Fields:**

  | Field | Type  | Notes                |
  | ----- | ----- | -------------------- |
  | name  | text  | required             |
  | email | email | required, unique per owner |

- **Relationships:**
  - belongs to User
  - has many Invoices

<!-- Replace the example above. Add one heading per entity. Keep field lists short; add a field only when some use case needs it. -->
