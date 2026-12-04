// Client shell: sidebar multi-view layout, slicer state, memoized analytics,
// pinned KPI strip, and the AI Analyst drawer.
"use client";

import { useMemo, useState } from "react";
import { Award, MapPinned, ShieldAlert, TrendingUp } from "lucide-react";
import DashboardHeader from "@/components/Header";
import GlobalSlicers from "@/components/GlobalSlicers";
import EmptyFilterState from "@/components/EmptyFilterState";
import Sidebar, { VIEW_LABEL, type DashboardView } from "@/components/Sidebar";
import KpiStrip from "@/components/KpiStrip";
import AiAnalystDrawer from "@/components/AiAnalystDrawer";
import DeepInsightsModule from "@/components/modules/DeepInsightsModule";
import SalesProfitModule from "@/components/modules/SalesProfitModule";
import CategoryProductModule from "@/components/modules/CategoryProductModule";
import OrderStatusModule from "@/components/modules/OrderStatusModule";
import ChannelGeoModule from "@/components/modules/ChannelGeoModule";
import {
  computeDashboardAnalytics,
  DEFAULT_FILTERS,
  filterOrders,
  ordersToCsv,
} from "@/lib/analytics";
import { buildAnalyticsContext } from "@/lib/analyticsContext";
import type { FilterState, OrderRecord } from "@/types/sales";

const FILTER_KEYS = [
  "year",
  "category",
  "fulfillment",
  "paymentMethod",
  "shipState",
] as const;

export default function DashboardClient({ orders }: { orders: OrderRecord[] }) {
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [isCopilotOpen, setCopilotOpen] = useState(false);
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [view, setView] = useState<DashboardView>("overview");

  const analytics = useMemo(
    () => computeDashboardAnalytics(orders, filters),
    [orders, filters]
  );
  const sliceOrders = useMemo(() => filterOrders(orders, filters), [orders, filters]);
  const analyticsContext = useMemo(
    () => buildAnalyticsContext(orders, filters),
    [orders, filters]
  );
  const fullContext = useMemo(
    () => buildAnalyticsContext(orders, DEFAULT_FILTERS),
    [orders]
  );

  const filteredCount = analytics.kpis.totalOrders;
  const activeFilterCount = FILTER_KEYS.filter(
    (k) => filters[k] !== "All"
  ).length;
  const isFiltered = activeFilterCount > 0;

  const insightIcons = [TrendingUp, Award, ShieldAlert, MapPinned];

  const openCopilot = () => setCopilotOpen(true);
  const resetFilters = () => setFilters(DEFAULT_FILTERS);
  const exportCsv = () => {
    if (sliceOrders.length === 0) return;
    const blob = new Blob([ordersToCsv(sliceOrders)], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "amazon-india-orders-filtered.csv";
    link.click();
    URL.revokeObjectURL(url);
  };
  const changeView = (v: DashboardView) => {
    setView(v);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen">
      {/* Skip link for keyboard users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-ink"
      >
        Skip to main content
      </a>

      <div className="flex">
        <Sidebar
          view={view}
          onView={changeView}
          analytics={analytics}
          mobileOpen={isSidebarOpen}
          onCloseMobile={() => setSidebarOpen(false)}
          onOpenCopilot={openCopilot}
        />

        <div className="min-w-0 flex-1">
          {/* Unified sticky bar: header + slicers in one block so nothing
              scrolls through a gap between them. */}
          <div className="sticky top-0 z-30 border-b border-white/10 bg-obsidian shadow-md">
            <DashboardHeader
              viewLabel={VIEW_LABEL[view]}
              filteredCount={filteredCount}
              totalCount={orders.length}
              activeFilterCount={activeFilterCount}
              isFiltered={isFiltered}
              onOpenCopilot={openCopilot}
              onReset={resetFilters}
              onToggleSidebar={() => setSidebarOpen(true)}
              onExportCsv={filteredCount > 0 ? exportCsv : null}
            />
            <GlobalSlicers
              options={analytics.filterOptions}
              filters={filters}
              onChange={setFilters}
            />
          </div>

          <main id="main-content" className="px-4 py-5 sm:px-6">
            {/* Pinned executive KPI strip: visible on every view */}
            <KpiStrip kpis={analytics.kpis} />

            {filteredCount === 0 ? (
              <EmptyFilterState onReset={resetFilters} />
            ) : (
              <>
                {view === "overview" && (
                  <div className="grid gap-4">
                    <section
                      aria-label="Executive insights"
                      className="rounded-lg border border-border-c border-l-4 border-l-orange bg-card p-5"
                    >
                      <h2 className="text-sm font-bold uppercase tracking-wide text-muted">
                        Executive Insights
                      </h2>
                      <div className="mt-3 grid gap-3 md:grid-cols-2">
                        {analytics.insightBullets.map((bullet, i) => {
                          const Icon = insightIcons[i] ?? TrendingUp;
                          return (
                            <p
                              key={i}
                              className="flex items-start gap-2 text-sm leading-relaxed text-ink"
                            >
                              <Icon
                                size={16}
                                className="mt-0.5 shrink-0 text-teal"
                                aria-hidden="true"
                              />
                              <span>{bullet}</span>
                            </p>
                          );
                        })}
                      </div>
                    </section>
                    <SalesProfitModule analytics={analytics} />
                  </div>
                )}

                {view === "catalog" && <CategoryProductModule analytics={analytics} />}
                {view === "orders" && <OrderStatusModule analytics={analytics} />}
                {view === "channels" && (
                  <ChannelGeoModule
                    analytics={analytics}
                    filters={filters}
                    onFilters={setFilters}
                  />
                )}
                {view === "insights" && (
                  <DeepInsightsModule orders={sliceOrders} analytics={analytics} />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      <AiAnalystDrawer
        open={isCopilotOpen}
        onClose={() => setCopilotOpen(false)}
        filters={filters}
        context={analyticsContext}
        fullContext={fullContext}
      />
    </div>
  );
}
