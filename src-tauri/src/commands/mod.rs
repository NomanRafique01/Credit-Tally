use serde::Serialize;
use tauri::State;

use crate::db::models::{
    AppSettings, CreditEntry, CreditEntryInput, DashboardSummary, NotificationLogItem, Profile,
    ProfileInput, ReminderRule, ReminderRuleInput,
};
use crate::db::{Database, DbError};
use crate::scheduler::SchedulerSignal;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(tag = "code", content = "message", rename_all = "snake_case")]
pub enum CommandError {
    Validation(String),
    NotFound(String),
    Database(String),
}

impl std::fmt::Display for CommandError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Validation(msg) => write!(f, "validation error: {msg}"),
            Self::NotFound(msg) => write!(f, "not found: {msg}"),
            Self::Database(msg) => write!(f, "database error: {msg}"),
        }
    }
}

impl From<DbError> for CommandError {
    fn from(err: DbError) -> Self {
        match err {
            DbError::Validation(msg) => Self::Validation(msg),
            DbError::NotFound(msg) => Self::NotFound(msg),
            DbError::Sqlite(err) => Self::Database(err.to_string()),
            DbError::LockPoisoned => Self::Database("database lock poisoned".to_string()),
        }
    }
}

#[tauri::command]
pub fn get_dashboard_summary(db: State<'_, Database>) -> Result<DashboardSummary, CommandError> {
    db.get_dashboard_summary().map_err(CommandError::from)
}

#[tauri::command]
pub fn list_profiles(
    db: State<'_, Database>,
    include_archived: Option<bool>,
) -> Result<Vec<Profile>, CommandError> {
    db.list_profiles(include_archived.unwrap_or(false))
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn create_profile(
    db: State<'_, Database>,
    input: ProfileInput,
) -> Result<Profile, CommandError> {
    create_profile_inner(&db, input)
}

#[tauri::command]
pub fn update_profile(
    db: State<'_, Database>,
    input: ProfileInput,
) -> Result<Profile, CommandError> {
    update_profile_inner(&db, input)
}

#[tauri::command]
pub fn archive_profile(
    db: State<'_, Database>,
    signal: State<'_, SchedulerSignal>,
    profile_id: i64,
    archived: Option<bool>,
) -> Result<(), CommandError> {
    db.archive_profile(profile_id, archived.unwrap_or(true))
        .map_err(CommandError::from)?;
    signal.notify();
    Ok(())
}

#[tauri::command]
pub fn delete_profile(
    db: State<'_, Database>,
    signal: State<'_, SchedulerSignal>,
    profile_id: i64,
) -> Result<(), CommandError> {
    db.delete_profile(profile_id).map_err(CommandError::from)?;
    signal.notify();
    Ok(())
}

#[tauri::command]
pub fn list_credit_entries(
    db: State<'_, Database>,
    profile_id: Option<i64>,
) -> Result<Vec<CreditEntry>, CommandError> {
    db.list_credit_entries(profile_id)
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn upsert_credit_entry(
    db: State<'_, Database>,
    signal: State<'_, SchedulerSignal>,
    input: CreditEntryInput,
) -> Result<CreditEntry, CommandError> {
    let entry = db.upsert_credit_entry(input).map_err(CommandError::from)?;
    signal.notify();
    Ok(entry)
}

#[tauri::command]
pub fn adjust_usage(
    db: State<'_, Database>,
    entry_id: i64,
    delta: f64,
) -> Result<CreditEntry, CommandError> {
    adjust_usage_inner(&db, entry_id, delta)
}

#[tauri::command]
pub fn reset_credit_entry(
    db: State<'_, Database>,
    signal: State<'_, SchedulerSignal>,
    entry_id: i64,
) -> Result<CreditEntry, CommandError> {
    let entry = db.mark_reset(entry_id).map_err(CommandError::from)?;
    signal.notify();
    Ok(entry)
}

#[tauri::command]
pub fn delete_credit_entry(
    db: State<'_, Database>,
    signal: State<'_, SchedulerSignal>,
    entry_id: i64,
) -> Result<(), CommandError> {
    db.delete_credit_entry(entry_id)
        .map_err(CommandError::from)?;
    signal.notify();
    Ok(())
}

#[tauri::command]
pub fn get_settings(db: State<'_, Database>) -> Result<AppSettings, CommandError> {
    db.get_settings().map_err(CommandError::from)
}

#[tauri::command]
pub fn update_settings(
    db: State<'_, Database>,
    signal: State<'_, SchedulerSignal>,
    settings: AppSettings,
) -> Result<AppSettings, CommandError> {
    let updated = db.update_settings(settings).map_err(CommandError::from)?;
    signal.notify();
    Ok(updated)
}

#[tauri::command]
pub fn list_reminder_rules(
    db: State<'_, Database>,
    entry_id: i64,
) -> Result<Vec<ReminderRule>, CommandError> {
    db.list_reminder_rules(entry_id).map_err(CommandError::from)
}

#[tauri::command]
pub fn upsert_reminder_rule(
    db: State<'_, Database>,
    signal: State<'_, SchedulerSignal>,
    input: ReminderRuleInput,
) -> Result<ReminderRule, CommandError> {
    let rule = db.upsert_reminder_rule(input).map_err(CommandError::from)?;
    signal.notify();
    Ok(rule)
}

#[tauri::command]
pub fn list_notifications(
    db: State<'_, Database>,
    limit: Option<i64>,
) -> Result<Vec<NotificationLogItem>, CommandError> {
    db.list_notifications(limit.unwrap_or(50))
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn acknowledge_notification(
    db: State<'_, Database>,
    notification_id: i64,
) -> Result<(), CommandError> {
    db.acknowledge_notification(notification_id)
        .map_err(CommandError::from)
}

fn create_profile_inner(db: &Database, mut input: ProfileInput) -> Result<Profile, CommandError> {
    input.id = None;
    db.upsert_profile(input).map_err(CommandError::from)
}

fn update_profile_inner(db: &Database, input: ProfileInput) -> Result<Profile, CommandError> {
    if input.id.is_none() {
        return Err(CommandError::Validation(
            "profile id is required for update".to_string(),
        ));
    }
    db.upsert_profile(input).map_err(CommandError::from)
}

fn adjust_usage_inner(
    db: &Database,
    entry_id: i64,
    delta: f64,
) -> Result<CreditEntry, CommandError> {
    if !delta.is_finite() {
        return Err(CommandError::Validation(
            "usage delta must be a finite number".to_string(),
        ));
    }
    db.record_usage(entry_id, delta).map_err(CommandError::from)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::models::RenewalCadence;

    #[test]
    fn command_error_serializes_with_tagged_code_and_message() {
        let err = CommandError::from(DbError::NotFound("profile 42".into()));
        let json = serde_json::to_value(&err).unwrap();
        assert_eq!(json["code"], "not_found");
        assert_eq!(json["message"], "profile 42");
    }

    #[test]
    fn create_and_update_profile_enforce_id_semantics() {
        let db = Database::open_in_memory().unwrap();
        let created = create_profile_inner(
            &db,
            ProfileInput {
                id: Some(999),
                name: "Work".into(),
                provider: "Anthropic".into(),
                category: "AI".into(),
                notes: "".into(),
                icon: Some("brain".into()),
            },
        )
        .unwrap();
        assert_ne!(created.id, 999);

        let missing_id = update_profile_inner(
            &db,
            ProfileInput {
                id: None,
                name: "Work".into(),
                provider: "Anthropic".into(),
                category: "AI".into(),
                notes: "".into(),
                icon: Some("brain".into()),
            },
        );
        assert!(matches!(missing_id, Err(CommandError::Validation(_))));

        let updated = update_profile_inner(
            &db,
            ProfileInput {
                id: Some(created.id),
                name: "Work Updated".into(),
                provider: "Anthropic".into(),
                category: "AI".into(),
                notes: "Team plan".into(),
                icon: Some("cpu".into()),
            },
        )
        .unwrap();
        assert_eq!(updated.name, "Work Updated");
        assert_eq!(updated.notes, "Team plan");
    }

    #[test]
    fn adjust_usage_rejects_non_finite_values() {
        let db = Database::open_in_memory().unwrap();
        let profile = create_profile_inner(
            &db,
            ProfileInput {
                id: None,
                name: "Personal".into(),
                provider: "OpenAI".into(),
                category: "AI".into(),
                notes: "".into(),
                icon: None,
            },
        )
        .unwrap();
        let entry = db
            .upsert_credit_entry(CreditEntryInput {
                id: None,
                profile_id: profile.id,
                label: "Tokens".into(),
                total_limit: 100.0,
                used_amount: 10.0,
                unit: "credits".into(),
                renewal_cadence: RenewalCadence::Monthly,
                custom_interval_days: None,
                next_reset_at: None,
            })
            .unwrap();

        let err = adjust_usage_inner(&db, entry.id, f64::NAN).unwrap_err();
        assert!(matches!(err, CommandError::Validation(_)));

        let adjusted = adjust_usage_inner(&db, entry.id, 15.0).unwrap();
        assert_eq!(adjusted.used_amount, 25.0);
    }

    #[test]
    fn settings_defaults_and_update_round_trip() {
        let db = Database::open_in_memory().unwrap();
        let defaults = db.get_settings().unwrap();
        assert_eq!(defaults, AppSettings::default());

        let updated = db
            .update_settings(AppSettings {
                upcoming_window_hours: 72,
                default_lead_minutes: 720,
                notifications_enabled: false,
                currency_unit: "USD".into(),
                theme: "light".into(),
            })
            .unwrap();
        assert_eq!(updated.upcoming_window_hours, 72);
        assert_eq!(updated.default_lead_minutes, 720);
        assert!(!updated.notifications_enabled);
        assert_eq!(updated.currency_unit, "USD");
        assert_eq!(updated.theme, "light");
    }
}
