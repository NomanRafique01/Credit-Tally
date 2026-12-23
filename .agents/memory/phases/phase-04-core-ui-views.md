# Phase 4: Core UI Views — Dashboard, Profiles & Credit Entries

**Master Plan:** `.agents/memory/plans/main-plan.md`
**Status:** PENDING

## Selected Skills for This Phase
- `frontend/frontend-planner`: Guides dual-viewport (compact window vs. wide desktop) composition before building views.
- `frontend/dynamic-ui-engine`: Enforces fluid grids, `@container` adaptation, and zero horizontal overflow on all views.
- `frontend/svg-icon-craftsman`: Provides consistent 24×24 stroke-aligned icons for actions, status indicators, and empty states.

## Input Dependencies
- Phase 1 retrofitted shell and `Icons.tsx`.
- Phase 3 typed IPC client (`src/lib/ipc.ts`).

## Step-by-Step Execution
1. **Wire Client-Side View Switching (`src/App.tsx`):**
   - Connect navigation rail items (`Dashboard`, `Profiles`, `Notifications`, `Calendar`, `Settings`) to lazy or lightweight view components without adding a heavy router dependency.
2. **Build Dashboard View (`src/views/DashboardView.tsx`):**
   - Live metric strip (`tabular-nums`) backed by `get_dashboard_summary`.
   - Upcoming & overdue renewals ledger table with sticky headers, clean 1px borders, and quick-reset / log-usage actions.
   - Empty state with direct "Add your first profile" action.
3. **Build Profiles & Credit Entries View (`src/views/ProfilesView.tsx`):**
   - Master-detail or responsive auto-fit card/table layout (`@container` driven).
   - Accessible modal/drawer (converting to bottom sheet on narrow viewports `< 680px`) for creating/editing profiles and credit entries.
   - Keyboard shortcuts: `Esc` to close dialogs, `Ctrl/Cmd + K` quick filter focus.
4. **Keep Rendering Lightweight:**
   - Use `React.memo` only where measured, avoid unnecessary re-renders, and keep CSS transitions GPU-composited (`transform`/`opacity` only, respecting `prefers-reduced-motion`).

## Success & Verification Criteria
- [ ] All CRUD flows (create profile, add credit entry, log usage, reset credit) persist across app restarts via SQLite.
- [ ] Zero layout breakage at `360px`, `768px`, `1024px`, `1440px`, and `2560px`.
- [ ] `npm run typecheck && npm run lint && npm run build && npm test` passes.
