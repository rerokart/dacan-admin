// POS return types: the credit note as GET pos/returns/:id answers it (backend
// `PosReturnService.get_return`). Types only for now; the API calls come with the Return screen.
// Never any cost, purchase price, profit or margin.
import type { Buyer, BillTotals, InvoiceHeader, PlaceOfSupply } from "./posBills.service";

export type ReturnKind = "refund" | "exchange";
export type ReturnCondition = "good" | "damaged";
export type ReturnReason = "changed_mind" | "wrong_item" | "defective" | "other";
export type RefundMethod = "cash" | "upi" | "card";

export interface CreditNoteLine {
  product_name: string;
  variant_name: string | null;
  unit_of_measure: string | null;
  quantity: number;
  condition: ReturnCondition;
  /** Read from the order line */
  hsn_code: string | null;
  gst_rate: number | null;
  unit_price: number;
  taxable_value: number;
  cgst_amount: number;
  sgst_amount: number;
  tax_amount: number;
  line_total: number;
}

export interface CreditNoteRefund {
  method: RefundMethod;
  amount: number;
  /** UPI / card refunds are done by hand; the note says how */
  note: string | null;
}

export interface CreditNote {
  id: string;
  credit_note_number: string;
  created_at: string;
  header: InvoiceHeader;
  buyer: Buyer;
  place_of_supply: PlaceOfSupply;
  /** The original bill */
  against: { invoice_number: string; date: string };
  lines: CreditNoteLine[];
  /** Same keys as a bill's totals; a credit note has no coupon of its own */
  totals: Partial<BillTotals> & { total_amount: number };
  /** Money-back returns */
  refunds?: CreditNoteRefund[] | null;
  /** Exchange returns */
  exchange_bill?: { id: string; invoice_number: string } | null;
  reason: ReturnReason;
  reason_note: string | null;
  kind: ReturnKind;
}

