# context.md — Amazon India Dashboard Specifications

## Business Objective
Build an interactive management dashboard for Manoj to submit to his non-technical manager, Ravi[cite: 2]. The dashboard must display Sales, Profit, Products, Orders, Customer Order Status, Payment Methods, Fulfillment, and Geographic Performance in one place[cite: 2].

## Source Dataset (`data/raw/Amazon Sales Data India.xlsx`)
- **Sheet Name:** `Sheet1`
- **Row Count:** 10,000 orders (0 missing values)
- **Date Range:** `2024-01-01` to `2026-08-30` (32 months)
- **Columns (13):**
  - `Order_ID` (string, e.g., `IN-AMD-100000`)
  - `Order_Date` (string `YYYY-MM-DD`)
  - `Category` (`Electronics & Mobiles`, `Apparel & Fashion`, `Home & Kitchen`, `Beauty & Personal Care`, `Pantry & Groceries`)
  - `Product` (25 unique products across 5 categories)
  - `Quantity` (integer)
  - `Unit_Price_INR` (float)
  - `Discount_Pct` (float `0.00` to `0.25`)
  - `Total_Sales_INR` (float)
  - `Profit_INR` (float; equals `0.00` on all `Returned` and `Cancelled` rows)
  - `Payment_Method` (`UPI`, `Credit/Debit Card`, `Cash on Delivery (COD)`, `Net Banking`, `Amazon Pay Later`)
  - `Fulfillment` (`Amazon (FBA)`, `Seller Flex`, `Merchant (FBM)`)
  - `Order_Status` (`Delivered`, `Shipped`, `Cancelled`, `Returned`)
  - `Ship_State` (10 states: `Maharashtra`, `Karnataka`, `Delhi`, `Tamil Nadu`, `Uttar Pradesh`, `Telangana`, `West Bengal`, `Gujarat`, `Kerala`, `Rajasthan`)

## Required Dashboard Modules & Formulas

### Global Slicers
- Filter all KPIs and charts by: `Year` (`All`, `2024`, `2025`, `2026`), `Category`, `Fulfillment`, `Payment_Method`, `Ship_State`, plus a `Reset Filters` button.

### Module 1: Overall Sales & Profit Performance
- **KPIs:** Total Sales, Total Profit, Total Orders, Total Units Sold, Average Order Value (`Total Sales / Total Orders`), Profit Margin % (`(Total Profit / Total Sales) * 100`)[cite: 3].
- **Chart:** Monthly Sales & Profit Trend (`YYYY-MM` dual-line/area chart)[cite: 3].

### Module 2: Category & Product Performance
- **Charts:** Category-wise Sales, Category-wise Profit, Category-wise Units Sold[cite: 4].
- **Ranking:** Top 10 Products by Sales (bar chart + table with Units, Sales, Profit, Margin %)[cite: 4].

### Module 3: Order Status & Revenue Loss
- **KPIs:** Delivered Orders, Shipped Orders, Returned Orders, Cancelled Orders, Return Rate % (`(Returned / Total Orders) * 100`), Cancellation Rate % (`(Cancelled / Total Orders) * 100`)[cite: 5].
- **Charts:** Order Status breakdown + Category-wise Returns & Cancellations (counts and lost `Total_Sales_INR`)[cite: 5].

### Module 4: Payment, Fulfillment & Geographic Performance
- **Charts:** Sales & Profit by Payment Method, Sales & Profit by Fulfillment Method, State-wise Sales, State-wise Profit, and State-wise Orders[cite: 6].

## Verification Benchmarks (Exact Ground Truth)
- **Unfiltered Dataset (10,000 rows):**
  - Total Sales: `155789893.89` (`₹15.58 Cr`)
  - Total Profit: `33167008.49` (`₹3.32 Cr`)
  - Total Orders: `10000`
  - Total Units Sold: `24926`
  - Average Order Value: `15578.99` (`₹15,579`)
  - Profit Margin %: `21.29%`
  - Delivered: `8147` (`81.47%`) | Shipped: `868` (`8.68%`) | Cancelled: `500` (`5.00%`) | Returned: `485` (`4.85%`)
- **Filtered Slice (`Year = 2025` AND `Category = Electronics & Mobiles`):**
  - Orders: `1108` | Total Sales: `45276237.38` | Total Profit: `9612227.26` | Returned: `65` | Cancelled: `49`
