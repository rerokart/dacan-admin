// The bill's Amount column. Only the server quote's figures are shown: a local figure is never worked out.
// Only type imports (erased), so `node --test` can load this file directly.
import type { POSQuoteLine } from "@/services/pos.service";
import { toThousandths } from "@/utils/quantity";

/** The cart line fields the match needs. */
export type AmountCartLine = { product_id: string; variant_id?: string; quantity: number };

export type LineAmountState = "exact" | "exact-old" | "pending";

export type LineAmount = { amount: number | null; state: LineAmountState };

const PENDING: LineAmount = { amount: null, state: "pending" };

/**
 * The quote line for the cart line at `index`, when it is the same product (and variant, when the cart
 * line has one; a product without options is sold through a default variant the cart doesn't name), the
 * same quantity, carries figures and has no error. Otherwise null.
 */
export function quoteLineFor(
  cartLine: AmountCartLine,
  index: number,
  lines: readonly POSQuoteLine[] | undefined
): POSQuoteLine | null {
  const line = lines?.find((l) => l.index === index);
  if (!line || line.error) return null;
  if (line.product_id !== cartLine.product_id) return null;
  if (cartLine.variant_id && line.variant_id !== cartLine.variant_id) return null;
  if (typeof line.quantity !== "number" || toThousandths(line.quantity) !== toThousandths(cartLine.quantity)) {
    return null;
  }
  if (typeof line.gross !== "number" || !Number.isFinite(line.gross)) return null;
  return line;
}

/**
 * The Amount for a cart line: the line's `gross` (unit price with GST × quantity, before the coupon, the
 * same base as Subtotal).
 * - The current quote matches: "exact".
 * - There is no current quote, and the last-known one matches with the same quantity: "exact-old" (muted).
 * - Anything else: "pending" ("…").
 */
export function lineAmount(
  cartLine: AmountCartLine,
  index: number,
  currentLines: readonly POSQuoteLine[] | undefined,
  lastLines: readonly POSQuoteLine[] | undefined
): LineAmount {
  if (currentLines) {
    const line = quoteLineFor(cartLine, index, currentLines);
    return line ? { amount: line.gross as number, state: "exact" } : PENDING;
  }
  const old = quoteLineFor(cartLine, index, lastLines);
  return old ? { amount: old.gross as number, state: "exact-old" } : PENDING;
}
