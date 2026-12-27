# Workflow

Every command runs once and exits. There are no background jobs.

## Add expense

- **Id:** add-expense
- **Trigger:** `tally add`
- **Preconditions:** the amount is a positive number and the date is valid
- **Steps:**
  1. Give the expense the next id.
  2. Append it to the file.
- **Side effects:** none
- **On failure:** nothing is written; exit 2

## check-budget (planned)

- **Id:** check-budget
- **Trigger:** `tally budget check`
- **Preconditions:** none
- **Steps:**
  1. Sum the month's expenses per budgeted category.
  2. Mark each ok or over.
- **Side effects:** none
- **On failure:** nothing is written; exit 2
