// Module 1: overall sales, profit KPIs, and the monthly trend chart.
"use client";

import { Area, CartesianGrid, ComposedChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TrendingUp } from "lucide-react";
import {
  formatINRCompact,
  formatINRFull,
  formatIndianNumber,
  formatPercent,
} from "@/lib/analytics";
import type { DashboardAnalytics } from "@/types/sales";

type TrendTooltipProps = {
  active?: boolean;
  label?: string;
  payload?: { payload?: { month: string; sales: number; profit: number; orders: number; marginPct: number } }[];
};

const AXIS_TICK = { fontSize: 12, fill: "#565959" };

function TrendTooltipContent({ active, payload, label }: TrendTooltipProps) {
  if (!active || !payload?.[0]?.payload) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-md border border-border-c bg-card px-3 py-2 text-xs shadow-md">
      <p className="num-mono font-bold text-ink">{label}</p>
      <p className="num mt-1 text-ink">Sales: {formatINRFull(d.sales)}</p>
      <p className="num text-ink">Profit: {formatINRFull(d.profit)}</p>
      <p className="num text-ink">Orders: {formatIndianNumber(d.orders)}</p>
      <p className="num text-ink">Margin: {formatPercent(d.marginPct)}</p>
    </div>
  );
}

export default function SalesProfitModule({
  analytics,
}: {
  analytics: DashboardAnalytics;
}) {
  const { kpis, monthlyTrend } = analytics;

  const peak = monthlyTrend.reduce(
    (best, p) => (p.sales > best.sales ? p : best),
    monthlyTrend[0] ?? { month: "—", sales: 0, profit: 0, orders: 0, marginPct: 0 }
  );

  return (
    <section className="rounded-lg border border-border-c bg-card p-5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-ink">
            Overall Sales &amp; Profit Performance
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            How is the business performing overall?
          </p>
        </div>
        {kpis.totalOrders > 0 && monthlyTrend.length > 0 && (
          <span className="flex items-center gap-1.5 rounded-full border border-orange/30 bg-orange/10 px-3 py-1 text-xs font-semibold text-amber">
            <TrendingUp size={13} aria-hidden="true" />
            Peak: {peak.month} at {formatINRCompact(peak.sales)} · Margin{" "}
            {formatPercent(kpis.profitMarginPct)}
          </span>
        )}
      </header>

      {/* Monthly trend */}
      <h3 className="mt-2 text-sm font-bold uppercase tracking-wide text-muted">
        Monthly Sales &amp; Profit Trend
      </h3>
      {monthlyTrend.length <= 1 ? (
        <div className="mt-3 rounded-md border border-border-c bg-canvas p-4">
          {monthlyTrend.length === 1 ? (
            <>
              <p className="num text-sm text-ink">
                {monthlyTrend[0].month}: Sales {formatINRFull(monthlyTrend[0].sales)} ·
                Profit {formatINRFull(monthlyTrend[0].profit)} ·{" "}
                {formatIndianNumber(monthlyTrend[0].orders)} orders · Margin{" "}
                {formatPercent(monthlyTrend[0].marginPct)}
              </p>
              <p className="mt-1 text-xs text-muted">
                Only one month falls inside the current filters, so there is no
                line to draw.
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">
              No orders match the current filters, so there is no trend to show.
            </p>
          )}
        </div>
      ) : (
        <div className="mt-3">
          <ResponsiveContainer width="100%" height={340}>
            <ComposedChart
              data={monthlyTrend}
              margin={{ top: 8, right: 8, bottom: 4, left: 4 }}
            >
              <defs>
                <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#007185" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#007185" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="profitFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FF9900" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#FF9900" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#D5D9D9" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="month"
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={{ stroke: "#D5D9D9" }}
              />
              <YAxis
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                width={72}
                tickFormatter={(v: number) => formatINRCompact(v)}
              />
              <Tooltip content={<TrendTooltipContent />} />
              <Legend
                wrapperStyle={{ fontSize: 12, paddingTop: 4 }}
                iconType="plainline"
              />
              <Area
                type="monotone"
                dataKey="sales"
                name="Sales"
                stroke="#007185"
                strokeWidth={2}
                fill="url(#salesFill)"
                dot={false}
                activeDot={{ r: 5 }}
              />
              <Area
                type="monotone"
                dataKey="profit"
                name="Profit"
                stroke="#E47911"
                strokeWidth={2}
                fill="url(#profitFill)"
                dot={false}
                activeDot={{ r: 5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
