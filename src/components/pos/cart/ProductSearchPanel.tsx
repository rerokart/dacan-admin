"use client";

import React, { useCallback, useState } from "react";
import { usePOSScan } from "@/hooks/usePOS";
import type { POSProduct } from "@/services/pos.service";
import { isScannableCode } from "@/components/products/barcode/barcodeText";
import { scanPick } from "@/components/pos/scanPick";
import { formatQuantity } from "@/utils/quantity";
import { availableStock } from "./cartOps";

interface ProductSearchPanelProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  search: string;
  /** The search text setter (a state setter: a scan miss gives its code back only to an empty box) */
  onSearchChange: React.Dispatch<React.SetStateAction<string>>;
  products?: POSProduct[];
  loading: boolean;
  /** Unit price with GST, ready to show */
  priceText: (price: number, rate?: number | null) => string;
  /** Adds the product (or its variant); answers which loose line's box took the cursor */
  onAdd: (product: POSProduct, variantId?: string) => { focusLineId: string | null };
}

const stockText = (stock: number, unit?: string | null) =>
  stock > 0 ? `${formatQuantity(stock, unit)} in stock` : "Out of stock";

/** The left-hand column of the POS: search box (also takes barcode scans), result tiles and the variant picker. */
export default function ProductSearchPanel({
  inputRef,
  search,
  onSearchChange,
  products,
  loading,
  priceText,
  onAdd,
}: ProductSearchPanelProps) {
  const [selectedVariant, setSelectedVariant] = useState<string | null>(null);
  const [variantProduct, setVariantProduct] = useState<POSProduct | null>(null);
  // Result of the last barcode scan, shown under the search box until the text changes.
  const [scanNote, setScanNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const { mutateAsync: scanCode, isPending: scanning } = usePOSScan();

  // A whole-unit add sends the cursor back to the search box; a loose product's
  // quantity box takes it instead.
  const add = useCallback(
    (product: POSProduct, variantId?: string) => {
      const { focusLineId } = onAdd(product, variantId);
      if (!focusLineId) inputRef.current?.focus();
      return focusLineId;
    },
    [onAdd, inputRef]
  );

  const handleAddProduct = useCallback(
    (product: POSProduct) => {
      if (product.has_variants && product.variants?.length) {
        setVariantProduct(product);
        setSelectedVariant(null);
      } else {
        add(product);
        onSearchChange("");
      }
    },
    [add, onSearchChange]
  );

  const handleAddVariant = useCallback(() => {
    if (variantProduct && selectedVariant) {
      add(variantProduct, selectedVariant);
      setVariantProduct(null);
      setSelectedVariant(null);
      onSearchChange("");
    }
  }, [variantProduct, selectedVariant, add, onSearchChange]);

  // A USB scanner types the code and Enter. Codes of 8 to 14 digits, or typed barcodes
  // (isScannableCode), are looked up exactly (barcode, then GTIN); no match stays a normal search.
  const handleSearchKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== "Enter") return;
      // Read the box itself: a fast scanner can press Enter right after the last digit.
      const code = e.currentTarget.value.trim();
      if (!isScannableCode(code)) return;
      e.preventDefault();
      // Clear the box now, not when the answer comes: the next scan may be typed while
      // this one is still being looked up. Each scan has its own promise, so none is lost.
      onSearchChange("");
      setScanNote(null);
      scanCode(code)
        .then((item) => {
          if (!item) {
            // Give the text back as a search, unless the next code is already being typed.
            onSearchChange((current) => (current === "" ? code : current));
            setScanNote({ tone: "error", text: `No product with the barcode ${code}` });
            return;
          }
          const pick = scanPick(item);
          if (pick.kind === "out_of_stock") {
            setScanNote({ tone: "error", text: `${item.name} is out of stock` });
            return;
          }
          if (pick.kind === "choose") {
            setScanNote(null);
            handleAddProduct(item);
            return;
          }
          add(item, pick.variantId);
          const variantName = pick.variantId ? item.variants?.find((v) => v.id === pick.variantId)?.variant_name : null;
          setScanNote({ tone: "ok", text: `Added ${item.name}${variantName ? ` (${variantName})` : ""}` });
        })
        .catch((error: Error) => {
          setScanNote({ tone: "error", text: error?.message || `Couldn't look up the barcode ${code}` });
        });
    },
    [scanCode, add, handleAddProduct, onSearchChange]
  );

  return (
    <div className="flex-1 flex flex-col">
      {/* Search Bar */}
      <div className="mb-4">
        <div className="relative">
          <svg
            className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            placeholder="Search products by name or SKU, or scan a barcode..."
            value={search}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setScanNote(null);
            }}
            onKeyDown={handleSearchKeyDown}
            aria-describedby={scanNote ? "pos-scan-note" : undefined}
            className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-12 pr-4 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
          />
        </div>
        {scanning ? (
          <p className="mt-2 text-sm text-gray-500" aria-live="polite">Looking up barcode...</p>
        ) : (
          scanNote && (
            <p
              id="pos-scan-note"
              aria-live="polite"
              className={`mt-2 text-sm ${scanNote.tone === "ok" ? "text-green-600" : "text-error-500"}`}
            >
              {scanNote.text}
            </p>
          )
        )}
      </div>

      {/* Search Results */}
      <div className="flex-1 overflow-y-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent"></div>
          </div>
        ) : !search ? (
          <div className="flex flex-col items-center justify-center py-12 text-gray-500">
            <svg className="w-12 h-12 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <p>Search for products to add to cart</p>
          </div>
        ) : products?.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-gray-500">
            <p>No products found</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 p-4">
            {products?.map((product) => {
              const stock = availableStock(product);
              return (
                <button
                  type="button"
                  key={product.id}
                  onClick={() => handleAddProduct(product)}
                  disabled={stock <= 0}
                  className="relative flex flex-col rounded-xl border border-gray-200 bg-white p-3 text-left transition-all hover:border-brand-500 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800"
                >
                  {product.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- moved as is from the POS page (storage thumbnails)
                    <img src={product.image} alt={product.name} className="h-24 w-full rounded-lg object-cover mb-2" />
                  ) : (
                    <div className="h-24 w-full rounded-lg bg-gray-100 dark:bg-gray-700 mb-2 flex items-center justify-center">
                      <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                  <p className="font-medium text-gray-900 dark:text-white text-sm line-clamp-2">{product.name}</p>
                  <p className="text-xs text-gray-500 mt-1">{product.sku}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="font-bold text-brand-600">{priceText(product.price, product.gst_rate)}</span>
                    <span className={`text-xs ${stock > 0 ? "text-green-600" : "text-red-600"}`}>
                      {stockText(stock, product.unit_of_measure)}
                    </span>
                  </div>
                  {product.is_returnable === false && <span className="mt-1 text-xs text-gray-500">No return</span>}
                  {product.has_variants && (
                    <span className="absolute top-2 right-2 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-600 dark:bg-brand-900/30">
                      Variants
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Variant Selection Modal */}
      {variantProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 dark:bg-gray-900">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Select Variant</h3>
            <p className="mt-1 text-sm text-gray-500">{variantProduct.name}</p>
            <div className="mt-4 space-y-2">
              {variantProduct.variants?.map((variant) => {
                // Only the variant's own stock: a 0-stock variant never borrows the product's.
                const stock = availableStock(variantProduct, variant);
                return (
                  <button
                    type="button"
                    key={variant.id}
                    onClick={() => setSelectedVariant(variant.id)}
                    disabled={stock <= 0}
                    className={`w-full flex items-center justify-between rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      selectedVariant === variant.id
                        ? "border-brand-500 bg-brand-50 dark:bg-brand-900/20"
                        : "border-gray-200 hover:border-gray-300 dark:border-gray-700"
                    }`}
                  >
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">{variant.variant_name}</p>
                      <p className="text-sm text-gray-500">{variant.sku}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-brand-600">{priceText(variant.price, variantProduct.gst_rate)}</p>
                      <p className={`text-xs ${stock > 0 ? "text-green-600" : "text-red-600"}`}>
                        {stockText(stock, variant.unit_of_measure ?? variantProduct.unit_of_measure)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setVariantProduct(null);
                  setSelectedVariant(null);
                }}
                className="flex-1 rounded-lg border border-gray-300 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddVariant}
                disabled={!selectedVariant}
                className="flex-1 rounded-lg bg-brand-500 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
              >
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
