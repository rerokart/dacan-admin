// Payment window maths: split payment rows, quick cash notes, change and the reason Complete Sale is off.
// Amounts arrive in rupees (numbers) and are worked out in paise integers, so 0.1 + 0.2 pays 0.3.
// Pure: no React (node test loads it).

export type PaymentMethod = "cash" | "upi" | "card" | "credit_note";

export interface PaymentRow {
  method: PaymentMethod;
  /** What this row pays of the bill (for cash: the cash part). */
  amount: number;
  /** Cash only: the notes handed over. Left empty, it counts as exact. */
  amount_received?: number;
  /** UPI / card only: optional reference, at most 40 characters. */
  reference?: string;
  /** UPI / card only: ticked by staff after checking the money arrived. */
  received?: boolean;
}

export interface SaleBlockState {
  rows: PaymentRow[];
  total: number;
  buyerProblem: string | null;
  quoteFresh: boolean;
  online: boolean;
}

const toPaise = (rupees: number | null | undefined) => (Number.isFinite(rupees) ? Math.round((rupees as number) * 100) : 0);
const toRupees = (paise: number) => paise / 100;

const rupeeFormat = (digits: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: digits, maximumFractionDigits: digits });
const RUPEES_2 = rupeeFormat(2);
const RUPEES_0 = rupeeFormat(0);

/** "₹4,521.00": always two decimals (the server's wording for totals). */
export const formatRupees2 = (rupees: number) => RUPEES_2.format(toRupees(toPaise(rupees)));

/** "₹121" for whole rupees, "₹120.50" otherwise. */
export const formatRupeesShort = (rupees: number) => {
  const paise = toPaise(rupees);
  return (paise % 100 === 0 ? RUPEES_0 : RUPEES_2).format(toRupees(paise));
};

const NOTE_STEPS = [10, 50, 100, 500, 2000];

/** Exact first, then the cash part rounded up to the next ₹10, ₹50, ₹100, ₹500 and ₹2,000, no repeats, at most four. */
export function quickNotes(cashPart: number): number[] {
  const exact = toPaise(cashPart);
  if (exact <= 0) return [];
  const notes = [exact];
  for (const step of NOTE_STEPS) {
    const stepPaise = step * 100;
    const note = Math.ceil(exact / stepPaise) * stepPaise;
    if (!notes.includes(note)) notes.push(note);
  }
  return notes.slice(0, 5).map(toRupees);
}

/** Change to give back and what is still due, on the cash part only. */
export function cashChange(received: number, cashPart: number): { change: number; stillDue: number } {
  const diff = toPaise(received) - toPaise(cashPart);
  return { change: toRupees(Math.max(0, diff)), stillDue: toRupees(Math.max(0, -diff)) };
}

/** Sum of the rows against the total; `left` is never below 0 (an overpaid bill doesn't add up). */
export function paymentSummary(rows: PaymentRow[], total: number): { paid: number; left: number; addsUp: boolean } {
  const paid = rows.reduce((sum, row) => sum + toPaise(row.amount), 0);
  const due = toPaise(total);
  return { paid: toRupees(paid), left: toRupees(Math.max(0, due - paid)), addsUp: paid === due };
}

/** "₹3,521 left to pay", or "Paid ₹4,521 of ₹4,521" once nothing is left (exchange credit counts as paid). */
export function paymentProgressText(rows: PaymentRow[], total: number): string {
  const { paid, left } = paymentSummary(rows, total);
  return left > 0 ? `${formatRupeesShort(left)} left to pay` : `Paid ${formatRupeesShort(paid)} of ${formatRupeesShort(total)}`;
}

/** The fixed "Exchange credit" row of an exchange bill: the credit note's value, paid before anything else. */
export const exchangeCreditRow = (credit: number): PaymentRow => ({ method: "credit_note", amount: credit });

/**
 * The typed rows with the exchange credit row first (exactly one, for `credit`); any other
 * credit_note row is dropped. No credit (a normal sale, or 0): the same rows back.
 */
export function withExchangeCredit(rows: PaymentRow[], credit: number | null | undefined): PaymentRow[] {
  if (!credit || toPaise(credit) <= 0) return rows;
  return [exchangeCreditRow(credit), ...rows.filter((row) => row.method !== "credit_note")];
}

/**
 * A new array with a row for `method` filled with what is still to pay; the same rows when the method
 * has one. Never adds exchange credit: that row is fixed by `withExchangeCredit`.
 */
export function addPaymentRow(rows: PaymentRow[], method: PaymentMethod, total: number): PaymentRow[] {
  if (method === "credit_note" || rows.some((row) => row.method === method)) return rows;
  const row: PaymentRow = { method, amount: paymentSummary(rows, total).left };
  if (method === "upi" || method === "card") row.received = false;
  return [...rows, row];
}

const METHOD_LABEL: Record<"upi" | "card", string> = { upi: "UPI", card: "card" };

/** Why Complete Sale is off, in the order the screen checks it, or null when the sale can go. */
export function saleBlockReason(state: SaleBlockState): string | null {
  if (!state.online) return "No internet. Sales are paused until the connection is back.";
  if (!state.quoteFresh) return "Waiting for the latest total";
  if (!paymentSummary(state.rows, state.total).addsUp) {
    return `Payments must add up to the total (${formatRupees2(state.total)})`;
  }
  for (const row of state.rows) {
    if ((row.method === "upi" || row.method === "card") && !row.received) {
      return `Tick Received on the ${METHOD_LABEL[row.method]} payment`;
    }
  }
  const cash = state.rows.find((row) => row.method === "cash");
  if (cash && cash.amount_received !== undefined) {
    const { stillDue } = cashChange(cash.amount_received, cash.amount);
    if (stillDue > 0) return `${formatRupeesShort(stillDue)} still due`;
  }
  return state.buyerProblem || null;
}
