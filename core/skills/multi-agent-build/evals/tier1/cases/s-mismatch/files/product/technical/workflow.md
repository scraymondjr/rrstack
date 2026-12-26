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

## export-expenses (planned)

- **Id:** export-expenses
- **Trigger:** `tally export`
- **Preconditions:** none
- **Steps:**
  1. Read every expense.
  2. Write them in the chosen format.
- **Side effects:** none
- **On failure:** nothing is written; exit 2
