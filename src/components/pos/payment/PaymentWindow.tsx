"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/modal";
import {
  addPaymentRow,
  formatRupeesShort,
  paymentProgressText,
  saleBlockReason,
  withExchangeCredit,
  type PaymentRow,
} from "./paymentMath";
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
  /** Complete Sale: the rows as the maths reads them (with the exchange credit row first, if any) */
  onComplete: (rows: PaymentRow[]) => void;
  /**
   * Exchange bill: the credit note's value, shown as a fixed "Exchange credit" row that can't be
   * removed and counts as paid; the customer pays the rest. Left out for a normal sale.
   */
  exchangeCredit?: number;
  /** The button's text (default "Complete Sale") */
  submitLabel?: string;
  /**
   * Scans that arrived while this window is open ("Scanned {code}. It goes on the next bill."). The
   * counter's scan capture swallows a burst's Enter before it reaches this form, so a scan never
   * completes the sale; this line says where the scan went.
   */
  heldNote?: string | null;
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

function Body({
  onClose,
  total,
  quoteFresh,
  online,
  buyerProblem,
  submitting,
  error,
  onComplete,
  exchangeCredit,
  submitLabel = "Complete Sale",
  heldNote,
}: PaymentWindowProps) {
  // Starts with one cash row for what is left to pay (the whole total, or what the exchange credit
  // leaves): most counter sales are cash. The credit row itself is never a typed draft.
  const [drafts, setDrafts] = useState<PaymentDraft[]>(() =>
    addPaymentRow(withExchangeCredit([], exchangeCredit), "cash", total)
      .filter((row) => row.method !== "credit_note")
      .map(draftFromRow)
  );

  const rows = withExchangeCredit(rowsFromDrafts(drafts), exchangeCredit);
  const creditRow = rows.find((row) => row.method === "credit_note");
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
        {creditRow && (
          <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-gray-800 dark:bg-white/[0.03]">
            <span className="text-sm font-semibold text-gray-800 dark:text-white/90">Exchange credit</span>
            <span className="text-sm font-semibold text-gray-900 dark:text-white">{formatRupeesShort(creditRow.amount)}</span>
          </div>
        )}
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
        {paymentProgressText(rows, total)}
      </p>

      {/* Always mounted, so a new held scan is read out. */}
      <p role="status" className={heldNote ? "rounded-lg bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300" : "sr-only"}>
        {heldNote ?? ""}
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
          {submitting ? "Saving…" : submitLabel}
        </button>
      </div>
      {reason && !submitting && <p className="text-sm text-gray-600 dark:text-gray-400">{reason}</p>}
    </form>
  );
}
