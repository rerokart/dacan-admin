// GET /admin/analytics/sales as the backend sends it, and the shape the
// Reports page draws. QA 2026-12-24 ISSUE-001: the page read the template's
// field names (percentage, category_name, product_id …), which the backend
// never sent, and crashed as soon as a category had sales.

export type SalesGroupBy = "day" | "week" | "month";

export interface SalesReportResponse {
  summary: {
    total_orders: number;
    total_revenue: number;
    average_order_value: number;
    start_date: string;
    end_date: string;
  };
  revenue_by_period?: { period: string; revenue: number; orders: number }[];
  sales_by_category?: { category: string; revenue: number; quantity: number }[];
  top_products?: { name: string; revenue: number; quantity: number }[];
}

export interface SalesPeriod {
  period: string;
  label: string;
  revenue: number;
  orders: number;
}

export interface SalesByCategory {
  category_name: string;
  revenue: number;
  quantity: number;
  /** share of the listed categories' revenue, 0 to 100 */
  percentage: number;
}

export interface TopProduct {
  product_name: string;
  quantity_sold: number;
  revenue: number;
}

export interface SalesAnalytics {
  summary: {
    total_revenue: number;
    total_orders: number;
    average_order_value: number;
  };
  sales_by_period: SalesPeriod[];
  sales_by_category: SalesByCategory[];
  top_products: TopProduct[];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const num = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/** "2026-12-24" -> "24 Dec" (day and week start), "2026-12" -> "Dec 2026" (month). */
export function periodLabel(period: string, groupBy: SalesGroupBy): string {
  const [year, month, day] = period.split("-").map(Number);
  if (!year || !month || month > 12) return period;
  if (groupBy === "month" || !day) return `${MONTHS[month - 1]} ${year}`;
  return `${day} ${MONTHS[month - 1]}`;
}

export function toSalesAnalytics(raw: SalesReportResponse, groupBy: SalesGroupBy): SalesAnalytics {
  const categories = raw.sales_by_category ?? [];
  const categoryTotal = categories.reduce((sum, c) => sum + num(c.revenue), 0);
  return {
    summary: {
      total_revenue: num(raw.summary?.total_revenue),
      total_orders: num(raw.summary?.total_orders),
      average_order_value: num(raw.summary?.average_order_value),
    },
    sales_by_period: (raw.revenue_by_period ?? []).map((p) => ({
      period: p.period,
      label: periodLabel(p.period, groupBy),
      revenue: num(p.revenue),
      orders: num(p.orders),
    })),
    sales_by_category: categories.map((c) => ({
      category_name: c.category,
      revenue: num(c.revenue),
      quantity: num(c.quantity),
      percentage: categoryTotal > 0 ? (num(c.revenue) / categoryTotal) * 100 : 0,
    })),
    top_products: (raw.top_products ?? []).map((p) => ({
      product_name: p.name,
      quantity_sold: num(p.quantity),
      revenue: num(p.revenue),
    })),
  };
}
