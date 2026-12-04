// Module 4: payment and fulfillment channels, geographic state performance.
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
import { MapPin } from "lucide-react";
import { formatINRCompact, formatINRFull, formatIndianNumber, formatPercent } from "@/lib/analytics";
import type {
  DashboardAnalytics,
  FilterState,
  StateMetric,
} from "@/types/sales";

const AXIS_TICK = { fontSize: 12, fill: "#565959" };

type ChannelTooltipProps = {
  active?: boolean;
  label?: string;
  payload?: { payload?: { name: string; sales: number; profit: number; orders: number; salesSharePct: number; marginPct: number } }[];
};

function ChannelTooltip({ active, payload, label }: ChannelTooltipProps) {
  if (!active || !payload?.[0]?.payload) return null;
  const c = payload[0].payload;
  return (
    <div className="rounded-md border border-border-c bg-card px-3 py-2 text-xs shadow-md">
      <p className="font-bold text-ink">{label}</p>
      <p className="num mt-1">Sales: {formatINRFull(c.sales)} ({formatPercent(c.salesSharePct)} share)</p>
      <p className="num">Profit: {formatINRFull(c.profit)}</p>
      <p className="num">Orders: {formatIndianNumber(c.orders)}</p>
      <p className="num">Margin: {formatPercent(c.marginPct)}</p>
    </div>
  );
}

type SortKey = "sales" | "profit" | "orders" | "marginPct";
const SORT_KEYS: SortKey[] = ["sales", "profit", "orders", "marginPct"];
const SORT_LABEL: Record<SortKey, string> = {
  sales: "Sales",
  profit: "Profit",
  orders: "Orders",
  marginPct: "Margin %",
};

export default function ChannelGeoModule({
  analytics,
  filters,
  onFilters,
}: {
  analytics: DashboardAnalytics;
  filters: FilterState;
  onFilters: (next: FilterState) => void;
}) {
  const { paymentMetrics, fulfillmentMetrics, stateMetrics } = analytics;
  const [sortKey, setSortKey] = useState<SortKey>("sales");

  const stateRank = useMemo(
    () => new Map(stateMetrics.map((s, i) => [s.state, i + 1])),
    [stateMetrics]
  );
  const sortedStates = useMemo(
    () => [...stateMetrics].sort((a, b) => b[sortKey] - a[sortKey]),
    [stateMetrics, sortKey]
  );

  const toggleState = (state: string) => {
    onFilters({ ...filters, shipState: filters.shipState === state ? "All" : state });
  };

  const topState = stateMetrics[0];
  const topPayment = paymentMetrics[0];

  return (
    <section className="rounded-lg border border-border-c bg-card p-5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-ink">
            Payment, Fulfillment &amp; Geographic Performance
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Which payment methods, fulfillment methods and states are generating business?
          </p>
        </div>
        {topState && topPayment && (
          <span className="flex items-center gap-1.5 rounded-full border border-blue/30 bg-blue/10 px-3 py-1 text-xs font-semibold text-blue">
            <MapPin size={13} aria-hidden="true" />
            {topState.state} leads states · {topPayment.name} leads payments
          </span>
        )}
      </header>

      {/* Top row: channel cards */}
      <div className="mt-4 grid gap-6 xl:grid-cols-2">
        <div className="rounded-md border border-border-c bg-card p-4">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
            Sales &amp; Profit by Payment Method
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart
              data={paymentMetrics}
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
                dataKey="name"
                width={150}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<ChannelTooltip />} cursor={{ fill: "#0F11110A" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} iconSize={10} />
              <Bar dataKey="sales" name="Sales" fill="#007185" barSize={12} radius={[0, 4, 4, 0]} />
              <Bar dataKey="profit" name="Profit" fill="#FF9900" barSize={12} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-2 flex flex-wrap gap-2">
            {paymentMetrics.map((p) => (
              <span
                key={p.name}
                className="num rounded-full border border-teal/30 bg-teal/10 px-2.5 py-0.5 text-[11px] font-semibold text-teal"
                title={formatINRFull(p.sales)}
              >
                {p.name}: {formatPercent(p.salesSharePct)}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-md border border-border-c bg-card p-4">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
            Sales &amp; Profit by Fulfillment Method
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart
              data={fulfillmentMetrics}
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
                dataKey="name"
                width={150}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<ChannelTooltip />} cursor={{ fill: "#0F11110A" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} iconSize={10} />
              <Bar dataKey="sales" name="Sales" fill="#007185" barSize={16} radius={[0, 4, 4, 0]} />
              <Bar dataKey="profit" name="Profit" fill="#FF9900" barSize={16} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-2 flex flex-wrap gap-2">
            {fulfillmentMetrics.map((f) => (
              <span
                key={f.name}
                className="num rounded-full border border-border-c bg-canvas px-2.5 py-0.5 text-[11px] font-semibold text-ink"
              >
                {f.name}: {formatIndianNumber(f.orders)} orders · {formatPercent(f.marginPct)} margin
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom row: geographic performance */}
      <h3 className="mt-6 text-sm font-bold uppercase tracking-wide text-muted">
        State-wise Performance
      </h3>
      <div className="mt-3 grid gap-6 xl:grid-cols-2">
        <div>
          <ResponsiveContainer width="100%" height={380}>
            <BarChart
              data={stateMetrics}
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
                dataKey="state"
                width={110}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<ChannelTooltip />} cursor={{ fill: "#0F11110A" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} iconSize={10} />
              <Bar dataKey="sales" name="Sales" fill="#007185" barSize={12} radius={[0, 4, 4, 0]} />
              <Bar dataKey="profit" name="Profit" fill="#FF9900" barSize={12} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted">
              Click a state row to filter the whole dashboard. Active state:{" "}
              <span className="font-bold text-teal">{filters.shipState}</span>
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
                  <th scope="col" className="py-2 pr-2 font-semibold">State</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Orders</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Sales</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Profit</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Share</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-c">
                {sortedStates.map((st: StateMetric) => {
                  const rank = stateRank.get(st.state) ?? 0;
                  const selected = filters.shipState === st.state;
                  return (
                    <tr
                      key={st.state}
                      role="button"
                      tabIndex={0}
                      aria-pressed={selected}
                      onClick={() => toggleState(st.state)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleState(st.state);
                        }
                      }}
                      className={`cursor-pointer transition-colors ${
                        selected ? "bg-teal/10" : "hover:bg-canvas"
                      }`}
                    >
                      <td className="num-mono py-2 pr-2 font-bold text-teal">#{rank}</td>
                      <td className={`py-2 pr-2 font-semibold ${selected ? "text-teal" : "text-ink"}`}>
                        {st.state}
                      </td>
                      <td className="num py-2 pr-2 text-right">{formatIndianNumber(st.orders)}</td>
                      <td
                        className="num py-2 pr-2 text-right font-semibold text-ink"
                        title={formatINRFull(st.sales)}
                      >
                        {formatINRCompact(st.sales)}
                      </td>
                      <td className="num py-2 pr-2 text-right" title={formatINRFull(st.profit)}>
                        {formatINRCompact(st.profit)}
                      </td>
                      <td className="num py-2 pr-2 text-right">{formatPercent(st.salesSharePct)}</td>
                      <td className="num py-2 text-right">{formatPercent(st.marginPct)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
