export function invoiceTotal(lines) {
  return lines.reduce((sum, line) => sum + line.quantity * line.unit_price, 0);
}
