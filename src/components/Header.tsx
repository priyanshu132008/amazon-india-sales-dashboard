// Sticky top header: mobile nav toggle, view title, slice indicator, actions.
"use client";

import { Bot, Download, Menu, RotateCcw, Sparkles } from "lucide-react";

export function AmazonWordmark() {
  return (
    <svg
      viewBox="0 0 104 34"
      width="110"
      height="36"
      role="img"
      aria-label="amazon.in"
      className="shrink-0"
    >
      <text
        x="0"
        y="21"
        fontSize="20"
        fontWeight="700"
        letterSpacing="-0.4"
        fill="#FFFFFF"
        fontFamily="var(--font-ember)"
      >
        amazon.in
      </text>
      {/* Signature smile: sweeps under the word and flicks up at the z */}
      <path
        d="M7 24.5 C 28 32, 50 32, 64 25.5"
        fill="none"
        stroke="#FF9900"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <polygon points="63,20 72.5,24 64,28.5" fill="#FF9900" />
    </svg>
  );
}

type HeaderProps = {
  viewLabel: string;
  filteredCount: number;
  totalCount: number;
  activeFilterCount: number;
  isFiltered: boolean;
  onOpenCopilot: () => void;
  onReset: () => void;
  onToggleSidebar: () => void;
  /** Null disables export (empty slice). */
  onExportCsv: (() => void) | null;
};

export default function Header({
  viewLabel,
  filteredCount,
  totalCount,
  activeFilterCount,
  isFiltered,
  onOpenCopilot,
  onReset,
  onToggleSidebar,
  onExportCsv,
}: HeaderProps) {
  return (
    <header className="bg-obsidian font-ember text-white">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        {/* Left: mobile menu + current view */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Open navigation"
            className="rounded-md border border-white/25 bg-white/10 p-2 transition-colors hover:bg-white/20 md:hidden"
          >
            <Menu size={16} aria-hidden="true" />
          </button>
          <h1 className="truncate text-sm font-bold sm:text-base">{viewLabel}</h1>
        </div>

        {/* Right: slice indicator + filter count + actions */}
        <div className="ml-auto flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="num text-xs text-white/70 sm:text-sm">
            Showing{" "}
            <span className="num-mono font-semibold text-white">
              {filteredCount.toLocaleString("en-IN")}
            </span>{" "}
            of <span className="num-mono">{totalCount.toLocaleString("en-IN")}</span>{" "}
            orders
          </span>

          {activeFilterCount > 0 && (
            <span className="flex items-center gap-1 rounded-full border border-orange/40 bg-orange/15 px-2.5 py-0.5 text-xs font-bold text-orange">
              <Sparkles size={12} aria-hidden="true" />
              {activeFilterCount} active
            </span>
          )}

          <button
            type="button"
            onClick={() => onExportCsv?.()}
            disabled={!onExportCsv}
            aria-label="Export filtered orders as CSV"
            className="flex items-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-3 py-2 text-sm font-medium transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download size={15} aria-hidden="true" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={!isFiltered}
            className="flex items-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-3 py-2 text-sm font-medium transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw size={15} aria-hidden="true" />
            Reset Filters
          </button>

          <button
            type="button"
            onClick={onOpenCopilot}
            className="flex items-center gap-1.5 rounded-md bg-orange px-3 py-2 text-sm font-bold text-ink transition-colors hover:bg-amber"
          >
            <Bot size={16} aria-hidden="true" />
            Ask AI Analyst
            {activeFilterCount > 0 && (
              <span className="num rounded-full bg-obsidian px-1.5 text-[11px] font-bold text-orange">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
