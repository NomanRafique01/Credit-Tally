import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, StarIcon } from "../components/Icons";
import { PlatformIcon } from "../components/PlatformIcon";
import {
  buildCalendarRenewalEvents,
  buildMonthGrid,
  type CalendarRenewalEvent,
} from "../lib/calendarUtils";
import { computeRemainingCredit } from "../lib/creditFormatters";
import type { CreditEntry, Profile } from "../lib/ipc";
import { formatTime12Hr } from "../lib/timeUtils";

type CalendarViewProps = {
  profiles: Profile[];
  entries: CreditEntry[];
  onResetEntry: (entryId: number) => Promise<CreditEntry>;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function formatResetTime(date: Date): string {
  return formatTime12Hr(date);
}

function formatCadenceLabel(entry: CreditEntry | null): string {
  if (!entry) return "Monthly cycle";
  switch (entry.renewal_cadence) {
    case "daily":
      return "Daily";
    case "weekly":
      return "Weekly";
    case "monthly":
      return "Monthly";
    case "custom_days":
      return entry.custom_interval_days ? `Every ${entry.custom_interval_days}d` : "Custom cycle";
    case "one_time":
      return "One-time";
  }
}

export function CalendarView({ profiles, entries, onResetEntry }: CalendarViewProps) {
  const today = useMemo(() => new Date(), []);
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState<number>(() => today.getDate());
  const [openMenu, setOpenMenu] = useState<"month" | "year" | null>(null);
  const [resettingId, setResettingId] = useState<number | null>(null);
  const selectorRef = useRef<HTMLDivElement>(null);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

  useEffect(() => {
    if (!openMenu) return;
    function handlePointerDown(event: MouseEvent) {
      if (selectorRef.current && !selectorRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu]);

  const allEvents = useMemo(
    () => buildCalendarRenewalEvents(profiles, entries, today),
    [profiles, entries, today],
  );

  const eventsByDay = useMemo(() => {
    const map = new Map<number, CalendarRenewalEvent[]>();
    for (const ev of allEvents) {
      if (ev.resetDate.getFullYear() === year && ev.resetDate.getMonth() === month) {
        const day = ev.resetDate.getDate();
        const list = map.get(day) ?? [];
        list.push(ev);
        map.set(day, list);
      }
    }
    return map;
  }, [allEvents, year, month]);

  const monthEvents = useMemo(() => {
    const list: Array<{ day: number; event: CalendarRenewalEvent }> = [];
    for (const [day, dayEvents] of eventsByDay.entries()) {
      for (const event of dayEvents) {
        list.push({ day, event });
      }
    }
    list.sort((a, b) => a.day - b.day || a.event.resetDate.getTime() - b.event.resetDate.getTime());
    return list;
  }, [eventsByDay]);

  const firstRenewalDayCount = useMemo(() => {
    let count = 0;
    for (const dayEvents of eventsByDay.values()) {
      if (dayEvents.some((ev) => ev.isFirstForProfile)) {
        count += 1;
      }
    }
    return count;
  }, [eventsByDay]);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const activeDay = Math.min(Math.max(1, selectedDay), daysInMonth);
  const selectedDayEvents = eventsByDay.get(activeDay) ?? [];

  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);
  const weekRowCount = Math.max(4, Math.ceil(cells.length / 7));

  const yearOptions = useMemo(() => {
    const baseYear = today.getFullYear();
    const list: number[] = [];
    for (let y = baseYear - 3; y <= baseYear + 5; y++) {
      list.push(y);
    }
    return list;
  }, [today]);

  const monthLabel = cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const selectedDateLabel = new Date(year, month, activeDay).toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  function jumpToMonth(nextYear: number, nextMonth: number, nextDay?: number) {
    const clampedDays = new Date(nextYear, nextMonth + 1, 0).getDate();
    setCursor(new Date(nextYear, nextMonth, 1));
    if (nextDay !== undefined) {
      setSelectedDay(Math.min(Math.max(1, nextDay), clampedDays));
    } else {
      setSelectedDay((prev) => Math.min(prev, clampedDays));
    }
    setOpenMenu(null);
  }

  async function handleReset(entryId: number) {
    setResettingId(entryId);
    try {
      await onResetEntry(entryId);
    } finally {
      setResettingId(null);
    }
  }

  return (
    <div className="accounts-view calendar-view-root">
      <header className="view-header calendar-toolbar">
        <div className="calendar-title-block">
          <h1 className="view-title">Renewal Calendar</h1>
          <p className="view-subtitle">
            {monthEvents.length} {monthEvents.length === 1 ? "platform" : "platforms"} renewing in{" "}
            {monthLabel}
            {firstRenewalDayCount > 0
              ? ` · ${firstRenewalDayCount} first-renewal ${
                  firstRenewalDayCount === 1 ? "date" : "dates"
                }`
              : ""}
          </p>
        </div>

        <div className="calendar-controls" ref={selectorRef}>
          <button
            type="button"
            className="calendar-nav-btn"
            aria-label="Previous month"
            onClick={() => jumpToMonth(year, month - 1)}
          >
            <ChevronLeftIcon />
          </button>

          <div className="themed-calendar-dropdown-wrap">
            <button
              type="button"
              className={`themed-calendar-select-btn calendar-picker-btn${
                openMenu === "month" ? " is-open" : ""
              }`}
              aria-haspopup="listbox"
              aria-expanded={openMenu === "month"}
              onClick={() => setOpenMenu((prev) => (prev === "month" ? null : "month"))}
            >
              <span>{MONTH_NAMES[month]}</span>
              <ChevronDownIcon width={14} height={14} />
            </button>
            {openMenu === "month" ? (
              <ul className="themed-calendar-dropdown-menu" role="listbox" aria-label="Select month">
                {MONTH_NAMES.map((name, idx) => (
                  <li key={name}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={idx === month}
                      className={`themed-calendar-dropdown-item${
                        idx === month ? " is-selected" : ""
                      }`}
                      onClick={() => jumpToMonth(year, idx)}
                    >
                      {name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="themed-calendar-dropdown-wrap">
            <button
              type="button"
              className={`themed-calendar-select-btn calendar-picker-btn${
                openMenu === "year" ? " is-open" : ""
              }`}
              aria-haspopup="listbox"
              aria-expanded={openMenu === "year"}
              onClick={() => setOpenMenu((prev) => (prev === "year" ? null : "year"))}
            >
              <span>{year}</span>
              <ChevronDownIcon width={14} height={14} />
            </button>
            {openMenu === "year" ? (
              <ul
                className="themed-calendar-dropdown-menu is-year-menu"
                role="listbox"
                aria-label="Select year"
              >
                {yearOptions.map((y) => (
                  <li key={y}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={y === year}
                      className={`themed-calendar-dropdown-item${y === year ? " is-selected" : ""}`}
                      onClick={() => jumpToMonth(y, month)}
                    >
                      {y}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <button
            type="button"
            className="btn-secondary calendar-today-btn"
            onClick={() => jumpToMonth(today.getFullYear(), today.getMonth(), today.getDate())}
          >
            Today
          </button>

          <button
            type="button"
            className="calendar-nav-btn"
            aria-label="Next month"
            onClick={() => jumpToMonth(year, month + 1)}
          >
            <ChevronRightIcon />
          </button>
        </div>
      </header>

      <div className="calendar-layout">
        <section className="calendar-panel" aria-label={`Calendar for ${monthLabel}`}>
          <div className="calendar-weekdays">
            {WEEKDAYS.map((day) => (
              <div key={day} className="calendar-weekday">
                {day}
              </div>
            ))}
          </div>

          <div
            className="calendar-grid"
            style={{
              gridTemplateRows: `repeat(${weekRowCount}, clamp(116px, 15vh, 156px))`,
            }}
          >
            {cells.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} className="calendar-cell is-empty" />;
              }
              const dayEvents = eventsByDay.get(day) ?? [];
              const isToday = isCurrentMonth && today.getDate() === day;
              const isSelected = activeDay === day;
              const hasFirstRenewal = dayEvents.some((ev) => ev.isFirstForProfile);
              const firstCount = dayEvents.filter((ev) => ev.isFirstForProfile).length;

              return (
                <div
                  key={day}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedDay(day)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedDay(day);
                    }
                  }}
                  aria-pressed={isSelected}
                  aria-label={`${MONTH_NAMES[month]} ${day}, ${year}: ${dayEvents.length} platform renewals`}
                  className={`calendar-cell${isToday ? " is-today" : ""}${
                    isSelected ? " is-selected" : ""
                  }${dayEvents.length > 0 ? " has-events" : ""}${
                    hasFirstRenewal ? " has-first-renewal" : ""
                  }`}
                >
                  <div className="calendar-cell-top">
                    <span className="calendar-day-num">{day}</span>
                    {dayEvents.length > 0 ? (
                      <span
                        className={`calendar-star-badge${
                          hasFirstRenewal ? " is-first" : " is-standard"
                        }`}
                        title={
                          hasFirstRenewal
                            ? "First platform renewal for an account card"
                            : "Platform renewal scheduled"
                        }
                      >
                        <StarIcon width={12} height={12} filled={hasFirstRenewal} />
                        {dayEvents.length > 1 ? <span>{firstCount > 1 ? firstCount : dayEvents.length}</span> : null}
                      </span>
                    ) : null}
                  </div>

                  <div
                    className={`calendar-cell-events${
                      dayEvents.length > 2 ? " is-scrollable" : ""
                    }`}
                  >
                    {dayEvents.map((ev) => (
                      <span
                        key={ev.id}
                        className={`calendar-event health-${ev.health}${
                          ev.isFirstForProfile ? " is-first" : ""
                        }`}
                        title={`${ev.profileName} · ${ev.platform}`}
                      >
                        <PlatformIcon platform={ev.platform} width={11} height={11} />
                        <span className="calendar-event-text">
                          {ev.profileName} · {ev.platform}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <aside className="entries-panel calendar-inspector" aria-label="Selected day details">
          <div className="calendar-inspector-header">
            <div>
              <h2>{selectedDateLabel}</h2>
              <p className="calendar-inspector-sub">
                {selectedDayEvents.length === 0
                  ? "No platform renewals on this date."
                  : `${selectedDayEvents.length} ${
                      selectedDayEvents.length === 1 ? "platform" : "platforms"
                    } renewing`}
              </p>
            </div>
            <div className="calendar-legend" aria-label="Star legend">
              <span className="calendar-legend-item is-first">
                <StarIcon width={12} height={12} filled />
                <span>First renewal</span>
              </span>
            </div>
          </div>

          {selectedDayEvents.length > 0 ? (
            <ul className="calendar-detail-list">
              {selectedDayEvents.map((ev) => {
                const creditSummary = ev.entry
                  ? computeRemainingCredit(ev.entry.total_limit, ev.entry.used_amount)
                  : null;
                return (
                  <li
                    key={ev.id}
                    className={`calendar-detail-card health-${ev.health}${
                      ev.isFirstForProfile ? " is-first" : ""
                    }`}
                  >
                    <div className="calendar-detail-top">
                      <div className="calendar-detail-identity">
                        <span className="calendar-detail-icon">
                          <PlatformIcon platform={ev.platform} width={16} height={16} />
                        </span>
                        <div>
                          <div className="calendar-detail-title">
                            <strong>{ev.profileName}</strong>
                            <span className="calendar-detail-platform">{ev.platform}</span>
                          </div>
                          <div className="calendar-detail-meta">
                            {formatResetTime(ev.resetDate)} · {formatCadenceLabel(ev.entry)}
                          </div>
                        </div>
                      </div>

                      {ev.isFirstForProfile ? (
                        <span className="calendar-first-pill">
                          <StarIcon width={11} height={11} filled />
                          <span>First</span>
                        </span>
                      ) : null}
                    </div>

                    {ev.entry && creditSummary ? (
                      <div className="calendar-detail-credits">
                        <div className="calendar-detail-credit-row">
                          <span>
                            {creditSummary.remaining} / {ev.entry.total_limit} {ev.entry.unit} left
                          </span>
                          <span>{creditSummary.remainingPercent}%</span>
                        </div>
                        <div className="calendar-detail-bar" aria-hidden="true">
                          <span
                            className={`calendar-detail-bar-fill health-${ev.health}`}
                            style={{ width: `${creditSummary.remainingPercent}%` }}
                          />
                        </div>
                      </div>
                    ) : null}

                    {ev.entry ? (
                      <div className="calendar-detail-actions">
                        <button
                          type="button"
                          className="inline-action-btn"
                          disabled={resettingId === ev.entry.id}
                          onClick={() => void handleReset(ev.entry!.id)}
                        >
                          {resettingId === ev.entry.id ? "Resetting…" : "Mark Reset"}
                        </button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}

          <div className="calendar-month-agenda">
            <div className="panel-heading">
              <h3>All in {MONTH_NAMES[month]} ({monthEvents.length})</h3>
            </div>
            {monthEvents.length === 0 ? (
              <p className="view-subtitle">No platform renewals scheduled in {monthLabel}.</p>
            ) : (
              <ul className="calendar-agenda-list">
                {monthEvents.map(({ day, event }) => (
                  <li key={event.id}>
                    <button
                      type="button"
                      className={`calendar-agenda-row${day === activeDay ? " is-active" : ""}`}
                      onClick={() => setSelectedDay(day)}
                    >
                      <span className="calendar-agenda-day">
                        {MONTH_NAMES[month].slice(0, 3)} {day}
                      </span>
                      <PlatformIcon platform={event.platform} width={13} height={13} />
                      <span className="calendar-agenda-label">
                        {event.profileName} · {event.platform}
                      </span>
                      {event.isFirstForProfile ? (
                        <span className="calendar-star-badge is-first" aria-label="First renewal">
                          <StarIcon width={11} height={11} filled />
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
