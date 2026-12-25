use std::sync::{Arc, Condvar, Mutex};
use std::time::Duration as StdDuration;

use chrono::{DateTime, Utc};
use tauri::{AppHandle, Emitter, Manager};

use crate::ToastPayload;
use crate::db::Database;
use crate::db::models::NotificationLogItem;

const MAX_SLEEP_WINDOW: StdDuration = StdDuration::from_secs(24 * 60 * 60);

#[derive(Debug, Default)]
struct SignalState {
    revision: u64,
    shutdown: bool,
}

/// Event-driven wakeup handle shared between IPC commands and the single scheduler thread.
#[derive(Clone, Default)]
pub struct SchedulerSignal {
    inner: Arc<(Mutex<SignalState>, Condvar)>,
}

impl SchedulerSignal {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn notify(&self) {
        let (lock, cvar) = &*self.inner;
        if let Ok(mut state) = lock.lock() {
            state.revision = state.revision.wrapping_add(1);
            cvar.notify_one();
        }
    }

    pub fn shutdown(&self) {
        let (lock, cvar) = &*self.inner;
        if let Ok(mut state) = lock.lock() {
            state.shutdown = true;
            cvar.notify_all();
        }
    }

    fn wait_for_change(&self, seen_revision: u64, timeout: Option<StdDuration>) -> Option<u64> {
        let (lock, cvar) = &*self.inner;
        let guard = lock.lock().ok()?;
        let guard = match timeout {
            Some(dur) => {
                let (g, _) = cvar
                    .wait_timeout_while(guard, dur, |s| !s.shutdown && s.revision == seen_revision)
                    .ok()?;
                g
            }
            None => cvar
                .wait_while(guard, |s| !s.shutdown && s.revision == seen_revision)
                .ok()?,
        };
        if guard.shutdown {
            None
        } else {
            Some(guard.revision)
        }
    }
}

pub fn compute_sleep_duration(
    next_due: Option<DateTime<Utc>>,
    now: DateTime<Utc>,
) -> Option<StdDuration> {
    let due = next_due?;
    let delta = due.signed_duration_since(now);
    let std_dur = delta.to_std().unwrap_or(StdDuration::ZERO);
    Some(std_dur.min(MAX_SLEEP_WINDOW))
}

pub fn process_due_reminders(db: &Database, now: DateTime<Utc>) -> Vec<NotificationLogItem> {
    db.record_fired_reminders(now).unwrap_or_default()
}

pub fn spawn_scheduler(app: AppHandle, signal: SchedulerSignal) {
    let _ = std::thread::Builder::new()
        .name("tally-scheduler".into())
        .spawn(move || {
            let mut seen_revision = 0_u64;
            loop {
                let db = app.state::<Database>();
                let now = Utc::now();
                let fired = process_due_reminders(&db, now);
                if !fired.is_empty() {
                    let _ = app.emit("reminders-updated", &fired);
                    let notifications_enabled = db
                        .get_settings()
                        .map(|s| s.notifications_enabled)
                        .unwrap_or(true);
                    if notifications_enabled {
                        let entries = db.list_credit_entries(None).unwrap_or_default();
                        let profiles = db.list_profiles(true).unwrap_or_default();
                        for item in &fired {
                            let entry = entries.iter().find(|e| e.id == item.entry_id);
                            let profile = entry.and_then(|e| {
                                profiles.iter().find(|p| p.id == e.profile_id)
                            });
                            let account_name = profile
                                .map(|p| p.name.clone())
                                .unwrap_or_else(|| "Account".to_string());
                            let platform_name = profile
                                .map(|p| p.provider.clone())
                                .filter(|s| !s.is_empty())
                                .or_else(|| entry.map(|e| e.label.clone()))
                                .unwrap_or_else(|| item.title.clone());
                            let renewal_date = entry
                                .and_then(|e| e.next_reset_at.clone())
                                .unwrap_or_else(|| item.fired_at.clone());

                            crate::show_notification_toast(
                                &app,
                                ToastPayload {
                                    id: format!("notif-{}", item.id),
                                    account_name,
                                    platform_name,
                                    renewal_date,
                                    notification_id: Some(item.id),
                                },
                            );
                        }
                    }
                }

                let next_due = db.next_due_reminder_at().ok().flatten();
                let sleep_for = compute_sleep_duration(next_due, Utc::now());
                match signal.wait_for_change(seen_revision, sleep_for) {
                    Some(next_rev) => seen_revision = next_rev,
                    None => break,
                }
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::Duration;

    use crate::db::models::{CreditEntryInput, ProfileInput, ReminderRuleInput, RenewalCadence};

    #[test]
    fn compute_sleep_duration_handles_none_overdue_and_future() {
        let now = Utc::now();
        assert_eq!(compute_sleep_duration(None, now), None);
        assert_eq!(
            compute_sleep_duration(Some(now - Duration::minutes(5)), now),
            Some(StdDuration::ZERO)
        );
        let future = compute_sleep_duration(Some(now + Duration::seconds(120)), now).unwrap();
        assert_eq!(future, StdDuration::from_secs(120));
    }

    #[test]
    fn process_due_reminders_recovers_missed_reminders_once() {
        let db = Database::open_in_memory().unwrap();
        let profile = db
            .upsert_profile(ProfileInput {
                id: None,
                name: "Cloud API".into(),
                provider: "AWS".into(),
                category: "Infra".into(),
                notes: "".into(),
                icon: None,
            })
            .unwrap();
        let now = Utc::now();
        let entry = db
            .upsert_credit_entry(CreditEntryInput {
                id: None,
                profile_id: profile.id,
                label: "Monthly Credits".into(),
                total_limit: 100.0,
                used_amount: 10.0,
                unit: "USD".into(),
                renewal_cadence: RenewalCadence::Monthly,
                custom_interval_days: None,
                next_reset_at: Some((now + Duration::minutes(10)).to_rfc3339()),
            })
            .unwrap();

        db.upsert_reminder_rule(ReminderRuleInput {
            id: None,
            entry_id: entry.id,
            lead_minutes: 30,
            enabled: true,
        })
        .unwrap();

        let fired_first = process_due_reminders(&db, now);
        assert_eq!(fired_first.len(), 1);
        assert_eq!(fired_first[0].title, "Cloud API renewal reminder");

        let fired_second = process_due_reminders(&db, now + Duration::seconds(5));
        assert!(fired_second.is_empty());
        assert_eq!(db.list_notifications(10).unwrap().len(), 1);
    }

    #[test]
    fn scheduler_signal_wakes_waiting_thread_immediately() {
        let signal = SchedulerSignal::new();
        let waiter = signal.clone();
        let handle =
            std::thread::spawn(move || waiter.wait_for_change(0, Some(StdDuration::from_secs(30))));
        std::thread::sleep(StdDuration::from_millis(20));
        signal.notify();
        let rev = handle.join().unwrap();
        assert_eq!(rev, Some(1));
    }
}
