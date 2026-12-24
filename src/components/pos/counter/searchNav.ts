// Pure: moving through the scan box's result list and what Enter does there. Type imports
// (erased) and pure helpers only, so `node --test` can load this file directly.
import type { POSProduct, POSVariant } from "@/services/pos.service";
import { isScannableCode } from "@/components/products/barcode/barcodeText";
import { availableStock } from "../cart/cartOps";

/** One result row as the arrows see it: disabled (skipped), and its chips' disabled flags (null: no options). */
export type NavRow = { disabled: boolean; chips: boolean[] | null };

export type EnterAction =
  | { kind: "add" }
  | { kind: "open" }
  | { kind: "addChip"; chip: number }
  | { kind: "none" };

const listedVariants = (product: POSProduct) =>
  product.has_variants && product.variants?.length ? product.variants : null;

/** A variant chip is out of stock on its own stock only (a 0-stock variant never borrows the product's). */
export function chipDisabled(product: POSProduct, variant: POSVariant): boolean {
  return availableStock(product, variant) <= 0;
}

/**
 * A row can't be picked when nothing in it can be sold: a plain product out of stock, or a product
 * whose every variant is out of stock. `has_variants` with no variant listed reads as plain (scanPick).
 */
export function rowDisabled(product: POSProduct): boolean {
  const variants = listedVariants(product);
  if (!variants) return availableStock(product) <= 0;
  return variants.every((variant) => chipDisabled(product, variant));
}

export function navRows(products: POSProduct[]): NavRow[] {
  return products.map((product) => {
    const variants = listedVariants(product);
    return {
      disabled: rowDisabled(product),
      chips: variants ? variants.map((variant) => chipDisabled(product, variant)) : null,
    };
  });
}

/** The first index that isn't disabled, or -1. */
export function firstActive(disabled: boolean[]): number {
  return disabled.findIndex((off) => !off);
}

/**
 * The next index in `step`'s direction that isn't disabled, with no wrap: at the end the current
 * index stays. With nothing active (-1), down goes to the first one and up stays at -1.
 * Rows (↑ / ↓) and chips (← / →) both use it.
 */
export function moveActive(disabled: boolean[], current: number, step: 1 | -1): number {
  if (current < 0) return step === 1 ? firstActive(disabled) : -1;
  for (let i = current + step; i >= 0 && i < disabled.length; i += step) {
    if (!disabled[i]) return i;
  }
  return current;
}

/**
 * Enter on the active row: add a plain product, open a product's chips, or add the active chip of an
 * open chip row. A disabled row, a disabled chip or no active chip does nothing.
 */
export function enterAction(row: NavRow | undefined, expanded: boolean, chip: number): EnterAction {
  if (!row) return { kind: "none" };
  if (!row.chips) return row.disabled ? { kind: "none" } : { kind: "add" };
  if (!expanded) return row.disabled ? { kind: "none" } : { kind: "open" };
  return chip >= 0 && row.chips[chip] === false ? { kind: "addChip", chip } : { kind: "none" };
}

/**
 * Enter in the scan box. A scannable code (8 to 14 digits, or a typed barcode: isScannableCode) is
 * scanned first, even while the list shows results, so a scanner never adds a fuzzy match. Only after
 * the arrows picked a row (a scanner never presses them) does Enter take the open list for such a text.
 */
export function scanBoxEnter(text: string, listOpen: boolean, navigated: boolean): "scan" | "list" | "none" {
  if (listOpen && navigated) return "list";
  if (isScannableCode(text)) return "scan";
  return listOpen ? "list" : "none";
}

/** The product search runs this long after the last key press (QA 2026-12-24 ISSUE-004). */
export const SEARCH_DEBOUNCE_MS = 250;

/**
 * The result list against the box: results for older text than the box shows (the search hasn't run
 * for the new text yet, or its answer hasn't arrived) are shown muted and never picked by a key, and the
 * box reads as searching. A chosen product (a scan answer or a quick tile) is never stale.
 */
export function searchListState(state: {
  typed: string;
  queried: string;
  hasChoice: boolean;
  isPlaceholderData: boolean;
  isFetching: boolean;
}): { stale: boolean; searching: boolean } {
  if (state.hasChoice) return { stale: false, searching: false };
  const lagging = state.typed !== state.queried;
  return {
    stale: lagging || state.isPlaceholderData,
    searching: state.typed.length >= 2 && (lagging || state.isFetching),
  };
}
