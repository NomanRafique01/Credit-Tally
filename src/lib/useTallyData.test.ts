// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CreditEntry, DashboardSummary, NotificationLogItem, Profile } from "./ipc";

const mockIpc = vi.hoisted(() => ({
  listProfiles: vi.fn(),
  listCreditEntries: vi.fn(),
  getDashboardSummary: vi.fn(),
  listNotifications: vi.fn(),
  createProfile: vi.fn(),
  updateProfile: vi.fn(),
  archiveProfile: vi.fn(),
  deleteProfile: vi.fn(),
  upsertCreditEntry: vi.fn(),
  adjustUsage: vi.fn(),
  resetCreditEntry: vi.fn(),
  deleteCreditEntry: vi.fn(),
  acknowledgeNotification: vi.fn(),
}));

const listenMock = vi.hoisted(() => vi.fn());

vi.mock("@tauri-apps/api/event", () => ({
  listen: (...args: unknown[]) => listenMock(...args),
}));

vi.mock("./ipc", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./ipc")>();
  return {
    ...actual,
    ...mockIpc,
  };
});

import { useTallyData } from "./useTallyData";

const sampleProfiles: Profile[] = [
  {
    id: 1,
    name: "Work",
    provider: "Cursor",
    category: "2026-06-01",
    notes: "Added: 2026-06-01",
    icon: "code",
    archived: false,
    created_at: "2026-06-01T10:00:00.000Z",
    updated_at: "2026-06-01T10:00:00.000Z",
  },
  {
    id: 2,
    name: "Work",
    provider: "Antigravity",
    category: "2026-06-01",
    notes: "Added: 2026-06-01",
    icon: "sparkles",
    archived: false,
    created_at: "2026-06-01T10:00:00.000Z",
    updated_at: "2026-06-01T10:00:00.000Z",
  },
  {
    id: 3,
    name: "Personal",
    provider: "Claude Code",
    category: "2026-06-02",
    notes: "Added: 2026-06-02",
    icon: "brain",
    archived: false,
    created_at: "2026-06-02T10:00:00.000Z",
    updated_at: "2026-06-02T10:00:00.000Z",
  },
];

const futureIso = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

const sampleEntries: CreditEntry[] = [
  {
    id: 10,
    profile_id: 1,
    label: "Monthly",
    total_limit: 500,
    used_amount: 100,
    unit: "credits",
    renewal_cadence: "monthly",
    custom_interval_days: null,
    next_reset_at: futureIso,
    last_reset_at: "2026-06-01T10:00:00.000Z",
    status: "ok",
    created_at: "2026-06-01T10:00:00.000Z",
    updated_at: "2026-06-01T10:00:00.000Z",
  },
  {
    id: 11,
    profile_id: 2,
    label: "Monthly",
    total_limit: 500,
    used_amount: 0,
    unit: "credits",
    renewal_cadence: "monthly",
    custom_interval_days: null,
    next_reset_at: futureIso,
    last_reset_at: "2026-06-01T10:00:00.000Z",
    status: "ok",
    created_at: "2026-06-01T10:00:00.000Z",
    updated_at: "2026-06-01T10:00:00.000Z",
  },
  {
    id: 12,
    profile_id: 3,
    label: "Monthly",
    total_limit: 100,
    used_amount: 20,
    unit: "credits",
    renewal_cadence: "monthly",
    custom_interval_days: null,
    next_reset_at: futureIso,
    last_reset_at: null,
    status: "ok",
    created_at: "2026-06-02T10:00:00.000Z",
    updated_at: "2026-06-02T10:00:00.000Z",
  },
];

const sampleSummary: DashboardSummary = {
  profile_count: 3,
  entry_count: 3,
  upcoming_count: 1,
  overdue_count: 0,
};

const sampleNotifications: NotificationLogItem[] = [];

describe("useTallyData", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listenMock.mockResolvedValue(() => {});
    mockIpc.listProfiles.mockResolvedValue(sampleProfiles);
    mockIpc.listCreditEntries.mockResolvedValue(sampleEntries);
    mockIpc.getDashboardSummary.mockResolvedValue(sampleSummary);
    mockIpc.listNotifications.mockResolvedValue(sampleNotifications);
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  it("stays idle with empty metrics outside Tauri runtime", () => {
    const { result } = renderHook(() => useTallyData());
    expect(result.current.loading).toBe(false);
    expect(result.current.profiles).toEqual([]);
    expect(result.current.kpiMetrics).toEqual({
      totalAccounts: 0,
      totalPlatforms: 0,
      pendingAccounts: 0,
      renewedAccounts: 0,
    });
    expect(mockIpc.listProfiles).not.toHaveBeenCalled();
  });

  it("loads data in Tauri runtime and computes grouped KPI metrics", async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    const { result } = renderHook(() => useTallyData());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBeNull();
    expect(result.current.profiles).toHaveLength(3);
    expect(result.current.kpiMetrics).toEqual({
      totalAccounts: 2, // Work (2 platforms) + Personal (1 platform)
      totalPlatforms: 3,
      pendingAccounts: 1, // Personal has last_reset_at === null
      renewedAccounts: 1, // Work has all platforms renewed
    });
    expect(result.current.upcomingRenewal).not.toBeNull();
    expect(result.current.timelineItems).toHaveLength(3);
  });

  it("captures errors if initial load fails and supports CRUD refresh", async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    mockIpc.listProfiles.mockRejectedValueOnce(new Error("sqlite busy"));

    const { result } = renderHook(() => useTallyData());
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.error).toBe("sqlite busy");

    mockIpc.listProfiles.mockResolvedValue(sampleProfiles);
    mockIpc.createProfile.mockResolvedValue(sampleProfiles[0]);
    mockIpc.resetCreditEntry.mockResolvedValue(sampleEntries[2]);

    await act(async () => {
      await result.current.saveProfile({
        name: "Work",
        provider: "Cursor",
        category: "2026-06-01",
        notes: "",
      });
      await result.current.resetEntry(12);
    });

    expect(mockIpc.createProfile).toHaveBeenCalledTimes(1);
    expect(mockIpc.resetCreditEntry).toHaveBeenCalledWith(12);
    expect(result.current.error).toBeNull();
  });
});
