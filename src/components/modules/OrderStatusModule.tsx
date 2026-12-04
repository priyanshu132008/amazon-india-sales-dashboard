// Module 3: order status KPIs, status donut, and category revenue loss.
"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ShieldAlert } from "lucide-react";
import { KpiCard } from "@/components/KpiCard";
import { formatINRCompact, formatINRFull, formatIndianNumber, formatPercent } from "@/lib/analytics";
import type { CategoryLossMetric, DashboardAnalytics } from "@/types/sales";

const AXIS_TICK = { fontSize: 12, fill: "#565959" };

const STATUS_COLORS: Record<string, string> = {
  Delivered: "#067D62",
  Shipped: "#0073BB",
  Returned: "#E47911",
  Cancelled: "#B12704",
};

type StatusTooltipProps = {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string }[];
  label?: string;
};

type LossTooltipProps = {
  active?: boolean;
  label?: string;
  payload?: { payload?: CategoryLossMetric }[];
};

function LossTooltip({ active, payload, label }: LossTooltipProps) {
  if (!active || !payload?.[0]?.payload) return null;
  const c = payload[0].payload;
  return (
    <div className="rounded-md border border-border-c bg-card px-3 py-2 text-xs shadow-md">
      <p className="font-bold text-ink">{label}</p>
      <p className="num mt-1">Returned: {formatIndianNumber(c.returnedCount)} orders</p>
      <p className="num">Cancelled: {formatIndianNumber(c.cancelledCount)} orders</p>
      <p className="num">Returned sales: {formatINRFull(c.returnedSalesINR)}</p>
      <p className="num">Cancelled sales: {formatINRFull(c.cancelledSalesINR)}</p>
      <p className="num font-bold text-danger">
        Total lost: {formatINRCompact(c.totalLostSalesINR)}
      </p>
    </div>
  );
}

export default function OrderStatusModule({
  analytics,
}: {
  analytics: DashboardAnalytics;
}) {
  const { orderStatus: s, categoryLoss } = analytics;
  const totalStatus = s.delivered + s.shipped + s.returned + s.cancelled;
  const pct = (n: number) => (totalStatus === 0 ? 0 : (n / totalStatus) * 100);

  const statusData = [
    { name: "Delivered", value: s.delivered },
    { name: "Shipped", value: s.shipped },
    { name: "Returned", value: s.returned },
    { name: "Cancelled", value: s.cancelled },
  ].filter((d) => d.value > 0);

  const worstLoss = categoryLoss[0];
  const totalLostSales = categoryLoss.reduce((sum, c) => sum + c.totalLostSalesINR, 0);

  return (
    <section className="rounded-lg border border-border-c bg-card p-5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-ink">Order Status &amp; Revenue Loss</h2>
          <p className="mt-0.5 text-sm text-muted">
            How many orders are successfully completed and how many are being lost?
          </p>
        </div>
        {worstLoss && (
          <span className="flex items-center gap-1.5 rounded-full border border-danger/30 bg-danger/10 px-3 py-1 text-xs font-semibold text-danger">
            <ShieldAlert size={13} aria-hidden="true" />
            {formatINRCompact(totalLostSales)} lost · {worstLoss.category} worst
          </span>
        )}
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="Delivered Orders"
          value={formatIndianNumber(s.delivered)}
          sub={`${formatPercent(pct(s.delivered))} of all orders`}
          accentClass="bg-success"
        />
        <KpiCard
          label="Shipped Orders"
          value={formatIndianNumber(s.shipped)}
          sub={`${formatPercent(pct(s.shipped))} of all orders`}
          accentClass="bg-blue"
        />
        <KpiCard
          label="Returned Orders"
          value={formatIndianNumber(s.returned)}
          sub={`${formatPercent(pct(s.returned))} of all orders`}
          accentClass="bg-amber"
        />
        <KpiCard
          label="Cancelled Orders"
          value={formatIndianNumber(s.cancelled)}
          sub={`${formatPercent(pct(s.cancelled))} of all orders`}
          accentClass="bg-danger"
        />
        <KpiCard
          label="Return Rate"
          value={formatPercent(s.returnRatePct)}
          sub="Returned ÷ total orders"
          accentClass="bg-amber"
        />
        <KpiCard
          label="Cancellation Rate"
          value={formatPercent(s.cancellationRatePct)}
          sub="Cancelled ÷ total orders"
          accentClass="bg-danger"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {/* Left: status distribution donut */}
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
            Order Status Distribution
          </h3>
          {totalStatus === 0 ? (
            <p className="mt-3 text-sm text-muted">
              No orders in this slice.
            </p>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={70}
                    outerRadius={105}
                    paddingAngle={2}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  >
                    {statusData.map((d) => (
                      <Cell key={d.name} fill={STATUS_COLORS[d.name]} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={
                      <StatusTooltipWithShare
                        total={totalStatus}
                      />
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} iconSize={10} />
                </PieChart>
              </ResponsiveContainer>
              <p className="num-mono -mt-2 text-center text-sm text-muted">
                {formatIndianNumber(totalStatus)} orders in this slice
              </p>
            </>
          )}
        </div>

        {/* Right: category-wise losses */}
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
            Returns &amp; Cancellations by Category
          </h3>
          {categoryLoss.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              No returned or cancelled orders in this slice.
            </p>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={categoryLoss}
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
                    tickFormatter={(v: number) => formatIndianNumber(v)}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={150}
                    tick={AXIS_TICK}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: string) => v}
                  />
                  <Tooltip content={<LossTooltip />} cursor={{ fill: "#0F11110A" }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} iconSize={10} />
                  <Bar
                    dataKey="returnedCount"
                    name="Returned"
                    fill="#E47911"
                    barSize={13}
                    radius={[0, 4, 4, 0]}
                  />
                  <Bar
                    dataKey="cancelledCount"
                    name="Cancelled"
                    fill="#B12704"
                    barSize={13}
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>

              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <caption className="mb-1 text-left text-sm font-bold uppercase tracking-wide text-muted">
                    Category revenue loss
                  </caption>
                  <thead>
                    <tr className="border-b border-border-c text-muted">
                      <th scope="col" className="py-2 pr-2 font-semibold">Category</th>
                      <th scope="col" className="py-2 pr-2 text-right font-semibold">Returned</th>
                      <th scope="col" className="py-2 pr-2 text-right font-semibold">Cancelled</th>
                      <th scope="col" className="py-2 pr-2 text-right font-semibold">Lost Sales</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-c">
                    {categoryLoss.map((c) => (
                      <tr key={c.category} className="hover:bg-canvas">
                        <td className="py-2 pr-2 font-semibold text-ink">{c.category}</td>
                        <td className="num py-2 pr-2 text-right">{formatIndianNumber(c.returnedCount)}</td>
                        <td className="num py-2 pr-2 text-right">{formatIndianNumber(c.cancelledCount)}</td>
                        <td
                          className="num py-2 pr-2 text-right font-bold text-danger"
                          title={formatINRFull(c.totalLostSalesINR)}
                        >
                          {formatINRCompact(c.totalLostSalesINR)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

// Tooltip with exact per-slice share, computed against the full status total.
type StatusShareTooltipProps = StatusTooltipProps & { total: number };
function StatusTooltipWithShare({
  active,
  payload,
  total,
}: StatusShareTooltipProps) {
  if (!active || !payload?.length || payload[0].value === undefined) return null;
  const d = payload[0];
  const share = total === 0 ? 0 : ((d.value ?? 0) / total) * 100;
  return (
    <div className="rounded-md border border-border-c bg-card px-3 py-2 text-xs shadow-md">
      <p className="text-sm font-bold text-ink">{d.name}</p>
      <p className="num mt-1 text-ink">{formatIndianNumber(d.value ?? 0)} orders</p>
      <p className="num text-muted">{formatPercent(share)} of all orders</p>
    </div>
  );
}
