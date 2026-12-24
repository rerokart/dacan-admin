"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { addPaymentRow, formatRupeesShort, paymentSummary, saleBlockReason, type PaymentRow } from "./paymentMath";
import { draftFromRow, METHOD_LABELS, rowProblem, rowsFromDrafts, type PaymentDraft, type SaleMethod } from "./paymentDraft";
import CashRow from "./CashRow";
import MethodRow from "./MethodRow";

interface PaymentWindowProps {
  isOpen: boolean;
  onClose: () => void;
  /** The server-quoted total to pay */
  total: number;
  /** False while a newer quote is on its way (or the last one failed) */
  quoteFresh: boolean;
  online: boolean;
  /** The first buyer-details problem (firstBuyerProblem), or null */
  buyerProblem: string | null;
  submitting: boolean;
  /** The last attempt's message (the server's, or the no-answer text); cleared on the next attempt */
  error: string | null;
  /** Complete Sale: the rows as the maths reads them */
  onComplete: (rows: PaymentRow[]) => void;
}

/**
 * Split payment and change calculator. Cash, UPI and Card add one row each, filled with what is
 * still to pay; Complete Sale is on only when saleBlockReason gives no reason.
 */
export default function PaymentWindow(props: PaymentWindowProps) {
  const { isOpen, onClose, submitting } = props;
  if (!isOpen) return null;
  return (
    <Modal isOpen={isOpen} onClose={submitting ? () => {} : onClose} className="max-w-lg p-6 sm:p-8 m-4">
      <Body {...props} />
    </Modal>
  );
}

function Body({ onClose, total, quoteFresh, online, buyerProblem, submitting, error, onComplete }: PaymentWindowProps) {
  // Starts with one cash row for the whole total (most counter sales are cash).
  const [drafts, setDrafts] = useState<PaymentDraft[]>(() => addPaymentRow([], "cash", total).map(draftFromRow));

  const rows = rowsFromDrafts(drafts);
  const summary = paymentSummary(rows, total);
  const blockState = { rows, total, buyerProblem, quoteFresh, online };
  const base = saleBlockReason(blockState);
  // Offline and a stale quote come first; then a box the server would refuse; then the rest.
  const reason = !online || !quoteFresh ? base : rowProblem(drafts) ?? base;

  const addRow = (method: SaleMethod) => {
    const next = addPaymentRow(rows, method, total);
    if (next === rows) return;
    setDrafts((prev) => [...prev, draftFromRow(next[next.length - 1])]);
  };
  const change = (index: number, patch: Partial<PaymentDraft>) =>
    setDrafts((prev) => prev.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)));
  const remove = (index: number) => setDrafts((prev) => prev.filter((_, i) => i !== index));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason || submitting) return;
    onComplete(rows);
  };

  const used = new Set(drafts.map((draft) => draft.method));

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="flex items-baseline justify-between">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Payment</h3>
        <span className="text-xl font-bold text-gray-900 dark:text-white">{formatRupeesShort(total)}</span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(["cash", "upi", "card"] as SaleMethod[]).map((method) => (
          <button
            key={method}
            type="button"
            onClick={() => addRow(method)}
            disabled={used.has(method)}
            className="rounded-lg bg-gray-100 py-2 text-sm font-medium text-gray-800 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-gray-800 dark:text-gray-200"
          >
            + {METHOD_LABELS[method]}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {drafts.map((draft, index) =>
          draft.method === "cash" ? (
            <CashRow
              key="cash"
              draft={draft}
              autoFocus={index === 0}
              onChange={(patch) => change(index, patch)}
              onRemove={() => remove(index)}
            />
          ) : (
            <MethodRow
              key={draft.method}
              draft={draft}
              onChange={(patch) => change(index, patch)}
              onRemove={() => remove(index)}
            />
          )
        )}
      </div>

      <p className="text-sm font-medium text-gray-700 dark:text-gray-300" aria-live="polite">
        {summary.left > 0
          ? `${formatRupeesShort(summary.left)} left to pay`
          : `Paid ${formatRupeesShort(summary.paid)} of ${formatRupeesShort(total)}`}
      </p>

      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="flex-1 rounded-lg border border-gray-300 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300"
        >
          Back
        </button>
        <button
          type="submit"
          disabled={!!reason || submitting}
          className="flex-[2] rounded-xl bg-green-600 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Saving…" : "Complete Sale"}
        </button>
      </div>
      {reason && !submitting && <p className="text-sm text-gray-600 dark:text-gray-400">{reason}</p>}
    </form>
  );
}
