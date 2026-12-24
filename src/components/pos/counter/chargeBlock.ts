import { NO_INTERNET_MESSAGE } from "@/components/pos/noInternet";

/** Charge's reasons that aren't some other screen's message. */
export const EMPTY_BILL_REASON = "Add an item to the bill";
export const QUANTITY_REASON = "Fix the quantity marked in red";
/** The old screen's words when the quote failed (the totals show it too). */
export const QUOTE_FAILED_MESSAGE = "Could not price this sale. Change the cart or try again.";
export const WORKING_REASON = "Working out the total…";

/** What Charge needs to know about the bill. */
export type ChargeBlockState = {
  online: boolean;
  lineCount: number;
  /** A quantity box holds text the cart didn't take */
  hasQuantityError: boolean;
  /** The first line error of the current quote */
  lineError: string | null;
  couponError: string | null;
  /** The quote request failed (not while a newer one is on its way) */
  quoteFailed: boolean;
  /** The current quote has answered for this bill and nothing newer is on its way */
  quoteReady: boolean;
  /** firstBuyerProblem for the buyer details and the quoted total */
  buyerProblem: string | null;
};

/**
 * Why Charge is off, or null when it can open the Payment window. The first reason wins: offline, an
 * empty bill, a quantity in red, a line error, the coupon, a failed quote, a quote on its way, then the
 * buyer details. The Payment window keeps its own saleBlockReason check.
 */
export function chargeBlockReason(state: ChargeBlockState): string | null {
  if (!state.online) return NO_INTERNET_MESSAGE;
  if (state.lineCount === 0) return EMPTY_BILL_REASON;
  if (state.hasQuantityError) return QUANTITY_REASON;
  if (state.lineError) return state.lineError;
  if (state.couponError) return state.couponError;
  if (state.quoteFailed) return QUOTE_FAILED_MESSAGE;
  if (!state.quoteReady) return WORKING_REASON;
  return state.buyerProblem || null;
}

/** How the reason under Charge is drawn: red when offline, muted while there is nothing wrong yet, amber otherwise. */
export function chargeReasonTone(reason: string | null): "error" | "muted" | "warn" | null {
  if (!reason) return null;
  if (reason === NO_INTERNET_MESSAGE) return "error";
  if (reason === EMPTY_BILL_REASON || reason === WORKING_REASON) return "muted";
  return "warn";
}
