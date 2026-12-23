# Dashboard Phase 1: Navigation Rail, Top Utility Bar & Semantic Palette Tokens

**Master Plan:** `.agents/memory/plans/dashboard-ui-plan.md`
**Status:** FINISHED

## Selected Skills for This Phase
- `frontend/desktop-ui-architect`: Structures the fixed-rail + fluid-workspace shell, independent scroll containers, and keyboard focus ergonomics.
- `frontend/svg-icon-craftsman`: Crafts 24×24, 1.5px-stroke inline SVGs for `Accounts`, `Reminders`, `Reports`, `About`, `Help`, `Search`, and `Bell` without external icon packs.
- `dynamic-ui-retrofit`: Ensures fluid `clamp()` rail sizing and `@container` readiness across Windows, macOS, and Linux viewports.

## Input Dependencies
- `TALLY Account Renewal Dashboard.png`
- Existing `src/styles/tokens.css`, `src/App.tsx`, `src/App.css`, `src/components/Icons.tsx`, `src/lib/appMetadata.ts`.

## Step-by-Step Execution
1. **Extend Semantic Tokens (`src/styles/tokens.css`):**
   - Add the cobalt/navy rail & banner tokens (`--color-cobalt-start`, `--color-cobalt-end`, `--color-rail-deep`) and soft semantic tint tokens for KPI cards (blue, emerald, violet, amber) with crisp 1px border pairs and zero heavy box-shadows.
2. **Update Navigation Metadata & Icons (`src/lib/appMetadata.ts`, `src/components/Icons.tsx`):**
   - Support primary navigation (`Dashboard`, `Accounts`, `Profiles`, `Reminders`, `Calendar`, `Reports`, `Settings`) + footer items (`About`, `Help`) and unread badge count on `Reminders`.
   - Add crisp inline 24×24 SVGs for all new navigation and utility icons.
3. **Build Top Utility Bar & Updated Rail (`src/components/TopBar.tsx`, `src/App.tsx`, `src/App.css`):**
   - Render the **Credit Tally** brand lockup at top of the navy rail.
   - Render the top bar with a lightweight search input (`Ctrl+K` / `⌘K` shortcut), notification bell with count badge, and user profile menu trigger.
   - Collapse rail cleanly to icon-only on tablet (`<= 920px`) and top/bottom compact bar on narrow windows (`<= 680px`).

## Success & Verification Criteria
- [x] `npm run typecheck && npm run lint && npm run build` passes with zero warnings.
- [x] Search bar, rail items, and utility buttons meet 44×44px minimum target sizing and keyboard focus visibility.
