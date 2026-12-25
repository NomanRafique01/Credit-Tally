import { describe, expect, it } from "vitest";
import {
  dateToTwelveHourTime,
  extractTimeFromNotes,
  formatDateTime12Hr,
  formatTime12Hr,
  formatTwelveHourTime,
  HOURS_12,
  MINUTES_60,
  parseTwelveHourTime,
  to24HourParts,
} from "./timeUtils";

describe("timeUtils", () => {
  it("provides 12 hours (01-12) and 60 minutes (00-59)", () => {
    expect(HOURS_12).toHaveLength(12);
    expect(HOURS_12[0]).toBe("01");
    expect(HOURS_12[11]).toBe("12");
    expect(MINUTES_60).toHaveLength(60);
    expect(MINUTES_60[0]).toBe("00");
    expect(MINUTES_60[59]).toBe("59");
  });

  it("converts 12-hour times to 24-hour parts including noon and midnight", () => {
    expect(to24HourParts("12", "00", "AM")).toEqual({ hours: 0, minutes: 0 });
    expect(to24HourParts("12", "30", "PM")).toEqual({ hours: 12, minutes: 30 });
    expect(to24HourParts("01", "05", "AM")).toEqual({ hours: 1, minutes: 5 });
    expect(to24HourParts("11", "59", "PM")).toEqual({ hours: 23, minutes: 59 });
    expect(to24HourParts("13", "00", "PM")).toBeNull();
  });

  it("parses and extracts 12-hour time from strings and profile notes", () => {
    expect(parseTwelveHourTime("9:05 pm")).toEqual({
      hour: "09",
      minute: "05",
      meridiem: "PM",
    });
    expect(extractTimeFromNotes("Time: 08:45 AM")).toEqual({
      hour: "08",
      minute: "45",
      meridiem: "AM",
    });
    expect(extractTimeFromNotes("")).toBeNull();
    expect(formatTwelveHourTime("8", "5", "AM")).toBe("08:05 AM");
  });

  it("converts Date instances to 12-hour time", () => {
    expect(dateToTwelveHourTime(new Date("2026-12-25T00:15:00"))).toEqual({
      hour: "12",
      minute: "15",
      meridiem: "AM",
    });
    expect(dateToTwelveHourTime(new Date("2026-12-25T15:40:00"))).toEqual({
      hour: "03",
      minute: "40",
      meridiem: "PM",
    });
    expect(formatTime12Hr(new Date("2026-12-25T15:40:00"))).toBe("03:40 PM");
    expect(formatDateTime12Hr(new Date("2026-12-25T15:40:00"))).toContain("03:40 PM");
  });
});
