// POS returns: the credit note (backend `PosReturnService.load_credit_note`, turned into the print
// sheets' keys by `creditNoteFromApi`), the return quote, the save, the Returns list and the credit
// note's PDF. Never any cost, purchase price, profit or margin.
import { defaultAxios } from "@/utils/axios/default.axios";
import { API_ROUTES } from "@/utils/axios/apiEndPoint";
import { downloadBlob } from "@/utils/helpers/helperfn";
import { creditNoteFromApi } from "@/components/pos/returns/returnMath";
import { pdfFileName } from "@/components/pos/print/billText";
import type { Bill, Buyer, BillTotals, InvoiceHeader, PlaceOfSupply } from "./posBills.service";
import type { POSQuote, POSQuoteRequest } from "./pos.service";
import type { SalePaymentBody } from "@/components/pos/payment/saleBody";

export type ReturnKind = "refund" | "exchange";
export type ReturnCondition = "good" | "damaged";
export type ReturnReason = "changed_mind" | "wrong_item" | "defective" | "other";
export type RefundMethod = "cash" | "upi" | "card";

export interface CreditNoteLine {
  order_item_id?: string | null;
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
  against: { order_id?: string; invoice_number: string; date: string };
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


/** One picked line of a return. */
export interface ReturnLineRequest {
  order_item_id: string;
  quantity: number;
  condition: ReturnCondition | null;
}

/** The new items of an exchange, as the quote takes them. */
export interface ReturnExchangeRequest {
  items: POSQuoteRequest["items"];
  coupon_code?: string;
}

/**
 * The `exchange` of a saved return: the new items, the customer's payments for what the credit
 * doesn't cover (only when the new bill costs more; the server makes the exchange credit row
 * itself), the new bill's sale key, and only the buyer fields the original bill lacks (₹50,000 or
 * more). GSTIN and business name are never sent: the new bill keeps the original's.
 */
export interface ReturnExchangeSaveRequest extends ReturnExchangeRequest {
  payments: SalePaymentBody[];
  sale_key: string;
  buyer_name?: string;
  buyer_address?: string;
  buyer_state_code?: string;
}

/** The exchange part of a return quote. */
export interface ExchangeQuote {
  /** The `POST pos/quote` answer for the new items; null without items */
  new_bill_quote: POSQuote | null;
  /** New total T minus the credit C: above 0 the customer pays, below 0 money back; null without items */
  difference: number | null;
  /** The credit note total C */
  credit: number;
}

/** Body of POST pos/returns/quote: the return without its keys. */
export interface ReturnQuoteRequest {
  order_id: string;
  lines: ReturnLineRequest[];
  kind: ReturnKind;
  exchange?: ReturnExchangeRequest;
}

/** One bill line in the quote; the last seven keys are null on lines not picked. */
export interface ReturnQuoteLine {
  order_item_id: string;
  name: string;
  variant_name: string | null;
  unit_of_measure: string | null;
  bought: number;
  returned_before: number;
  /** 0 when not returnable */
  can_return: number;
  is_returnable: boolean;
  quantity: number | null;
  condition: ReturnCondition | null;
  taxable_value: number | null;
  cgst_amount: number | null;
  sgst_amount: number | null;
  tax_amount: number | null;
  line_total: number | null;
}

export interface ReturnQuoteTotals {
  taxable_value: number;
  cgst_amount: number;
  sgst_amount: number;
  tax_amount: number;
  round_off: number;
  /** The credit note total (after the bill cap and round-to-rupee) */
  total: number;
}

export interface ReturnQuoteWindow {
  open: boolean;
  /** "YYYY-MM-DD" (India day); null when returns are switched off */
  last_day: string | null;
  /** Closed, and this admin has settings.edit ("Allow anyway") */
  can_override: boolean;
}

export interface ReturnQuote {
  lines: ReturnQuoteLine[];
  totals: ReturnQuoteTotals;
  window: ReturnQuoteWindow;
  refunds: {
    /** What can still be refunded each way */
    caps: Record<RefundMethod, number>;
    /** Prefilled rows in the order the bill was paid */
    rows: { method: RefundMethod; amount: number }[];
  };
  /** null for money back */
  exchange: ExchangeQuote | null;
}

export interface ReturnRefundRequest {
  method: RefundMethod;
  amount: number;
  note?: string | null;
}

/** Body of POST pos/returns. */
export interface CreateReturnRequest extends Omit<ReturnQuoteRequest, "exchange"> {
  /** kind "exchange" only */
  exchange?: ReturnExchangeSaveRequest;
  /** A UUID: a retry with the same key answers the credit note already saved */
  return_key: string;
  reason: ReturnReason;
  reason_note?: string | null;
  refunds: ReturnRefundRequest[];
  /** Past the window: someone with settings.edit, 5 to 200 characters */
  override_reason?: string | null;
}

export interface CreateReturnResult {
  credit_note: CreditNote;
  /** The new bill of an exchange, else null */
  exchange_bill: Bill | null;
  /** True when the return key was already saved (the same credit note) */
  replay: boolean;
}

interface CreateReturnApiResponse {
  status: number;
  message: string;
  credit_note: Parameters<typeof creditNoteFromApi>[0];
  exchange_bill: Bill | null;
}

/** One row of the Returns list (GET pos/returns). */
export interface ReturnListRow {
  id: string;
  credit_note_number: string;
  created_at: string;
  /** The original bill */
  order_id: string;
  invoice_number: string | null;
  customer: { id: string; full_name: string | null; mobile: string | null } | null;
  kind: ReturnKind;
  /** The credit note total */
  total: number;
  /** The new bill of an exchange, else null */
  exchange_order_id: string | null;
  exchange_invoice_number: string | null;
}

/**
 * Returns list filters, as the Sales list: India days (YYYY-MM-DD); with no dates and no search the
 * server shows today, and a search with no dates looks on every day.
 */
export interface ReturnListParams {
  date_from?: string;
  date_to?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export interface ReturnListResponse {
  returns: ReturnListRow[];
  total: number;
  page: number;
  limit: number;
}

/** Drops empty filters, so the server applies its own defaults (today). */
function returnListQuery(params: ReturnListParams): Record<string, string | number> {
  const query: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string") {
      const text = value.trim();
      if (text) query[key] = text;
    } else {
      query[key] = value;
    }
  }
  return query;
}

export const posReturnsService = {
  /** The Returns list (credit notes), newest first. */
  listReturns: async (params: ReturnListParams = {}): Promise<ReturnListResponse> => {
    const response: ReturnListResponse = await defaultAxios.get(API_ROUTES.POS.RETURNS, {
      params: returnListQuery(params),
    });
    return {
      returns: response.returns ?? [],
      total: response.total ?? 0,
      page: response.page ?? 1,
      limit: response.limit ?? 20,
    };
  },

  /** One credit note for a reprint, in the print sheets' shape. 404 "Credit note not found". */
  getReturn: async (id: string): Promise<CreditNote> => {
    const response: { credit_note: Parameters<typeof creditNoteFromApi>[0] } = await defaultAxios.get(
      API_ROUTES.POS.RETURN(id)
    );
    return creditNoteFromApi(response.credit_note);
  },

  /** Downloads the credit note's A4 PDF as "CN-26-27-00001.pdf". */
  downloadReturnPdf: async (id: string, number: string): Promise<void> => {
    const blob = (await defaultAxios.get(API_ROUTES.POS.RETURN_PDF(id), {
      responseType: "blob",
    })) as unknown as Blob;
    downloadBlob(blob, pdfFileName(number));
  },

  /** What a return would credit; refuses bad lines with the server's message (400). */
  quoteReturn: async (body: ReturnQuoteRequest): Promise<ReturnQuote> => {
    const response: ReturnQuote & { status: number } = await defaultAxios.post(API_ROUTES.POS.RETURN_QUOTE, body);
    const { status: _status, ...quote } = response;
    void _status;
    return quote;
  },

  /** Saves the return (and an exchange's new bill) in one step. */
  createReturn: async (body: CreateReturnRequest): Promise<CreateReturnResult> => {
    const response: CreateReturnApiResponse = await defaultAxios.post(API_ROUTES.POS.RETURNS, body);
    return {
      credit_note: creditNoteFromApi(response.credit_note),
      exchange_bill: response.exchange_bill ?? null,
      // The axios layer drops the HTTP status; the server says so in the message (200).
      replay: response.message === "Return already saved",
    };
  },
};

export const listReturns = posReturnsService.listReturns;
export const getReturn = posReturnsService.getReturn;
export const downloadReturnPdf = posReturnsService.downloadReturnPdf;
export const quoteReturn = posReturnsService.quoteReturn;
export const createReturn = posReturnsService.createReturn;
