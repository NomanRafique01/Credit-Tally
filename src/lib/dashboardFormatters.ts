export type UpcomingRenewalSummary = {
  accountName: string;
  daysUntilRenewal: number;
  renewalDateLabel: string;
};

export type DonutRingGeometry = {
  percentage: number;
  circumference: number;
  dashOffset: number;
};

export function computeDonutRing(active: number, total: number, radius = 62): DonutRingGeometry {
  const circumference = 2 * Math.PI * radius;
  if (total <= 0 || active <= 0) {
    return { percentage: 0, circumference, dashOffset: circumference };
  }
  const ratio = Math.min(1, Math.max(0, active / total));
  const percentage = Math.round(ratio * 100);
  const dashOffset = circumference * (1 - ratio);
  return { percentage, circumference, dashOffset };
}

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
