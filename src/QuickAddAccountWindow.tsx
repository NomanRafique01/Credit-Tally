import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent } from "react";
import appIconUrl from "./assets/app-icon.png";
import { ACCOUNT_ICONS } from "./components/AccountIcons";
import { CalendarIcon } from "./components/Icons";
import { PlatformIcon } from "./components/PlatformIcon";
import { createProfile, upsertCreditEntry } from "./lib/ipc";
import {
  dateToTwelveHourTime,
  formatDateTime12Hr,
  formatTimeNote,
  formatTwelveHourTime,
  HOURS_12,
  MINUTES_60,
  to24HourParts,
  type Meridiem,
} from "./lib/timeUtils";
import "./App.css";

type PlatformEntryDraft = {
  platform: string;
  addedDate: string;
  addedTime: string;
  nextResetIso?: string;
};

type ScheduleMode = "datetime" | "duration";

type QuickAccountDraft = {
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

function todayDateInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatIsoToDmy(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  return `${match[3]}.${match[2]}.${match[1]}`;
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

function pickRandomIconId(): string {
  const idx = Math.floor(Math.random() * ACCOUNT_ICONS.length);
  return ACCOUNT_ICONS[idx]?.id ?? "account-1";
}

function createInitialDraft(): QuickAccountDraft {
  const nowTime = dateToTwelveHourTime(new Date());
  return {
    name: "",
    provider: PRESET_PLATFORMS[0],
    scheduleMode: "datetime",
    addedDate: todayDateInput(),
    addedHour: nowTime?.hour ?? "",
    addedMinute: nowTime?.minute ?? "",
    addedMeridiem: nowTime?.meridiem ?? "",
    durationDays: "",
    durationHours: "",
    durationMinutes: "",
    queuedPlatforms: [],
  };
}

export function QuickAddAccountWindow() {
  const [draft, setDraft] = useState<QuickAccountDraft>(createInitialDraft);
  const [customPlatforms, setCustomPlatforms] = useState<string[]>(loadCustomPlatforms);
  const [addingCustomPlatform, setAddingCustomPlatform] = useState(false);
  const [newPlatformName, setNewPlatformName] = useState("");
  const [platformMenuOpen, setPlatformMenuOpen] = useState(false);
  const [hourMenuOpen, setHourMenuOpen] = useState(false);
  const [minuteMenuOpen, setMinuteMenuOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [monthMenuOpen, setMonthMenuOpen] = useState(false);
  const [yearMenuOpen, setYearMenuOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [dateText, setDateText] = useState(() => formatIsoToDmy(todayDateInput()));
  const [dateFormatError, setDateFormatError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const nameRef = useRef<HTMLInputElement>(null);

  const availablePlatforms = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const p of [...PRESET_PLATFORMS, ...customPlatforms]) {
      const key = p.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push(p.trim());
    }
    return list;
  }, [customPlatforms]);

  const selectablePlatforms = useMemo(() => {
    const queuedKeys = new Set(draft.queuedPlatforms.map((q) => q.platform.trim().toLowerCase()));
    return availablePlatforms.filter((p) => !queuedKeys.has(p.trim().toLowerCase()));
  }, [availablePlatforms, draft.queuedPlatforms]);

  const resetForm = useCallback(() => {
    const today = todayDateInput();
    const now = new Date();
    setDraft(createInitialDraft());
    setCustomPlatforms(loadCustomPlatforms());
    setAddingCustomPlatform(false);
    setNewPlatformName("");
    setPlatformMenuOpen(false);
    setHourMenuOpen(false);
    setMinuteMenuOpen(false);
    setCalendarOpen(false);
    setMonthMenuOpen(false);
    setYearMenuOpen(false);
    setCalendarMonth({ year: now.getFullYear(), month: now.getMonth() });
    setDateText(formatIsoToDmy(today));
    setDateFormatError(null);
    setNameError(null);
    setTimeError(null);
    setFormError(null);
    setBusy(false);
    setResetKey((k) => k + 1);
    requestAnimationFrame(() => nameRef.current?.focus());
  }, []);

  const closeWindow = useCallback(() => {
    resetForm();
    void invoke("hide_quick_add_account_window").catch(() => undefined);
  }, [resetForm]);

  useEffect(() => {
    void invoke("show_quick_add_account_window").catch(() => undefined);
    requestAnimationFrame(() => nameRef.current?.focus());

    let unlisten: (() => void) | null = null;
    void listen("quick-add-account-reset", () => {
      resetForm();
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => undefined);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeWindow();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (unlisten) unlisten();
    };
  }, [closeWindow, resetForm]);

  const handleHeaderPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, input, select, textarea, a")) return;
    void getCurrentWindow()
      .startDragging()
      .catch(() => undefined);
  };

  function handleManualDateChange(raw: string) {
    setDateText(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setDateFormatError(null);
      setDraft((prev) => ({ ...prev, addedDate: todayDateInput() }));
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
    setDraft((prev) => ({ ...prev, addedDate: iso }));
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
    setDraft((prev) => ({ ...prev, provider: trimmed }));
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
    if (draft.scheduleMode === "duration") {
      const target = computeDurationTarget(draft.durationDays, draft.durationHours, draft.durationMinutes);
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

    if (!draft.addedHour || !draft.addedMinute || !draft.addedMeridiem) {
      setTimeError("Please select a time (hour, minute, and AM/PM).");
      return null;
    }
    const resolvedMeridiem = draft.addedMeridiem as Meridiem;
    return {
      addedDate: draft.addedDate || todayDateInput(),
      timeLabel: formatTwelveHourTime(draft.addedHour, draft.addedMinute, resolvedMeridiem),
      timeNote: formatTimeNote({
        hour: draft.addedHour,
        minute: draft.addedMinute,
        meridiem: resolvedMeridiem,
      }),
    };
  }

  function handleQueueCurrentPlatform() {
    const currentPlatform =
      addingCustomPlatform && newPlatformName.trim()
        ? registerCustomPlatform(newPlatformName)
        : draft.provider;
    if (!currentPlatform) return;
    const resolved = resolveCurrentScheduleInput();
    if (!resolved) return;
    setTimeError(null);
    setDraft((prev) => {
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
    setDateText(formatIsoToDmy(todayDateInput()));
    setDateFormatError(null);
    setNewPlatformName("");
    setAddingCustomPlatform(false);
    setPlatformMenuOpen(false);
  }

  function handleRemoveQueuedPlatform(index: number) {
    setDraft((prev) => ({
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    let hasError = false;
    if (!draft.name.trim()) {
      setNameError("Please enter an account name.");
      hasError = true;
    }
    if (draft.scheduleMode === "datetime" && dateFormatError) {
      hasError = true;
    }
    const resolved = resolveCurrentScheduleInput();
    if (!resolved) {
      hasError = true;
    }
    if (hasError || !resolved || busy) return;

    setNameError(null);
    setTimeError(null);
    setBusy(true);
    setFormError(null);

    const currentPlatform =
      addingCustomPlatform && newPlatformName.trim()
        ? registerCustomPlatform(newPlatformName)
        : draft.provider;
    const currentDate = resolved.addedDate;

    try {
      const toCreate: PlatformEntryDraft[] = [...draft.queuedPlatforms];
      const hasCurrent = toCreate.some(
        (item) => item.platform === currentPlatform && item.addedDate === currentDate,
      );
      if (!hasCurrent && currentPlatform) {
        toCreate.push({
          platform: currentPlatform,
          addedDate: currentDate,
          addedTime: resolved.timeLabel,
          nextResetIso: resolved.nextResetIso,
        });
      }

      for (const item of toCreate) {
        const saved = await createProfile({
          name: draft.name.trim(),
          provider: item.platform,
          category: item.addedDate,
          notes: item.addedTime ? `Time: ${item.addedTime}` : resolved.timeNote,
          icon: pickRandomIconId(),
        });
        const nextResetIso =
          item.nextResetIso ?? buildScheduledResetIso(item.addedDate, item.addedTime || resolved.timeLabel);
        if (nextResetIso) {
          await upsertCreditEntry({
            id: null,
            profile_id: saved.id,
            label: item.platform || "Monthly",
            total_limit: 100,
            used_amount: 0,
            unit: "credits",
            renewal_cadence: "monthly",
            custom_interval_days: null,
            next_reset_at: nextResetIso,
          });
        }
      }

      await emit("reminders-updated", []).catch(() => undefined);
      closeWindow();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  const calendarCells = useMemo(
    () => buildCalendarCells(calendarMonth.year, calendarMonth.month),
    [calendarMonth.year, calendarMonth.month],
  );

  return (
    <div className="quick-account-window">
      <form
        key={resetKey}
        id="quick-add-account-form"
        className="quick-account-card"
        noValidate
        onSubmit={handleSubmit}
      >
        <header className="quick-account-card__header" onPointerDown={handleHeaderPointerDown}>
          <div className="quick-account-card__brand">
            <img src={appIconUrl} alt="" className="quick-account-card__logo" />
            <span className="quick-account-card__title">Add Account</span>
          </div>
          <div className="quick-account-card__actions">
            <button
              type="submit"
              form="quick-add-account-form"
              className="btn-primary quick-account-card__save"
              disabled={busy}
            >
              {busy ? "Saving..." : "Save"}
            </button>
            <button
              type="button"
              className="quick-account-card__close"
              onClick={closeWindow}
              aria-label="Close add account"
            >
              ×
            </button>
          </div>
        </header>

        <div className="quick-account-card__body modal-form">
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
                <span className="modal-calendar-title">Select Date</span>
                <span className="day-badge modal-calendar-day-pill">
                  {formatDayName(draft.addedDate) || "Today"}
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
                  {calendarCells.map((cell) => {
                    const isSelected = draft.addedDate === cell.dateStr;
                    const isToday = todayDateInput() === cell.dateStr;
                    return (
                      <button
                        key={cell.dateStr}
                        type="button"
                        className={`themed-calendar-day${isSelected ? " is-selected" : ""}${
                          isToday ? " is-today" : ""
                        }${cell.outside ? " is-outside" : ""}`}
                        onClick={() => {
                          setDraft((prev) => ({ ...prev, addedDate: cell.dateStr }));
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
                      setDraft((prev) => ({ ...prev, addedDate: today }));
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
              {formError ? <p className="form-error">{formError}</p> : null}

              <label>
                <span>Account Name</span>
                <input
                  ref={nameRef}
                  autoFocus
                  className={nameError ? "input-invalid" : undefined}
                  value={draft.name}
                  onChange={(e) => {
                    if (nameError) setNameError(null);
                    setDraft({ ...draft, name: e.target.value });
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
                          <PlatformIcon platform={draft.provider} width={15} height={15} />
                          <span>{draft.provider}</span>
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
                            const isSelected = draft.provider === platform;
                            return (
                              <li key={platform} role="option" aria-selected={isSelected}>
                                <button
                                  type="button"
                                  className={`themed-select-option${isSelected ? " is-selected" : ""}`}
                                  onClick={() => {
                                    setDraft({ ...draft, provider: platform });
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
                      aria-selected={draft.scheduleMode === "datetime"}
                      className={`schedule-mode-tab${draft.scheduleMode === "datetime" ? " is-active" : ""}`}
                      onClick={() => {
                        setTimeError(null);
                        setDraft((prev) => ({ ...prev, scheduleMode: "datetime" }));
                      }}
                    >
                      Date &amp; Time
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={draft.scheduleMode === "duration"}
                      className={`schedule-mode-tab${draft.scheduleMode === "duration" ? " is-active" : ""}`}
                      onClick={() => {
                        setTimeError(null);
                        setCalendarOpen(false);
                        setDraft((prev) => ({ ...prev, scheduleMode: "duration" }));
                      }}
                    >
                      Duration
                    </button>
                  </div>
                </div>
              </div>

              {draft.scheduleMode === "duration" ? (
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
                        value={draft.durationDays}
                        onChange={(e) => {
                          setTimeError(null);
                          setDraft((prev) => ({ ...prev, durationDays: e.target.value }));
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
                        value={draft.durationHours}
                        onChange={(e) => {
                          setTimeError(null);
                          setDraft((prev) => ({ ...prev, durationHours: e.target.value }));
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
                        value={draft.durationMinutes}
                        onChange={(e) => {
                          setTimeError(null);
                          setDraft((prev) => ({ ...prev, durationMinutes: e.target.value }));
                        }}
                      />
                    </label>
                  </div>
                  {(() => {
                    const preview = computeDurationTarget(
                      draft.durationDays,
                      draft.durationHours,
                      draft.durationMinutes,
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
                            setHourMenuOpen(false);
                            setMinuteMenuOpen(false);
                            setCalendarOpen((prev) => !prev);
                          }}
                        >
                          <CalendarIcon className="themed-date-icon" width={16} height={16} />
                        </button>
                      </div>
                      <span className="day-badge">{formatDayName(draft.addedDate) || "Today"}</span>
                    </div>
                    {dateFormatError ? <span className="date-format-error">{dateFormatError}</span> : null}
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
                            !draft.addedHour ? " is-placeholder" : ""
                          }${timeError && !draft.addedHour ? " is-invalid" : ""}`}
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
                          <span>{draft.addedHour || "HH"}</span>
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
                              const isSelected = draft.addedHour === hour;
                              return (
                                <li key={hour} role="option" aria-selected={isSelected}>
                                  <button
                                    type="button"
                                    className={`themed-select-option${isSelected ? " is-selected" : ""}`}
                                    onClick={() => {
                                      setDraft((prev) => ({ ...prev, addedHour: hour }));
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
                            !draft.addedMinute ? " is-placeholder" : ""
                          }${timeError && !draft.addedMinute ? " is-invalid" : ""}`}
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
                          <span>{draft.addedMinute || "MM"}</span>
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
                              const isSelected = draft.addedMinute === minute;
                              return (
                                <li key={minute} role="option" aria-selected={isSelected}>
                                  <button
                                    type="button"
                                    className={`themed-select-option${isSelected ? " is-selected" : ""}`}
                                    onClick={() => {
                                      setDraft((prev) => ({ ...prev, addedMinute: minute }));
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
                          timeError && !draft.addedMeridiem ? " is-invalid" : ""
                        }`}
                        role="group"
                        aria-label="AM or PM"
                      >
                        {(["AM", "PM"] as const).map((period) => {
                          const active = draft.addedMeridiem === period;
                          return (
                            <button
                              key={period}
                              type="button"
                              className={`meridiem-btn${active ? " is-active" : ""}`}
                              aria-pressed={active}
                              onClick={() => {
                                setDraft((prev) => ({ ...prev, addedMeridiem: period }));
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

              {draft.queuedPlatforms.length > 0 ? (
                <div className="queued-platforms-box">
                  <span className="queued-platforms-title">
                    Added Platforms ({draft.queuedPlatforms.length})
                  </span>
                  <ul className="queued-platforms-list">
                    {draft.queuedPlatforms.map((item, idx) => (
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
            </>
          )}
        </div>
      </form>
    </div>
  );
}
