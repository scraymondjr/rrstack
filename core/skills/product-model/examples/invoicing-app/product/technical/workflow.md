# Workflow

User-initiated processes and the side effects they cause. There is no standalone background job in this version other than handing a message to the mail provider when an invoice is sent.

## Sign up

- **Id:** sign-up
- **Trigger:** the visitor submits the sign-up form
- **Preconditions:** email is not already used
- **Steps:**
  1. Create the User.
  2. Sign them in.
  3. Take them to the empty dashboard.
- **Side effects:** none beyond the new account
- **On failure:** no account is created; the visitor sees why (for example, email already used)

## Create client

- **Id:** create-client
- **Trigger:** the user saves the client form
- **Preconditions:** name and email are present; email is unique for this user
- **Steps:**
  1. Validate.
  2. Create or update the Client.
- **Side effects:** the client appears on the list and in the invoice editor's client picker
- **On failure:** no change is saved; validation errors are shown

## Create draft invoice

- **Id:** create-draft-invoice
- **Trigger:** the user saves a new invoice
- **Preconditions:** a Client is selected; at least one LineItem is valid
- **Steps:**
  1. Validate.
  2. Assign an invoice number if this is the first save.
  3. Save the Invoice as `draft` with its LineItems.
- **Side effects:** the draft appears on the invoice list and dashboard
- **On failure:** nothing is numbered or stored

## Edit or discard draft

- **Id:** edit-or-discard-draft
- **Trigger:** the user saves changes to a draft, or chooses discard
- **Preconditions:** the invoice is a draft and belongs to the user
- **Steps (save):** update header fields and line items; keep status `draft`
- **Steps (discard):** delete the draft and its line items
- **Side effects:** lists and dashboard reflect the new state
- **On failure:** the previous draft remains
- **Notes:** sent, paid, and void invoices cannot be discarded this way; sent invoices are voided, not discarded

## Send invoice

- **Id:** send-invoice
- **Trigger:** the user chooses Send on the editor or preview
- **Preconditions:** the invoice is a draft, belongs to the user, has a client with an email, and has at least one line item
- **Steps:**
  1. Validate the preconditions.
  2. Set status to `sent`, set `sent_at` and `issued_on` if missing, and create a `public_token` if missing.
  3. Email the client the public link.
- **Side effects:** the client receives email; the invoice shows as sent on the list and dashboard
- **On failure:** the invoice stays a draft; the user is told that send did not complete

## Record payment

- **Id:** record-payment
- **Trigger:** the user records a payment on a sent invoice
- **Preconditions:** the invoice is `sent` or already `paid`; the amount is greater than zero
- **Steps:**
  1. Create the Payment.
  2. If recorded payments now cover the invoice total, set status to `paid`.
- **Side effects:** the invoice list, dashboard, and public preview show the new payment status
- **On failure:** no payment is stored; status is unchanged

## Render PDF

- **Id:** render-pdf
- **Trigger:** the user or a token holder chooses download on the preview
- **Preconditions:** the viewer is the owner, or the invoice is sent/paid and the token matches
- **Steps:** produce a PDF of the same content as the preview
- **Side effects:** none
- **On failure:** the preview remains; the download does not start

## Void sent invoice

- **Id:** void-sent-invoice
- **Trigger:** the user voids a sent invoice that should not be collected
- **Preconditions:** the invoice is `sent` and has no payments
- **Steps:** set status to `void`; the public link stops working
- **Side effects:** the invoice is no longer outstanding
- **On failure:** status is unchanged
