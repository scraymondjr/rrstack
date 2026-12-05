# Data

What exists in this invoicing app. A User is the freelancer. Everything they create is owned by them and visible only to them, except a sent invoice, which a client can view with a secret link.

## Entities

### User

- **Owner:** self
- **Visibility:** self only
- **Fields:**

  | Field         | Type  | Notes                          |
  | ------------- | ----- | ------------------------------ |
  | name          | text  | required                       |
  | email         | email | required, unique, used to sign in |
  | business_name | text  | optional, shown on invoices    |

- **Relationships:**
  - has many Clients, Invoices, and Payments

### Client

- **Owner:** the User who created it
- **Visibility:** owner only (the client's email is used for delivery, not for login)
- **Fields:**

  | Field        | Type  | Notes                       |
  | ------------ | ----- | --------------------------- |
  | name         | text  | required                    |
  | email        | email | required, unique per owner  |
  | organization | text  | optional                    |

- **Relationships:**
  - belongs to User
  - has many Invoices

### Invoice

- **Owner:** the User who created it
- **Visibility:** owner always; a client may view a *sent* invoice via a secret public token
- **Fields:**

  | Field        | Type   | Notes                                         |
  | ------------ | ------ | --------------------------------------------- |
  | number       | text   | assigned on first save, unique per owner      |
  | status       | enum   | draft, sent, paid, void                       |
  | currency     | text   | default USD                                   |
  | issued_on    | date   | set when sent, editable on drafts             |
  | due_on       | date   | optional                                      |
  | notes        | text   | optional, printed on the invoice              |
  | sent_at      | time   | set when sent                                 |
  | public_token | text   | created when sent; grants client view access  |

- **Relationships:**
  - belongs to User and to Client
  - has many LineItems
  - has many Payments
- **Rules:**
  - totals are the sum of line items (no tax or discount in this version)
  - paid is only reached when recorded payments cover the total
  - a sent or paid invoice cannot have its line items or client changed; void it and start another if a correction is needed

### LineItem

- **Owner:** the User who owns the parent Invoice
- **Visibility:** same as the parent Invoice
- **Fields:**

  | Field       | Type   | Notes              |
  | ----------- | ------ | ------------------ |
  | description | text   | required           |
  | quantity    | number | required, > 0      |
  | unit_price  | money  | required           |

- **Relationships:**
  - belongs to Invoice
- **Rules:** amount is quantity × unit_price

### Payment

- **Owner:** the User who recorded it
- **Visibility:** owner only (the public invoice view shows that a payment was recorded, not how it was taken)
- **Fields:**

  | Field      | Type | Notes                          |
  | ---------- | ---- | ------------------------------ |
  | amount     | money | required, > 0                 |
  | received_on | date | required                      |
  | method     | text  | optional, e.g. bank transfer  |
  | note       | text  | optional                      |

- **Relationships:**
  - belongs to Invoice (and so to User)
