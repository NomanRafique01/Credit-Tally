use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum RenewalCadence {
    Daily,
    Weekly,
    Monthly,
    CustomDays,
    OneTime,
}

impl RenewalCadence {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Daily => "daily",
            Self::Weekly => "weekly",
            Self::Monthly => "monthly",
            Self::CustomDays => "custom_days",
            Self::OneTime => "one_time",
        }
    }

    pub fn from_str(value: &str) -> Option<Self> {
        match value {
            "daily" => Some(Self::Daily),
            "weekly" => Some(Self::Weekly),
            "monthly" => Some(Self::Monthly),
            "custom_days" => Some(Self::CustomDays),
            "one_time" => Some(Self::OneTime),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum CreditStatus {
    Ok,
    Upcoming,
    Overdue,
    Exhausted,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Profile {
    pub id: i64,
    pub name: String,
    pub provider: String,
    pub category: String,
    pub notes: String,
    pub icon: String,
    pub archived: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProfileInput {
    pub id: Option<i64>,
    pub name: String,
    pub provider: String,
    pub category: String,
    pub notes: String,
    #[serde(default)]
    pub icon: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct CreditEntry {
    pub id: i64,
    pub profile_id: i64,
    pub label: String,
    pub total_limit: f64,
    pub used_amount: f64,
    pub unit: String,
    pub renewal_cadence: RenewalCadence,
    pub custom_interval_days: Option<i64>,
    pub next_reset_at: Option<String>,
    pub last_reset_at: Option<String>,
    pub status: CreditStatus,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreditEntryInput {
    pub id: Option<i64>,
    pub profile_id: i64,
    pub label: String,
    pub total_limit: f64,
    pub used_amount: f64,
    pub unit: String,
    pub renewal_cadence: RenewalCadence,
    pub custom_interval_days: Option<i64>,
    pub next_reset_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ReminderRule {
    pub id: i64,
    pub entry_id: i64,
    pub lead_minutes: i64,
    pub enabled: bool,
    pub last_notified_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReminderRuleInput {
    pub id: Option<i64>,
    pub entry_id: i64,
    pub lead_minutes: i64,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct DueReminder {
    pub rule_id: i64,
    pub entry_id: i64,
    pub profile_id: i64,
    pub profile_name: String,
    pub entry_label: String,
    pub next_reset_at: String,
    pub lead_minutes: i64,
    pub due_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct NotificationLogItem {
    pub id: i64,
    pub rule_id: i64,
    pub entry_id: i64,
    pub title: String,
    pub body: String,
    pub fired_at: String,
    pub acknowledged: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DashboardSummary {
    pub profile_count: i64,
    pub entry_count: i64,
    pub upcoming_count: i64,
    pub overdue_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct AppSettings {
    pub upcoming_window_hours: i64,
    pub default_lead_minutes: i64,
    pub notifications_enabled: bool,
    pub currency_unit: String,
    pub theme: String,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            upcoming_window_hours: 48,
            default_lead_minutes: 1440,
            notifications_enabled: true,
            currency_unit: "credits".to_string(),
            theme: "system".to_string(),
        }
    }
}
