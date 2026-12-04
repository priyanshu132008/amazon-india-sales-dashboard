import { describe, it, expect } from "vitest";
import salesData from "@/data/salesData.json";
import { DEFAULT_FILTERS, filterOrders } from "@/lib/analytics";
import { buildAnalyticsContext } from "@/lib/analyticsContext";
import type { OrderRecord } from "@/types/sales";

const orders = salesData as OrderRecord[];
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

describe("buildAnalyticsContext", () => {
  const ctx = buildAnalyticsContext(orders, DEFAULT_FILTERS);

  it("covers the full slice: 10000 orders, 25 products, 5 categories, 10 states", () => {
    expect(ctx.slice.orderCount).toBe(10000);
    expect(ctx.products).toHaveLength(25);
    expect(ctx.categories).toHaveLength(5);
    expect(ctx.stateMetrics).toHaveLength(10);
    expect(ctx.kpis.totalSales).toBeCloseTo(155789893.89, 1);
    // products ranked 1..N by sales
    expect(ctx.products[0].rank).toBe(1);
    expect(ctx.products[24].rank).toBe(25);
    expect(ctx.products[0].sales).toBeGreaterThanOrEqual(ctx.products[1].sales);
  });

  it("attaches return/cancel counts to every product", () => {
    // Sum through the product table must equal the status totals.
    expect(sum(ctx.products.map((p) => p.returnedCount))).toBe(485);
    expect(sum(ctx.products.map((p) => p.cancelledCount))).toBe(500);
  });

  it("loses track of lost sales per category and state", () => {
    expect(sum(ctx.lossByCategory.map((l) => l.returnedCount))).toBe(485);
    expect(sum(ctx.lossByState.map((l) => l.cancelledCount))).toBe(500);
  });

  it("cross-tabs payment cancellation mix and FBA vs FBM margins correctly", () => {
    const cancelRate = (payment: string) => {
      const rows = filterOrders(orders, {
        ...DEFAULT_FILTERS,
        paymentMethod: payment,
      });
      return (
        (rows.filter((o) => o.Order_Status === "Cancelled").length / rows.length) *
        100
      );
    };
    const cod = ctx.crosstabs.paymentCancelMix.find((p) =>
      p.channel.includes("COD")
    );
    const upi = ctx.crosstabs.paymentCancelMix.find((p) => p.channel === "UPI");
    expect(cod?.cancelRatePct).toBeCloseTo(cancelRate("Cash on Delivery (COD)"), 2);
    expect(upi?.cancelRatePct).toBeCloseTo(cancelRate("UPI"), 2);

    const margin = (fulfillment: string) => {
      const rows = filterOrders(orders, {
        ...DEFAULT_FILTERS,
        fulfillment,
      });
      return (
        (sum(rows.map((o) => o.Profit_INR)) / sum(rows.map((o) => o.Total_Sales_INR))) *
        100
      );
    };
    const fba = ctx.crosstabs.fulfillmentMargins.find((f) => f.channel === "Amazon (FBA)");
    expect(fba?.marginPct).toBeCloseTo(margin("Amazon (FBA)"), 2);
  });

  it("ranks worst-return products by returned order count", () => {
    const worst = ctx.crosstabs.worstReturnProducts;
    expect(worst.length).toBeGreaterThan(0);
    expect(worst.length).toBeLessThanOrEqual(5);
    for (let i = 1; i < worst.length; i++) {
      expect(worst[i].returnedCount).toBeLessThanOrEqual(worst[i - 1].returnedCount);
    }
  });

  it("has peak/trough-free monthly trend but a full series", () => {
    expect(ctx.monthlyTrend.length).toBeGreaterThan(30);
    expect(sum(ctx.monthlyTrend.map((m) => m.sales))).toBeCloseTo(ctx.kpis.totalSales, 0);
  });

  it("breaks products down by year x category, matching ground truth", () => {
    expect(ctx.yearBreakdown).toHaveLength(15); // 3 years x 5 categories
    const total = sum(ctx.yearBreakdown.map((y) => y.sales));
    expect(total).toBeCloseTo(155789893.89, 1);
    // CONTEXT.MD benchmark: 2025 + Electronics & Mobiles
    const cell = ctx.yearBreakdown.find(
      (y) => y.year === "2025" && y.category === "Electronics & Mobiles"
    );
    expect(cell?.orders ?? -1).toBe(1108);
    expect(cell?.sales ?? -1).toBeCloseTo(45276237.38, 1);
    expect(cell?.profit ?? -1).toBeCloseTo(9612227.26, 1);
  });

  it("breaks months down by category and exposes day-level totals", () => {
    // 32 months (2024-01..2026-08) x 5 categories
    expect(ctx.monthCategoryBreakdown).toHaveLength(160);
    const jan24Fashion = ctx.monthCategoryBreakdown.find(
      (m) => m.month === "2024-01" && m.category === "Apparel & Fashion"
    );
    // same numbers computed straight from the source rows
    const src = orders.filter(
      (o) => o.Order_Date.startsWith("2024-01") && o.Category === "Apparel & Fashion"
    );
    expect(jan24Fashion?.orders).toBe(src.length);
    expect(jan24Fashion?.sales ?? -1).toBeCloseTo(
      sum(src.map((o) => o.Total_Sales_INR)),
      1
    );
    // daily CSV: one line per distinct date, sums reconcile to the KPIs
    const lines = ctx.dailyTotalsCsv.split("\n");
    expect(lines).toHaveLength(new Set(orders.map((o) => o.Order_Date)).size);
    // daily CSV rounds each day to whole rupees; total drift stays under
    // one rupee per line
    const csvSales = sum(lines.map((l) => Number(l.split(":")[1].split(",")[0])));
    expect(Math.abs(csvSales - 155789893.89)).toBeLessThan(lines.length);
    expect(lines[0]).toMatch(/^\d{4}-\d{2}-\d{2}:\d+,\d+,\d+$/);
  });

  it("is serializable with no loss", () => {
    const round = JSON.parse(JSON.stringify(ctx)) as typeof ctx;
    expect(round).toEqual(ctx);
  });

  it("handles an empty filtered slice safely", () => {
    const empty = buildAnalyticsContext([], DEFAULT_FILTERS);
    expect(empty.slice.orderCount).toBe(0);
    expect(empty.products).toEqual([]);
    expect(empty.crosstabs.worstReturnProducts).toEqual([]);
  });
});
