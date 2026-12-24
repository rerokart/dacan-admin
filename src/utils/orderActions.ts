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
