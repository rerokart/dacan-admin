// Pure: what C / U / K do in the Payment window (plan "Keyboard map"). The key itself is mapped by
// posShortcut (payCash / payUpi / payCard); this says which row it means and whether it adds the row
// or puts the cursor in the row that is already there.
import type { SaleMethod } from "./paymentDraft";

const KEY_METHOD: Readonly<Record<string, SaleMethod>> = { payCash: "cash", payUpi: "upi", payCard: "card" };

/** The key cap drawn on each method button. */
export const PAY_KEY_CAPS: Readonly<Record<SaleMethod, string>> = { cash: "C", upi: "U", card: "K" };

/** The method a C / U / K action names, or null for any other action. */
export function paymentKeyMethod(action: string): SaleMethod | null {
  return Object.prototype.hasOwnProperty.call(KEY_METHOD, action) ? KEY_METHOD[action] : null;
}

/**
 * "add" when the bill has no row for the method yet, "focus" when it has one (its box takes the
 * cursor), null while the sale is saving.
 */
export function paymentKeyStep(
  method: SaleMethod,
  used: Iterable<SaleMethod>,
  submitting: boolean
): "add" | "focus" | null {
  if (submitting) return null;
  for (const existing of used) if (existing === method) return "focus";
  return "add";
}
