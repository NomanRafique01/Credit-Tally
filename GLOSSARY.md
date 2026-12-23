# Domain Glossary

Canonical vocabulary for **TALLY** across React/TypeScript frontend, Tauri IPC DTOs, and Rust/SQLite backend.

## Profile

**Definition:** A named personal account, subscription, or service workspace whose credits and renewal schedules are tracked together.
**Used in code as:** `Profile`, `list_profiles`, `profiles`
**Not to be confused with:** `CreditEntry` (a profile owns zero or more credit entries).
**Example:** "Personal OpenAI API" or "Work Cloud Tier".

---

## CreditEntry

**Definition:** A single tracked allowance, usage limit, or credit balance belonging to a `Profile` with a unit and renewal cadence.
**Used in code as:** `CreditEntry`, `list_credit_entries`, `credit_entries`
**Not to be confused with:** `ResetEvent` (the historical record of a credit entry resetting).
**Example:** "$20.00 monthly API credit" or "500 monthly fast requests".

---

## RenewalSchedule

**Definition:** The recurring or one-time cadence (`daily`, `weekly`, `monthly`, `custom_days`, `one_time`) and next expected reset timestamp for a `CreditEntry`.
**Used in code as:** `RenewalCadence`, `next_reset_at`, `last_reset_at`
**Not to be confused with:** `ReminderRule` (which defines when to notify before a reset occurs).
**Example:** Monthly reset on the 1st of each month at 00:00 UTC.

---

## ReminderRule

**Definition:** A user-configured notification trigger attached to a `CreditEntry` specifying how many minutes before `next_reset_at` to alert the user.
**Used in code as:** `ReminderRule`, `reminder_rules`, `due_reminders`
**Not to be confused with:** `NotificationLog` (which records alerts already dispatched).
**Example:** Notify 1440 minutes (24 hours) before renewal.

---

## ResetEvent

**Definition:** An explicit action or confirmed cycle rollover that zeroes `used_amount` and advances `next_reset_at` on a `CreditEntry`.
**Used in code as:** `ResetEvent`, `reset_credit_entry`
**Not to be confused with:** Automated provider verification (TALLY never claims a provider reset without user confirmation or an explicit integration).
**Example:** User clicks "Mark reset" after confirming their monthly quota refreshed.
