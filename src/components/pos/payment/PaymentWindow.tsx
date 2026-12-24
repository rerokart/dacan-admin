"use client";

import React, { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/modal";
import MoneyFigure from "@/components/pos/counter/MoneyFigure";
import { usePosShortcuts } from "@/components/pos/counter/usePosShortcuts";
import {
  addPaymentRow,
  paymentProgressText,
  saleBlockReason,
  withExchangeCredit,
  type PaymentRow,
} from "./paymentMath";
import { draftFromRow, METHOD_LABELS, rowProblem, rowsFromDrafts, type PaymentDraft, type SaleMethod } from "./paymentDraft";
import { PAY_KEY_CAPS, paymentKeyMethod, paymentKeyStep } from "./paymentKeys";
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

const METHODS: SaleMethod[] = ["cash", "upi", "card"];

/** A key cap on a light surface (method buttons, Back). */
const capClass =
  "inline-flex h-6 min-w-7 shrink-0 items-center justify-center rounded border px-1.5 font-numeral text-[13px] font-semibold leading-none tracking-wide tabular-nums";

/**
 * Split payment and change calculator. Cash, UPI and Card add one row each, filled with what is
 * still to pay; Complete Sale is on only when saleBlockReason gives no reason. No corner ×: Back
 * (or Esc) closes it, and neither works while the sale is saving.
 */
export default function PaymentWindow(props: PaymentWindowProps) {
  const { isOpen, onClose, submitting } = props;
  if (!isOpen) return null;
  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? () => {} : onClose}
      showCloseButton={false}
      className="m-4 max-w-lg overflow-hidden rounded-xl!"
    >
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

  // The box C / U / K put the cursor in: cash's Received, the others' Amount.
  const cashBoxRef = useRef<HTMLInputElement>(null);
  const upiBoxRef = useRef<HTMLInputElement>(null);
  const cardBoxRef = useRef<HTMLInputElement>(null);
  // A row just added takes the cursor once it is drawn.
  const [focusAsk, setFocusAsk] = useState<{ method: SaleMethod; seq: number } | null>(null);
  useEffect(() => {
    if (!focusAsk) return;
    const box = { cash: cashBoxRef, upi: upiBoxRef, card: cardBoxRef }[focusAsk.method].current;
    box?.focus();
    box?.select();
  }, [focusAsk]);

  const rows = withExchangeCredit(rowsFromDrafts(drafts), exchangeCredit);
  const creditRow = rows.find((row) => row.method === "credit_note");
  const blockState = { rows, total, buyerProblem, quoteFresh, online };
  const base = saleBlockReason(blockState);
  // Offline and a stale quote come first; then a box the server would refuse; then the rest.
  const reason = !online || !quoteFresh ? base : rowProblem(drafts) ?? base;

  const used = new Set(drafts.map((draft) => draft.method));

  const addRow = (method: SaleMethod) => {
    const next = addPaymentRow(rows, method, total);
    if (next === rows) return;
    setDrafts((prev) => [...prev, draftFromRow(next[next.length - 1])]);
  };
  /** A method button or C / U / K: add the row, or go to its box when it is already there. */
  const pickMethod = (method: SaleMethod) => {
    const step = paymentKeyStep(method, used, submitting);
    if (step === "add") addRow(method);
    if (step) setFocusAsk((prev) => ({ method, seq: (prev?.seq ?? 0) + 1 }));
  };
  const change = (index: number, patch: Partial<PaymentDraft>) =>
    setDrafts((prev) => prev.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)));
  const remove = (index: number) => setDrafts((prev) => prev.filter((_, i) => i !== index));

  // C / U / K (posShortcut leaves them alone in a reference box). Here, not in the counter page, so the
  // exchange on the Return screen gets them too.
  const byKey = (action: "payCash" | "payUpi" | "payCard") => () => {
    const method = paymentKeyMethod(action);
    if (method) pickMethod(method);
  };
  usePosShortcuts({ mode: "payment", handlers: { payCash: byKey("payCash"), payUpi: byKey("payUpi"), payCard: byKey("payCard") } });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason || submitting) return;
    onComplete(rows);
  };

  const blocked = !!reason || submitting;

  return (
    <form onSubmit={handleSubmit} className="bg-pos-paper text-pos-text" noValidate>
      <div className="flex items-end justify-between gap-4 bg-pos-ink px-6 pb-4 pt-5 text-pos-ink-text">
        <h3 className="pb-1.5 text-xs font-semibold uppercase leading-4 tracking-[0.14em] text-pos-ink-muted">Payment</h3>
        <MoneyFigure amount={total} format="short" className="text-[48px] font-bold leading-[48px] tracking-[-0.01em]" />
      </div>

      <div className="space-y-4 px-6 pb-6 pt-5">
        <div className="grid grid-cols-3 gap-2">
          {METHODS.map((method) => (
            <button
              key={method}
              type="button"
              onClick={() => pickMethod(method)}
              disabled={used.has(method)}
              aria-keyshortcuts={PAY_KEY_CAPS[method]}
              className="pos-focus-ring flex h-11 items-center justify-between gap-2 rounded-md border border-pos-rule bg-pos-paper pl-3 pr-2 text-sm font-medium text-pos-text transition-colors hover:border-pos-muted/60 hover:bg-pos-desk disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-pos-rule disabled:hover:bg-pos-paper"
            >
              <span>+ {METHOD_LABELS[method]}</span>
              <kbd aria-hidden="true" className={`${capClass} border-pos-muted/50 text-pos-muted`}>
                {PAY_KEY_CAPS[method]}
              </kbd>
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {creditRow && (
            <div className="flex items-center justify-between rounded-md border border-pos-rule bg-pos-desk px-3 py-2.5">
              <span className="text-sm font-semibold">Exchange credit</span>
              <MoneyFigure amount={creditRow.amount} format="short" className="text-[20px] font-semibold leading-6" />
            </div>
          )}
          {drafts.map((draft, index) =>
            draft.method === "cash" ? (
              <CashRow
                key="cash"
                draft={draft}
                autoFocus={index === 0}
                receivedRef={cashBoxRef}
                onChange={(patch) => change(index, patch)}
                onRemove={() => remove(index)}
              />
            ) : (
              <MethodRow
                key={draft.method}
                draft={draft}
                amountRef={draft.method === "upi" ? upiBoxRef : cardBoxRef}
                onChange={(patch) => change(index, patch)}
                onRemove={() => remove(index)}
              />
            )
          )}
        </div>

        <p className="text-sm font-medium text-pos-text" aria-live="polite">
          {paymentProgressText(rows, total)}
        </p>

        {/* Always mounted, so a new held scan is read out. */}
        <p
          role="status"
          className={heldNote ? "rounded-md bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300" : "sr-only"}
        >
          {heldNote ?? ""}
        </p>

        {error && (
          <p className="text-sm font-medium text-pos-error" role="alert">
            {error}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-keyshortcuts="Escape"
            className="pos-focus-ring flex h-14 flex-1 items-center justify-center gap-2.5 rounded-md border border-pos-rule bg-pos-paper text-sm font-medium text-pos-text transition-colors hover:bg-pos-desk disabled:opacity-50 short:h-12"
          >
            Back
            <kbd aria-hidden="true" className={`${capClass} border-pos-muted/50 text-pos-muted`}>
              Esc
            </kbd>
          </button>
          <button
            type="submit"
            disabled={blocked}
            aria-keyshortcuts="Enter"
            className={`pos-focus-ring flex h-14 flex-[2] items-center justify-center gap-3 rounded-md text-[18px] font-semibold transition-colors short:h-12 ${
              blocked
                ? "cursor-not-allowed bg-pos-charge-off text-pos-charge-off-text"
                : "bg-pos-charge text-white shadow-[inset_0_-2px_0_rgb(0_0_0/0.18)] hover:bg-pos-charge-hover active:shadow-none"
            }`}
          >
            {submitting ? "Saving…" : submitLabel}
            {!submitting && (
              <kbd aria-hidden="true" className={`${capClass} h-7 ${blocked ? "border-current/40" : "border-white/45"}`}>
                Enter
              </kbd>
            )}
          </button>
        </div>
        {reason && !submitting && <p className="text-[13px] leading-5 text-pos-muted">{reason}</p>}
      </div>
    </form>
  );
}
