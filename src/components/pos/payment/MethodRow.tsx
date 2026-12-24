"use client";

import React from "react";
import { METHOD_LABELS, type PaymentDraft } from "./paymentDraft";
import { labelClass, moneyBoxClass, removeClass, rowClass, textBoxClass } from "./rowStyles";

interface MethodRowProps {
  draft: PaymentDraft;
  onChange: (patch: Partial<PaymentDraft>) => void;
  onRemove: () => void;
  /** The Amount box: U / K put the cursor here */
  amountRef?: React.Ref<HTMLInputElement>;
}

/** A UPI or card row: amount, an optional reference and the Received tick (no gateway). */
export default function MethodRow({ draft, onChange, onRemove, amountRef }: MethodRowProps) {
  const label = METHOD_LABELS[draft.method];
  const id = `pay-${draft.method}`;
  return (
    <div className={rowClass}>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold">{label}</span>
        <button type="button" onClick={onRemove} className={removeClass}>
          Remove
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor={`${id}-amount`} className={labelClass}>
            Amount (₹)
          </label>
          <input
            id={`${id}-amount`}
            ref={amountRef}
            type="text"
            inputMode="decimal"
            data-pos-field="money"
            value={draft.amountText}
            onChange={(e) => onChange({ amountText: e.target.value })}
            className={moneyBoxClass}
          />
        </div>
        <div>
          <label htmlFor={`${id}-reference`} className={labelClass}>
            Reference (optional)
          </label>
          <input
            id={`${id}-reference`}
            type="text"
            maxLength={40}
            data-pos-field="reference"
            value={draft.reference}
            placeholder={draft.method === "upi" ? "UPI reference" : "Slip number"}
            onChange={(e) => onChange({ reference: e.target.value })}
            className={textBoxClass}
          />
        </div>
      </div>
      <label className="mt-2 flex min-h-10 cursor-pointer items-center gap-2.5 text-sm text-pos-text">
        <input
          type="checkbox"
          checked={draft.received}
          onChange={(e) => onChange({ received: e.target.checked })}
          className="pos-focus-ring h-5 w-5 rounded border-pos-muted/60 text-brand-500 dark:bg-pos-paper"
        />
        Received (checked that the money arrived)
      </label>
    </div>
  );
}
