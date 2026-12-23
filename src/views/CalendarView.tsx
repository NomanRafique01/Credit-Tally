import { useMemo, useState } from "react";
import { classifyCreditHealth } from "../lib/creditFormatters";
import type { CreditEntry, Profile } from "../lib/ipc";

type CalendarViewProps = {
  profiles: Profile[];
  entries: CreditEntry[];
  onResetEntry: (entryId: number) => Promise<CreditEntry>;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function CalendarView({ profiles, entries, onResetEntry }: CalendarViewProps) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const profileById = useMemo(() => {
    const map = new Map<number, Profile>();
    for (const p of profiles) {
      map.set(p.id, p);
    }
    return map;
  }, [profiles]);

  const entriesByDay = useMemo(() => {
    const map = new Map<number, CreditEntry[]>();
    for (const entry of entries) {
      if (!entry.next_reset_at) continue;
      const d = new Date(entry.next_reset_at);
      if (Number.isNaN(d.getTime())) continue;
      if (d.getFullYear() === year && d.getMonth() === month) {
        const day = d.getDate();
        const list = map.get(day) ?? [];
        list.push(entry);
        map.set(day, list);
      }
    }
    return map;
  }, [entries, year, month]);

  const monthEntries = useMemo(() => {
    const list: Array<{ day: number; entry: CreditEntry }> = [];
    for (const [day, dayList] of entriesByDay.entries()) {
      for (const entry of dayList) {
        list.push({ day, entry });
      }
    }
    list.sort((a, b) => a.day - b.day);
    return list;
  }, [entriesByDay]);

  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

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

  const monthLabel = cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <div className="accounts-view">
      <header className="view-header">
        <div>
          <h1 className="view-title">Renewal Calendar</h1>
          <p className="view-subtitle">Scheduled credit resets for {monthLabel}.</p>
        </div>
        <div className="view-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
          >
            Previous
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              const now = new Date();
              setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
            }}
          >
            Today
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
          >
            Next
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
          <div className="calendar-grid">
            {cells.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} className="calendar-cell is-empty" />;
              }
              const dayEntries = entriesByDay.get(day) ?? [];
              const isToday = isCurrentMonth && today.getDate() === day;
              return (
                <div
                  key={day}
                  className={`calendar-cell${isToday ? " is-today" : ""}${
                    dayEntries.length > 0 ? " has-events" : ""
                  }`}
                >
                  <span className="calendar-day-num">{day}</span>
                  {dayEntries.slice(0, 2).map((entry) => {
                    const health = classifyCreditHealth(entry);
                    return (
                      <span key={entry.id} className={`calendar-event health-${health}`}>
                        {entry.label}
                      </span>
                    );
                  })}
                  {dayEntries.length > 2 ? (
                    <span className="calendar-more">+{dayEntries.length - 2} more</span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        <section className="entries-panel" aria-label="Monthly renewal agenda">
          <div className="panel-heading">
            <h2>Month Agenda ({monthEntries.length})</h2>
          </div>
          {monthEntries.length === 0 ? (
            <p className="view-subtitle">No resets scheduled in {monthLabel}.</p>
          ) : (
            <ul className="profile-list">
              {monthEntries.map(({ day, entry }) => {
                const owner = profileById.get(entry.profile_id);
                return (
                  <li key={entry.id} className="agenda-item">
                    <div>
                      <strong>
                        {cursor.toLocaleDateString(undefined, { month: "short" })} {day} —{" "}
                        {entry.label}
                      </strong>
                      <div className="profile-meta">
                        {owner ? owner.name : `Profile #${entry.profile_id}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="inline-action-btn"
                      onClick={() => void onResetEntry(entry.id)}
                    >
                      Mark Reset
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
