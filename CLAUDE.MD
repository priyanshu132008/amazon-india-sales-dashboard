# CLAUDE.md — Project Execution & Coding Rules

## Role & Communication Style
- Write all documentation, code comments, and status summaries in clear, direct ASD-STE100 style (short sentences, active voice, consistent terms).
- Do not add conversational filler or unrequested features.

## Tech Stack
- **Framework:** Next.js (App Router) with strict TypeScript (`strict: true`)
- **Styling:** Tailwind CSS v4
- **Charts:** Recharts
- **Data Pipeline:** Node.js `xlsx` script converting `data/raw/Amazon Sales Data India.xlsx` to `src/data/salesData.json`
- **Testing:** Vitest for analytics math + `npx tsc --noEmit` + `npm run build`

## Mandatory UI/UX Skill Usage
- For ALL UI layout, typography, color palette, chart styling, and component design tasks, invoke your installed `ui/ux pro max` and `frontend` skills first.
- Target audience: Ravi (a non-technical business manager). Every visual must use high-contrast layouts, clean spacing, Indian currency formatting (`₹15.58 Cr`, `₹76.88 L`, `₹15,579`), and plain-English insight callouts.

## Architectural Rules
- Keep all business calculations in pure, stateless functions inside `src/lib/analytics.ts`.
- Never hardcode aggregated numbers in UI components; compute all KPIs and chart arrays dynamically from filtered `OrderRecord[]`.
- Verify every phase with `npx tsc --noEmit` and `npm test` before finishing.
