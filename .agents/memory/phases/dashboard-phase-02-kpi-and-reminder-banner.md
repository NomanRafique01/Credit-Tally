# Dashboard Phase 2: Welcome Banner, 4-Card KPI Strip & Renewal Reminder Callout

**Master Plan:** `.agents/memory/plans/dashboard-ui-plan.md`
**Status:** FINISHED

## Selected Skills for This Phase
- `frontend/dynamic-ui-engine`: Enforces `@container`-driven 4 -> 2 -> 1 column wrapping on the KPI strip and fluid `clamp()` spacing.
- `frontend/svg-icon-craftsman`: Builds the lightweight inline SVG calendar-clock accent for the welcome banner and the 4 semantic KPI icons.
- `anti-ai-sop/ui-tells-eliminator`: Keeps cards flat and crisp with 1px borders and tonal fills (no `backdrop-filter`, no floating blur blobs, no synthetic shadows).

## Input Dependencies
- Dashboard Phase 1 tokens, rail, and top utility bar.

## Step-by-Step Execution
1. **Build Lightweight Welcome Banner (`src/components/WelcomeBanner.tsx`):**
   - Pure CSS linear-gradient cobalt card (`Welcome back!` + `Stay on top of your accounts and renewals.`) with a single static inline `<svg>` calendar+clock illustration (< 1.5KB, zero raster PNGs or CSS filters).
2. **Build 4-Card KPI Strip (`src/components/KpiStrip.tsx`):**
   - Interactive `<button>` cards for `Total Accounts`, `Active Accounts`, `Inactive Account`, and `With Renewed Credits`.
   - Each card displays its semantic tinted icon circle, `tabular-nums` count, label, and right chevron `>`, wired to filter/navigate on click.
   - Auto-adapts via `@container workspace`: 4 columns (`> 860px`) -> 2 columns (`460px–860px`) -> 1 column (`< 460px`).
3. **Build Upcoming Renewal Reminder Callout (`src/components/ReminderCallout.tsx`):**
   - Displays the next due renewal summary (e.g., `GraphFlow will renew in 18 days`) with a bell icon and `View Details ->` action button.
   - Gracefully shows a clean "No upcoming renewals" state when no reminders are due.

## Success & Verification Criteria
- [x] Zero heavy CSS filters or external image assets used in banner or KPI cards.
- [x] KPI grid wraps cleanly without horizontal overflow at `360px`, `768px`, `1024px`, `1440px`, and `2560px`.
- [x] Unit tests verify empty-state and populated-state rendering for KPIs and reminder callout.
