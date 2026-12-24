// Text for printed bills and credit notes. Pure: no React (node test loads it).
import { formatQuantity } from "@/utils/quantity";
import { stateName } from "@/utils/indiaStates";
import { formatIndiaDay } from "@/utils/indiaTime";
import { formatRupees2 } from "../payment/paymentMath";
import type { BillCustomer, BillPayment, Buyer, InvoiceHeader, PlaceOfSupply } from "@/services/posBills.service";
import type { CreditNote, ReturnReason } from "@/services/posReturns.service";

const present = (value: string | null | undefined): string => (typeof value === "string" ? value.trim() : "");

/** "₹1,23,456.70": always two decimals, Indian grouping, worked out in paise. */
export const rupees = (amount: number | null | undefined): string => formatRupees2(Number(amount) || 0);

/** "Tax Invoice" when the bill's header has a store GSTIN, else "Invoice". */
export function invoiceTitle(header: Pick<InvoiceHeader, "gstin"> | null | undefined): "Tax Invoice" | "Invoice" {
  return present(header?.gstin) ? "Tax Invoice" : "Invoice";
}

/** "Karnataka (29)", or the name alone without a code. */
function stateText(state: string | null | undefined, code: string | null | undefined): string {
  const codeText = present(code);
  const name = present(state) || (codeText ? stateName(codeText) ?? "" : "");
  if (!name) return codeText;
  return codeText ? `${name} (${codeText})` : name;
}

/** "Place of supply: Karnataka (29)"; without a store state code "Place of supply: Karnataka"; "" with no state. */
export function placeOfSupplyText(place: PlaceOfSupply | null | undefined): string {
  const text = stateText(place?.state, place?.state_code);
  return text ? `Place of supply: ${text}` : "";
}

/**
 * The buyer block from the bill's own copy: name and phone (or "Walk-in"), business name, each
 * address line, state with its code and "Buyer GSTIN: …", each only when present.
 */
export function buyerLines(doc: { buyer?: Buyer | null; customer?: BillCustomer | null }): string[] {
  const buyer = doc.buyer;
  const name = present(buyer?.name);
  const phone = present(doc.customer?.mobile);
  const lines: string[] = [];
  if (name) lines.push(phone ? `${name} · ${phone}` : name);
  else lines.push(phone ? `Walk-in · ${phone}` : "Walk-in");
  const business = present(buyer?.business_name);
  if (business) lines.push(business);
  for (const line of present(buyer?.address).split(/\r?\n/)) {
    if (line.trim()) lines.push(line.trim());
  }
  const state = stateText(buyer?.state, buyer?.state_code);
  if (state) lines.push(state);
  const gstin = present(buyer?.gstin);
  if (gstin) lines.push(`Buyer GSTIN: ${gstin}`);
  return lines;
}

/** "2.5 m × ₹120.00" for a loose unit, "3 × ₹45.50" otherwise. */
export function lineQuantityText(line: { quantity: number; unit_of_measure?: string | null; unit_price: number }): string {
  return `${formatQuantity(line.quantity, line.unit_of_measure)} × ${rupees(line.unit_price)}`;
}

const METHOD_NAMES: Record<string, string> = { cash: "Cash", upi: "UPI", card: "Card", credit_note: "Exchange credit" };

/** "Cash ₹4,521.00", "UPI ₹2,000.00 (1234)", "Exchange credit CN/26-27/00004 ₹1,000.00". */
export function paymentText(payment: BillPayment): string {
  const amount = rupees(payment.amount);
  if (payment.method === "credit_note") {
    const number = present(payment.credit_note_number);
    return number ? `Exchange credit ${number} ${amount}` : `Exchange credit ${amount}`;
  }
  const name = METHOD_NAMES[payment.method] ?? payment.method;
  const reference = present(payment.reference);
  return reference ? `${name} ${amount} (${reference})` : `${name} ${amount}`;
}

/** "RK/26-27/00001" -> "RK-26-27-00001.pdf" (the server's file name). */
export function pdfFileName(number: string): string {
  const base = present(number)
    .replace(/[^A-Za-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${base || "bill"}.pdf`;
}

export const RETURN_REASON_LABELS: Record<ReturnReason, string> = {
  changed_mind: "Changed mind",
  wrong_item: "Wrong item given",
  defective: "Defective",
  other: "Other",
};

/** "Defective", or "Other: <note>". */
export function returnReasonText(reason: ReturnReason | string, note?: string | null): string {
  const label = RETURN_REASON_LABELS[reason as ReturnReason] ?? reason;
  const extra = present(note);
  return extra ? `${label}: ${extra}` : label;
}

export interface TaxRateRow {
  rate: number;
  taxable: number;
  cgst: number;
  sgst: number;
}

const paise = (rupeesValue: number | null | undefined) => (Number.isFinite(rupeesValue) ? Math.round((rupeesValue as number) * 100) : 0);

/** Taxable value, CGST and SGST added up per GST rate (lowest rate first), in paise so the sums are exact. */
export function taxByRate(
  lines: { gst_rate: number | null; taxable_value: number; cgst_amount: number; sgst_amount: number }[]
): TaxRateRow[] {
  const byRate = new Map<number, { taxable: number; cgst: number; sgst: number }>();
  for (const line of lines) {
    const rate = Number(line.gst_rate) || 0;
    const row = byRate.get(rate) ?? { taxable: 0, cgst: 0, sgst: 0 };
    row.taxable += paise(line.taxable_value);
    row.cgst += paise(line.cgst_amount);
    row.sgst += paise(line.sgst_amount);
    byRate.set(rate, row);
  }
  return [...byRate.entries()]
    .sort(([a], [b]) => a - b)
    .map(([rate, row]) => ({ rate, taxable: row.taxable / 100, cgst: row.cgst / 100, sgst: row.sgst / 100 }));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A day as "23 Dec 2026": a "YYYY-MM-DD" India day as is, a timestamp in India time, other text unchanged. */
export function dayText(value: string | null | undefined): string {
  const text = present(value);
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (day) return `${Number(day[3])} ${MONTHS[Number(day[2]) - 1] ?? ""} ${day[1]}`;
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) return formatIndiaDay(text) || text;
  return text;
}

/** "Against invoice RK/26-27/00012 dated 23 Dec 2026". */
export function againstText(against: { invoice_number: string; date: string } | null | undefined): string {
  if (!against) return "";
  const date = dayText(against.date);
  return date ? `Against invoice ${against.invoice_number} dated ${date}` : `Against invoice ${against.invoice_number}`;
}

const REFUND_METHOD_NAMES: Record<string, string> = { cash: "Cash", upi: "UPI", card: "Card" };

/**
 * A credit note's settlement, as the server PDF prints it: "Exchange bill …" when the credit went
 * to a new bill, then every refund row (an exchange whose new bill costs less gives the rest back).
 */
export function settlementLines(note: Pick<CreditNote, "kind" | "exchange_bill" | "refunds">): {
  exchangeBill: string | null;
  refunds: { label: string; amount: number }[];
} {
  const invoice = present(note.exchange_bill?.invoice_number);
  return {
    exchangeBill: invoice ? `Exchange bill ${invoice}` : null,
    refunds: (note.refunds ?? []).map((refund) => {
      const name = REFUND_METHOD_NAMES[refund.method] ?? String(refund.method ?? "").toUpperCase();
      const refundNote = present(refund.note);
      return { label: refundNote ? `${name} (${refundNote})` : name, amount: Number(refund.amount) || 0 };
    }),
  };
}
