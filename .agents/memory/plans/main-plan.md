# Master Plan: TALLY — Full-Stack UI & Backend Architecture

**Date:** 2026-12-23
**Status:** IN PROGRESS (Phase 3 of 6)
**Total Phases:** 6

## Goal & Architecture

Build **TALLY**, a local-first, cross-platform desktop application (Windows, macOS, Linux) for tracking credit, usage limits, and renewal schedules across personal profiles.

- **Stack:** Tauri 2 (Rust backend) + React 19 + TypeScript 6 + Vite 8 + SQLite (`rusqlite` with `bundled` feature for zero external OS library dependencies).
- **Non-Negotiable Engineering Constraints:**
  1. **Cross-Platform Parity:** Works identically on Windows (WebView2), macOS (WKWebView), and Linux (WebKitGTK) with safe-area/DPI awareness and no platform-specific UI assumptions.
  2. **Lightweight Footprint:** Zero heavy UI component libraries, zero runtime CSS-in-JS, minimal Rust dependencies, and release binary optimization (`lto = true`, `opt-level = 3`, `strip = true`, `panic = "abort"`).
  3. **Low CPU Usage:** Strictly event-driven backend. No `setInterval` polling loops or continuous background timers. The Rust reminder scheduler computes the exact next due timestamp and sleeps until that deadline (or wakes on IPC mutation).
  4. **Dynamic UI & Anti-Slop Standard:** Fluid `clamp()` typography/spacing, `@container` queries, crisp 24×24 inline SVGs, `tabular-nums` on all figures, and zero AI visual tells (no tracked-out uppercase eyebrows, pill badges, or gradient blobs).

## Current Baseline (from `README.md` & Repo Audit)

- **Done:** Tauri 2 shell, `app_info` Rust command, `tokens.css` palette, `App.tsx` navigation rail + placeholder dashboard, `vitest` / `eslint` / `prettier` / `tsc` tooling.
- **Gaps Identified:**
  - `src/App.css` uses fixed `224px` rail width and viewport-only breakpoints without `@container` queries, plus `.eyebrow` / `.panel-kicker` uppercase tracking tells.
  - `src/App.tsx` uses single-letter text glyphs instead of 24×24 SVG icons.
  - `src-tauri/tauri.conf.json` has static `1120x760` window bounds without multi-monitor/DPI clamping.
  - No SQLite database layer, domain models, IPC CRUD commands, event-driven scheduler, or native notifications exist yet.

## Phase Breakdown

- [x] **Phase 1: Dynamic UI Retrofit & Cross-Platform Shell Hardening** — Skills: `dynamic-ui-retrofit`, `frontend/desktop-ui-architect`, `anti-ai-sop/ui-tells-eliminator`
- [x] **Phase 2: Backend Domain Model & SQLite Persistence Engine** — Skills: `backend/backend-planner`, `backend/domain-modeler`, `backend/tdd-implementer`
- [ ] **Phase 3: Tauri IPC Command Boundary & Lightweight State Layer** — Skills: `backend/codebase-designer`, `backend/karpathy-coder`, `backend/responsive-contract-enforcer`
- [ ] **Phase 4: Core UI Views — Dashboard, Profiles & Credit Entries** — Skills: `frontend/frontend-planner`, `frontend/dynamic-ui-engine`, `frontend/svg-icon-craftsman`
- [ ] **Phase 5: Low-CPU Renewal Scheduler, Calendar & Native Notifications** — Skills: `backend/karpathy-coder`, `frontend/desktop-ui-architect`, `debugging/test-verifier`
- [ ] **Phase 6: Local Backup, Settings & Cross-Platform Verification** — Skills: `dynamic-ui-retrofit`, `debugging/test-verifier`, `anti-ai-sop/ui-tells-eliminator`

## Global Verification Standard

Before marking the project complete and archiving this plan:
1. `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`, and `npm test` pass with zero errors.
2. `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check`, `cargo check`, and `cargo test` pass with zero warnings.
3. Dynamic UI matrix verified at `320px`, `680px`, `768px`, `1024px`, `1440px`, and `2560px` across 100%–200% DPI scaling with zero horizontal overflow.
4. Idle CPU usage verified near 0% (no active polling loops in Rust or React).
