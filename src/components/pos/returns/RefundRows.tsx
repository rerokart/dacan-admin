"use client";

import React from "react";
import type { RefundMethod } from "@/services/posReturns.service";
import { formatRupees2 } from "../payment/paymentMath";
import { moneyFromText } from "../payment/saleBody";
import { REFUND_NOTE_MAX, refundOverCap } from "./returnMath";

/** A refund row as typed: the amount box's text and the note (UPI / card). */
export interface RefundRowDraft {
  method: RefundMethod;
  amountText: string;
  note: string;
}

const METHODS: RefundMethod[] = ["cash", "upi", "card"];
const METHOD_NAMES: Record<RefundMethod, string> = { cash: "Cash", upi: "UPI", card: "Card" };

interface RefundRowsProps {
  rows: RefundRowDraft[];
  onChange: (rows: RefundRowDraft[]) => void;
  /** What can still be refunded each way on this bill */
  caps: Record<RefundMethod, number>;
  /** The amount the rows must add up to */
  amount: number;
  disabled?: boolean;
}

/**
 * Money back: one row per method, prefilled in the order the bill was paid. The cash row reads
 * "Give back ₹X"; UPI and card are refunded by hand, with a note saying how.
 */
export default function RefundRows({ rows, onChange, caps, amount, disabled = false }: RefundRowsProps) {
  const setRow = (index: number, patch: Partial<RefundRowDraft>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const removeRow = (index: number) => onChange(rows.filter((_, i) => i !== index));
  const used = new Set(rows.map((row) => row.method));
  const addable = METHODS.filter((method) => !used.has(method) && caps[method] > 0);

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Refund <span className="font-semibold text-gray-800 dark:text-white/90">{formatRupees2(amount)}</span> the way
        the customer paid.
      </p>
      {rows.map((row, index) => {
        const value = moneyFromText(row.amountText);
        const over = refundOverCap(row.method, value, caps[row.method]);
        return (
          <div
            key={row.method}
            className="flex flex-wrap items-start gap-3 rounded-lg border border-gray-200 p-3 dark:border-gray-800"
          >
            <div className="w-16 pt-2 text-sm font-medium text-gray-800 dark:text-white/90">{METHOD_NAMES[row.method]}</div>
            <div>
              <input
                aria-label={`${METHOD_NAMES[row.method]} refund amount`}
                inputMode="decimal"
                value={row.amountText}
                disabled={disabled}
                onChange={(e) => setRow(index, { amountText: e.target.value })}
                aria-invalid={over ? true : undefined}
                className={`h-9 w-32 rounded-lg border px-2 text-right text-sm tabular-nums disabled:opacity-50 dark:bg-gray-900 dark:text-white/90 ${
                  over ? "border-red-500" : "border-gray-300 dark:border-gray-700"
                }`}
              />
              <p role={over ? "alert" : undefined} className={`mt-1 max-w-[16rem] text-xs ${over ? "text-red-600 dark:text-red-400" : "text-gray-500"}`}>
                {over ?? `Up to ${formatRupees2(caps[row.method])}`}
              </p>
            </div>
            {row.method === "cash" ? (
              <p className={`pt-1 text-xl font-bold ${over ? "text-gray-400 line-through" : "text-green-700 dark:text-green-400"}`}>
                Give back {value !== null ? formatRupees2(value) : "—"}
              </p>
            ) : (
              <div className="min-w-[220px] flex-1">
                <input
                  aria-label={`${METHOD_NAMES[row.method]} refund note`}
                  value={row.note}
                  maxLength={REFUND_NOTE_MAX + 20}
                  disabled={disabled}
                  placeholder={`${METHOD_NAMES[row.method]} refund ref 1234`}
                  onChange={(e) => setRow(index, { note: e.target.value })}
                  className="h-9 w-full rounded-lg border border-gray-300 px-2 text-sm disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                />
                <p className="mt-1 text-xs text-gray-500">Refund it by hand, then note how (at most {REFUND_NOTE_MAX} characters)</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => removeRow(index)}
              disabled={disabled}
              className="ml-auto pt-2 text-xs text-gray-500 hover:text-red-600 disabled:opacity-50"
            >
              Remove
            </button>
          </div>
        );
      })}
      {addable.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {addable.map((method) => (
            <button
              key={method}
              type="button"
              disabled={disabled}
              onClick={() => onChange([...rows, { method, amountText: "", note: "" }])}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300"
            >
              + {METHOD_NAMES[method]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
