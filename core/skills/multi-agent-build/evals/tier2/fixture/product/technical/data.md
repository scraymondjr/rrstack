# Data

One person's expenses, kept in one JSON file on their machine.

## Entities

### Expense

- **Owner:** the person running the tool
- **Visibility:** local file only
- **Fields:**

  | Field    | Type   | Notes                              |
  | -------- | ------ | ---------------------------------- |
  | id       | number | 1, 2, 3, in the order added        |
  | date     | date   | YYYY-MM-DD, defaults to today      |
  | amount   | number | positive                           |
  | category | text   | required                           |
  | note     | text   | optional                           |

- **Relationships:** none
