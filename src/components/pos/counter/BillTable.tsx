"use client";

import React, { useEffect, useRef } from "react";
import type { POSCartItem, POSQuoteLine } from "@/services/pos.service";
import BillRow, { BILL_COLUMNS } from "./BillRow";
import { lineAmount, quoteLineFor } from "./lineAmount";

type BillTableProps = {
  cart: POSCartItem[];
  /** The current quote's lines (undefined while the quote is stale, on its way or failed) */
  quoteLines?: POSQuoteLine[];
  /** The last answered quote's lines, also while a newer one is on its way */
  lastQuoteLines?: POSQuoteLine[];
  quantityErrors: Record<string, string>;
  focusLineId: string | null;
  focusSeq: number;
  /** The last line added or changed (left bar), and the add counter that flashes it */
  lastLineId: string | null;
  lastFlashSeq: number;
  /** The selected row (Del removes it, later) */
  selectedLineId: string | null;
  /** Unit price with GST for a cart line, ready to show (the old screen's text) */
  priceText: (price: number, rate?: number | null) => string;
  /** Clear bill (the page asks first when the bill has lines) */
  onClear: () => void;
  onStep: (item: POSCartItem, quantity: number) => void;
  onQuantityText: (lineId: string, text: string) => string | null | void;
  /** Enter in a quantity box: back to the scan box */
  onQuantityDone: () => void;
  onRemove: (item: POSCartItem) => void;
  onSelectRow: (lineId: string) => void;
};

const HEAD = "text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-pos-muted";

/**
 * The bill: a paper-like ledger with a sticky header, faint 40 px rules (also under the last line, down
 * to the bottom of the pane), a margin line after #, and right-aligned figures. The body scrolls and keeps
 * the last-added row in view.
 */
export default function BillTable({
  cart,
  quoteLines,
  lastQuoteLines,
  quantityErrors,
  focusLineId,
  focusSeq,
  lastLineId,
  lastFlashSeq,
  selectedLineId,
  priceText,
  onClear,
  onStep,
  onQuantityText,
  onQuantityDone,
  onRemove,
  onSelectRow,
}: BillTableProps) {
  const bodyRef = useRef<HTMLDivElement>(null);

  // Every add brings its row into view (nearest edge, so a visible row doesn't move).
  useEffect(() => {
    if (!lastLineId || lastFlashSeq === 0) return;
    const row = bodyRef.current?.querySelector<HTMLElement>(`[data-line-id="${CSS.escape(lastLineId)}"]`);
    row?.scrollIntoView({ block: "nearest" });
  }, [lastLineId, lastFlashSeq]);

  const selectedIndex = cart.findIndex((line) => line.line_id === selectedLineId);
  const tabbableIndex = selectedIndex >= 0 ? selectedIndex : 0;

  // ↑ / ↓ move between rows while a row has the focus (roving tab index).
  const handleRowKeys = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const row = (e.target as HTMLElement).closest<HTMLElement>("[data-line-id]");
    if (!row || row !== e.target) return;
    const index = cart.findIndex((line) => line.line_id === row.dataset.lineId);
    const next = cart[index + (e.key === "ArrowDown" ? 1 : -1)];
    if (!next) return;
    e.preventDefault();
    onSelectRow(next.line_id);
    bodyRef.current?.querySelector<HTMLElement>(`[data-line-id="${CSS.escape(next.line_id)}"]`)?.focus();
  };

  return (
    <section
      aria-label="Bill"
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-pos-rule bg-pos-paper"
    >
      {/* The ledger margin: a faint brand line after the # column, top to bottom. */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-10 z-20 w-px bg-pos-margin" />

      <div
        ref={bodyRef}
        role="grid"
        aria-label="Bill lines"
        aria-rowcount={cart.length + 1}
        onKeyDown={handleRowKeys}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-gutter:stable]"
      >
        <div role="rowgroup" className="sticky top-0 z-10 bg-pos-paper">
          <div role="row" className={`grid ${BILL_COLUMNS} h-8 items-center border-b-2 border-pos-rule-strong`}>
            <span role="columnheader" className={`${HEAD} text-center`}>
              #
            </span>
            <span role="columnheader" className={`${HEAD} flex items-center justify-between pl-3 pr-2`}>
              <span>Item</span>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={onClear}
                  className="pos-focus-ring -my-1 h-8 rounded-[4px] px-2 text-xs font-medium normal-case tracking-normal text-pos-muted transition-colors hover:bg-pos-error/10 hover:text-pos-error"
                >
                  Clear bill
                </button>
              )}
            </span>
            <span role="columnheader" className={`${HEAD} text-center`}>
              Qty
            </span>
            <span role="columnheader" className={`${HEAD} pr-1 text-right`}>
              Rate
            </span>
            <span role="columnheader" className={`${HEAD} pr-2 text-right`}>
              Amount
            </span>
            <span role="columnheader" className="sr-only">
              Remove
            </span>
          </div>
        </div>

        <div role="rowgroup">
          {cart.map((item, index) => {
            const current = quoteLines?.find((line) => line.index === index);
            const matched = quoteLineFor(item, index, quoteLines);
            return (
              <BillRow
                key={item.line_id}
                item={item}
                number={index + 1}
                quotedRate={typeof matched?.unit_price === "number" ? matched.unit_price : null}
                rateText={priceText(item.price, current?.gst_rate ?? item.gst_rate)}
                amount={lineAmount(item, index, quoteLines, lastQuoteLines)}
                lineError={current?.error ?? null}
                quantityError={quantityErrors[item.line_id] ?? null}
                focusSeq={focusLineId === item.line_id ? focusSeq : null}
                isLast={lastLineId === item.line_id}
                flashSeq={lastFlashSeq}
                selected={selectedLineId === item.line_id}
                tabbable={index === tabbableIndex}
                onSelect={() => onSelectRow(item.line_id)}
                onStep={(quantity) => onStep(item, quantity)}
                onQuantityText={(text) => onQuantityText(item.line_id, text)}
                onQuantityDone={onQuantityDone}
                onRemove={() => onRemove(item)}
              />
            );
          })}
        </div>

        {/* Ruled paper under the last line, down to the bottom of the pane. */}
        <div
          aria-hidden="true"
          className="min-h-10 flex-1 bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_39px,var(--pos-rule)_39px,var(--pos-rule)_40px)]"
        />
      </div>

      {cart.length === 0 && (
        <p className="pointer-events-none absolute inset-x-0 top-[calc(32px+40px*2)] z-10 flex h-10 items-center justify-center gap-2 text-sm text-pos-muted">
          Scan an item or type to search
          <span className="sr-only">(</span>
          <kbd className="inline-flex h-6 items-center rounded border border-pos-rule-strong/30 bg-pos-paper px-1.5 font-numeral text-[13px] font-semibold text-pos-text">
            F4
          </kbd>
          <span className="sr-only">)</span>
        </p>
      )}
    </section>
  );
}
