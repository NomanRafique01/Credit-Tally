export type UpcomingRenewalSummary = {
  accountName: string;
  daysUntilRenewal: number;
  renewalDateLabel: string;
};

export function formatReminderMessage(upcoming: UpcomingRenewalSummary | null): string {
  if (!upcoming) {
    return "No upcoming renewals scheduled yet. Add an account to start tracking reset dates.";
  }
  if (upcoming.daysUntilRenewal <= 0) {
    return `${upcoming.accountName} is due for renewal (${upcoming.renewalDateLabel})`;
  }
  const dayLabel = upcoming.daysUntilRenewal === 1 ? "day" : "days";
  return `${upcoming.accountName} will renew in ${upcoming.daysUntilRenewal} ${dayLabel} (${upcoming.renewalDateLabel})`;
}
