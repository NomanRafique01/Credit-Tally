# Phase 5: Low-CPU Renewal Scheduler, Calendar & Native Notifications

**Master Plan:** `.agents/memory/plans/main-plan.md`
**Status:** PENDING

## Selected Skills for This Phase
- `backend/karpathy-coder`: Implements an event-driven, zero-polling single-sleep scheduler in Rust.
- `frontend/desktop-ui-architect`: Designs the high-density Calendar timeline and Notifications log views.
- `debugging/test-verifier`: Verifies scheduler wakeups, missed-reminder recovery, and zero idle CPU spin.

## Input Dependencies
- Phase 2 `reminder_rules` & `credit_entries` tables.
- Phase 4 Dashboard & Profiles views.

## Step-by-Step Execution
1. **Event-Driven Rust Scheduler (`src-tauri/src/scheduler.rs`):**
   - Spawn a single lightweight async/std background thread using a channel/condvar (`tokio::select!` or `std::sync::Condvar::wait_timeout`).
   - Query SQLite for the **earliest** upcoming enabled reminder timestamp (`next_due_at`).
   - Sleep for `next_due_at - now` (capped safely if far in the future, or wait indefinitely if no reminders exist).
   - Wake immediately **only** when: (a) the timer expires, or (b) an IPC command mutates a profile/entry/reminder and signals the condvar.
   - On startup, recover any missed reminders from while the app was closed (within configured grace window) and emit a Tauri event to refresh the UI.
2. **Cross-Platform Native Notifications:**
   - Integrate `tauri-plugin-notification` with permission checks for Windows, macOS, and Linux.
   - Optional lightweight system tray integration (`tray-icon` feature) with "Minimize to tray" setting so reminders work quietly in the background.
3. **Build Calendar & Notifications Views (`src/views/CalendarView.tsx`, `src/views/NotificationsView.tsx`):**
   - Calendar: clean monthly/agenda renewal schedule grid using CSS Grid and `tabular-nums`.
   - Notifications: chronological log of fired/upcoming reminders with one-click snooze or mark-reset.

## Success & Verification Criteria
- [ ] Idle CPU usage remains ~0% when no reminders are firing (verified with no polling loop in code).
- [ ] Mutating a renewal date immediately recalculates the scheduler sleep deadline.
- [ ] `cargo test` verifies deadline calculation and missed-reminder recovery.
