"use client";

import React from "react";
import { formatRupeesShort } from "@/components/pos/payment/paymentMath";
import { chargeReasonTone } from "./chargeBlock";

type ChargeButtonProps = {
  /** The fresh quoted total, or null when there is none ("Charge" alone) */
  total: number | null;
  /** chargeBlockReason: null when Charge can open the Payment window */
  reason: string | null;
  onCharge: () => void;
};

const TONE = {
  error: "text-pos-error font-medium",
  warn: "text-pos-warn-text font-medium",
  muted: "text-pos-muted",
} as const;

/**
 * Charge: green with "Charge ₹X  F9" when the bill can be charged, grey (never a dimmed green) with the
 * reason under it otherwise. A blocked button stays focusable (aria-disabled), so a screen reader reads
 * the reason with it; pressing it does nothing.
 */
export default function ChargeButton({ total, reason, onCharge }: ChargeButtonProps) {
  const blocked = reason !== null;
  const tone = chargeReasonTone(reason);
  return (
    <div className="px-4 pb-3">
      <button
        type="button"
        aria-disabled={blocked}
        aria-describedby={blocked ? "pos-charge-reason" : undefined}
        aria-keyshortcuts="F9"
        onClick={() => {
          if (!blocked) onCharge();
        }}
        className={`pos-focus-ring group flex h-14 w-full items-center justify-between gap-3 rounded-md pl-5 pr-3 transition-colors short:h-12 ${
          blocked
            ? "cursor-not-allowed bg-pos-charge-off text-pos-charge-off-text"
            : "bg-pos-charge text-white shadow-[inset_0_-2px_0_rgb(0_0_0/0.18)] hover:bg-pos-charge-hover active:shadow-none"
        }`}
      >
        <span className="flex min-w-0 items-baseline gap-2.5">
          <span className="text-[18px] font-semibold leading-6">Charge</span>
          {total !== null && (
            <span className="font-numeral text-[22px] font-bold leading-6 tabular-nums">{formatRupeesShort(total)}</span>
          )}
        </span>
        <kbd
          aria-hidden="true"
          className={`inline-flex h-7 min-w-9 shrink-0 items-center justify-center rounded border px-1.5 font-numeral text-[14px] font-semibold leading-none tracking-wide ${
            blocked ? "border-current/40" : "border-white/45"
          }`}
        >
          F9
        </kbd>
      </button>
      <p id="pos-charge-reason" className={`mt-1.5 min-h-5 text-[13px] leading-5 ${tone ? TONE[tone] : ""}`}>
        {reason}
      </p>
    </div>
  );
}
