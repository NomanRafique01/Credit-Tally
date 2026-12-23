import type { CreditEntry } from "./ipc";

export type CreditHealth = "ok" | "warning" | "overdue";

export interface RemainingCreditSummary {
  remaining: number;
  usedPercent: number;
  remainingPercent: number;
}

export function computeRemainingCredit(
  totalLimit: number,
  usedAmount: number,
): RemainingCreditSummary {
  if (!Number.isFinite(totalLimit) || totalLimit <= 0) {
    return { remaining: 0, usedPercent: 0, remainingPercent: 0 };
  }
  const safeUsed = Number.isFinite(usedAmount) ? Math.max(0, usedAmount) : 0;
  const remaining = Math.max(0, totalLimit - safeUsed);
  const usedRatio = Math.min(1, safeUsed / totalLimit);
  const usedPercent = Math.round(usedRatio * 100);
  const remainingPercent = Math.max(0, 100 - usedPercent);

  return {
    remaining: Number(remaining.toFixed(4)),
    usedPercent,
    remainingPercent,
  };
}

export function formatRenewalCountdown(nextResetAt: string | null, now = new Date()): string {
  if (!nextResetAt) {
    return "No reset scheduled";
  }
  const target = new Date(nextResetAt);
  if (Number.isNaN(target.getTime())) {
    return "Invalid reset date";
  }

  const diffMs = target.getTime() - now.getTime();
  if (diffMs < 0) {
    return "Overdue";
  }
  if (diffMs < 60 * 60 * 1000) {
    const minutes = Math.max(1, Math.ceil(diffMs / (60 * 1000)));
    return diffMs === 0 ? "Due now" : `In ${minutes}m`;
  }
  if (diffMs < 24 * 60 * 60 * 1000) {
    const hours = Math.ceil(diffMs / (60 * 60 * 1000));
    return `In ${hours}h`;
  }

  const days = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return days === 1 ? "In 1 day" : `In ${days} days`;
}

export function classifyCreditHealth(
  entry: Pick<CreditEntry, "total_limit" | "used_amount" | "status">,
): CreditHealth {
  if (entry.status === "overdue" || entry.status === "exhausted") {
    return "overdue";
  }
  if (entry.status === "upcoming") {
    return "warning";
  }
  const { usedPercent } = computeRemainingCredit(entry.total_limit, entry.used_amount);
  if (usedPercent >= 80) {
    return "warning";
  }
  return "ok";
}
