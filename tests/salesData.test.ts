import { describe, it, expect } from "vitest";
import salesData from "../src/data/salesData.json";

type OrderRecord = {
  Order_ID: string;
  Order_Date: string;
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

const rows = salesData as OrderRecord[];

const sum = (f: (r: OrderRecord) => number) => rows.reduce((s, r) => s + f(r), 0);
describe("sales dataset", () => {
  it("has 10000 rows with no missing values", () => {
    expect(rows).toHaveLength(10000);
    for (const r of rows) {
      expect(Object.values(r).every((v) => v !== null && v !== "")).toBe(true);
    }
  });

  it("matches CONTEXT.MD unfiltered benchmarks", () => {
    const totalSales = sum((r) => r.Total_Sales_INR);
    const totalProfit = sum((r) => r.Profit_INR);
    const units = sum((r) => r.Quantity);
    expect(totalSales).toBeCloseTo(155789893.89, 1);
    expect(totalProfit).toBeCloseTo(33167008.49, 1);
    expect(units).toBe(24926);
    expect(rows).toHaveLength(10000);
    expect((totalProfit / totalSales) * 100).toBeCloseTo(21.29, 1);
  });

  it("matches order status benchmark counts", () => {
    const count = (s: string) => rows.filter((r) => r.Order_Status === s).length;
    expect(count("Delivered")).toBe(8147);
    expect(count("Shipped")).toBe(868);
    expect(count("Cancelled")).toBe(500);
    expect(count("Returned")).toBe(485);
    // Returned/Cancelled rows carry zero profit.
    for (const r of rows) {
      if (r.Order_Status === "Returned" || r.Order_Status === "Cancelled") {
        expect(r.Profit_INR).toBe(0);
      }
    }
  });

  it("matches 2025 Electronics & Mobiles filtered slice", () => {
    const slice = rows.filter(
      (r) => r.Order_Date.startsWith("2025") && r.Category === "Electronics & Mobiles"
    );
    expect(slice).toHaveLength(1108);
    expect(slice.reduce((s, r) => s + r.Total_Sales_INR, 0)).toBeCloseTo(45276237.38, 1);
    expect(slice.reduce((s, r) => s + r.Profit_INR, 0)).toBeCloseTo(9612227.26, 1);
    expect(slice.filter((r) => r.Order_Status === "Returned")).toHaveLength(65);
    expect(slice.filter((r) => r.Order_Status === "Cancelled")).toHaveLength(49);
  });

  it("uses strict YYYY-MM-DD dates", () => {
    for (const r of rows) {
      expect(r.Order_Date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
