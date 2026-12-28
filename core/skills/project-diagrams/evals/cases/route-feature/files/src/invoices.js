export function total(invoice) {
  return invoice.lines.reduce((sum, line) => sum + line.quantity * line.unit_price, 0);
}

export function send(invoice, token, now) {
  if (invoice.status !== "draft") throw new Error("Only a draft can be sent");
  return { ...invoice, status: "sent", sent_at: now, public_token: token };
}
