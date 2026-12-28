import { calcTot } from "./totals.js";

export const row = (invoice) => [invoice.number, invoice.status, calcTot(invoice.lines)];
