// POS reports (backend `admin_pos_reports`, analytics.view): daily sales by payment method for the
// Reports screen, and the Excel files (daily sales, returns and credit notes, cancelled bills).
// Counter (POS) sales only; days are India days. Never any cost, purchase price, profit or margin.
import { defaultAxios } from "@/utils/axios/default.axios";
import { API_ROUTES } from "@/utils/axios/apiEndPoint";
import type { PosDateRange, PosReportKey } from "@/components/reports/posReportRules";

/** One India day's counter money. Cash is after change; refunds fall on the day of the return. */
export interface DailySalesTotals {
  /** Bills that are not cancelled */
  bills: number;
  /** Cancelled bills: counted, never summed */
  cancelled: number;
  cash: number;
  upi: number;
  card: number;
  /** Credit used on exchange bills (not money taken, so not in the net total) */
  exchange_credit: number;
  refund_cash: number;
  refund_upi: number;
  refund_card: number;
  net_cash: number;
  net_upi: number;
  net_card: number;
  /** net cash + net UPI + net card */
  net_total: number;
}

export interface DailySalesDay extends DailySalesTotals {
  /** "YYYY-MM-DD", India day */
  day: string;
}

export interface DailySalesReport {
  /** Every day of the range, oldest first, zero days included */
  days: DailySalesDay[];
  totals: DailySalesTotals;
  /** "Counter (POS) sales only" */
  note: string;
}

interface DailySalesApiResponse extends Partial<DailySalesReport> {
  status: number;
}

export const posReportsService = {
  /** Daily sales by payment method. 400 with the server's message for a bad or too long range. */
  getDailySales: async (range: PosDateRange): Promise<DailySalesReport> => {
    const response: DailySalesApiResponse = await defaultAxios.get(API_ROUTES.POS_REPORTS.DAILY_SALES, {
      params: { date_from: range.date_from, date_to: range.date_to },
    });
    return {
      days: response.days ?? [],
      totals: response.totals as DailySalesTotals,
      note: response.note ?? "Counter (POS) sales only",
    };
  },

  /** One POS report as an .xlsx Blob (both dates required). */
  downloadPosReport: async (key: PosReportKey, range: PosDateRange): Promise<Blob> => {
    const res = await defaultAxios.get(API_ROUTES.POS_REPORTS.FILE(key), {
      params: { date_from: range.date_from, date_to: range.date_to },
      responseType: "blob",
    });
    return res as unknown as Blob;
  },
};

export default posReportsService;
