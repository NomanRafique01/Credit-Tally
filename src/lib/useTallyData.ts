import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { KpiMetrics } from "../components/KpiStrip";
import type { RenewalTimelineItem } from "../components/RenewalTimelineCard";
import type { UpcomingRenewalSummary } from "./dashboardFormatters";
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

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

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
    void Promise.all([
      listProfiles(true),
      listCreditEntries(),
      getDashboardSummary(),
      listNotifications(50),
    ])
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

  const profileById = useMemo(() => {
    const map = new Map<number, Profile>();
    for (const profile of profiles) {
      map.set(profile.id, profile);
    }
    return map;
  }, [profiles]);

  const kpiMetrics: KpiMetrics = useMemo(() => {
    const entriesByProfile = new Map<number, CreditEntry[]>();
    for (const entry of entries) {
      const list = entriesByProfile.get(entry.profile_id) ?? [];
      list.push(entry);
      entriesByProfile.set(entry.profile_id, list);
    }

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
        if (rowEntries.some((e) => e.last_reset_at !== null)) {
          group.renewed.add(platform);
        }
      }
    }

    let renewedAccounts = 0;
    let pendingAccounts = 0;
    for (const group of groups.values()) {
      const allRenewed =
        group.platforms.size > 0 && group.renewed.size === group.platforms.size;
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
  }, [profiles, entries]);

  const upcomingRenewal: UpcomingRenewalSummary | null = useMemo(() => {
    const withReset = entries.filter((e) => {
      const profile = profileById.get(e.profile_id);
      return e.next_reset_at !== null && (!profile || !profile.archived);
    });
    if (withReset.length === 0) {
      return null;
    }
    const next = withReset[0];
    if (!next.next_reset_at) {
      return null;
    }
    const profile = profileById.get(next.profile_id);
    const accountName = profile ? `${profile.name} · ${next.label}` : next.label;
    return {
      accountName,
      daysUntilRenewal: daysUntil(next.next_reset_at),
      renewalDateLabel: formatShortDate(next.next_reset_at),
    };
  }, [entries, profileById]);

  const timelineItems: RenewalTimelineItem[] = useMemo(() => {
    return entries
      .filter((e) => e.next_reset_at !== null || e.last_reset_at !== null)
      .slice(0, 5)
      .map((entry) => {
        const profile = profileById.get(entry.profile_id);
        const title = profile ? `${profile.name} — ${entry.label}` : entry.label;
        const dateIso = entry.next_reset_at ?? entry.last_reset_at ?? entry.updated_at;
        let state: RenewalTimelineItem["state"] = "upcoming";
        let statusLabel = "Scheduled";
        if (entry.status === "overdue") {
          state = "overdue";
          statusLabel = "Overdue";
        } else if (entry.status === "upcoming") {
          state = "upcoming";
          statusLabel = "Due Soon";
        } else if (entry.last_reset_at && !entry.next_reset_at) {
          state = "completed";
          statusLabel = "Reset";
        }
        return {
          id: String(entry.id),
          dateLabel: formatShortDate(dateIso),
          title,
          statusLabel,
          state,
        };
      });
  }, [entries, profileById]);

  const saveProfile = useCallback(
    async (input: ProfileInput) => {
      const saved =
        input.id != null
          ? await updateProfile({ ...input, id: input.id })
          : await createProfile(input);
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
      for (const id of profileIds) {
        await deleteProfile(id);
      }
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
