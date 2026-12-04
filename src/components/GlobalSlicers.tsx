// Sticky global slicer bar: 5 native selects + removable active-filter tags.
"use client";

import { X } from "lucide-react";
import { DEFAULT_FILTERS } from "@/lib/analytics";
import type { FilterOptions, FilterState, FilterYear } from "@/types/sales";

type GlobalSlicersProps = {
  options: FilterOptions;
  filters: FilterState;
  onChange: (next: FilterState) => void;
};

type SlicerDef = {
  key: keyof FilterState;
  label: string;
  allLabel: string;
  values: string[];
};

export default function GlobalSlicers({
  options,
  filters,
  onChange,
}: GlobalSlicersProps) {
  const slicers: SlicerDef[] = [
    { key: "year", label: "Year", allLabel: "All Years", values: options.years },
    { key: "category", label: "Category", allLabel: "All Categories", values: options.categories },
    { key: "fulfillment", label: "Fulfillment", allLabel: "All Channels", values: options.fulfillments },
    { key: "paymentMethod", label: "Payment Method", allLabel: "All Methods", values: options.paymentMethods },
    { key: "shipState", label: "Ship State", allLabel: "All States (10)", values: options.shipStates },
  ];

  const onSelect = (key: keyof FilterState, value: string) => {
    onChange({
      ...filters,
      [key]: key === "year" ? (value as FilterYear) : value,
    });
  };

  const activeTags = slicers.filter((s) => filters[s.key] !== "All");

  return (
    <div className="bg-squid-ink font-ember">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
        <div className="flex flex-wrap gap-3 sm:gap-4">
          {slicers.map((s) => {
            const active = filters[s.key] !== "All";
            return (
              <label key={s.key} className="flex min-w-36 flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-wide text-white/70">
                  {s.label}
                </span>
                <select
                  value={filters[s.key]}
                  onChange={(e) => onSelect(s.key, e.target.value)}
                  aria-label={`Filter by ${s.label}`}
                  className={`w-full rounded-md border bg-card px-2.5 py-2 text-sm text-ink transition-colors ${
                    active
                      ? "border-orange ring-1 ring-orange"
                      : "border-transparent hover:border-orange/60"
                  }`}
                >
                  <option value="All">{s.allLabel}</option>
                  {s.values.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>

        {activeTags.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {activeTags.map((s) => (
              <span
                key={s.key}
                className="flex items-center gap-1 rounded-full border border-orange/50 bg-orange/15 px-2.5 py-0.5 text-xs font-bold text-orange"
              >
                {s.label}: {filters[s.key]}
                <button
                  type="button"
                  aria-label={`Remove ${s.label} filter`}
                  className="rounded-full transition-colors hover:text-white"
                  onClick={() => onSelect(s.key, "All")}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={() => onChange(DEFAULT_FILTERS)}
              className="text-xs font-bold text-orange underline-offset-2 hover:text-white hover:underline"
            >
              Clear all
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
