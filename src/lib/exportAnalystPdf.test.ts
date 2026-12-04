import { describe, it, expect } from "vitest";
import salesData from "@/data/salesData.json";
import { computeOverviewKPIs, DEFAULT_FILTERS } from "@/lib/analytics";
import { exportAnalystPdf } from "@/lib/exportAnalystPdf";
import type { OrderRecord, FilterState } from "@/types/sales";

const orders = salesData as OrderRecord[];

describe("exportAnalystPdf", () => {
  const kpis = computeOverviewKPIs(orders);
  const filters: FilterState = {
    ...DEFAULT_FILTERS,
    year: "2025",
    shipState: "Maharashtra",
  };

  it("returns a real PDF document with the analysis content", () => {
    const bytes = new Uint8Array(
      exportAnalystPdf({
        title: "AI Business Analysis",
        filters,
        orderCount: kpis.totalOrders,
        kpis,
        qa: [
          {
            q: "Where are we leaking the most margin?",
            a: "**Margin sits at 21.29%.**\n- Electronics returns cost Rs 12.3 L.\n- Recommendation: tighten COD checks.",
          },
        ],
      })
    );
    // PDF magic number and a non-trivial size
    const header = String.fromCharCode(...bytes.slice(0, 5));
    expect(header).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(1000);
  });

  it("handles multi-question threads and long answers with pagination", () => {
    const bytes = new Uint8Array(
      exportAnalystPdf({
        title: "Full Executive Report",
        filters: DEFAULT_FILTERS,
        orderCount: kpis.totalOrders,
        kpis,
        qa: [
          { q: "Overall performance?", a: "takeaway\n- bullet\n- bullet\n- bullet\nrecommendation here." },
          { q: "Second long question about returns?".repeat(8), a: "Answer line. ".repeat(400) },
        ],
      })
    );
    expect(String.fromCharCode(...bytes.slice(0, 5))).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(4000); // multi-page output
  });
});
