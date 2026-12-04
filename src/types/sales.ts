// Domain types for the Amazon India sales dataset and dashboard analytics.

export type OrderRecord = {
  Order_ID: string;
  Order_Date: string; // strict YYYY-MM-DD
  Category: string;
  Product: string;
  Quantity: number;
  Unit_Price_INR: number;
  Discount_Pct: number;
  Total_Sales_INR: number;
  Profit_INR: number;
  Payment_Method: string;
  Fulfillment: string;
  Order_Status: string;
  Ship_State: string;
};

export type FilterYear = "All" | "2024" | "2025" | "2026";

export type FilterState = {
  year: FilterYear;
  category: string; // "All" or exact Category
  fulfillment: string; // "All" or exact Fulfillment
  paymentMethod: string; // "All" or exact Payment_Method
  shipState: string; // "All" or exact Ship_State
};

// Module 1: overall sales and profit
export type KPIOverview = {
  totalSales: number;
  totalProfit: number;
  totalOrders: number;
  totalUnitsSold: number;
  averageOrderValue: number;
  profitMarginPct: number;
};

export type MonthlyTrendPoint = {
  month: string; // YYYY-MM
  sales: number;
  profit: number;
  orders: number;
  marginPct: number;
};

// Module 2: category and product performance
export type CategoryMetric = {
  category: string;
  sales: number;
  profit: number;
  unitsSold: number;
  orders: number;
  marginPct: number;
};

export type ProductMetric = {
  rank: number;
  product: string;
  category: string;
  unitsSold: number;
  sales: number;
  profit: number;
  marginPct: number;
};

// Module 3: order status and revenue loss
export type OrderStatusSummary = {
  delivered: number;
  shipped: number;
  returned: number;
  cancelled: number;
  returnRatePct: number;
  cancellationRatePct: number;
};

export type CategoryLossMetric = {
  category: string;
  returnedCount: number;
  cancelledCount: number;
  totalLostOrders: number;
  returnedSalesINR: number;
  cancelledSalesINR: number;
  totalLostSalesINR: number;
};

// Module 4: payment, fulfillment, and geographic
export type ChannelMetric = {
  name: string;
  sales: number;
  profit: number;
  orders: number;
  salesSharePct: number;
  marginPct: number;
};

export type StateMetric = {
  state: string;
  sales: number;
  profit: number;
  orders: number;
  salesSharePct: number;
  marginPct: number;
};

export type FilterOptions = {
  years: string[];
  categories: string[];
  fulfillments: string[];
  paymentMethods: string[];
  shipStates: string[];
};

export type DashboardAnalytics = {
  kpis: KPIOverview;
  monthlyTrend: MonthlyTrendPoint[];
  categoryMetrics: CategoryMetric[];
  topProducts: ProductMetric[];
  orderStatus: OrderStatusSummary;
  categoryLoss: CategoryLossMetric[];
  paymentMetrics: ChannelMetric[];
  fulfillmentMetrics: ChannelMetric[];
  stateMetrics: StateMetric[];
  filterOptions: FilterOptions;
  insightBullets: string[];
};

// Compact, serializable summary sent to the AI analyst (never raw rows).
export type MetricsSnapshot = {
  kpis: KPIOverview;
  orderStatus: OrderStatusSummary;
  categories: CategoryMetric[];
  topProducts: ProductMetric[];
  lossesByCategory: CategoryLossMetric[];
  paymentMetrics: ChannelMetric[];
  fulfillmentMetrics: ChannelMetric[];
  topStates: StateMetric[];
  bottomStates: StateMetric[];
  monthsCovered: number;
  firstMonth: string | null;
  lastMonth: string | null;
  peakMonth: { month: string; sales: number } | null;
  troughMonth: { month: string; sales: number } | null;
};

// Deep per-dimension metrics for the AI analyst context (all dimensions).
export type DimensionMetric = {
  name: string;
  sales: number;
  profit: number;
  unitsSold: number;
  orders: number;
  salesSharePct: number;
  marginPct: number;
  returnRatePct: number;
  cancelRatePct: number;
};

export type LossMetric = {
  name: string;
  returnedCount: number;
  cancelledCount: number;
  totalLostOrders: number;
  returnedSalesINR: number;
  cancelledSalesINR: number;
  totalLostSalesINR: number;
};

export type ProductDeep = ProductMetric & {
  returnedCount: number;
  cancelledCount: number;
};

export type Crosstabs = {
  paymentCancelMix: { channel: string; orders: number; cancelRatePct: number }[];
  fulfillmentMargins: { channel: string; sales: number; marginPct: number }[];
  worstReturnProducts: { product: string; returnedCount: number; returnedSalesINR: number }[];
};

// Year × category cross-section so the analyst can answer cross-slice
// questions like "2025 profit for Apparel & Fashion" from any filter state.
export type YearCategoryMetric = {
  year: string;
  category: string;
  orders: number;
  unitsSold: number;
  sales: number;
  profit: number;
  marginPct: number;
  salesDisplay: string;
  profitDisplay: string;
};

// Month × category cross-section: answers "January 2024 for Apparel" cuts.
export type MonthlyCategoryMetric = {
  month: string;
  category: string;
  orders: number;
  unitsSold: number;
  sales: number;
  profit: number;
  marginPct: number;
  salesDisplay: string;
  profitDisplay: string;
};

// Full-dataset analytics context sent to the AI analyst (no raw rows).
export type AnalyticsContext = {
  slice: {
    year: string;
    category: string;
    fulfillment: string;
    paymentMethod: string;
    shipState: string;
    orderCount: number;
  };
  kpis: KPIOverview;
  monthlyTrend: MonthlyTrendPoint[];
  categories: CategoryMetric[];
  products: ProductDeep[];
  status: OrderStatusSummary;
  lossByCategory: LossMetric[];
  lossByState: LossMetric[];
  lossByPayment: LossMetric[];
  lossByFulfillment: LossMetric[];
  paymentMetrics: DimensionMetric[];
  fulfillmentMetrics: DimensionMetric[];
  stateMetrics: DimensionMetric[];
  crosstabs: Crosstabs;
  yearBreakdown: YearCategoryMetric[];
  monthCategoryBreakdown: MonthlyCategoryMetric[];
  // One line per date: "YYYY-MM-DD:sales,profit,orders" (rupees rounded to
  // whole). Sums to answer any day, date range, or week question.
  dailyTotalsCsv: string;
  // Pre-formatted currency for the headline KPIs: the model quotes these
  // verbatim instead of converting units itself (a known error class).
  kpiDisplay: {
    totalSales: string;
    totalProfit: string;
    totalOrders: string;
    averageOrderValue: string;
  };
};
