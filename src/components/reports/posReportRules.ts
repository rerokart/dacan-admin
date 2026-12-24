// POS reports on the Reports page: the default India-month range, the range checks (as the server's
// `reports/dates.day_range` with 366 days) and the Excel downloads. Pure: no React (node test loads it).
import { indiaToday } from "@/utils/indiaTime";

export type PosReportKey = "daily-sales" | "returns" | "cancelled-bills";

export const POS_REPORT_DOWNLOADS: { key: PosReportKey; label: string }[] = [
  { key: "daily-sales", label: "Daily sales" },
  { key: "returns", label: "Returns and credit notes" },
  { key: "cancelled-bills", label: "Cancelled bills" },
];

export const POS_REPORT_MAX_DAYS = 366;

export interface PosDateRange {
  date_from: string;
  date_to: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** UTC midnight of a real "YYYY-MM-DD" day, or null. */
function dayValue(day: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day ?? "");
  if (!match) return null;
  const [year, month, date] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const value = Date.UTC(year, month - 1, date);
  const back = new Date(value);
  if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1 || back.getUTCDate() !== date) return null;
  return value;
}

/** "2026-12-24" → "2026-12-01"; "" for anything else. */
export function monthStart(day: string): string {
  return dayValue(day) === null ? "" : `${day.slice(0, 8)}01`;
}

/** First day of the current India month to India today. */
export function defaultPosRange(now: string | number | Date = new Date()): PosDateRange {
  const today = indiaToday(now);
  return { date_from: monthStart(today), date_to: today };
}

/** Why the range can't be asked for, or null. Both dates are needed (the Excel files need them). */
export function posRangeProblem(dateFrom: string, dateTo: string): string | null {
  const start = dayValue(dateFrom);
  const stop = dayValue(dateTo);
  if (start === null || stop === null) return "Choose a from date and a to date";
  if (stop < start) return "The to date must be on or after the from date";
  if (Math.round((stop - start) / DAY_MS) + 1 > POS_REPORT_MAX_DAYS) {
    return `Choose a date range of at most ${POS_REPORT_MAX_DAYS} days`;
  }
  return null;
}

/** "pos-returns-2026-12-01-to-2026-12-24.xlsx" */
export function posReportFileName(key: PosReportKey, dateFrom: string, dateTo: string): string {
  return `pos-${key}-${dateFrom}-to-${dateTo}.xlsx`;
}
