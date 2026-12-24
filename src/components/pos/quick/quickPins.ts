// Quick items: the products and sizes this computer pinned for one-tap adds at the counter. Kept in
// the browser's storage (`rk_pos_quick_items`), which logout leaves alone, like the print choice.
// Pure: no React, so the node tests load it.
import type { POSProduct, POSVariant } from "@/services/pos.service";
import { availableStock } from "@/components/pos/cart/cartOps";

export const QUICK_PINS_KEY = "rk_pos_quick_items";
/** At most this many pins; the next one answers "full". */
export const MAX_PINS = 12;
/** A tile's label: the name plus the variant name, at most this many characters. */
export const LABEL_MAX = 40;

export type QuickPin = {
  productId: string;
  /** The pinned size; null pins the product itself (a product with options then opens its chips) */
  variantId: string | null;
  label: string;
  /** The product's SKU, used to look the pin up again in the POS search */
  sku: string;
  /** "metre", "kg"...: loose tiles show "/ m" */
  unit: string | null;
};

/** The storage the pins live in (window.localStorage in the browser). */
export type PinStorage = Pick<Storage, "getItem" | "setItem">;

/** One key per pin (product and size). */
export const pinKey = (pin: Pick<QuickPin, "productId" | "variantId">) => `${pin.productId}:${pin.variantId ?? ""}`;

const sameAs = (pin: QuickPin, productId: string, variantId: string | null | undefined) =>
  pin.productId === productId && pin.variantId === (variantId ?? null);

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
/** A long name keeps at least this many characters before the size takes the rest. */
const NAME_MIN = 8;

/**
 * "Hinge (4 inch)", at most 40 characters. A long name gives way first ("Polycab FR House Wire… (1.5 sq mm
 * / Red)"), so the size that tells two tiles apart stays whole; a very long size cuts the whole label.
 */
export function pinLabel(name: string, variantName?: string | null): string {
  const base = name.trim();
  const variant = variantName?.trim();
  if (!variant) return cut(base, LABEL_MAX);
  const full = `${base} (${variant})`;
  if (full.length <= LABEL_MAX) return full;
  const room = LABEL_MAX - variant.length - 3;
  return room >= NAME_MIN ? `${cut(base, room)} (${variant})` : cut(full, LABEL_MAX);
}

/** A size pin's label as its name and size ("Hinge" / "4 inch"), for a tile's two lines; other labels stay whole. */
export function splitPinLabel(pin: Pick<QuickPin, "label" | "variantId">): { name: string; variant: string | null } {
  const at = pin.label.lastIndexOf(" (");
  if (!pin.variantId || at <= 0 || !pin.label.endsWith(")")) return { name: pin.label, variant: null };
  return { name: pin.label.slice(0, at), variant: pin.label.slice(at + 2, -1) };
}

/** One stored entry, or null when it isn't a pin. */
function toPin(entry: unknown): QuickPin | null {
  if (!entry || typeof entry !== "object") return null;
  const e = entry as Record<string, unknown>;
  if (typeof e.productId !== "string" || !e.productId) return null;
  if (e.variantId !== null && e.variantId !== undefined && (typeof e.variantId !== "string" || !e.variantId)) return null;
  if (typeof e.label !== "string" || typeof e.sku !== "string") return null;
  if (e.unit !== null && e.unit !== undefined && typeof e.unit !== "string") return null;
  return {
    productId: e.productId,
    variantId: (e.variantId as string | null | undefined) ?? null,
    label: e.label.length > LABEL_MAX ? pinLabel(e.label) : e.label,
    sku: e.sku,
    unit: (e.unit as string | null | undefined) ?? null,
  };
}

/** The stored text as pins: bad JSON or a non-list gives []; bad entries, repeats and anything past 12 are dropped. */
export function parsePins(raw: string | null | undefined): QuickPin[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const pins: QuickPin[] = [];
  for (const entry of data) {
    const pin = toPin(entry);
    if (!pin || pins.some((p) => sameAs(p, pin.productId, pin.variantId))) continue;
    pins.push(pin);
    if (pins.length === MAX_PINS) break;
  }
  return pins;
}

/** The pins on this computer; [] when nothing is stored or the storage is blocked. */
export function readPins(store: PinStorage | null | undefined): QuickPin[] {
  try {
    return parsePins(store?.getItem(QUICK_PINS_KEY));
  } catch {
    return [];
  }
}

/** Remembers the pins; does nothing when the storage is blocked (private mode, quota). */
export function writePins(pins: readonly QuickPin[], store: PinStorage | null | undefined): void {
  try {
    store?.setItem(QUICK_PINS_KEY, JSON.stringify(pins));
  } catch {
    // Storage blocked: the pins last only while the page is open.
  }
}

export type PinOutcome = "added" | "exists" | "full" | "removed";

/** Adds a pin at the end: "exists" for the same product and variant, "full" at 12 (the list comes back unchanged). */
export function addPin(pins: QuickPin[], pin: QuickPin): { pins: QuickPin[]; outcome: PinOutcome } {
  if (pins.some((p) => sameAs(p, pin.productId, pin.variantId))) return { pins, outcome: "exists" };
  if (pins.length >= MAX_PINS) return { pins, outcome: "full" };
  return { pins: [...pins, pin], outcome: "added" };
}

/** Removes the pin of this product and variant (the same list back when it isn't pinned). */
export function removePin(pins: QuickPin[], productId: string, variantId: string | null): QuickPin[] {
  const next = pins.filter((p) => !sameAs(p, productId, variantId));
  return next.length === pins.length ? pins : next;
}

/** True when this product (variantId null or missing) or this exact variant is pinned. */
export function isPinned(pins: readonly QuickPin[], productId: string, variantId?: string | null): boolean {
  return pins.some((p) => sameAs(p, productId, variantId));
}

/** The star: unpins a pinned item, otherwise pins it (or answers "full"). */
export function togglePin(pins: QuickPin[], pin: QuickPin): { pins: QuickPin[]; outcome: PinOutcome } {
  if (isPinned(pins, pin.productId, pin.variantId)) {
    return { pins: removePin(pins, pin.productId, pin.variantId), outcome: "removed" };
  }
  return addPin(pins, pin);
}

/** The pin for a search row (variant missing) or one of its sizes. */
export function pinFor(product: POSProduct, variant?: POSVariant | null): QuickPin {
  return {
    productId: product.id,
    variantId: variant?.id ?? null,
    label: pinLabel(product.name, variant?.variant_name),
    sku: product.sku,
    unit: variant?.unit_of_measure ?? product.unit_of_measure ?? null,
  };
}

export type PinTap =
  | { kind: "add"; product: POSProduct; variantId?: string }
  /** A product-level pin on a product with options: its chips open in the result list */
  | { kind: "choose"; product: POSProduct }
  | { kind: "out"; name: string }
  | { kind: "gone" };

/**
 * What a tap does, from a fresh POS search for the pin's SKU: find the product by id and the variant by id.
 * Missing: "gone" ("This pinned item is no longer sold."). No stock: "out" with the name to show.
 */
export function pinTapResult(pin: QuickPin, products: readonly POSProduct[]): PinTap {
  const product = products.find((p) => p.id === pin.productId);
  if (!product) return { kind: "gone" };
  const variants = product.variants ?? [];
  if (pin.variantId) {
    const variant = variants.find((v) => v.id === pin.variantId);
    if (!variant) return { kind: "gone" };
    if (availableStock(product, variant) <= 0) {
      return { kind: "out", name: `${product.name} (${variant.variant_name})` };
    }
    return { kind: "add", product, variantId: variant.id };
  }
  // `has_variants` with no variant listed reads as a plain product (as the result list and scanPick do).
  if (product.has_variants && variants.length > 0) {
    if (!variants.some((v) => availableStock(product, v) > 0)) return { kind: "out", name: product.name };
    return { kind: "choose", product };
  }
  if (availableStock(product) <= 0) return { kind: "out", name: product.name };
  return { kind: "add", product };
}

// ---- The panel's room (the bill pane, measured on the page) ----

/** Label row, tile, gap between rows, bottom padding, side padding, and the narrowest tile (px). */
export const QUICK_HEAD = 28;
export const QUICK_TILE = 44;
export const QUICK_GAP = 8;
const QUICK_PAD_BOTTOM = 12;
const QUICK_PAD_X = 12;
export const QUICK_TILE_MIN = 120;
/** The one-line hint when nothing is pinned. */
const QUICK_HINT = 24;
/** The bill's sticky header and one body row. */
const BILL_HEAD = 32;
const BILL_ROW = 40;

/** Tiles to a row in a bill pane this wide (its 1 px borders and 12 px side padding taken off). */
export function quickColumns(width: number): number {
  const inner = width - 2 - QUICK_PAD_X * 2;
  return Math.max(1, Math.floor((inner + QUICK_GAP) / (QUICK_TILE_MIN + QUICK_GAP)));
}

/** Rows of tiles drawn: as many as the pins need, at most 2 (1 on short screens; more pins scroll). */
export function quickRows(pinCount: number, width: number, short: boolean): number {
  if (pinCount <= 0) return 0;
  return Math.min(short ? 1 : 2, Math.ceil(pinCount / quickColumns(width)));
}

/** The panel's height in px: the label row, the tiles (or the hint) and the bottom padding. */
export function quickPanelHeight({ pinCount, width, short }: { pinCount: number; width: number; short: boolean }): number {
  const rows = quickRows(pinCount, width, short);
  const body = rows === 0 ? QUICK_HINT : rows * QUICK_TILE + (rows - 1) * QUICK_GAP;
  return QUICK_HEAD + body + QUICK_PAD_BOTTOM;
}

/**
 * Quick items show while the scan box is empty and the bill's rows (40 px each, under the 32 px header)
 * fit above the panel without scrolling. With no pins the panel shows its hint under the same rule.
 */
export function quickItemsVisible({
  searchEmpty,
  lineCount,
  tableHeight,
  panelHeight,
}: {
  searchEmpty: boolean;
  pinCount: number;
  lineCount: number;
  tableHeight: number;
  panelHeight: number;
}): boolean {
  if (!searchEmpty || tableHeight <= 0) return false;
  return lineCount * BILL_ROW + BILL_HEAD <= tableHeight - panelHeight;
}
