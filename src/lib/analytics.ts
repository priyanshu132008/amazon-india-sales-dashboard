// Pure, stateless analytics for the Amazon India dashboard.
// No side effects, no I/O: every function takes OrderRecord[] and returns data.
import type {
  CategoryLossMetric,
  CategoryMetric,
  ChannelMetric,
  DashboardAnalytics,
  DimensionMetric,
  FilterOptions,
  FilterState,
  KPIOverview,
  LossMetric,
  MonthlyTrendPoint,
  OrderRecord,
  OrderStatusSummary,
  ProductMetric,
  StateMetric,
} from "@/types/sales";

// ---------------------------------------------------------------------------
// Indian number and currency formatters
// ---------------------------------------------------------------------------

const inr = (opts: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat("en-IN", opts);

/**
 * >= 1 Cr -> "₹15.58 Cr", >= 1 L -> "₹76.88 L", else "₹15,579".
 */
export function formatINRCompact(value: number): string {
  if (!isFinite(value)) return "₹0";
  if (Math.abs(value) >= 10_000_000) {
    return `₹${(value / 10_000_000).toFixed(2)} Cr`;
  }
  if (Math.abs(value) >= 100_000) {
    return `₹${(value / 100_000).toFixed(2)} L`;
  }
  return `₹${inr({ maximumFractionDigits: 0 }).format(Math.round(value))}`;
}

/** Full Indian-grouped rupees: "₹15,57,89,894", 2 decimals only when needed. */
export function formatINRFull(value: number): string {
  if (!isFinite(value)) return "₹0";
  const hasFraction = Math.abs(value % 1) > 0.0001;
  return `₹${inr({
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(value)}`;
}

/** Indian comma grouping: "24,926", "10,000". */
export function formatIndianNumber(value: number): string {
  if (!isFinite(value) || Number.isInteger(value)) {
    return inr({ maximumFractionDigits: 0 }).format(value || 0);
  }
  return inr({ maximumFractionDigits: 2 }).format(value);
}

/** Fixed 2 decimals: "21.29%". */
export function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

// ---------------------------------------------------------------------------
// Slicer filtering
// ---------------------------------------------------------------------------

export const DEFAULT_FILTERS: FilterState = {
  year: "All",
  category: "All",
  fulfillment: "All",
  paymentMethod: "All",
  shipState: "All",
};

export function filterOrders(
  orders: OrderRecord[],
  filters: FilterState
): OrderRecord[] {
  return orders.filter((o) => {
    if (filters.year !== "All" && !o.Order_Date.startsWith(filters.year)) return false;
    if (filters.category !== "All" && o.Category !== filters.category) return false;
    if (filters.fulfillment !== "All" && o.Fulfillment !== filters.fulfillment) return false;
    if (filters.paymentMethod !== "All" && o.Payment_Method !== filters.paymentMethod) return false;
    if (filters.shipState !== "All" && o.Ship_State !== filters.shipState) return false;
    return true;
  });
}

/** Sorted unique slicer values taken from the full (unfiltered) dataset. */
export function extractFilterOptions(orders: OrderRecord[]): FilterOptions {
  const unique = (get: (o: OrderRecord) => string) =>
    [...new Set(orders.map(get))].sort();
  return {
    years: unique((o) => o.Order_Date.slice(0, 4)),
    categories: unique((o) => o.Category),
    fulfillments: unique((o) => o.Fulfillment),
    paymentMethods: unique((o) => o.Payment_Method),
    shipStates: unique((o) => o.Ship_State),
  };
}

// ---------------------------------------------------------------------------
// Shared aggregation
// ---------------------------------------------------------------------------

type GroupTotals = {
  sales: number;
  profit: number;
  units: number;
  orders: number;
  returned: number;
  cancelled: number;
  returnedSales: number;
  cancelledSales: number;
};

function groupTotals(
  orders: OrderRecord[],
  keyOf: (o: OrderRecord) => string
): Map<string, GroupTotals> {
  const groups = new Map<string, GroupTotals>();
  for (const o of orders) {
    const key = keyOf(o);
    let g = groups.get(key);
    if (!g) {
      g = { sales: 0, profit: 0, units: 0, orders: 0, returned: 0, cancelled: 0, returnedSales: 0, cancelledSales: 0 };
      groups.set(key, g);
    }
    g.sales += o.Total_Sales_INR;
    g.profit += o.Profit_INR;
    g.units += o.Quantity;
    g.orders += 1;
    if (o.Order_Status === "Returned") {
      g.returned += 1;
      g.returnedSales += o.Total_Sales_INR;
    } else if (o.Order_Status === "Cancelled") {
      g.cancelled += 1;
      g.cancelledSales += o.Total_Sales_INR;
    }
  }
  return groups;
}

const safePct = (num: number, den: number) => (den === 0 ? 0 : (num / den) * 100);

// ---------------------------------------------------------------------------
// Module 1: overall sales and profit performance
// ---------------------------------------------------------------------------

export function computeOverviewKPIs(orders: OrderRecord[]): KPIOverview {
  let totalSales = 0;
  let totalProfit = 0;
  let totalUnitsSold = 0;
  for (const o of orders) {
    totalSales += o.Total_Sales_INR;
    totalProfit += o.Profit_INR;
    totalUnitsSold += o.Quantity;
  }
  const totalOrders = orders.length;
  return {
    totalSales,
    totalProfit,
    totalOrders,
    totalUnitsSold,
    averageOrderValue: totalOrders === 0 ? 0 : totalSales / totalOrders,
    profitMarginPct: safePct(totalProfit, totalSales),
  };
}

export function computeMonthlyTrend(orders: OrderRecord[]): MonthlyTrendPoint[] {
  const groups = groupTotals(orders, (o) => o.Order_Date.slice(0, 7));
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, g]) => ({
      month,
      sales: g.sales,
      profit: g.profit,
      orders: g.orders,
      marginPct: safePct(g.profit, g.sales),
    }));
}

// ---------------------------------------------------------------------------
// Module 2: category and product performance
// ---------------------------------------------------------------------------

export function computeCategoryMetrics(orders: OrderRecord[]): CategoryMetric[] {
  const groups = groupTotals(orders, (o) => o.Category);
  return [...groups.entries()]
    .map(([category, g]) => ({
      category,
      sales: g.sales,
      profit: g.profit,
      unitsSold: g.units,
      orders: g.orders,
      marginPct: safePct(g.profit, g.sales),
    }))
    .sort((a, b) => b.sales - a.sales);
}

export function computeTopProducts(
  orders: OrderRecord[],
  limit = 10
): ProductMetric[] {
  const groups = groupTotals(orders, (o) => o.Product);
  const categoryByProduct = new Map(
    orders.map((o) => [o.Product, o.Category])
  );
  return [...groups.entries()]
    .map(([product, g]) => ({
      product,
      category: categoryByProduct.get(product) ?? "",
      unitsSold: g.units,
      sales: g.sales,
      profit: g.profit,
      marginPct: safePct(g.profit, g.sales),
    }))
    .sort((a, b) => b.sales - a.sales)
    .slice(0, limit)
    .map((p, i) => ({ rank: i + 1, ...p }));
}

// ---------------------------------------------------------------------------
// Module 3: order status and revenue loss
// ---------------------------------------------------------------------------

export function computeOrderStatusSummary(
  orders: OrderRecord[]
): OrderStatusSummary {
  const totalOrders = orders.length;
  let delivered = 0;
  let shipped = 0;
  let returned = 0;
  let cancelled = 0;
  for (const o of orders) {
    if (o.Order_Status === "Delivered") delivered += 1;
    else if (o.Order_Status === "Shipped") shipped += 1;
    else if (o.Order_Status === "Returned") returned += 1;
    else if (o.Order_Status === "Cancelled") cancelled += 1;
  }
  return {
    delivered,
    shipped,
    returned,
    cancelled,
    returnRatePct: safePct(returned, totalOrders),
    cancellationRatePct: safePct(cancelled, totalOrders),
  };
}

export function computeCategoryLoss(orders: OrderRecord[]): CategoryLossMetric[] {
  const groups = groupTotals(orders, (o) => o.Category);
  return [...groups.entries()]
    .filter(([, g]) => g.returned + g.cancelled > 0)
    .map(([category, g]) => ({
      category,
      returnedCount: g.returned,
      cancelledCount: g.cancelled,
      totalLostOrders: g.returned + g.cancelled,
      returnedSalesINR: g.returnedSales,
      cancelledSalesINR: g.cancelledSales,
      totalLostSalesINR: g.returnedSales + g.cancelledSales,
    }))
    .sort((a, b) => b.totalLostSalesINR - a.totalLostSalesINR);
}

// ---------------------------------------------------------------------------
// Module 4: payment, fulfillment, and geographic performance
// ---------------------------------------------------------------------------

function channelMetrics(
  orders: OrderRecord[],
  keyOf: (o: OrderRecord) => string
): ChannelMetric[] {
  const groups = groupTotals(orders, keyOf);
  const totalSales = orders.reduce((s, o) => s + o.Total_Sales_INR, 0);
  return [...groups.entries()]
    .map(([name, g]) => ({
      name,
      sales: g.sales,
      profit: g.profit,
      orders: g.orders,
      salesSharePct: safePct(g.sales, totalSales),
      marginPct: safePct(g.profit, g.sales),
    }))
    .sort((a, b) => b.sales - a.sales);
}

/**
 * Deep per-dimension metrics (sales, profit, units, orders, share, margin,
 * return/cancel rates) for any column: payment, fulfillment, state, product...
 */
export function computeDimensionMetrics(
  orders: OrderRecord[],
  keyOf: (o: OrderRecord) => string
): DimensionMetric[] {
  const groups = groupTotals(orders, keyOf);
  const totalSales = orders.reduce((s, o) => s + o.Total_Sales_INR, 0);
  return [...groups.entries()]
    .map(([name, g]) => ({
      name,
      sales: g.sales,
      profit: g.profit,
      unitsSold: g.units,
      orders: g.orders,
      salesSharePct: safePct(g.sales, totalSales),
      marginPct: safePct(g.profit, g.sales),
      returnRatePct: safePct(g.returned, g.orders),
      cancelRatePct: safePct(g.cancelled, g.orders),
    }))
    .sort((a, b) => b.sales - a.sales);
}

/** Returns, cancellations, and lost sales grouped by any column. */
export function computeLossMetrics(
  orders: OrderRecord[],
  keyOf: (o: OrderRecord) => string
): LossMetric[] {
  const groups = groupTotals(orders, keyOf);
  return [...groups.entries()]
    .filter(([, g]) => g.returned + g.cancelled > 0)
    .map(([name, g]) => ({
      name,
      returnedCount: g.returned,
      cancelledCount: g.cancelled,
      totalLostOrders: g.returned + g.cancelled,
      returnedSalesINR: g.returnedSales,
      cancelledSalesINR: g.cancelledSales,
      totalLostSalesINR: g.returnedSales + g.cancelledSales,
    }))
    .sort((a, b) => b.totalLostSalesINR - a.totalLostSalesINR);
}

export const computePaymentMetrics = (orders: OrderRecord[]) =>
  channelMetrics(orders, (o) => o.Payment_Method);

export const computeFulfillmentMetrics = (orders: OrderRecord[]) =>
  channelMetrics(orders, (o) => o.Fulfillment);

export const computeStateMetrics = (orders: OrderRecord[]): StateMetric[] =>
  channelMetrics(orders, (o) => o.Ship_State).map((c) => ({
    state: c.name,
    sales: c.sales,
    profit: c.profit,
    orders: c.orders,
    salesSharePct: c.salesSharePct,
    marginPct: c.marginPct,
  }));

// ---------------------------------------------------------------------------
// Master aggregator with deterministic, slice-aware executive insights
// ---------------------------------------------------------------------------

export function computeDashboardAnalytics(
  allOrders: OrderRecord[],
  filters: FilterState = DEFAULT_FILTERS
): DashboardAnalytics {
  const orders = filterOrders(allOrders, filters);
  const kpis = computeOverviewKPIs(orders);
  const categoryMetrics = computeCategoryMetrics(orders);
  const topProducts = computeTopProducts(orders);
  const orderStatus = computeOrderStatusSummary(orders);
  const categoryLoss = computeCategoryLoss(orders);
  const paymentMetrics = computePaymentMetrics(orders);
  const fulfillmentMetrics = computeFulfillmentMetrics(orders);
  const stateMetrics = computeStateMetrics(orders);
  const monthlyTrend = computeMonthlyTrend(orders);

  const insightBullets = computeInsightBullets({
    orders,
    kpis,
    monthlyTrend,
    categoryMetrics,
    topProducts,
    categoryLoss,
    paymentMetrics,
    stateMetrics,
  });

  return {
    kpis,
    monthlyTrend,
    categoryMetrics,
    topProducts,
    orderStatus,
    categoryLoss,
    paymentMetrics,
    fulfillmentMetrics,
    stateMetrics,
    filterOptions: extractFilterOptions(allOrders),
    insightBullets,
  };
}

type InsightInput = {
  orders: OrderRecord[];
  kpis: KPIOverview;
  monthlyTrend: MonthlyTrendPoint[];
  categoryMetrics: CategoryMetric[];
  topProducts: ProductMetric[];
  categoryLoss: CategoryLossMetric[];
  paymentMetrics: ChannelMetric[];
  stateMetrics: StateMetric[];
};

function computeInsightBullets(input: InsightInput): string[] {
  const { orders, kpis, monthlyTrend, categoryMetrics, topProducts, categoryLoss, paymentMetrics, stateMetrics } = input;

  // 1. Overall margin and recent trend
  let trendLine: string;
  if (monthlyTrend.length >= 2) {
    const last = monthlyTrend[monthlyTrend.length - 1];
    const prev = monthlyTrend[monthlyTrend.length - 2];
    const dir = last.sales >= prev.sales ? "up" : "down";
    trendLine = `Sales in ${last.month} were ${dir} ${formatINRCompact(Math.abs(last.sales - prev.sales))} versus ${prev.month}.`;
  } else {
    trendLine = "Not enough months in this slice for a trend comparison.";
  }
  const bullet1 = orders.length === 0
    ? "No orders match the current filters. Reset filters to see data."
    : `Profit margin is ${formatPercent(kpis.profitMarginPct)} across ${formatIndianNumber(kpis.totalOrders)} orders. Total sales are ${formatINRCompact(kpis.totalSales)} and total profit is ${formatINRCompact(kpis.totalProfit)}. ${trendLine}`;

  // 2. Top category and top product
  const topCat = categoryMetrics[0];
  const topProd = topProducts[0];
  const bullet2 = topCat
    ? `${topCat.category} leads with ${formatINRCompact(topCat.sales)} in sales (${formatPercent(safePct(topCat.sales, kpis.totalSales))} of total).` +
      (topProd ? ` ${topProd.product} is the top product at ${formatINRCompact(topProd.sales)} across ${formatIndianNumber(topProd.unitsSold)} units.` : "")
    : "No category data in this slice.";

  // 3. Revenue loss driver
  const lossTotal = categoryLoss.reduce((s, c) => s + c.totalLostSalesINR, 0);
  const worst = categoryLoss[0];
  const bullet3 = worst
    ? `Returns and cancellations cost ${formatINRCompact(lossTotal)} in lost sales (${formatIndianNumber(categoryLoss.reduce((s, c) => s + c.totalLostOrders, 0))} orders). ${worst.category} is the driver with ${formatINRCompact(worst.totalLostSalesINR)} lost.`
    : orders.length === 0
      ? "No lost orders: no data in this slice."
      : "No returned or cancelled orders in this slice.";

  // 4. Top state and payment channel
  const topState = stateMetrics[0];
  const topPay = paymentMetrics[0];
  const bullet4 = topState
    ? `${topState.state} leads state sales at ${formatINRCompact(topState.sales)}. ${topPay ? `${topPay.name} is the top payment channel with ${formatINRCompact(topPay.sales)}.` : ""}`
    : "No geographic data in this slice.";

  return [bullet1, bullet2, bullet3, bullet4];
}

// ---------------------------------------------------------------------------
// CSV export
// ---------------------------------------------------------------------------

const CSV_FIELDS: (keyof OrderRecord)[] = [
  "Order_ID",
  "Order_Date",
  "Category",
  "Product",
  "Quantity",
  "Unit_Price_INR",
  "Discount_Pct",
  "Total_Sales_INR",
  "Profit_INR",
  "Payment_Method",
  "Fulfillment",
  "Order_Status",
  "Ship_State",
];

/** Escape one CSV cell: quote when it contains a comma, quote, or newline. */
function csvCell(value: string | number): string {
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

/** Serialize orders to CSV (header row + one row per order). */
export function ordersToCsv(orders: OrderRecord[]): string {
  const header = CSV_FIELDS.join(",");
  const rows = orders.map((o) => CSV_FIELDS.map((f) => csvCell(o[f])).join(","));
  return [header, ...rows].join("\n");
}
