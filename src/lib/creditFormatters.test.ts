import { describe, expect, it } from "vitest";
import {
  classifyCreditHealth,
  computeRemainingCredit,
  formatRenewalCountdown,
} from "./creditFormatters";

describe("computeRemainingCredit", () => {
  it("handles zero or invalid limits safely", () => {
    expect(computeRemainingCredit(0, 10)).toEqual({
      remaining: 0,
      usedPercent: 0,
      remainingPercent: 0,
    });
    expect(computeRemainingCredit(-5, 2)).toEqual({
      remaining: 0,
      usedPercent: 0,
      remainingPercent: 0,
    });
  });

  it("computes remaining balance and percentages accurately", () => {
    expect(computeRemainingCredit(100, 25)).toEqual({
      remaining: 75,
      usedPercent: 25,
      remainingPercent: 75,
    });
  });

  it("clamps over-limit usage at zero remaining and 100% used", () => {
    expect(computeRemainingCredit(50, 75)).toEqual({
      remaining: 0,
      usedPercent: 100,
      remainingPercent: 0,
    });
  });
});

describe("formatRenewalCountdown", () => {
  const now = new Date("2026-06-10T12:00:00.000Z");

  it("handles null and invalid timestamps", () => {
    expect(formatRenewalCountdown(null, now)).toBe("No reset scheduled");
    expect(formatRenewalCountdown("not-a-date", now)).toBe("Invalid reset date");
  });

  it("formats overdue, due now, minutes, hours, and days", () => {
    expect(formatRenewalCountdown("2026-06-10T11:59:00.000Z", now)).toBe("Overdue");
    expect(formatRenewalCountdown("2026-06-10T12:00:00.000Z", now)).toBe("Due now");
    expect(formatRenewalCountdown("2026-06-10T12:30:00.000Z", now)).toBe("In 30m");
    expect(formatRenewalCountdown("2026-06-10T16:00:00.000Z", now)).toBe("In 4h");
    expect(formatRenewalCountdown("2026-06-11T12:00:00.000Z", now)).toBe("In 1 day");
    expect(formatRenewalCountdown("2026-06-22T12:00:00.000Z", now)).toBe("In 12 days");
  });
});

describe("classifyCreditHealth", () => {
  it("classifies overdue and exhausted as overdue", () => {
    expect(
      classifyCreditHealth({ total_limit: 100, used_amount: 20, status: "overdue" }),
    ).toBe("overdue");
    expect(
      classifyCreditHealth({ total_limit: 100, used_amount: 100, status: "exhausted" }),
    ).toBe("overdue");
  });

  it("classifies upcoming or >=80% usage as warning", () => {
    expect(
      classifyCreditHealth({ total_limit: 100, used_amount: 10, status: "upcoming" }),
    ).toBe("warning");
    expect(
      classifyCreditHealth({ total_limit: 100, used_amount: 80, status: "ok" }),
    ).toBe("warning");
  });

  it("classifies healthy entries as ok", () => {
    expect(
      classifyCreditHealth({ total_limit: 100, used_amount: 40, status: "ok" }),
    ).toBe("ok");
  });
});
