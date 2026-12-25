// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    unminimize: vi.fn().mockResolvedValue(undefined),
    show: vi.fn().mockResolvedValue(undefined),
    setFocus: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn().mockResolvedValue(() => {}),
}));

import App from "./App";

afterEach(cleanup);

describe("App integration", () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  it("navigates across Dashboard, Accounts, Calendar, Notifications, Settings, and About", async () => {
    const user = userEvent.setup();
    render(<App />);

    // Starts on Dashboard
    expect(screen.getByRole("heading", { name: "Upcoming Renewal Reminder" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Accounts" }));
    expect(screen.getByRole("heading", { name: "Accounts" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Calendar" }));
    expect(screen.getByRole("heading", { name: "Renewal Calendar" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Notifications" }));
    expect(screen.getByRole("heading", { name: "Notifications" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Notifications" }).querySelector(".nav-badge")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("heading", { name: "Settings" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "About" }));
    expect(screen.getByRole("heading", { name: "About" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Back to Dashboard" }));
    expect(screen.getByRole("heading", { name: "Upcoming Renewal Reminder" })).toBeTruthy();
  });
});
