// Client-side executive PDF export for AI Analyst outputs.
// jsPDF core fonts have no rupee glyph, so currency renders as "Rs ...".
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  formatINRCompact,
  formatINRFull,
  formatIndianNumber,
  formatPercent,
} from "@/lib/analytics";
import type { FilterState, KPIOverview } from "@/types/sales";

const rs = (s: string) => s.replace(/₹/g, "Rs ");
const moneyFull = (v: number) => rs(formatINRFull(v));
const moneyCompact = (v: number) => rs(formatINRCompact(v));

export type AnalystQa = { q: string; a: string };

export type AnalystPdfInput = {
  title: string;
  filters: FilterState;
  orderCount: number;
  kpis: KPIOverview;
  qa: AnalystQa[];
};

const MARGIN = 44;

function filterText(f: FilterState): string {
  const parts = [
    `Year: ${f.year}`,
    `Category: ${f.category}`,
    `Fulfillment: ${f.fulfillment}`,
    `Payment: ${f.paymentMethod}`,
    `State: ${f.shipState}`,
  ];
  return parts.join("  |  ");
}

/** Plain-text version of model markdown: strips **, keeps hyphen bullets. */
function plainAnswer(text: string): string {
  return text.replace(/\*\*/g, "");
}

export function exportAnalystPdf(input: AnalystPdfInput): ArrayBuffer {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const textW = pageW - MARGIN * 2;
  let y = 64;

  const ensureSpace = (need: number) => {
    if (y + need > pageH - 52) {
      doc.addPage();
      y = MARGIN;
    }
  };

  // Title block
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("Amazon.in Executive AI Business Analysis", MARGIN, y);
  y += 16;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(input.title || "AI Analyst Report", MARGIN, y);
  y += 12;
  doc.setFontSize(8);
  doc.text(`Generated: ${new Date().toLocaleString("en-IN")}`, MARGIN, y);
  y += 11;
  doc.text(filterText(input.filters), MARGIN, y);
  y += 11;
  doc.text(`Orders analyzed: ${formatIndianNumber(input.orderCount)}`, MARGIN, y);
  y += 14;
  doc.setDrawColor(213, 217, 217);
  doc.line(MARGIN, y, pageW - MARGIN, y);
  y += 16;

  // Executive KPI table
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("Executive KPI Summary", MARGIN, y);
  y += 6;
  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN, right: MARGIN },
    head: [["Total Sales", "Total Profit", "Orders", "Units", "AOV", "Margin"]],
    body: [
      [
        moneyCompact(input.kpis.totalSales),
        moneyCompact(input.kpis.totalProfit),
        formatIndianNumber(input.kpis.totalOrders),
        formatIndianNumber(input.kpis.totalUnitsSold),
        moneyFull(Math.round(input.kpis.averageOrderValue)),
        formatPercent(input.kpis.profitMarginPct),
      ],
    ],
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [19, 25, 33] }, // Amazon obsidian #131921
  });
  const lastTable = (
    doc as unknown as { lastAutoTable?: { finalY: number } }
  ).lastAutoTable;
  y = (lastTable?.finalY ?? y) + 24;

  // Q&A sections
  for (const { q, a } of input.qa) {
    ensureSpace(60);
    const qLines = doc.splitTextToSize(`Question: ${q}`, textW) as string[];
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    for (const line of qLines) {
      ensureSpace(14);
      doc.text(line, MARGIN, y);
      y += 13;
    }
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    for (const raw of plainAnswer(a).split("\n")) {
      const line = raw.trim();
      if (line.length === 0) continue;
      const indent = /^(?:[-•*]|\d+\.)\s/.test(line) ? 14 : 0;
      const body = indent ? line.replace(/^(?:[-•*]|\d+\.)\s+/, "- ") : line;
      const aLines = doc.splitTextToSize(body, textW - indent) as string[];
      for (const l of aLines) {
        ensureSpace(13);
        doc.text(l, MARGIN + indent, y);
        y += 12;
      }
    }
    y += 16;
    doc.setDrawColor(213, 217, 217);
    doc.setLineWidth(0.5);
    doc.line(MARGIN, y, pageW - MARGIN, y);
    y += 16;
  }

  // Footer with page numbers on every page
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(86, 89, 89);
    doc.text(
      `Amazon.in Executive Dashboard - Prepared for Ravi - page ${i} of ${pages}`,
      pageW - MARGIN,
      pageH - 24,
      { align: "right" }
    );
  }
  return doc.output("arraybuffer") as ArrayBuffer;
}

export function downloadAnalystPdf(input: AnalystPdfInput, filename: string) {
  const bytes = exportAnalystPdf(input);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
