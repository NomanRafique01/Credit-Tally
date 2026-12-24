import { describe, expect, it } from "vitest";
import {
  DEFAULT_NOTIFICATION_TONE,
  isValidNotificationToneId,
  NOTIFICATION_TONES,
} from "./notificationTones";

describe("notificationTones", () => {
  it("defines 5 unique professional tones with valid default", () => {
    expect(NOTIFICATION_TONES).toHaveLength(5);
    const ids = new Set(NOTIFICATION_TONES.map((t) => t.id));
    expect(ids.size).toBe(5);
    expect(isValidNotificationToneId(DEFAULT_NOTIFICATION_TONE)).toBe(true);
  });

  it("rejects unknown tone identifiers", () => {
    expect(isValidNotificationToneId("unknown-tone")).toBe(false);
    expect(isValidNotificationToneId(null)).toBe(false);
    expect(isValidNotificationToneId("nordic-bell")).toBe(true);
  });
});
