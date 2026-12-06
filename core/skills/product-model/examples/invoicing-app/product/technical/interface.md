# Interface

Screens the freelancer uses, the public invoice link a client opens, and the email integration used to deliver invoices. There is no client login and no public API in this version.

## Screens

### Sign up

- **Id:** sign-up
- **Route:** `/signup`
- **Shows:** name, email, password, optional business name
- **Actions:** create account, go to sign in
- **Reads:** none
- **Writes:** User

### Sign in

- **Id:** sign-in
- **Route:** `/signin`
- **Shows:** email, password
- **Actions:** sign in
- **Reads:** User
- **Writes:** none (session only)

### Dashboard

- **Id:** dashboard
- **Route:** `/`
- **Shows:** counts of draft, sent, and overdue invoices; recent invoices; a prompt to add a client or create an invoice when the account is empty
- **Actions:** go to clients, go to invoices, create invoice
- **Reads:** Invoice, Client, Payment
- **Writes:** none

### Client list

- **Id:** client-list
- **Route:** `/clients`
- **Shows:** the owner's clients (name, email, organization)
- **Actions:** add a client, edit a client, open a client's invoices
- **Reads:** Client
- **Writes:** none

### Client form

- **Id:** client-form
- **Route:** `/clients/new`, `/clients/:id`
- **Shows:** name, email, organization
- **Actions:** save, cancel
- **Reads:** Client
- **Writes:** Client

### Invoice list

- **Id:** invoice-list
- **Route:** `/invoices`
- **Shows:** the owner's invoices with number, client, status, total, due date; a filter for outstanding (sent and unpaid or underpaid) and overdue
- **Actions:** create invoice, open an invoice, filter by status
- **Reads:** Invoice, Client, Payment
- **Writes:** none

### Invoice editor

- **Id:** invoice-editor
- **Route:** `/invoices/new`, `/invoices/:id`
- **Shows:** client, dates, notes, line items, totals, status
- **Actions:** choose or add a client, add or edit or remove a line, save draft, preview, send, discard draft, void a sent invoice, record a payment
- **Reads:** Invoice, Client, LineItem, Payment
- **Writes:** Invoice, LineItem
- **Notes:** send, void, and record-payment are hidden or disabled when the invoice status does not allow them

### Invoice preview

- **Id:** invoice-preview
- **Route:** `/invoices/:id/preview` (owner) and `/p/:token` (client, sent invoices only)
- **Shows:** the invoice as it will be presented to the client, including payment status
- **Actions:** download PDF (owner and client); back to editor or send (owner only)
- **Reads:** Invoice, Client, LineItem, Payment
- **Writes:** none

## Endpoints

### Public invoice view

- **Id:** public-invoice-view
- **Route:** `GET /p/:token`
- **Shows:** a sent or paid invoice for a holder of the secret token
- **Actions:** download PDF
- **Reads:** Invoice, Client, LineItem, Payment
- **Writes:** none
- **Notes:** a draft has no token; a voided invoice is not shown

## Integrations

### Email

- **Id:** email
- Sends the client a link to a just-sent invoice (`/p/:token`).
- Sends the freelancer a copy when they opt to be copied (not required in M1).
- Reads nothing from the mail provider.
