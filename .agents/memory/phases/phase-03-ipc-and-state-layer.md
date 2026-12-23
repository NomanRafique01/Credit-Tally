# Phase 3: Tauri IPC Command Boundary & Lightweight State Layer

**Master Plan:** `.agents/memory/plans/main-plan.md`
**Status:** PENDING

## Selected Skills for This Phase
- `backend/codebase-designer`: Keeps Tauri IPC commands thin and delegates business logic to deep Rust modules.
- `backend/karpathy-coder`: Minimal, surgical code with zero speculative abstractions or bloated state libraries.
- `backend/responsive-contract-enforcer`: Ensures all IPC DTOs are layout-agnostic (no fixed pixel widths/heights in backend payloads).

## Input Dependencies
- Phase 2 SQLite repository and domain types in `src-tauri/src/db/`.

## Step-by-Step Execution
1. **Define Typed IPC Error & DTO Layer (`src-tauri/src/commands/`):**
   - Create a serializable `CommandError` enum so Rust errors surface cleanly as structured messages to React.
   - Implement `#[tauri::command]` handlers:
     - `get_dashboard_summary` (counts + next upcoming renewals in a single indexed SQL query)
     - `list_profiles`, `create_profile`, `update_profile`, `archive_profile`
     - `list_credit_entries`, `upsert_credit_entry`, `adjust_usage`, `reset_credit_entry`, `delete_credit_entry`
     - `get_settings`, `update_settings`
2. **Build Typed Frontend IPC Client (`src/lib/ipc.ts`):**
   - Mirror Rust DTOs in TypeScript with strict types.
   - Wrap `invoke()` calls with clean error handling and zero external state-management dependencies (use React 19 hooks + localized context only where shared).
3. **Unit Test Frontend Data & Formatting Helpers (`src/lib/*.test.ts`):**
   - Test remaining-credit calculations, renewal countdown formatting, and status classification (`ok`, `warning`, `overdue`) in Vitest.

## Success & Verification Criteria
- [ ] `npm run typecheck && npm test` passes.
- [ ] `cargo check && cargo test --manifest-path src-tauri/Cargo.toml` passes.
- [ ] All IPC payloads are pure domain data with zero UI pixel assumptions.
