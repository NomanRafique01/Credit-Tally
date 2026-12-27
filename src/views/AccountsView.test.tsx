// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CreditEntry, Profile } from "../lib/ipc";
import { AccountsView } from "./AccountsView";

afterEach(cleanup);

const makeProfile = (overrides: Partial<Profile> = {}): Profile => ({
  id: 1,
  name: "Work Account",
  provider: "Cursor",
  category: "2026-06-01",
  notes: "Added: 2026-06-01",
  icon: "code",
  archived: false,
  created_at: "2026-06-01T10:00:00.000Z",
  updated_at: "2026-06-01T10:00:00.000Z",
  ...overrides,
});

const makeEntry = (overrides: Partial<CreditEntry> = {}): CreditEntry => ({
  id: 10,
  profile_id: 1,
  label: "Monthly",
  total_limit: 500,
  used_amount: 100,
  unit: "credits",
  renewal_cadence: "monthly",
  custom_interval_days: null,
  next_reset_at: "2026-07-01T10:00:00.000Z",
  last_reset_at: null,
  status: "ok",
  created_at: "2026-06-01T10:00:00.000Z",
  updated_at: "2026-06-01T10:00:00.000Z",
  ...overrides,
});

describe("AccountsView", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("filters accounts by search query and status tabs", async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();

    const profiles = [
      makeProfile({ id: 1, name: "Work Account", provider: "Cursor" }),
      makeProfile({ id: 2, name: "Personal Account", provider: "Antigravity" }),
    ];
    const entries = [
      makeEntry({ id: 10, profile_id: 1, last_reset_at: null }),
      makeEntry({ id: 11, profile_id: 2, last_reset_at: "2026-06-02T10:00:00.000Z" }),
    ];

    render(
      <AccountsView
        profiles={profiles}
        entries={entries}
        filter="all"
        onFilterChange={onFilterChange}
        onSaveProfile={vi.fn()}
        onDeleteProfile={vi.fn()}
        onSaveEntry={vi.fn()}
        onLogUsage={vi.fn()}
        onResetEntry={vi.fn()}
        onDeleteEntry={vi.fn()}
      />,
    );

    expect(screen.getByText("Work Account")).toBeTruthy();
    expect(screen.getByText("Personal Account")).toBeTruthy();

    const searchInput = screen.getByRole("searchbox");
    await user.type(searchInput, "Personal");

    expect(screen.queryByText("Work Account")).toBeNull();
    expect(screen.getByText("Personal Account")).toBeTruthy();

    await user.click(screen.getByRole("tab", { name: /Pending/i }));
    expect(onFilterChange).toHaveBeenCalledWith("pending");
  });

  it("opens Add Account modal, validates empty name, and saves a new account", async () => {
    const user = userEvent.setup();
    const savedProfile = makeProfile({ id: 99, name: "Studio", provider: "Cursor" });
    const onSaveProfile = vi.fn().mockResolvedValue(savedProfile);
    const onSaveEntry = vi.fn().mockResolvedValue(makeEntry({ profile_id: 99 }));

    render(
      <AccountsView
        profiles={[]}
        entries={[]}
        filter="all"
        onFilterChange={vi.fn()}
        onSaveProfile={onSaveProfile}
        onDeleteProfile={vi.fn()}
        onSaveEntry={onSaveEntry}
        onLogUsage={vi.fn()}
        onResetEntry={vi.fn()}
        onDeleteEntry={vi.fn()}
      />,
    );

    await user.click(screen.getAllByRole("button", { name: /Add Account/i })[0]);
    expect(screen.getByRole("dialog")).toBeTruthy();

    // Submit without account name -> shows validation error
    await user.click(screen.getByRole("button", { name: /Save Account/i }));
    expect(onSaveProfile).not.toHaveBeenCalled();

    const nameInput = screen.getByPlaceholderText(/e\.g\./i);
    await user.type(nameInput, "Studio");

    // Open platform dropdown and select Cursor
    await user.click(screen.getByRole("button", { name: /Antigravity/i }));
    await user.click(screen.getByRole("button", { name: /Cursor/i }));

    // Select required time (hour, minute, meridiem)
    await user.click(screen.getByRole("button", { name: "Select hour" }));
    await user.click(screen.getByRole("button", { name: "09" }));
    await user.click(screen.getByRole("button", { name: "Select minute" }));
    await user.click(screen.getByRole("button", { name: "30" }));
    await user.click(screen.getByRole("button", { name: "AM" }));

    await user.click(screen.getByRole("button", { name: /Save Account/i }));

    expect(onSaveProfile).toHaveBeenCalledTimes(1);
    expect(onSaveProfile.mock.calls[0][0]).toMatchObject({
      name: "Studio",
      provider: "Cursor",
    });
  });

  it("excludes platforms already saved on the account from the platform selector when editing", async () => {
    const user = userEvent.setup();
    const profiles = [
      makeProfile({ id: 1, name: "nomi", provider: "Claude Code" }),
      makeProfile({ id: 2, name: "nomi", provider: "Antigravity" }),
      makeProfile({ id: 3, name: "nomi", provider: "Muse" }),
    ];

    render(
      <AccountsView
        profiles={profiles}
        entries={[]}
        filter="all"
        onFilterChange={vi.fn()}
        onSaveProfile={vi.fn()}
        onDeleteProfile={vi.fn()}
        onSaveEntry={vi.fn()}
        onLogUsage={vi.fn()}
        onResetEntry={vi.fn()}
        onDeleteEntry={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /^Edit$/i }));
    await user.click(screen.getByRole("button", { name: /Claude Code/i }));

    const listbox = screen.getByRole("listbox", { name: /Available platforms/i });
    expect(listbox.textContent).toContain("Claude Code");
    expect(listbox.textContent).toContain("Cursor");
    expect(listbox.textContent).not.toContain("Antigravity");
    expect(listbox.textContent).not.toContain("Muse");
  });

  it("supports relative Duration (days, hours, minutes) mode and schedules next_reset_at", async () => {
    const user = userEvent.setup();
    const savedProfile = makeProfile({ id: 77, name: "DurationAcct", provider: "Antigravity" });
    const onSaveProfile = vi.fn().mockResolvedValue(savedProfile);
    const onSaveEntry = vi.fn().mockResolvedValue(makeEntry({ profile_id: 77 }));

    render(
      <AccountsView
        profiles={[]}
        entries={[]}
        filter="all"
        onFilterChange={vi.fn()}
        onSaveProfile={onSaveProfile}
        onDeleteProfile={vi.fn()}
        onSaveEntry={onSaveEntry}
        onLogUsage={vi.fn()}
        onResetEntry={vi.fn()}
        onDeleteEntry={vi.fn()}
      />,
    );

    await user.click(screen.getAllByRole("button", { name: /Add Account/i })[0]);
    await user.type(screen.getByPlaceholderText(/e\.g\./i), "DurationAcct");

    await user.click(screen.getByRole("tab", { name: /Duration/i }));
    await user.type(screen.getByLabelText("Duration days"), "2");
    await user.type(screen.getByLabelText("Duration hours"), "22");
    await user.type(screen.getByLabelText("Duration minutes"), "34");

    const beforeSave = Date.now();
    await user.click(screen.getByRole("button", { name: /Save Account/i }));

    expect(onSaveProfile).toHaveBeenCalledTimes(1);
    expect(onSaveEntry).toHaveBeenCalledTimes(1);
    const savedReset = new Date(onSaveEntry.mock.calls[0][0].next_reset_at).getTime();
    const expectedMs = ((2 * 24 + 22) * 60 + 34) * 60_000;
    expect(savedReset - beforeSave).toBeGreaterThanOrEqual(expectedMs - 5000);
    expect(savedReset - beforeSave).toBeLessThanOrEqual(expectedMs + 10_000);
  });
});
