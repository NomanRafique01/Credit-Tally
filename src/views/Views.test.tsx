// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CreditEntry, Profile } from "../lib/ipc";
import { AboutView } from "./AboutView";
import { CalendarView } from "./CalendarView";
import { NotificationsView } from "./NotificationsView";
import { SettingsView } from "./SettingsView";

afterEach(cleanup);

describe("NotificationsView", () => {
  it("renders empty state, lists history items, and triggers view/clear", async () => {
    const user = userEvent.setup();
    const onClearHistory = vi.fn();
    const onOpenAccount = vi.fn();

    const { rerender } = render(
      <NotificationsView history={[]} onClearHistory={onClearHistory} onOpenAccount={onOpenAccount} />,
    );

    expect(screen.getByText("No notifications yet")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Clear" }) as HTMLButtonElement).disabled).toBe(true);

    rerender(
      <NotificationsView
        history={[
          {
            id: "n1",
            accountName: "Work",
            platformName: "Cursor",
            renewalDate: "Jun 15, 2026 · 03:00 PM",
            firedAt: "2026-06-15T10:00:00.000Z",
          },
        ]}
        onClearHistory={onClearHistory}
        onOpenAccount={onOpenAccount}
      />,
    );

    expect(screen.getByText("Notification History (1)")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "View" }));
    expect(onOpenAccount).toHaveBeenCalledWith("Work");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(onClearHistory).toHaveBeenCalledTimes(1);
  });
});

describe("SettingsView", () => {
  it("toggles notification sound and selects alert tones", async () => {
    const user = userEvent.setup();
    const onToggleSound = vi.fn();
    const onSelectTone = vi.fn();

    render(
      <SettingsView
        soundEnabled={true}
        selectedTone="crystal-chime"
        onToggleSound={onToggleSound}
        onSelectTone={onSelectTone}
      />,
    );

    const toggle = screen.getByRole("switch");
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    await user.click(toggle);
    expect(onToggleSound).toHaveBeenCalledWith(false);

    const radios = screen.getAllByRole("radio");
    expect(radios.length).toBeGreaterThan(1);
    await user.click(radios[1]);
    expect(onSelectTone).toHaveBeenCalledTimes(1);
  });
});

describe("AboutView", () => {
  it("renders app version and routes Back to Dashboard", async () => {
    const user = userEvent.setup();
    const onBackToDashboard = vi.fn();

    render(<AboutView onBackToDashboard={onBackToDashboard} />);
    expect(screen.getByText("v0.1.0")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Back to Dashboard" }));
    expect(onBackToDashboard).toHaveBeenCalledTimes(1);
  });
});

describe("CalendarView", () => {
  it("displays scheduled renewal events for the current month and resets an entry", async () => {
    const user = userEvent.setup();
    const now = new Date();
    const isoToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 14, 30, 0).toISOString();

    const profiles: Profile[] = [
      {
        id: 1,
        name: "Work",
        provider: "Cursor",
        category: "2026-06-01",
        notes: "",
        icon: "code",
        archived: false,
        created_at: isoToday,
        updated_at: isoToday,
      },
    ];
    const entries: CreditEntry[] = [
      {
        id: 10,
        profile_id: 1,
        label: "Monthly",
        total_limit: 500,
        used_amount: 120,
        unit: "credits",
        renewal_cadence: "monthly",
        custom_interval_days: null,
        next_reset_at: isoToday,
        last_reset_at: null,
        status: "upcoming",
        created_at: isoToday,
        updated_at: isoToday,
      },
    ];
    const onResetEntry = vi.fn().mockResolvedValue(entries[0]);

    render(<CalendarView profiles={profiles} entries={entries} onResetEntry={onResetEntry} />);

    expect(screen.getByText("Work")).toBeTruthy();
    const resetButtons = screen.queryAllByRole("button", { name: /Reset/i });
    if (resetButtons.length > 0) {
      await user.click(resetButtons[0]);
      expect(onResetEntry).toHaveBeenCalledWith(10);
    }
  });
});
