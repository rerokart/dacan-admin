// POS bill types: the server's Bill shape (sale answer and GET pos/bills/:id), as fixed by the design's
// "Bill shape" and the backend `pos_bill_view.build_bill`, and the bill API calls (Sales list, one
// bill, its PDF, cancel, email). Never any cost, purchase price, profit or margin.
import { defaultAxios } from "@/utils/axios/default.axios";
import { API_ROUTES } from "@/utils/axios/apiEndPoint";
import { downloadBlob } from "@/utils/helpers/helperfn";
import { pdfFileName } from "@/components/pos/print/billText";

/** Payment methods on a bill row; `credit_note` is exchange credit from a return. */
export type BillPaymentMethod = "cash" | "upi" | "card" | "credit_note";

/** `orders.payment_method`: one method, "split" for several rows, "credit_note" when exchange credit paid it all. */
export type BillPaymentLabel = "cash" | "upi" | "card" | "split" | "credit_note";

/** The store header as it was when the bill was saved (never read from live settings). */
export interface InvoiceHeader {
  store_name: string;
  store_address: string | null;
  store_phone: string | null;
  gstin: string | null;
  store_state: string | null;
  /** First two characters of the store GSTIN; null when the GSTIN is empty */
  state_code: string | null;
  invoice_footer: string | null;
}

/** The bill's own copy of the buyer details. */
export interface Buyer {
  name: string | null;
  gstin: string | null;
  business_name: string | null;
  /** Up to 3 lines, separated by "\n" */
  address: string | null;
  /** 2-digit GST state code ("29") */
  state_code: string | null;
  /** Name from the state list */
  state: string | null;
}

export interface PlaceOfSupply {
  state: string | null;
  state_code: string | null;
}

export interface BillCustomer {
  id: string;
  full_name: string | null;
  mobile: string | null;
  /** null for the placeholder `…@pos.rerokart.com` address */
  email: string | null;
}

export interface BillLine {
  order_item_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  variant_name: string | null;
  unit_of_measure: string | null;
  quantity: number;
  unit_price: number;
  mrp: number | null;
  hsn_code: string | null;
  gst_rate: number | null;
  discount_amount: number;
  taxable_value: number;
  cgst_amount: number;
  sgst_amount: number;
  tax_amount: number;
  line_total: number;
  /** The line's copy of the Returnable flag at the time of sale */
  is_returnable: boolean;
  returned_quantity: number;
  /** 0 when not returnable */
  returnable_quantity: number;
}

export interface BillPayment {
  method: BillPaymentMethod;
  amount: number;
  /** Cash only: the notes handed over */
  amount_received: number | null;
  /** Cash only */
  change_amount: number | null;
  /** UPI / card slip or reference */
  reference: string | null;
  /** Exchange credit only */
  credit_note_number: string | null;
}

/** Totals in the order column names. */
export interface BillTotals {
  subtotal: number;
  discount_amount: number;
  coupon_code: string | null;
  taxable_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  tax_amount: number;
  round_off: number;
  total_amount: number;
}

export interface BillCancel {
  at: string;
  by: string | null;
  reason: string;
}

export interface BillReturn {
  id: string;
  credit_note_number: string;
  date: string;
  value: number;
}

export interface BillReturnWindow {
  open: boolean;
  /** "YYYY-MM-DD" (India day); null when returns are switched off */
  last_day: string | null;
}

export interface Bill {
  id: string;
  /** null for bills made before Phase 18 (they show the order number) */
  invoice_number: string | null;
  order_number: string;
  created_at: string;
  status: "completed" | "cancelled";
  customer: BillCustomer | null;
  buyer: Buyer;
  /** Kept at the top level for older screens */
  buyer_gstin: string | null;
  buyer_business_name: string | null;
  place_of_supply: PlaceOfSupply;
  billed_by: string | null;
  header: InvoiceHeader;
  payment_method: BillPaymentLabel;
  lines: BillLine[];
  totals: BillTotals;
  payments: BillPayment[];
  cash_received: number | null;
  change_given: number | null;
  cancel: BillCancel | null;
  returns: BillReturn[];
  can_cancel: boolean;
  cancel_block_reason: string | null;
  return_window: BillReturnWindow;
  has_returnable_lines: boolean;
}

/** One row of the Sales list (GET pos/bills). */
export interface BillListRow {
  id: string;
  /** null for bills made before Phase 18 (show the order number) */
  invoice_number: string | null;
  order_number: string;
  created_at: string;
  customer: { id: string; full_name: string | null; mobile: string | null } | null;
  /** Number of lines on the bill */
  items: number;
  total: number;
  /** Methods in the order paid ("cash", "upi", "card", "credit_note") */
  payment_methods: string[];
  status: "completed" | "cancelled";
  /** Credit note numbers of the bill's returns */
  credit_notes: string[];
}

export type BillStatusFilter = "all" | "completed" | "cancelled";

/** Sales list filters. Dates are India days (YYYY-MM-DD); with no dates and no search the server shows today. */
export interface BillListParams {
  date_from?: string;
  date_to?: string;
  q?: string;
  status?: BillStatusFilter;
  payment_method?: BillPaymentLabel;
  page?: number;
  limit?: number;
}

export interface BillListResponse {
  bills: BillListRow[];
  total: number;
  page: number;
  limit: number;
}

/** Drops empty filters, so the server applies its own defaults (today, all statuses). */
function listQuery(params: BillListParams): Record<string, string | number> {
  const query: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string") {
      const text = value.trim();
      if (!text || (key === "status" && text === "all")) continue;
      query[key] = text;
    } else {
      query[key] = value;
    }
  }
  return query;
}

interface EmailBillApiResponse {
  status: number;
  message: string;
  sent_to: string;
}

export const posBillsService = {
  /** The Sales list, newest first. */
  listBills: async (params: BillListParams = {}): Promise<BillListResponse> => {
    const response: BillListResponse = await defaultAxios.get(API_ROUTES.POS.BILLS, {
      params: listQuery(params),
    });
    return {
      bills: response.bills ?? [],
      total: response.total ?? 0,
      page: response.page ?? 1,
      limit: response.limit ?? 20,
    };
  },

  /** One counter bill. 404 "Bill not found" also for an online order. */
  getBill: async (id: string): Promise<Bill> => {
    const response: { bill: Bill } = await defaultAxios.get(API_ROUTES.POS.BILL(id));
    return response.bill;
  },

  /** Downloads the bill's A4 PDF as "RK-26-27-00001.pdf" (an older bill: its order number). */
  downloadBillPdf: async (id: string, invoiceNumber: string): Promise<void> => {
    const blob = (await defaultAxios.get(API_ROUTES.POS.BILL_PDF(id), {
      responseType: "blob",
    })) as unknown as Blob;
    downloadBlob(blob, pdfFileName(invoiceNumber));
  },

  /**
   * Same-day cancel with a reason (5 to 200 characters). Answers the bill, now cancelled.
   * 400 with the rule's message (another day, a return, exchange credit), 409 "This bill was
   * already cancelled".
   */
  cancelBill: async (id: string, reason: string): Promise<Bill> => {
    const response: { bill: Bill } = await defaultAxios.post(API_ROUTES.POS.BILL_CANCEL(id), {
      reason: reason.trim(),
    });
    return response.bill;
  },

  /**
   * Emails the bill's A4 PDF. Answers the address it went to; the server refuses the placeholder
   * `…@pos.rerokart.com` address (400) and answers 502 "Couldn't send the email…" on failure.
   */
  emailBill: async (id: string, email: string): Promise<{ sent_to: string }> => {
    const response: EmailBillApiResponse = await defaultAxios.post(API_ROUTES.POS.BILL_EMAIL(id), {
      email: email.trim(),
    });
    return { sent_to: response.sent_to };
  },
};

export const listBills = posBillsService.listBills;
export const getBill = posBillsService.getBill;
export const downloadBillPdf = posBillsService.downloadBillPdf;
export const cancelBill = posBillsService.cancelBill;
export const emailBill = posBillsService.emailBill;
