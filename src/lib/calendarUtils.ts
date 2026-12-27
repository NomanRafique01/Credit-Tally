import { classifyCreditHealth, type CreditHealth } from "./creditFormatters";
import type { CreditEntry, Profile } from "./ipc";
import { extractTimeFromNotes, to24HourParts } from "./timeUtils";

export interface CalendarRenewalEvent {
  id: string;
  profileId: number;
  profileName: string;
  platform: string;
  entry: CreditEntry | null;
  resetDate: Date;
  health: CreditHealth;
  isFirstForProfile: boolean;
}

/**
 * Resolves a fallback renewal date for a profile that has no entry with an explicit `next_reset_at`.
 * Mirrors the date derivation used in AccountsView so every profile platform appears on the calendar.
 */
export function resolveProfileFallbackResetDate(profile: Profile): Date | null {
  const noteMatch = profile.notes.match(/Added:\s*(\d{4}-\d{2}-\d{2})/);
  const baseStr = /^\d{4}-\d{2}-\d{2}$/.test(profile.category) ? profile.category : (noteMatch?.[1] ?? "");
  const created = new Date(profile.created_at);

  if (baseStr) {
    const base = new Date(`${baseStr}T00:00:00`);
    if (!Number.isNaN(base.getTime())) {
      const savedTime = extractTimeFromNotes(profile.notes);
      const timeParts = savedTime
        ? to24HourParts(savedTime.hour, savedTime.minute, savedTime.meridiem)
        : null;
      if (timeParts) {
        base.setHours(timeParts.hours, timeParts.minutes, 0, 0);
      } else if (!Number.isNaN(created.getTime())) {
        base.setHours(created.getHours(), created.getMinutes(), 0, 0);
      }
      base.setMonth(base.getMonth() + 1);
      return base;
    }
  }

  if (!Number.isNaN(created.getTime())) {
    const next = new Date(created);
    next.setMonth(next.getMonth() + 1);
    return next;
  }

  return null;
}

function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Builds calendar renewal events for every profile card and all of its platforms.
 * Marks `isFirstForProfile` on the earliest upcoming (or earliest overall) renewal date
 * within each profile card group (grouped by `profile.name`).
 */
export function buildCalendarRenewalEvents(
  profiles: Profile[],
  entries: CreditEntry[],
  now = new Date(),
): CalendarRenewalEvent[] {
  const entriesByProfileId = new Map<number, CreditEntry[]>();
  for (const entry of entries) {
    const list = entriesByProfileId.get(entry.profile_id) ?? [];
    list.push(entry);
    entriesByProfileId.set(entry.profile_id, list);
  }

  const rawEvents: CalendarRenewalEvent[] = [];

  for (const profile of profiles) {
    if (profile.archived) continue;
    const profileName = profile.name.trim() || `Profile #${profile.id}`;
    const platform = profile.provider.trim() || "General";
    const profileEntries = entriesByProfileId.get(profile.id) ?? [];
    const scheduledEntries = profileEntries.filter((entry) => {
      if (!entry.next_reset_at) return false;
      const d = new Date(entry.next_reset_at);
      return !Number.isNaN(d.getTime());
    });

    if (scheduledEntries.length > 0) {
      for (const entry of scheduledEntries) {
        const resetDate = new Date(entry.next_reset_at!);
        rawEvents.push({
          id: `entry-${entry.id}`,
          profileId: profile.id,
          profileName,
          platform: profile.provider.trim() || entry.label || "General",
          entry,
          resetDate,
          health: classifyCreditHealth(entry),
          isFirstForProfile: false,
        });
      }
      continue;
    }

    const fallbackDate = resolveProfileFallbackResetDate(profile);
    if (fallbackDate) {
      const primaryEntry = profileEntries[0] ?? null;
      rawEvents.push({
        id: `profile-${profile.id}`,
        profileId: profile.id,
        profileName,
        platform,
        entry: primaryEntry,
        resetDate: fallbackDate,
        health: primaryEntry ? classifyCreditHealth(primaryEntry) : "ok",
        isFirstForProfile: false,
      });
    }
  }

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const eventsByProfileGroup = new Map<string, CalendarRenewalEvent[]>();

  for (const ev of rawEvents) {
    const groupKey = ev.profileName.toLowerCase();
    const list = eventsByProfileGroup.get(groupKey) ?? [];
    list.push(ev);
    eventsByProfileGroup.set(groupKey, list);
  }

  for (const groupEvents of eventsByProfileGroup.values()) {
    const upcoming = groupEvents
      .filter((ev) => ev.resetDate.getTime() >= startOfToday)
      .sort((a, b) => a.resetDate.getTime() - b.resetDate.getTime());
    const pool =
      upcoming.length > 0
        ? upcoming
        : [...groupEvents].sort((a, b) => a.resetDate.getTime() - b.resetDate.getTime());

    if (pool.length === 0) continue;
    const firstDayKey = dayKey(pool[0].resetDate);
    for (const ev of groupEvents) {
      if (dayKey(ev.resetDate) === firstDayKey) {
        ev.isFirstForProfile = true;
      }
    }
  }

  rawEvents.sort((a, b) => a.resetDate.getTime() - b.resetDate.getTime());
  return rawEvents;
}

/**
 * Generates a padded 7-column grid of day numbers (or `null` for leading/trailing blanks)
 * for a single calendar month.
 */
export function buildMonthGrid(year: number, month: number): Array<number | null> {
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [];

  for (let i = 0; i < firstWeekday; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(d);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export interface RenewalProgressResult {
  progressPct: number;
  remainingLabel: string;
}

/**
 * Computes day-by-day elapsed renewal progress (0–100%) from cycle start to target date,
 * plus a human-readable remaining time label.
 */
export function computeRenewalProgress(params: {
  startDate: Date | null;
  targetDate: Date | null;
  now?: Date;
  isRenewed?: boolean;
  customIntervalDays?: number | null;
}): RenewalProgressResult {
  const { startDate, targetDate, now = new Date(), isRenewed = false, customIntervalDays = null } = params;

  if (isRenewed) {
    return { progressPct: 100, remainingLabel: "Renewed" };
  }
  if (!targetDate || Number.isNaN(targetDate.getTime())) {
    return { progressPct: 0, remainingLabel: "Not scheduled" };
  }

  const nowMs = now.getTime();
  const targetMs = targetDate.getTime();
  const msLeft = targetMs - nowMs;

  if (msLeft <= 0) {
    return { progressPct: 100, remainingLabel: "Overdue" };
  }

  let effectiveStartMs: number;
  if (startDate && !Number.isNaN(startDate.getTime()) && startDate.getTime() < targetMs) {
    effectiveStartMs = startDate.getTime();
  } else if (customIntervalDays && customIntervalDays > 0) {
    effectiveStartMs = targetMs - customIntervalDays * 24 * 60 * 60 * 1000;
  } else {
    const fallbackStart = new Date(targetDate);
    fallbackStart.setMonth(fallbackStart.getMonth() - 1);
    effectiveStartMs = fallbackStart.getTime();
  }

  const totalMs = Math.max(1, targetMs - effectiveStartMs);
  const elapsedMs = Math.max(0, nowMs - effectiveStartMs);
  const rawPct = Math.round((elapsedMs / totalMs) * 100);
  const progressPct = elapsedMs > 0 ? Math.max(2, Math.min(99, rawPct)) : 0;

  let remainingLabel: string;
  if (msLeft < 24 * 60 * 60 * 1000) {
    const hours = Math.floor(msLeft / (60 * 60 * 1000));
    const mins = Math.max(1, Math.floor((msLeft % (60 * 60 * 1000)) / (60 * 1000)));
    remainingLabel = hours > 0 ? `${hours}h ${mins}m left` : `${mins}m left`;
  } else {
    const days = Math.ceil(msLeft / (24 * 60 * 60 * 1000));
    remainingLabel = `${days}d left`;
  }

  return { progressPct, remainingLabel };
}
