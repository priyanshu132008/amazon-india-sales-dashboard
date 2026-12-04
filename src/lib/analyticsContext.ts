// Full-dataset analytics context for the AI analyst: every dimension,
// every product, cross-tab highlights. Pure; never includes raw rows.
import {
  computeDashboardAnalytics,
  computeDimensionMetrics,
  computeLossMetrics,
  filterOrders,
  formatINRCompact,
  formatINRFull,
  formatIndianNumber,
} from "@/lib/analytics";
import type { AnalyticsContext, FilterState, OrderRecord, ProductDeep } from "@/types/sales";

export function buildAnalyticsContext(
  orders: OrderRecord[],
  filters: FilterState
): AnalyticsContext {
  const slice = filterOrders(orders, filters);
  const a = computeDashboardAnalytics(orders, filters);

  const paymentMetrics = computeDimensionMetrics(slice, (o) => o.Payment_Method);
  const lossByProduct = computeLossMetrics(slice, (o) => o.Product);
  const lossCounts = new Map(
    lossByProduct.map((l) => [
      l.name,
      { returnedCount: l.returnedCount, cancelledCount: l.cancelledCount, returnedSalesINR: l.returnedSalesINR },
    ])
  );
  const categoryByProduct = new Map(slice.map((o) => [o.Product, o.Category]));

  // Sales-ranked (rank 1..N) full product table.
  const products: ProductDeep[] = paymentMetrics.length
    ? computeDimensionMetrics(slice, (o) => o.Product).map((p, i) => ({
        rank: i + 1,
        product: p.name,
        category: categoryByProduct.get(p.name) ?? "",
        unitsSold: p.unitsSold,
        sales: p.sales,
        profit: p.profit,
        marginPct: p.marginPct,
        returnedCount: lossCounts.get(p.name)?.returnedCount ?? 0,
        cancelledCount: lossCounts.get(p.name)?.cancelledCount ?? 0,
      }))
    : [];

  const worstReturnProducts = lossByProduct
    .filter((l) => l.returnedCount > 0)
    .sort((x, y) => y.returnedCount - x.returnedCount)
    .slice(0, 5)
    .map((l) => ({
      product: l.name,
      returnedCount: l.returnedCount,
      returnedSalesINR: l.returnedSalesINR,
    }));

  // Month x category cross-section over this slice's orders.
  const monthCat = new Map<
    string,
    { month: string; category: string; orders: number; unitsSold: number; sales: number; profit: number }
  >();
  const dayTotals = new Map<string, { sales: number; profit: number; orders: number }>();
  for (const o of slice) {
    const month = o.Order_Date.slice(0, 7);
    const mcKey = `${month}|${o.Category}`;
    let mc = monthCat.get(mcKey);
    if (!mc) {
      mc = { month, category: o.Category, orders: 0, unitsSold: 0, sales: 0, profit: 0 };
      monthCat.set(mcKey, mc);
    }
    mc.orders += 1;
    mc.unitsSold += o.Quantity;
    mc.sales += o.Total_Sales_INR;
    mc.profit += o.Profit_INR;

    const day = dayTotals.get(o.Order_Date) ?? { sales: 0, profit: 0, orders: 0 };
    day.sales += o.Total_Sales_INR;
    day.profit += o.Profit_INR;
    day.orders += 1;
    dayTotals.set(o.Order_Date, day);
  }
  const monthCategoryBreakdown = [...monthCat.values()]
    .map((g) => ({
      month: g.month,
      category: g.category,
      orders: g.orders,
      unitsSold: g.unitsSold,
      sales: g.sales,
      profit: g.profit,
      marginPct: g.profit === 0 || g.sales === 0 ? 0 : (g.profit / g.sales) * 100,
      salesDisplay: formatINRCompact(g.sales),
      profitDisplay: formatINRCompact(g.profit),
    }))
    .sort((a, b) => a.month.localeCompare(b.month) || b.sales - a.sales);
  // ponytail: whole-rupee rounding in daily CSV (sub-rupee error is fine for
  // answers); switch to 2 decimals if exact paise matching is ever required.
  const dailyTotalsCsv = [...dayTotals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, d]) => `${date}:${Math.round(d.sales)},${Math.round(d.profit)},${d.orders}`)
    .join("\n");

  // Year x category cross-section over this slice's orders.
  const yearCat = new Map<
    string,
    { year: string; category: string; orders: number; unitsSold: number; sales: number; profit: number }
  >();
  for (const o of slice) {
    const key = `${o.Order_Date.slice(0, 4)}|${o.Category}`;
    let g = yearCat.get(key);
    if (!g) {
      g = { year: o.Order_Date.slice(0, 4), category: o.Category, orders: 0, unitsSold: 0, sales: 0, profit: 0 };
      yearCat.set(key, g);
    }
    g.orders += 1;
    g.unitsSold += o.Quantity;
    g.sales += o.Total_Sales_INR;
    g.profit += o.Profit_INR;
  }
  const yearBreakdown = [...yearCat.values()]
    .map((g) => ({
      year: g.year,
      category: g.category,
      orders: g.orders,
      unitsSold: g.unitsSold,
      sales: g.sales,
      profit: g.profit,
      marginPct: g.profit === 0 || g.sales === 0 ? 0 : (g.profit / g.sales) * 100,
      salesDisplay: formatINRCompact(g.sales),
      profitDisplay: formatINRCompact(g.profit),
    }))
    .sort((a, b) => a.year.localeCompare(b.year) || b.sales - a.sales);

  return {
    slice: {
      year: filters.year,
      category: filters.category,
      fulfillment: filters.fulfillment,
      paymentMethod: filters.paymentMethod,
      shipState: filters.shipState,
      orderCount: a.kpis.totalOrders,
    },
    kpis: a.kpis,
    monthlyTrend: a.monthlyTrend,
    categories: a.categoryMetrics,
    products,
    status: a.orderStatus,
    lossByCategory: computeLossMetrics(slice, (o) => o.Category),
    lossByState: computeLossMetrics(slice, (o) => o.Ship_State),
    lossByPayment: computeLossMetrics(slice, (o) => o.Payment_Method),
    lossByFulfillment: computeLossMetrics(slice, (o) => o.Fulfillment),
    paymentMetrics,
    fulfillmentMetrics: computeDimensionMetrics(slice, (o) => o.Fulfillment),
    stateMetrics: computeDimensionMetrics(slice, (o) => o.Ship_State),
    crosstabs: {
      paymentCancelMix: paymentMetrics
        .filter((p) => p.orders > 0)
        .map((p) => ({ channel: p.name, orders: p.orders, cancelRatePct: p.cancelRatePct })),
      fulfillmentMargins: a.fulfillmentMetrics
        .filter((f) => f.sales > 0)
        .map((f) => ({ channel: f.name, sales: f.sales, marginPct: f.marginPct })),
      worstReturnProducts,
    },
    yearBreakdown,
    monthCategoryBreakdown,
    dailyTotalsCsv,
    kpiDisplay: {
      totalSales: `${formatINRCompact(a.kpis.totalSales)} (${formatINRFull(a.kpis.totalSales)})`,
      totalProfit: `${formatINRCompact(a.kpis.totalProfit)} (${formatINRFull(a.kpis.totalProfit)})`,
      totalOrders: formatIndianNumber(a.kpis.totalOrders),
      averageOrderValue: formatINRFull(Math.round(a.kpis.averageOrderValue)),
    },
  };
}
