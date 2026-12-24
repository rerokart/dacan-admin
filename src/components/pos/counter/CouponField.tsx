"use client";

import React from "react";
import { formatCurrency } from "@/utils/helpers/helperfn";
import type { POSQuoteSummary } from "@/services/pos.service";

type CouponFieldProps = {
  /** The box's ref (F8 puts the cursor here) */
  inputRef?: React.Ref<HTMLInputElement>;
  value: string;
  onChange: (code: string) => void;
  /** Off while the bill is empty (as before) */
  disabled: boolean;
  /** The current quote's coupon error */
  error: string | null;
  /** The current quote's summary: the applied coupon, its saving and the server's note */
  summary?: POSQuoteSummary;
};

/**
 * The coupon box and its three messages, words unchanged: the coupon error, "{code} applied: you save ₹X",
 * and the server's coupon note. One row (label and box), the message under it.
 */
export default function CouponField({ inputRef, value, onChange, disabled, error, summary }: CouponFieldProps) {
  const applied = !error && summary?.coupon_code ? summary : null;
  const note = !error ? summary?.coupon_note : null;
  return (
    <div className="shrink-0 border-t border-pos-rule px-4 py-3">
      <div className="flex items-center gap-3">
        <label
          htmlFor="pos-coupon"
          className="flex w-[84px] shrink-0 items-baseline gap-1.5 text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-pos-muted"
        >
          Coupon
          <span aria-hidden="true" className="font-numeral text-[12px] tracking-wide">
            F8
          </span>
          <span className="sr-only">(F8)</span>
        </label>
        <input
          id="pos-coupon"
          ref={inputRef}
          type="text"
          data-pos-field="coupon"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          placeholder="Enter coupon code"
          disabled={disabled}
          aria-invalid={!!error || undefined}
          aria-describedby="pos-coupon-note"
          className={`pos-focus-ring h-10 min-w-0 flex-1 rounded-md border bg-pos-paper px-3 font-numeral text-[17px] font-semibold uppercase tracking-[0.06em] text-pos-text transition-colors placeholder:font-outfit placeholder:text-sm placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-pos-muted hover:border-pos-muted/50 focus:border-pos-focus disabled:cursor-not-allowed disabled:opacity-50 ${
            error ? "border-pos-error" : "border-pos-rule"
          }`}
        />
      </div>
      <div id="pos-coupon-note" className="pl-[96px] text-xs leading-4 empty:hidden" aria-live="polite">
        {error && <p className="mt-1.5 font-medium text-pos-error">{error}</p>}
        {applied && (
          <p className="mt-1.5 flex items-center gap-1.5 font-medium text-pos-text">
            <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0 text-brand-500" fill="none" stroke="currentColor" strokeWidth={2.4}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5l3.5 3.5 7.5-8" />
            </svg>
            <span>
              {applied.coupon_code} applied: you save {formatCurrency(applied.discount_amount)}
            </span>
          </p>
        )}
        {note && <p className="mt-1 text-pos-muted">{note}</p>}
      </div>
    </div>
  );
}
