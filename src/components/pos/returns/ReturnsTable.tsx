"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useDownloadReturnPdf, usePosReturn } from "@/hooks/usePosReturns";
import type { ReturnKind, ReturnListRow } from "@/services/posReturns.service";
import { ROUTES } from "@/utils/constants/NavigationRoutes";
import { formatIndiaDateTime } from "@/utils/indiaTime";
import CreditNotePrintSheet from "../print/CreditNotePrintSheet";
import { rupees } from "../print/billText";
import { getPrintChoice, setPrintChoice } from "../print/printChoice";
import type { PrintSize } from "../print/receiptCss";

const TH = "px-4 py-2.5 text-sm font-medium text-gray-500 dark:text-gray-400";
const TD = "px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300";
const LINK = "text-sm font-medium text-brand-600 hover:underline dark:text-brand-400";
const ACTION =
  "rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]";
const ACTION_CHOSEN =
  "rounded-lg bg-brand-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50";

const KIND_NAMES: Record<ReturnKind, string> = { refund: "Money back", exchange: "Exchange" };

/** The Sales page opens the bill window for `?bill=<id>`. */
const billHref = (orderId: string) => `${ROUTES.POS_SALES}?bill=${encodeURIComponent(orderId)}`;

interface ReturnsTableProps {
  returns: ReturnListRow[];
}

/**
 * The Returns list: one row per credit note, newest first, with links to the original bill and the
 * exchange bill. Reprint 80 mm / A4 loads the credit note, then prints it; Download PDF saves the
 * server's A4 PDF.
 */
export default function ReturnsTable({ returns }: ReturnsTableProps) {
  const [lastChoice, setLastChoice] = useState<PrintSize>(() => getPrintChoice());
  // The credit note asked for a reprint; it prints once loaded and clears when the print window closes.
  const [printJob, setPrintJob] = useState<{ id: string; size: PrintSize } | null>(null);
  const { data: note, error: loadError, isFetching } = usePosReturn(printJob?.id ?? null);
  const { mutate: downloadPdf, isPending: downloading, variables: downloadingRow } = useDownloadReturnPdf();

  const reprint = (id: string, size: PrintSize) => {
    setPrintChoice(size);
    setLastChoice(size);
    setPrintJob({ id, size });
  };

  const readyToPrint = printJob && note && note.id === printJob.id ? note : null;
  const loadingId = printJob && !readyToPrint && isFetching ? printJob.id : null;

  return (
    <>
      {printJob && loadError && !readyToPrint && (
        <p className="border-b border-gray-200 px-4 py-3 text-sm text-red-600 dark:border-gray-800">
          {loadError.message || "Couldn't load the credit note. Try again."}
        </p>
      )}
      <Table>
        <TableHeader className="border-b border-gray-200 dark:border-gray-800">
          <TableRow>
            <TableCell isHeader className={`${TH} text-left`}>Credit note No.</TableCell>
            <TableCell isHeader className={`${TH} text-left`}>Date</TableCell>
            <TableCell isHeader className={`${TH} text-left`}>Original bill</TableCell>
            <TableCell isHeader className={`${TH} text-left`}>Customer</TableCell>
            <TableCell isHeader className={`${TH} text-left`}>Kind</TableCell>
            <TableCell isHeader className={`${TH} text-right`}>Value</TableCell>
            <TableCell isHeader className={`${TH} text-left`}>Exchange bill</TableCell>
            <TableCell isHeader className={`${TH} text-left`}>Actions</TableCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {returns.map((row) => {
            const customerName = row.customer?.full_name?.trim() || null;
            const loading = loadingId === row.id;
            const downloadingThis = downloading && downloadingRow?.id === row.id;
            return (
              <TableRow key={row.id} className="border-b border-gray-100 dark:border-gray-800">
                <TableCell className={`${TD} whitespace-nowrap font-medium text-gray-900 dark:text-white`}>
                  {row.credit_note_number}
                </TableCell>
                <TableCell className={`${TD} whitespace-nowrap`}>{formatIndiaDateTime(row.created_at)}</TableCell>
                <TableCell className={`${TD} whitespace-nowrap`}>
                  {row.order_id ? (
                    <Link href={billHref(row.order_id)} className={LINK}>
                      {row.invoice_number ?? "Open bill"}
                    </Link>
                  ) : (
                    "-"
                  )}
                </TableCell>
                <TableCell className={TD}>
                  {row.customer ? (
                    <>
                      <p>{customerName ?? "-"}</p>
                      {row.customer.mobile && <p className="text-xs text-gray-500">{row.customer.mobile}</p>}
                    </>
                  ) : (
                    <span className="text-gray-500">Walk-in</span>
                  )}
                </TableCell>
                <TableCell className={TD}>{KIND_NAMES[row.kind] ?? row.kind}</TableCell>
                <TableCell className={`${TD} whitespace-nowrap text-right font-medium text-gray-900 dark:text-white`}>
                  {rupees(row.total)}
                </TableCell>
                <TableCell className={`${TD} whitespace-nowrap`}>
                  {row.exchange_order_id ? (
                    <Link href={billHref(row.exchange_order_id)} className={LINK}>
                      {row.exchange_invoice_number ?? "Open bill"}
                    </Link>
                  ) : (
                    "-"
                  )}
                </TableCell>
                <TableCell className="px-4 py-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {(["80mm", "a4"] as PrintSize[]).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => reprint(row.id, size)}
                        disabled={loading}
                        className={size === lastChoice ? ACTION_CHOSEN : ACTION}
                      >
                        {loading && printJob?.size === size ? "Loading…" : size === "a4" ? "Reprint A4" : "Reprint 80 mm"}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => downloadPdf({ id: row.id, number: row.credit_note_number })}
                      disabled={downloadingThis}
                      className={ACTION}
                    >
                      {downloadingThis ? "Downloading…" : "Download PDF"}
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {readyToPrint && printJob && (
        <CreditNotePrintSheet
          key={`${printJob.id}-${printJob.size}`}
          note={readyToPrint}
          size={printJob.size}
          onDone={() => setPrintJob(null)}
        />
      )}
    </>
  );
}
