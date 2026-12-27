import { defaultAxios } from "@/utils/axios/default.axios";
import { API_ROUTES } from "@/utils/axios/apiEndPoint";
import type { BillPayment } from "@/services/posBills.service";

// Types
export interface OrderItem {
  id: string;
  product_id: string;
  variant_id?: string;
  product_snapshot: {
    name: string;
    sku: string;
    image_url?: string;
  };
  variant_snapshot?: {
    variant_name: string;
    variant_type: string;
  };
  /** Up to 3 decimals for a loose unit (2.5 m on a counter bill) */
  quantity: number;
  /** The product's unit, for "2.5 m"; absent on older answers (plain number then) */
  unit_of_measure?: string | null;
  unit_price: number;
  subtotal: number;
  /** C3 tax breakup: absent or null on legacy orders */
  hsn_code?: string | null;
  /** Percentage (18, not 0.18) */
  gst_rate?: number | null;
  mrp?: number | null;
  discount_amount?: number | null;
  taxable_value?: number | null;
  cgst_amount?: number | null;
  sgst_amount?: number | null;
  igst_amount?: number | null;
  tax_amount?: number | null;
  line_total?: number | null;
}

export interface OrderAddress {
  full_name: string;
  mobile: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  pincode: string;
  address_type: string;
}

export interface OrderStatusHistory {
  id: string;
  status: string;
  notes?: string;
  created_by?: string;
  created_by_name?: string;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  user_id?: string;
  user?: {
    id: string;
    full_name: string;
    email: string;
    mobile: string;
  };
  address_id?: string;
  address_snapshot?: OrderAddress;
  subtotal: number;
  discount_amount: number;
  coupon_id?: string;
  coupon_code?: string;
  /** The order detail route sends the coupon as an object, not coupon_code */
  coupon?: { code: string; description?: string | null } | null;
  delivery_charge: number;
  tax_amount: number;
  total_amount: number;
  /** C3 tax breakup: absent or null on legacy orders (null prices_include_gst marks one) */
  prices_include_gst?: boolean | null;
  taxable_amount?: number | null;
  cgst_amount?: number | null;
  sgst_amount?: number | null;
  igst_amount?: number | null;
  delivery_tax_amount?: number | null;
  round_off?: number | null;
  store_gstin?: string | null;
  store_state?: string | null;
  /** "split" when more than one method paid a counter bill; "credit_note" when exchange credit paid it all */
  payment_method: "cod" | "online" | "cash" | "card" | "upi" | "split" | "credit_note";
  payment_status: "pending" | "paid" | "failed" | "refunded";
  order_status:
    | "placed"
    | "confirmed"
    | "shipped"
    | "out_for_delivery"
    | "delivered"
    | "cancelled";
  source: "online" | "offline";
  /** Counter bills: "RK/26-27/00001"; null on online orders and older bills */
  invoice_number?: string | null;
  /** Set when a counter bill was cancelled from POS sales */
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  /** Counter bills only, in the order they were taken; [] for online orders */
  payments?: BillPayment[];
  /** Counter bills: the bill's own copy of the buyer details (blank for a walk-in) */
  buyer_name?: string | null;
  buyer_gstin?: string | null;
  buyer_business_name?: string | null;
  buyer_address?: string | null;
  buyer_state_code?: string | null;
  /** The state's name from the state list (the admin order detail adds it) */
  buyer_state?: string | null;
  /** Counter bills: credit notes made against this bill (admin order detail), oldest first */
  credit_notes?: OrderCreditNote[];
  pos_user_id?: string;
  notes?: string;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  status_history?: OrderStatusHistory[];
}

/** A credit note against a counter bill, as the admin order detail lists it. */
export interface OrderCreditNote {
  id: string;
  credit_note_number: string;
  /** pos_returns.kind: "refund" (money back) or "exchange" */
  kind: string;
  total: number;
  created_at: string;
  exchange_order_id?: string | null;
  exchange_invoice_number?: string | null;
}

export interface OrderFilters {
  search?: string;
  status?: string;
  payment_status?: string;
  payment_method?: string;
  source?: "online" | "offline";
  start_date?: string;
  end_date?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface UpdateOrderStatusRequest {
  status: string;
  notes?: string;
  send_notification?: boolean;
}

// Service
export const orderService = {
  getOrders: async (
    filters?: OrderFilters
  ): Promise<PaginatedResponse<Order>> => {
    const params = new URLSearchParams();
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          params.append(key, String(value));
        }
      });
    }
    const queryString = params.toString();
    const url = queryString
      ? `${API_ROUTES.ORDERS.LIST}?${queryString}`
      : API_ROUTES.ORDERS.LIST;
    return defaultAxios.get(url);
  },

  getOrderById: async (id: string | number): Promise<Order> => {
    const response: { order: Order; status: number } = await defaultAxios.get(API_ROUTES.ORDERS.GET(id));
    return response.order;
  },

  updateOrderStatus: async (
    id: string | number,
    data: UpdateOrderStatusRequest
  ): Promise<Order> => {
    const response: { order: Order; status: number } = await defaultAxios.put(API_ROUTES.ORDERS.UPDATE_STATUS(id), data);
    return response.order;
  },

  updatePaymentStatus: async (
    id: string | number,
    payment_status: string
  ): Promise<Order> => {
    const response: { order: Order; status: number } = await defaultAxios.put(
      API_ROUTES.ORDERS.UPDATE_PAYMENT(id),
      { payment_status }
    );
    return response.order;
  },
};

export const ORDER_STATUS_OPTIONS = [
  { value: "placed", label: "Placed" },
  { value: "confirmed", label: "Confirmed" },
  { value: "shipped", label: "Shipped" },
  { value: "out_for_delivery", label: "Out for Delivery" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

export const PAYMENT_STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
];

export const ORDER_STATUS_COLORS: Record<string, string> = {
  placed: "warning",
  confirmed: "info",
  shipped: "primary",
  out_for_delivery: "primary",
  delivered: "success",
  cancelled: "error",
};

export const PAYMENT_STATUS_COLORS: Record<string, string> = {
  pending: "warning",
  paid: "success",
  failed: "error",
  refunded: "info",
  /** A cancelled counter bill (paymentStatusShown) */
  cancelled: "error",
};

export default orderService;
