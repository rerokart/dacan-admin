// The `payments` list of a sale body, built from the Payment window's rows, and the money box reader.
// Pure: no React (node test loads it).
import type { PaymentRow } from "./paymentMath";

/** One row of `payments` as the server takes it. The Received tick is a screen check, never sent. */
export interface SalePaymentBody {
  method: "cash" | "upi" | "card";
  amount: number;
  /** Cash only: the notes handed over (left out when nothing was typed: exact) */
  amount_received?: number;
  /** UPI / card only, when typed */
  reference?: string;
}

const paise = (rupees: number) => Math.round(rupees * 100) / 100;

/**
 * The rows as the sale body sends them: amounts rounded to the paise, cash with its received
 * amount, UPI / card with a trimmed reference. Exchange credit rows are left out (the server makes
 * that row from its own credit value).
 */
export function paymentsBody(rows: readonly PaymentRow[]): SalePaymentBody[] {
  const body: SalePaymentBody[] = [];
  for (const row of rows) {
    if (row.method === "credit_note") continue;
    const out: SalePaymentBody = { method: row.method, amount: paise(row.amount) };
    if (row.method === "cash") {
      if (typeof row.amount_received === "number" && Number.isFinite(row.amount_received)) {
        out.amount_received = paise(row.amount_received);
      }
    } else {
      const reference = (row.reference ?? "").trim();
      if (reference) out.reference = reference;
    }
    body.push(out);
  }
  return body;
}

const MONEY_TEXT = /^(\d+(\.\d{0,2})?|\.\d{1,2})$/;

/** Rupees typed in a box ("4521", "120.50", ".5"); null for blank, more than 2 decimals or anything else. */
export function moneyFromText(text: string): number | null {
  const value = (text ?? "").trim();
  if (!MONEY_TEXT.test(value)) return null;
  return paise(Number(value));
}
