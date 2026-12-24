"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/modal";
import type { OfflineOrderResponse } from "@/services/pos.service";
import BillPrintSheet from "./print/BillPrintSheet";
import { getPrintChoice, setPrintChoice } from "./print/printChoice";
import type { PrintSize } from "./print/receiptCss";
import { formatRupeesShort } from "./payment/paymentMath";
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

/**
 * After a sale: the invoice number, "Return ₹X" when change was given, Print 80 mm / Print A4 (the
 * last choice highlighted and focused, so Enter prints it), Email bill and New sale.
 */
export default function DoneScreen({ bill, online, onNoAnswer, onNewSale, heldNote }: DoneScreenProps) {
  // Read once when the screen opens (the screen is mounted only after a sale, in the browser).
  const [lastChoice, setLastChoice] = useState<PrintSize>(() => getPrintChoice());
  const [printing, setPrinting] = useState<PrintSize | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);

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
      <Modal isOpen onClose={() => {}} showCloseButton={false} className="max-w-sm p-6 m-4">
        <div className="space-y-4 text-center">
          <p className="text-sm font-medium text-green-600">Sale complete</p>
          <div>
            <p className="text-xs text-gray-500">{bill.invoice_number ? "Invoice No." : "Order No."}</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{number}</p>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">Total {formatRupeesShort(total)}</p>
          </div>
          {change > 0 && (
            <p className="rounded-xl bg-green-50 py-3 text-3xl font-bold text-green-700 dark:bg-green-500/10 dark:text-green-400">
              Return {formatRupeesShort(change)}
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
                  className={`rounded-lg py-3 text-sm font-semibold ${
                    isLast
                      ? "bg-brand-500 text-white hover:bg-brand-600"
                      : "border border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setEmailOpen(true)}
            disabled={!online}
            className="w-full rounded-lg border border-gray-300 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300"
          >
            Email bill
          </button>
          {!online && <p className="text-xs text-red-600">{NO_INTERNET_MESSAGE}</p>}
          {/* Always mounted, so a new held scan is read out. */}
          <p role="status" className={heldNote ? "rounded-lg bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300" : "sr-only"}>
            {heldNote ?? ""}
          </p>
          <button
            type="button"
            onClick={onNewSale}
            className="w-full rounded-lg bg-green-600 py-3 text-sm font-semibold text-white hover:bg-green-700"
          >
            New sale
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
      {printing && <BillPrintSheet bill={bill} size={printing} onDone={() => setPrinting(null)} />}
    </>
  );
}
