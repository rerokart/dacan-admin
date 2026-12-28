"use client";

// Reports page: "Daily sales by payment method" for counter (POS) bills, India days, with the Excel
// downloads (daily sales, returns and credit notes, cancelled bills). The page is analytics.view.
import React, { useState } from "react";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useDownloadPosReport, usePosDailySales } from "@/hooks/usePosReports";
import type { DailySalesTotals } from "@/services/posReports.service";
import { formatCurrency } from "@/utils/helpers/helperfn";
import { formatIndiaDay } from "@/utils/indiaTime";
import {
  POS_REPORT_DOWNLOADS,
  defaultPosRange,
  posRangeProblem,
  type PosDateRange,
} from "./posReportRules";

type MoneyKey = Exclude<keyof DailySalesTotals, "bills" | "cancelled">;

const MONEY_COLUMNS: { key: MoneyKey; label: string; strong?: boolean }[] = [
  { key: "cash", label: "Cash" },
  { key: "upi", label: "UPI" },
  { key: "card", label: "Card" },
  { key: "exchange_credit", label: "Exchange credit" },
  { key: "refund_cash", label: "Cash refunds" },
  { key: "refund_upi", label: "UPI refunds" },
  { key: "refund_card", label: "Card refunds" },
  { key: "net_cash", label: "Net cash" },
  { key: "net_upi", label: "Net UPI" },
  { key: "net_card", label: "Net card" },
  { key: "net_total", label: "Net total", strong: true },
];

const HEAD = "px-4 py-2.5 text-sm font-medium text-gray-500 dark:text-gray-400 whitespace-nowrap";
const CELL = "px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300 whitespace-nowrap tabular-nums";

function TotalsCells({ row, strong }: { row: DailySalesTotals; strong?: boolean }) {
  const weight = strong ? "font-semibold text-gray-900 dark:text-white" : "";
  return (
    <>
      <TableCell className={`${CELL} ${weight} text-right`}>{row.bills}</TableCell>
      <TableCell className={`${CELL} ${weight} text-right`}>{row.cancelled}</TableCell>
      {MONEY_COLUMNS.map((col) => (
        <TableCell
          key={col.key}
          className={`${CELL} text-right ${strong || col.strong ? "font-semibold text-gray-900 dark:text-white" : ""}`}
        >
          {formatCurrency(row[col.key])}
        </TableCell>
      ))}
    </>
  );
}

export default function PosDailySales() {
  const [range, setRange] = useState<PosDateRange>(() => defaultPosRange());
  const problem = posRangeProblem(range.date_from, range.date_to);
  const { data, isLoading, isFetching, error } = usePosDailySales(range);
  const download = useDownloadPosReport();

  const setDate = (key: keyof PosDateRange, value: string) => setRange((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex flex-col gap-4 border-b border-gray-200 px-4 py-3 dark:border-gray-800 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Daily sales by payment method</h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {data?.note ?? "Counter (POS) sales only"}. Days are India time. Cash is after change.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <Label htmlFor="pos-report-from">From</Label>
            <Input
              id="pos-report-from"
              type="date"
              value={range.date_from}
              onChange={(e) => setDate("date_from", e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="pos-report-to">To</Label>
            <Input
              id="pos-report-to"
              type="date"
              value={range.date_to}
              onChange={(e) => setDate("date_to", e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 px-4 py-3 dark:border-gray-800">
        <span className="mr-1 text-sm text-gray-500 dark:text-gray-400">Excel:</span>
        {POS_REPORT_DOWNLOADS.map((report) => {
          const busy = download.isPending && download.variables?.key === report.key;
          return (
            <button
              key={report.key}
              type="button"
              disabled={problem !== null || download.isPending}
              onClick={() => download.mutate({ key: report.key, range })}
              className="rounded-lg border border-gray-300 min-h-8 px-3 py-1 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              {busy ? "Downloading…" : report.label}
            </button>
          );
        })}
      </div>

      {problem ? (
        <p className="px-4 py-6 text-sm text-red-500">{problem}</p>
      ) : isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent"></div>
        </div>
      ) : error && !data ? (
        <p className="px-4 py-6 text-sm text-red-500">{error.message || "Could not load the daily sales"}</p>
      ) : data ? (
        <div className={`overflow-x-auto ${isFetching ? "opacity-60" : ""}`}>
          <Table>
            <TableHeader className="border-b border-gray-200 dark:border-gray-800">
              <TableRow>
                <TableCell isHeader className={`${HEAD} text-left`}>
                  Day
                </TableCell>
                <TableCell isHeader className={`${HEAD} text-right`}>
                  Bills
                </TableCell>
                <TableCell isHeader className={`${HEAD} text-right`}>
                  Cancelled
                </TableCell>
                {MONEY_COLUMNS.map((col) => (
                  <TableCell key={col.key} isHeader className={`${HEAD} text-right`}>
                    {col.label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.days.map((day) => (
                <TableRow key={day.day} className="border-b border-gray-100 dark:border-gray-800">
                  <TableCell className={`${CELL} text-left`}>{formatIndiaDay(day.day)}</TableCell>
                  <TotalsCells row={day} />
                </TableRow>
              ))}
              {data.totals && (
                <TableRow className="bg-gray-50 dark:bg-white/[0.02]">
                  <TableCell className={`${CELL} text-left font-semibold text-gray-900 dark:text-white`}>
                    Total
                  </TableCell>
                  <TotalsCells row={data.totals} strong />
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </div>
  );
}
