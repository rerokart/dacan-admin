"use client";

import React from "react";
import type { BillLine } from "@/services/posBills.service";
import type { ReturnCondition } from "@/services/posReturns.service";
import { formatQuantity, isLooseUnit, shortUnit } from "@/utils/quantity";
import { returnableQuantity } from "./returnMath";

/** What staff typed for one bill line. */
export interface LineDraft {
  text: string;
  condition: ReturnCondition | null;
}

interface ReturnLinesProps {
  lines: BillLine[];
  drafts: Record<string, LineDraft>;
  /** The quantity box's message per line (checkReturnQuantity) */
  errors: Record<string, string>;
  onChange: (orderItemId: string, draft: LineDraft) => void;
  disabled?: boolean;
}

const CONDITIONS: { value: ReturnCondition; label: string }[] = [
  { value: "good", label: "Good" },
  { value: "damaged", label: "Damaged" },
];

/**
 * The bill's lines: bought, already returned, can return, a quantity box (decimals for loose units)
 * and Good / Damaged. A non-returnable line is greyed with "No return" and can't be picked, whatever
 * the window or an override says.
 */
export default function ReturnLines({ lines, drafts, errors, onChange, disabled = false }: ReturnLinesProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="bg-gray-50 text-left text-xs font-medium text-gray-500 dark:bg-white/[0.03] dark:text-gray-400">
          <tr>
            <th className="px-4 py-2">Item</th>
            <th className="px-3 py-2 text-right">Bought</th>
            <th className="px-3 py-2 text-right">Returned</th>
            <th className="px-3 py-2 text-right">Can return</th>
            <th className="px-3 py-2">Return</th>
            <th className="px-3 py-2">Condition</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {lines.map((line) => {
            const unit = line.unit_of_measure;
            const left = returnableQuantity(line);
            const draft = drafts[line.order_item_id] ?? { text: "", condition: null };
            const error = errors[line.order_item_id];
            const name = line.variant_name ? `${line.product_name} (${line.variant_name})` : line.product_name;
            if (!line.is_returnable) {
              return (
                <tr key={line.order_item_id} className="bg-gray-50 text-gray-400 dark:bg-white/[0.02] dark:text-gray-500">
                  <td className="px-4 py-2.5">
                    {name}
                    <span className="ml-2 rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                      No return
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">{formatQuantity(line.quantity, unit)}</td>
                  <td className="px-3 py-2.5 text-right">{formatQuantity(line.returned_quantity ?? 0, unit)}</td>
                  <td className="px-3 py-2.5 text-right">0</td>
                  <td className="px-3 py-2.5" colSpan={2}>
                    —
                  </td>
                </tr>
              );
            }
            const nothingLeft = left <= 0;
            return (
              <tr key={line.order_item_id} className="text-gray-700 dark:text-gray-300">
                <td className="px-4 py-2.5 font-medium text-gray-800 dark:text-white/90">{name}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatQuantity(line.quantity, unit)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatQuantity(line.returned_quantity ?? 0, unit)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatQuantity(left, unit)}</td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      aria-label={`Quantity to return of ${name}`}
                      inputMode={isLooseUnit(unit) ? "decimal" : "numeric"}
                      value={draft.text}
                      disabled={disabled || nothingLeft}
                      placeholder="0"
                      onChange={(e) => onChange(line.order_item_id, { ...draft, text: e.target.value })}
                      className={`h-9 w-24 rounded-lg border px-2 text-right text-sm tabular-nums disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-900 dark:text-white/90 ${
                        error ? "border-error-500" : "border-gray-300 dark:border-gray-700"
                      }`}
                    />
                    {isLooseUnit(unit) && <span className="text-xs text-gray-500">{shortUnit(unit)}</span>}
                  </div>
                  {error && <p className="mt-1 text-xs text-error-500">{error}</p>}
                </td>
                <td className="px-3 py-2.5">
                  <div className="inline-flex overflow-hidden rounded-lg border border-gray-300 dark:border-gray-700" role="group">
                    {CONDITIONS.map(({ value, label }) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={draft.condition === value}
                        disabled={disabled || nothingLeft}
                        onClick={() => onChange(line.order_item_id, { ...draft, condition: value })}
                        className={`px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
                          draft.condition === value
                            ? value === "good"
                              ? "bg-green-600 text-white"
                              : "bg-amber-600 text-white"
                            : "text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
