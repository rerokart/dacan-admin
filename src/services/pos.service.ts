import { defaultAxios } from "@/utils/axios/default.axios";
import { API_ROUTES } from "@/utils/axios/apiEndPoint";
import { scanResponseItem, type POSScanResponse } from "@/components/pos/scanPick";

// Types
/** One variant in a POS search or scan answer. It carries the product's unit and Returnable switch. */
export interface POSVariant {
  id: string;
  variant_name: string;
  variant_type: string;
  sku: string;
  price: number;
  /** May have up to 3 decimals for a loose unit (12.5 m) */
  stock_quantity: number;
  unit_of_measure?: string | null;
  is_returnable?: boolean;
}

export interface POSProduct {
  id: string;
  name: string;
  sku: string;
  price: number;
  original_price?: number;
  /** The product's GST rate in percent, when the search sends it */
  gst_rate?: number | null;
  /** May have up to 3 decimals for a loose unit (12.5 m) */
  stock_quantity: number;
  /** "metre", "kg", "piece"...; blank reads as whole units */
  unit_of_measure?: string | null;
  /** false: the cart line and the bill show "No return" (missing reads as returnable) */
  is_returnable?: boolean;
  image?: string | null;
  has_variants: boolean;
  variants?: POSVariant[];
}

/**
 * One POS search item with the scanned variant selected. The server sends the
 * matched id as a top-level `variant_id`; `scanResponseItem` copies it into
 * `selected_variant_id`.
 */
export type POSScanItem = POSProduct & {
  selected_variant_id?: string | null;
  variant_id?: string | null;
};

/** Exact barcode / GTIN lookup for a scanner (same permission as the product search). */
export const POS_SCAN_ROUTE = "pos/scan";

/** A POS customer as the search and create answers send it, with the saved billing details. */
export interface POSCustomer {
  id: string;
  full_name: string;
  mobile: string;
  /** May be the placeholder `…@pos.rerokart.com` address: never prefill that one (prefillEmail) */
  email?: string | null;
  total_orders?: number;
  gstin?: string | null;
  business_name?: string | null;
  /** Up to 3 lines */
  billing_address?: string | null;
  /** Two-digit GST state code ("29") */
  billing_state_code?: string | null;
  /** The state's name from the server's list ("Karnataka") */
  billing_state?: string | null;
}

/** Body of POST pos/customers: name and phone required, the rest optional. */
export interface CreatePOSCustomerRequest {
  full_name: string;
  mobile: string;
  email?: string;
  gstin?: string;
  business_name?: string;
  billing_address?: string;
  billing_state_code?: string;
}

/**
 * The buyer details shown on the POS screen for this bill (text as typed, "" for blank).
 * Prefilled from a saved customer; a walk-in types them. `state_code` is the two-digit code.
 */
export interface BuyerDraft {
  name: string;
  gstin: string;
  business_name: string;
  address: string;
  state_code: string;
}

export interface POSCartItem {
  /** The product id, plus ":" and the variant id for a variant line (see cartOps.lineIdOf) */
  line_id: string;
  product_id: string;
  variant_id?: string;
  name: string;
  variant_name?: string;
  sku: string;
  price: number;
  /** The product's GST rate in percent, when known */
  gst_rate?: number | null;
  /** Up to 3 decimals for a loose unit, whole otherwise */
  quantity: number;
  /** What this line may sell: the variant's stock for a variant line, never the product's */
  stock_quantity: number;
  unit_of_measure?: string | null;
  /** false shows "No return" next to the line */
  is_returnable: boolean;
  image?: string | null;
}

export interface CreateOfflineOrderRequest {
  items: {
    product_id: string;
    variant_id?: string;
    quantity: number;
  }[];
  customer_id?: string;
  payment_method: "cash" | "card" | "upi";
  payment_status?: "pending" | "paid" | "failed";
  amount_paid?: number;
  coupon_code?: string;
  notes?: string;
  /** The bill's buyer copy: what the screen shows, a blank field as null (see saleBuyerFields) */
  buyer_name?: string | null;
  buyer_gstin?: string | null;
  buyer_business_name?: string | null;
  buyer_address?: string | null;
  buyer_state_code?: string | null;
}

/** Body of POST pos/quote: the same items (and coupon / customer) as the sale. */
export interface POSQuoteRequest {
  items: { product_id: string; variant_id?: string; quantity: number }[];
  coupon_code?: string;
  customer_id?: string;
}

/** Priced totals from the pricing engine (money in rupees, rates in percent). */
export interface POSQuoteSummary {
  subtotal: number;
  discount_amount: number;
  delivery_charge: number;
  tax_amount: number;
  total_amount: number;
  free_delivery_threshold: number | null;
  /** The one rate when every line shares it, else null */
  gst_rate: number | null;
  coupon_code: string | null;
  coupon_error: string | null;
  coupon_note: string | null;
  prices_include_gst: boolean;
  taxable_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  delivery_tax_amount: number;
  round_off: number;
  you_saved: number;
}

/** A priced line, or an `error`-only line when the item could not be resolved. */
export interface POSQuoteLine {
  index: number;
  error: string | null;
  product_id?: string;
  variant_id?: string;
  product_name?: string;
  stock_quantity?: number;
  quantity?: number;
  unit_of_measure?: string | null;
  unit_price?: number;
  gst_rate?: number;
  hsn_code?: string | null;
  gross?: number;
  discount?: number;
  net?: number;
  taxable?: number;
  tax?: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
  total?: number;
}

export interface POSQuote {
  summary: POSQuoteSummary;
  lines: POSQuoteLine[];
}

export interface OfflineOrderResponse {
  id: string;
  order_number: string;
  items: {
    product_id: string;
    product_name: string;
    variant_name?: string | null;
    quantity: number;
    unit_price: number;
    subtotal: number;
    discount_amount?: number;
    hsn_code?: string | null;
    gst_rate?: number | null;
    taxable_value?: number;
    tax_amount?: number;
    line_total?: number;
  }[];
  subtotal: number;
  discount_amount?: number;
  coupon_code?: string | null;
  taxable_amount?: number;
  cgst_amount?: number;
  sgst_amount?: number;
  round_off?: number;
  prices_include_gst?: boolean | null;
  store_gstin?: string | null;
  tax_amount: number;
  total_amount: number;
  payment_method: string;
  payment_status?: string;
  order_status?: string;
  amount_paid: number;
  change_amount: number;
  created_at: string;
}

// API Response types
interface ProductsApiResponse {
  status: number;
  products: POSProduct[];
  /** The store setting, sent once for the whole response */
  prices_include_gst?: boolean;
}

export interface POSProductSearchResult {
  products: POSProduct[];
  /** True or false from the server; undefined only for an older backend */
  prices_include_gst?: boolean;
}

interface CustomersApiResponse {
  status: number;
  customers: POSCustomer[];
}

interface CustomerApiResponse {
  status: number;
  customer: POSCustomer;
}

type QuoteApiResponse = POSQuote & { status: number };

interface OrderApiResponse {
  status: number;
  order: OfflineOrderResponse;
}

// Service
export const posService = {
  searchProducts: async (query: string, limit?: number): Promise<POSProductSearchResult> => {
    const params = new URLSearchParams();
    params.append("q", query);
    if (limit) params.append("limit", String(limit));
    const response: ProductsApiResponse = await defaultAxios.get(`${API_ROUTES.POS.PRODUCTS}?${params.toString()}`);
    return { products: response.products || [], prices_include_gst: response.prices_include_gst };
  },

  /**
   * Looks up a scanned barcode or GTIN (exact, case-insensitive on the server).
   * null when no sellable product has it (404); other errors are thrown.
   */
  scan: async (code: string): Promise<POSScanItem | null> => {
    try {
      const response: POSScanResponse = await defaultAxios.get(
        `${POS_SCAN_ROUTE}?code=${encodeURIComponent(code.trim())}`
      );
      return scanResponseItem(response);
    } catch (error) {
      if ((error as { status?: number })?.status === 404) return null;
      throw error;
    }
  },

  searchCustomers: async (phone: string): Promise<POSCustomer[]> => {
    const response: CustomersApiResponse = await defaultAxios.get(
      `${API_ROUTES.POS.CUSTOMERS}?phone=${encodeURIComponent(phone)}`
    );
    return response.customers || [];
  },

  createCustomer: async (data: CreatePOSCustomerRequest): Promise<POSCustomer> => {
    const response: CustomerApiResponse = await defaultAxios.post(API_ROUTES.POS.CREATE_CUSTOMER, data);
    return response.customer;
  },

  /** Prices a cart on the server. Writes nothing. */
  quoteOrder: async (data: POSQuoteRequest): Promise<POSQuote> => {
    const response: QuoteApiResponse = await defaultAxios.post(API_ROUTES.POS.QUOTE, data);
    return { summary: response.summary, lines: response.lines || [] };
  },

  createOfflineOrder: async (
    data: CreateOfflineOrderRequest
  ): Promise<OfflineOrderResponse> => {
    const response: OrderApiResponse = await defaultAxios.post(API_ROUTES.POS.CREATE_ORDER, data);
    return response.order;
  },
};

export const formatReceiptDate = (date: Date = new Date()): string => {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export default posService;
