// Pure POS cart operations. Every function returns new arrays and objects and
// never changes its input (a repeat scan in development used to add 2, because
// the old code changed the line in place inside a state updater).
// Only type imports from the services (erased) and the quantity helpers, so
// `node --test` can load this file directly.
import type { POSCartItem, POSProduct, POSVariant } from "@/services/pos.service";
import {
  addQuantities,
  checkQuantity,
  formatQuantity,
  fromThousandths,
  isLooseUnit,
  toThousandths,
} from "@/utils/quantity";

export type Cart = readonly POSCartItem[];

/** The line id: the product id, plus ":" and the variant id for a variant line. */
export const lineIdOf = (productId: string, variantId?: string | null): string =>
  variantId ? `${productId}:${variantId}` : productId;

/**
 * What can be sold of this product or variant. A variant line uses only the
 * variant's own stock: a variant with 0 (or no stock at all) never borrows the
 * product's stock. Never below 0; float noise from the server is cleaned to
 * thousandths (0.30000000000000004 is 0.3).
 */
export function availableStock(item: POSProduct, variant?: POSVariant | null): number {
  const raw = variant ? variant.stock_quantity : item.stock_quantity;
  const n = toThousandths(Number(raw) || 0);
  return n > 0 ? fromThousandths(n) : 0;
}

const unitOf = (item: POSProduct, variant?: POSVariant | null) =>
  variant?.unit_of_measure ?? item.unit_of_measure ?? null;

const returnableOf = (item: POSProduct, variant?: POSVariant | null) =>
  (variant?.is_returnable ?? item.is_returnable) !== false;

const fits = (quantity: number, stock: number) => toThousandths(quantity) <= toThousandths(stock);

/**
 * Adds a tapped or scanned product (or one of its variants).
 * - Whole units: a new line with 1, or 1 more on its line, never above stock.
 * - Loose units (metre, kg...): a new line with 1, or the whole stock when
 *   less than 1 is left (0.5 m), and its box gets the cursor (`focusLineId`).
 *   Adding it again changes nothing and focuses its box again.
 * - Nothing to sell: the same cart back and `focusLineId` null.
 */
export function addToCart(
  cart: Cart,
  item: POSProduct,
  variant?: POSVariant | null
): { cart: POSCartItem[]; focusLineId: string | null } {
  const stock = availableStock(item, variant);
  const unit = unitOf(item, variant);
  const loose = isLooseUnit(unit);
  const lineId = lineIdOf(item.id, variant?.id);
  const existing = cart.find((line) => line.line_id === lineId);
  const same = cart as POSCartItem[];

  if (stock <= 0) return { cart: same, focusLineId: null };

  if (existing) {
    if (loose) {
      // The cashier types the length; a new scan only brings the box back.
      const next = cart.map((line) => (line.line_id === lineId ? { ...line, stock_quantity: stock } : line));
      return { cart: next, focusLineId: lineId };
    }
    const wanted = addQuantities(existing.quantity, 1);
    if (!fits(wanted, stock)) return { cart: same, focusLineId: null };
    const next = cart.map((line) =>
      line.line_id === lineId ? { ...line, quantity: wanted, stock_quantity: stock } : line
    );
    return { cart: next, focusLineId: null };
  }

  const quantity = loose ? Math.min(1, stock) : 1;
  if (!fits(quantity, stock)) return { cart: same, focusLineId: null };
  const line: POSCartItem = {
    line_id: lineId,
    product_id: item.id,
    variant_id: variant?.id,
    name: item.name,
    variant_name: variant?.variant_name,
    sku: variant?.sku || item.sku,
    price: variant ? variant.price : item.price,
    gst_rate: item.gst_rate ?? null,
    quantity,
    stock_quantity: stock,
    unit_of_measure: unit,
    is_returnable: returnableOf(item, variant),
    image: item.image,
  };
  return { cart: [...cart, line], focusLineId: loose ? lineId : null };
}

/**
 * A typed quantity for one line ("2.5"). On an error ("This product is sold
 * in whole units", "Enter up to 3 decimal places", "Only 2.5 m left"...) the
 * same cart comes back unchanged with the message.
 */
export function setLineQuantity(
  cart: Cart,
  lineId: string,
  text: string
): { cart: POSCartItem[]; error: string | null } {
  const same = cart as POSCartItem[];
  const line = cart.find((l) => l.line_id === lineId);
  if (!line) return { cart: same, error: null };
  const checked = checkQuantity(text, line.unit_of_measure);
  if ("error" in checked) return { cart: same, error: checked.error };
  if (!fits(checked.value, line.stock_quantity)) {
    return { cart: same, error: `Only ${formatQuantity(line.stock_quantity, line.unit_of_measure)} left` };
  }
  const next = cart.map((l) => (l.line_id === lineId ? { ...l, quantity: checked.value } : l));
  return { cart: next, error: null };
}

/** The cart without this line. */
export const removeLine = (cart: Cart, lineId: string): POSCartItem[] =>
  cart.filter((line) => line.line_id !== lineId);

/**
 * A text that changes whenever a line, a quantity or the coupon changes, and
 * stays the same otherwise (the sale key is renewed when it changes).
 */
export const cartSignature = (cart: Cart, couponCode: string): string =>
  JSON.stringify({
    lines: cart.map((line) => [line.line_id, toThousandths(line.quantity)]),
    coupon: (couponCode ?? "").trim().toUpperCase(),
  });
