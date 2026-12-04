import { describe, it, expect } from "vitest";
import salesData from "@/data/salesData.json";
import {
  computeDashboardAnalytics,
  computeOverviewKPIs,
  computeOrderStatusSummary,
  computeTopProducts,
  DEFAULT_FILTERS,
  filterOrders,
  formatINRCompact,
  formatINRFull,
  formatIndianNumber,
  formatPercent,
  ordersToCsv,
} from "@/lib/analytics";
import type { OrderRecord } from "@/types/sales";

const orders = salesData as OrderRecord[];
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

describe("Indian formatters", () => {
  it("formats compact INR: Cr, L, and plain", () => {
    expect(formatINRCompact(155789893.89)).toBe("₹15.58 Cr");
    expect(formatINRCompact(7688000)).toBe("₹76.88 L");
    expect(formatINRCompact(15578.99)).toBe("₹15,579");
    expect(formatINRCompact(0)).toBe("₹0");
  });

  it("formats full INR with Indian grouping", () => {
    expect(formatINRFull(155789894)).toBe("₹15,57,89,894");
    expect(formatINRFull(15578.99)).toBe("₹15,578.99");
  });

  it("formats Indian-grouped numbers and percents", () => {
    expect(formatIndianNumber(24926)).toBe("24,926");
    expect(formatIndianNumber(10000)).toBe("10,000");
    expect(formatPercent(21.291234)).toBe("21.29%");
  });
});

describe("Slicer filtering", () => {
  it("matches the Year=2025 AND Electronics slice", () => {
    const slice = filterOrders(orders, {
      ...DEFAULT_FILTERS,
      year: "2025",
      category: "Electronics & Mobiles",
    });
    expect(slice).toHaveLength(1108);
    const kpis = computeOverviewKPIs(slice);
    expect(kpis.totalSales).toBeCloseTo(45276237.38, 1);
    expect(kpis.totalProfit).toBeCloseTo(9612227.26, 1);
    const status = computeOrderStatusSummary(slice);
    expect(status.returned).toBe(65);
    expect(status.cancelled).toBe(49);
  });

  it("returns all rows when filters are All", () => {
    expect(filterOrders(orders, DEFAULT_FILTERS)).toHaveLength(10000);
  });
});

describe("Module 1 unfiltered benchmarks", () => {
  const kpis = computeOverviewKPIs(orders);

  it("matches CONTEXT.MD ground truth", () => {
    expect(kpis.totalOrders).toBe(10000);
    expect(kpis.totalSales).toBeCloseTo(155789893.89, 1);
    expect(kpis.totalProfit).toBeCloseTo(33167008.49, 1);
    expect(kpis.totalUnitsSold).toBe(24926);
  });

  it("derives AOV and margin from totals", () => {
    expect(kpis.averageOrderValue).toBeCloseTo(15578.99, 1);
    expect(kpis.profitMarginPct).toBeCloseTo(21.29, 1);
  });

  it("groups monthly trend chronologically", () => {
    const trend = computeDashboardAnalytics(orders).monthlyTrend;
    expect(trend.length).toBeGreaterThan(30);
    const sorted = [...trend.map((p) => p.month)].sort();
    expect(trend.map((p) => p.month)).toEqual(sorted);
    expect(sum(trend.map((p) => p.sales))).toBeCloseTo(kpis.totalSales, 1);
    expect(sum(trend.map((p) => p.profit))).toBeCloseTo(kpis.totalProfit, 1);
  });
});

describe("Module 2 category and product metrics", () => {
  const analytics = computeDashboardAnalytics(orders);

  it("sums category sales to total sales and sorts descending", () => {
    const m = analytics.categoryMetrics;
    expect(sum(m.map((c) => c.sales))).toBeCloseTo(155789893.89, 1);
    expect(sum(m.map((c) => c.profit))).toBeCloseTo(33167008.49, 1);
    expect(sum(m.map((c) => c.unitsSold))).toBe(24926);
    for (let i = 1; i < m.length; i++) {
      expect(m[i].sales).toBeLessThanOrEqual(m[i - 1].sales);
    }
  });

  it("returns top 10 products ranked 1..10 by sales", () => {
    const top = analytics.topProducts;
    expect(top).toHaveLength(10);
    top.forEach((p, i) => {
      expect(p.rank).toBe(i + 1);
      expect(p.category.length).toBeGreaterThan(0);
    });
    for (let i = 1; i < top.length; i++) {
      expect(top[i].sales).toBeLessThanOrEqual(top[i - 1].sales);
    }
    // rank 1 product must have the highest single-product sales total
    const best = computeTopProducts(orders, 1)[0];
    expect(top[0].product).toBe(best.product);
  });
});

describe("Module 3 order status benchmarks", () => {
  const status = computeOrderStatusSummary(orders);

  it("matches CONTEXT.MD status counts", () => {
    expect(status.delivered).toBe(8147);
    expect(status.shipped).toBe(868);
    expect(status.cancelled).toBe(500);
    expect(status.returned).toBe(485);
    expect(status.returnRatePct).toBeCloseTo(4.85, 1);
    expect(status.cancellationRatePct).toBeCloseTo(5.0, 1);
  });

  it("sums category loss back to status counts and lost sales", () => {
    const loss = computeDashboardAnalytics(orders).categoryLoss;
    expect(sum(loss.map((c) => c.returnedCount))).toBe(status.returned);
    expect(sum(loss.map((c) => c.cancelledCount))).toBe(status.cancelled);
    expect(
      sum(loss.map((c) => c.returnedSalesINR)) + sum(loss.map((c) => c.cancelledSalesINR))
    ).toBeCloseTo(sum(orders.filter((o) => o.Order_Status === "Returned" || o.Order_Status === "Cancelled").map((o) => o.Total_Sales_INR)), 1);
  });
});

describe("Module 4 channel and state metrics", () => {
  const analytics = computeDashboardAnalytics(orders);

  it("sums payment method sales and profit to totals", () => {
    const p = analytics.paymentMetrics;
    expect(sum(p.map((x) => x.sales))).toBeCloseTo(155789893.89, 1);
    expect(sum(p.map((x) => x.profit))).toBeCloseTo(33167008.49, 1);
    expect(sum(p.map((x) => x.orders))).toBe(10000);
    // shares add to 100
    expect(sum(p.map((x) => x.salesSharePct))).toBeCloseTo(100, 1);
  });

  it("sums fulfillment and state metrics to totals", () => {
    const f = analytics.fulfillmentMetrics;
    const s = analytics.stateMetrics;
    expect(sum(f.map((x) => x.sales))).toBeCloseTo(155789893.89, 1);
    expect(sum(s.map((x) => x.sales))).toBeCloseTo(155789893.89, 1);
    expect(sum(s.map((x) => x.profit))).toBeCloseTo(33167008.49, 1);
    expect(sum(s.map((x) => x.orders))).toBe(10000);
    expect(s).toHaveLength(10); // 10 ship states per CONTEXT.MD
  });
});

describe("Master aggregator", () => {
  it("exposes sorted slicer options", () => {
    const opts = computeDashboardAnalytics(orders).filterOptions;
    expect(opts.years).toEqual(["2024", "2025", "2026"]);
    expect(opts.shipStates).toHaveLength(10);
    expect(opts.paymentMethods).toHaveLength(5);
    expect(opts.categories).toHaveLength(5);
    expect(opts.fulfillments).toHaveLength(3);
    for (const list of [opts.categories, opts.fulfillments, opts.paymentMethods, opts.shipStates]) {
      expect(list).toEqual([...list].sort());
    }
  });

  it("generates 4 plain-English insight bullets", () => {
    const bullets = computeDashboardAnalytics(orders).insightBullets;
    expect(bullets).toHaveLength(4);
    for (const b of bullets) {
      expect(b.length).toBeGreaterThan(10);
      expect(b).not.toMatch(/NaN|undefined|Infinity/);
    }
    // insights adapt to the filtered slice
    const slice = computeDashboardAnalytics(orders, {
      ...DEFAULT_FILTERS,
      shipState: "Delhi",
    });
    expect(slice.insightBullets[3]).toContain("Delhi");
  });

  it("handles the empty slice with safe zeros, no NaN", () => {
    const empty = computeDashboardAnalytics([]);
    expect(empty.kpis.totalOrders).toBe(0);
    expect(empty.kpis.totalSales).toBe(0);
    expect(empty.kpis.totalProfit).toBe(0);
    expect(empty.kpis.averageOrderValue).toBe(0);
    expect(empty.kpis.profitMarginPct).toBe(0);
    expect(empty.monthlyTrend).toEqual([]);
    expect(empty.categoryMetrics).toEqual([]);
    expect(empty.topProducts).toEqual([]);
    expect(empty.stateMetrics).toEqual([]);
    expect(empty.orderStatus.returnRatePct).toBe(0);
    expect(empty.orderStatus.cancellationRatePct).toBe(0);
    expect(empty.insightBullets).toHaveLength(4);
    for (const b of empty.insightBullets) {
      expect(b).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
});

describe("ordersToCsv", () => {
  it("serializes header row plus one row per order", () => {
    const csv = ordersToCsv(orders.slice(0, 2));
    const lines = csv.split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(
      "Order_ID,Order_Date,Category,Product,Quantity,Unit_Price_INR,Discount_Pct,Total_Sales_INR,Profit_INR,Payment_Method,Fulfillment,Order_Status,Ship_State"
    );
    expect(lines[1].startsWith("IN-AMD-100000,")).toBe(true);
  });

  it("quotes and escapes cells containing commas or quotes", () => {
    const row: OrderRecord = {
      ...orders[0],
      Product: 'Jeans, "Slim"',
    };
    const line = ordersToCsv([row]).split("\n")[1];
    expect(line).toContain('"Jeans, ""Slim"""');
    expect(line.split("\n").length).toBe(1);
  });
});
