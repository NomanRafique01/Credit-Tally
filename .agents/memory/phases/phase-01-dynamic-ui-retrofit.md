# Phase 1: Dynamic UI Retrofit & Cross-Platform Shell Hardening

**Master Plan:** `.agents/memory/plans/main-plan.md`
**Status:** FINISHED

## Selected Skills for This Phase
- `dynamic-ui-retrofit`: Enforces UI-layer-only surgical conversion of hardcoded layout values, window bounds, and raster/text glyphs in Tauri shells.
- `frontend/desktop-ui-architect`: Enforces `@container` queries, `clamp()` rail/workspace bounds, and multi-pane workstation ergonomics.
- `anti-ai-sop/ui-tells-eliminator`: Removes `.eyebrow` and `.panel-kicker` tracked-out uppercase labels and establishes clean typographic hierarchy.

## Input Dependencies
- Existing `src/App.tsx`, `src/App.css`, `src/styles/tokens.css`, `src-tauri/tauri.conf.json`, `src-tauri/src/lib.rs`.

## Step-by-Step Execution
1. **Retrofit `src/styles/tokens.css` & `src/App.css`:**
   - Add fluid spacing (`--space-3xs` to `--space-xl`) and fluid typography (`--font-size-sm` to `--font-size-hero`) using `clamp()`.
   - Convert `.app-rail` from fixed `224px` to `clamp(196px, 18vw, 248px)` when expanded, and add `container-type: inline-size` on `.workspace` and `.metric-strip` so cards adapt to container width rather than only viewport width.
   - Replace `.eyebrow` and `.panel-kicker` uppercase tracked-out styles with clean structural hierarchy.
2. **Replace Text Glyphs with Crisp 24×24 Inline SVGs:**
   - Create a zero-dependency `src/components/Icons.tsx` with 1.5px stroke, 24×24 viewBox inline SVGs for Dashboard, Profiles, Notifications, Calendar, and Settings.
3. **Cross-Platform Window & DPI Hardening (`src-tauri`):**
   - Configure `tauri.conf.json` minimum bounds (`minWidth: 360, minHeight: 540` or responsive desktop minimum `720x520` depending on target) and add Rust window-state clamping on startup so restored bounds never land off-screen on multi-monitor setups.
4. **Initialize `GLOSSARY.md`:**
   - Document canonical domain terms (`Profile`, `CreditEntry`, `RenewalSchedule`, `ReminderRule`, `ResetEvent`) so frontend and backend share identical naming.

## Success & Verification Criteria
- [x] `npm run typecheck && npm run lint && npm run build` passes.
- [x] `cargo check --manifest-path src-tauri/Cargo.toml` passes.
- [x] Zero horizontal overflow from `360px` to `2560px`; all icons render as crisp inline SVGs; zero `.eyebrow` uppercase-tracked AI tells remain.
