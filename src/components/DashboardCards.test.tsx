// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "../lib/ipc";
import { DashboardView } from "../views/DashboardView";
import { AccountStateRingCard } from "./AccountStateRingCard";
import { PlatformBreakdownCard } from "./PlatformBreakdownCard";
import { RenewalTimelineCard, type RenewalTimelineItem } from "./RenewalTimelineCard";

afterEach(cleanup);

const makeProfile = (id: number, name: string, provider: string, archived = false): Profile => ({
  id,
  name,
  provider,
  category: "2026-06-01",
  notes: "Added: 2026-06-01",
  icon: "sparkles",
  archived,
  created_at: "2026-06-01T10:00:00.000Z",
  updated_at: "2026-06-01T10:00:00.000Z",
});

describe("PlatformBreakdownCard", () => {
  it("shows empty state when no active profiles exist", () => {
    render(
      <PlatformBreakdownCard
        profiles={[makeProfile(1, "Archived", "Cursor", true)]}
        onViewAll={vi.fn()}
        onSelectPlatform={vi.fn()}
      />,
    );
    expect(screen.getByText("No platforms yet")).toBeTruthy();
  });

  it("aggregates platforms, ignores archived, and triggers callbacks", async () => {
    const user = userEvent.setup();
    const onViewAll = vi.fn();
    const onSelectPlatform = vi.fn();

    render(
      <PlatformBreakdownCard
        profiles={[
          makeProfile(1, "A", "Cursor"),
          makeProfile(2, "B", "cursor"),
          makeProfile(3, "C", "Antigravity"),
          makeProfile(4, "D", "Copilot", true),
        ]}
        onViewAll={onViewAll}
        onSelectPlatform={onSelectPlatform}
      />,
    );

    await user.click(screen.getByRole("button", { name: /View All/i }));
    expect(onViewAll).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /Cursor/i }));
    expect(onSelectPlatform).toHaveBeenCalledWith("Cursor");
  });
});

describe("AccountStateRingCard", () => {
  it("renders zero, all-renewed, and mixed states with accessible summary", () => {
    const { rerender } = render(<AccountStateRingCard pendingAccounts={0} renewedAccounts={0} />);
    expect(screen.getByRole("img", { name: /0 pending \(0%\), 0 renewed \(0%\), 0 total/i })).toBeTruthy();

    rerender(<AccountStateRingCard pendingAccounts={0} renewedAccounts={5} />);
    expect(screen.getByRole("img", { name: /0 pending \(0%\), 5 renewed \(100%\), 5 total/i })).toBeTruthy();

    rerender(<AccountStateRingCard pendingAccounts={2} renewedAccounts={3} />);
    expect(screen.getByRole("img", { name: /2 pending \(40%\), 3 renewed \(60%\), 5 total/i })).toBeTruthy();
    expect(screen.queryByText(/due/i)).toBeNull();
  });
});

describe("RenewalTimelineCard", () => {
  it("renders empty state and populated items with progress bar and without View Calendar button", () => {
    const { rerender } = render(<RenewalTimelineCard items={[]} />);
    expect(screen.getByText("No renewal events yet")).toBeTruthy();

    const items: RenewalTimelineItem[] = [
      {
        id: "t1",
        accountName: "Bartholomew Christopher-Worthington III · 张伟",
        platform: "Claude Code",
        dateLabel: "Jun 30, 2026 · 09:30 AM",
        countdownLabel: "in 3d",
        statusLabel: "Due in 3d",
        state: "upcoming",
        progressPct: 45,
      },
    ];

    rerender(<RenewalTimelineCard items={items} />);
    expect(screen.getByText(/Bartholomew Christopher-Worthington III/i)).toBeTruthy();
    expect(screen.getByText("Due in 3d")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /View Calendar/i })).toBeNull();
  });
});

describe("DashboardView", () => {
  it("composes all dashboard sections and routes navigation callbacks", async () => {
    const user = userEvent.setup();
    const onNavigateAccounts = vi.fn();

    render(
      <DashboardView
        profiles={[makeProfile(1, "Work", "Cursor")]}
        kpiMetrics={{
          totalAccounts: 1,
          totalPlatforms: 1,
          pendingAccounts: 1,
          renewedAccounts: 0,
        }}
        upcomingRenewal={null}
        timelineItems={[]}
        onNavigateAccounts={onNavigateAccounts}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Pending/i }));
    expect(onNavigateAccounts).toHaveBeenCalledWith("pending");
  });
});
