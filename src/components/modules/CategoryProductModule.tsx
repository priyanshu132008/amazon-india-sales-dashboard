// Module 2: category performance charts, units view, and top 10 products.
"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Award } from "lucide-react";
import { formatINRCompact, formatINRFull, formatIndianNumber, formatPercent } from "@/lib/analytics";
import type { CategoryMetric, DashboardAnalytics, ProductMetric } from "@/types/sales";

const AXIS_TICK = { fontSize: 12, fill: "#565959" };
const truncate = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

type CatTooltipProps = {
  active?: boolean;
  label?: string;
  payload?: { payload?: CategoryMetric }[];
};

function CategoryTooltip({ active, payload, label }: CatTooltipProps) {
  if (!active || !payload?.[0]?.payload) return null;
  const c = payload[0].payload;
  return (
    <div className="rounded-md border border-border-c bg-card px-3 py-2 text-xs shadow-md">
      <p className="font-bold text-ink">{label}</p>
      <p className="num mt-1">Sales: {formatINRFull(c.sales)}</p>
      <p className="num">Profit: {formatINRFull(c.profit)}</p>
      <p className="num">Units: {formatIndianNumber(c.unitsSold)}</p>
      <p className="num">Orders: {formatIndianNumber(c.orders)}</p>
      <p className="num">Margin: {formatPercent(c.marginPct)}</p>
    </div>
  );
}

type ProductTooltipProps = {
  active?: boolean;
  label?: string;
  payload?: { payload?: ProductMetric }[];
};

function ProductTooltip({ active, payload }: ProductTooltipProps) {
  if (!active || !payload?.[0]?.payload) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-md border border-border-c bg-card px-3 py-2 text-xs shadow-md">
      <p className="font-bold text-ink">{p.product}</p>
      <p className="mt-1 text-muted">{p.category}</p>
      <p className="num mt-1">Sales: {formatINRFull(p.sales)}</p>
      <p className="num">Profit: {formatINRFull(p.profit)}</p>
      <p className="num">Units: {formatIndianNumber(p.unitsSold)}</p>
      <p className="num">Margin: {formatPercent(p.marginPct)}</p>
    </div>
  );
}

const SORT_KEYS = ["sales", "profit", "marginPct", "unitsSold"] as const;
type SortKey = (typeof SORT_KEYS)[number];
const SORT_LABEL: Record<SortKey, string> = {
  sales: "Sales",
  profit: "Profit",
  marginPct: "Margin %",
  unitsSold: "Units",
};

function marginPill(marginPct: number) {
  const tone =
    marginPct >= 20
      ? "bg-success/10 text-success"
      : marginPct >= 10
        ? "bg-amber/10 text-amber"
        : "bg-danger/10 text-danger";
  return (
    <span className={`num rounded-full px-2 py-0.5 text-[11px] font-bold ${tone}`}>
      {formatPercent(marginPct)}
    </span>
  );
}

export default function CategoryProductModule({
  analytics,
}: {
  analytics: DashboardAnalytics;
}) {
  const { categoryMetrics, topProducts } = analytics;
  const [sortKey, setSortKey] = useState<SortKey>("sales");

  const bestMarginCat = useMemo(
    () =>
      [...categoryMetrics].sort((a, b) => b.marginPct - a.marginPct)[0] ??
      null,
    [categoryMetrics]
  );
  const sortedProducts = useMemo(
    () => [...topProducts].sort((a, b) => b[sortKey] - a[sortKey]),
    [topProducts, sortKey]
  );

  const topCat = categoryMetrics[0];

  return (
    <section className="rounded-lg border border-border-c bg-card p-5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-ink">
            Category &amp; Product Performance
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Which products and categories are driving the business?
          </p>
        </div>
        {topCat && bestMarginCat && (
          <span className="flex items-center gap-1.5 rounded-full border border-teal/30 bg-teal/10 px-3 py-1 text-xs font-semibold text-teal">
            <Award size={13} aria-hidden="true" />
            {topCat.category} leads at {formatINRCompact(topCat.sales)} · Best
            margin: {bestMarginCat.category} ({formatPercent(bestMarginCat.marginPct)})
          </span>
        )}
      </header>

      {/* Two-panel category view */}
      <div className="mt-4 grid gap-6 xl:grid-cols-2">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
            Category Sales vs Profit
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart
              data={categoryMetrics}
              layout="vertical"
              margin={{ top: 8, right: 16, bottom: 4, left: 8 }}
              barGap={2}
            >
              <CartesianGrid stroke="#D5D9D9" strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={{ stroke: "#D5D9D9" }}
                tickFormatter={(v: number) => formatINRCompact(v)}
              />
              <YAxis
                type="category"
                dataKey="category"
                width={150}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<CategoryTooltip />} cursor={{ fill: "#0F11110A" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} iconSize={10} />
              <Bar
                dataKey="sales"
                name="Sales"
                fill="#007185"
                barSize={13}
                radius={[0, 4, 4, 0]}
              />
              <Bar
                dataKey="profit"
                name="Profit"
                fill="#FF9900"
                barSize={13}
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
            Category Units Sold
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={categoryMetrics}
              layout="vertical"
              margin={{ top: 8, right: 16, bottom: 4, left: 8 }}
            >
              <CartesianGrid stroke="#D5D9D9" strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={{ stroke: "#D5D9D9" }}
                tickFormatter={(v: number) => formatIndianNumber(v)}
              />
              <YAxis
                type="category"
                dataKey="category"
                width={150}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                content={<CategoryTooltip />}
                cursor={{ fill: "#0F11110A" }}
              />
              <Bar
                dataKey="unitsSold"
                name="Units Sold"
                fill="#0073BB"
                barSize={16}
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>

          {/* Compact summary strip: all three metrics side by side */}
          <h3 className="mt-2 text-sm font-bold uppercase tracking-wide text-muted">
            Category Summary
          </h3>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1">
            {categoryMetrics.map((c) => (
              <div
                key={c.category}
                className="flex items-center justify-between gap-3 rounded-md border border-border-c bg-canvas px-3 py-2"
              >
                <span className="truncate text-xs font-bold text-ink">
                  {c.category}
                </span>
                <span className="num flex shrink-0 gap-3 text-[11px] text-muted">
                  <span title={formatINRFull(c.sales)}>
                    S {formatINRCompact(c.sales)}
                  </span>
                  <span title={formatINRFull(c.profit)}>
                    P {formatINRCompact(c.profit)}
                  </span>
                  <span>U {formatIndianNumber(c.unitsSold)}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top 10 products: chart + sortable table */}
      <h3 className="mt-6 text-sm font-bold uppercase tracking-wide text-muted">
        Top 10 Products by Sales
      </h3>
      <div className="mt-3 grid gap-6 xl:grid-cols-2">
        <div>
          <ResponsiveContainer width="100%" height={380}>
            <BarChart
              data={topProducts}
              layout="vertical"
              margin={{ top: 8, right: 16, bottom: 4, left: 8 }}
            >
              <CartesianGrid stroke="#D5D9D9" strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={{ stroke: "#D5D9D9" }}
                tickFormatter={(v: number) => formatINRCompact(v)}
              />
              <YAxis
                type="category"
                dataKey="product"
                width={160}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: string) => truncate(v, 18)}
              />
              <Tooltip
                content={<ProductTooltip />}
                cursor={{ fill: "#0F11110A" }}
              />
              <Bar
                dataKey="sales"
                name="Sales"
                fill="#007185"
                barSize={16}
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Performance table
            </p>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted">Sort by:</span>
              {SORT_KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSortKey(k)}
                  aria-pressed={sortKey === k}
                  className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                    sortKey === k
                      ? "bg-teal text-white"
                      : "border border-border-c bg-card text-muted hover:border-teal hover:text-teal"
                  }`}
                >
                  {SORT_LABEL[k]}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-c text-muted">
                  <th scope="col" className="py-2 pr-2 font-semibold">Rank</th>
                  <th scope="col" className="py-2 pr-2 font-semibold">Product</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Units</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Sales</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Profit</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-c">
                {sortedProducts.map((p) => (
                  <tr key={p.product} className="hover:bg-canvas">
                    <td className="num-mono py-2 pr-2 font-bold text-teal">#{p.rank}</td>
                    <td className="py-2 pr-2">
                      <span className="block font-semibold text-ink">{p.product}</span>
                      <span className="mt-0.5 inline-block rounded-full bg-teal/10 px-2 py-0.5 text-[10px] font-semibold text-teal">
                        {p.category}
                      </span>
                    </td>
                    <td className="num py-2 pr-2 text-right tabular-nums">
                      {formatIndianNumber(p.unitsSold)}
                    </td>
                    <td
                      className="num py-2 pr-2 text-right font-semibold text-ink"
                      title={formatINRFull(p.sales)}
                    >
                      {formatINRCompact(p.sales)}
                    </td>
                    <td
                      className="num py-2 pr-2 text-right text-ink"
                      title={formatINRFull(p.profit)}
                    >
                      {formatINRCompact(p.profit)}
                    </td>
                    <td className="py-2 pr-2 text-right">{marginPill(p.marginPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
