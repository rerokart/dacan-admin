// Pure: what the POS does with a scan answer. Type imports (erased) and the
// pure cartOps only, so `node --test` can load this file directly.
import type { POSScanItem } from "@/services/pos.service";
import { availableStock } from "./cart/cartOps";

export type ScanPick =
  /** Add to the bill straight away (variantId undefined for a product without options) */
  | { kind: "add"; variantId: string | undefined }
  /** The answer doesn't say which variant: open the variant picker */
  | { kind: "choose" }
  | { kind: "out_of_stock" };

export function scanPick(item: POSScanItem): ScanPick {
  const variants = item.variants ?? [];
  if (!item.has_variants || variants.length === 0) {
    return availableStock(item) > 0 ? { kind: "add", variantId: undefined } : { kind: "out_of_stock" };
  }
  const wanted = item.selected_variant_id ?? item.variant_id ?? null;
  const match = (wanted ? variants.find((v) => v.id === wanted) : undefined) ?? (variants.length === 1 ? variants[0] : undefined);
  if (!match) return { kind: "choose" };
  // Only the variant's own stock counts (a 0-stock variant never borrows the product's).
  return availableStock(item, match) > 0 ? { kind: "add", variantId: match.id } : { kind: "out_of_stock" };
}

/** The GET pos/scan body: `variant_id` sits next to `product`, not inside it. */
export interface POSScanResponse {
  product?: POSScanItem | null;
  variant_id?: string | null;
  prices_include_gst?: boolean;
  status?: number;
}

/** One scan item with the matched variant copied in as `selected_variant_id`. */
export function scanResponseItem(response: POSScanResponse): POSScanItem | null {
  if (!response.product) return null;
  return {
    ...response.product,
    selected_variant_id: response.variant_id ?? response.product.selected_variant_id ?? null,
  };
}
