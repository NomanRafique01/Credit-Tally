export type UpcomingRenewalSummary = {
  profileId?: number;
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

export type AccountStateRingGeometry = {
  total: number;
  pendingPercentage: number;
  renewedPercentage: number;
  circumference: number;
  pendingSegmentLength: number;
  renewedSegmentLength: number;
  renewedSegmentOffset: number;
};

/**
 * Geometry for the Renewal Timeline statistic ring. Pending and renewed use
 * the same account counts as the dashboard KPI cards, so the ring, the KPIs,
 * and the account filters always agree with each other.
 */
export function computeAccountStateRing(
  pendingAccounts: number,
  renewedAccounts: number,
  radius = 48,
): AccountStateRingGeometry {
  const pending = Math.max(0, pendingAccounts);
  const renewed = Math.max(0, renewedAccounts);
  const total = pending + renewed;
  const circumference = 2 * Math.PI * radius;

  if (total <= 0) {
    return {
      total: 0,
      pendingPercentage: 0,
      renewedPercentage: 0,
      circumference,
      pendingSegmentLength: 0,
      renewedSegmentLength: 0,
      renewedSegmentOffset: 0,
    };
  }

  const pendingSegmentLength = (pending / total) * circumference;
  const renewedSegmentLength = (renewed / total) * circumference;
  const pendingPercentage = Math.round((pending / total) * 100);

  return {
    total,
    pendingPercentage,
    // Derive the second percentage so the two labels always add up to 100.
    renewedPercentage: 100 - pendingPercentage,
    circumference,
    pendingSegmentLength,
    renewedSegmentLength,
    renewedSegmentOffset: -pendingSegmentLength,
  };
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
