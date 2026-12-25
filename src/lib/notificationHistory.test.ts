// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  appendNotificationHistory,
  clearNotificationHistory,
  loadNotificationHistory,
  saveNotificationHistory,
  type NotificationHistoryItem,
} from "./notificationHistory";

function makeItem(id: string): NotificationHistoryItem {
  return {
    id,
    accountName: `Account ${id}`,
    platformName: "Cursor",
    renewalDate: "Jun 15, 2026 · 03:00 PM",
    firedAt: "2026-06-15T10:00:00.000Z",
  };
}

describe("notificationHistory", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns empty array when storage is empty or malformed", () => {
    expect(loadNotificationHistory()).toEqual([]);
    window.localStorage.setItem("tally.notification_history.v3", "{bad json");
    expect(loadNotificationHistory()).toEqual([]);
  });

  it("appends unique items at the front and deduplicates by id", () => {
    const first = appendNotificationHistory([], makeItem("1"));
    const second = appendNotificationHistory(first, makeItem("2"));
    const dup = appendNotificationHistory(second, makeItem("1"));

    expect(second.map((i) => i.id)).toEqual(["2", "1"]);
    expect(dup).toBe(second);
    expect(loadNotificationHistory().map((i) => i.id)).toEqual(["2", "1"]);

    const sameEventDifferentId = appendNotificationHistory(second, {
      ...makeItem("1"),
      id: "due-1",
    });
    expect(sameEventDifferentId).toBe(second);
  });

  it("caps stored history at 200 items and clears cleanly", () => {
    const many = Array.from({ length: 210 }, (_, idx) => makeItem(String(idx)));
    saveNotificationHistory(many);
    expect(loadNotificationHistory()).toHaveLength(200);

    const cleared = clearNotificationHistory();
    expect(cleared).toEqual([]);
    expect(loadNotificationHistory()).toEqual([]);
  });
});
