// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KpiStrip } from "./KpiStrip";

afterEach(cleanup);

describe("KpiStrip", () => {
  it("renders all 4 metrics and routes clicks to the expected filter", async () => {
    const user = userEvent.setup();
    const onSelectFilter = vi.fn();

    render(
      <KpiStrip
        metrics={{
          totalAccounts: 12,
          totalPlatforms: 27,
          pendingAccounts: 4,
          renewedAccounts: 8,
        }}
        onSelectFilter={onSelectFilter}
      />,
    );

    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByText("27")).toBeTruthy();
    expect(screen.getByText("4")).toBeTruthy();
    expect(screen.getByText("8")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Total Accounts/i }));
    await user.click(screen.getByRole("button", { name: /Total Platforms/i }));
    await user.click(screen.getByRole("button", { name: /Pending/i }));
    await user.click(screen.getByRole("button", { name: /Renewed/i }));

    expect(onSelectFilter.mock.calls).toEqual([["all"], ["all"], ["pending"], ["renewed"]]);
  });

  it("handles zero and large counts without crashing", () => {
    render(
      <KpiStrip
        metrics={{
          totalAccounts: 0,
          totalPlatforms: 9999999,
          pendingAccounts: 0,
          renewedAccounts: 0,
        }}
        onSelectFilter={vi.fn()}
      />,
    );

    expect(screen.getByText("9999999")).toBeTruthy();
  });
});
