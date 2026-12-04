# Amazon.in Executive Sales & Profit Dashboard

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Tests](https://img.shields.io/badge/tests-47%2F47%20passing-22C55E)
![AI](https://img.shields.io/badge/AI%20Analyst-NVIDIA%20NIM-76B900)

> An executive command center that turns **10,000 raw Amazon.in orders** into decision-ready sales, profit, loss, and geography intelligence — built for a business manager, not a developer.

**🔗 Live Dashboard:** [ https://amazon-india-sales-dashboard-priyanshu.netlify.app]( https://amazon-india-sales-dashboard-priyanshu.netlify.app) <!-- replace with the real Netlify URL after deployment -->

**📊 Dashboard Preview:** screenshots live in `docs/screenshots/` <!-- drop in overview / catalog / orders / channels / insights captures after deploy -->

---

## Business Objective

The brief: **Manoj** must present Amazon.in sales performance to his non-technical manager **Ravi**, who needs answers — not raw spreadsheets. This dashboard converts the raw `Amazon Sales Data India.xlsx` workbook (10,000 orders, Jan 2024 – Aug 2026, zero missing values) into five self-explanatory views covering **Sales, Profit, Products, Order Loss, Payment, Fulfillment, and Geography**. Every number is formatted the way Indian executives read money (`₹15.58 Cr`, `₹76.88 L`, `₹15,579`), and every view carries plain-English insight callouts so no chart interpretation is left to the reader.

## Verified KPIs — Full 10,000-Order Dataset

All figures below are ground truth, reconciled against the raw workbook and enforced by automated tests (see `CONTEXT.MD` benchmarks → `tests/salesData.test.ts`, `src/lib/analytics.test.ts`).

| KPI | Value |
|---|---|
| Total Sales | **₹15.58 Cr** (`₹15,57,89,894`) |
| Realized Net Profit | **₹3.32 Cr** (`₹3,31,67,008`) — ₹3,317 per order |
| Total Orders | 10,000 |
| Total Units Sold | 24,926 |
| Average Order Value (AOV) | ₹15,579 |
| Net Profit Margin | 21.29% |

**Order status & revenue loss**

| Status | Orders | Share |
|---|---|---|
| Delivered | 8,147 | 81.47% |
| Shipped | 868 | 8.68% |
| Returned | 485 | 4.85% |
| Cancelled | 500 | 5.00% |

→ **985 lost orders, ₹1.56 Cr in lost revenue** — surfaced as a permanent alert in the sidebar and Order Status view.

**Top drivers**

| Dimension | Leader |
|---|---|
| Category | Electronics & Mobiles — ₹12.36 Cr (79.32% of sales) |
| Product | Laptop Backpack — ₹2.65 Cr across 1,641 units |
| State | Maharashtra — ₹2.96 Cr across 1,840 orders |
| Payment channel | UPI — ₹7.85 Cr (50.40% of sales) |
| Fulfillment | Amazon FBA — 7,054 orders at a 21.28% margin |

## Core Dashboard Views

| View (sidebar) | Business question it answers |
|---|---|
| **Overview & Trends** | "Are sales and profit growing?" — auto-generated Executive Insights banner, six pinned KPI cards, 32-month Sales vs. Profit trend. |
| **Categories & Products** | "What sells and what earns?" — category Sales/Profit/Units comparisons, summary cards, sortable Top 10 products leaderboard (Sales · Profit · Margin % · Units). |
| **Orders & Revenue Loss** | "Where is money leaking?" — status distribution donut, status KPI breakdown, category-wise returns vs. cancellations, exact revenue-loss table. |
| **Channels & Geography** | "Which channels and states carry the business?" — payment method (5 channels) and fulfillment (3 methods) breakdowns, plus a click-to-drill-down state leaderboard across all 10 Indian ship-to states. |

## Beyond-Spec Features

- **AI Business Analyst Copilot** (`/api/insights`) — powered by **NVIDIA NIM** (`nvidia/nemotron-3.5-super-vl-120b-a12b`). A strict zero-hallucination system prompt grounds every answer exclusively in the *active filtered slice* of the dataset — the model never invents numbers. Multi-turn follow-up chat plus preset executive prompts. Key stays server-side only.
- **One-Click Executive PDF Report** (`jsPDF` + autotable) — exports the AI analysis, active filter scope, and KPI summaries as a formatted multi-page PDF straight from the AI Analyst drawer.
- **Global multi-dimensional slicers** — unified sticky filter bar (Year · Category · Fulfillment · Payment Method · Ship State) with removable active-filter tags; every KPI, chart, and the AI copilot recompute on the filtered slice.
- **One-Click Filtered CSV Export** — RFC-compliant `.csv` download (`amazon-india-orders-filtered.csv`) of exactly the orders on screen, escaping handled client-side.
- **Deep Insights view** — margin quality diagnostics, AOV by category, and multi-dimensional return/cancellation loss tables across categories, payment methods, and states.
- **Executive-friendly copy** — high-contrast layouts, Indian currency formatting, and plain-English callouts throughout; designed for a non-technical audience.

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) with strict TypeScript |
| Styling | Tailwind CSS 4 |
| Charts | Recharts 3 |
| Data pipeline | Node.js `xlsx` script (`scripts/convertData.ts`) → `src/data/salesData.json` |
| AI Analyst | NVIDIA NIM (server-side API route) |
| PDF export | jsPDF + jspdf-autotable |
| Testing | Vitest — **47/47 passing** |

## Project Architecture

```
├── data/raw/                     # Source Excel workbook (10,000 orders)
├── scripts/convertData.ts        # xlsx → typed JSON pipeline
├── src/
│   ├── app/
│   │   ├── api/insights/route.ts # Server-side AI Analyst endpoint
│   │   └── page.tsx              # App Router entry
│   ├── components/
│   │   ├── modules/              # The 5 dashboard views
│   │   ├── AiAnalystDrawer.tsx   # Copilot UI + PDF export
│   │   ├── DashboardClient.tsx   # Shell: filters, memoized analytics
│   │   └── …                     # Header, Sidebar, KPI cards, slicers
│   ├── data/salesData.json       # Typed, converted dataset
│   ├── lib/
│   │   ├── analytics.ts          # Pure, stateless business calculations
│   │   └── analyticsContext.ts   # Context builder for the AI copilot
│   └── types/sales.ts            # Domain types
└── tests/salesData.test.ts       # Raw-workbook ground-truth reconciliation
```

**Architecture rule:** every KPI, chart array, and AI context is computed dynamically from filtered `OrderRecord[]` via pure functions in `src/lib/analytics.ts` — no aggregated number is ever hardcoded in a UI component.

## Local Setup

```bash
git clone https://github.com/priyanshu132008/amazon-india-sales-dashboard.git
cd amazon-india-sales-dashboard
npm install
cp .env.example .env.local        # then add your real key
npm run dev                       # http://localhost:3000
```

**Environment variables** (`.env.local`, never committed — see `.env.example`):

| Variable | Required | Purpose |
|---|---|---|
| `NVIDIA_API_KEY` | Yes | AI Analyst copilot (server-side only) |
| `NVIDIA_BASE_URL` | No | Override the NIM endpoint (has code default) |
| `NVIDIA_MODEL` | No | Override the model (has code default) |

**Verify everything:**

```bash
npm test            # 47 Vitest checks incl. ground-truth reconciliation
npx tsc --noEmit    # strict typecheck
npm run lint        # ESLint
npm run build       # production build
```

## Deployment (Netlify)

1. Push the repo to GitHub and import it in Netlify (*Add new site → Import an existing project*). `netlify.toml` sets the build command and the `@netlify/plugin-nextjs` plugin, which serves `/api/insights` as a serverless function automatically.
2. Add `NVIDIA_API_KEY` under **Site configuration → Environment variables**.
3. Redeploy (*Trigger deploy → Clear cache and deploy site*).

The API key lives only in Netlify's server environment — it is never committed to Git and never reaches the browser.

---

*Data: simulated Amazon India sales workbook (10,000 orders, 2024-01 → 2026-08) supplied with the SapphireIQ case study. All KPIs are reconciled to that workbook by automated tests.*
