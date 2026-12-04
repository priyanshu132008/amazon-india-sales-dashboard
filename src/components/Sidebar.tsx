// Left sidebar: brand header, 5 nav views with badge counts, AI trigger card.
"use client";

import {
  Banknote,
  Bot,
  LayoutDashboard,
  MapPinned,
  Package,
  ShieldAlert,
  X,
} from "lucide-react";
import { AmazonWordmark } from "@/components/Header";
import { formatIndianNumber } from "@/lib/analytics";
import type { DashboardAnalytics } from "@/types/sales";

export type DashboardView =
  | "overview"
  | "catalog"
  | "orders"
  | "channels"
  | "insights";

export const VIEW_LABEL: Record<DashboardView, string> = {
  overview: "Overview & Trends",
  catalog: "Categories & Products",
  orders: "Orders & Revenue Loss",
  channels: "Channels & Geography",
  insights: "Deep Insights",
};

type SidebarProps = {
  view: DashboardView;
  onView: (view: DashboardView) => void;
  analytics: DashboardAnalytics;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenCopilot: () => void;
};

const NAV_ICONS = {
  overview: LayoutDashboard,
  catalog: Package,
  orders: ShieldAlert,
  channels: MapPinned,
  insights: Banknote,
} as const;

function badgeFor(view: DashboardView, analytics: DashboardAnalytics): string {
  switch (view) {
    case "overview":
      return formatIndianNumber(analytics.monthlyTrend.length);
    case "catalog":
      return formatIndianNumber(analytics.categoryMetrics.length);
    case "orders":
      return `${formatIndianNumber(analytics.orderStatus.returned + analytics.orderStatus.cancelled)} lost`;
    case "channels":
      return formatIndianNumber(analytics.stateMetrics.length);
    case "insights":
      return formatIndianNumber(analytics.kpis.totalOrders);
  }
}

function SidebarContent({
  view,
  onView,
  analytics,
  onOpenCopilot,
}: Omit<SidebarProps, "mobileOpen" | "onCloseMobile">) {
  const views: DashboardView[] = ["overview", "catalog", "orders", "channels", "insights"];
  return (
    <div className="flex h-full flex-col bg-obsidian text-white">
      <div className="border-b border-white/10 px-4 py-4">
        <AmazonWordmark />
      </div>

      <nav aria-label="Dashboard views" className="flex-1 overflow-y-auto p-3">
        <p className="px-2 pb-2 text-[10px] font-bold uppercase tracking-wider text-white/40">
          Dashboard views
        </p>
        <ul className="space-y-1">
          {views.map((v) => {
            const Icon = NAV_ICONS[v];
            const active = view === v;
            return (
              <li key={v}>
                <button
                  type="button"
                  onClick={() => onView(v)}
                  aria-current={active ? "page" : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                    active
                      ? "bg-white/10 text-orange"
                      : "text-white/70 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon size={16} className="shrink-0" aria-hidden="true" />
                  <span className="flex-1">{VIEW_LABEL[v]}</span>
                  <span
                    className={`num rounded-full px-1.5 text-[10px] font-bold ${
                      active ? "bg-orange/20 text-orange" : "bg-white/10 text-white/60"
                    }`}
                  >
                    {badgeFor(v, analytics)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* pb-14 keeps the card clear of bottom-left viewport overlays */}
      <div className="border-t border-white/10 px-3 pb-14 pt-3">
        <button
          type="button"
          onClick={onOpenCopilot}
          className="w-full rounded-md bg-orange px-3 py-3 text-left transition-colors hover:bg-amber"
        >
          <span className="flex items-center gap-2 text-sm font-bold text-ink">
            <Bot size={16} aria-hidden="true" />
            Ask AI Analyst
          </span>
          <span className="mt-0.5 block text-[11px] text-ink/70">
            Analyze the current filtered slice
          </span>
        </button>
      </div>
    </div>
  );
}

export default function Sidebar(props: SidebarProps) {
  const { mobileOpen, onCloseMobile } = props;
  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden w-60 shrink-0 md:block">
        <div className="fixed inset-y-0 left-0 z-30 w-60">
          <SidebarContent {...props} />
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 md:hidden"
          role="presentation"
          onClick={onCloseMobile}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Dashboard navigation"
            className="h-full w-60"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-full flex-col">
              <button
                type="button"
                aria-label="Close navigation"
                onClick={onCloseMobile}
                className="absolute right-2 top-2 z-10 rounded-md bg-white/10 p-1.5 text-white hover:bg-white/20"
              >
                <X size={16} aria-hidden="true" />
              </button>
              <div className="flex-1 overflow-y-auto">
                <SidebarContent {...props} />
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
