"use client";

import React from "react";
import type { POSCartItem } from "@/services/pos.service";
import { isLooseUnit, shortUnit } from "@/utils/quantity";
import { formatCurrency } from "@/utils/helpers/helperfn";
import MoneyFigure from "./MoneyFigure";
import QtyCell from "./QtyCell";
import type { LineAmount } from "./lineAmount";

/** The bill's column widths: # 40, Item fluid (at least 220), Qty 140, Rate 96, Amount 112, remove 40. */
export const BILL_COLUMNS = "grid-cols-[40px_minmax(220px,1fr)_140px_96px_112px_40px]";

type BillRowProps = {
  item: POSCartItem;
  /** 1-based row number */
  number: number;
  /** The current quote's unit price with GST for this line, when it matches; else null */
  quotedRate: number | null;
  /** The unit price text the old screen showed (`priceText`), used until the quote matches */
  rateText: string;
  amount: LineAmount;
  /** The current quote's message for this line */
  lineError: string | null;
  /** The cart's message for this line's typed quantity */
  quantityError: string | null;
  focusSeq: number | null;
  /** The last line added or changed: the 3 px brand bar on the left */
  isLast: boolean;
  /** Changes on every add; with isLast, the row flashes again */
  flashSeq: number;
  selected: boolean;
  /** Roving tab index: only the selected row (or the first) is in the tab order */
  tabbable: boolean;
  onSelect: () => void;
  onStep: (quantity: number) => void;
  onQuantityText: (text: string) => string | null | void;
  onQuantityDone: () => void;
  onRemove: () => void;
};

/** One 40 px ledger row: #, item (name, variant · SKU · No return, errors), Qty, Rate, Amount, ×. */
export default function BillRow({
  item,
  number,
  quotedRate,
  rateText,
  amount,
  lineError,
  quantityError,
  focusSeq,
  isLast,
  flashSeq,
  selected,
  tabbable,
  onSelect,
  onStep,
  onQuantityText,
  onQuantityDone,
  onRemove,
}: BillRowProps) {
  const loose = isLooseUnit(item.unit_of_measure);
  const errorId = `pos-line-error-${item.line_id}`;
  const fullName = item.variant_name ? `${item.name} (${item.variant_name})` : item.name;
  const detail = [item.variant_name, item.sku].filter(Boolean).join(" · ");

  return (
    <div
      role="row"
      data-pos-field="row"
      data-line-id={item.line_id}
      aria-selected={selected}
      aria-label={`${number}. ${fullName}`}
      aria-keyshortcuts={loose ? "Enter Delete" : "Enter Delete + -"}
      tabIndex={tabbable ? 0 : -1}
      onFocus={(e) => {
        if (e.target === e.currentTarget) onSelect();
      }}
      onMouseDown={onSelect}
      className={`group relative grid ${BILL_COLUMNS} ${quantityError || lineError ? "min-h-14" : "min-h-10"} items-center shadow-[inset_0_-1px_0_var(--pos-rule)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pos-focus ${
        selected ? "bg-pos-rule/45" : "bg-pos-paper"
      }`}
    >
      {/* The last-added flash (1.2 s) restarts on every add: the key changes. */}
      {isLast && flashSeq > 0 && (
        <span
          key={flashSeq}
          aria-hidden="true"
          className="animate-pos-row-flash pointer-events-none absolute inset-0"
        />
      )}
      {isLast && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-brand-500" />}

      <span role="gridcell" className="relative text-center font-numeral text-sm font-medium tabular-nums text-pos-muted">
        {number}
      </span>

      <div role="gridcell" className="relative min-w-0 py-0.5 pl-3 pr-2">
        <p className="truncate text-sm font-medium leading-[18px] text-pos-text 2xl:text-[15px]" title={fullName}>
          {item.name}
        </p>
        {(detail || !item.is_returnable) && (
          <p className="flex min-w-0 items-center gap-1.5 text-xs leading-4 text-pos-muted">
            {detail && <span className="truncate">{detail}</span>}
            {!item.is_returnable && (
              <span className="shrink-0 rounded-[2px] border border-pos-text px-1 text-[10px] font-semibold uppercase leading-[14px] tracking-[0.04em] text-pos-text">
                No return
              </span>
            )}
          </p>
        )}
        {(quantityError || lineError) && (
          <p id={errorId} aria-live="polite" className="truncate text-xs font-medium leading-4 text-pos-error" title={[quantityError, lineError].filter(Boolean).join(". ")}>
            {[quantityError, lineError].filter(Boolean).join(". ")}
          </p>
        )}
      </div>

      <div role="gridcell" className="relative">
        <QtyCell
          item={item}
          error={quantityError}
          errorId={errorId}
          focusSeq={focusSeq}
          onStep={onStep}
          onQuantityText={onQuantityText}
          onQuantityDone={onQuantityDone}
        />
      </div>

      <div role="gridcell" className="relative whitespace-nowrap pr-1 text-right leading-6">
        <MoneyFigure
          amount={quotedRate}
          text={quotedRate === null ? rateText : formatCurrency(quotedRate)}
          className="text-lg font-semibold"
        />
        {loose && <span className="ml-0.5 text-xs text-pos-muted">/ {shortUnit(item.unit_of_measure)}</span>}
      </div>

      <div role="gridcell" className="relative pr-2 text-right leading-6">
        <MoneyFigure
          amount={amount.amount}
          muted={amount.state === "exact-old"}
          className={`text-lg font-semibold ${amount.state === "pending" ? "text-pos-muted" : ""}`}
        />
      </div>

      <div role="gridcell" className="relative flex justify-center">
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${item.name}`}
          title={`Remove ${item.name}`}
          className="pos-focus-ring flex h-10 w-10 items-center justify-center rounded-[4px] text-pos-muted transition-colors hover:bg-pos-error/10 hover:text-pos-error"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
