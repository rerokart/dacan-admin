"use client";

import React from "react";
import { METHOD_LABELS, type PaymentDraft } from "./paymentDraft";

const boxClass =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white";

interface MethodRowProps {
  draft: PaymentDraft;
  onChange: (patch: Partial<PaymentDraft>) => void;
  onRemove: () => void;
}

/** A UPI or card row: amount, an optional reference and the Received tick (no gateway). */
export default function MethodRow({ draft, onChange, onRemove }: MethodRowProps) {
  const label = METHOD_LABELS[draft.method];
  const id = `pay-${draft.method}`;
  return (
    <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-800 dark:text-white/90">{label}</span>
        <button type="button" onClick={onRemove} className="text-xs text-red-600 hover:text-red-700">
          Remove
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor={`${id}-amount`} className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
            Amount (₹)
          </label>
          <input
            id={`${id}-amount`}
            type="text"
            inputMode="decimal"
            value={draft.amountText}
            onChange={(e) => onChange({ amountText: e.target.value })}
            className={boxClass}
          />
        </div>
        <div>
          <label htmlFor={`${id}-reference`} className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
            Reference (optional)
          </label>
          <input
            id={`${id}-reference`}
            type="text"
            maxLength={40}
            value={draft.reference}
            placeholder={draft.method === "upi" ? "UPI reference" : "Slip number"}
            onChange={(e) => onChange({ reference: e.target.value })}
            className={boxClass}
          />
        </div>
      </div>
      <label className="mt-2 flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
        <input
          type="checkbox"
          checked={draft.received}
          onChange={(e) => onChange({ received: e.target.checked })}
          className="h-4 w-4 rounded border-gray-300"
        />
        Received (checked that the money arrived)
      </label>
    </div>
  );
}
