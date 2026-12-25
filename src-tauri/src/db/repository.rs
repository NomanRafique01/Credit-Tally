use chrono::{DateTime, Duration, Utc};
use rusqlite::{OptionalExtension, params};

use super::models::{
    AppSettings, CreditEntry, CreditEntryInput, CreditStatus, DashboardSummary, DueReminder,
    NotificationLogItem, Profile, ProfileInput, ReminderRule, ReminderRuleInput, RenewalCadence,
};
use super::renewal::{classify_entry_status, compute_next_reset_at};
use super::{Database, DbError};

const DEFAULT_UPCOMING_WINDOW_HOURS: i64 = 48;

fn read_upcoming_window_hours(conn: &rusqlite::Connection) -> i64 {
    conn.query_row(
        "SELECT value FROM app_settings WHERE key = 'upcoming_window_hours'",
        [],
        |row| row.get::<_, String>(0),
    )
    .optional()
    .ok()
    .flatten()
    .and_then(|v| v.parse::<i64>().ok())
    .filter(|&v| v >= 1)
    .unwrap_or(DEFAULT_UPCOMING_WINDOW_HOURS)
}

fn now_rfc3339() -> String {
    Utc::now().to_rfc3339()
}

fn parse_rfc3339(value: Option<&str>) -> Option<DateTime<Utc>> {
    value
        .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
        .map(|dt| dt.with_timezone(&Utc))
}

impl Database {
    pub fn list_profiles(&self, include_archived: bool) -> Result<Vec<Profile>, DbError> {
        self.with_conn(|conn| {
            let sql = if include_archived {
                "SELECT id, name, provider, category, notes, icon, archived, created_at, updated_at
                 FROM profiles ORDER BY archived ASC, name COLLATE NOCASE ASC"
            } else {
                "SELECT id, name, provider, category, notes, icon, archived, created_at, updated_at
                 FROM profiles WHERE archived = 0 ORDER BY name COLLATE NOCASE ASC"
            };
            let mut stmt = conn.prepare(sql)?;
            let rows = stmt.query_map([], |row| {
                Ok(Profile {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    provider: row.get(2)?,
                    category: row.get(3)?,
                    notes: row.get(4)?,
                    icon: row.get(5)?,
                    archived: row.get::<_, i64>(6)? != 0,
                    created_at: row.get(7)?,
                    updated_at: row.get(8)?,
                })
            })?;

            rows.collect::<Result<Vec<_>, _>>().map_err(DbError::from)
        })
    }

    pub fn upsert_profile(&self, input: ProfileInput) -> Result<Profile, DbError> {
        let trimmed_name = input.name.trim().to_string();
        if trimmed_name.is_empty() {
            return Err(DbError::Validation("profile name cannot be empty".into()));
        }
        let now = now_rfc3339();
        let icon = input
            .icon
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or("sparkles")
            .to_string();

        self.with_conn(|conn| {
            let id = if let Some(existing_id) = input.id {
                let updated = conn.execute(
                    "UPDATE profiles
                     SET name = ?1, provider = ?2, category = ?3, notes = ?4, icon = ?5, updated_at = ?6
                     WHERE id = ?7",
                    params![
                        trimmed_name,
                        input.provider.trim(),
                        input.category.trim(),
                        input.notes.trim(),
                        icon,
                        now,
                        existing_id
                    ],
                )?;
                if updated == 0 {
                    return Err(DbError::NotFound(format!("profile {existing_id}")));
                }
                existing_id
            } else {
                conn.execute(
                    "INSERT INTO profiles (name, provider, category, notes, icon, archived, created_at, updated_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6, ?6)",
                    params![
                        trimmed_name,
                        input.provider.trim(),
                        input.category.trim(),
                        input.notes.trim(),
                        icon,
                        now
                    ],
                )?;
                conn.last_insert_rowid()
            };

            conn.query_row(
                "SELECT id, name, provider, category, notes, icon, archived, created_at, updated_at
                 FROM profiles WHERE id = ?1",
                [id],
                |row| {
                    Ok(Profile {
                        id: row.get(0)?,
                        name: row.get(1)?,
                        provider: row.get(2)?,
                        category: row.get(3)?,
                        notes: row.get(4)?,
                        icon: row.get(5)?,
                        archived: row.get::<_, i64>(6)? != 0,
                        created_at: row.get(7)?,
                        updated_at: row.get(8)?,
                    })
                },
            )
            .map_err(DbError::from)
        })
    }

    pub fn archive_profile(&self, profile_id: i64, archived: bool) -> Result<(), DbError> {
        let now = now_rfc3339();
        self.with_conn(|conn| {
            let affected = conn.execute(
                "UPDATE profiles SET archived = ?1, updated_at = ?2 WHERE id = ?3",
                params![i64::from(archived), now, profile_id],
            )?;
            if affected == 0 {
                return Err(DbError::NotFound(format!("profile {profile_id}")));
            }
            Ok(())
        })
    }

    pub fn delete_profile(&self, profile_id: i64) -> Result<(), DbError> {
        self.with_conn(|conn| {
            let affected =
                conn.execute("DELETE FROM profiles WHERE id = ?1", params![profile_id])?;
            if affected == 0 {
                return Err(DbError::NotFound(format!("profile {profile_id}")));
            }
            Ok(())
        })
    }

    pub fn list_credit_entries(
        &self,
        profile_id: Option<i64>,
    ) -> Result<Vec<CreditEntry>, DbError> {
        let now = Utc::now();
        self.with_conn(|conn| {
            let upcoming_window_hours = read_upcoming_window_hours(conn);
            let base = "SELECT id, profile_id, label, total_limit, used_amount, unit,
                               renewal_cadence, custom_interval_days, next_reset_at,
                               last_reset_at, created_at, updated_at
                        FROM credit_entries";
            let mut entries = Vec::new();

            if let Some(pid) = profile_id {
                let mut stmt = conn.prepare(&format!(
                    "{base} WHERE profile_id = ?1 ORDER BY COALESCE(next_reset_at, '9999') ASC, id ASC"
                ))?;
                let rows = stmt.query_map([pid], |row| {
                    map_credit_entry(row, now, upcoming_window_hours)
                })?;
                for row in rows {
                    entries.push(row?);
                }
            } else {
                let mut stmt = conn.prepare(&format!(
                    "{base} ORDER BY COALESCE(next_reset_at, '9999') ASC, id ASC"
                ))?;
                let rows =
                    stmt.query_map([], |row| map_credit_entry(row, now, upcoming_window_hours))?;
                for row in rows {
                    entries.push(row?);
                }
            }
            Ok(entries)
        })
    }

    pub fn upsert_credit_entry(&self, input: CreditEntryInput) -> Result<CreditEntry, DbError> {
        let label = input.label.trim().to_string();
        if label.is_empty() {
            return Err(DbError::Validation("entry label cannot be empty".into()));
        }
        if input.total_limit < 0.0 || input.used_amount < 0.0 {
            return Err(DbError::Validation(
                "total_limit and used_amount must be non-negative".into(),
            ));
        }

        let now = Utc::now();
        let now_str = now.to_rfc3339();
        let next_reset = match input.next_reset_at {
            Some(ref ts) if !ts.trim().is_empty() => Some(ts.trim().to_string()),
            _ => compute_next_reset_at(now, input.renewal_cadence, input.custom_interval_days)
                .map(|dt| dt.to_rfc3339()),
        };

        self.with_conn(|conn| {
            let id = if let Some(existing_id) = input.id {
                let affected = conn.execute(
                    "UPDATE credit_entries
                     SET profile_id = ?1, label = ?2, total_limit = ?3, used_amount = ?4,
                         unit = ?5, renewal_cadence = ?6, custom_interval_days = ?7,
                         next_reset_at = ?8, updated_at = ?9
                     WHERE id = ?10",
                    params![
                        input.profile_id,
                        label,
                        input.total_limit,
                        input.used_amount,
                        input.unit.trim(),
                        input.renewal_cadence.as_str(),
                        input.custom_interval_days,
                        next_reset,
                        now_str,
                        existing_id
                    ],
                )?;
                if affected == 0 {
                    return Err(DbError::NotFound(format!("credit_entry {existing_id}")));
                }
                existing_id
            } else {
                conn.execute(
                    "INSERT INTO credit_entries (
                        profile_id, label, total_limit, used_amount, unit,
                        renewal_cadence, custom_interval_days, next_reset_at,
                        last_reset_at, created_at, updated_at
                     ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, NULL, ?9, ?9)",
                    params![
                        input.profile_id,
                        label,
                        input.total_limit,
                        input.used_amount,
                        input.unit.trim(),
                        input.renewal_cadence.as_str(),
                        input.custom_interval_days,
                        next_reset,
                        now_str
                    ],
                )?;
                conn.last_insert_rowid()
            };

            let upcoming_window_hours = read_upcoming_window_hours(conn);
            conn.query_row(
                "SELECT id, profile_id, label, total_limit, used_amount, unit,
                        renewal_cadence, custom_interval_days, next_reset_at,
                        last_reset_at, created_at, updated_at
                 FROM credit_entries WHERE id = ?1",
                [id],
                |row| map_credit_entry(row, now, upcoming_window_hours),
            )
            .map_err(DbError::from)
        })
    }

    pub fn record_usage(&self, entry_id: i64, delta: f64) -> Result<CreditEntry, DbError> {
        let now = Utc::now();
        let now_str = now.to_rfc3339();
        self.with_conn(|conn| {
            let affected = conn.execute(
                "UPDATE credit_entries
                 SET used_amount = MAX(0.0, used_amount + ?1), updated_at = ?2
                 WHERE id = ?3",
                params![delta, now_str, entry_id],
            )?;
            if affected == 0 {
                return Err(DbError::NotFound(format!("credit_entry {entry_id}")));
            }
            let upcoming_window_hours = read_upcoming_window_hours(conn);
            conn.query_row(
                "SELECT id, profile_id, label, total_limit, used_amount, unit,
                        renewal_cadence, custom_interval_days, next_reset_at,
                        last_reset_at, created_at, updated_at
                 FROM credit_entries WHERE id = ?1",
                [entry_id],
                |row| map_credit_entry(row, now, upcoming_window_hours),
            )
            .map_err(DbError::from)
        })
    }

    pub fn mark_reset(&self, entry_id: i64) -> Result<CreditEntry, DbError> {
        let now = Utc::now();
        let now_str = now.to_rfc3339();
        self.with_conn(|conn| {
            let (cadence_str, custom_days, current_next): (String, Option<i64>, Option<String>) =
                conn.query_row(
                    "SELECT renewal_cadence, custom_interval_days, next_reset_at
                     FROM credit_entries WHERE id = ?1",
                    [entry_id],
                    |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
                )
                .optional()?
                .ok_or_else(|| DbError::NotFound(format!("credit_entry {entry_id}")))?;

            let cadence = RenewalCadence::parse(&cadence_str).unwrap_or(RenewalCadence::Monthly);
            let anchor = parse_rfc3339(current_next.as_deref())
                .filter(|dt| *dt > now)
                .unwrap_or(now);
            let next_reset =
                compute_next_reset_at(anchor, cadence, custom_days).map(|dt| dt.to_rfc3339());

            conn.execute(
                "UPDATE credit_entries
                 SET used_amount = 0.0, last_reset_at = ?1, next_reset_at = ?2, updated_at = ?1
                 WHERE id = ?3",
                params![now_str, next_reset, entry_id],
            )?;

            let upcoming_window_hours = read_upcoming_window_hours(conn);
            conn.query_row(
                "SELECT id, profile_id, label, total_limit, used_amount, unit,
                        renewal_cadence, custom_interval_days, next_reset_at,
                        last_reset_at, created_at, updated_at
                 FROM credit_entries WHERE id = ?1",
                [entry_id],
                |row| map_credit_entry(row, now, upcoming_window_hours),
            )
            .map_err(DbError::from)
        })
    }

    pub fn delete_credit_entry(&self, entry_id: i64) -> Result<(), DbError> {
        self.with_conn(|conn| {
            let affected = conn.execute("DELETE FROM credit_entries WHERE id = ?1", [entry_id])?;
            if affected == 0 {
                return Err(DbError::NotFound(format!("credit_entry {entry_id}")));
            }
            Ok(())
        })
    }

    pub fn list_reminder_rules(&self, entry_id: i64) -> Result<Vec<ReminderRule>, DbError> {
        self.with_conn(|conn| {
            let mut stmt = conn.prepare(
                "SELECT id, entry_id, lead_minutes, enabled, last_notified_at
                 FROM reminder_rules WHERE entry_id = ?1 ORDER BY lead_minutes DESC",
            )?;
            let rows = stmt.query_map([entry_id], |row| {
                Ok(ReminderRule {
                    id: row.get(0)?,
                    entry_id: row.get(1)?,
                    lead_minutes: row.get(2)?,
                    enabled: row.get::<_, i64>(3)? != 0,
                    last_notified_at: row.get(4)?,
                })
            })?;
            rows.collect::<Result<Vec<_>, _>>().map_err(DbError::from)
        })
    }

    pub fn upsert_reminder_rule(&self, input: ReminderRuleInput) -> Result<ReminderRule, DbError> {
        if input.lead_minutes < 0 {
            return Err(DbError::Validation(
                "lead_minutes must be non-negative".into(),
            ));
        }

        self.with_conn(|conn| {
            let id = if let Some(existing_id) = input.id {
                let affected = conn.execute(
                    "UPDATE reminder_rules SET lead_minutes = ?1, enabled = ?2 WHERE id = ?3",
                    params![input.lead_minutes, i64::from(input.enabled), existing_id],
                )?;
                if affected == 0 {
                    return Err(DbError::NotFound(format!("reminder_rule {existing_id}")));
                }
                existing_id
            } else {
                conn.execute(
                    "INSERT INTO reminder_rules (entry_id, lead_minutes, enabled)
                     VALUES (?1, ?2, ?3)",
                    params![input.entry_id, input.lead_minutes, i64::from(input.enabled)],
                )?;
                conn.last_insert_rowid()
            };

            conn.query_row(
                "SELECT id, entry_id, lead_minutes, enabled, last_notified_at
                 FROM reminder_rules WHERE id = ?1",
                [id],
                |row| {
                    Ok(ReminderRule {
                        id: row.get(0)?,
                        entry_id: row.get(1)?,
                        lead_minutes: row.get(2)?,
                        enabled: row.get::<_, i64>(3)? != 0,
                        last_notified_at: row.get(4)?,
                    })
                },
            )
            .map_err(DbError::from)
        })
    }

    pub fn due_reminders(&self, as_of: DateTime<Utc>) -> Result<Vec<DueReminder>, DbError> {
        self.with_conn(|conn| {
            let mut stmt = conn.prepare(
                "SELECT r.id, r.entry_id, p.id, p.name, e.label, e.next_reset_at, r.lead_minutes, r.last_notified_at
                 FROM reminder_rules r
                 INNER JOIN credit_entries e ON e.id = r.entry_id
                 INNER JOIN profiles p ON p.id = e.profile_id
                 WHERE r.enabled = 1 AND p.archived = 0 AND e.next_reset_at IS NOT NULL",
            )?;

            let mut due = Vec::new();
            let rows = stmt.query_map([], |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, i64>(1)?,
                    row.get::<_, i64>(2)?,
                    row.get::<_, String>(3)?,
                    row.get::<_, String>(4)?,
                    row.get::<_, String>(5)?,
                    row.get::<_, i64>(6)?,
                    row.get::<_, Option<String>>(7)?,
                ))
            })?;

            for row in rows {
                let (
                    rule_id,
                    entry_id,
                    profile_id,
                    profile_name,
                    entry_label,
                    next_reset_str,
                    lead_minutes,
                    last_notified_str,
                ) = row?;
                let Some(next_reset) = parse_rfc3339(Some(&next_reset_str)) else {
                    continue;
                };
                let due_at = next_reset - Duration::minutes(lead_minutes);
                if due_at <= as_of {
                    let already_notified = parse_rfc3339(last_notified_str.as_deref())
                        .is_some_and(|last| last >= due_at);
                    if !already_notified {
                        due.push(DueReminder {
                            rule_id,
                            entry_id,
                            profile_id,
                            profile_name,
                            entry_label,
                            next_reset_at: next_reset_str,
                            lead_minutes,
                            due_at: due_at.to_rfc3339(),
                        });
                    }
                }
            }

            due.sort_by(|a, b| a.due_at.cmp(&b.due_at));
            Ok(due)
        })
    }

    pub fn get_dashboard_summary(&self) -> Result<DashboardSummary, DbError> {
        let entries = self.list_credit_entries(None)?;
        let profiles = self.list_profiles(false)?;

        let mut upcoming_count = 0_i64;
        let mut overdue_count = 0_i64;
        for entry in &entries {
            match entry.status {
                CreditStatus::Upcoming => upcoming_count += 1,
                CreditStatus::Overdue => overdue_count += 1,
                CreditStatus::Ok | CreditStatus::Exhausted => {}
            }
        }

        Ok(DashboardSummary {
            profile_count: profiles.len() as i64,
            entry_count: entries.len() as i64,
            upcoming_count,
            overdue_count,
        })
    }

    pub fn get_setting(&self, key: &str) -> Result<Option<String>, DbError> {
        self.with_conn(|conn| {
            conn.query_row(
                "SELECT value FROM app_settings WHERE key = ?1",
                [key],
                |row| row.get(0),
            )
            .optional()
            .map_err(DbError::from)
        })
    }

    pub fn set_setting(&self, key: &str, value: &str) -> Result<(), DbError> {
        self.with_conn(|conn| {
            conn.execute(
                "INSERT INTO app_settings (key, value) VALUES (?1, ?2)
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                params![key, value],
            )?;
            Ok(())
        })
    }

    pub fn get_settings(&self) -> Result<AppSettings, DbError> {
        let defaults = AppSettings::default();
        let upcoming_window_hours = self
            .get_setting("upcoming_window_hours")?
            .and_then(|v| v.parse::<i64>().ok())
            .filter(|&v| v >= 1)
            .unwrap_or(defaults.upcoming_window_hours);
        let default_lead_minutes = self
            .get_setting("default_lead_minutes")?
            .and_then(|v| v.parse::<i64>().ok())
            .filter(|&v| v >= 0)
            .unwrap_or(defaults.default_lead_minutes);
        let notifications_enabled = self
            .get_setting("notifications_enabled")?
            .map(|v| v != "false" && v != "0")
            .unwrap_or(defaults.notifications_enabled);
        let currency_unit = self
            .get_setting("currency_unit")?
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty())
            .unwrap_or(defaults.currency_unit);
        let theme = self
            .get_setting("theme")?
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty())
            .unwrap_or(defaults.theme);

        Ok(AppSettings {
            upcoming_window_hours,
            default_lead_minutes,
            notifications_enabled,
            currency_unit,
            theme,
        })
    }

    pub fn update_settings(&self, settings: AppSettings) -> Result<AppSettings, DbError> {
        if settings.upcoming_window_hours < 1 {
            return Err(DbError::Validation(
                "upcoming_window_hours must be at least 1".into(),
            ));
        }
        if settings.default_lead_minutes < 0 {
            return Err(DbError::Validation(
                "default_lead_minutes must be non-negative".into(),
            ));
        }
        let currency_unit = settings.currency_unit.trim();
        if currency_unit.is_empty() {
            return Err(DbError::Validation("currency_unit cannot be empty".into()));
        }
        let theme = settings.theme.trim();
        if theme.is_empty() {
            return Err(DbError::Validation("theme cannot be empty".into()));
        }

        self.set_setting(
            "upcoming_window_hours",
            &settings.upcoming_window_hours.to_string(),
        )?;
        self.set_setting(
            "default_lead_minutes",
            &settings.default_lead_minutes.to_string(),
        )?;
        self.set_setting(
            "notifications_enabled",
            if settings.notifications_enabled {
                "true"
            } else {
                "false"
            },
        )?;
        self.set_setting("currency_unit", currency_unit)?;
        self.set_setting("theme", theme)?;

        self.get_settings()
    }

    pub fn next_due_reminder_at(&self) -> Result<Option<DateTime<Utc>>, DbError> {
        self.with_conn(|conn| {
            let mut stmt = conn.prepare(
                "SELECT e.next_reset_at, r.lead_minutes, r.last_notified_at
                 FROM reminder_rules r
                 INNER JOIN credit_entries e ON e.id = r.entry_id
                 INNER JOIN profiles p ON p.id = e.profile_id
                 WHERE r.enabled = 1 AND p.archived = 0 AND e.next_reset_at IS NOT NULL",
            )?;

            let mut earliest: Option<DateTime<Utc>> = None;
            let rows = stmt.query_map([], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, i64>(1)?,
                    row.get::<_, Option<String>>(2)?,
                ))
            })?;

            for row in rows {
                let (next_reset_str, lead_minutes, last_notified_str) = row?;
                let Some(next_reset) = parse_rfc3339(Some(&next_reset_str)) else {
                    continue;
                };
                let due_at = next_reset - Duration::minutes(lead_minutes);
                let already_notified =
                    parse_rfc3339(last_notified_str.as_deref()).is_some_and(|last| last >= due_at);
                if !already_notified {
                    earliest = Some(match earliest {
                        Some(current) => current.min(due_at),
                        None => due_at,
                    });
                }
            }

            Ok(earliest)
        })
    }

    pub fn record_fired_reminders(
        &self,
        as_of: DateTime<Utc>,
    ) -> Result<Vec<NotificationLogItem>, DbError> {
        let due = self.due_reminders(as_of)?;
        if due.is_empty() {
            return Ok(Vec::new());
        }

        let fired_at = as_of.to_rfc3339();
        self.with_conn(|conn| {
            let mut items = Vec::with_capacity(due.len());
            for item in &due {
                let title = format!("{} renewal reminder", item.profile_name);
                let body = format!(
                    "{} resets at {}",
                    item.entry_label, item.next_reset_at
                );
                conn.execute(
                    "UPDATE reminder_rules SET last_notified_at = ?1 WHERE id = ?2",
                    params![fired_at, item.rule_id],
                )?;
                conn.execute(
                    "INSERT INTO notification_log (rule_id, entry_id, title, body, fired_at, acknowledged)
                     VALUES (?1, ?2, ?3, ?4, ?5, 0)",
                    params![item.rule_id, item.entry_id, title, body, fired_at],
                )?;
                let id = conn.last_insert_rowid();
                items.push(NotificationLogItem {
                    id,
                    rule_id: item.rule_id,
                    entry_id: item.entry_id,
                    title,
                    body,
                    fired_at: fired_at.clone(),
                    acknowledged: false,
                });
            }
            Ok(items)
        })
    }

    pub fn list_notifications(&self, limit: i64) -> Result<Vec<NotificationLogItem>, DbError> {
        let safe_limit = limit.clamp(1, 200);
        self.with_conn(|conn| {
            let mut stmt = conn.prepare(
                "SELECT id, rule_id, entry_id, title, body, fired_at, acknowledged
                 FROM notification_log
                 ORDER BY fired_at DESC, id DESC
                 LIMIT ?1",
            )?;
            let rows = stmt.query_map([safe_limit], |row| {
                Ok(NotificationLogItem {
                    id: row.get(0)?,
                    rule_id: row.get(1)?,
                    entry_id: row.get(2)?,
                    title: row.get(3)?,
                    body: row.get(4)?,
                    fired_at: row.get(5)?,
                    acknowledged: row.get::<_, i64>(6)? != 0,
                })
            })?;
            rows.collect::<Result<Vec<_>, _>>().map_err(DbError::from)
        })
    }

    pub fn acknowledge_notification(&self, notification_id: i64) -> Result<(), DbError> {
        self.with_conn(|conn| {
            let affected = conn.execute(
                "UPDATE notification_log SET acknowledged = 1 WHERE id = ?1",
                [notification_id],
            )?;
            if affected == 0 {
                return Err(DbError::NotFound(format!("notification {notification_id}")));
            }
            Ok(())
        })
    }
}

fn map_credit_entry(
    row: &rusqlite::Row<'_>,
    now: DateTime<Utc>,
    upcoming_window_hours: i64,
) -> Result<CreditEntry, rusqlite::Error> {
    let total_limit: f64 = row.get(3)?;
    let used_amount: f64 = row.get(4)?;
    let cadence_str: String = row.get(6)?;
    let next_reset_at: Option<String> = row.get(8)?;
    let cadence = RenewalCadence::parse(&cadence_str).unwrap_or(RenewalCadence::Monthly);
    let status = classify_entry_status(
        used_amount,
        total_limit,
        parse_rfc3339(next_reset_at.as_deref()),
        now,
        upcoming_window_hours,
    );

    Ok(CreditEntry {
        id: row.get(0)?,
        profile_id: row.get(1)?,
        label: row.get(2)?,
        total_limit,
        used_amount,
        unit: row.get(5)?,
        renewal_cadence: cadence,
        custom_interval_days: row.get(7)?,
        next_reset_at,
        last_reset_at: row.get(9)?,
        status,
        created_at: row.get(10)?,
        updated_at: row.get(11)?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn profile_and_credit_entry_crud_and_cascade_work() {
        let db = Database::open_in_memory().unwrap();
        let profile = db
            .upsert_profile(ProfileInput {
                id: None,
                name: "Personal API".into(),
                provider: "OpenAI".into(),
                category: "AI".into(),
                notes: "".into(),
                icon: None,
            })
            .unwrap();

        let entry = db
            .upsert_credit_entry(CreditEntryInput {
                id: None,
                profile_id: profile.id,
                label: "Monthly Credits".into(),
                total_limit: 20.0,
                used_amount: 5.0,
                unit: "USD".into(),
                renewal_cadence: RenewalCadence::Monthly,
                custom_interval_days: None,
                next_reset_at: Some((Utc::now() + Duration::hours(12)).to_rfc3339()),
            })
            .unwrap();
        assert_eq!(entry.status, CreditStatus::Upcoming);

        let updated = db.record_usage(entry.id, 3.5).unwrap();
        assert_eq!(updated.used_amount, 8.5);

        let reset = db.mark_reset(entry.id).unwrap();
        assert_eq!(reset.used_amount, 0.0);
        assert!(reset.last_reset_at.is_some());

        let summary = db.get_dashboard_summary().unwrap();
        assert_eq!(summary.profile_count, 1);
        assert_eq!(summary.entry_count, 1);

        db.delete_credit_entry(entry.id).unwrap();
        assert!(db.list_credit_entries(Some(profile.id)).unwrap().is_empty());
    }

    #[test]
    fn due_reminders_filters_archived_profiles_and_future_rules() {
        let db = Database::open_in_memory().unwrap();
        let profile = db
            .upsert_profile(ProfileInput {
                id: None,
                name: "Work Tier".into(),
                provider: "Cloud".into(),
                category: "Infra".into(),
                notes: "".into(),
                icon: None,
            })
            .unwrap();

        let reset_at = Utc::now() + Duration::minutes(30);
        let entry = db
            .upsert_credit_entry(CreditEntryInput {
                id: None,
                profile_id: profile.id,
                label: "Fast Requests".into(),
                total_limit: 500.0,
                used_amount: 100.0,
                unit: "req".into(),
                renewal_cadence: RenewalCadence::Monthly,
                custom_interval_days: None,
                next_reset_at: Some(reset_at.to_rfc3339()),
            })
            .unwrap();

        db.upsert_reminder_rule(ReminderRuleInput {
            id: None,
            entry_id: entry.id,
            lead_minutes: 60,
            enabled: true,
        })
        .unwrap();

        let due = db.due_reminders(Utc::now()).unwrap();
        assert_eq!(due.len(), 1);
        assert_eq!(due[0].entry_label, "Fast Requests");

        db.archive_profile(profile.id, true).unwrap();
        assert!(db.due_reminders(Utc::now()).unwrap().is_empty());
    }

    #[test]
    fn settings_round_trip() {
        let db = Database::open_in_memory().unwrap();
        assert_eq!(db.get_setting("theme").unwrap(), None);
        db.set_setting("theme", "light").unwrap();
        assert_eq!(db.get_setting("theme").unwrap().as_deref(), Some("light"));
    }

    #[test]
    fn profile_validation_archive_and_delete_cascade() {
        let db = Database::open_in_memory().unwrap();
        let err = db
            .upsert_profile(ProfileInput {
                id: None,
                name: "   ".into(),
                provider: "OpenAI".into(),
                category: "AI".into(),
                notes: "".into(),
                icon: None,
            })
            .unwrap_err();
        assert!(matches!(err, DbError::Validation(_)));

        let missing = db.archive_profile(9999, true).unwrap_err();
        assert!(matches!(missing, DbError::NotFound(_)));

        let p1 = db
            .upsert_profile(ProfileInput {
                id: None,
                name: "Alpha".into(),
                provider: "Cursor".into(),
                category: "2026-06-01".into(),
                notes: "Added: 2026-06-01".into(),
                icon: Some("  ".into()),
            })
            .unwrap();
        assert_eq!(p1.icon, "sparkles");

        db.upsert_credit_entry(CreditEntryInput {
            id: None,
            profile_id: p1.id,
            label: "Monthly".into(),
            total_limit: 500.0,
            used_amount: 10.0,
            unit: "credits".into(),
            renewal_cadence: RenewalCadence::Monthly,
            custom_interval_days: None,
            next_reset_at: None,
        })
        .unwrap();

        db.archive_profile(p1.id, true).unwrap();
        assert!(db.list_profiles(false).unwrap().is_empty());
        assert_eq!(db.list_profiles(true).unwrap().len(), 1);
        assert_eq!(db.get_dashboard_summary().unwrap().profile_count, 0);

        db.delete_profile(p1.id).unwrap();
        assert!(db.list_profiles(true).unwrap().is_empty());
        assert!(db.list_credit_entries(None).unwrap().is_empty());
    }

    #[test]
    fn credit_entry_validation_usage_clamping_and_reset_semantics() {
        let db = Database::open_in_memory().unwrap();
        let profile = db
            .upsert_profile(ProfileInput {
                id: None,
                name: "Main".into(),
                provider: "Antigravity".into(),
                category: "".into(),
                notes: "".into(),
                icon: None,
            })
            .unwrap();

        let empty_label = db
            .upsert_credit_entry(CreditEntryInput {
                id: None,
                profile_id: profile.id,
                label: "  ".into(),
                total_limit: 10.0,
                used_amount: 0.0,
                unit: "credits".into(),
                renewal_cadence: RenewalCadence::Daily,
                custom_interval_days: None,
                next_reset_at: None,
            })
            .unwrap_err();
        assert!(matches!(empty_label, DbError::Validation(_)));

        let negative_limit = db
            .upsert_credit_entry(CreditEntryInput {
                id: None,
                profile_id: profile.id,
                label: "Quota".into(),
                total_limit: -1.0,
                used_amount: 0.0,
                unit: "credits".into(),
                renewal_cadence: RenewalCadence::Daily,
                custom_interval_days: None,
                next_reset_at: None,
            })
            .unwrap_err();
        assert!(matches!(negative_limit, DbError::Validation(_)));

        let entry = db
            .upsert_credit_entry(CreditEntryInput {
                id: None,
                profile_id: profile.id,
                label: "Quota".into(),
                total_limit: 100.0,
                used_amount: 10.0,
                unit: "credits".into(),
                renewal_cadence: RenewalCadence::OneTime,
                custom_interval_days: None,
                next_reset_at: None,
            })
            .unwrap();
        assert!(entry.next_reset_at.is_none());

        // Negative delta beyond current used_amount clamps at 0.0
        let clamped = db.record_usage(entry.id, -50.0).unwrap();
        assert_eq!(clamped.used_amount, 0.0);

        let reset = db.mark_reset(entry.id).unwrap();
        assert_eq!(reset.used_amount, 0.0);
        assert!(reset.next_reset_at.is_none());
        assert!(reset.last_reset_at.is_some());
    }

    #[test]
    fn notification_lifecycle_and_settings_validation() {
        let db = Database::open_in_memory().unwrap();
        let profile = db
            .upsert_profile(ProfileInput {
                id: None,
                name: "Dev".into(),
                provider: "Claude Code".into(),
                category: "".into(),
                notes: "".into(),
                icon: None,
            })
            .unwrap();

        let reset_at = Utc::now() + Duration::minutes(15);
        let entry = db
            .upsert_credit_entry(CreditEntryInput {
                id: None,
                profile_id: profile.id,
                label: "Session".into(),
                total_limit: 100.0,
                used_amount: 50.0,
                unit: "credits".into(),
                renewal_cadence: RenewalCadence::Daily,
                custom_interval_days: None,
                next_reset_at: Some(reset_at.to_rfc3339()),
            })
            .unwrap();

        let bad_rule = db
            .upsert_reminder_rule(ReminderRuleInput {
                id: None,
                entry_id: entry.id,
                lead_minutes: -5,
                enabled: true,
            })
            .unwrap_err();
        assert!(matches!(bad_rule, DbError::Validation(_)));

        let rule = db
            .upsert_reminder_rule(ReminderRuleInput {
                id: None,
                entry_id: entry.id,
                lead_minutes: 30,
                enabled: true,
            })
            .unwrap();
        assert_eq!(db.list_reminder_rules(entry.id).unwrap().len(), 1);
        assert!(db.next_due_reminder_at().unwrap().is_some());

        let fired = db.record_fired_reminders(Utc::now()).unwrap();
        assert_eq!(fired.len(), 1);
        assert!(!fired[0].acknowledged);
        assert!(db.next_due_reminder_at().unwrap().is_none());

        db.acknowledge_notification(fired[0].id).unwrap();
        let listed = db.list_notifications(10).unwrap();
        assert_eq!(listed.len(), 1);
        assert!(listed[0].acknowledged);
        assert_eq!(listed[0].rule_id, rule.id);

        assert!(matches!(
            db.acknowledge_notification(99999).unwrap_err(),
            DbError::NotFound(_)
        ));

        let bad_settings = db
            .update_settings(AppSettings {
                upcoming_window_hours: 0,
                ..AppSettings::default()
            })
            .unwrap_err();
        assert!(matches!(bad_settings, DbError::Validation(_)));
    }
}
