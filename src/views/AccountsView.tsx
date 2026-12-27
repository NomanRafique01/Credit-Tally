import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ACCOUNT_ICONS, AccountIcon } from "../components/AccountIcons";
import { CalendarIcon, ProfilesIcon, SearchIcon } from "../components/Icons";
import { PlatformIcon } from "../components/PlatformIcon";
import { computeRenewalProgress } from "../lib/calendarUtils";
import type {
  CreditEntry,
  CreditEntryInput,
  NotificationLogItem,
  Profile,
  ProfileInput,
  RenewalCadence,
} from "../lib/ipc";
import {
  dateToTwelveHourTime,
  extractTimeFromNotes,
  formatDateTime12Hr,
  formatTimeNote,
  formatTwelveHourTime,
  HOURS_12,
  MINUTES_60,
  to24HourParts,
  type Meridiem,
} from "../lib/timeUtils";
import type { AccountFilter } from "./DashboardView";

type AccountsViewProps = {
  profiles: Profile[];
  entries: CreditEntry[];
  notifications?: NotificationLogItem[];
  filter: AccountFilter;
  initialSearch?: string;
  initialSelectedProfileId?: number | null;
  onClearInitialSelection?: () => void;
  onSearchChange?: (search: string) => void;
  onFilterChange: (filter: AccountFilter) => void;
  onSaveProfile: (input: ProfileInput) => Promise<Profile>;
  onDeleteProfile: (profileIds: number[]) => Promise<void>;
  onSaveEntry: (input: CreditEntryInput) => Promise<CreditEntry>;
  onLogUsage: (entryId: number, delta: number) => Promise<CreditEntry>;
  onResetEntry: (entryId: number) => Promise<CreditEntry>;
  onDeleteEntry: (entryId: number) => Promise<void>;
};

type PlatformEntryDraft = {
  platform: string;
  addedDate: string;
  addedTime: string;
  nextResetIso?: string;
};

type ScheduleMode = "datetime" | "duration";

type ProfileDraft = {
  id: number | null;
  name: string;
  provider: string;
  scheduleMode: ScheduleMode;
  addedDate: string;
  addedHour: string;
  addedMinute: string;
  addedMeridiem: Meridiem | "";
  durationDays: string;
  durationHours: string;
  durationMinutes: string;
  icon: string;
  queuedPlatforms: PlatformEntryDraft[];
};

const PRESET_PLATFORMS = [
  "Antigravity",
  "Cursor",
  "Muse",
  "Codex",
  "Kiro",
  "Claude Code",
  "Copilot",
] as const;

const CUSTOM_PLATFORMS_KEY = "tally.custom_platforms";

function loadCustomPlatforms(): string[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_PLATFORMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function formatIsoToDmy(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  return `${match[3]}.${match[2]}.${match[1]}`;
}

function todayDateInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDayName(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { weekday: "long" });
}

function formatAddedDateLabel(value: string): string {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(`${value}T00:00:00`);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
  }
  return value;
}

function buildCalendarCells(year: number, month: number) {
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();
  const cells: Array<{ dateStr: string; day: number; outside: boolean }> = [];

  for (let i = firstDayOfWeek - 1; i >= 0; i -= 1) {
    const d = new Date(year, month - 1, daysInPrevMonth - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = d.getDate();
    cells.push({ dateStr: `${y}-${m}-${String(day).padStart(2, "0")}`, day, outside: true });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const m = String(month + 1).padStart(2, "0");
    cells.push({
      dateStr: `${year}-${m}-${String(day).padStart(2, "0")}`,
      day,
      outside: false,
    });
  }

  const remaining = (7 - (cells.length % 7)) % 7;
  for (let day = 1; day <= remaining; day += 1) {
    const d = new Date(year, month + 1, day);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    cells.push({ dateStr: `${y}-${m}-${String(day).padStart(2, "0")}`, day, outside: true });
  }

  return cells;
}

function formatRenewalDateTime(isoOrDate: string): string {
  if (!isoOrDate) return "Not scheduled";
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return isoOrDate;
  return formatDateTime12Hr(parsed);
}

function getPlatformRenewalInfo(
  profile: Profile,
  profileEntries: CreditEntry[],
  now = new Date(),
  isRenewed = false,
) {
  const entryWithReset = profileEntries.find((e) => e.next_reset_at);
  const primaryEntry = entryWithReset ?? profileEntries[0] ?? null;

  let targetDate: Date | null = null;
  if (primaryEntry?.next_reset_at) {
    const d = new Date(primaryEntry.next_reset_at);
    if (!Number.isNaN(d.getTime())) targetDate = d;
  }

  if (!targetDate) {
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
        targetDate = base;
      }
    } else if (!Number.isNaN(created.getTime())) {
      const next = new Date(created);
      next.setMonth(next.getMonth() + 1);
      targetDate = next;
    }
  }

  const startIso = primaryEntry?.last_reset_at ?? profile.created_at;
  const startDate = startIso ? new Date(startIso) : null;
  const { progressPct, remainingLabel } = computeRenewalProgress({
    startDate,
    targetDate,
    now,
    isRenewed,
    customIntervalDays: primaryEntry?.custom_interval_days ?? null,
  });

  const dateTimeLabel = targetDate ? formatRenewalDateTime(targetDate.toISOString()) : "Not scheduled";
  return {
    platform: profile.provider || "General",
    dateTimeLabel,
    progressPct,
    remainingLabel,
  };
}

const ICON_TONES = [
  "tone-crimson",
  "tone-amber",
  "tone-forest",
  "tone-plum",
  "tone-bronze",
  "tone-teal",
] as const;

const PLATFORM_TONE_MAP: Record<string, string> = {
  antigravity: "tone-crimson",
  cursor: "tone-slate",
  "claude code": "tone-amber",
  codex: "tone-forest",
  kiro: "tone-plum",
  copilot: "tone-teal",
  muse: "tone-berry",
  openai: "tone-forest",
  anthropic: "tone-amber",
  aws: "tone-bronze",
  vercel: "tone-slate",
  supabase: "tone-teal",
  cloudflare: "tone-amber",
  figma: "tone-plum",
  linear: "tone-berry",
  github: "tone-slate",
  netlify: "tone-teal",
  replit: "tone-amber",
  midjourney: "tone-plum",
  windsurf: "tone-teal",
};

function getAccountToneClass(name: string, icon: string): string {
  const seed = `${icon}:${name.trim().toLowerCase()}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return ICON_TONES[hash % ICON_TONES.length];
}

function getPlatformToneClass(platform: string): string {
  const key = platform.trim().toLowerCase();
  if (PLATFORM_TONE_MAP[key]) return PLATFORM_TONE_MAP[key];
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  const all = [
    "tone-crimson",
    "tone-amber",
    "tone-forest",
    "tone-plum",
    "tone-bronze",
    "tone-teal",
    "tone-berry",
    "tone-slate",
  ];
  return all[hash % all.length];
}

function pickRandomIconId(): string {
  const idx = Math.floor(Math.random() * ACCOUNT_ICONS.length);
  return ACCOUNT_ICONS[idx]?.id ?? "person";
}

type EntryDraft = {
  id: number | null;
  profile_id: number;
  label: string;
  total_limit: string;
  used_amount: string;
  unit: string;
  renewal_cadence: RenewalCadence;
  custom_interval_days: string;
  next_reset_at: string;
};

const EMPTY_PROFILE_DRAFT: ProfileDraft = {
  id: null,
  name: "",
  provider: "Antigravity",
  scheduleMode: "datetime",
  addedDate: todayDateInput(),
  addedHour: "",
  addedMinute: "",
  addedMeridiem: "",
  durationDays: "",
  durationHours: "",
  durationMinutes: "",
  icon: "person",
  queuedPlatforms: [],
};

export function AccountsView({
  profiles,
  entries,
  notifications = [],
  filter,
  initialSearch = "",
  initialSelectedProfileId = null,
  onClearInitialSelection,
  onSearchChange,
  onFilterChange,
  onSaveProfile,
  onDeleteProfile,
  onSaveEntry,
  onLogUsage,
}: AccountsViewProps) {
  const [selectedProfileId, setSelectedProfileId] = useState<number | null>(initialSelectedProfileId);
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    if (initialSelectedProfileId === null) return;
    const id = window.setTimeout(() => {
      setSelectedProfileId(initialSelectedProfileId);
      onClearInitialSelection?.();
    }, 0);
    return () => window.clearTimeout(id);
  }, [initialSelectedProfileId, onClearInitialSelection]);
  const [localSearchQuery, setLocalSearchQuery] = useState(initialSearch);
  const searchQuery = onSearchChange ? initialSearch : localSearchQuery;
  const updateSearchQuery = (next: string) => {
    if (onSearchChange) {
      onSearchChange(next);
    } else {
      setLocalSearchQuery(next);
    }
  };
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>(EMPTY_PROFILE_DRAFT);
  const [customPlatforms, setCustomPlatforms] = useState<string[]>(() => loadCustomPlatforms());
  const [platformMenuOpen, setPlatformMenuOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [monthMenuOpen, setMonthMenuOpen] = useState(false);
  const [yearMenuOpen, setYearMenuOpen] = useState(false);
  const [hourMenuOpen, setHourMenuOpen] = useState(false);
  const [minuteMenuOpen, setMinuteMenuOpen] = useState(false);
  const [dateText, setDateText] = useState("");
  const [dateFormatError, setDateFormatError] = useState<string | null>(null);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [addingCustomPlatform, setAddingCustomPlatform] = useState(false);
  const [newPlatformName, setNewPlatformName] = useState("");

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryDraft, setEntryDraft] = useState<EntryDraft | null>(null);

  const [usageTarget, setUsageTarget] = useState<CreditEntry | null>(null);
  const [usageDelta, setUsageDelta] = useState("1");
  const [pendingDeleteGroup, setPendingDeleteGroup] = useState<{
    name: string;
    profileIds: number[];
    platformCount: number;
  } | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const modalSheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!calendarOpen) {
      return;
    }
    const sheet = modalSheetRef.current;
    if (sheet && typeof sheet.scrollTo === "function") {
      sheet.scrollTo({ top: 0 });
    }
  }, [calendarOpen]);

  useEffect(() => {
    if (!hourMenuOpen && !minuteMenuOpen) return;
    const rafId = window.requestAnimationFrame(() => {
      const sheet = modalSheetRef.current;
      if (sheet && typeof sheet.scrollTo === "function") {
        sheet.scrollTo({ top: sheet.scrollHeight, behavior: "smooth" });
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [hourMenuOpen, minuteMenuOpen]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === "Escape") {
        if (calendarOpen) {
          setMonthMenuOpen(false);
          setYearMenuOpen(false);
          setCalendarOpen(false);
          return;
        }
        setPlatformMenuOpen(false);
        setMonthMenuOpen(false);
        setYearMenuOpen(false);
        setCalendarOpen(false);
        setHourMenuOpen(false);
        setMinuteMenuOpen(false);
        setSelectedProfileId(null);
        setProfileModalOpen(false);
        setEntryModalOpen(false);
        setUsageTarget(null);
        setFormError(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [calendarOpen]);

  const entriesByProfile = useMemo(() => {
    const map = new Map<number, CreditEntry[]>();
    for (const e of entries) {
      const list = map.get(e.profile_id) ?? [];
      list.push(e);
      map.set(e.profile_id, list);
    }
    return map;
  }, [entries]);

  const filteredProfiles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return profiles.filter((p) => {
      if (!query) return true;
      return (
        p.name.toLowerCase().includes(query) ||
        p.provider.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query)
      );
    });
  }, [profiles, searchQuery]);

  const groupedProfiles = useMemo(() => {
    const groups = new Map<
      string,
      {
        key: string;
        primary: Profile;
        platforms: string[];
        profileIds: number[];
        rows: Profile[];
      }
    >();
    for (const profile of filteredProfiles) {
      const key = profile.name.trim().toLowerCase() || String(profile.id);
      const existing = groups.get(key);
      if (existing) {
        existing.profileIds.push(profile.id);
        existing.rows.push(profile);
        if (profile.provider.trim() && !existing.platforms.includes(profile.provider.trim())) {
          existing.platforms.push(profile.provider.trim());
        }
      } else {
        groups.set(key, {
          key,
          primary: profile,
          platforms: profile.provider.trim() ? [profile.provider.trim()] : [],
          profileIds: [profile.id],
          rows: [profile],
        });
      }
    }

    const notifiedEntryIds = new Set(notifications.map((n) => n.entry_id));
    const enriched = Array.from(groups.values()).map((group) => {
      const renewedPlatforms = new Set<string>();
      for (const row of group.rows) {
        const platform = row.provider.trim();
        if (!platform) continue;
        const rowEntries = entriesByProfile.get(row.id) ?? [];
        if (rowEntries.some((e) => e.last_reset_at !== null || notifiedEntryIds.has(e.id))) {
          renewedPlatforms.add(platform);
        }
      }

      const allRenewed = group.platforms.length > 0 && renewedPlatforms.size === group.platforms.length;
      const someRenewed = renewedPlatforms.size > 0 && !allRenewed;

      return {
        ...group,
        renewedPlatforms,
        allRenewed,
        someRenewed,
      };
    });

    if (filter === "pending" || filter === "active" || filter === "inactive") {
      return enriched.filter((g) => !g.allRenewed);
    }
    if (filter === "renewed") {
      return enriched.filter((g) => g.allRenewed);
    }
    return enriched;
  }, [entriesByProfile, filteredProfiles, filter, notifications]);

  const selectedGroup = useMemo(() => {
    if (selectedProfileId === null) return null;
    return groupedProfiles.find((g) => g.profileIds.includes(selectedProfileId)) ?? null;
  }, [groupedProfiles, selectedProfileId]);

  const availablePlatforms = useMemo(() => {
    const set = new Set<string>(PRESET_PLATFORMS);
    for (const p of customPlatforms) {
      if (p.trim()) set.add(p.trim());
    }
    for (const p of profiles) {
      if (p.provider.trim()) set.add(p.provider.trim());
    }
    return Array.from(set);
  }, [customPlatforms, profiles]);

  const selectablePlatforms = useMemo(() => {
    const editingProfile =
      profileDraft.id !== null ? (profiles.find((p) => p.id === profileDraft.id) ?? null) : null;
    const targetAccountKey = (editingProfile?.name ?? profileDraft.name).trim().toLowerCase();
    const excluded = new Set<string>();

    for (const item of profileDraft.queuedPlatforms) {
      const key = item.platform.trim().toLowerCase();
      if (key) excluded.add(key);
    }

    if (targetAccountKey) {
      for (const p of profiles) {
        if (p.archived) continue;
        if (p.name.trim().toLowerCase() !== targetAccountKey) continue;
        if (editingProfile && p.id === editingProfile.id) continue;
        const key = p.provider.trim().toLowerCase();
        if (key) excluded.add(key);
      }
    }

    return availablePlatforms.filter((p) => !excluded.has(p.trim().toLowerCase()));
  }, [availablePlatforms, profileDraft.id, profileDraft.name, profileDraft.queuedPlatforms, profiles]);

  useEffect(() => {
    if (selectedProfileId === null) return;
    const immediate = window.setTimeout(() => setNowTick(Date.now()), 0);
    const id = window.setInterval(() => setNowTick(Date.now()), 60_000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(id);
    };
  }, [selectedProfileId]);

  function openNewProfile() {
    setFormError(null);
    setPlatformMenuOpen(false);
    setMonthMenuOpen(false);
    setYearMenuOpen(false);
    setCalendarOpen(false);
    setHourMenuOpen(false);
    setMinuteMenuOpen(false);
    setDateFormatError(null);
    setTimeError(null);
    setNameError(null);
    setAddingCustomPlatform(false);
    setNewPlatformName("");
    const today = todayDateInput();
    const now = new Date();
    setDateText("");
    setCalendarMonth({ year: now.getFullYear(), month: now.getMonth() });
    setProfileDraft({
      ...EMPTY_PROFILE_DRAFT,
      scheduleMode: "datetime",
      addedDate: today,
      addedHour: "",
      addedMinute: "",
      addedMeridiem: "",
      durationDays: "",
      durationHours: "",
      durationMinutes: "",
      icon: pickRandomIconId(),
      queuedPlatforms: [],
    });
    setProfileModalOpen(true);
  }

  function openEditProfile(profile: Profile) {
    setFormError(null);
    setPlatformMenuOpen(false);
    setMonthMenuOpen(false);
    setYearMenuOpen(false);
    setCalendarOpen(false);
    setHourMenuOpen(false);
    setMinuteMenuOpen(false);
    setDateFormatError(null);
    setTimeError(null);
    setNameError(null);
    setAddingCustomPlatform(false);
    setNewPlatformName("");
    const resolvedDate = /^\d{4}-\d{2}-\d{2}$/.test(profile.category) ? profile.category : todayDateInput();
    setDateText(formatIsoToDmy(resolvedDate));
    const parsed = new Date(`${resolvedDate}T00:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      setCalendarMonth({ year: parsed.getFullYear(), month: parsed.getMonth() });
    }
    const existingTime =
      extractTimeFromNotes(profile.notes) ?? dateToTwelveHourTime(new Date(profile.created_at));
    setProfileDraft({
      id: profile.id,
      name: profile.name,
      provider: profile.provider || PRESET_PLATFORMS[0],
      scheduleMode: "datetime",
      addedDate: resolvedDate,
      addedHour: existingTime?.hour ?? "",
      addedMinute: existingTime?.minute ?? "",
      addedMeridiem: existingTime?.meridiem ?? "",
      durationDays: "",
      durationHours: "",
      durationMinutes: "",
      icon: profile.icon || pickRandomIconId(),
      queuedPlatforms: [],
    });
    setProfileModalOpen(true);
  }

  function handleManualDateChange(raw: string) {
    setDateText(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setDateFormatError(null);
      setProfileDraft((prev) => ({ ...prev, addedDate: todayDateInput() }));
      return;
    }
    const match = trimmed.match(/^(\d{2})[.\-/](\d{2})[.\-/](\d{4})$/);
    if (!match) {
      setDateFormatError("Use DD.MM.YYYY (e.g. 24.12.2026)");
      return;
    }
    const d = Number(match[1]);
    const m = Number(match[2]) - 1;
    const y = Number(match[3]);
    const parsed = new Date(y, m, d);
    if (parsed.getFullYear() !== y || parsed.getMonth() !== m || parsed.getDate() !== d) {
      setDateFormatError("Invalid calendar date — check day/month");
      return;
    }
    const iso = `${match[3]}-${match[2]}-${match[1]}`;
    setDateFormatError(null);
    setProfileDraft((prev) => ({ ...prev, addedDate: iso }));
    setCalendarMonth({ year: y, month: m });
  }

  function registerCustomPlatform(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return "";
    if (!availablePlatforms.includes(trimmed)) {
      const next = [...customPlatforms, trimmed];
      setCustomPlatforms(next);
      try {
        window.localStorage.setItem(CUSTOM_PLATFORMS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
    }
    return trimmed;
  }

  function handleAddCustomPlatform() {
    const trimmed = registerCustomPlatform(newPlatformName);
    if (!trimmed) return;
    setProfileDraft((prev) => ({ ...prev, provider: trimmed }));
    setNewPlatformName("");
    setAddingCustomPlatform(false);
  }

  function computeDurationTarget(daysStr: string, hoursStr: string, minutesStr: string, now = new Date()) {
    const days = Math.max(0, Math.floor(Number(daysStr) || 0));
    const hours = Math.max(0, Math.floor(Number(hoursStr) || 0));
    const minutes = Math.max(0, Math.floor(Number(minutesStr) || 0));
    const totalMinutes = (days * 24 + hours) * 60 + minutes;
    if (totalMinutes <= 0) return null;

    const targetDate = new Date(now.getTime() + totalMinutes * 60_000);
    const isoDate = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(
      2,
      "0",
    )}-${String(targetDate.getDate()).padStart(2, "0")}`;
    const twelve = dateToTwelveHourTime(targetDate);
    if (!twelve) return null;
    return {
      targetDate,
      isoDate,
      timeLabel: formatTwelveHourTime(twelve.hour, twelve.minute, twelve.meridiem),
      timeNote: formatTimeNote(twelve),
      nextResetIso: targetDate.toISOString(),
    };
  }

  function resolveCurrentScheduleInput(): {
    addedDate: string;
    timeLabel: string;
    timeNote: string;
    nextResetIso?: string;
  } | null {
    if (profileDraft.scheduleMode === "duration") {
      const target = computeDurationTarget(
        profileDraft.durationDays,
        profileDraft.durationHours,
        profileDraft.durationMinutes,
      );
      if (!target) {
        setTimeError("Enter at least 1 minute in Days, Hours, or Minutes.");
        return null;
      }
      return {
        addedDate: target.isoDate,
        timeLabel: target.timeLabel,
        timeNote: target.timeNote,
        nextResetIso: target.nextResetIso,
      };
    }

    if (!profileDraft.addedHour || !profileDraft.addedMinute || !profileDraft.addedMeridiem) {
      setTimeError("Please select a time (hour, minute, and AM/PM).");
      return null;
    }
    const resolvedMeridiem = profileDraft.addedMeridiem as Meridiem;
    return {
      addedDate: profileDraft.addedDate || todayDateInput(),
      timeLabel: formatTwelveHourTime(profileDraft.addedHour, profileDraft.addedMinute, resolvedMeridiem),
      timeNote: formatTimeNote({
        hour: profileDraft.addedHour,
        minute: profileDraft.addedMinute,
        meridiem: resolvedMeridiem,
      }),
    };
  }

  function handleQueueCurrentPlatform() {
    const currentPlatform =
      addingCustomPlatform && newPlatformName.trim()
        ? registerCustomPlatform(newPlatformName)
        : profileDraft.provider;
    if (!currentPlatform) return;
    const resolved = resolveCurrentScheduleInput();
    if (!resolved) return;
    setTimeError(null);
    setProfileDraft((prev) => {
      const alreadyQueued = prev.queuedPlatforms.some(
        (item) => item.platform === currentPlatform && item.addedDate === resolved.addedDate,
      );
      if (alreadyQueued) return prev;
      const nextQueued = [
        ...prev.queuedPlatforms,
        {
          platform: currentPlatform,
          addedDate: resolved.addedDate,
          addedTime: resolved.timeLabel,
          nextResetIso: resolved.nextResetIso,
        },
      ];
      const nextQueuedKeys = new Set(nextQueued.map((item) => item.platform.trim().toLowerCase()));
      const nextProvider =
        selectablePlatforms.find((p) => !nextQueuedKeys.has(p.trim().toLowerCase())) ?? prev.provider;
      return {
        ...prev,
        provider: nextProvider,
        queuedPlatforms: nextQueued,
        addedDate: todayDateInput(),
        durationDays: "",
        durationHours: "",
        durationMinutes: "",
      };
    });
    setDateText("");
    setDateFormatError(null);
    setNewPlatformName("");
    setAddingCustomPlatform(false);
    setPlatformMenuOpen(false);
  }

  function handleRemoveQueuedPlatform(index: number) {
    setProfileDraft((prev) => ({
      ...prev,
      queuedPlatforms: prev.queuedPlatforms.filter((_, i) => i !== index),
    }));
  }

  function buildScheduledResetIso(dateStr: string, timeLabel: string): string | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
    const base = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(base.getTime())) return null;
    const timeMatch = timeLabel.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (timeMatch) {
      const parts = to24HourParts(timeMatch[1], timeMatch[2], timeMatch[3].toUpperCase() as Meridiem);
      if (parts) {
        base.setHours(parts.hours, parts.minutes, 0, 0);
      }
    }
    return base.toISOString();
  }

  async function syncProfileScheduleEntry(
    profileId: number,
    platformLabel: string,
    dateStr: string,
    timeLabel: string,
    overrideResetIso?: string,
  ) {
    const nextResetIso = overrideResetIso ?? buildScheduledResetIso(dateStr, timeLabel);
    if (!nextResetIso) return;
    const existing = (entriesByProfile.get(profileId) ?? [])[0];
    await onSaveEntry({
      id: existing?.id ?? null,
      profile_id: profileId,
      label: existing?.label ?? (platformLabel || "Monthly"),
      total_limit: existing?.total_limit ?? 100,
      used_amount: existing?.used_amount ?? 0,
      unit: existing?.unit ?? "credits",
      renewal_cadence: existing?.renewal_cadence ?? "monthly",
      custom_interval_days: existing?.custom_interval_days ?? null,
      next_reset_at: nextResetIso,
    });
  }

  async function handleProfileSubmit(event: FormEvent) {
    event.preventDefault();
    let hasError = false;
    if (!profileDraft.name.trim()) {
      setNameError("Please enter an account name.");
      hasError = true;
    }
    if (profileDraft.scheduleMode === "datetime" && dateFormatError) {
      hasError = true;
    }
    const resolved = resolveCurrentScheduleInput();
    if (!resolved) {
      hasError = true;
    }
    if (hasError || !resolved) {
      return;
    }
    const currentTimeNote = resolved.timeNote;
    const currentTimeLabel = resolved.timeLabel;
    setNameError(null);
    setTimeError(null);
    setBusy(true);
    setFormError(null);
    const currentPlatform =
      addingCustomPlatform && newPlatformName.trim()
        ? registerCustomPlatform(newPlatformName)
        : profileDraft.provider;
    const currentDate = resolved.addedDate;

    try {
      if (profileDraft.id !== null) {
        const saved = await onSaveProfile({
          id: profileDraft.id,
          name: profileDraft.name,
          provider: currentPlatform,
          category: currentDate,
          notes: currentTimeNote,
          icon: profileDraft.icon || pickRandomIconId(),
        });
        await syncProfileScheduleEntry(
          saved.id,
          currentPlatform,
          currentDate,
          currentTimeLabel,
          resolved.nextResetIso,
        );
        for (const extra of profileDraft.queuedPlatforms) {
          const extraSaved = await onSaveProfile({
            id: null,
            name: profileDraft.name,
            provider: extra.platform,
            category: extra.addedDate,
            notes: extra.addedTime ? `Time: ${extra.addedTime}` : currentTimeNote,
            icon: pickRandomIconId(),
          });
          await syncProfileScheduleEntry(
            extraSaved.id,
            extra.platform,
            extra.addedDate,
            extra.addedTime || currentTimeLabel,
            extra.nextResetIso,
          );
        }
      } else {
        const toCreate: PlatformEntryDraft[] = [...profileDraft.queuedPlatforms];
        const hasCurrent = toCreate.some(
          (item) => item.platform === currentPlatform && item.addedDate === currentDate,
        );
        if (!hasCurrent && currentPlatform) {
          toCreate.push({
            platform: currentPlatform,
            addedDate: currentDate,
            addedTime: currentTimeLabel,
            nextResetIso: resolved.nextResetIso,
          });
        }
        for (const item of toCreate) {
          const saved = await onSaveProfile({
            id: null,
            name: profileDraft.name,
            provider: item.platform,
            category: item.addedDate,
            notes: item.addedTime ? `Time: ${item.addedTime}` : currentTimeNote,
            icon: pickRandomIconId(),
          });
          await syncProfileScheduleEntry(
            saved.id,
            item.platform,
            item.addedDate,
            item.addedTime || currentTimeLabel,
            item.nextResetIso,
          );
        }
      }
      setProfileModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleEntrySubmit(event: FormEvent) {
    event.preventDefault();
    if (!entryDraft) return;
    const totalLimit = Number(entryDraft.total_limit);
    const usedAmount = Number(entryDraft.used_amount);
    if (!Number.isFinite(totalLimit) || totalLimit < 0 || !Number.isFinite(usedAmount) || usedAmount < 0) {
      setFormError("Total limit and used amount must be non-negative numbers.");
      return;
    }

    setBusy(true);
    setFormError(null);
    try {
      const nextResetIso = entryDraft.next_reset_at
        ? new Date(`${entryDraft.next_reset_at}T00:00:00`).toISOString()
        : null;
      await onSaveEntry({
        id: entryDraft.id,
        profile_id: entryDraft.profile_id,
        label: entryDraft.label,
        total_limit: totalLimit,
        used_amount: usedAmount,
        unit: entryDraft.unit || "credits",
        renewal_cadence: entryDraft.renewal_cadence,
        custom_interval_days:
          entryDraft.renewal_cadence === "custom_days"
            ? Math.max(1, Number(entryDraft.custom_interval_days) || 30)
            : null,
        next_reset_at: nextResetIso,
      });
      setEntryModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleUsageSubmit(event: FormEvent) {
    event.preventDefault();
    if (!usageTarget) return;
    const delta = Number(usageDelta);
    if (!Number.isFinite(delta)) {
      setFormError("Usage delta must be a valid number.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await onLogUsage(usageTarget.id, delta);
      setUsageTarget(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="accounts-view">
      <header className="view-header">
        <div>
          <h1 className="view-title">Accounts</h1>
          <p className="view-subtitle">
            Manage personal accounts, track remaining credits, and log renewals.
          </p>
        </div>
        <div className="view-actions">
          <div className="accounts-search">
            <SearchIcon className="accounts-search-icon" width={15} height={15} />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => {
                updateSearchQuery(e.target.value);
              }}
              placeholder="Filter accounts…"
              aria-label="Filter accounts or credit entries"
            />
            {searchQuery ? (
              <button
                type="button"
                className="accounts-search-clear"
                onClick={() => {
                  updateSearchQuery("");
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear filter"
              >
                ×
              </button>
            ) : (
              <kbd className="accounts-search-kbd" aria-hidden="true">
                Ctrl+K
              </kbd>
            )}
          </div>
          <button type="button" className="btn-secondary" onClick={openNewProfile}>
            + Add Account
          </button>
        </div>
      </header>

      <div className="toolbar-row">
        <div className="filter-group" role="tablist" aria-label="Account renewal filter">
          {(["all", "pending", "renewed"] as const).map((tab) => {
            const isSelected =
              tab === "pending"
                ? filter === "pending" || filter === "active" || filter === "inactive"
                : filter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`filter-tab${isSelected ? " is-active" : ""}`}
                onClick={() => onFilterChange(tab)}
              >
                {tab === "all" ? "All" : tab === "pending" ? "Pending" : "Renewed"}
              </button>
            );
          })}
        </div>
      </div>

      {profiles.length === 0 ? (
        <section className="profiles-empty-state" aria-label="No accounts">
          <div className="profiles-empty-icon" aria-hidden="true">
            <ProfilesIcon width={24} height={24} />
          </div>
          <h2>No accounts yet</h2>
          <p>
            Click Add Account to create your first account and start tracking platform credits and renewals.
          </p>
          <button type="button" className="btn-primary" onClick={openNewProfile}>
            + Add Account
          </button>
        </section>
      ) : groupedProfiles.length === 0 ? (
        <section className="profiles-empty-state" aria-label="No matching accounts">
          <div className="profiles-empty-icon" aria-hidden="true">
            <SearchIcon width={22} height={22} />
          </div>
          <h2>No matching accounts</h2>
          <p>
            {searchQuery.trim()
              ? `No accounts matched "${searchQuery.trim()}" in this view.`
              : "No accounts match the selected filter."}
          </p>
          <div className="profiles-empty-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                updateSearchQuery("");
                onFilterChange("all");
              }}
            >
              Clear Filters
            </button>
            <button type="button" className="btn-primary" onClick={openNewProfile}>
              + Add Account
            </button>
          </div>
        </section>
      ) : (
        <div className="accounts-stack">
          <section className="accounts-cards-section" aria-label="Accounts">
            <div className="panel-heading">
              <h2>Accounts ({groupedProfiles.length})</h2>
            </div>

            <div className="account-cards-grid">
              {groupedProfiles.map(
                ({ key, primary, platforms, profileIds, renewedPlatforms, allRenewed }) => {
                  const isSelected = selectedProfileId !== null && profileIds.includes(selectedProfileId);

                  return (
                    <article key={key} className={`account-card${isSelected ? " is-selected" : ""}`}>
                      <div className="account-card-header">
                        <button
                          type="button"
                          className="account-card-header-toggle"
                          aria-expanded={isSelected}
                          onClick={() =>
                            setSelectedProfileId((prev) =>
                              prev !== null && profileIds.includes(prev) ? null : primary.id,
                            )
                          }
                        >
                          <span
                            className={`account-card-icon ${getAccountToneClass(primary.name, primary.icon)}`}
                            aria-hidden="true"
                          >
                            <AccountIcon name={primary.icon} width={22} height={22} />
                          </span>
                          <span className="account-card-identity">
                            <strong className="account-card-name">{primary.name}</strong>
                          </span>
                        </button>

                        <div className="account-card-header-actions">
                          <span className={`status-tag ${allRenewed ? "status-ok" : "status-pending"}`}>
                            {allRenewed ? "Renewed" : "Pending"}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="account-card-body-btn"
                        aria-expanded={isSelected}
                        onClick={() =>
                          setSelectedProfileId((prev) =>
                            prev !== null && profileIds.includes(prev) ? null : primary.id,
                          )
                        }
                      >
                        {platforms.length > 0 ? (
                          <div className="card-platforms-list" aria-label="Platforms">
                            {platforms.map((platform) => {
                              const isPlatformRenewed = renewedPlatforms.has(platform);
                              return (
                                <span
                                  key={platform}
                                  className={`card-platform-pill ${getPlatformToneClass(platform)}${
                                    isPlatformRenewed ? " is-renewed" : ""
                                  }`}
                                >
                                  <PlatformIcon platform={platform} width={14} height={14} />
                                  <span>{platform}</span>
                                  {isPlatformRenewed ? (
                                    <svg
                                      className="platform-renewed-check"
                                      width="11"
                                      height="11"
                                      viewBox="0 0 12 12"
                                      aria-label="Renewed"
                                    >
                                      <polyline
                                        points="2.5 6.5 5 9 9.5 3.5"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.75"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      />
                                    </svg>
                                  ) : null}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="account-card-empty-hint">Click to view renewals</span>
                        )}
                      </button>

                      <div className="account-card-footer">
                        <button
                          type="button"
                          className="account-card-edit-btn"
                          onClick={() => openEditProfile(primary)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="account-card-delete-btn"
                          onClick={() =>
                            setPendingDeleteGroup({
                              name: primary.name,
                              profileIds,
                              platformCount: platforms.length,
                            })
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  );
                },
              )}
            </div>
          </section>
        </div>
      )}

      {selectedGroup ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setSelectedProfileId(null)}>
          <div
            className="modal-sheet renewal-detail-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="renewal-detail-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="renewal-detail-header">
              <div className="renewal-detail-identity">
                <span
                  className={`account-card-icon ${getAccountToneClass(
                    selectedGroup.primary.name,
                    selectedGroup.primary.icon,
                  )}`}
                  aria-hidden="true"
                >
                  <AccountIcon name={selectedGroup.primary.icon} width={22} height={22} />
                </span>
                <div>
                  <h2 id="renewal-detail-title" className="renewal-detail-name">
                    {selectedGroup.primary.name}
                  </h2>
                  <span className="renewal-detail-subtitle">
                    {selectedGroup.rows.length} {selectedGroup.rows.length === 1 ? "platform" : "platforms"}{" "}
                    tracked
                  </span>
                </div>
              </div>

              <div className="account-card-header-actions">
                <span className={`status-tag ${selectedGroup.allRenewed ? "status-ok" : "status-pending"}`}>
                  {selectedGroup.allRenewed ? "Renewed" : "Pending"}
                </span>
                <button
                  type="button"
                  className="account-card-edit-btn"
                  onClick={() => {
                    const target = selectedGroup.primary;
                    setSelectedProfileId(null);
                    openEditProfile(target);
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="renewal-detail-close"
                  aria-label="Close renewals"
                  onClick={() => setSelectedProfileId(null)}
                >
                  ×
                </button>
              </div>
            </div>

            <div className="account-renewal-panel renewal-detail-panel">
              <div className="account-renewal-panel-title">Platform Renewals</div>
              <ul className="account-renewal-list">
                {selectedGroup.rows.map((row) => {
                  const isRowRenewed = selectedGroup.renewedPlatforms.has(row.provider.trim());
                  const info = getPlatformRenewalInfo(
                    row,
                    entriesByProfile.get(row.id) ?? [],
                    new Date(nowTick),
                    isRowRenewed,
                  );
                  const canDismiss = isRowRenewed || info.remainingLabel === "Overdue";
                  return (
                    <li key={row.id} className="account-renewal-item">
                      <div className="account-renewal-row-top">
                        <span className="account-renewal-platform">
                          <PlatformIcon platform={info.platform} width={14} height={14} />
                          <span>{info.platform}</span>
                        </span>
                        <span className="account-renewal-meta">
                          <span className="account-renewal-remaining">{info.remainingLabel}</span>
                          <time className="account-renewal-time">{info.dateTimeLabel}</time>
                          {canDismiss ? (
                            <button
                              type="button"
                              className="account-renewal-dismiss-btn"
                              aria-label={`Remove ${info.platform}`}
                              title={`Remove ${info.platform}`}
                              onClick={() => {
                                void onDeleteProfile([row.id]);
                              }}
                            >
                              ×
                            </button>
                          ) : null}
                        </span>
                      </div>
                      <div className="account-renewal-bar-track" aria-hidden="true">
                        <div className="account-renewal-bar-fill" style={{ width: `${info.progressPct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {profileModalOpen ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setProfileModalOpen(false)}>
          <div
            ref={modalSheetRef}
            className="modal-sheet modal-sheet--account"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            {calendarOpen ? (
              <div className="modal-calendar-view" role="region" aria-label="Choose date">
                <div className="modal-calendar-topbar">
                  <button
                    type="button"
                    className="add-platform-pill-btn is-secondary-pill"
                    onClick={() => {
                      setMonthMenuOpen(false);
                      setYearMenuOpen(false);
                      setCalendarOpen(false);
                    }}
                  >
                    ← Back
                  </button>
                  <h2 id="profile-modal-title" className="modal-calendar-title">
                    Select Date
                  </h2>
                  <span className="day-badge modal-calendar-day-pill">
                    {formatDayName(profileDraft.addedDate) || "Today"}
                  </span>
                </div>

                <div className="themed-calendar-popover modal-calendar-body">
                  <div className="themed-calendar-header">
                    <button
                      type="button"
                      className="themed-calendar-nav"
                      aria-label="Previous month"
                      onClick={() =>
                        setCalendarMonth((prev) =>
                          prev.month === 0
                            ? { year: prev.year - 1, month: 11 }
                            : { year: prev.year, month: prev.month - 1 },
                        )
                      }
                    >
                      ‹
                    </button>

                    <div className="themed-calendar-selectors">
                      <div className="themed-calendar-dropdown-wrap">
                        <button
                          type="button"
                          className={`themed-calendar-select-btn${monthMenuOpen ? " is-open" : ""}`}
                          aria-haspopup="listbox"
                          aria-expanded={monthMenuOpen}
                          onClick={() => {
                            setYearMenuOpen(false);
                            setMonthMenuOpen((prev) => !prev);
                          }}
                        >
                          <span>
                            {new Date(2026, calendarMonth.month, 1).toLocaleDateString(undefined, {
                              month: "short",
                            })}
                          </span>
                          <span className="themed-select-caret" aria-hidden="true">
                            ▾
                          </span>
                        </button>
                        {monthMenuOpen ? (
                          <ul
                            className="themed-calendar-dropdown-menu"
                            role="listbox"
                            aria-label="Select month"
                          >
                            {Array.from({ length: 12 }, (_, m) => {
                              const isSelected = calendarMonth.month === m;
                              return (
                                <li key={m} role="option" aria-selected={isSelected}>
                                  <button
                                    type="button"
                                    className={`themed-calendar-dropdown-item${
                                      isSelected ? " is-selected" : ""
                                    }`}
                                    onClick={() => {
                                      setCalendarMonth((prev) => ({ ...prev, month: m }));
                                      setMonthMenuOpen(false);
                                    }}
                                  >
                                    {new Date(2026, m, 1).toLocaleDateString(undefined, {
                                      month: "long",
                                    })}
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        ) : null}
                      </div>

                      <div className="themed-calendar-dropdown-wrap">
                        <button
                          type="button"
                          className={`themed-calendar-select-btn${yearMenuOpen ? " is-open" : ""}`}
                          aria-haspopup="listbox"
                          aria-expanded={yearMenuOpen}
                          onClick={() => {
                            setMonthMenuOpen(false);
                            setYearMenuOpen((prev) => !prev);
                          }}
                        >
                          <span>{calendarMonth.year}</span>
                          <span className="themed-select-caret" aria-hidden="true">
                            ▾
                          </span>
                        </button>
                        {yearMenuOpen ? (
                          <ul
                            className="themed-calendar-dropdown-menu is-year-menu"
                            role="listbox"
                            aria-label="Select year"
                          >
                            {Array.from({ length: 11 }, (_, idx) => {
                              const yr = new Date().getFullYear() - 5 + idx;
                              const isSelected = calendarMonth.year === yr;
                              return (
                                <li key={yr} role="option" aria-selected={isSelected}>
                                  <button
                                    type="button"
                                    className={`themed-calendar-dropdown-item${
                                      isSelected ? " is-selected" : ""
                                    }`}
                                    onClick={() => {
                                      setCalendarMonth((prev) => ({ ...prev, year: yr }));
                                      setYearMenuOpen(false);
                                    }}
                                  >
                                    {yr}
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        ) : null}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="themed-calendar-nav"
                      aria-label="Next month"
                      onClick={() =>
                        setCalendarMonth((prev) =>
                          prev.month === 11
                            ? { year: prev.year + 1, month: 0 }
                            : { year: prev.year, month: prev.month + 1 },
                        )
                      }
                    >
                      ›
                    </button>
                  </div>

                  <div className="themed-calendar-weekdays" aria-hidden="true">
                    <span>Su</span>
                    <span>Mo</span>
                    <span>Tu</span>
                    <span>We</span>
                    <span>Th</span>
                    <span>Fr</span>
                    <span>Sa</span>
                  </div>

                  <div className="themed-calendar-grid">
                    {buildCalendarCells(calendarMonth.year, calendarMonth.month).map((cell) => {
                      const isSelected = profileDraft.addedDate === cell.dateStr;
                      const isToday = todayDateInput() === cell.dateStr;
                      return (
                        <button
                          key={cell.dateStr}
                          type="button"
                          className={`themed-calendar-day${isSelected ? " is-selected" : ""}${
                            isToday ? " is-today" : ""
                          }${cell.outside ? " is-outside" : ""}`}
                          onClick={() => {
                            setProfileDraft({ ...profileDraft, addedDate: cell.dateStr });
                            setDateText(formatIsoToDmy(cell.dateStr));
                            setDateFormatError(null);
                            setMonthMenuOpen(false);
                            setYearMenuOpen(false);
                            setCalendarOpen(false);
                          }}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>

                  <div className="themed-calendar-footer">
                    <button
                      type="button"
                      className="add-platform-pill-btn is-secondary-pill"
                      onClick={() => {
                        const today = todayDateInput();
                        const now = new Date();
                        setCalendarMonth({ year: now.getFullYear(), month: now.getMonth() });
                        setProfileDraft({ ...profileDraft, addedDate: today });
                        setDateText(formatIsoToDmy(today));
                        setDateFormatError(null);
                        setMonthMenuOpen(false);
                        setYearMenuOpen(false);
                        setCalendarOpen(false);
                      }}
                    >
                      Today
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <h2 id="profile-modal-title">{profileDraft.id ? "Edit Account" : "Add Account"}</h2>
                {formError ? <p className="form-error">{formError}</p> : null}
                <form className="modal-form" noValidate onSubmit={handleProfileSubmit}>
                  <label>
                    <span>Account Name</span>
                    <input
                      autoFocus
                      className={nameError ? "input-invalid" : undefined}
                      value={profileDraft.name}
                      onChange={(e) => {
                        if (nameError) setNameError(null);
                        setProfileDraft({ ...profileDraft, name: e.target.value });
                      }}
                      placeholder="e.g. Account #1"
                    />
                    {nameError ? <span className="date-format-error">{nameError}</span> : null}
                  </label>

                  <div className="platform-field-group">
                    <div className="platform-field-header">
                      <span>Platform</span>
                      <div className="platform-header-actions">
                        <button
                          type="button"
                          className="add-platform-pill-btn is-secondary-pill"
                          onClick={() => {
                            setPlatformMenuOpen(false);
                            setCalendarOpen(false);
                            setAddingCustomPlatform((prev) => !prev);
                          }}
                        >
                          {addingCustomPlatform ? "Back to list" : "+ Custom"}
                        </button>
                        <button
                          type="button"
                          className="add-platform-pill-btn"
                          onClick={handleQueueCurrentPlatform}
                        >
                          + Add Platform
                        </button>
                      </div>
                    </div>

                    {addingCustomPlatform ? (
                      <div className="platform-custom-row">
                        <input
                          autoFocus
                          value={newPlatformName}
                          onChange={(e) => setNewPlatformName(e.target.value)}
                          placeholder="Enter custom platform name"
                        />
                        <button type="button" className="btn-secondary" onClick={handleAddCustomPlatform}>
                          Save
                        </button>
                      </div>
                    ) : (
                      <div className="themed-select-wrap">
                        <button
                          type="button"
                          className={`themed-select-trigger${platformMenuOpen ? " is-open" : ""}`}
                          aria-haspopup="listbox"
                          aria-expanded={platformMenuOpen}
                          onClick={() => {
                            setCalendarOpen(false);
                            setHourMenuOpen(false);
                            setMinuteMenuOpen(false);
                            setPlatformMenuOpen((prev) => !prev);
                          }}
                        >
                          <span>
                            <span className="platform-inline-label">
                              <PlatformIcon platform={profileDraft.provider} width={15} height={15} />
                              <span>{profileDraft.provider}</span>
                            </span>
                          </span>
                          <span className="themed-select-caret" aria-hidden="true">
                            ▾
                          </span>
                        </button>
                        {platformMenuOpen ? (
                          <ul className="themed-select-menu" role="listbox" aria-label="Available platforms">
                            {selectablePlatforms.length > 0 ? (
                              selectablePlatforms.map((platform) => {
                                const isSelected = profileDraft.provider === platform;
                                return (
                                  <li key={platform} role="option" aria-selected={isSelected}>
                                    <button
                                      type="button"
                                      className={`themed-select-option${isSelected ? " is-selected" : ""}`}
                                      onClick={() => {
                                        setProfileDraft({ ...profileDraft, provider: platform });
                                        setPlatformMenuOpen(false);
                                      }}
                                    >
                                      <span className="platform-inline-label">
                                        <PlatformIcon platform={platform} width={15} height={15} />
                                        <span>{platform}</span>
                                      </span>
                                      {isSelected ? <span className="option-check">✓</span> : null}
                                    </button>
                                  </li>
                                );
                              })
                            ) : (
                              <li className="themed-select-empty">All platforms already added</li>
                            )}
                          </ul>
                        ) : null}
                      </div>
                    )}
                  </div>

                  <div className="platform-field-group">
                    <div className="platform-field-header">
                      <span>Renewal Timing</span>
                      <div className="schedule-mode-tabs" role="tablist" aria-label="Renewal input mode">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={profileDraft.scheduleMode === "datetime"}
                          className={`schedule-mode-tab${
                            profileDraft.scheduleMode === "datetime" ? " is-active" : ""
                          }`}
                          onClick={() => {
                            setTimeError(null);
                            setProfileDraft((prev) => ({ ...prev, scheduleMode: "datetime" }));
                          }}
                        >
                          Date &amp; Time
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={profileDraft.scheduleMode === "duration"}
                          className={`schedule-mode-tab${
                            profileDraft.scheduleMode === "duration" ? " is-active" : ""
                          }`}
                          onClick={() => {
                            setTimeError(null);
                            setCalendarOpen(false);
                            setProfileDraft((prev) => ({ ...prev, scheduleMode: "duration" }));
                          }}
                        >
                          Duration
                        </button>
                      </div>
                    </div>
                  </div>

                  {profileDraft.scheduleMode === "duration" ? (
                    <div className="platform-field-group">
                      <div className="platform-field-header">
                        <span>
                          Remaining Duration{" "}
                          <span className="required-asterisk" aria-hidden="true">
                            *
                          </span>
                        </span>
                      </div>
                      <div className="duration-inputs-grid">
                        <label className="duration-input-cell">
                          <span>Days</span>
                          <input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            placeholder="0"
                            aria-label="Duration days"
                            value={profileDraft.durationDays}
                            onChange={(e) => {
                              setTimeError(null);
                              setProfileDraft((prev) => ({ ...prev, durationDays: e.target.value }));
                            }}
                          />
                        </label>
                        <label className="duration-input-cell">
                          <span>Hours</span>
                          <input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            placeholder="0"
                            aria-label="Duration hours"
                            value={profileDraft.durationHours}
                            onChange={(e) => {
                              setTimeError(null);
                              setProfileDraft((prev) => ({ ...prev, durationHours: e.target.value }));
                            }}
                          />
                        </label>
                        <label className="duration-input-cell">
                          <span>Minutes</span>
                          <input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            placeholder="0"
                            aria-label="Duration minutes"
                            value={profileDraft.durationMinutes}
                            onChange={(e) => {
                              setTimeError(null);
                              setProfileDraft((prev) => ({ ...prev, durationMinutes: e.target.value }));
                            }}
                          />
                        </label>
                      </div>
                      {(() => {
                        const preview = computeDurationTarget(
                          profileDraft.durationDays,
                          profileDraft.durationHours,
                          profileDraft.durationMinutes,
                        );
                        return preview ? (
                          <span className="duration-preview-hint">
                            Renews {formatDateTime12Hr(preview.targetDate)}
                          </span>
                        ) : null;
                      })()}
                      {timeError ? <span className="date-format-error">{timeError}</span> : null}
                    </div>
                  ) : (
                    <>
                      <div className="platform-field-group">
                        <div className="platform-field-header">
                          <span>Date &amp; Day Added</span>
                        </div>
                        <div className="date-day-row">
                          <div className={`themed-date-input-wrap${dateFormatError ? " is-invalid" : ""}`}>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={dateText}
                              onChange={(e) => handleManualDateChange(e.target.value)}
                              placeholder="DD.MM.YYYY"
                              aria-label="Date added in DD.MM.YYYY format"
                            />
                            <button
                              type="button"
                              className={`themed-date-calendar-btn${calendarOpen ? " is-open" : ""}`}
                              aria-label="Toggle calendar"
                              aria-haspopup="dialog"
                              aria-expanded={calendarOpen}
                              onClick={() => {
                                setPlatformMenuOpen(false);
                                setMonthMenuOpen(false);
                                setYearMenuOpen(false);
                                setHourMenuOpen(false);
                                setMinuteMenuOpen(false);
                                setCalendarOpen((prev) => !prev);
                              }}
                            >
                              <CalendarIcon className="themed-date-icon" width={16} height={16} />
                            </button>
                          </div>
                          <span className="day-badge">
                            {formatDayName(profileDraft.addedDate) || "Today"}
                          </span>
                        </div>
                        {dateFormatError ? (
                          <span className="date-format-error">{dateFormatError}</span>
                        ) : null}
                      </div>

                      <div className="platform-field-group">
                        <div className="platform-field-header">
                          <span>
                            Time Added{" "}
                            <span className="required-asterisk" aria-hidden="true">
                              *
                            </span>
                          </span>
                        </div>
                        <div className="time-picker-row">
                          <div className="themed-select-wrap time-select-wrap">
                            <button
                              type="button"
                              className={`themed-select-trigger${hourMenuOpen ? " is-open" : ""}${
                                !profileDraft.addedHour ? " is-placeholder" : ""
                              }${timeError && !profileDraft.addedHour ? " is-invalid" : ""}`}
                              aria-haspopup="listbox"
                              aria-expanded={hourMenuOpen}
                              aria-label="Select hour"
                              onClick={() => {
                                setPlatformMenuOpen(false);
                                setCalendarOpen(false);
                                setMinuteMenuOpen(false);
                                setHourMenuOpen((prev) => !prev);
                              }}
                            >
                              <span>{profileDraft.addedHour || "HH"}</span>
                              <span className="themed-select-caret" aria-hidden="true">
                                ▾
                              </span>
                            </button>
                            {hourMenuOpen ? (
                              <ul
                                className="themed-select-menu time-select-menu"
                                role="listbox"
                                aria-label="Hour"
                              >
                                {HOURS_12.map((hour) => {
                                  const isSelected = profileDraft.addedHour === hour;
                                  return (
                                    <li key={hour} role="option" aria-selected={isSelected}>
                                      <button
                                        type="button"
                                        className={`themed-select-option${isSelected ? " is-selected" : ""}`}
                                        onClick={() => {
                                          setProfileDraft((prev) => ({ ...prev, addedHour: hour }));
                                          setTimeError(null);
                                          setHourMenuOpen(false);
                                        }}
                                      >
                                        <span>{hour}</span>
                                        {isSelected ? <span className="option-check">✓</span> : null}
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : null}
                          </div>

                          <span className="time-colon" aria-hidden="true">
                            :
                          </span>

                          <div className="themed-select-wrap time-select-wrap">
                            <button
                              type="button"
                              className={`themed-select-trigger${minuteMenuOpen ? " is-open" : ""}${
                                !profileDraft.addedMinute ? " is-placeholder" : ""
                              }${timeError && !profileDraft.addedMinute ? " is-invalid" : ""}`}
                              aria-haspopup="listbox"
                              aria-expanded={minuteMenuOpen}
                              aria-label="Select minute"
                              onClick={() => {
                                setPlatformMenuOpen(false);
                                setCalendarOpen(false);
                                setHourMenuOpen(false);
                                setMinuteMenuOpen((prev) => !prev);
                              }}
                            >
                              <span>{profileDraft.addedMinute || "MM"}</span>
                              <span className="themed-select-caret" aria-hidden="true">
                                ▾
                              </span>
                            </button>
                            {minuteMenuOpen ? (
                              <ul
                                className="themed-select-menu time-select-menu"
                                role="listbox"
                                aria-label="Minute"
                              >
                                {MINUTES_60.map((minute) => {
                                  const isSelected = profileDraft.addedMinute === minute;
                                  return (
                                    <li key={minute} role="option" aria-selected={isSelected}>
                                      <button
                                        type="button"
                                        className={`themed-select-option${isSelected ? " is-selected" : ""}`}
                                        onClick={() => {
                                          setProfileDraft((prev) => ({ ...prev, addedMinute: minute }));
                                          setTimeError(null);
                                          setMinuteMenuOpen(false);
                                        }}
                                      >
                                        <span>{minute}</span>
                                        {isSelected ? <span className="option-check">✓</span> : null}
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : null}
                          </div>

                          <div
                            className={`meridiem-toggle-group${
                              timeError && !profileDraft.addedMeridiem ? " is-invalid" : ""
                            }`}
                            role="group"
                            aria-label="AM or PM"
                          >
                            {(["AM", "PM"] as const).map((period) => {
                              const active = profileDraft.addedMeridiem === period;
                              return (
                                <button
                                  key={period}
                                  type="button"
                                  className={`meridiem-btn${active ? " is-active" : ""}`}
                                  aria-pressed={active}
                                  onClick={() => {
                                    setProfileDraft((prev) => ({ ...prev, addedMeridiem: period }));
                                    setTimeError(null);
                                    setHourMenuOpen(false);
                                    setMinuteMenuOpen(false);
                                  }}
                                >
                                  {period}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        {timeError ? <span className="date-format-error">{timeError}</span> : null}
                      </div>
                    </>
                  )}

                  {profileDraft.queuedPlatforms.length > 0 ? (
                    <div className="queued-platforms-box">
                      <span className="queued-platforms-title">
                        Added Platforms ({profileDraft.queuedPlatforms.length})
                      </span>
                      <ul className="queued-platforms-list">
                        {profileDraft.queuedPlatforms.map((item, idx) => (
                          <li key={`${item.platform}-${item.addedDate}`} className="queued-platform-item">
                            <span className="queued-platform-info">
                              <strong>{item.platform}</strong>
                              <span>
                                {formatAddedDateLabel(item.addedDate)}
                                {item.addedTime ? ` • ${item.addedTime}` : ""}
                              </span>
                            </span>
                            <button
                              type="button"
                              className="queued-platform-remove"
                              aria-label={`Remove ${item.platform}`}
                              onClick={() => handleRemoveQueuedPlatform(idx)}
                            >
                              ×
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <div className="modal-actions">
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setProfileModalOpen(false)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary" disabled={busy}>
                      {busy ? "Saving..." : "Save Account"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      ) : null}

      {entryModalOpen && entryDraft ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setEntryModalOpen(false)}>
          <div
            className="modal-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="entry-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="entry-modal-title">{entryDraft.id ? "Edit Credit Entry" : "Add Credit Entry"}</h2>
            {formError ? <p className="form-error">{formError}</p> : null}
            <form className="modal-form" onSubmit={handleEntrySubmit}>
              <label>
                <span>Account</span>
                <select
                  value={entryDraft.profile_id}
                  onChange={(e) => setEntryDraft({ ...entryDraft, profile_id: Number(e.target.value) })}
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Credit Label</span>
                <input
                  required
                  autoFocus
                  value={entryDraft.label}
                  onChange={(e) => setEntryDraft({ ...entryDraft, label: e.target.value })}
                  placeholder="e.g. Fast Requests"
                />
              </label>
              <div className="form-row-3">
                <label>
                  <span>Total Limit</span>
                  <input
                    required
                    type="number"
                    step="any"
                    min="0"
                    value={entryDraft.total_limit}
                    onChange={(e) => setEntryDraft({ ...entryDraft, total_limit: e.target.value })}
                  />
                </label>
                <label>
                  <span>Used</span>
                  <input
                    required
                    type="number"
                    step="any"
                    min="0"
                    value={entryDraft.used_amount}
                    onChange={(e) => setEntryDraft({ ...entryDraft, used_amount: e.target.value })}
                  />
                </label>
                <label>
                  <span>Unit</span>
                  <input
                    value={entryDraft.unit}
                    onChange={(e) => setEntryDraft({ ...entryDraft, unit: e.target.value })}
                    placeholder="credits"
                  />
                </label>
              </div>
              <div className="form-row-2">
                <label>
                  <span>Renewal Cadence</span>
                  <select
                    value={entryDraft.renewal_cadence}
                    onChange={(e) =>
                      setEntryDraft({
                        ...entryDraft,
                        renewal_cadence: e.target.value as RenewalCadence,
                      })
                    }
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="custom_days">Custom Days</option>
                    <option value="one_time">One-Time</option>
                  </select>
                </label>
                {entryDraft.renewal_cadence === "custom_days" ? (
                  <label>
                    <span>Interval (Days)</span>
                    <input
                      type="number"
                      min="1"
                      value={entryDraft.custom_interval_days}
                      onChange={(e) => setEntryDraft({ ...entryDraft, custom_interval_days: e.target.value })}
                    />
                  </label>
                ) : (
                  <label>
                    <span>Next Reset Date (Optional)</span>
                    <input
                      type="date"
                      value={entryDraft.next_reset_at}
                      onChange={(e) => setEntryDraft({ ...entryDraft, next_reset_at: e.target.value })}
                    />
                  </label>
                )}
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setEntryModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={busy}>
                  {busy ? "Saving..." : "Save Credit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {usageTarget ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setUsageTarget(null)}>
          <div
            className="modal-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="usage-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="usage-modal-title">Log Usage — {usageTarget.label}</h2>
            {formError ? <p className="form-error">{formError}</p> : null}
            <form className="modal-form" onSubmit={handleUsageSubmit}>
              <label>
                <span>Amount Used (+ to add, - to refund)</span>
                <input
                  required
                  autoFocus
                  type="number"
                  step="any"
                  value={usageDelta}
                  onChange={(e) => setUsageDelta(e.target.value)}
                />
              </label>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setUsageTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={busy}>
                  {busy ? "Updating..." : "Apply Usage"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {pendingDeleteGroup ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => {
            if (!deleteBusy) setPendingDeleteGroup(null);
          }}
        >
          <div
            className="modal-sheet confirm-delete-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-profile-title"
            aria-describedby="delete-profile-desc"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="confirm-delete-banner">
              <div className="confirm-delete-badge" aria-hidden="true">
                !
              </div>
              <div>
                <h2 id="delete-profile-title">Delete {pendingDeleteGroup.name}?</h2>
                <p id="delete-profile-desc">
                  This will permanently remove {pendingDeleteGroup.name} and{" "}
                  {pendingDeleteGroup.platformCount} linked{" "}
                  {pendingDeleteGroup.platformCount === 1 ? "platform" : "platforms"} along with their renewal
                  history.
                </p>
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                disabled={deleteBusy}
                onClick={() => setPendingDeleteGroup(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                disabled={deleteBusy}
                onClick={async () => {
                  setDeleteBusy(true);
                  try {
                    const target = pendingDeleteGroup;
                    await onDeleteProfile(target.profileIds);
                    if (selectedProfileId !== null && target.profileIds.includes(selectedProfileId)) {
                      setSelectedProfileId(null);
                    }
                    setPendingDeleteGroup(null);
                  } finally {
                    setDeleteBusy(false);
                  }
                }}
              >
                {deleteBusy ? "Deleting..." : "Delete Account"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
