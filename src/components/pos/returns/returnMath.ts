// Return screen maths: what can still be returned from a bill line, the refund cap per method and the
// prefilled refund rows. Mirrors the backend `pos_return_rules` (refund_caps, prefill_refunds); the server
// decides. Quantities in thousandths and money in paise integers. Pure: no React (node test loads it).
import { checkQuantity, formatQuantity } from "@/utils/quantity";
import { formatRupees2 } from "../payment/paymentMath";
import { RETURN_REASON_LABELS } from "../print/billText";
import type { CreditNote, CreditNoteLine, ReturnCondition, ReturnKind, ReturnReason } from "@/services/posReturns.service";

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

// -- the Return screen's checks ------------------------------------------------------------------

export const NOT_RETURNABLE_MESSAGE = "This item can't be returned";
export const REFUND_NOTE_MAX = 100;

/** The reasons in the order the select shows them. */
export const RETURN_REASONS: { value: ReturnReason; label: string }[] = (
  ["changed_mind", "wrong_item", "defective", "other"] as const
).map((value) => ({ value, label: RETURN_REASON_LABELS[value] }));

const METHOD_NAMES: Record<RefundMethod, string> = { cash: "Cash", upi: "UPI", card: "Card" };

export interface ReturnQuantityLine extends ReturnableLine {
  product_name: string;
  unit_of_measure?: string | null;
}

/**
 * A typed return quantity for one bill line: the line must be returnable, the text a plain quantity
 * (decimals only for loose units, at most 3 places, more than 0), and no more than can still be
 * returned ("Only 1.25 m of Copper wire can be returned from this bill", the server's wording).
 */
export function checkReturnQuantity(text: string, line: ReturnQuantityLine): { value: number } | { error: string } {
  if (!line.is_returnable) return { error: NOT_RETURNABLE_MESSAGE };
  const checked = checkQuantity(text, line.unit_of_measure);
  if ("error" in checked) return checked;
  const left = returnableQuantity(line);
  if (toThousandths(checked.value) > toThousandths(left)) {
    return { error: `Only ${formatQuantity(left, line.unit_of_measure)} of ${line.product_name} can be returned from this bill` };
  }
  return checked;
}

export interface RefundDraft {
  method: RefundMethod;
  /** Rupees; null when the box doesn't hold a valid amount */
  amount: number | null;
  /** Required for UPI and card (they are refunded by hand) */
  note?: string | null;
}

const validAmount = (amount: number | null | undefined): amount is number =>
  typeof amount === "number" && Number.isFinite(amount) && amount > 0 && Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6;

/** A row's amount over what can still be refunded that way; null within the cap or with no amount. */
export function refundOverCap(method: RefundMethod, amount: number | null, cap: number): string | null {
  if (toPaise(amount) <= toPaise(cap)) return null;
  return `${METHOD_NAMES[method]} refunds can be at most ${formatRupees2(cap)} on this bill`;
}

/**
 * The first problem with the refund rows for a credit of `credit`, in the server's order: one row per
 * method, an amount above 0 with up to 2 decimals, a note for UPI and card (at most 100 characters),
 * each method within its cap, then the rows must add up exactly. null when the rows are right.
 */
export function refundProblem(
  rows: readonly RefundDraft[],
  credit: number,
  caps: Record<RefundMethod, number>
): string | null {
  const seen = new Set<RefundMethod>();
  for (const row of rows) {
    if (seen.has(row.method)) return "Add one refund per method";
    seen.add(row.method);
    if (!validAmount(row.amount)) return "Refund amount must be more than 0, with up to 2 decimals";
    const note = (row.note ?? "").trim();
    if ((row.method === "upi" || row.method === "card") && !note) return "Add a note for UPI and card refunds";
    if (note.length > REFUND_NOTE_MAX) return `Refund note can be at most ${REFUND_NOTE_MAX} characters`;
  }
  for (const row of rows) {
    const over = refundOverCap(row.method, row.amount, caps[row.method]);
    if (over) return over;
  }
  const sum = rows.reduce((total, row) => total + toPaise(row.amount), 0);
  if (sum !== toPaise(credit)) return `Refunds must add up to ${formatRupees2(credit)}`;
  return null;
}

/** A return line as the server takes it. */
export interface ReturnLineBody {
  order_item_id: string;
  quantity: number;
  condition: ReturnCondition | null;
}

/**
 * What the return key is made for (saleKeyFor): the picked lines, the kind and the refunds. A change
 * to any of them makes a new key; a retry of the same return keeps it.
 */
export function returnLineSignature(
  lines: readonly ReturnLineBody[],
  kind: ReturnKind,
  refunds: readonly RefundDraft[],
  extra = ""
): string {
  const lineText = lines.map((l) => `${l.order_item_id}:${toThousandths(l.quantity)}:${l.condition ?? "-"}`).join(",");
  const refundText = refunds.map((r) => `${r.method}:${toPaise(r.amount)}:${(r.note ?? "").trim()}`).join(",");
  return `${kind}|${lineText}|${refundText}|${extra}`;
}

type ApiLine = Partial<CreditNoteLine> & { name?: string; option?: string | null };
type ApiTotals = Record<string, number | string | null | undefined>;
type ApiCreditNote = Omit<Partial<CreditNote>, "lines" | "totals"> & { lines?: ApiLine[]; totals?: ApiTotals };

const num = (value: unknown): number | undefined => (value === null || value === undefined ? undefined : Number(value));

/**
 * The server's credit note (lines keyed `name` / `option`, totals keyed `taxable_value` / `total`) in
 * the shape the print sheets read (`product_name` / `variant_name`, `taxable_amount` / `total_amount`).
 */
export function creditNoteFromApi(raw: ApiCreditNote): CreditNote {
  const totals = raw.totals ?? {};
  return {
    ...(raw as CreditNote),
    lines: (raw.lines ?? []).map((line) => ({
      ...(line as CreditNoteLine),
      product_name: line.product_name ?? line.name ?? "",
      variant_name: line.variant_name ?? line.option ?? null,
    })),
    totals: {
      taxable_amount: num(totals.taxable_amount ?? totals.taxable_value),
      cgst_amount: num(totals.cgst_amount),
      sgst_amount: num(totals.sgst_amount),
      tax_amount: num(totals.tax_amount),
      round_off: num(totals.round_off),
      total_amount: num(totals.total_amount ?? totals.total) ?? 0,
    },
    refunds: raw.refunds ?? [],
    exchange_bill: raw.exchange_bill ?? null,
  };
}

export const OVERRIDE_REASON_MESSAGE = "Give a reason for allowing a late return";
export const OVERRIDE_PERMISSION_MESSAGE = "Only someone who can change settings can allow a late return";
export const SWITCHED_OFF_MESSAGE = "Returns are switched off in Settings \u2192 Returns";

/** The late-return reason's problem (5 to 200 characters after trimming), or null. */
export const overrideReasonProblem = (reason: string): string | null => {
  const length = reason.trim().length;
  return length < 5 || length > 200 ? OVERRIDE_REASON_MESSAGE : null;
};

/** Why the window is closed: "Return window ended on 30 Dec 2026", or switched off when there is no last day. */
export function windowClosedMessage(lastDay: string | null | undefined, dayText: (day: string) => string): string {
  return lastDay ? `Return window ended on ${dayText(lastDay)}` : SWITCHED_OFF_MESSAGE;
}

export interface ReturnSaveState {
  /** Lines with a quantity typed */
  picked: number;
  /** The first quantity box message, if any */
  lineError: string | null;
  /** A picked line has no Good / Damaged */
  missingCondition: boolean;
  reason: ReturnReason | "";
  reasonNote: string;
  windowOpen: boolean;
  closedMessage: string;
  canOverride: boolean;
  overrideAllowed: boolean;
  overrideReason: string;
  /** The quote for the current lines has arrived */
  quoteReady: boolean;
  /** refundProblem for the current rows (null when right) */
  refundIssue: string | null;
}

/**
 * Why Save return is off, first problem first (the server's order: lines, condition, reason, window,
 * refunds), or null when the return can be saved. The online check and the quote's own error are the
 * screen's.
 */
export function returnSaveProblem(state: ReturnSaveState): string | null {
  if (state.picked === 0) return "Pick at least one item to return";
  if (state.lineError) return state.lineError;
  if (state.missingCondition) return "Choose Good or Damaged for each item";
  if (!state.reason) return "Pick a reason for the return";
  const note = state.reasonNote.trim();
  if (state.reason === "other" && !note) return "Add a note for Other";
  if (note.length > 200) return "Note can be at most 200 characters";
  if (!state.windowOpen) {
    if (!state.canOverride) return state.closedMessage;
    if (!state.overrideAllowed) return state.closedMessage;
    const problem = overrideReasonProblem(state.overrideReason);
    if (problem) return problem;
  }
  if (!state.quoteReady) return "Waiting for the latest credit value";
  return state.refundIssue;
}

// -- exchange --------------------------------------------------------------------------------------

export const EXCHANGE_ITEMS_MESSAGE = "Add the new items for the exchange";

/**
 * What the difference (new bill total minus the credit) asks for: "pay" (the customer pays the rest
 * in the Payment window), "refund" (money back for the rest) or "even" (nothing changes hands);
 * null while there is no new-bill quote. Compared in paise.
 */
export function exchangeStep(difference: number | null | undefined): "pay" | "refund" | "even" | null {
  if (typeof difference !== "number" || !Number.isFinite(difference)) return null;
  const paise = toPaise(difference);
  return paise > 0 ? "pay" : paise < 0 ? "refund" : "even";
}

export interface ExchangeState {
  /** Lines in the exchange cart */
  itemCount: number;
  /** The first quantity box the cart didn't take */
  cartError: string | null;
  /** A new-bill quote line error or its coupon error */
  newBillError: string | null;
  /** The quote's difference; null while the new bill is being priced */
  difference: number | null;
  /** firstBuyerProblem of the exchange bill's buyer (the original's copy plus the filled fields) */
  buyerProblem: string | null;
  /** refundProblem for the money back (read only when the new bill costs less) */
  refundIssue: string | null;
}

/**
 * The exchange's first problem (after the return's own checks), or null: new items, the cart's
 * boxes, the new bill's pricing, the latest total, the buyer, then the refund rows when the new
 * bill costs less. When it costs more, the Payment window does the payment checks.
 */
export function exchangeProblem(state: ExchangeState): string | null {
  if (state.itemCount === 0) return EXCHANGE_ITEMS_MESSAGE;
  if (state.cartError) return state.cartError;
  if (state.newBillError) return state.newBillError;
  const step = exchangeStep(state.difference);
  if (step === null) return "Waiting for the latest total";
  if (state.buyerProblem) return state.buyerProblem;
  return step === "refund" ? state.refundIssue : null;
}

/** How often the Return screen asks the server again while sales are paused (as the POS page does). */
export const RETURN_RECHECK_MS = 5000;

/**
 * While sales are paused but the browser is online, what the Return screen asks again every
 * RETURN_RECHECK_MS, so a good answer clears the pause: the bill always, and the return quote once
 * one is asked. Not paused, or the browser offline (queries wait and resume on their own): nothing.
 */
export function pausedRecheck(state: {
  online: boolean;
  browserOnline: boolean;
  quoteAsked: boolean;
}): ("bill" | "quote")[] {
  if (state.online || !state.browserOnline) return [];
  return state.quoteAsked ? ["bill", "quote"] : ["bill"];
}
