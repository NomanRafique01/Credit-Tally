import { describe, expect, it } from "vitest";
import { buildCalendarRenewalEvents, buildMonthGrid, computeRenewalProgress } from "./calendarUtils";
import type { CreditEntry, Profile } from "./ipc";

function makeProfile(overrides: Partial<Profile>): Profile {
  return {
    id: 1,
    name: "Karam",
    provider: "Cursor",
    category: "2026-12-01",
    notes: "",
    icon: "cursor",
    archived: false,
    created_at: "2026-12-01T10:00:00.000Z",
    updated_at: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

function makeEntry(overrides: Partial<CreditEntry>): CreditEntry {
  return {
    id: 10,
    profile_id: 1,
    label: "Cursor Pro",
    total_limit: 500,
    used_amount: 100,
    unit: "req",
    renewal_cadence: "monthly",
    custom_interval_days: null,
    next_reset_at: "2026-12-28T09:00:00.000Z",
    last_reset_at: null,
    status: "ok",
    created_at: "2026-12-01T10:00:00.000Z",
    updated_at: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

describe("calendarUtils", () => {
  it("marks the earliest upcoming platform renewal as first for a profile card", () => {
    const profiles = [
      makeProfile({ id: 1, name: "Karam", provider: "Cursor" }),
      makeProfile({ id: 2, name: "Karam", provider: "Claude Code" }),
      makeProfile({ id: 3, name: "Work", provider: "Antigravity" }),
    ];
    const entries = [
      makeEntry({ id: 10, profile_id: 1, next_reset_at: "2026-12-29T12:00:00.000Z" }),
      makeEntry({ id: 11, profile_id: 2, next_reset_at: "2026-12-25T12:00:00.000Z" }),
      makeEntry({ id: 12, profile_id: 3, next_reset_at: "2026-12-27T12:00:00.000Z" }),
    ];

    const events = buildCalendarRenewalEvents(profiles, entries, new Date("2026-12-24T08:00:00.000Z"));
    expect(events).toHaveLength(3);

    const claude = events.find((e) => e.profileId === 2);
    const cursor = events.find((e) => e.profileId === 1);
    const antigravity = events.find((e) => e.profileId === 3);

    expect(claude?.isFirstForProfile).toBe(true);
    expect(cursor?.isFirstForProfile).toBe(false);
    expect(antigravity?.isFirstForProfile).toBe(true);
  });

  it("includes profiles without scheduled entries using fallback reset date", () => {
    const profiles = [
      makeProfile({
        id: 5,
        name: "Solo",
        provider: "Codex",
        category: "2026-12-10",
        created_at: "2026-12-10T09:30:00.000Z",
      }),
    ];

    const events = buildCalendarRenewalEvents(profiles, [], new Date("2026-12-24T08:00:00.000Z"));
    expect(events).toHaveLength(1);
    expect(events[0].platform).toBe("Codex");
    expect(events[0].resetDate.getFullYear()).toBe(2027);
    expect(events[0].resetDate.getMonth()).toBe(0);
    expect(events[0].resetDate.getDate()).toBe(10);
    expect(events[0].isFirstForProfile).toBe(true);
  });

  it("builds a padded 7-column month grid", () => {
    // December 2026 starts on Tuesday (index 2) and has 31 days -> 2 leading + 31 + 2 trailing = 35
    const grid = buildMonthGrid(2026, 11);
    expect(grid).toHaveLength(35);
    expect(grid[0]).toBeNull();
    expect(grid[1]).toBeNull();
    expect(grid[2]).toBe(1);
    expect(grid[32]).toBe(31);
    expect(grid[33]).toBeNull();
    expect(grid[34]).toBeNull();
  });

  it("computes day-by-day renewal progress from start to target date", () => {
    const start = new Date("2026-12-01T00:00:00.000Z");
    const target = new Date("2026-12-31T00:00:00.000Z");

    expect(computeRenewalProgress({ startDate: start, targetDate: target, now: start })).toEqual({
      progressPct: 0,
      remainingLabel: "30d left",
    });

    expect(
      computeRenewalProgress({
        startDate: start,
        targetDate: target,
        now: new Date("2026-12-16T00:00:00.000Z"),
      }),
    ).toEqual({ progressPct: 50, remainingLabel: "15d left" });

    expect(
      computeRenewalProgress({
        startDate: start,
        targetDate: target,
        now: new Date("2027-01-01T00:00:00.000Z"),
      }),
    ).toEqual({ progressPct: 100, remainingLabel: "Overdue" });

    expect(
      computeRenewalProgress({
        startDate: start,
        targetDate: target,
        now: new Date("2026-12-16T00:00:00.000Z"),
        isRenewed: true,
      }),
    ).toEqual({ progressPct: 100, remainingLabel: "Renewed" });
  });
});
