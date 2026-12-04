// Deep Insights: AOV by category, realized profit, return/cancellation
// analysis, and payment method performance. All live from the filtered slice.
"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { KpiCard } from "@/components/KpiCard";
import {
  computeDimensionMetrics,
  computeLossMetrics,
  formatINRCompact,
  formatINRFull,
  formatIndianNumber,
  formatPercent,
} from "@/lib/analytics";
import type { DashboardAnalytics, OrderRecord } from "@/types/sales";

const AXIS_TICK = { fontSize: 12, fill: "#565959" };

type AovTooltipProps = {
  active?: boolean;
  label?: string;
  payload?: { payload?: { aov?: number; aovDisplay?: string } }[];
};

function AovTooltip({ active, payload, label }: AovTooltipProps) {
  const d = payload?.[0]?.payload;
  if (!active || !d?.aov) return null;
  return (
    <div className="rounded-md border border-border-c bg-card px-3 py-2 text-xs shadow-md">
      <p className="font-bold text-ink">{label}</p>
      <p className="num mt-1">AOV: {d.aovDisplay}</p>
    </div>
  );
}

export default function DeepInsightsModule({
  orders,
  analytics,
}: {
  orders: OrderRecord[];
  analytics: DashboardAnalytics;
}) {
  const { kpis, orderStatus, categoryMetrics } = analytics;

  const aovByCategory = useMemo(
    () =>
      categoryMetrics
        .map((c) => ({
          category: c.category,
          aov: c.orders === 0 ? 0 : c.sales / c.orders,
          aovDisplay: formatINRCompact(c.orders === 0 ? 0 : c.sales / c.orders),
          orders: c.orders,
          sales: c.sales,
          marginPct: c.marginPct,
        }))
        .sort((a, b) => b.aov - a.aov),
    [categoryMetrics]
  );

  const lossByPayment = useMemo(
    () => computeLossMetrics(orders, (o) => o.Payment_Method),
    [orders]
  );
  const lossByState = useMemo(
    () => computeLossMetrics(orders, (o) => o.Ship_State),
    [orders]
  );
  const paymentPerf = useMemo(
    () => computeDimensionMetrics(orders, (o) => o.Payment_Method),
    [orders]
  );

  const lostSalesTotal = useMemo(() => {
    return orders
      .filter(
        (o) => o.Order_Status === "Returned" || o.Order_Status === "Cancelled"
      )
      .reduce((s, o) => s + o.Total_Sales_INR, 0);
  }, [orders]);

  const lossTable = (
    rows: { name: string; returnedCount: number; cancelledCount: number; totalLostSalesINR: number }[],
    title: string
  ) => (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <caption className="mb-1 text-left text-sm font-bold uppercase tracking-wide text-muted">
          {title}
        </caption>
        <thead>
          <tr className="border-b border-border-c text-muted">
            <th scope="col" className="py-2 pr-2 font-semibold">Name</th>
            <th scope="col" className="py-2 pr-2 text-right font-semibold">Returned</th>
            <th scope="col" className="py-2 pr-2 text-right font-semibold">Cancelled</th>
            <th scope="col" className="py-2 pr-2 text-right font-semibold">Lost Sales</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-c">
          {rows.map((r) => (
            <tr key={r.name} className="hover:bg-canvas">
              <td className="py-2 pr-2 font-semibold text-ink">{r.name}</td>
              <td className="num py-2 pr-2 text-right">{formatIndianNumber(r.returnedCount)}</td>
              <td className="num py-2 pr-2 text-right">{formatIndianNumber(r.cancelledCount)}</td>
              <td
                className="num py-2 pr-2 text-right font-bold text-danger"
                title={formatINRFull(r.totalLostSalesINR)}
              >
                {formatINRCompact(r.totalLostSalesINR)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <section className="rounded-lg border border-border-c bg-card p-5">
      <header>
        <h2 className="text-lg font-bold text-ink">Deep Insights</h2>
        <p className="mt-0.5 text-sm text-muted">
          Margin quality, unit economics, loss drivers, and channel performance
          for the filtered slice.
        </p>
      </header>

      {/* Profit strip */}
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-3">
        <KpiCard
          label="Total Sales"
          value={formatINRCompact(kpis.totalSales)}
          sub={formatINRFull(kpis.totalSales)}
          accentClass="bg-teal"
        />
        <KpiCard
          label="Realized Net Profit"
          value={formatINRCompact(kpis.totalProfit)}
          sub={`Profit across completed & active orders${
            kpis.totalOrders
              ? ` · ${formatINRFull(kpis.totalProfit / kpis.totalOrders)} per order`
              : ""
          }`}
          accentClass="bg-orange"
        />
        <KpiCard
          label="Net Profit Margin"
          value={formatPercent(kpis.profitMarginPct)}
          sub={`${formatINRCompact(lostSalesTotal)} lost to returns and cancellations`}
          accentClass={kpis.profitMarginPct >= 20 ? "bg-success" : "bg-amber"}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {/* AOV by category */}
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
            Average Order Value by Category
          </h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart
              data={aovByCategory}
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
                dataKey="category"
                width={150}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<AovTooltip />} cursor={{ fill: "#0F11110A" }} />
              <Bar dataKey="aov" name="AOV" fill="#0073BB" barSize={16} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="num mt-2 space-y-1 text-xs">
            {aovByCategory.map((a) => (
              <div key={a.category} className="flex items-center justify-between gap-3 rounded-md border border-border-c bg-canvas px-3 py-1.5">
                <span className="truncate font-semibold text-ink">{a.category}</span>
                <span className="flex shrink-0 gap-3 text-muted">
                  <span title={formatINRFull(a.sales)}>{formatINRCompact(a.sales)} sales</span>
                  <span>{formatIndianNumber(a.orders)} orders</span>
                  <span className="font-bold text-ink">{a.aovDisplay} AOV</span>
                  <span>{formatPercent(a.marginPct)} margin</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Payment method performance */}
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
            Payment Method Performance
          </h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-c text-muted">
                  <th scope="col" className="py-2 pr-2 font-semibold">Method</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Orders</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Sales</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Share</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Margin</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Return %</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Cancel %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-c">
                {paymentPerf.map((p) => (
                  <tr key={p.name} className="hover:bg-canvas">
                    <td className="py-2 pr-2 font-semibold text-ink">{p.name}</td>
                    <td className="num py-2 pr-2 text-right">{formatIndianNumber(p.orders)}</td>
                    <td
                      className="num py-2 pr-2 text-right font-semibold text-ink"
                      title={formatINRFull(p.sales)}
                    >
                      {formatINRCompact(p.sales)}
                    </td>
                    <td className="num py-2 pr-2 text-right">{formatPercent(p.salesSharePct)}</td>
                    <td className="num py-2 pr-2 text-right">{formatPercent(p.marginPct)}</td>
                    <td className="num py-2 pr-2 text-right text-amber">{formatPercent(p.returnRatePct)}</td>
                    <td className="num py-2 pr-2 text-right text-danger">{formatPercent(p.cancelRatePct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Return & cancellation analysis */}
      <h3 className="mt-6 text-sm font-bold uppercase tracking-wide text-muted">
        Return &amp; Cancellation Analysis
      </h3>
      <div className="num mt-3 flex flex-wrap gap-2">
        <span className="rounded-full border border-amber/40 bg-amber/10 px-3 py-1 text-xs font-bold text-amber">
          Return rate: {formatPercent(orderStatus.returnRatePct)} ({formatIndianNumber(orderStatus.returned)} orders)
        </span>
        <span className="rounded-full border border-danger/40 bg-danger/10 px-3 py-1 text-xs font-bold text-danger">
          Cancellation rate: {formatPercent(orderStatus.cancellationRatePct)} ({formatIndianNumber(orderStatus.cancelled)} orders)
        </span>
        <span className="rounded-full border border-border-c bg-canvas px-3 py-1 text-xs font-bold text-ink" title={formatINRFull(lostSalesTotal)}>
          Lost sales: {formatINRCompact(lostSalesTotal)}
        </span>
      </div>
      <div className="mt-3 grid gap-6 xl:grid-cols-3">
        <div>
          {lossTable(
            analytics.categoryLoss.map((c) => ({
              name: c.category,
              returnedCount: c.returnedCount,
              cancelledCount: c.cancelledCount,
              totalLostSalesINR: c.totalLostSalesINR,
            })),
            "Loss by category"
          )}
        </div>
        <div>
          {lossTable(
            lossByPayment.map((c) => ({
              name: c.name,
              returnedCount: c.returnedCount,
              cancelledCount: c.cancelledCount,
              totalLostSalesINR: c.totalLostSalesINR,
            })),
            "Loss by payment method"
          )}
        </div>
        <div>
          {lossTable(
            lossByState.map((c) => ({
              name: c.name,
              returnedCount: c.returnedCount,
              cancelledCount: c.cancelledCount,
              totalLostSalesINR: c.totalLostSalesINR,
            })),
            "Loss by state"
          )}
        </div>
      </div>
    </section>
  );
}
