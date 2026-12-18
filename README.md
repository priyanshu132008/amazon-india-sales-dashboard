# Amazon India Sales Dashboard

**Student:** Priyanshu Sawant | **Tool used:** Next.js (Interactive Web BI Dashboard), Excel (openpyxl, formula-linked companion workbook), Python / Pandas, NVIDIA NIM AI Analyst

**Live interactive dashboard:** [https://amazon-india-sales-dashboard-priyanshu.netlify.app](https://amazon-india-sales-dashboard-priyanshu.netlify.app)

All KPIs and chart arrays are calculated from the filtered order records at render time. No aggregate is hard-coded in a UI component. Every global value in this README is reconciled to the raw workbook by `tests/salesData.test.ts` and `src/lib/analytics.test.ts`. The five global slicers and the state drill-down cross-filter every KPI card, chart, table, and the AI Analyst.

## Repository Structure

```
amazon-india-sales-dashboard/                 # repository root = the Next.js dashboard app
├── README.md                                 # this submission document
├── data/
│   └── raw/
│       └── Amazon Sales Data India.xlsx      # untouched raw dataset (10,000 rows × 13 columns)
├── src/
│   ├── data/
│   │   └── salesData.json                    # cleaned / processed dataset used by the dashboard
│   ├── app/                                  # Next.js App Router (dashboard application)
│   │   ├── page.tsx                          # loads salesData.json → DashboardClient
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   └── api/insights/route.ts             # server-side NVIDIA NIM AI Analyst endpoint
│   ├── components/                           # dashboard UI: 5 views, slicers, KPI cards, AI drawer
│   │   └── modules/                          # Overview, Categories, Orders, Channels, Deep Insights
│   ├── lib/
│   │   ├── analytics.ts                      # every KPI and chart formula (pure functions)
│   │   ├── analyticsContext.ts               # grounded context builder for the AI Analyst
│   │   └── exportAnalystPdf.ts               # executive PDF export
│   └── types/sales.ts                        # domain types
├── dashboard/
│   └── Amazon_India_Dashboard.xlsx           # formula-linked Excel companion (Dashboard / Data / KPI_Formula_Audit)
├── scripts/
│   ├── convertData.ts                        # raw .xlsx → typed salesData.json pipeline
│   └── build_excel_dashboard.py              # rebuilds the Excel workbook from salesData.json
├── screenshots/
│   ├── dashboard.png                         # full-page capture of all five dashboard views
│   └── dashboard.pdf                         # readable five-page PDF export of the same views
├── tests/
│   └── salesData.test.ts                     # raw-workbook ground-truth reconciliation
├── src/lib/*.test.ts                         # analytics, context, and PDF-export tests
├── docs/demo.gif                             # short demo recording
├── netlify.toml                              # Netlify deployment configuration
└── package.json
```

**Dashboard location:** the Next.js dashboard runs from the repository root (`src/app`, `src/components`). `dashboard/` holds the formula-linked Excel companion workbook. The checked-in conversion pipeline is `scripts/convertData.ts` (Node.js `xlsx`); it writes `src/data/salesData.json`.

## 1. Project overview

Amazon India booked ₹15.58 Cr of order value across 10,000 orders from January 2024 to August 2026, but returns and cancellations put ₹1.56 Cr of that value at risk. A non-technical business manager cannot see where revenue and profit leak by reading the raw workbook.

This dashboard turns the workbook into five executive views that answer four questions: is the business growing, what sells, where does money leak, and which payment, fulfilment, and state channels carry the business. It is built for Ravi, a business manager who needs plain-English answers, Indian currency formatting (`₹15.58 Cr`, `₹76.88 L`, `₹15,579`), and no chart-reading guesswork.

## 2. Dataset

| Item | Verified value |
|---|---|
| Raw file | `data/raw/Amazon Sales Data India.xlsx` (untouched) |
| File size | 858,342 bytes (838 KB) |
| Sheet | `Sheet1` |
| Rows | 10,000 data rows (plus 1 header row) |
| Columns | 13 |
| Date range | **2024-01-01 → 2026-08-30** (32 months) |
| Processed file | `src/data/salesData.json` (3.2 MB, same 10,000 records, field-for-field parity) |
| Largest tracked file | `docs/demo.gif` (2.1 MB). Every tracked file is below 25 MB. |

**Columns and types**

| Column | Type | Observed values |
|---|---|---|
| `Order_ID` | string | `IN-AMD-100000` … `IN-AMD-109999`; 10,000 unique |
| `Order_Date` | ISO date string | `YYYY-MM-DD`, 2024-01-01 → 2026-08-30 |
| `Category` | string | 5 categories |
| `Product` | string | 25 products |
| `Quantity` | integer | 1–4 units per order |
| `Unit_Price_INR` | decimal | ₹150.27 – ₹34,992.80 |
| `Discount_Pct` | decimal fraction | 0 – 0.25 (average 8.56%) |
| `Total_Sales_INR` | decimal | net order value after discount |
| `Profit_INR` | decimal | ₹0 on returned and cancelled orders |
| `Payment_Method` | string | 5 methods |
| `Fulfillment` | string | 3 methods |
| `Order_Status` | string | Delivered, Shipped, Returned, Cancelled |
| `Ship_State` | string | 10 Indian states |

**Brief-to-dashboard checklist**

| Brief requirement | Where it lives on the dashboard | Reconciled global result |
|---|---|---|
| Overall performance + monthly trend | **Overview & Trends** — six KPI cards, Executive Insights, 32-month Sales vs Profit trend | ₹15.58 Cr sales, ₹3.32 Cr profit, 21.29% margin |
| Categories + top products | **Categories & Products** — category Sales/Profit/Units charts, category summary, Top 10 products, sortable performance table | Electronics & Mobiles 79.32% of sales; Laptop Backpack ₹2.65 Cr |
| Order status + return/cancellation rates | **Orders & Revenue Loss** — six status cards, status donut, loss by category, category loss table | 485 returned (4.85%), 500 cancelled (5.00%) |
| Payment performance | **Channels & Geography** — payment chart, share pills; **Deep Insights** — payment performance table | UPI 50.40% of sales (₹7.85 Cr) |
| Fulfilment performance | **Channels & Geography** — fulfilment chart and method cards | Amazon FBA 69.02% of sales, 7,054 orders |
| State performance | **Channels & Geography** — state chart and sortable 10-state table; **Deep Insights** — loss by state | Maharashtra ₹2.96 Cr (18.97%) |

## 3. Data preparation

**Checks performed on the raw workbook**

1. **Row count:** exactly 10,000 data rows. The converter stops if the count differs.
2. **Column set:** exactly the 13 required columns. The converter stops on a missing or extra column.
3. **Missing values:** 0 null or empty cells in all 13 columns.
4. **Duplicates:** 10,000 unique `Order_ID` values; 0 duplicate order IDs.
5. **Data types:** `Quantity`, `Unit_Price_INR`, `Discount_Pct`, `Total_Sales_INR`, and `Profit_INR` are numeric on every row. A non-numeric value stops the conversion.
6. **Date integrity:** every `Order_Date` is a real `YYYY-MM-DD` date. First date is **2024-01-01**; last date is **2026-08-30**. Both dates are unchanged from the raw file. The data spans 32 monthly buckets.
7. **Arithmetic integrity:** `Unit_Price_INR × Quantity × (1 − Discount_Pct)` equals `Total_Sales_INR` on all 10,000 rows (maximum difference ₹0.005). `Total_Sales_INR` is therefore net of discount.
8. **Raw-to-processed parity:** all 10,000 processed records match the raw workbook on ID, date, and sales value. Total sales and total profit match the raw workbook to the paisa.

**Derived fields and measures**

The dataset keeps the same 13 columns. The dashboard derives these fields in `src/lib/analytics.ts` at read time:

| Derived field | Definition | Where used |
|---|---|---|
| `month` | `Order_Date.slice(0, 7)` (Month-Year) | Monthly trend |
| `years` | `Order_Date.slice(0, 4)` | Year slicer |
| `sales` | Σ `Total_Sales_INR` in the group | Every view |
| `profit` | Σ `Profit_INR` in the group | Every view |
| `unitsSold` | Σ `Quantity` in the group | Categories, products, channels |
| `orders` | COUNT of records in the group | Every view |
| `averageOrderValue` | `sales ÷ orders` | KPI strip, category AOV |
| `marginPct` / `profitMarginPct` | `profit ÷ sales × 100` | Every view |
| `returnedCount` / `cancelledCount` | COUNT of `Order_Status = "Returned"` / `"Cancelled"` | Orders, Deep Insights |
| `returnedSalesINR` / `cancelledSalesINR` | Σ `Total_Sales_INR` for that status | Revenue-loss tables |
| `totalLostOrders` | `returnedCount + cancelledCount` | Revenue-loss tables |
| `totalLostSalesINR` | `returnedSalesINR + cancelledSalesINR` | Revenue-loss tables |
| `returnRatePct` / `cancellationRatePct` | lost status count ÷ group orders × 100 | Orders, channel tables |
| `salesSharePct` | group sales ÷ slice total sales × 100 | Payment, fulfilment, state tables |

**How cancelled and returned orders are treated**

The workbook keeps the order value in `Total_Sales_INR` for all 10,000 orders, but sets `Profit_INR` to zero on every returned and cancelled order. The dashboard follows that rule exactly:

- **Total Sales (₹15.58 Cr)** is gross booked order value. It includes ₹1.56 Cr from 985 returned and cancelled orders.
- **Realized Net Profit (₹3.32 Cr)** is the sum of `Profit_INR`. It comes only from the 9,015 orders that are Delivered (8,147) or Shipped (868).
- **Lost Sales (₹1.56 Cr)** isolates the gross value of the 485 returned and 500 cancelled orders. The Orders view and Deep Insights view show this loss by category, payment method, and state.
- **Completed and active order revenue** is ₹14.01 Cr (Delivered + Shipped). Realized margin on that completed and active base is 23.67%, compared with the 21.29% margin on gross booked sales.

This treatment prevents two errors. First, it does not count profit that was never earned. Second, it does not hide lost demand inside a single top-line number. The gap between 23.67% completed-order margin and 21.29% gross-order margin is the measurable cost of leakage: about 2.38 margin points.

## 4. KPI definitions

All formulas below use the **filtered** order set. With no slicers active, the set is all 10,000 orders. Denominators are slice values, not fixed global values.

| KPI (dashboard label) | Exact formula | Unfiltered value |
|---|---|---|
| **Total Sales** | Σ `Total_Sales_INR` over all statuses | **₹15,57,89,893.89 (₹15.58 Cr)** |
| **Total Profit / Realized Net Profit** | Σ `Profit_INR` over all statuses. The workbook sets ₹0 for Returned and Cancelled. | **₹3,31,67,008.49 (₹3.32 Cr)** |
| **Total Orders** | COUNT of order records | **10,000** |
| **Total Units Sold** | Σ `Quantity` | **24,926** |
| **Average Order Value (AOV)** | `Total Sales ÷ Total Orders` = 15,57,89,893.89 ÷ 10,000 | **₹15,578.99** (card rounds to **₹15,579**) |
| **Profit Margin** | `Total Profit ÷ Total Sales × 100` = 3,31,67,008.49 ÷ 15,57,89,893.89 | **21.2896%** (card shows **21.29%**) |
| **Delivered Orders** | COUNT WHERE `Order_Status = "Delivered"` | **8,147** (81.47% of orders) |
| **Shipped Orders** | COUNT WHERE `Order_Status = "Shipped"` | **868** (8.68%) |
| **Returned Orders** | COUNT WHERE `Order_Status = "Returned"` | **485** (4.85%) |
| **Cancelled Orders** | COUNT WHERE `Order_Status = "Cancelled"` | **500** (5.00%) |
| **Return Rate** | `Returned Orders ÷ Total Orders × 100` = 485 ÷ 10,000 | **4.85%** |
| **Cancellation Rate** | `Cancelled Orders ÷ Total Orders × 100` = 500 ÷ 10,000 | **5.00%** |
| **Lost Orders** | `Returned Orders + Cancelled Orders` = 485 + 500 | **985** (9.85% of orders) |
| **Lost Sales** | Σ `Total_Sales_INR` WHERE `Order_Status` is Returned or Cancelled | **₹1,56,48,742.64 (₹1.56 Cr)** |
| Returned sales | Σ `Total_Sales_INR` WHERE `Order_Status = "Returned"` | **₹79,60,583.45 (₹79.61 L)** |
| Cancelled sales | Σ `Total_Sales_INR` WHERE `Order_Status = "Cancelled"` | **₹76,88,159.19 (₹76.88 L)** |
| Completed/active revenue *(supporting)* | Σ `Total_Sales_INR` WHERE `Order_Status` is Delivered or Shipped | **₹14,01,41,151.25 (₹14.01 Cr)** |
| Realized margin on completed sales *(supporting)* | `Total Profit ÷ Completed/active revenue × 100` = 3,31,67,008.49 ÷ 14,01,41,151.25 | **23.67%** |
| **Profit per order** (Deep Insights) | `Total Profit ÷ Total Orders` = 3,31,67,008.49 ÷ 10,000 | **₹3,316.70** |
| **Category / product / payment / fulfilment / state sales** | Σ `Total_Sales_INR` for the group | Group value in each table |
| **Sales share** | `Group sales ÷ slice Total Sales × 100` | Example: Electronics 79.32% |
| **Group margin** | `Group profit ÷ Group sales × 100` | Example: Amazon FBA 21.28% |
| **Group AOV** | `Group sales ÷ Group orders` | Example: Electronics ₹40,581 |
| **Group return rate** | `Group returned orders ÷ Group orders × 100` | Example: Net Banking 6.05% |
| **Group cancellation rate** | `Group cancelled orders ÷ Group orders × 100` | Example: Seller Flex 6.31% |

Every card and table cell uses these definitions. The tests in `src/lib/analytics.test.ts` check the aggregation logic; `tests/salesData.test.ts` checks the global values against the raw workbook.

## 5. Dashboard preview

![Dashboard](screenshots/dashboard.png)

- [Download the dashboard PDF](screenshots/dashboard.pdf) — five pages, one per dashboard view, full width.
- [Open the live interactive dashboard](https://amazon-india-sales-dashboard-priyanshu.netlify.app)

The PNG is one full capture of all five views in order: Overview & Trends, Categories & Products, Orders & Revenue Loss, Channels & Geography, and Deep Insights. The PDF has one page per view so reviewers can read every table without launching the app.

## 6. Key findings

1. **Revenue is flat year over year, but 2026 is running faster.** Gross booked sales are **₹15.58 Cr** and realized net profit is **₹3.32 Cr** at a **21.29%** margin. Full-year sales were **₹5.70 Cr in 2024** and **₹5.74 Cr in 2025** (+0.73%), while the first eight months of 2026 produced **₹4.14 Cr**. Monthly sales peaked at **₹64.44 L in July 2026**, then fell to **₹50.64 L in August 2026**, down **₹13.80 L** month over month. The business is not shrinking, but it is not compounding either: 2026's higher run rate comes from a few strong months, not steady growth.

2. **One category and five products carry almost the whole business.** **Electronics & Mobiles** generated **₹12.36 Cr, or 79.32% of all sales**, with 3,045 orders. Its five products are also the top five products overall, so the top five products equal **₹12.36 Cr (79.32%)** of the business. **Laptop Backpack** alone made **₹2.65 Cr across 1,641 units**. **Home & Kitchen** is the second category at **₹1.80 Cr (11.54%)** and a slightly better **21.35%** margin, and **Pantry & Groceries** has the best category margin at **21.59%**, but only **0.98%** of sales. The revenue base is highly concentrated: a price, stock, or demand shock in five electronics SKUs would move almost four-fifths of total sales.

3. **One rupee in ten of booked sales never converts, and electronics causes most of the leak.** **8,147 orders (81.47%) were delivered**, 868 (8.68%) are shipped, 485 (4.85%) were returned, and 500 (5.00%) were cancelled. Those **985 lost orders** removed **₹1.56 Cr of sales, or 10.04% of gross order value**: ₹79.61 L returned and ₹76.88 L cancelled. **Electronics & Mobiles accounts for 300 lost orders and ₹1.24 Cr, or 79.39% of all lost sales.** At the 21.29% average margin, this is roughly **₹33.3 L of foregone profit**. Leakage is not spread evenly; it follows the same category concentration as revenue.

4. **UPI dominates payments; the lowest-return channel is not the one with the most leakage.** **UPI carries ₹7.85 Cr (50.40%)** across 4,972 orders. **Cash on Delivery (COD)** is 14.83% of sales (₹2.31 Cr) and has the **lowest return rate (3.64%)** and a **21.68% margin**, so COD is not the return problem. **Credit/Debit Card** has the **highest cancellation rate (5.59%)**, and **Net Banking** has the **highest return rate (6.05%)**. UPI still produces the largest absolute loss, **₹81.22 L across 491 lost orders**, because of its volume. On fulfilment, **Amazon FBA handles 7,054 orders and 69.02% of sales** with a **4.55% cancellation rate**, while **Seller Flex** carries 20.03% of sales but the **highest cancellation rate (6.31%)**, and **Merchant (FBM)** has the lowest margin (**20.33%**) and highest return rate (**5.31%**).

5. **Geography is as concentrated as the product mix.** **Maharashtra leads with ₹2.96 Cr (18.97%) and 1,840 orders**, followed by **Karnataka at ₹2.44 Cr (15.67%)** and **Delhi at ₹2.24 Cr (14.35%)**. The top three states are **49.00%** of sales and the top five are **69.56%** across all 10 states. The same three states also hold **₹74.92 L of the ₹1.56 Cr lost sales (47.9%)**: Maharashtra ₹29.05 L, Delhi ₹23.39 L, Karnataka ₹22.48 L. Kerala has the lowest AOV (**₹13,689**) and lowest margin (**20.84%**). National averages hide the fact that a small set of states and SKUs determines the result.

## 7. Recommendations

1. **Reduce the 79.32% electronics dependence by cross-selling Home & Kitchen.** [Finding 2] The four non-electronics categories are 20.68% of sales but carry comparable or better margins (Home & Kitchen 21.35%, Pantry 21.59%). Add bundles such as laptop backpack + bedsheet or cooktop + cookware to the 3,045 electronics buyers, and track non-electronics share monthly. **Target:** raise non-electronics share from 20.68% to 25% at constant total sales, which moves about **₹67 L** of revenue into a more diversified base.

2. **Cut electronics returns and cancellations at the source.** [Finding 3] Electronics lost 300 orders and **₹1.24 Cr (79.39% of all lost sales)**. Audit the five top electronics SKUs for damaged packaging, inaccurate product descriptions, and delivery-time promises. Use exchange-first support and stricter dispatch quality checks. **Target:** reduce the electronics lost-order rate from **9.85% (300 ÷ 3,045)** to 7.0%. At the current electronics sales base, that retains about **₹35 L** of sales and **₹7.5 L** of profit at the category margin.

3. **Fix payment-specific leakage without penalising COD.** [Finding 4] Credit/Debit Card cancellations (5.59%) and Net Banking returns (6.05%) are the weakest payment experiences, while COD returns are only 3.64%. Add payment retry for UPI and cards, clear OTP/EMI steps, and order-confirmation checks for Net Banking. Keep COD and Amazon Pay Later visible for high-consideration electronics. **Target:** reduce combined card + net-banking lost sales (currently **₹48.73 L**) by 10%, which recovers about **₹4.87 L** of sales.

4. **Move high-cancellation Seller Flex orders to FBA and audit the top three states.** [Findings 4 and 5] Seller Flex cancels at **6.31%** versus FBA at **4.55%**, and Maharashtra, Delhi, and Karnataka hold **₹74.92 L (47.9%)** of lost sales. Shift fragile or high-value Seller Flex SKUs to FBA, enforce dispatch SLAs for Seller Flex, and run delivery-failure reviews in the top three states. **Target:** a one-point cancellation reduction on Seller Flex's **₹3.12 Cr** base keeps about **₹3.1 L** of sales, and a 10% loss reduction in the top three states recovers about **₹7.5 L**.

## 8. How to use the dashboard

**Five dashboard views (left sidebar)**

| View | What it shows |
|---|---|
| **Overview & Trends** | Executive Insights banner, six KPI cards, and the 32-month Sales vs Profit trend with the peak-month callout. |
| **Categories & Products** | Category Sales vs Profit and Units charts, category summary, Top 10 products chart, and a performance table sortable by Sales, Profit, Margin %, or Units. |
| **Orders & Revenue Loss** | Delivered, Shipped, Returned, Cancelled, Return Rate, and Cancellation Rate cards; order-status donut; returns vs cancellations by category; category revenue-loss table. |
| **Channels & Geography** | Payment-method and fulfilment-method charts with share pills and method cards, plus a state chart and sortable 10-state table. Click any state row to filter the whole dashboard to that state. |
| **Deep Insights** | Total Sales, Realized Net Profit, and Net Profit Margin cards; AOV by category; payment performance table; return and cancellation loss tables by category, payment method, and state. |

**Slicers and interactions**

- **Global slicer bar:** Year, Category, Fulfillment, Payment Method, and Ship State. Each is a native select with an "All…" reset option.
- **Active-filter chips:** each active slicer appears as a removable chip. Use **Clear all** or the header **Reset Filters** button to return to the full dataset.
- **Dynamic recalculation:** any slicer change recomputes every KPI card, chart, table, Executive Insight, and the AI Analyst context from the filtered records. No card keeps a stale global value.
- **KPI cards:** read-only summary cards. They update with the active filters; they are not separate filters.
- **State drill-down:** click a state row in **Channels & Geography** to apply that state as the Ship State filter. Click the same row again to clear it.
- **Export CSV:** downloads `amazon-india-orders-filtered.csv` with exactly the orders in the current slice, including all 13 source columns.
- **Ask AI Analyst:** opens the grounded copilot. It offers four preset questions, free-text multi-turn follow-up, grounded answers for the active slice plus the full dataset, a retry control, and **PDF Report** export. Each answer also has a **Download PDF** action.
- **PDF export:** the executive PDF includes the active filter scope, KPI summary, and the AI analysis.

**Excel companion workbook**

[`dashboard/Amazon_India_Dashboard.xlsx`](dashboard/Amazon_India_Dashboard.xlsx) mirrors the live dashboard in Excel. It is 1.1 MB and stays well below the 25 MB limit.

- **Dashboard tab:** six Data Validation dropdowns (Year, Category, Order Status, Payment Mode, Fulfilment, Ship State). Every KPI card, summary table, and native chart recalculates through `SUMIFS`, `COUNTIFS`, and `IFERROR`. The seven charts cover monthly trend, category, top products, order status, payment, fulfilment, and states.
- **Data tab:** all 10,000 orders in an Excel Table, with `Month_Year`, `Year`, `Realized_Flag`, `Net_Sales`, `Net_Profit`, `Return_Flag`, `Cancel_Flag`, and `Lost_Sales` helper columns.
- **KPI_Formula_Audit tab:** each KPI's exact Excel formula, calculated value, verified baseline, and `Diff = 0.00`.
- **Rebuild:** `python3 -m pip install openpyxl` then `python3 scripts/build_excel_dashboard.py`. Install the optional `formulas` package to cache preview values.
- **Charts:** native Excel Line, Bar, and Doughnut objects. Open the workbook in Excel or LibreOffice to render them; some lightweight previewers show the tables but not the charts.
- **Recalculation:** the file sets `fullCalcOnLoad`, so Excel recalculates every formula on open. If a lightweight viewer shows blanks, press F9 or save once.

**Local setup**

```bash
git clone https://github.com/priyanshu132008/amazon-india-sales-dashboard.git
cd amazon-india-sales-dashboard
npm install
cp .env.example .env.local        # add your NVIDIA_API_KEY for the AI Analyst
npm run dev                       # http://localhost:3000
```

The core dashboard works without an API key. The AI Analyst needs `NVIDIA_API_KEY`; it is read server-side only and is never sent to the browser.

**Build and verification**

```bash
npm test                 # 47 Vitest checks, including raw-workbook reconciliation
npx tsc --noEmit         # strict typecheck
npm run build            # production build
npm run start            # serve the production build
npm run data:convert     # rebuild src/data/salesData.json from the raw .xlsx
```

## 9. Limitations

- **Fixed synthetic snapshot.** The workbook is a simulated 10,000-order dataset that ends on **2026-08-30**. It does not update, and it has no competitor, marketing, seasonality, or macroeconomic data. Findings are descriptive, not causal or predictive.
- **No customer-level tracking.** There is no customer ID, cohort, repeat-purchase, or lifetime-value data. New versus returning buyers, retention, and customer-level return behaviour cannot be measured.
- **Profit is supplied, not reconstructed.** `Profit_INR` comes from the workbook, and the data has no COGS, shipping cost, marketplace fee, return-processing cost, or marketing spend. Margin findings cannot be rebuilt from first principles or stress-tested against cost changes.
