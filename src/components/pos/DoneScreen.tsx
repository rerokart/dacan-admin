"use client";

import React, { useRef, useState } from "react";
import { Modal } from "@/components/ui/modal";
import type { OfflineOrderResponse } from "@/services/pos.service";
import BillPrintSheet from "./print/BillPrintSheet";
import { getPrintChoice, setPrintChoice } from "./print/printChoice";
import type { PrintSize } from "./print/receiptCss";
import MoneyFigure from "./counter/MoneyFigure";
import EmailBillModal from "./EmailBillModal";
import { NO_INTERNET_MESSAGE } from "./NoInternetBanner";

interface DoneScreenProps {
  /** The saved bill from the sale answer's `order` */
  bill: OfflineOrderResponse;
  online: boolean;
  onNoAnswer: () => void;
  /** Clears the cart, customer, buyer and sale key */
  onNewSale: () => void;
  /** Scans that arrived on this screen ("Scanned {code}. It goes on the next bill."); they go on after New sale */
  heldNote?: string | null;
}

const SIZES: { size: PrintSize; label: string }[] = [
  { size: "80mm", label: "Print 80 mm" },
  { size: "a4", label: "Print A4" },
];

/** A key cap on a button (drawn only; the button's name stays its words). */
const capClass =
  "inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded border px-1.5 font-numeral text-[13px] font-semibold leading-none tracking-wide";

/**
 * After a sale: the invoice number, "Return ₹X" when change was given, Print 80 mm / Print A4 (the
 * last choice highlighted and focused, so Enter prints it), Email bill and New sale. N or F2 starts the
 * new sale (the counter page's keyboard map); after printing the cursor moves to New sale, so Enter,
 * Enter prints and then starts the next bill.
 */
export default function DoneScreen({ bill, online, onNoAnswer, onNewSale, heldNote }: DoneScreenProps) {
  // Read once when the screen opens (the screen is mounted only after a sale, in the browser).
  const [lastChoice, setLastChoice] = useState<PrintSize>(() => getPrintChoice());
  const [printing, setPrinting] = useState<PrintSize | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const newSaleRef = useRef<HTMLButtonElement>(null);

  const number = bill.invoice_number || bill.order_number;
  const change = Number(bill.change_given ?? bill.change_amount ?? 0);
  const total = Number(bill.totals?.total_amount ?? bill.total_amount ?? 0);

  const print = (size: PrintSize) => {
    setPrintChoice(size);
    setLastChoice(size);
    setPrinting(size);
  };

  return (
    <>
      <Modal isOpen onClose={() => {}} showCloseButton={false} className="m-4 max-w-sm overflow-hidden rounded-xl!">
        <div className="space-y-4 bg-pos-paper p-6 text-center text-pos-text">
          <p className="text-sm font-semibold text-success-700 dark:text-success-400">Sale complete</p>
          <div>
            <p className="text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-pos-muted">
              {bill.invoice_number ? "Invoice No." : "Order No."}
            </p>
            <p className="mt-1 break-all font-numeral text-[32px] font-semibold leading-9 tracking-[0.01em] tabular-nums">{number}</p>
            <p className="mt-1 flex items-baseline justify-center gap-1.5 text-sm text-pos-muted">
              Total <MoneyFigure amount={total} format="short" className="text-[18px] font-semibold leading-6 text-pos-text" />
            </p>
          </div>
          {change > 0 && (
            <p className="flex items-baseline justify-center gap-2.5 rounded-md border border-success-200 bg-success-50 py-3 text-success-700 dark:border-success-500/25 dark:bg-success-500/10 dark:text-success-400">
              <span className="text-lg font-semibold">Return</span>{" "}
              <MoneyFigure amount={change} format="short" className="text-[48px] font-bold leading-[52px]" />
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            {SIZES.map(({ size, label }) => {
              const isLast = size === lastChoice;
              return (
                <button
                  key={size}
                  type="button"
                  autoFocus={isLast}
                  onClick={() => print(size)}
                  aria-keyshortcuts={isLast ? "Enter" : undefined}
                  className={`pos-focus-ring flex h-12 items-center justify-center gap-2 rounded-md text-sm font-semibold transition-colors ${
                    isLast
                      ? "bg-brand-500 text-white hover:bg-brand-600"
                      : "border border-pos-rule bg-pos-paper text-pos-text hover:bg-pos-desk"
                  }`}
                >
                  {label}
                  {isLast && (
                    <kbd aria-hidden="true" className={`${capClass} border-current/45 font-outfit text-[14px]`}>
                      ⏎
                    </kbd>
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setEmailOpen(true)}
            disabled={!online}
            className="pos-focus-ring h-10 w-full rounded-md border border-pos-rule bg-pos-paper text-sm font-medium text-pos-text transition-colors hover:bg-pos-desk disabled:opacity-50"
          >
            Email bill
          </button>
          {!online && <p className="text-xs text-pos-error">{NO_INTERNET_MESSAGE}</p>}
          {/* Always mounted, so a new held scan is read out. */}
          <p
            role="status"
            className={heldNote ? "rounded-md bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-400" : "sr-only"}
          >
            {heldNote ?? ""}
          </p>
          <button
            ref={newSaleRef}
            type="button"
            onClick={onNewSale}
            aria-keyshortcuts="N F2"
            className="pos-focus-ring flex h-14 w-full items-center justify-center gap-3 rounded-md bg-pos-charge text-[18px] font-semibold text-white shadow-[inset_0_-2px_0_rgb(0_0_0/0.18)] transition-colors hover:bg-pos-charge-hover active:shadow-none"
          >
            New sale
            <kbd aria-hidden="true" className={`${capClass} h-7 border-white/45`}>
              N
            </kbd>
          </button>
        </div>
      </Modal>
      <EmailBillModal
        isOpen={emailOpen}
        onClose={() => setEmailOpen(false)}
        billId={bill.id}
        billNumber={number}
        customer={bill.customer}
        online={online}
        onNoAnswer={onNoAnswer}
      />
      {printing && (
        <BillPrintSheet
          bill={bill}
          size={printing}
          onDone={() => {
            setPrinting(null);
            // Print, then Enter again for the next bill.
            newSaleRef.current?.focus();
          }}
        />
      )}
    </>
  );
}
