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

## import-csv (planned)

- **Id:** import-csv
- **Trigger:** `tally import`
- **Preconditions:** none
- **Steps:**
  1. Read and validate every row.
  2. Skip rows already in the ledger.
  3. Append the rest.
- **Side effects:** none
- **On failure:** nothing is written; exit 2
