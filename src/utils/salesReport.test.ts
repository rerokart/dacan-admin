// Run: pnpm test
// QA 2026-12-24 ISSUE-001: Reports crashed ("reading 'toFixed'") because the page
// read the template's field names, not what GET /admin/analytics/sales sends.
import test from "node:test";
import assert from "node:assert/strict";
import { periodLabel, toSalesAnalytics, type SalesReportResponse } from "./salesReport";

const raw: SalesReportResponse = {
  summary: {
    total_orders: 4,
    total_revenue: 1306.3,
    average_order_value: 326.58,
    start_date: "2026-12-01",
    end_date: "2026-12-24",
  },
  revenue_by_period: [
    { period: "2026-12-22", revenue: 0, orders: 0 },
    { period: "2026-12-24", revenue: 1306.3, orders: 4 },
  ],
  sales_by_category: [
    { category: "QA-Sub", revenue: 750, quantity: 3 },
    { category: "Hinges", revenue: 250, quantity: 2.5 },
  ],
  top_products: [
    { name: "QA-Hinge", revenue: 750, quantity: 3 },
    { name: "QA-Wire", revenue: 250, quantity: 2.5 },
  ],
};

test("maps the summary and keeps no made-up change figures", () => {
  const view = toSalesAnalytics(raw, "day");
  assert.deepEqual(view.summary, { total_revenue: 1306.3, total_orders: 4, average_order_value: 326.58 });
});

test("periods get a label by grouping", () => {
  const view = toSalesAnalytics(raw, "day");
  assert.deepEqual(view.sales_by_period.map((p) => [p.label, p.revenue, p.orders]), [
    ["22 Dec", 0, 0],
    ["24 Dec", 1306.3, 4],
  ]);
  assert.equal(periodLabel("2026-12", "month"), "Dec 2026");
  assert.equal(periodLabel("2026-12-21", "week"), "21 Dec");
  assert.equal(periodLabel("not a date", "day"), "not a date");
});

test("categories carry their share of revenue", () => {
  const view = toSalesAnalytics(raw, "day");
  assert.deepEqual(view.sales_by_category, [
    { category_name: "QA-Sub", revenue: 750, quantity: 3, percentage: 75 },
    { category_name: "Hinges", revenue: 250, quantity: 2.5, percentage: 25 },
  ]);
});

test("no revenue gives 0% instead of NaN", () => {
  const view = toSalesAnalytics(
    { ...raw, sales_by_category: [{ category: "Empty", revenue: 0, quantity: 0 }] },
    "day",
  );
  assert.equal(view.sales_by_category[0].percentage, 0);
});

test("top products use the sent name and decimal quantity", () => {
  const view = toSalesAnalytics(raw, "day");
  assert.deepEqual(view.top_products, [
    { product_name: "QA-Hinge", quantity_sold: 3, revenue: 750 },
    { product_name: "QA-Wire", quantity_sold: 2.5, revenue: 250 },
  ]);
});

test("missing lists and text numbers are safe", () => {
  const view = toSalesAnalytics(
    { summary: { total_orders: "2" as unknown as number, total_revenue: "10.5" as unknown as number,
      average_order_value: 5.25, start_date: "", end_date: "" } } as SalesReportResponse,
    "month",
  );
  assert.equal(view.summary.total_orders, 2);
  assert.equal(view.summary.total_revenue, 10.5);
  assert.deepEqual(view.sales_by_period, []);
  assert.deepEqual(view.sales_by_category, []);
  assert.deepEqual(view.top_products, []);
});
