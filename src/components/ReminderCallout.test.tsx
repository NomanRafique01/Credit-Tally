// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReminderCallout } from "./ReminderCallout";
import { RenewalBannerStack, type RenewalBannerItem } from "./RenewalBanner";

afterEach(cleanup);

describe("ReminderCallout", () => {
  it("shows Add Account CTA when no upcoming renewal exists", async () => {
    const user = userEvent.setup();
    const onViewDetails = vi.fn();

    render(<ReminderCallout upcoming={null} onViewDetails={onViewDetails} />);
    const btn = screen.getByRole("button", { name: /Add Account/i });
    await user.click(btn);
    expect(onViewDetails).toHaveBeenCalledTimes(1);
  });

  it("shows View Details CTA when an upcoming renewal is present", async () => {
    const user = userEvent.setup();
    const onViewDetails = vi.fn();

    render(
      <ReminderCallout
        upcoming={{
          accountName: "Work · Cursor",
          daysUntilRenewal: 2,
          renewalDateLabel: "Jun 20, 2026",
        }}
        onViewDetails={onViewDetails}
      />,
    );

    expect(screen.getByText(/Work · Cursor/i)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /View Details/i }));
    expect(onViewDetails).toHaveBeenCalledTimes(1);
  });
});

describe("RenewalBannerStack", () => {
  it("renders nothing when items is empty and fires View / Dismiss actions", async () => {
    const user = userEvent.setup();
    const onView = vi.fn();
    const onDismiss = vi.fn();

    const { container, rerender } = render(
      <RenewalBannerStack items={[]} durationMs={5000} onView={onView} onDismiss={onDismiss} />,
    );
    expect(container.firstChild).toBeNull();

    const banner: RenewalBannerItem = {
      id: "b1",
      accountName: "Alex 🚀",
      platformName: "Antigravity",
      renewalDate: "Dec 25, 2026 · 06:07 PM",
    };

    rerender(
      <RenewalBannerStack items={[banner]} durationMs={60000} onView={onView} onDismiss={onDismiss} />,
    );

    expect(screen.getByText("Alex 🚀")).toBeTruthy();
    expect(screen.getByText("Antigravity")).toBeTruthy();
    expect(screen.getByText("Credits renewed · Dec 25, 2026 · 06:07 PM")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "View" }));
    expect(onView).toHaveBeenCalledWith(banner);

    await user.click(screen.getByRole("button", { name: /Dismiss Alex 🚀 Antigravity renewal notice/i }));
    expect(onDismiss).toHaveBeenCalledWith(banner);
  });
});
