# Phase 6: Local Backup, Settings & Cross-Platform Verification

**Master Plan:** `.agents/memory/plans/main-plan.md`
**Status:** PENDING

## Selected Skills for This Phase
- `dynamic-ui-retrofit`: Executes the full dimension & DPI/multi-monitor test matrix across all views.
- `debugging/test-verifier`: Runs all Rust and TypeScript test, lint, format, and release build gates.
- `anti-ai-sop/ui-tells-eliminator`: Final audit ensuring zero synthetic UI tells or bloat remain.

## Input Dependencies
- Phases 1–5 completed and integrated.

## Step-by-Step Execution
1. **Local Backup & Restore (`src-tauri/src/commands/backup.rs` & `src/views/SettingsView.tsx`):**
   - Integrate `tauri-plugin-dialog` for user-selected local JSON/SQLite export and import (zero cloud or network access).
   - Validate imported schema version and wrap restore in a SQLite transaction so failed imports never corrupt existing data.
2. **Settings View (`src/views/SettingsView.tsx`):**
   - Notification lead-time defaults, tray/background behavior toggle, and local data directory info + export/import actions.
3. **Cross-Platform & Performance Verification:**
   - Run full quality suite: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`, `npm test`, `cargo fmt --check`, `cargo check`, `cargo test`.
   - Verify release build (`npm run tauri build` or `cargo build --release`) binary size and startup/idle CPU.
   - Verify UI at `360px`, `768px`, `1024px`, `1440px`, `2560px` and 100%/125%/150%/200% DPI scaling.

## Success & Verification Criteria
- [ ] All automated frontend and backend checks pass with zero warnings.
- [ ] Local export + restore round-trip verified in tests.
- [ ] Plan and phase files ready to archive to `.agents/memory/archive/`.
