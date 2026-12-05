# Workflow

Triggers, steps, and side effects. Includes user-initiated processes, background jobs, and agent actions. Describe what happens, not how it is queued or coded.

For an agentic product, describe **triggers, routines, and allowed steps**, not a script of the model's thoughts. For an agentic product, start from the agentic templates bundled with this skill.

## Workflows

### Example: Send invoice

- **Id:** send-invoice
- **Trigger:** the user chooses Send on the invoice editor
- **Preconditions:** the invoice is a draft, has a client with an email, and has at least one line item
- **Steps:**
  1. Validate the preconditions.
  2. Mark the invoice sent and record when.
  3. Email the client a link to the invoice.
- **Side effects:** the client receives email; the invoice appears as sent on the list and dashboard.
- **On failure:** the invoice stays a draft; the user sees that send did not complete.

<!-- Replace the example. One heading per workflow. Name background jobs and agent actions the same way, and say what triggers them. -->
