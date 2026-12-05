# Interface

Screens, endpoints, and integrations. Each entry lists what it shows, what actions it offers, and which entities it reads or writes. Routes are product names, not framework paths. Implementation detail does not belong here.

For an agentic product, replace screens with **tools and channels** (chat, email, API, other agents). For an agentic product, start from the agentic templates bundled with this skill (tools and channels instead of screens; policy required).

## Screens

### Example: Invoice editor

- **Id:** invoice-editor
- **Route:** `/invoices/:id`
- **Shows:** invoice header, client, line items, totals, status
- **Actions:** add or edit a line, save draft, send, discard
- **Reads:** Invoice, Client, LineItem
- **Writes:** Invoice, LineItem

<!-- Replace the example. One heading per screen. -->

## Endpoints

Public or partner-facing endpoints that are part of the product, if any. Internal app routes already listed as screens do not need to be repeated here.

<!-- ### Example: Public invoice view
- **Route:** `GET /p/:token`
- **Shows:** a sent invoice, payment status
- **Actions:** none (or pay, if that is in scope)
- **Reads:** Invoice, Client, LineItem
- **Writes:** none
-->

## Integrations

External systems the product talks to, and for what.

<!-- ### Email
- Sends invoice-delivery and payment-receipt messages.
- Reads nothing from the mail provider.
-->
