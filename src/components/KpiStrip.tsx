// Compact 6-KPI strip pinned below the slicers across all sidebar views.
"use client";

import { KpiCard } from "@/components/KpiCard";
import { formatINRCompact, formatINRFull, formatIndianNumber, formatPercent } from "@/lib/analytics";
import type { KPIOverview } from "@/types/sales";

export default function KpiStrip({ kpis }: { kpis: KPIOverview }) {
  return (
    <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <KpiCard
        label="Total Sales"
        value={formatINRCompact(kpis.totalSales)}
        sub={formatINRFull(kpis.totalSales)}
        accentClass="bg-teal"
      />
      <KpiCard
        label="Total Profit"
        value={formatINRCompact(kpis.totalProfit)}
        sub={formatINRFull(kpis.totalProfit)}
        accentClass="bg-orange"
      />
      <KpiCard
        label="Total Orders"
        value={formatIndianNumber(kpis.totalOrders)}
        sub={`${formatIndianNumber(kpis.totalUnitsSold)} units sold`}
        accentClass="bg-blue"
      />
      <KpiCard
        label="Total Units Sold"
        value={formatIndianNumber(kpis.totalUnitsSold)}
        sub={`Across ${formatIndianNumber(kpis.totalOrders)} orders`}
        accentClass="bg-squid-ink"
      />
      <KpiCard
        label="Average Order Value"
        value={formatINRFull(Math.round(kpis.averageOrderValue))}
        sub="Per order in this slice"
        accentClass="bg-teal"
      />
      <KpiCard
        label="Profit Margin"
        value={formatPercent(kpis.profitMarginPct)}
        accentClass={kpis.profitMarginPct >= 20 ? "bg-success" : "bg-amber"}
        badge={
          <span
            className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
              kpis.profitMarginPct >= 20
                ? "bg-success/10 text-success"
                : "bg-amber/10 text-amber"
            }`}
          >
            {kpis.profitMarginPct >= 20 ? "Healthy" : "Watch closely"}
          </span>
        }
      />
    </div>
  );
}
