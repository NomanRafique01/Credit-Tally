use chrono::{DateTime, Datelike, Duration, NaiveDate, TimeZone, Utc};

use super::models::{CreditStatus, RenewalCadence};

/// Advances a UTC timestamp by one renewal period, clamping month-end days
/// (for example, Jan 31 -> Feb 28 or Feb 29 on leap years).
pub fn compute_next_reset_at(
    from: DateTime<Utc>,
    cadence: RenewalCadence,
    custom_interval_days: Option<i64>,
) -> Option<DateTime<Utc>> {
    match cadence {
        RenewalCadence::Daily => Some(from + Duration::days(1)),
        RenewalCadence::Weekly => Some(from + Duration::weeks(1)),
        RenewalCadence::Monthly => Some(add_one_month_clamped(from)),
        RenewalCadence::CustomDays => {
            let days = custom_interval_days.unwrap_or(30).max(1);
            Some(from + Duration::days(days))
        }
        RenewalCadence::OneTime => None,
    }
}

fn add_one_month_clamped(dt: DateTime<Utc>) -> DateTime<Utc> {
    let (next_year, next_month) = if dt.month() == 12 {
        (dt.year() + 1, 1)
    } else {
        (dt.year(), dt.month() + 1)
    };

    let last_day = days_in_month(next_year, next_month);
    let clamped_day = dt.day().min(last_day);
    let date = NaiveDate::from_ymd_opt(next_year, next_month, clamped_day)
        .expect("clamped calendar date is always valid");
    Utc.from_utc_datetime(&date.and_time(dt.time()))
}

fn days_in_month(year: i32, month: u32) -> u32 {
    let (next_y, next_m) = if month == 12 {
        (year + 1, 1)
    } else {
        (year, month + 1)
    };
    NaiveDate::from_ymd_opt(next_y, next_m, 1)
        .expect("first of next month is valid")
        .pred_opt()
        .expect("previous day is valid")
        .day()
}

/// Classifies a credit entry against the current time and its configured limit.
pub fn classify_entry_status(
    used_amount: f64,
    total_limit: f64,
    next_reset_at: Option<DateTime<Utc>>,
    now: DateTime<Utc>,
    upcoming_window_hours: i64,
) -> CreditStatus {
    if let Some(reset_at) = next_reset_at {
        if reset_at <= now {
            return CreditStatus::Overdue;
        }
        if reset_at <= now + Duration::hours(upcoming_window_hours.max(1)) {
            return CreditStatus::Upcoming;
        }
    }

    if total_limit > 0.0 && used_amount >= total_limit {
        return CreditStatus::Exhausted;
    }

    CreditStatus::Ok
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn monthly_renewal_clamps_month_end_and_leap_years() {
        let jan_31 = Utc.with_ymd_and_hms(2024, 1, 31, 9, 30, 0).unwrap();
        let feb_leap = compute_next_reset_at(jan_31, RenewalCadence::Monthly, None).unwrap();
        assert_eq!(
            feb_leap,
            Utc.with_ymd_and_hms(2024, 2, 29, 9, 30, 0).unwrap()
        );

        let jan_31_non_leap = Utc.with_ymd_and_hms(2025, 1, 31, 9, 30, 0).unwrap();
        let feb_non_leap =
            compute_next_reset_at(jan_31_non_leap, RenewalCadence::Monthly, None).unwrap();
        assert_eq!(
            feb_non_leap,
            Utc.with_ymd_and_hms(2025, 2, 28, 9, 30, 0).unwrap()
        );
    }

    #[test]
    fn december_wraps_to_january_next_year() {
        let dec_15 = Utc.with_ymd_and_hms(2026, 12, 15, 0, 0, 0).unwrap();
        let jan_15 = compute_next_reset_at(dec_15, RenewalCadence::Monthly, None).unwrap();
        assert_eq!(jan_15, Utc.with_ymd_and_hms(2027, 1, 15, 0, 0, 0).unwrap());
    }

    #[test]
    fn one_time_returns_none_and_custom_days_respects_minimum() {
        let now = Utc.with_ymd_and_hms(2026, 5, 1, 12, 0, 0).unwrap();
        assert!(compute_next_reset_at(now, RenewalCadence::OneTime, None).is_none());

        let next = compute_next_reset_at(now, RenewalCadence::CustomDays, Some(14)).unwrap();
        assert_eq!(next, Utc.with_ymd_and_hms(2026, 5, 15, 12, 0, 0).unwrap());
    }

    #[test]
    fn status_classification_prioritizes_overdue_then_upcoming_then_exhausted() {
        let now = Utc.with_ymd_and_hms(2026, 6, 10, 12, 0, 0).unwrap();
        assert_eq!(
            classify_entry_status(5.0, 10.0, Some(now - Duration::minutes(1)), now, 48),
            CreditStatus::Overdue
        );
        assert_eq!(
            classify_entry_status(5.0, 10.0, Some(now + Duration::hours(12)), now, 48),
            CreditStatus::Upcoming
        );
        assert_eq!(
            classify_entry_status(10.0, 10.0, Some(now + Duration::days(10)), now, 48),
            CreditStatus::Exhausted
        );
        assert_eq!(
            classify_entry_status(2.0, 10.0, Some(now + Duration::days(10)), now, 48),
            CreditStatus::Ok
        );
    }
}
