// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const invokeMock = vi.fn();

vi.mock("@tauri-apps/api/core", () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));

import {
  IpcError,
  acknowledgeNotification,
  adjustUsage,
  archiveProfile,
  createProfile,
  deleteCreditEntry,
  deleteProfile,
  getDashboardSummary,
  getSettings,
  isTauriRuntime,
  listCreditEntries,
  listNotifications,
  listProfiles,
  resetCreditEntry,
  updateProfile,
  upsertCreditEntry,
} from "./ipc";

describe("ipc client", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  it("detects Tauri runtime only when __TAURI_INTERNALS__ exists", () => {
    expect(isTauriRuntime()).toBe(false);
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    expect(isTauriRuntime()).toBe(true);
  });

  it("forwards profile and entry commands with expected payloads", async () => {
    invokeMock.mockResolvedValue({});

    await getDashboardSummary();
    expect(invokeMock).toHaveBeenLastCalledWith("get_dashboard_summary", undefined);

    await listProfiles(true);
    expect(invokeMock).toHaveBeenLastCalledWith("list_profiles", { includeArchived: true });

    await createProfile({
      name: "Work",
      provider: "Cursor",
      category: "2026-06-01",
      notes: "Team",
      icon: "code",
    });
    expect(invokeMock).toHaveBeenLastCalledWith("create_profile", {
      input: {
        name: "Work",
        provider: "Cursor",
        category: "2026-06-01",
        notes: "Team",
        icon: "code",
        id: null,
      },
    });

    await updateProfile({
      id: 7,
      name: "Work Updated",
      provider: "Cursor",
      category: "2026-06-01",
      notes: "",
    });
    expect(invokeMock).toHaveBeenLastCalledWith("update_profile", {
      input: {
        id: 7,
        name: "Work Updated",
        provider: "Cursor",
        category: "2026-06-01",
        notes: "",
      },
    });

    await archiveProfile(7, true);
    expect(invokeMock).toHaveBeenLastCalledWith("archive_profile", {
      profileId: 7,
      archived: true,
    });

    await deleteProfile(7);
    expect(invokeMock).toHaveBeenLastCalledWith("delete_profile", { profileId: 7 });

    await listCreditEntries();
    expect(invokeMock).toHaveBeenLastCalledWith("list_credit_entries", { profileId: null });

    await upsertCreditEntry({
      profile_id: 7,
      label: "Monthly",
      total_limit: 500,
      used_amount: 10,
      unit: "credits",
      renewal_cadence: "monthly",
    });
    expect(invokeMock).toHaveBeenLastCalledWith("upsert_credit_entry", {
      input: {
        profile_id: 7,
        label: "Monthly",
        total_limit: 500,
        used_amount: 10,
        unit: "credits",
        renewal_cadence: "monthly",
        id: null,
        custom_interval_days: null,
        next_reset_at: null,
      },
    });

    await adjustUsage(3, 5);
    expect(invokeMock).toHaveBeenLastCalledWith("adjust_usage", { entryId: 3, delta: 5 });

    await resetCreditEntry(3);
    expect(invokeMock).toHaveBeenLastCalledWith("reset_credit_entry", { entryId: 3 });

    await deleteCreditEntry(3);
    expect(invokeMock).toHaveBeenLastCalledWith("delete_credit_entry", { entryId: 3 });

    await getSettings();
    expect(invokeMock).toHaveBeenLastCalledWith("get_settings", undefined);

    await listNotifications(25);
    expect(invokeMock).toHaveBeenLastCalledWith("list_notifications", { limit: 25 });

    await acknowledgeNotification(9);
    expect(invokeMock).toHaveBeenLastCalledWith("acknowledge_notification", {
      notificationId: 9,
    });
  });

  it("normalizes structured, Error, and primitive rejections into IpcError", async () => {
    invokeMock.mockRejectedValueOnce({ code: "validation", message: "name required" });
    await expect(getDashboardSummary()).rejects.toMatchObject({
      name: "IpcError",
      code: "validation",
      message: "name required",
    });

    invokeMock.mockRejectedValueOnce({ code: "not_found", message: "missing" });
    await expect(getDashboardSummary()).rejects.toMatchObject({
      code: "not_found",
      message: "missing",
    });

    invokeMock.mockRejectedValueOnce(new Error("transport closed"));
    await expect(getDashboardSummary()).rejects.toBeInstanceOf(IpcError);

    invokeMock.mockRejectedValueOnce("raw failure");
    await expect(getDashboardSummary()).rejects.toMatchObject({
      code: "unknown",
      message: "raw failure",
    });
  });
});
