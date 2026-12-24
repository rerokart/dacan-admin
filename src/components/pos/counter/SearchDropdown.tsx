"use client";

import React, { useEffect, useRef } from "react";
import type { POSProduct, POSVariant } from "@/services/pos.service";
import { formatQuantity, isLooseUnit, shortUnit } from "@/utils/quantity";
import { availableStock } from "@/components/pos/cart/cartOps";
import MoneyFigure from "./MoneyFigure";
import type { NavRow } from "./searchNav";

type SearchDropdownProps = {
  id: string;
  open: boolean;
  /** Old results shown while the next ones arrive: drawn muted, never picked by a key */
  stale: boolean;
  products: POSProduct[];
  rows: NavRow[];
  /** -1: no active row */
  activeIndex: number;
  /** The product whose chips are open */
  expandedId: string | null;
  activeChip: number;
  optionId: (index: number) => string;
  chipId: (index: number, chip: number) => string;
  /** Unit price with GST, ready to show (the bill's `priceText`) */
  priceText: (price: number, rate?: number | null) => string;
  /** A row (a product with options opens its chips) or a chip (with its variant id) */
  onPick: (product: POSProduct, variantId?: string) => void;
  /** The pointer on a sellable chip makes it the active one */
  onHoverChip?: (index: number, chip: number) => void;
  /** Quick items: whether the product (variantId null) or one size is pinned, and the star / "Pin size" */
  isPinned?: (productId: string, variantId: string | null) => boolean;
  onTogglePin?: (product: POSProduct, variant?: POSVariant) => void;
};

/** A 5-point star, outlined or filled (pinned). */
function StarGlyph({ filled }: { filled: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="h-[18px] w-[18px]" strokeWidth={1.6} stroke="currentColor" fill={filled ? "currentColor" : "none"}>
      <path
        strokeLinejoin="round"
        d="M10 2.6l2.27 4.6 5.08.74-3.68 3.58.87 5.06L10 14.2l-4.54 2.38.87-5.06L2.65 7.94l5.08-.74L10 2.6z"
      />
    </svg>
  );
}

const stockText = (stock: number, unit?: string | null) =>
  stock > 0 ? `${formatQuantity(stock, unit)} in stock` : "Out of stock";

const NoReturnTag = () => (
  <span className="shrink-0 rounded-[2px] border border-pos-text px-1 text-[10px] font-semibold uppercase leading-[14px] tracking-[0.04em] text-pos-text">
    No return
  </span>
);

/**
 * The scan box's result list (ARIA listbox): text-only 40 px rows with name, SKU and stock, "No return",
 * and the price with GST on the right. A product with options shows "from" and opens a row of chips in
 * place. It is exactly as wide as the bill pane, so the total on the right stays in view.
 */
export default function SearchDropdown({
  id,
  open,
  stale,
  products,
  rows,
  activeIndex,
  expandedId,
  activeChip,
  optionId,
  chipId,
  priceText,
  onPick,
  onHoverChip,
  isPinned,
  onTogglePin,
}: SearchDropdownProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const activeId =
    activeIndex < 0
      ? null
      : expandedId === products[activeIndex]?.id && activeChip >= 0
        ? chipId(activeIndex, activeChip)
        : optionId(activeIndex);

  // Keep the active row (or chip) in view while the arrows move.
  useEffect(() => {
    if (!activeId) return;
    listRef.current?.querySelector<HTMLElement>(`[id="${CSS.escape(activeId)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  if (!open) return null;

  return (
    <div
      // The cursor stays in the scan box: a click picks without moving the focus.
      onMouseDown={(e) => e.preventDefault()}
      className="absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-md border border-pos-rule border-t-2 border-t-pos-rule-strong bg-pos-paper shadow-[0_18px_40px_-12px_rgb(16_24_40/0.35)]"
    >
      {products.length === 0 && !stale ? (
        <p className="flex h-10 items-center px-4 text-sm text-pos-muted">No products found</p>
      ) : (
        <ul
          ref={listRef}
          id={id}
          role="listbox"
          aria-label="Search results"
          aria-busy={stale || undefined}
          className={`max-h-[min(368px,calc((100dvh-140px)*0.6))] overflow-y-auto overscroll-contain py-1 transition-opacity ${
            stale ? "opacity-60" : ""
          }`}
        >
          {products.map((product, index) => {
            const row = rows[index];
            const active = index === activeIndex;
            const expanded = expandedId === product.id;
            const variants = row?.chips ? product.variants ?? [] : [];
            const stock = availableStock(product);
            const unit = product.unit_of_measure;
            const fromPrice = variants.length ? Math.min(...variants.map((v) => v.price)) : null;
            return (
              <li key={product.id} role="presentation">
                <div
                  id={optionId(index)}
                  role="option"
                  aria-selected={active && !(expanded && activeChip >= 0)}
                  aria-disabled={row?.disabled || undefined}
                  title={product.name}
                  onClick={() => onPick(product)}
                  className={`relative grid h-10 cursor-pointer items-center gap-4 pl-4 ${
                    onTogglePin ? "grid-cols-[minmax(0,1fr)_minmax(0,auto)_112px_40px] pr-0" : "grid-cols-[minmax(0,1fr)_minmax(0,auto)_112px] pr-3"
                  } ${
                    active ? "bg-pos-flash" : "hover:bg-pos-rule/50"
                  } ${row?.disabled ? "cursor-not-allowed" : ""}`}
                >
                  {active && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[2px] bg-brand-500" />}
                  <span className="flex min-w-0 items-center gap-2">
                    <span className={`truncate text-sm font-medium ${row?.disabled ? "text-pos-muted" : "text-pos-text"}`}>
                      {product.name}
                    </span>
                    {product.is_returnable === false && <NoReturnTag />}
                  </span>
                  <span className="truncate text-xs text-pos-muted">
                    {product.sku}
                    <span aria-hidden="true"> · </span>
                    {variants.length ? (
                      row?.disabled ? (
                        <span className="text-pos-error">Out of stock</span>
                      ) : (
                        <span>{variants.length} variants</span>
                      )
                    ) : (
                      <span className={stock > 0 ? "text-success-700 dark:text-success-400" : "text-pos-error"}>
                        {stockText(stock, unit)}
                      </span>
                    )}
                  </span>
                  <span className="flex items-baseline justify-end gap-1 whitespace-nowrap">
                    {fromPrice !== null && <span className="text-xs text-pos-muted">from</span>}
                    <MoneyFigure
                      amount={null}
                      text={priceText(fromPrice ?? product.price, product.gst_rate)}
                      className={`text-lg font-semibold leading-6 ${row?.disabled ? "text-pos-muted" : "text-pos-text"}`}
                    />
                    {fromPrice === null && isLooseUnit(unit) && (
                      <span className="text-xs text-pos-muted">/ {shortUnit(unit)}</span>
                    )}
                  </span>
                  {onTogglePin && (
                    <PinButton
                      pinned={!!isPinned?.(product.id, null)}
                      name={product.name}
                      onToggle={() => onTogglePin(product)}
                    />
                  )}
                </div>

                {expanded && variants.length > 0 && (
                  <div
                    role="group"
                    aria-label={`${product.name}: pick one`}
                    className="flex flex-wrap gap-2 border-y border-pos-rule bg-pos-desk/60 py-2 pl-8 pr-3"
                  >
                    {variants.map((variant, chip) => {
                      const off = row?.chips?.[chip] ?? true;
                      const on = active && chip === activeChip;
                      const vStock = availableStock(product, variant);
                      const vUnit = variant.unit_of_measure ?? unit;
                      return (
                        <div
                          key={variant.id}
                          id={chipId(index, chip)}
                          role="option"
                          aria-selected={on}
                          aria-disabled={off || undefined}
                          title={`${variant.variant_name} · ${variant.sku} · ${stockText(vStock, vUnit)}`}
                          onMouseEnter={() => {
                            if (!off) onHoverChip?.(index, chip);
                          }}
                          onClick={() => {
                            if (!off) onPick(product, variant.id);
                          }}
                          className={`flex h-10 items-center gap-2 rounded-[4px] border px-3 text-sm ${
                            off
                              ? "cursor-not-allowed border-dashed border-pos-rule text-pos-muted"
                              : on
                                ? "cursor-pointer border-brand-500 bg-pos-flash text-pos-text outline-2 outline-offset-1 outline-brand-500/40"
                                : "cursor-pointer border-pos-rule bg-pos-paper text-pos-text hover:border-pos-muted"
                          }`}
                        >
                          <span className="font-medium">{variant.variant_name}</span>
                          {off ? (
                            <span className="text-xs">Out of stock</span>
                          ) : (
                            <MoneyFigure
                              amount={null}
                              text={priceText(variant.price, product.gst_rate)}
                              className="text-base font-semibold"
                            />
                          )}
                        </div>
                      );
                    })}
                    {onTogglePin && (
                      <PinSizeButton
                        variant={active && activeChip >= 0 ? variants[activeChip] : undefined}
                        pinned={active && activeChip >= 0 && !!isPinned?.(product.id, variants[activeChip]?.id ?? null)}
                        onToggle={(variant) => onTogglePin(product, variant)}
                      />
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** The row's star: pins the product to the quick items (a product with options then opens its chips on a tap). */
function PinButton({ pinned, name, onToggle }: { pinned: boolean; name: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      // The cursor stays in the scan box, so the star is for the pointer; the box keeps the keys.
      tabIndex={-1}
      aria-pressed={pinned}
      aria-label={pinned ? `Unpin ${name} from quick items` : `Pin ${name} to quick items`}
      title={pinned ? "Unpin from quick items" : "Pin to quick items"}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={`pos-focus-ring flex h-10 w-10 items-center justify-center rounded-[4px] transition-colors ${
        pinned ? "text-brand-500 hover:text-brand-600 dark:text-brand-400" : "text-pos-muted/70 hover:bg-pos-rule/60 hover:text-pos-text"
      }`}
    >
      <StarGlyph filled={pinned} />
    </button>
  );
}

/** "Pin size · 4 inch" at the end of the chips: pins (or unpins) the active chip, named on the button. */
function PinSizeButton({
  variant,
  pinned,
  onToggle,
}: {
  variant?: POSVariant;
  pinned: boolean;
  onToggle: (variant: POSVariant) => void;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      disabled={!variant}
      aria-pressed={variant ? pinned : undefined}
      title={variant ? undefined : "Pick a size first"}
      onClick={(e) => {
        e.stopPropagation();
        if (variant) onToggle(variant);
      }}
      className={`pos-focus-ring ml-auto flex h-10 items-center gap-1.5 rounded-[4px] px-3 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:text-pos-muted/60 ${
        pinned ? "text-brand-600 dark:text-brand-400" : "text-pos-muted hover:bg-pos-rule/60 hover:text-pos-text"
      }`}
    >
      <StarGlyph filled={pinned} />
      <span>{pinned ? "Unpin size" : "Pin size"}</span>
      {variant && (
        <span className="max-w-[12rem] truncate font-normal text-pos-muted">
          <span aria-hidden="true">· </span>
          {variant.variant_name}
        </span>
      )}
    </button>
  );
}
