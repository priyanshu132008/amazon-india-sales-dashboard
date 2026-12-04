// Zero-results empty state with a prominent reset button.
"use client";

import { SearchX } from "lucide-react";

export default function EmptyFilterState({
  onReset,
}: {
  onReset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl rounded-lg border border-border-c bg-card p-8 text-center">
      <SearchX size={40} className="mx-auto text-muted" aria-hidden="true" />
      <h2 className="mt-4 text-lg font-bold text-ink">No orders match your filters</h2>
      <p className="mt-2 text-sm text-muted">
        The current combination of year, category, fulfillment, payment method,
        and state returns zero orders. Reset all filters to see the full dataset.
      </p>
      <button
        type="button"
        onClick={onReset}
        className="mt-5 rounded-md bg-orange px-5 py-2.5 text-sm font-bold text-ink transition-colors hover:bg-amber"
      >
        Reset All Filters
      </button>
    </div>
  );
}
