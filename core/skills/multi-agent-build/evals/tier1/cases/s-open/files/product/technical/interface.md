# Interface

A command line. Each command is listed as a screen. Usage errors exit 2 with a message on stderr.

## Screens

### Add

- **Id:** add
- **Route:** `tally add AMOUNT CATEGORY [--date YYYY-MM-DD] [--note TEXT]`
- **Shows:** `added <id>`
- **Actions:** add an expense
- **Reads:** none
- **Writes:** Expense

### List

- **Id:** list
- **Route:** `tally list`
- **Shows:** one line per expense: id, date, amount with two decimals, category, note, separated by tabs
- **Actions:** none
- **Reads:** Expense
- **Writes:** none

### Budget (planned)

- **Id:** budget
- **Route:** `tally budget set CATEGORY AMOUNT / tally budget check --month YYYY-MM`
- **Shows:** spent against budget per category
- **Actions:** none
- **Reads:** Expense
- **Writes:** Expense
