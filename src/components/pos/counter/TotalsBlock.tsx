"use client";

import React from "react";
import type { POSQuoteSummary } from "@/services/pos.service";
import MoneyFigure from "./MoneyFigure";
import { QUOTE_FAILED_MESSAGE } from "./chargeBlock";

type TotalsBlockProps = {
  /** The bill has lines */
  hasLines: boolean;
  /** Lines, not units */
  itemCount: number;
  /** The current quote's summary (undefined while stale, on its way or failed) */
  summary?: POSQuoteSummary;
  /** The last answered summary, also while a newer quote is on its way (drawn muted, never as the new figure) */
  lastSummary?: POSQuoteSummary;
  /** The quote request failed */
  quoteError: boolean;
  isQuoting: boolean;
  /** The server's last total for this bill (muted, labelled "Updating", while a new quote is on its way) */
  lastKnownTotal: number | null;
  taxOpen: boolean;
  onTaxOpenChange: (open: boolean) => void;
};

const ROW = "flex h-6 items-center justify-between gap-4";
const LABEL = "text-sm text-pos-muted";
const VALUE = "text-[18px] leading-6 font-semibold";
// The tax rows on a short screen: one line of small cells (label over figure), so opening them
// takes about one row instead of four.
const TAX_ROW = "short:h-auto short:min-w-0 short:flex-1 short:flex-col short:items-start short:gap-0";
const TAX_LABEL = "short:text-[11px] short:leading-4";
const TAX_VALUE = "short:text-[15px] short:leading-5";

function Row({ label, amount, muted, tax = false }: { label: string; amount: number | null; muted: boolean; tax?: boolean }) {
  return (
    <div className={`${ROW} ${tax ? TAX_ROW : ""}`}>
      <dt className={`${LABEL} ${tax ? TAX_LABEL : ""}`}>{label}</dt>
      <dd>
        <MoneyFigure amount={amount} muted={muted} className={`${VALUE} ${tax ? TAX_VALUE : ""} ${muted ? "" : "text-pos-text"}`} />
      </dd>
    </div>
  );
}

/**
 * The totals at the foot of the right column, figures from the server quote only: Subtotal, Coupon
 * discount and Delivery (when above 0), a "Tax details" toggle for Taxable value, CGST, SGST and Round off,
 * then a double rule, "TOTAL · N items" and the big figure. While a new quote is on its way the last
 * figures show muted with "Updating"; a failed quote shows the old red message.
 */
export default function TotalsBlock({
  hasLines,
  itemCount,
  summary,
  lastSummary,
  quoteError,
  isQuoting,
  lastKnownTotal,
  taxOpen,
  onTaxOpenChange,
}: TotalsBlockProps) {
  // Current: answered for this bill and nothing newer on its way (the same rule as a fresh quote for Charge).
  const current = hasLines && !!summary && !quoteError && !isQuoting;
  const waiting = hasLines && !current && !quoteError;
  // While waiting, the rows keep the last answer's shape and figures, muted.
  const shown = !hasLines ? undefined : current ? summary : waiting ? (summary ?? lastSummary) : undefined;
  const muted = !current;
  const total = !hasLines ? 0 : current && summary ? summary.total_amount : waiting ? lastKnownTotal : null;
  const items = `${itemCount} ${itemCount === 1 ? "item" : "items"}`;

  return (
    <div className="shrink-0 px-4 pb-3 pt-1">
      {hasLines && quoteError && (
        <p role="alert" className="mb-2 text-sm font-medium text-pos-error">
          {QUOTE_FAILED_MESSAGE}
        </p>
      )}

      {shown && (
        <dl className="space-y-0.5" aria-busy={muted || undefined}>
          <Row label="Subtotal" amount={shown.subtotal} muted={muted} />
          {shown.discount_amount > 0 && <Row label="Coupon discount" amount={-shown.discount_amount} muted={muted} />}
          {shown.delivery_charge > 0 && <Row label="Delivery" amount={shown.delivery_charge} muted={muted} />}
          <div className={ROW}>
            <dt>
              <button
                type="button"
                aria-expanded={taxOpen}
                aria-controls="pos-tax-rows"
                onClick={() => onTaxOpenChange(!taxOpen)}
                className="pos-focus-ring -mx-1 flex h-6 items-center gap-1 rounded-[4px] px-1 text-sm font-medium text-pos-text hover:bg-pos-rule/60"
              >
                Tax details
                <svg
                  aria-hidden="true"
                  viewBox="0 0 12 12"
                  className={`h-3 w-3 text-pos-muted transition-transform motion-reduce:transition-none ${taxOpen ? "rotate-90" : ""}`}
                  fill="currentColor"
                >
                  <path d="M4 2.5 8 6 4 9.5z" />
                </svg>
              </button>
            </dt>
            <dd className="text-xs text-pos-muted">{shown.prices_include_gst ? "Prices include GST" : "GST added on top"}</dd>
          </div>
          {taxOpen && (
            <div
              id="pos-tax-rows"
              className="ml-1 space-y-0.5 border-l border-pos-rule pl-3 short:flex short:gap-3 short:space-y-0 short:py-0.5"
            >
              <Row tax label="Taxable value" amount={shown.taxable_amount} muted={muted} />
              <Row tax label="CGST" amount={shown.cgst_amount} muted={muted} />
              <Row tax label="SGST" amount={shown.sgst_amount} muted={muted} />
              {shown.round_off !== 0 && <Row tax label="Round off" amount={shown.round_off} muted={muted} />}
            </div>
          )}
        </dl>
      )}

      {/* The ledger's closing double rule, then the total. */}
      <div className={`${shown || (hasLines && quoteError) ? "mt-2.5" : ""} border-t-[3px] border-double border-pos-rule-strong pt-2`}>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-pos-muted">
            Total <span aria-hidden="true">·</span> <span className="normal-case tracking-normal">{items}</span>
          </p>
          {hasLines && waiting && (
            <p className="text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-pos-muted" aria-hidden="true">
              Updating
            </p>
          )}
        </div>
        <p className="mt-0.5 text-right" aria-live="off">
          <MoneyFigure
            amount={total}
            muted={muted && hasLines}
            className={`${muted && hasLines ? "" : "text-pos-text"} text-[52px] font-bold leading-[52px] tracking-[-0.01em] short:text-[44px] short:leading-[44px] [@media(min-width:1536px)_and_(min-height:700px)]:text-[56px] [@media(min-width:1536px)_and_(min-height:700px)]:leading-[56px]`}
          />
          {hasLines && waiting && total !== null && <span className="sr-only"> (Updating)</span>}
        </p>
      </div>
    </div>
  );
}
