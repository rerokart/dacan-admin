// What the bill window may offer for one bill. Pure, so it is tested without React.
// The server decides the rules (can_cancel, return_window, has_returnable_lines);
// this only adds the admin's permissions and the no-internet rule on top.
import type { Bill } from "@/services/posBills.service";

export type BillActionInput = Pick<
  Bill,
  "status" | "can_cancel" | "cancel_block_reason" | "return_window" | "has_returnable_lines"
>;

export interface BillActions {
  /** Cancel bill: `pos.cancel` and the server's can_cancel (same India day, no return) */
  cancel: boolean;
  /** Make return: `pos.return`, the return window open and at least one line left to return */
  makeReturn: boolean;
  /** Email bill: `pos.create` (as on the done screen) */
  email: boolean;
  /**
   * Why Cancel bill is not offered, for an admin who may cancel bills: the server's
   * cancel_block_reason. Null when cancelling is allowed, when the admin can't cancel
   * bills at all, or when the bill is already cancelled.
   */
  cancelNote: string | null;
}

type Can = (key: string | string[]) => boolean;

export function billActions(bill: BillActionInput, can: Can, online: boolean): BillActions {
  if (bill.status === "cancelled") {
    return { cancel: false, makeReturn: false, email: false, cancelNote: null };
  }
  const mayCancel = can("pos.cancel");
  const cancelAllowed = mayCancel && bill.can_cancel;
  const returnAllowed = can("pos.return") && !!bill.return_window?.open && !!bill.has_returnable_lines;
  return {
    cancel: online && cancelAllowed,
    makeReturn: online && returnAllowed,
    email: online && can("pos.create"),
    cancelNote: mayCancel && !bill.can_cancel ? bill.cancel_block_reason ?? null : null,
  };
}

const METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
  split: "Split",
  credit_note: "Exchange credit",
};

/** The Sales list's payment filter: "" is every method. */
export const PAYMENT_FILTERS: { value: "" | BillActionPaymentFilter; label: string }[] = [
  { value: "", label: "All payments" },
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "split", label: "Split" },
  { value: "credit_note", label: "Exchange credit" },
];

export type BillActionPaymentFilter = "cash" | "upi" | "card" | "split" | "credit_note";

/** ["cash", "upi"] -> "Cash, UPI"; an unknown method shows as sent; none -> "-". */
export function paymentMethodsText(methods: string[] | null | undefined): string {
  if (!methods || methods.length === 0) return "-";
  return methods.map((method) => METHOD_LABELS[method] ?? method).join(", ");
}

export const CANCEL_REASON_MESSAGE = "Give a reason of 5 to 200 characters";

/** The backend's rule for a cancel reason: 5 to 200 characters after trimming. */
export function cancelReasonProblem(reason: string): string | null {
  const length = reason.trim().length;
  return length < 5 || length > 200 ? CANCEL_REASON_MESSAGE : null;
}

/**
 * The Sales list's search box. A search looks on every day (an older invoice number, scanned or
 * typed, is found), so the dates are cleared; an empty search goes back to today.
 */
export function searchFilters(text: string, today: string): { q: string; date_from: string; date_to: string } {
  const q = text.trim();
  return q ? { q, date_from: "", date_to: "" } : { q: "", date_from: today, date_to: today };
}

/**
 * A list left open over midnight (India time). When it still shows "today" (no search, both dates
 * on the previous today), it moves to the new today. A search, picked dates, or only one date on
 * the old today are the user's choice and stay. Gives the same object back when nothing changes.
 */
export function rollTodayFilters<T extends { q: string; date_from: string; date_to: string }>(
  filters: T,
  previousToday: string,
  today: string
): T {
  if (today === previousToday) return filters;
  const onToday = !filters.q.trim() && filters.date_from === previousToday && filters.date_to === previousToday;
  return onToday ? { ...filters, date_from: today, date_to: today } : filters;
}
