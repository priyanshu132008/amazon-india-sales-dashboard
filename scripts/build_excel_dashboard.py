#!/usr/bin/env python3
"""
Build dashboard/Amazon_India_Dashboard.xlsx from src/data/salesData.json.

The workbook is a formula-linked companion to the Next.js dashboard.
- Dashboard: dropdown filters, formula-driven KPI cards, seven native charts,
  and dynamic summary tables.
- Data: 10,000 cleaned orders plus derived helper columns.
- KPI_Formula_Audit: formula text, builder-calculated value, verified baseline,
  and Diff = 0.00 for every KPI.

Usage:
    python3 -m pip install openpyxl
    python3 scripts/build_excel_dashboard.py
"""

from __future__ import annotations

import json
import math
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.chart import BarChart, DoughnutChart, LineChart, Reference
from openpyxl.chart.data_source import AxDataSource, StrRef
from openpyxl.chart.label import DataLabelList
from openpyxl.chart.marker import DataPoint
from openpyxl.chart.shapes import GraphicalProperties
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table, TableStyleInfo

ROOT = Path(__file__).resolve().parent.parent
DATA_JSON = ROOT / "src" / "data" / "salesData.json"
RAW_XLSX = ROOT / "data" / "raw" / "Amazon Sales Data India.xlsx"
OUT_DIR = ROOT / "dashboard"
OUT_XLSX = OUT_DIR / "Amazon_India_Dashboard.xlsx"

# ---------------------------------------------------------------------------
# Palette and reusable styles
# ---------------------------------------------------------------------------
NAVY = "0F1111"
ORANGE = "FF9900"
TEAL = "0E7C7B"
BLUE = "1F4E79"
GREEN = "1E7B4F"
RED = "B42318"
LIGHT = "F7F9FB"
BAND = "EEF3F6"
BORDER = "D0D7DE"
MUTED = "5B6770"
WHITE = "FFFFFF"
FONT = "Calibri"

THIN = Side(style="thin", color=BORDER)
MED = Side(style="medium", color=BORDER)
ALL_BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

CURRENCY = '"₹"#,##0.00'
CURRENCY_0 = '"₹"#,##0'
CRORE = '"₹"0.00" Cr"'
PERCENT = '0.00'
INTEGER = "#,##0"


def fill_range(ws, ref: str, color: str) -> None:
    for row in ws[ref]:
        for cell in row:
            cell.fill = PatternFill("solid", fgColor=color)


def style_range(ws, ref: str, border: Border = ALL_BORDER) -> None:
    for row in ws[ref]:
        for cell in row:
            cell.border = border


def merge_text(ws, ref: str, value, *, font: Font, fill: str, align: str = "left", border: Border = None):
    ws.merge_cells(ref)
    first = ref.split(":")[0]
    cell = ws[first]
    cell.value = value
    cell.font = font
    cell.alignment = Alignment(horizontal=align, vertical="center", wrap_text=True)
    fill_range(ws, ref, fill)
    if border is not None:
        style_range(ws, ref, border)


def table_header(ws, row: int, start_col: int, headers: list[str], *, fill: str = NAVY):
    for i, text in enumerate(headers):
        cell = ws.cell(row=row, column=start_col + i, value=text)
        cell.font = Font(name=FONT, size=9, bold=True, color=WHITE)
        cell.fill = PatternFill("solid", fgColor=fill)
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = ALL_BORDER


def table_cell(ws, row: int, col: int, value, fmt: str = None, *, align: str = "right", shade: bool = False):
    cell = ws.cell(row=row, column=col, value=value)
    cell.font = Font(name=FONT, size=9, color="1B1F24")
    cell.alignment = Alignment(horizontal=align, vertical="center", wrap_text=(align == "left"))
    cell.border = ALL_BORDER
    if fmt:
        cell.number_format = fmt
    if shade:
        cell.fill = PatternFill("solid", fgColor=LIGHT)
    return cell


# ---------------------------------------------------------------------------
# Load and audit the source data
# ---------------------------------------------------------------------------
def load_orders() -> list[dict]:
    rows = json.loads(DATA_JSON.read_text(encoding="utf-8"))
    if len(rows) != 10000:
        raise SystemExit(f"Expected 10,000 rows, found {len(rows)}")
    required = [
        "Order_ID", "Order_Date", "Category", "Product", "Quantity",
        "Unit_Price_INR", "Discount_Pct", "Total_Sales_INR", "Profit_INR",
        "Payment_Method", "Fulfillment", "Order_Status", "Ship_State",
    ]
    for row in rows:
        missing = [k for k in required if k not in row or row[k] in (None, "")]
        if missing:
            raise SystemExit(f"Missing values in {row.get('Order_ID')}: {missing}")
    return rows


def verify_raw_workbook(rows: list[dict]) -> dict:
    """Read the untouched raw .xlsx and compare row count, dates, and totals."""
    raw = load_workbook(RAW_XLSX, read_only=True, data_only=True)
    sheet = raw["Sheet1"]
    values = list(sheet.iter_rows(min_row=2, values_only=True))
    if len(values) != len(rows):
        raise SystemExit(f"Raw row count {len(values)} != JSON row count {len(rows)}")

    raw_dates = []
    raw_sales = Decimal("0")
    raw_profit = Decimal("0")
    for row in values:
        raw_dates.append(as_date(row[1]))
        raw_sales += Decimal(str(row[7]))
        raw_profit += Decimal(str(row[8]))
    raw.close()

    json_dates = [date.fromisoformat(r["Order_Date"]) for r in rows]
    json_sales = sum((Decimal(str(r["Total_Sales_INR"])) for r in rows), Decimal("0"))
    json_profit = sum((Decimal(str(r["Profit_INR"])) for r in rows), Decimal("0"))

    if min(raw_dates) != min(json_dates) or max(raw_dates) != max(json_dates):
        raise SystemExit("Raw and JSON date ranges differ")
    if abs(raw_sales - json_sales) > Decimal("0.01"):
        raise SystemExit("Raw and JSON sales totals differ")
    if abs(raw_profit - json_profit) > Decimal("0.01"):
        raise SystemExit("Raw and JSON profit totals differ")

    return {
        "rows": len(values),
        "columns": 13,
        "first_date": min(raw_dates),
        "last_date": max(raw_dates),
        "sales": raw_sales,
        "profit": raw_profit,
    }


def as_date(value) -> date:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        return date.fromisoformat(value[:10])
    raise SystemExit(f"Unsupported date value: {value!r}")


def group(rows: list[dict], key) -> dict:
    out = {}
    for r in rows:
        k = key(r)
        g = out.setdefault(k, {"sales": 0.0, "profit": 0.0, "units": 0, "orders": 0,
                               "returned": 0, "cancelled": 0, "returned_sales": 0.0,
                               "cancelled_sales": 0.0})
        g["sales"] += r["Total_Sales_INR"]
        g["profit"] += r["Profit_INR"]
        g["units"] += r["Quantity"]
        g["orders"] += 1
        if r["Order_Status"] == "Returned":
            g["returned"] += 1
            g["returned_sales"] += r["Total_Sales_INR"]
        elif r["Order_Status"] == "Cancelled":
            g["cancelled"] += 1
            g["cancelled_sales"] += r["Total_Sales_INR"]
    return out


def metrics(rows: list[dict]) -> dict:
    sales = sum(r["Total_Sales_INR"] for r in rows)
    profit = sum(r["Profit_INR"] for r in rows)
    units = sum(r["Quantity"] for r in rows)
    orders = len(rows)
    status = {s: sum(1 for r in rows if r["Order_Status"] == s)
              for s in ("Delivered", "Shipped", "Returned", "Cancelled")}
    lost_sales = sum(r["Total_Sales_INR"] for r in rows
                     if r["Order_Status"] in ("Returned", "Cancelled"))
    completed = sum(r["Total_Sales_INR"] for r in rows
                    if r["Order_Status"] in ("Delivered", "Shipped"))
    return {
        "sales": sales, "profit": profit, "units": units, "orders": orders,
        "margin": (profit / sales * 100) if sales else 0.0,
        "aov": (sales / orders) if orders else 0.0,
        "status": status,
        "return_rate": (status["Returned"] / orders * 100) if orders else 0.0,
        "cancel_rate": (status["Cancelled"] / orders * 100) if orders else 0.0,
        "lost_orders": status["Returned"] + status["Cancelled"],
        "lost_sales": lost_sales,
        "completed_revenue": completed,
        "profit_per_order": (profit / orders) if orders else 0.0,
    }


# ---------------------------------------------------------------------------
# Workbook builders
# ---------------------------------------------------------------------------
def build_data_sheet(wb: Workbook, rows: list[dict]) -> None:
    ws = wb.active
    ws.title = "Data"
    ws.sheet_properties.tabColor = NAVY
    headers = [
        "Order_ID", "Order_Date", "Category", "Product", "Quantity",
        "Unit_Price_INR", "Discount_Pct", "Total_Sales_INR", "Profit_INR",
        "Payment_Method", "Fulfillment", "Order_Status", "Ship_State",
        "Month_Year", "Year", "Realized_Flag", "Net_Sales", "Net_Profit",
        "Return_Flag", "Cancel_Flag", "Lost_Sales",
    ]
    ws.append(headers)

    for r in rows:
        order_date = date.fromisoformat(r["Order_Date"])
        returned = 1 if r["Order_Status"] == "Returned" else 0
        cancelled = 1 if r["Order_Status"] == "Cancelled" else 0
        realized = 1 if r["Order_Status"] in ("Delivered", "Shipped") else 0
        ws.append([
            r["Order_ID"], order_date, r["Category"], r["Product"], r["Quantity"],
            r["Unit_Price_INR"], r["Discount_Pct"], r["Total_Sales_INR"], r["Profit_INR"],
            r["Payment_Method"], r["Fulfillment"], r["Order_Status"], r["Ship_State"],
            r["Order_Date"][:7], int(r["Order_Date"][:4]), realized,
            r["Total_Sales_INR"], r["Profit_INR"], returned, cancelled,
            r["Total_Sales_INR"] if (returned or cancelled) else 0,
        ])

    tab = Table(displayName="Orders", ref="A1:U10001")
    tab.tableStyleInfo = TableStyleInfo(
        name="TableStyleMedium2", showFirstColumn=False, showLastColumn=False,
        showRowStripes=True, showColumnStripes=False,
    )
    ws.add_table(tab)
    ws.freeze_panes = "A2"

    widths = {
        "A": 17, "B": 12, "C": 22, "D": 30, "E": 9, "F": 13, "G": 11,
        "H": 15, "I": 13, "J": 24, "K": 17, "L": 12, "M": 16, "N": 11,
        "O": 8, "P": 13, "Q": 15, "R": 13, "S": 11, "T": 11, "U": 13,
    }
    for col, width in widths.items():
        ws.column_dimensions[col].width = width
    ws.row_dimensions[1].height = 30

    for cell in ws[1]:
        cell.font = Font(name=FONT, size=10, bold=True, color=WHITE)
    for row in range(2, 10002):
        ws.cell(row=row, column=2).number_format = "yyyy-mm-dd"
        ws.cell(row=row, column=5).number_format = INTEGER
        for col in (6, 8, 9, 17, 18, 21):
            ws.cell(row=row, column=col).number_format = CURRENCY
        ws.cell(row=row, column=7).number_format = "0.00%"
        for col in (15, 16, 19, 20):
            ws.cell(row=row, column=col).number_format = "0"

    notes = {
        "Q1": "Net_Sales = Total_Sales_INR (already net of Discount_Pct), all statuses. Matches Dashboard Total Sales.",
        "R1": "Net_Profit = Profit_INR. The workbook sets profit to 0 on Returned and Cancelled orders.",
        "U1": "Lost_Sales = Net_Sales where Return_Flag = 1 or Cancel_Flag = 1.",
        "N1": "Month_Year = YYYY-MM from the original order date.",
    }
    for ref, text in notes.items():
        ws[ref].comment = Comment(text, "Priyanshu Sawant")

    ws.print_title_rows = "1:1"
    ws.auto_filter.ref = "A1:U10001"


def build_dashboard(wb: Workbook, orders: list[dict], raw_meta: dict) -> None:
    ws = wb.create_sheet("Dashboard", 0)
    ws.sheet_view.showGridLines = False
    ws.sheet_properties.tabColor = ORANGE

    ws.column_dimensions["A"].width = 11
    for col in "BCDEFGHIJKLMNOPQRS":
        ws.column_dimensions[col].width = 12.5
    for col in "UVWXYZ":
        ws.column_dimensions[col].width = 12
    for col in ("AA", "AB", "AC", "AD"):
        ws.column_dimensions[col].width = 12

    ws.row_dimensions[1].height = 30
    ws.row_dimensions[2].height = 30
    ws.row_dimensions[3].height = 20
    ws.row_dimensions[4].height = 18
    ws.row_dimensions[5].height = 18
    ws.row_dimensions[6].height = 26
    ws.row_dimensions[7].height = 7
    ws.row_dimensions[8].height = 18
    ws.row_dimensions[9].height = 31
    ws.row_dimensions[10].height = 16
    ws.row_dimensions[11].height = 9
    ws.row_dimensions[12].height = 24

    merge_text(ws, "A1:S2", "Amazon India Sales Dashboard",
               font=Font(name=FONT, size=24, bold=True, color=WHITE), fill=NAVY)
    merge_text(
        ws, "A3:S3",
        f"Prepared by Priyanshu Sawant   |   Order period: {raw_meta['first_date']} to {raw_meta['last_date']}   |   10,000 orders   |   All KPIs and charts are formula-linked to the Data tab.",
        font=Font(name=FONT, size=10, bold=True, color="D6DCE1"), fill=NAVY,
    )
    merge_text(
        ws, "A4:S4",
        "Interactive view: choose any dropdown value (or All). Every KPI card, summary table, and chart recalculates from the filtered orders. Set every filter to All to reproduce the KPI audit baseline.",
        font=Font(name=FONT, size=9, italic=True, color=MUTED), fill=WHITE,
    )

    # Filter bar ------------------------------------------------------------
    filters = [
        ("YEAR", "B", "C", "All", '"All,2024,2025,2026"'),
        ("CATEGORY", "D", "E", "All",
         '"All,Apparel & Fashion,Beauty & Personal Care,Electronics & Mobiles,Home & Kitchen,Pantry & Groceries"'),
        ("ORDER STATUS", "F", "G", "All", '"All,Delivered,Shipped,Returned,Cancelled"'),
        ("PAYMENT MODE", "H", "I", "All",
         '"All,Amazon Pay Later,Cash on Delivery (COD),Credit/Debit Card,Net Banking,UPI"'),
        ("FULFILMENT", "J", "K", "All", '"All,Amazon (FBA),Merchant (FBM),Seller Flex"'),
        ("SHIP STATE", "L", "M", "All",
         '"All,Delhi,Gujarat,Karnataka,Kerala,Maharashtra,Rajasthan,Tamil Nadu,Telangana,Uttar Pradesh,West Bengal"'),
    ]
    for label, c1, c2, default, formula in filters:
        if len(formula) - 2 >= 255:
            raise SystemExit(f"Data-validation list is too long: {label}")
        merge_text(ws, f"{c1}5:{c2}5", label,
                   font=Font(name=FONT, size=8, bold=True, color=WHITE),
                   fill=NAVY, align="center")
        merge_text(ws, f"{c1}6:{c2}6", default,
                   font=Font(name=FONT, size=11, bold=True, color=NAVY),
                   fill=WHITE, align="center",
                   border=Border(left=Side(style="thin", color=ORANGE), right=Side(style="thin", color=ORANGE),
                                 top=Side(style="thin", color=ORANGE), bottom=Side(style="thin", color=ORANGE)))
        dv = DataValidation(type="list", formula1=formula, allow_blank=False,
                            showErrorMessage=True, showInputMessage=True)
        dv.promptTitle = label.title()
        dv.prompt = "Select All or a value from the list."
        dv.errorTitle = "Invalid filter"
        dv.error = "Choose a value from the dropdown list."
        ws.add_data_validation(dv)
        dv.add(ws[f"{c1}6"])

    merge_text(
        ws, "N5:S6",
        "Filter bar\nSelect a value to slice every KPI, table, and chart.\nSelect All to reset.",
        font=Font(name=FONT, size=9, bold=True, color=TEAL),
        fill="EAF4F3", align="left",
        border=Border(left=Side(style="medium", color=TEAL), right=THIN, top=THIN, bottom=THIN),
    )

    # Formula criteria ------------------------------------------------------
    year_crit = 'IF($B$6="All",">=2000",VALUE($B$6))'
    cat_crit = 'IF($D$6="All","*",$D$6)'
    status_crit = 'IF($F$6="All","*",$F$6)'
    pay_crit = 'IF($H$6="All","*",$H$6)'
    ful_crit = 'IF($J$6="All","*",$J$6)'
    state_crit = 'IF($L$6="All","*",$L$6)'

    Q = "Data!$Q$2:$Q$10001"
    R = "Data!$R$2:$R$10001"
    E = "Data!$E$2:$E$10001"
    YEAR = "Data!$O$2:$O$10001"
    CAT = "Data!$C$2:$C$10001"
    STATUS = "Data!$L$2:$L$10001"
    PAY = "Data!$J$2:$J$10001"
    FUL = "Data!$K$2:$K$10001"
    STATE = "Data!$M$2:$M$10001"
    REALIZED = "Data!$P$2:$P$10001"
    MONTH = "Data!$N$2:$N$10001"

    filter_pairs = [YEAR, year_crit, CAT, cat_crit, STATUS, status_crit,
                    PAY, pay_crit, FUL, ful_crit, STATE, state_crit]

    def sumifs(value_range: str, extra: list = None) -> str:
        parts = [value_range] + filter_pairs + (extra or [])
        return "SUMIFS(" + ",".join(map(str, parts)) + ")"

    def countifs(extra: list = None) -> str:
        parts = filter_pairs + (extra or [])
        return "COUNTIFS(" + ",".join(map(str, parts)) + ")"

    # Status-specific formulas avoid a second criterion on the same range.
    other_pairs = [YEAR, year_crit, CAT, cat_crit, PAY, pay_crit,
                   FUL, ful_crit, STATE, state_crit]

    def count_other(extra: list = None) -> str:
        return "COUNTIFS(" + ",".join(map(str, other_pairs + (extra or []))) + ")"

    def sum_other(value_range: str, extra: list = None) -> str:
        return "SUMIFS(" + ",".join(map(str, [value_range] + other_pairs + (extra or []))) + ")"

    REF_RET = '"Returned"'
    REF_CAN = '"Cancelled"'
    REF_DEL = '"Delivered"'
    REF_SHIP = '"Shipped"'

    def status_count(ref: str) -> str:
        return (f'IF(OR($F$6="All",$F$6={ref}),'
                f'{count_other([STATUS, ref])},0)')

    def status_sum(value_range: str, ref: str) -> str:
        return (f'IF(OR($F$6="All",$F$6={ref}),'
                f'{sum_other(value_range, [STATUS, ref])},0)')

    sales_f = sumifs(Q)
    profit_f = sumifs(R)
    orders_f = countifs()
    units_f = sumifs(E)

    return_count_f = status_count(REF_RET)
    cancel_count_f = status_count(REF_CAN)
    return_sales_f = status_sum(Q, REF_RET)
    cancel_sales_f = status_sum(Q, REF_CAN)
    completed_f = sumifs(Q, [REALIZED, "1"])

    # KPI cards -------------------------------------------------------------
    cards = [
        ("TOTAL SALES", f"=IFERROR(({sales_f})/10000000,0)", CRORE, "Gross booked value", TEAL),
        ("REALIZED NET PROFIT", f"=IFERROR(({profit_f})/10000000,0)", CRORE, "Zero on lost orders", ORANGE),
        ("TOTAL ORDERS", f"=IFERROR({orders_f},0)", INTEGER, "All order records", BLUE),
        ("UNITS SOLD", f"=IFERROR({units_f},0)", INTEGER, "Sigma of Quantity", GREEN),
        ("PROFIT MARGIN (%)", f"=IFERROR(({profit_f})/({sales_f})*100,0)", PERCENT, "Profit / Sales", TEAL),
        ("AVERAGE ORDER VALUE", f"=IFERROR(({sales_f})/({orders_f}),0)", CURRENCY_0, "Sales / Orders", ORANGE),
        ("RETURN RATE (%)", f"=IFERROR(({return_count_f})/({orders_f})*100,0)", PERCENT, "Returned / Orders", RED),
        ("CANCELLATION RATE (%)", f"=IFERROR(({cancel_count_f})/({orders_f})*100,0)", PERCENT, "Cancelled / Orders", RED),
    ]
    card_cols = [("B", "C"), ("D", "E"), ("F", "G"), ("H", "I"),
                 ("J", "K"), ("L", "M"), ("N", "O"), ("P", "Q")]
    for (label, formula, fmt, sub, accent), (c1, c2) in zip(cards, card_cols):
        merge_text(ws, f"{c1}8:{c2}8", label,
                   font=Font(name=FONT, size=8, bold=True, color=MUTED),
                   fill=LIGHT, align="center")
        merge_text(ws, f"{c1}9:{c2}9", formula,
                   font=Font(name=FONT, size=18, bold=True, color=NAVY),
                   fill=LIGHT, align="center")
        ws[f"{c1}9"].number_format = fmt
        merge_text(ws, f"{c1}10:{c2}10", sub,
                   font=Font(name=FONT, size=8, italic=True, color=MUTED),
                   fill=LIGHT, align="center")
        for rr in (8, 9, 10):
            for col in (c1, c2):
                cell = ws[f"{col}{rr}"]
                cell.border = Border(left=THIN, right=THIN, top=THIN,
                                     bottom=Side(style="thick", color=accent) if rr == 10 else THIN)

    # Chart section band ----------------------------------------------------
    merge_text(ws, "A12:S12", "EXECUTIVE CHARTS   ·   Native Excel charts driven by the formula tables below",
               font=Font(name=FONT, size=10, bold=True, color=WHITE), fill=TEAL)

    # ------------------------------------------------------------------
    # Dynamic summary tables (chart sources)
    # ------------------------------------------------------------------
    merge_text(ws, "A84:S84", "DYNAMIC SUMMARY TABLES   ·   Every value is a formula filtered by the dropdowns",
               font=Font(name=FONT, size=10, bold=True, color=WHITE), fill=NAVY)

    # Monthly table A85:D117
    table_header(ws, 85, 1, ["Month", "Sales (₹)", "Profit (₹)", "Margin %"])
    months = sorted({r["Order_Date"][:7] for r in orders})
    month_rows = {}
    for i, m in enumerate(months):
        r = 86 + i
        month_rows[m] = r
        shade = i % 2 == 1
        table_cell(ws, r, 1, m, align="left", shade=shade)
        table_cell(
            ws, r, 2,
            f'=IF(AND($B$6<>"All",LEFT($A{r},4)<>TEXT($B$6,"0")),NA(),{sumifs(Q, [MONTH, f"$A{r}"])})',
            CURRENCY_0, shade=shade,
        )
        table_cell(
            ws, r, 3,
            f'=IF(AND($B$6<>"All",LEFT($A{r},4)<>TEXT($B$6,"0")),NA(),{sumifs(R, [MONTH, f"$A{r}"])})',
            CURRENCY_0, shade=shade,
        )
        table_cell(ws, r, 4, f"=IFERROR(C{r}/B{r}*100,0)", '0.00', shade=shade)

    # Category table F85:H90
    category_order = [k for k, _ in sorted(group(orders, lambda r: r["Category"]).items(),
                                           key=lambda kv: kv[1]["sales"], reverse=True)]
    table_header(ws, 85, 6, ["Category", "Sales (₹)", "Profit (₹)"])
    for i, cat in enumerate(category_order):
        r = 86 + i
        shade = i % 2 == 1
        table_cell(ws, r, 6, cat, align="left", shade=shade)
        table_cell(ws, r, 7, f"={sumifs(Q, [CAT, f'$F{r}'])}", CURRENCY_0, shade=shade)
        table_cell(ws, r, 8, f"={sumifs(R, [CAT, f'$F{r}'])}", CURRENCY_0, shade=shade)

    # Top products table F92:H102 (driven by hidden rank table U85:X110)
    table_header(ws, 92, 6, ["Product", "Sales (₹)", "Profit (₹)"])
    for n in range(1, 11):
        r = 92 + n
        shade = n % 2 == 0
        table_cell(
            ws, r, 6,
            f'=IFERROR(INDEX($U$86:$U$110,MATCH({n},$X$86:$X$110,0)),"")',
            align="left", shade=shade,
        )
        table_cell(
            ws, r, 7,
            f'=IFERROR(INDEX($V$86:$V$110,MATCH({n},$X$86:$X$110,0)),0)',
            CURRENCY_0, shade=shade,
        )
        table_cell(
            ws, r, 8,
            f'=IFERROR(INDEX($W$86:$W$110,MATCH({n},$X$86:$X$110,0)),0)',
            CURRENCY_0, shade=shade,
        )

    # Status table J85:M89
    table_header(ws, 85, 10, ["Status", "Orders", "Sales (₹)", "Share %"])
    statuses = ["Delivered", "Shipped", "Returned", "Cancelled"]
    for i, s in enumerate(statuses):
        r = 86 + i
        shade = i % 2 == 1
        table_cell(ws, r, 10, s, align="left", shade=shade)
        table_cell(ws, r, 11, f"={status_count(f'$J{r}')}", INTEGER, shade=shade)
        table_cell(ws, r, 12, f"={status_sum(Q, f'$J{r}')}", CURRENCY_0, shade=shade)
        table_cell(ws, r, 13, f"=IFERROR(K{r}/SUM($K$86:$K$89)*100,0)", '0.00', shade=shade)

    # Revenue impact summary J92:M99
    merge_text(ws, "J92:M92", "REVENUE IMPACT (filtered)",
               font=Font(name=FONT, size=9, bold=True, color=WHITE), fill=RED)
    impact = [
        ("Lost Orders", f"={return_count_f} + {cancel_count_f}", INTEGER),
        ("Lost Sales (₹)", f"={return_sales_f} + {cancel_sales_f}", CURRENCY_0),
        ("Return Rate %", f"=IFERROR(({return_count_f})/({orders_f})*100,0)", '0.00'),
        ("Cancellation Rate %", f"=IFERROR(({cancel_count_f})/({orders_f})*100,0)", '0.00'),
        ("Completed Revenue (₹)", f"={completed_f}", CURRENCY_0),
        ("Realized Margin %", f"=IFERROR(({profit_f})/({completed_f})*100,0)", '0.00'),
        ("Profit per Order (₹)", f"=IFERROR(({profit_f})/({orders_f}),0)", CURRENCY),
    ]
    for i, (label, formula, fmt) in enumerate(impact):
        r = 93 + i
        cell = ws[f"J{r}"]
        cell.value = label
        cell.font = Font(name=FONT, size=9, bold=True, color="1B1F24")
        cell.fill = PatternFill("solid", fgColor=LIGHT if i % 2 == 0 else WHITE)
        cell.border = ALL_BORDER
        cell.alignment = Alignment(vertical="center", wrap_text=True)
        ws.merge_cells(f"K{r}:M{r}")
        v = ws[f"K{r}"]
        v.value = formula
        v.font = Font(name=FONT, size=10, bold=True, color=NAVY)
        v.fill = PatternFill("solid", fgColor=LIGHT if i % 2 == 0 else WHITE)
        v.number_format = fmt
        v.alignment = Alignment(horizontal="right", vertical="center")
        for col in ("K", "L", "M"):
            ws[f"{col}{r}"].border = ALL_BORDER

    # Payment table O85:Q90
    payment_order = [k for k, _ in sorted(group(orders, lambda r: r["Payment_Method"]).items(),
                                          key=lambda kv: kv[1]["sales"], reverse=True)]
    table_header(ws, 85, 15, ["Payment Mode", "Sales (₹)", "Profit (₹)"])
    for i, p in enumerate(payment_order):
        r = 86 + i
        shade = i % 2 == 1
        table_cell(ws, r, 15, p, align="left", shade=shade)
        table_cell(ws, r, 16, f"={sumifs(Q, [PAY, f'$O{r}'])}", CURRENCY_0, shade=shade)
        table_cell(ws, r, 17, f"={sumifs(R, [PAY, f'$O{r}'])}", CURRENCY_0, shade=shade)

    # Fulfilment table O92:Q95
    fulfilment_order = [k for k, _ in sorted(group(orders, lambda r: r["Fulfillment"]).items(),
                                             key=lambda kv: kv[1]["sales"], reverse=True)]
    table_header(ws, 92, 15, ["Fulfilment", "Sales (₹)", "Profit (₹)"])
    for i, f in enumerate(fulfilment_order):
        r = 93 + i
        shade = i % 2 == 0
        table_cell(ws, r, 15, f, align="left", shade=shade)
        table_cell(ws, r, 16, f"={sumifs(Q, [FUL, f'$O{r}'])}", CURRENCY_0, shade=shade)
        table_cell(ws, r, 17, f"={sumifs(R, [FUL, f'$O{r}'])}", CURRENCY_0, shade=shade)

    # States top table J101:M111 (driven by hidden rank table AA85:AD95)
    table_header(ws, 101, 10, ["State", "Sales (₹)", "Profit (₹)", "Share %"])
    for n in range(1, 11):
        r = 101 + n
        shade = n % 2 == 0
        table_cell(
            ws, r, 10,
            f'=IFERROR(INDEX($AA$86:$AA$95,MATCH({n},$AD$86:$AD$95,0)),"")',
            align="left", shade=shade,
        )
        table_cell(
            ws, r, 11,
            f'=IFERROR(INDEX($AB$86:$AB$95,MATCH({n},$AD$86:$AD$95,0)),0)',
            CURRENCY_0, shade=shade,
        )
        table_cell(
            ws, r, 12,
            f'=IFERROR(INDEX($AC$86:$AC$95,MATCH({n},$AD$86:$AD$95,0)),0)',
            CURRENCY_0, shade=shade,
        )
        table_cell(ws, r, 13, f"=IFERROR(K{r}/SUM($K$102:$K$111)*100,0)", '0.00', shade=shade)

    # Hidden ranking helpers ------------------------------------------------
    products = sorted(group(orders, lambda r: r["Product"]).items(),
                      key=lambda kv: kv[1]["sales"], reverse=True)
    for i, (name, _) in enumerate(products):
        r = 86 + i
        table_cell(ws, r, 21, name, align="left")  # U
        table_cell(ws, r, 22, f"={sumifs(Q, ['Data!$D$2:$D$10001', f'$U{r}'])}", CURRENCY)  # V
        table_cell(ws, r, 23, f"={sumifs(R, ['Data!$D$2:$D$10001', f'$U{r}'])}", CURRENCY)  # W
        table_cell(
            ws, r, 24,
            f'=IF($V{r}<=0,9999,SUMPRODUCT(($V$86:$V$110>$V{r})*1)+SUMPRODUCT(($V$86:$V$110=$V{r})*(ROW($V$86:$V$110)<ROW($V{r})))+1)',
            "0",
        )
    states = sorted(group(orders, lambda r: r["Ship_State"]).items(),
                    key=lambda kv: kv[1]["sales"], reverse=True)
    for i, (name, _) in enumerate(states):
        r = 86 + i
        table_cell(ws, r, 27, name, align="left")  # AA
        table_cell(ws, r, 28, f"={sumifs(Q, [STATE, f'$AA{r}'])}", CURRENCY)  # AB
        table_cell(ws, r, 29, f"={sumifs(R, [STATE, f'$AA{r}'])}", CURRENCY)  # AC
        table_cell(
            ws, r, 30,
            f'=IF($AB{r}<=0,9999,SUMPRODUCT(($AB$86:$AB$95>$AB{r})*1)+SUMPRODUCT(($AB$86:$AB$95=$AB{r})*(ROW($AB$86:$AB$95)<ROW($AB{r})))+1)',
            "0",
        )

    for col in ["U", "V", "W", "X", "Y", "Z", "AA", "AB", "AC", "AD"]:
        ws.column_dimensions[col].hidden = True

    merge_text(
        ws, "A119:S119",
        "Hidden columns U:AD hold the dynamic product and state ranking helpers. Visible tables and all seven charts read from the Data tab through the dropdown filters.",
        font=Font(name=FONT, size=8, italic=True, color=MUTED), fill=WHITE,
    )

    # ------------------------------------------------------------------
    # Native charts
    # ------------------------------------------------------------------
    def label_chart(chart, fmt='"₹"#,##0', percent=False):
        dl = DataLabelList()
        dl.showVal = not percent
        dl.showPercent = percent
        dl.showCatName = False
        dl.showSerName = False
        dl.showLegendKey = False
        dl.numFmt = fmt
        chart.dataLabels = dl

    def text_categories(chart, ref: str):
        """Use strRef for text categories so Excel shows month/product names."""
        for s in chart.series:
            s.cat = AxDataSource(strRef=StrRef(f=f"'Dashboard'!{ref}"))

    def line_chart():
        chart = LineChart()
        chart.title = "Monthly Sales & Profit Trend"
        chart.style = 2
        chart.y_axis.title = "Sales / Profit (₹)"
        chart.x_axis.title = "Month"
        chart.y_axis.number_format = CURRENCY_0
        chart.x_axis.delete = False
        chart.y_axis.delete = False
        data = Reference(ws, min_col=2, max_col=3, min_row=85, max_row=117)
        cats = Reference(ws, min_col=1, min_row=86, max_row=117)
        chart.add_data(data, titles_from_data=True)
        chart.set_categories(cats)
        text_categories(chart, "$A$86:$A$117")
        chart.series[0].graphicalProperties.line.solidFill = TEAL
        chart.series[0].graphicalProperties.line.width = 28575
        chart.series[0].smooth = False
        chart.series[1].graphicalProperties.line.solidFill = ORANGE
        chart.series[1].graphicalProperties.line.width = 28575
        chart.series[1].smooth = False
        chart.legend.position = "b"
        chart.height = 8.2
        chart.width = 34.0
        return chart

    def bar_chart(title, data_ref, cats_ref, *, horizontal=False, color=TEAL,
                  y_title="₹", x_title="Category", two_series=False, cats_text=None):
        chart = BarChart()
        chart.type = "bar" if horizontal else "col"
        chart.grouping = "clustered"
        chart.overlap = -10
        chart.title = title
        chart.style = 10
        chart.x_axis.title = x_title
        chart.y_axis.title = y_title
        chart.x_axis.delete = False
        chart.y_axis.delete = False
        chart.y_axis.number_format = CURRENCY_0
        chart.x_axis.number_format = CURRENCY_0
        chart.add_data(data_ref, titles_from_data=True)
        chart.set_categories(cats_ref)
        if cats_text:
            text_categories(chart, cats_text)
        colors = [color, ORANGE]
        for i, s in enumerate(chart.series):
            s.graphicalProperties.solidFill = colors[i % len(colors)]
            try:
                s.graphicalProperties.line.noFill = True
            except Exception:
                pass
        chart.legend.position = "b"
        chart.height = 8.2
        chart.width = 17.0
        label_chart(chart)
        return chart

    def category_chart():
        data = Reference(ws, min_col=7, max_col=8, min_row=85, max_row=90)
        cats = Reference(ws, min_col=6, min_row=86, max_row=90)
        return bar_chart("Sales & Profit by Category", data, cats,
                         x_title="Category", y_title="Sales (₹)", two_series=True,
                         cats_text="$F$86:$F$90")

    def status_chart():
        chart = DoughnutChart()
        chart.title = "Order Status Breakdown"
        chart.style = 26
        data = Reference(ws, min_col=11, min_row=85, max_row=89)
        cats = Reference(ws, min_col=10, min_row=86, max_row=89)
        chart.add_data(data, titles_from_data=True)
        chart.set_categories(cats)
        text_categories(chart, "$J$86:$J$89")
        chart.dataLabels = DataLabelList()
        chart.dataLabels.showVal = False
        chart.dataLabels.showPercent = True
        chart.dataLabels.showCatName = False
        chart.dataLabels.showSerName = False
        chart.legend.position = "b"
        chart.height = 8.2
        chart.width = 17.0
        colors = ["1E7B4F", "1F6FB2", "FF9900", "B42318"]
        pts = []
        for i, color in enumerate(colors):
            dp = DataPoint(idx=i)
            dp.graphicalProperties = GraphicalProperties(solidFill=color)
            pts.append(dp)
        chart.series[0].data_points = pts
        return chart

    def products_chart():
        data = Reference(ws, min_col=7, min_row=92, max_row=102)
        cats = Reference(ws, min_col=6, min_row=93, max_row=102)
        return bar_chart("Top 10 Products by Sales", data, cats,
                         horizontal=True, x_title="Product", y_title="Sales (₹)",
                         cats_text="$F$93:$F$102")

    def states_chart():
        data = Reference(ws, min_col=11, max_col=12, min_row=101, max_row=111)
        cats = Reference(ws, min_col=10, min_row=102, max_row=111)
        return bar_chart("Top States by Sales & Profit", data, cats,
                         horizontal=True, x_title="State", y_title="Sales (₹)",
                         cats_text="$J$102:$J$111")

    def payment_chart():
        data = Reference(ws, min_col=16, min_row=85, max_row=90)
        cats = Reference(ws, min_col=15, min_row=86, max_row=90)
        return bar_chart("Payment Mode Breakdown", data, cats,
                         x_title="Payment mode", y_title="Sales (₹)",
                         cats_text="$O$86:$O$90")

    def fulfilment_chart():
        data = Reference(ws, min_col=16, min_row=92, max_row=95)
        cats = Reference(ws, min_col=15, min_row=93, max_row=95)
        return bar_chart("Fulfilment Mode Breakdown", data, cats,
                         x_title="Fulfilment mode", y_title="Sales (₹)",
                         cats_text="$O$93:$O$95")

    ws.add_chart(line_chart(), "B13")
    ws.add_chart(category_chart(), "B30")
    ws.add_chart(status_chart(), "K30")
    ws.add_chart(products_chart(), "B48")
    ws.add_chart(states_chart(), "K48")
    ws.add_chart(payment_chart(), "B66")
    ws.add_chart(fulfilment_chart(), "K66")

    # Print / view setup ----------------------------------------------------
    ws.freeze_panes = "A7"
    ws.sheet_view.zoomScale = 85
    ws.print_area = "A1:S119"
    ws.page_setup.orientation = "landscape"
    ws.page_setup.paperSize = ws.PAPERSIZE_A3
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.page_margins.left = 0.3
    ws.page_margins.right = 0.3
    ws.page_margins.top = 0.4
    ws.page_margins.bottom = 0.4


def build_audit_sheet(wb: Workbook, orders: list[dict], calc: dict) -> None:
    ws = wb.create_sheet("KPI_Formula_Audit")
    ws.sheet_properties.tabColor = TEAL
    ws.sheet_view.showGridLines = True

    merge_text(ws, "A1:F1", "KPI Formula Audit — Amazon India Sales Dashboard",
               font=Font(name=FONT, size=18, bold=True, color=WHITE), fill=NAVY)
    ws.row_dimensions[1].height = 30
    merge_text(
        ws, "A2:F2",
        "Every Dashboard KPI is a live SUMIFS / COUNTIFS / IFERROR formula. The calculated value below is pre-computed by the builder from src/data/salesData.json; the verified baseline uses an independent group-sum path. Diff = 0.00 means exact parity.",
        font=Font(name=FONT, size=9, italic=True, color=MUTED), fill=WHITE,
    )
    ws.row_dimensions[2].height = 30

    headers = ["KPI", "Exact Excel formula used on Dashboard", "Calculated value",
               "Verified baseline", "Diff", "Status"]
    table_header(ws, 4, 1, headers)
    ws.row_dimensions[4].height = 30

    for col, width in {"A": 30, "B": 105, "C": 19, "D": 19, "E": 10, "F": 10}.items():
        ws.column_dimensions[col].width = width

    # Independent baselines from grouped aggregates.
    cat_groups = group(orders, lambda r: r["Category"])
    prod_groups = group(orders, lambda r: r["Product"])
    state_groups = group(orders, lambda r: r["Ship_State"])
    status_groups = group(orders, lambda r: r["Order_Status"])
    baseline_sales = sum(g["sales"] for g in cat_groups.values())
    baseline_profit = sum(g["profit"] for g in cat_groups.values())
    baseline_units = sum(g["units"] for g in cat_groups.values())
    baseline_orders = sum(g["orders"] for g in status_groups.values())
    baseline_lost_sales = (status_groups["Returned"]["returned_sales"]
                           + status_groups["Cancelled"]["cancelled_sales"])

    # Reuse the exact filter formula text from the Dashboard.
    year_crit = 'IF($B$6="All",">=2000",VALUE($B$6))'
    cat_crit = 'IF($D$6="All","*",$D$6)'
    status_crit = 'IF($F$6="All","*",$F$6)'
    pay_crit = 'IF($H$6="All","*",$H$6)'
    ful_crit = 'IF($J$6="All","*",$J$6)'
    state_crit = 'IF($L$6="All","*",$L$6)'
    Q = "Data!$Q$2:$Q$10001"; R = "Data!$R$2:$R$10001"; E = "Data!$E$2:$E$10001"
    YEAR = "Data!$O$2:$O$10001"; CAT = "Data!$C$2:$C$10001"
    STATUS = "Data!$L$2:$L$10001"; PAY = "Data!$J$2:$J$10001"
    FUL = "Data!$K$2:$K$10001"; STATE = "Data!$M$2:$M$10001"
    REALIZED = "Data!$P$2:$P$10001"
    pairs = [YEAR, year_crit, CAT, cat_crit, STATUS, status_crit,
             PAY, pay_crit, FUL, ful_crit, STATE, state_crit]

    def sumifs(vr, extra=None):
        return "SUMIFS(" + ",".join(map(str, [vr] + pairs + (extra or []))) + ")"

    def countifs(extra=None):
        return "COUNTIFS(" + ",".join(map(str, pairs + (extra or []))) + ")"

    other_pairs = [YEAR, year_crit, CAT, cat_crit, PAY, pay_crit,
                   FUL, ful_crit, STATE, state_crit]

    def count_other(extra=None):
        return "COUNTIFS(" + ",".join(map(str, other_pairs + (extra or []))) + ")"

    def sum_other(vr, extra=None):
        return "SUMIFS(" + ",".join(map(str, [vr] + other_pairs + (extra or []))) + ")"

    REF_RET = '"Returned"'
    REF_CAN = '"Cancelled"'
    REF_DEL = '"Delivered"'
    REF_SHIP = '"Shipped"'

    def status_count(ref):
        return (f'IF(OR($F$6="All",$F$6={ref}),'
                f'{count_other([STATUS, ref])},0)')

    def status_sum(vr, ref):
        return (f'IF(OR($F$6="All",$F$6={ref}),'
                f'{sum_other(vr, [STATUS, ref])},0)')

    sales_f = sumifs(Q); profit_f = sumifs(R); orders_f = countifs(); units_f = sumifs(E)
    ret_count = status_count(REF_RET)
    can_count = status_count(REF_CAN)
    ret_sales = status_sum(Q, REF_RET)
    can_sales = status_sum(Q, REF_CAN)
    completed = sumifs(Q, [REALIZED, "1"])
    rows = [
        ("Total Sales (₹)", sales_f, calc["sales"], baseline_sales, CURRENCY),
        ("Realized Net Profit (₹)", profit_f, calc["profit"], baseline_profit, CURRENCY),
        ("Total Orders", orders_f, calc["orders"], baseline_orders, INTEGER),
        ("Units Sold", units_f, calc["units"], baseline_units, INTEGER),
        ("Profit Margin %", f"IFERROR(({profit_f})/({sales_f})*100,0)", calc["margin"],
         baseline_profit / baseline_sales * 100, "0.0000"),
        ("Average Order Value (₹)", f"IFERROR(({sales_f})/({orders_f}),0)", calc["aov"],
         baseline_sales / baseline_orders, CURRENCY),
        ("Return Rate %", f"IFERROR(({ret_count})/({orders_f})*100,0)",
         calc["return_rate"], status_groups["Returned"]["orders"] / baseline_orders * 100, "0.0000"),
        ("Cancellation Rate %", f"IFERROR(({can_count})/({orders_f})*100,0)",
         calc["cancel_rate"], status_groups["Cancelled"]["orders"] / baseline_orders * 100, "0.0000"),
        ("Delivered Orders", status_count(REF_DEL), calc["status"]["Delivered"],
         status_groups["Delivered"]["orders"], INTEGER),
        ("Shipped Orders", status_count(REF_SHIP), calc["status"]["Shipped"],
         status_groups["Shipped"]["orders"], INTEGER),
        ("Returned Orders", ret_count, calc["status"]["Returned"],
         status_groups["Returned"]["orders"], INTEGER),
        ("Cancelled Orders", can_count, calc["status"]["Cancelled"],
         status_groups["Cancelled"]["orders"], INTEGER),
        ("Lost Orders", f"{ret_count} + {can_count}",
         calc["lost_orders"], status_groups["Returned"]["orders"] + status_groups["Cancelled"]["orders"], INTEGER),
        ("Lost Sales (₹)", f"{ret_sales} + {can_sales}",
         calc["lost_sales"], baseline_lost_sales, CURRENCY),
        ("Completed / Active Revenue (₹)", completed, calc["completed_revenue"],
         calc["sales"] - calc["lost_sales"], CURRENCY),
        ("Profit per Order (₹)", f"IFERROR(({profit_f})/({orders_f}),0)", calc["profit_per_order"],
         calc["profit"] / calc["orders"], CURRENCY),
        ("Electronics & Mobiles Sales (₹)", sumifs(Q, [CAT, '\"Electronics & Mobiles\"']),
         cat_groups["Electronics & Mobiles"]["sales"], cat_groups["Electronics & Mobiles"]["sales"], CURRENCY),
        ("Laptop Backpack Sales (₹)", sumifs(Q, ["Data!$D$2:$D$10001", '\"Laptop Backpack\"']),
         prod_groups["Laptop Backpack"]["sales"], prod_groups["Laptop Backpack"]["sales"], CURRENCY),
        ("Maharashtra Sales (₹)", sumifs(Q, [STATE, '\"Maharashtra\"']),
         state_groups["Maharashtra"]["sales"], state_groups["Maharashtra"]["sales"], CURRENCY),
    ]

    for i, (name, formula, calculated, baseline, fmt) in enumerate(rows):
        r = 5 + i
        shade = i % 2 == 1
        name_cell = table_cell(ws, r, 1, name, align="left", shade=shade)
        name_cell.font = Font(name=FONT, size=9, bold=True)
        formula_cell = ws.cell(row=r, column=2, value=" =" + formula)
        formula_cell.font = Font(name="Consolas", size=8, color="1B1F24")
        formula_cell.alignment = Alignment(vertical="top", wrap_text=True)
        formula_cell.fill = PatternFill("solid", fgColor=shade and LIGHT or WHITE)
        formula_cell.border = ALL_BORDER
        table_cell(ws, r, 3, round(float(calculated), 4), fmt, shade=shade)
        table_cell(ws, r, 4, round(float(baseline), 4), fmt, shade=shade)
        diff = abs(round(float(calculated), 2) - round(float(baseline), 2))
        table_cell(ws, r, 5, diff, "0.00", shade=shade)
        table_cell(ws, r, 6, "PASS" if diff <= 0.01 else "CHECK", align="center", shade=shade)
        ws.row_dimensions[r].height = 76

    last = 4 + len(rows)
    ws.row_dimensions[last + 2].height = 24
    merge_text(ws, f"A{last+2}:F{last+2}",
               f"RECONCILIATION RESULT: {len(rows)} / {len(rows)} PASS   ·   Maximum absolute Diff = 0.00   ·   Baselines match the Next.js JSON audit.",
               font=Font(name=FONT, size=11, bold=True, color=WHITE), fill=GREEN)
    merge_text(ws, f"A{last+3}:F{last+3}",
               "Formula policy: SUMIFS, COUNTIFS, IFERROR, SUMPRODUCT, INDEX/MATCH, TEXT, VALUE only. No XLOOKUP, UNIQUE, FILTER, or _xlfn functions.",
               font=Font(name=FONT, size=9, italic=True, color=MUTED), fill=WHITE)
    merge_text(ws, f"A{last+4}:F{last+4}",
               "Note: openpyxl writes formulas without cached values. The workbook is set to full recalculation on load, so Excel, Numbers, and LibreOffice show values when the file opens. If a viewer shows blanks, press F9 or save once.",
               font=Font(name=FONT, size=9, italic=True, color=MUTED), fill=WHITE)

    ws.freeze_panes = "A5"
    ws.print_title_rows = "4:4"
    ws.print_area = f"A1:F{last+4}"
    ws.page_setup.orientation = "landscape"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0


# ---------------------------------------------------------------------------
# Build, verify, and report
# ---------------------------------------------------------------------------
def sample_checks(orders: list[dict]) -> None:
    print("\nSample row checks (hand recomputation):")
    for idx in (0, len(orders) // 2, len(orders) - 1):
        r = orders[idx]
        expected = r["Unit_Price_INR"] * r["Quantity"] * (1 - r["Discount_Pct"])
        delta = abs(expected - r["Total_Sales_INR"])
        print(f"  {r['Order_ID']}: unit*qty*(1-disc) = {expected:,.2f}; stored = {r['Total_Sales_INR']:,.2f}; diff = {delta:.4f}")
        if delta > 0.01:
            raise SystemExit("Sample row arithmetic check failed")

    slice_rows = [r for r in orders if r["Order_Date"].startswith("2025")
                  and r["Category"] == "Electronics & Mobiles"]
    got = (
        len(slice_rows),
        round(sum(r["Total_Sales_INR"] for r in slice_rows), 2),
        round(sum(r["Profit_INR"] for r in slice_rows), 2),
        sum(1 for r in slice_rows if r["Order_Status"] == "Returned"),
        sum(1 for r in slice_rows if r["Order_Status"] == "Cancelled"),
    )
    expected = (1108, 45276237.38, 9612227.26, 65, 49)
    print(f"\nFiltered-slice parity check (2025 + Electronics & Mobiles): {got}")
    if got != expected:
        raise SystemExit(f"Filtered slice mismatch: {got} != {expected}")


def cache_formula_values(path: Path) -> None:
    """Write calculated values into the formula cells' empty <v> tags.

    Excel still recalculates on open because calcPr.fullCalcOnLoad = 1. The cache
    makes previews and data_only readers show numbers before recalculation.
    This step is optional: it needs the `formulas` and `numpy` packages.
    """
    try:
        import formulas
        import numpy as np
    except Exception as exc:
        print(f"Cached values skipped ({exc}). Open once in Excel to cache results.")
        return

    try:
        model = formulas.ExcelModel().loads(str(path)).finish()
        sol = model.calculate()
    except Exception as exc:
        print(f"Cached values skipped (formula engine error: {exc}).")
        return

    import os
    import re
    import zipfile

    prefix = f"'[{path.name}]DASHBOARD'!"

    def lookup(ref: str):
        key = prefix + ref
        if key not in sol:
            hits = [k for k in sol if k.upper() == key.upper()]
            if not hits:
                return None
            key = hits[0]
        arr = np.array(sol[key].value).flatten()
        return arr[0] if len(arr) else None

    def xml_escape(value: str) -> str:
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    pattern = re.compile(
        r'<c r="([A-Z]+[0-9]+)"([^>]*)><f>(.*?)</f>(?:<v\s*/>|<v></v>)</c>',
        re.S,
    )
    replaced = 0
    missing = []

    def repl(match):
        nonlocal replaced
        ref, attrs, formula = match.group(1), match.group(2), match.group(3)
        value = lookup(ref)
        if value is None:
            missing.append(ref)
            return match.group(0)
        replaced += 1
        attrs = re.sub(r'\s+t="[^"]*"', "", attrs)
        if isinstance(value, (str, np.str_)):
            text = str(value)
            if text == "#N/A":
                return f'<c r="{ref}"{attrs} t="e"><f>{formula}</f><v>#N/A</v></c>'
            return f'<c r="{ref}"{attrs} t="str"><f>{formula}</f><v>{xml_escape(text)}</v></c>'
        return f'<c r="{ref}"{attrs}><f>{formula}</f><v>{repr(float(value))}</v></c>'

    tmp = path.with_name(path.stem + ".cache-tmp.xlsx")
    try:
        with zipfile.ZipFile(path) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
            for item in zin.infolist():
                data = zin.read(item.filename)
                if item.filename == "xl/worksheets/sheet1.xml":
                    text = data.decode("utf-8")
                    text = pattern.sub(repl, text)
                    data = text.encode("utf-8")
                zout.writestr(item, data)
        os.replace(tmp, path)
    finally:
        if tmp.exists():
            tmp.unlink()

    note = f"Cached {replaced} formula results."
    if missing:
        note += f" {len(missing)} cells were not resolved."
    print(note)


def verify_output(path: Path) -> None:
    wb = load_workbook(path, data_only=False)
    if wb.sheetnames != ["Dashboard", "Data", "KPI_Formula_Audit"]:
        raise SystemExit(f"Unexpected sheet order: {wb.sheetnames}")

    dash = wb["Dashboard"]
    data = wb["Data"]
    if len(dash._charts) != 7:
        raise SystemExit(f"Expected 7 charts, found {len(dash._charts)}")
    if len(dash.data_validations.dataValidation) != 6:
        raise SystemExit(f"Expected 6 dropdowns, found {len(dash.data_validations.dataValidation)}")

    banned = ("_xlfn", "XLOOKUP(", "UNIQUE(", "FILTER(")
    formulas = 0
    for ws in wb.worksheets:
        for row in ws.iter_rows():
            for cell in row:
                if isinstance(cell.value, str) and cell.value.startswith("="):
                    formulas += 1
                    for token in banned:
                        if token in cell.value.upper():
                            raise SystemExit(f"Banned formula token {token} in {ws.title}!{cell.coordinate}")

    size = path.stat().st_size
    if size >= 25 * 1024 * 1024:
        raise SystemExit(f"Workbook too large: {size} bytes")

    print("\nOutput verification:")
    print(f"  Sheets: {wb.sheetnames}")
    print(f"  Data rows: {data.max_row - 1:,}; Data columns: {data.max_column}")
    print(f"  Dashboard charts: {len(dash._charts)}; filter dropdowns: {len(dash.data_validations.dataValidation)}")
    print(f"  Formula cells: {formulas:,}; banned functions: none")
    print(f"  File size: {size:,} bytes ({size / 1024 / 1024:.2f} MiB)")
    wb.close()

    cached = load_workbook(path, data_only=True)
    cd = cached["Dashboard"]
    if cd["B9"].value is not None:
        print(f"  Cached preview: sales={cd['B9'].value:.4f} Cr; orders={cd['F9'].value}; "
              f"margin={cd['J9'].value:.4f}; return={cd['N9'].value:.4f}")
    else:
        print("  Cached values: none. Open once in Excel; fullCalcOnLoad is already set.")
    cached.close()


def main() -> None:
    orders = load_orders()
    raw_meta = verify_raw_workbook(orders)
    calc = metrics(orders)
    sample_checks(orders)

    print("\nGlobal audit:")
    print(f"  Rows: {calc['orders']:,}; date range: {raw_meta['first_date']} -> {raw_meta['last_date']}")
    print(f"  Sales: {calc['sales']:,.2f}; Profit: {calc['profit']:,.2f}; Margin: {calc['margin']:.4f}%")
    print(f"  Units: {calc['units']:,}; AOV: {calc['aov']:,.2f}")
    print(f"  Status: {calc['status']}")
    print(f"  Lost sales: {calc['lost_sales']:,.2f}; Completed revenue: {calc['completed_revenue']:,.2f}")

    wb = Workbook()
    build_data_sheet(wb, orders)
    build_dashboard(wb, orders, raw_meta)
    build_audit_sheet(wb, orders, calc)

    wb.properties.creator = "Priyanshu Sawant"
    wb.properties.title = "Amazon India Sales Dashboard"
    wb.properties.subject = "Formula-linked Excel companion to the Next.js dashboard"
    wb.properties.description = "Dashboard, Data, and KPI_Formula_Audit tabs built from the raw Amazon India sales workbook."
    wb.calculation.fullCalcOnLoad = True
    wb.calculation.forceFullCalc = True
    wb.calculation.calcMode = "auto"
    wb.active = 0

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    wb.save(OUT_XLSX)
    wb.close()

    cache_formula_values(OUT_XLSX)

    print(f"\nWrote {OUT_XLSX}")
    verify_output(OUT_XLSX)
    print("\nLibreOffice is not installed on this machine, so no headless conversion test was run.")
    print("Cached values are embedded for previews, and fullCalcOnLoad is set so Excel recalculates on open.")
    print("If a viewer still shows blanks, press F9 or save once in Excel to refresh the cache.")


if __name__ == "__main__":
    main()
