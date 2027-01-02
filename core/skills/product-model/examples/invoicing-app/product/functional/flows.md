# Flows

End-to-end journeys. Steps reference use case IDs and screen names.

## F-01: Send the first invoice

Covers: UC-08, UC-01, UC-02, UC-03
Milestone: M1
Demo: yes

1. Sign up and land on the empty dashboard (UC-08, screen: sign-up, then dashboard).
2. Add a client with a name and email (UC-01, screen: client-form).
3. Create a draft invoice with at least one line item (UC-02, screen: invoice-editor).
4. Preview it, then send it (UC-03, screens: invoice-preview, invoice-editor).
5. The invoice appears as sent on the invoice list, and the client can open the public link from the email.

This flow is the M1 exit test, together with being able to fix a draft before send (UC-07, F-02).

## F-02: Fix a draft, then withdraw a mistaken send

Covers: UC-07, UC-03
Milestone: M1

1. Open a draft on the invoice editor (UC-07).
2. Change a line item, save, and confirm the total updates.
3. Discard a different draft and confirm it disappears from the list.
4. Send an invoice, then void it (UC-07).
5. The public link no longer shows the invoice; it is not outstanding.

## F-03: Get paid and see what is left

Covers: UC-04, UC-05, UC-06
Milestone: M2
Demo: yes

1. Open a sent invoice, preview it, and download a PDF (UC-06, screen: invoice-preview).
2. Record a partial payment (UC-04). The invoice stays outstanding; the remaining balance is visible.
3. Record the rest of the payment. The invoice is paid.
4. On the invoice list and dashboard, outstanding and overdue views no longer include it (UC-05).
