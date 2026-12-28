"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/ui/modal";
import { usePermissions } from "@/context/AuthContext";
import { useDownloadBillPdf, usePosBill } from "@/hooks/usePosBills";
import { ROUTES } from "@/utils/constants/NavigationRoutes";
import BillViewA4 from "../print/BillViewA4";
import BillPrintSheet from "../print/BillPrintSheet";
import { getPrintChoice, setPrintChoice } from "../print/printChoice";
import type { PrintSize } from "../print/receiptCss";
import { dayText, rupees } from "../print/billText";
import EmailBillModal from "../EmailBillModal";
import { isNoAnswer } from "../saleKey";
import { NO_INTERNET_MESSAGE } from "../NoInternetBanner";
import CancelBillModal from "./CancelBillModal";
import { billActions } from "./billActions";

interface BillWindowProps {
  /** The open bill; null closes the window */
  billId: string | null;
  onClose: () => void;
  online: boolean;
  /** A request got no answer (pauses the page's actions) */
  onNoAnswer: () => void;
}

const SECONDARY =
  "rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800";

/**
 * One bill from the Sales list: the bill as on A4, then Reprint 80 mm / A4, Download PDF, Email bill,
 * Cancel bill and Make return, each only as billActions allows.
 */
export default function BillWindow({ billId, onClose, online, onNoAnswer }: BillWindowProps) {
  if (!billId) return null;
  return (
    <Modal isOpen onClose={onClose} className="m-4 max-h-[92vh] w-full max-w-4xl overflow-y-auto p-4">
      {/* Keyed by bill, so a different bill starts with fresh window state. */}
      <Body key={billId} billId={billId} online={online} onNoAnswer={onNoAnswer} />
    </Modal>
  );
}

function Body({ billId, online, onNoAnswer }: Omit<BillWindowProps, "billId" | "onClose"> & { billId: string }) {
  const { can } = usePermissions();
  const { data: bill, isLoading, error } = usePosBill(billId);
  const { mutate: downloadPdf, isPending: downloading } = useDownloadBillPdf();
  const [lastChoice, setLastChoice] = useState<PrintSize>(() => getPrintChoice());
  const [printing, setPrinting] = useState<PrintSize | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }
  if (!bill && !error) {
    // The query waits (paused) while the browser is offline.
    return <p className="py-16 text-center text-sm text-red-600">{NO_INTERNET_MESSAGE}</p>;
  }
  if (error || !bill) {
    const message = error && isNoAnswer(error) ? "No answer from the server. Check the connection and try again." : error?.message;
    return <p className="py-16 text-center text-sm text-red-600">{message || "Bill not found"}</p>;
  }

  const number = bill.invoice_number ?? bill.order_number;
  const actions = billActions(bill, can, online);

  const print = (size: PrintSize) => {
    setPrintChoice(size);
    setLastChoice(size);
    setPrinting(size);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
          {bill.invoice_number ? "Bill" : "Order"} {number}
          {bill.status === "cancelled" && (
            <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-600 dark:bg-red-500/10">
              Cancelled
            </span>
          )}
        </h3>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["80mm", "a4"] as PrintSize[]).map((size) => (
          <button
            key={size}
            type="button"
            onClick={() => print(size)}
            className={
              size === lastChoice
                ? "rounded-lg bg-brand-500 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                : SECONDARY
            }
          >
            {size === "a4" ? "Reprint A4" : "Reprint 80 mm"}
          </button>
        ))}
        <button
          type="button"
          onClick={() => downloadPdf({ id: bill.id, number })}
          disabled={downloading}
          className={SECONDARY}
        >
          {downloading ? "Downloading…" : "Download PDF"}
        </button>
        {can("pos.create") && bill.status !== "cancelled" && (
          <button type="button" onClick={() => setEmailOpen(true)} disabled={!actions.email} className={SECONDARY}>
            Email bill
          </button>
        )}
        {actions.makeReturn && (
          <Link
            href={`${ROUTES.POS_RETURNS_NEW}?bill=${encodeURIComponent(bill.id)}`}
            className="rounded-lg border border-brand-500 px-3 py-2 text-sm font-medium text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10"
          >
            Make return
          </Link>
        )}
        {can("pos.cancel") && bill.status !== "cancelled" && (
          <button
            type="button"
            onClick={() => setCancelOpen(true)}
            disabled={!actions.cancel}
            className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-500/40 dark:hover:bg-red-500/10"
          >
            Cancel bill
          </button>
        )}
      </div>
      {actions.cancelNote && <p className="text-xs text-gray-500 dark:text-gray-400">{actions.cancelNote}</p>}
      {!online && <p className="text-xs text-red-600">{NO_INTERNET_MESSAGE}</p>}

      {bill.returns.length > 0 && (
        <div className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm dark:border-gray-800">
          <p className="mb-1 font-medium text-gray-800 dark:text-white/90">Returns</p>
          <ul className="space-y-0.5 text-gray-600 dark:text-gray-400">
            {bill.returns.map((note) => (
              <li key={note.id}>
                {note.credit_note_number} · {dayText(note.date)} · {rupees(note.value)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* The bill on screen as it prints on A4, from the bill's own copies. */}
      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
        <div
          className="min-w-160 p-6"
          style={{ background: "#fff", color: "#000", fontFamily: "Arial, Helvetica, sans-serif", fontSize: "10pt", lineHeight: 1.3 }}
        >
          <BillViewA4 bill={bill} />
        </div>
      </div>

      <EmailBillModal
        isOpen={emailOpen}
        onClose={() => setEmailOpen(false)}
        billId={bill.id}
        billNumber={number}
        customer={bill.customer}
        online={online}
        onNoAnswer={onNoAnswer}
      />
      <CancelBillModal
        isOpen={cancelOpen}
        onClose={() => setCancelOpen(false)}
        billId={bill.id}
        billNumber={number}
        online={online}
        onNoAnswer={onNoAnswer}
      />
      {printing && <BillPrintSheet bill={bill} size={printing} onDone={() => setPrinting(null)} />}
    </div>
  );
}
