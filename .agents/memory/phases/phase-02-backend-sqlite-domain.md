# Phase 2: Backend Domain Model & SQLite Persistence Engine

**Master Plan:** `.agents/memory/plans/main-plan.md`
**Status:** FINISHED

## Selected Skills for This Phase
- `backend/backend-planner`: Structures domain schema, migrations, and tracer-bullet tickets before writing Rust persistence code.
- `backend/domain-modeler`: Enforces strict entity naming, foreign keys, and zero synonym drift against `GLOSSARY.md`.
- `backend/tdd-implementer`: Drives SQLite schema, migration, and repository logic with failing Rust unit tests first.

## Input Dependencies
- `GLOSSARY.md` from Phase 1.
- `src-tauri/Cargo.toml` and `src-tauri/src/lib.rs`.

## Step-by-Step Execution
1. **Add Lightweight SQLite Dependency (`src-tauri/Cargo.toml`):**
   - Add `rusqlite` with `features = ["bundled"]` (compiles SQLite statically for Windows, macOS, and Linux without needing system `libsqlite3`) and `chrono` (or `time` crate for minimal footprint) for UTC/local renewal timestamps.
2. **Design & Implement SQLite Schema + Migrations (`src-tauri/src/db/`):**
   - `profiles`: `id`, `name`, `provider`, `category`, `notes`, `archived`, `created_at`, `updated_at`.
   - `credit_entries`: `id`, `profile_id` (FK), `label`, `total_limit`, `used_amount`, `unit` (e.g., USD, tokens, requests), `renewal_cadence` (`daily`, `weekly`, `monthly`, `custom_days`, `one_time`), `next_reset_at`, `last_reset_at`, `status`.
   - `reminder_rules`: `id`, `entry_id` (FK), `lead_minutes`, `enabled`, `last_notified_at`.
   - `app_settings`: key-value table for theme, notification preferences, and window/backup metadata.
   - Enable `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL;` for low disk/CPU overhead.
3. **Create Deep Repository Module (`src-tauri/src/db/repository.rs`):**
   - Encapsulate connection pooling/mutex (`std::sync::Mutex<Connection>`) behind clean domain methods (`list_profiles`, `upsert_profile`, `list_entries`, `record_usage`, `mark_reset`, `due_reminders`).
   - Store database in OS app-config directory via Tauri `app.path().app_data_dir()`.
4. **Write Rust Unit Tests:**
   - Test migrations, cascade deletes, renewal date calculation (month-end clamping, leap years, custom intervals), and overdue detection using an in-memory SQLite DB (`Connection::open_in_memory()`).

## Success & Verification Criteria
- [x] `cargo test --manifest-path src-tauri/Cargo.toml` passes all schema, CRUD, and renewal-math tests.
- [x] Zero network calls or external runtime dependencies required.
