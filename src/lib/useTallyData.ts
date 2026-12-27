import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { KpiMetrics } from "../components/KpiStrip";
import type { RenewalTimelineItem } from "../components/RenewalTimelineCard";
import { buildCalendarRenewalEvents, computeRenewalProgress } from "./calendarUtils";
import { formatRenewalCountdown } from "./creditFormatters";
import type { UpcomingRenewalSummary } from "./dashboardFormatters";
import { formatDateTime12Hr } from "./timeUtils";
import {
  acknowledgeNotification,
  adjustUsage,
  archiveProfile,
  createProfile,
  deleteCreditEntry,
  deleteProfile,
  getDashboardSummary,
  isTauriRuntime,
  listCreditEntries,
  listNotifications,
  listProfiles,
  resetCreditEntry,
  updateProfile,
  upsertCreditEntry,
  upsertReminderRule,
  type CreditEntry,
  type CreditEntryInput,
  type DashboardSummary,
  type NotificationLogItem,
  type Profile,
  type ProfileInput,
} from "./ipc";

const EMPTY_SUMMARY: DashboardSummary = {
  profile_count: 0,
  entry_count: 0,
  upcoming_count: 0,
  overdue_count: 0,
};

function daysUntil(iso: string, now = new Date()): number {
  const target = new Date(iso);
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

export function useTallyData() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [entries, setEntries] = useState<CreditEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationLogItem[]>([]);
  const [summary, setSummary] = useState<DashboardSummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(() => isTauriRuntime());
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!isTauriRuntime()) {
      return;
    }
    try {
      const [nextProfiles, nextEntries, nextSummary, nextNotifications] = await Promise.all([
        listProfiles(true),
        listCreditEntries(),
        getDashboardSummary(),
        listNotifications(50),
      ]);
      setError(null);
      setProfiles(nextProfiles);
      setEntries(nextEntries);
      setSummary(nextSummary);
      setNotifications(nextNotifications);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isTauriRuntime()) {
      return;
    }
    let cancelled = false;
    void Promise.all([listProfiles(true), listCreditEntries(), getDashboardSummary(), listNotifications(50)])
      .then(([nextProfiles, nextEntries, nextSummary, nextNotifications]) => {
        if (cancelled) return;
        setError(null);
        setProfiles(nextProfiles);
        setEntries(nextEntries);
        setSummary(nextSummary);
        setNotifications(nextNotifications);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    const unlistenPromise = listen("reminders-updated", () => {
      if (!cancelled) {
        void refresh();
      }
    });

    return () => {
      cancelled = true;
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, [refresh]);

  const kpiMetrics: KpiMetrics = useMemo(() => {
    const entriesByProfile = new Map<number, CreditEntry[]>();
    for (const entry of entries) {
      const list = entriesByProfile.get(entry.profile_id) ?? [];
      list.push(entry);
      entriesByProfile.set(entry.profile_id, list);
    }

    const notifiedEntryIds = new Set(notifications.map((n) => n.entry_id));
    const groups = new Map<string, { platforms: Set<string>; renewed: Set<string> }>();
    for (const profile of profiles) {
      const key = profile.name.trim().toLowerCase() || String(profile.id);
      let group = groups.get(key);
      if (!group) {
        group = { platforms: new Set<string>(), renewed: new Set<string>() };
        groups.set(key, group);
      }
      const platform = profile.provider.trim();
      if (platform) {
        group.platforms.add(platform);
        const rowEntries = entriesByProfile.get(profile.id) ?? [];
        if (rowEntries.some((e) => e.last_reset_at !== null || notifiedEntryIds.has(e.id))) {
          group.renewed.add(platform);
        }
      }
    }

    let renewedAccounts = 0;
    let pendingAccounts = 0;
    for (const group of groups.values()) {
      const allRenewed = group.platforms.size > 0 && group.renewed.size === group.platforms.size;
      if (allRenewed) {
        renewedAccounts += 1;
      } else {
        pendingAccounts += 1;
      }
    }

    return {
      totalAccounts: groups.size,
      totalPlatforms: profiles.length,
      pendingAccounts,
      renewedAccounts,
    };
  }, [profiles, entries, notifications]);

  const upcomingRenewal: UpcomingRenewalSummary | null = useMemo(() => {
    const now = new Date();
    const events = buildCalendarRenewalEvents(profiles, entries, now);
    if (events.length === 0) {
      return null;
    }
    const next = events[0];
    const iso = next.resetDate.toISOString();
    return {
      profileId: next.profileId,
      accountName: `${next.profileName} · ${next.platform}`,
      daysUntilRenewal: daysUntil(iso, now),
      renewalDateLabel: formatDateTime12Hr(iso),
    };
  }, [profiles, entries]);

  const timelineItems: RenewalTimelineItem[] = useMemo(() => {
    const now = new Date();
    const isSameLocalDay = (iso: string) => {
      const d = new Date(iso);
      return (
        !Number.isNaN(d.getTime()) &&
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    };

    const profileMap = new Map<number, Profile>();
    for (const p of profiles) {
      profileMap.set(p.id, p);
    }

    // Pin platforms renewed today at the top of the timeline for the day
    const renewedTodayItems: RenewalTimelineItem[] = [];
    const pinnedEntryIds = new Set<number>();

    const recentResetEntries = entries
      .filter((e) => e.last_reset_at !== null && isSameLocalDay(e.last_reset_at))
      .sort((a, b) => new Date(b.last_reset_at!).getTime() - new Date(a.last_reset_at!).getTime());

    for (const entry of recentResetEntries) {
      const profile = profileMap.get(entry.profile_id);
      if (profile?.archived) continue;
      pinnedEntryIds.add(entry.id);
      renewedTodayItems.push({
        id: `recent-${entry.id}`,
        profileId: entry.profile_id,
        accountName: profile?.name.trim() || `Account #${entry.profile_id}`,
        platform: profile?.provider.trim() || entry.label || "General",
        dateLabel: formatDateTime12Hr(entry.last_reset_at!),
        countdownLabel: "Renewed today",
        statusLabel: "Renewed",
        state: "completed",
        progressPct: 100,
      });
    }

    const events = buildCalendarRenewalEvents(profiles, entries, now).filter(
      (ev) => !ev.entry || !pinnedEntryIds.has(ev.entry.id),
    );

    const upcomingItems: RenewalTimelineItem[] = events.map((ev) => {
      const iso = ev.resetDate.toISOString();
      const diffDays = daysUntil(iso, now);
      let state: RenewalTimelineItem["state"] = "upcoming";
      let statusLabel = diffDays <= 1 ? "Due Soon" : `In ${diffDays}d`;

      if (ev.health === "overdue" || diffDays < 0) {
        state = "overdue";
        statusLabel = "Overdue";
      }

      const profile = profileMap.get(ev.profileId);
      const startIso = ev.entry?.last_reset_at ?? profile?.created_at ?? null;
      const startDate = startIso ? new Date(startIso) : null;
      const { progressPct } = computeRenewalProgress({
        startDate,
        targetDate: ev.resetDate,
        now,
        isRenewed: false,
        customIntervalDays: ev.entry?.custom_interval_days ?? null,
      });

      return {
        id: ev.id,
        profileId: ev.profileId,
        accountName: ev.profileName,
        platform: ev.platform,
        dateLabel: formatDateTime12Hr(iso),
        countdownLabel: formatRenewalCountdown(iso, now),
        statusLabel,
        state,
        progressPct,
      };
    });

    return [...renewedTodayItems, ...upcomingItems];
  }, [profiles, entries]);

  const saveProfile = useCallback(
    async (input: ProfileInput) => {
      const saved =
        input.id != null ? await updateProfile({ ...input, id: input.id }) : await createProfile(input);
      await refresh();
      return saved;
    },
    [refresh],
  );

  const toggleArchiveProfile = useCallback(
    async (profileId: number, archived: boolean) => {
      await archiveProfile(profileId, archived);
      await refresh();
    },
    [refresh],
  );

  const saveEntry = useCallback(
    async (input: CreditEntryInput) => {
      const saved = await upsertCreditEntry(input);
      if (input.id == null && saved.next_reset_at) {
        await upsertReminderRule({
          entry_id: saved.id,
          lead_minutes: 0,
          enabled: true,
        }).catch(() => undefined);
      }
      await refresh();
      return saved;
    },
    [refresh],
  );

  const logUsage = useCallback(
    async (entryId: number, delta: number) => {
      const updated = await adjustUsage(entryId, delta);
      await refresh();
      return updated;
    },
    [refresh],
  );

  const resetEntry = useCallback(
    async (entryId: number) => {
      const updated = await resetCreditEntry(entryId);
      await refresh();
      return updated;
    },
    [refresh],
  );

  const removeEntry = useCallback(
    async (entryId: number) => {
      await deleteCreditEntry(entryId);
      await refresh();
    },
    [refresh],
  );

  const removeProfile = useCallback(
    async (profileIds: number[]) => {
      const realIds = profileIds.filter((id) => id > 0);
      if (realIds.length === 0) return;
      await Promise.all(realIds.map((id) => deleteProfile(id)));
      await refresh();
    },
    [refresh],
  );

  const ackNotification = useCallback(
    async (notificationId: number) => {
      await acknowledgeNotification(notificationId);
      await refresh();
    },
    [refresh],
  );

  return {
    profiles,
    entries,
    notifications,
    summary,
    loading,
    error,
    kpiMetrics,
    upcomingRenewal,
    timelineItems,
    refresh,
    saveProfile,
    toggleArchiveProfile,
    removeProfile,
    saveEntry,
    logUsage,
    resetEntry,
    removeEntry,
    ackNotification,
  };
}
