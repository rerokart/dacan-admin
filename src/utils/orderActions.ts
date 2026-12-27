// What the order pages show for an order. Pure, so it is tested without React.
// Counter (POS) bills are orders with source "offline": their status and payment change only
// from POS sales, and their invoice PDF comes from GET /pos/bills/:id/pdf (needs pos.view).
import { formatCurrency } from "@/utils/helpers/helperfn";

/** The bit of an order these checks read. */
export interface OrderSourceInput {
  source?: string | null;
}

/** A counter (POS) bill: `source` is "offline". */
export function isCounterBill(order: OrderSourceInput): boolean {
  return order.source === "offline";
}

/**
 * "Download invoice" shows only for counter bills and only to roles with `pos.view`. It stays
 * hidden for online orders until the online GST invoice is built (B14).
 */
export function showDownloadInvoice(order: OrderSourceInput, canPosView: boolean): boolean {
  return isCounterBill(order) && canPosView;
}

const PAYMENT_METHOD_TEXT: Record<string, string> = {
  cod: "COD",
  online: "Online",
  cash: "Cash",
  card: "Card",
  upi: "UPI",
  split: "Split",
  credit_note: "Exchange credit",
};

/** "split" -> "Split", "credit_note" -> "Exchange credit"; an unknown method shows as sent; none -> "—". */
export function paymentMethodText(method: string | null | undefined): string {
  if (!method) return "—";
  return PAYMENT_METHOD_TEXT[method] ?? method;
}

/** The orders list's payment method filter: "" is every method. */
export const ORDER_PAYMENT_METHOD_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All Methods" },
  ...["cod", "online", "cash", "card", "upi", "split", "credit_note"].map((value) => ({
    value,
    label: paymentMethodText(value),
  })),
];

/** One payment row of a counter bill, as the admin order detail sends it. */
export interface OrderPaymentRow {
  method: string;
  amount: number;
  amount_received: number | null;
  change_amount: number | null;
  reference: string | null;
  credit_note_number: string | null;
}

/**
 * The order page's text for one payment row: "Cash" with "Received ₹1,000 · Change ₹400",
 * "UPI" with "Ref 4471", "Exchange credit CN/26-27/00004". The amount is shown beside it.
 */
export function paymentRowText(payment: OrderPaymentRow): { label: string; detail: string | null } {
  const name = paymentMethodText(payment.method);
  const label =
    payment.method === "credit_note" && payment.credit_note_number ? `${name} ${payment.credit_note_number}` : name;
  const parts: string[] = [];
  if (payment.amount_received != null) parts.push(`Received ${formatCurrency(payment.amount_received)}`);
  if (payment.change_amount != null) parts.push(`Change ${formatCurrency(payment.change_amount)}`);
  const reference = payment.reference?.trim();
  if (reference) parts.push(`Ref ${reference}`);
  return { label, detail: parts.length > 0 ? parts.join(" · ") : null };
}

/** The buyer fields a counter bill keeps (its own copy, as printed). */
export interface BillBuyerInput extends OrderSourceInput {
  buyer_name?: string | null;
  buyer_gstin?: string | null;
  buyer_business_name?: string | null;
  buyer_address?: string | null;
  buyer_state?: string | null;
  buyer_state_code?: string | null;
}

/**
 * The Buyer block of a counter bill (ISSUE-08, live QA 2026-12-27): label / value rows for the fields
 * the bill has, the state's name before its code; null for an online order or a bill with none.
 */
export function billBuyerRows(order: BillBuyerInput): { label: string; value: string }[] | null {
  if (!isCounterBill(order)) return null;
  const clean = (value: string | null | undefined) => (typeof value === "string" ? value.trim() : "");
  const state = clean(order.buyer_state) || clean(order.buyer_state_code);
  const rows = [
    { label: "Name", value: clean(order.buyer_name) },
    { label: "Business name", value: clean(order.buyer_business_name) },
    { label: "GSTIN", value: clean(order.buyer_gstin) },
    { label: "Address", value: clean(order.buyer_address) },
    { label: "State", value: state },
  ].filter((row) => row.value !== "");
  return rows.length > 0 ? rows : null;
}

/** "refund" -> "Money back", "exchange" -> "Exchange" (pos_returns.kind). */
export function creditNoteKindText(kind: string | null | undefined): string {
  if (kind === "refund") return "Money back";
  if (kind === "exchange") return "Exchange";
  return kind || "—";
}

/**
 * The payment status a bill shows: a cancelled counter bill reads "cancelled" (its money went back
 * at the counter), never "paid"; anything else shows its own payment status.
 */
export function paymentStatusShown(order: OrderSourceInput & { cancelled_at?: string | null; payment_status?: string | null }): string {
  if (isCounterBill(order) && order.cancelled_at) return "cancelled";
  return order.payment_status || "—";
}
