import { defaultAxios } from "@/utils/axios/default.axios";
import { API_ROUTES } from "@/utils/axios/apiEndPoint";
import { toSalesAnalytics, type SalesAnalytics, type SalesReportResponse } from "@/utils/salesReport";

// Types
export interface AnalyticsDashboard {
  orders: {
    today: number;
    week: number;
    month: number;
    total: number;
  };
  revenue: {
    today: number;
    week: number;
    month: number;
    total: number;
  };
  total_users: number;
  total_products: number;
  low_stock_count: number;
  pending_orders: number;
  orders_change: number;
  revenue_change: number;
  users_change: number;
}

// GET /admin/analytics/sales: the backend's shape and the page's shape live in
// utils/salesReport.ts (toSalesAnalytics maps one to the other).
export type { SalesAnalytics, SalesByCategory, SalesPeriod, TopProduct } from "@/utils/salesReport";

export interface SalesFilters {
  start_date: string;
  end_date: string;
  group_by?: "day" | "week" | "month";
}

// Service
export const analyticsService = {
  getDashboard: async (): Promise<AnalyticsDashboard> => {
    return defaultAxios.get(API_ROUTES.ANALYTICS.DASHBOARD);
  },

  getSalesAnalytics: async (filters: SalesFilters): Promise<SalesAnalytics> => {
    const params = new URLSearchParams();
    params.append("start_date", filters.start_date);
    params.append("end_date", filters.end_date);
    if (filters.group_by) params.append("group_by", filters.group_by);
    const raw: SalesReportResponse = await defaultAxios.get(
      `${API_ROUTES.ANALYTICS.SALES}?${params.toString()}`,
    );
    return toSalesAnalytics(raw, filters.group_by ?? "day");
  },
};

// Re-export shared helpers
export { formatCurrency } from "@/utils/helpers/helperfn";

export const formatNumber = (num: number): string => {
  return new Intl.NumberFormat("en-IN").format(num);
};

export const formatPercentage = (num: number): string => {
  return `${num >= 0 ? "+" : ""}${num.toFixed(1)}%`;
};

export const getDateRangePresets = () => {
  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const startOfYear = new Date(today.getFullYear(), 0, 1);

  return {
    today: {
      start: today.toISOString().split("T")[0],
      end: today.toISOString().split("T")[0],
    },
    week: {
      start: startOfWeek.toISOString().split("T")[0],
      end: today.toISOString().split("T")[0],
    },
    month: {
      start: startOfMonth.toISOString().split("T")[0],
      end: today.toISOString().split("T")[0],
    },
    year: {
      start: startOfYear.toISOString().split("T")[0],
      end: today.toISOString().split("T")[0],
    },
  };
};

export default analyticsService;
