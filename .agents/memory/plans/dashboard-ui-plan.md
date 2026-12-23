# Master Plan: Credit Tally — Account Renewal Dashboard UI (3-Phase Plan)

**Date:** 2026-12-23
**Source Mockup:** `TALLY Account Renewal Dashboard.png`
**Status:** FINISHED (3 of 3 complete)
**Total Phases:** 3
**Scope:** Separate UI-focused execution plan for implementing the Account Renewal Dashboard layout, visual system, and lightweight components, keeping `main-plan.md` untouched.

## Visual & Architectural Analysis of `TALLY Account Renewal Dashboard.png`

The reference mockup defines a crisp, high-clarity desktop workspace divided into 5 structural zones:
1. **Deep Navy Navigation Rail:** `Credit Tally` brand lockup at top, primary links (`Dashboard`, `Accounts`, `Profiles`, `Reminders` with unread count badge, `Calendar`, `Reports`, `Settings`), and footer utility links (`About`, `Help`).
2. **Top Utility Bar:** Global search input (`Search accounts, tools, services.`), notification bell with unread counter, and user/workspace switcher.
3. **Welcome Banner:** Cobalt-blue gradient header (`Welcome back!` + `Stay on top of your accounts and renewals.`) with a lightweight calendar-and-clock vector accent.
4. **4-Card KPI Strip:** Interactive summary tiles (`Total Accounts`, `Active Accounts`, `Inactive Account`, `With Renewed Credits`) with semantic icon circles, `tabular-nums` counts, and drill-down chevrons.
5. **Upcoming Renewal Reminder + Bottom 2-Pane Split:**
   - Full-width reminder callout bar with `View Details ->` action.
   - **Left Pane (`Account Overview`):** Lightweight inline `<svg>` donut ring (`75% Active`) + `Active / Inactive / Total` tabular legend + `View All ->` link.
   - **Right Pane (`Renewal Timeline`):** Chronological vertical timeline (`Jun 25, 2025`, `Jul 05, 2025`, `Jul 10, 2025`) with status nodes and pill badges (`In 18 days`, `Completed`) + `View Calendar ->` link.

## Non-Negotiable Performance & Cross-Platform Constraints

1. **Zero Heavy Rendering:** No charting libraries (Recharts/Chart.js/D3), no `backdrop-filter: blur(...)` layers, no animated particle/wave canvases, and no large raster PNG backgrounds. The donut chart and banner calendar illustration must be pure, minimal inline `<svg>` elements.
2. **Low CPU & Memory:** Pure CSS gradients and 1px hairline borders; zero `setInterval` animations; GPU-composited hover transitions (`transform`/`opacity` only, gated by `prefers-reduced-motion`).
3. **Cross-Platform & Responsive:** Fluid `clamp()` spacing/typography, `@container` queries so the 4-card KPI strip and 2-column bottom split collapse cleanly from `2560px` -> `1440px` -> `768px` -> `360px` across Windows (WebView2), macOS (WKWebView), and Linux (WebKitGTK).
4. **Consistent Branding:** Displays **Credit Tally** (not "TALLY" alone) in the rail lockup and window title.

## 3-Phase Breakdown

- [x] **Dashboard Phase 1: Navigation Rail, Top Utility Bar & Semantic Palette Tokens** — Skills: `frontend/desktop-ui-architect`, `frontend/svg-icon-craftsman`, `dynamic-ui-retrofit`
- [x] **Dashboard Phase 2: Welcome Banner, 4-Card KPI Strip & Renewal Reminder Callout** — Skills: `frontend/dynamic-ui-engine`, `frontend/svg-icon-craftsman`, `anti-ai-sop/ui-tells-eliminator`
- [x] **Dashboard Phase 3: Lightweight SVG Donut Overview, Renewal Timeline & Cross-Platform Audit** — Skills: `frontend/desktop-ui-architect`, `frontend/dynamic-ui-engine`, `debugging/test-verifier`

## Global Verification Standard

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`, and `npm test` pass with 0 errors/warnings.
- Zero external charting/UI library dependencies added to `package.json`.
- Verified layout at `360px`, `768px`, `1024px`, `1440px`, and `2560px` with zero horizontal overflow.
