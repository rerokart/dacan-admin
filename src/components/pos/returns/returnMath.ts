// Return screen maths: what can still be returned from a bill line, the refund cap per method and the
// prefilled refund rows. Mirrors the backend `pos_return_rules` (refund_caps, prefill_refunds); the server
// decides. Quantities in thousandths and money in paise integers. Pure: no React (node test loads it).

export type RefundMethod = "cash" | "upi" | "card";

export interface BillPayment {
  method: RefundMethod | "credit_note";
  amount: number;
}

export interface RefundRow {
  method: RefundMethod;
  amount: number;
}

export interface ReturnableLine {
  quantity: number;
  returned_quantity?: number | null;
  /** The line's copy of the flag at the time of sale (not the product's current flag). */
  is_returnable: boolean;
}

const toThousandths = (value: number | null | undefined) => (Number.isFinite(value) ? Math.round((value as number) * 1000) : 0);
const toPaise = (rupees: number | null | undefined) => (Number.isFinite(rupees) ? Math.round((rupees as number) * 100) : 0);

/** Exchange credit is refunded as cash. */
const refundMethodOf = (method: BillPayment["method"]): RefundMethod => (method === "credit_note" ? "cash" : method);

/** Bought minus already returned, never below 0; 0 for a non-returnable line. */
export function returnableQuantity(line: ReturnableLine): number {
  if (!line.is_returnable) return 0;
  return Math.max(0, toThousandths(line.quantity) - toThousandths(line.returned_quantity)) / 1000;
}

function capsInPaise(payments: BillPayment[], refundsBefore: RefundRow[]): Record<RefundMethod, number> {
  const caps: Record<RefundMethod, number> = { cash: 0, upi: 0, card: 0 };
  for (const p of payments) caps[refundMethodOf(p.method)] += toPaise(p.amount);
  for (const r of refundsBefore) caps[r.method] -= toPaise(r.amount);
  for (const method of Object.keys(caps) as RefundMethod[]) caps[method] = Math.max(0, caps[method]);
  return caps;
}

/** What can still be refunded each way: paid that way minus earlier refunds that way (exchange credit counts as cash). */
export function refundCaps(payments: BillPayment[], refundsBefore: RefundRow[]): Record<RefundMethod, number> {
  const caps = capsInPaise(payments, refundsBefore);
  return { cash: caps.cash / 100, upi: caps.upi / 100, card: caps.card / 100 };
}

/** Refund rows for `amount`, filled in the order the bill was paid, each up to its cap; empty rows left out. */
export function prefillRefunds(payments: BillPayment[], refundsBefore: RefundRow[], amount: number): RefundRow[] {
  const caps = capsInPaise(payments, refundsBefore);
  const order: RefundMethod[] = [];
  for (const p of payments) {
    const method = refundMethodOf(p.method);
    if (!order.includes(method)) order.push(method);
  }
  let left = Math.max(0, toPaise(amount));
  const rows: RefundRow[] = [];
  for (const method of order) {
    const take = Math.min(left, caps[method]);
    if (take > 0) rows.push({ method, amount: take / 100 });
    left -= take;
  }
  return rows;
}
