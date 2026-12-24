"use client";

import React from "react";
import MoneyFigure from "@/components/pos/counter/MoneyFigure";
import { cashChange, quickNotes } from "./paymentMath";
import { moneyFromText } from "./saleBody";
import { moneyText, type PaymentDraft } from "./paymentDraft";
import { labelClass, moneyBoxClass, removeClass, rowClass } from "./rowStyles";

interface CashRowProps {
  draft: PaymentDraft;
  onChange: (patch: Partial<PaymentDraft>) => void;
  onRemove: () => void;
  autoFocus?: boolean;
  /** The Received box: C puts the cursor here when the cash row already exists */
  receivedRef?: React.Ref<HTMLInputElement>;
}

/**
 * The cash row: the cash part (what cash pays of the bill), the notes received, quick note buttons,
 * and "Return ₹479" or "₹121 still due". The calculator only ever works on the cash part.
 */
export default function CashRow({ draft, onChange, onRemove, autoFocus, receivedRef }: CashRowProps) {
  const cashPart = moneyFromText(draft.amountText);
  const received = draft.receivedText.trim() === "" ? null : moneyFromText(draft.receivedText);
  const notes = cashPart !== null && cashPart > 0 ? quickNotes(cashPart) : [];
  const result = cashPart !== null && received !== null ? cashChange(received, cashPart) : null;

  return (
    <div className={rowClass}>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold">Cash</span>
        <button type="button" onClick={onRemove} className={removeClass}>
          Remove
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="pay-cash-part" className={labelClass}>
            Cash part (₹)
          </label>
          <input
            id="pay-cash-part"
            type="text"
            inputMode="decimal"
            data-pos-field="money"
            value={draft.amountText}
            onChange={(e) => onChange({ amountText: e.target.value })}
            className={moneyBoxClass}
          />
        </div>
        <div>
          <label htmlFor="pay-cash-received" className={labelClass}>
            Received (₹)
          </label>
          <input
            id="pay-cash-received"
            ref={receivedRef}
            type="text"
            inputMode="decimal"
            data-pos-field="money"
            autoFocus={autoFocus}
            placeholder="Exact"
            value={draft.receivedText}
            onChange={(e) => onChange({ receivedText: e.target.value })}
            className={moneyBoxClass}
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
              className="pos-focus-ring inline-flex h-10 min-w-16 items-center justify-center rounded-md border border-pos-rule bg-pos-desk px-3 text-sm font-medium text-pos-text transition-colors hover:border-pos-muted/60"
            >
              {index === 0 ? "Exact" : <MoneyFigure amount={note} format="short" className="text-[17px] font-semibold leading-none" />}
            </button>
          ))}
        </div>
      )}
      {result && result.change > 0 && (
        <p className="mt-3 flex items-baseline gap-2 text-success-700 dark:text-success-400" aria-live="polite">
          <span className="text-base font-semibold">Return</span>{" "}
          <MoneyFigure amount={result.change} format="short" className="text-[36px] font-bold leading-[40px]" />
        </p>
      )}
      {result && result.stillDue > 0 && (
        <p className="mt-3 flex items-baseline gap-1.5 text-pos-error" aria-live="polite">
          <MoneyFigure amount={result.stillDue} format="short" className="text-[20px] font-semibold leading-6" />{" "}
          <span className="text-sm font-semibold">still due</span>
        </p>
      )}
    </div>
  );
}
