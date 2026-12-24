"use client";

import React from "react";
import { cashChange, formatRupeesShort, quickNotes } from "./paymentMath";
import { moneyFromText } from "./saleBody";
import { moneyText, type PaymentDraft } from "./paymentDraft";

const boxClass =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white";

interface CashRowProps {
  draft: PaymentDraft;
  onChange: (patch: Partial<PaymentDraft>) => void;
  onRemove: () => void;
  autoFocus?: boolean;
}

/**
 * The cash row: the cash part (what cash pays of the bill), the notes received, quick note buttons,
 * and "Return ₹479" or "₹121 still due". The calculator only ever works on the cash part.
 */
export default function CashRow({ draft, onChange, onRemove, autoFocus }: CashRowProps) {
  const cashPart = moneyFromText(draft.amountText);
  const received = draft.receivedText.trim() === "" ? null : moneyFromText(draft.receivedText);
  const notes = cashPart !== null && cashPart > 0 ? quickNotes(cashPart) : [];
  const result = cashPart !== null && received !== null ? cashChange(received, cashPart) : null;

  return (
    <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-800 dark:text-white/90">Cash</span>
        <button type="button" onClick={onRemove} className="text-xs text-red-600 hover:text-red-700">
          Remove
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="pay-cash-part" className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
            Cash part (₹)
          </label>
          <input
            id="pay-cash-part"
            type="text"
            inputMode="decimal"
            value={draft.amountText}
            onChange={(e) => onChange({ amountText: e.target.value })}
            className={boxClass}
          />
        </div>
        <div>
          <label htmlFor="pay-cash-received" className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
            Received (₹)
          </label>
          <input
            id="pay-cash-received"
            type="text"
            inputMode="decimal"
            autoFocus={autoFocus}
            placeholder="Exact"
            value={draft.receivedText}
            onChange={(e) => onChange({ receivedText: e.target.value })}
            className={boxClass}
          />
        </div>
      </div>
      {notes.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {notes.map((note, index) => (
            <button
              key={note}
              type="button"
              onClick={() => onChange({ receivedText: moneyText(note) })}
              className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-800 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
            >
              {index === 0 ? "Exact" : formatRupeesShort(note)}
            </button>
          ))}
        </div>
      )}
      {result && result.change > 0 && (
        <p className="mt-3 text-2xl font-bold text-green-600" aria-live="polite">
          Return {formatRupeesShort(result.change)}
        </p>
      )}
      {result && result.stillDue > 0 && (
        <p className="mt-3 text-lg font-semibold text-red-600" aria-live="polite">
          {formatRupeesShort(result.stillDue)} still due
        </p>
      )}
    </div>
  );
}
