/**
 * Convert data/raw/Amazon Sales Data India.xlsx to src/data/salesData.json.
 * Validate row count, columns, and nulls before write. Exit on any failure.
 */
import * as XLSX from "xlsx";
import * as fs from "fs";
import * as path from "path";

const REQUIRED_COLUMNS = [
  "Order_ID",
  "Order_Date",
  "Category",
  "Product",
  "Quantity",
  "Unit_Price_INR",
  "Discount_Pct",
  "Total_Sales_INR",
  "Profit_INR",
  "Payment_Method",
  "Fulfillment",
  "Order_Status",
  "Ship_State",
] as const;

type OrderRecord = {
  Order_ID: string;
  Order_Date: string; // strict YYYY-MM-DD
  Category: string;
  Product: string;
  Quantity: number;
  Unit_Price_INR: number;
  Discount_Pct: number;
  Total_Sales_INR: number;
  Profit_INR: number;
  Payment_Method: string;
  Fulfillment: string;
  Order_Status: string;
  Ship_State: string;
};

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function fail(msg: string): never {
  console.error(`ERROR: ${msg}`);
  process.exit(1);
}

function toIsoDate(value: unknown, rowNo: number): string {
  if (value instanceof Date && !isNaN(value.getTime())) {
    // xlsx serial dates parse as UTC-based; use UTC parts to avoid TZ shift.
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, "0");
    const d = String(value.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const s = String(value ?? "").trim();
  if (!ISO_DATE.test(s) || isNaN(new Date(`${s}T00:00:00Z`).getTime())) {
    fail(`Row ${rowNo}: bad Order_Date "${value}"`);
  }
  return s;
}

function toNumber(value: unknown, col: string, rowNo: number): number {
  const n = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!isFinite(n)) fail(`Row ${rowNo}: ${col} is not numeric ("${value}")`);
  return n;
}

function main() {
  const root = path.resolve(import.meta.dirname, "..");
  const inputPath = path.join(root, "data", "raw", "Amazon Sales Data India.xlsx");
  const outDir = path.join(root, "src", "data");
  const outPath = path.join(outDir, "salesData.json");

  const wb = XLSX.readFile(inputPath, { cellDates: true });
  const sheet = wb.Sheets["Sheet1"];
  if (!sheet) fail("Sheet1 not found in workbook");

  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: null });
  if (rows.length !== 10000) fail(`Expected 10000 rows, got ${rows.length}`);

  const seen = new Set<string>();
  for (const key of Object.keys(rows[0])) seen.add(key);
  for (const col of REQUIRED_COLUMNS) {
    if (!seen.has(col)) fail(`Missing column: ${col}`);
  }
  if (seen.size !== REQUIRED_COLUMNS.length)
    fail(`Column mismatch: found ${seen.size}, expected ${REQUIRED_COLUMNS.length}`);

  const nullCols = new Map<string, number>();
  const records: OrderRecord[] = rows.map((raw, i) => {
    const rowNo = i + 2; // header row offset
    for (const col of REQUIRED_COLUMNS) {
      if (raw[col] === null || raw[col] === undefined || String(raw[col]).trim() === "") {
        nullCols.set(col, (nullCols.get(col) ?? 0) + 1);
      }
    }
    const rec: OrderRecord = {
      Order_ID: String(raw.Order_ID).trim(),
      Order_Date: toIsoDate(raw.Order_Date, rowNo),
      Category: String(raw.Category).trim(),
      Product: String(raw.Product).trim(),
      Quantity: toNumber(raw.Quantity, "Quantity", rowNo),
      Unit_Price_INR: toNumber(raw.Unit_Price_INR, "Unit_Price_INR", rowNo),
      Discount_Pct: toNumber(raw.Discount_Pct, "Discount_Pct", rowNo),
      Total_Sales_INR: toNumber(raw.Total_Sales_INR, "Total_Sales_INR", rowNo),
      Profit_INR: toNumber(raw.Profit_INR, "Profit_INR", rowNo),
      Payment_Method: String(raw.Payment_Method).trim(),
      Fulfillment: String(raw.Fulfillment).trim(),
      Order_Status: String(raw.Order_Status).trim(),
      Ship_State: String(raw.Ship_State).trim(),
    };
    return rec;
  });
  if (nullCols.size > 0) {
    fail(`Null/empty values: ${[...nullCols].map(([c, n]) => `${c}=${n}`).join(", ")}`);
  }

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(records, null, 0));

  // Verification summary (ASD-STE100)
  const dates = records.map((r) => r.Order_Date).sort();
  const totalSales = records.reduce((s, r) => s + r.Total_Sales_INR, 0);
  const totalProfit = records.reduce((s, r) => s + r.Profit_INR, 0);
  console.log(
    [
      `Converted 10000 of 10000 rows.`,
      `Date range: ${dates[0]} to ${dates[dates.length - 1]}.`,
      `Total sales: ${totalSales.toFixed(2)}.`,
      `Total profit: ${totalProfit.toFixed(2)}.`,
      `Wrote ${outPath}.`,
    ].join("\n")
  );
}

main();
