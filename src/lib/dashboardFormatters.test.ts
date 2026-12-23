import { describe, expect, it } from "vitest";
import { computeDonutRing, formatReminderMessage } from "./dashboardFormatters";

describe("computeDonutRing", () => {
  it("handles zero total without NaN", () => {
    const ring = computeDonutRing(0, 0, 62);
    expect(ring.percentage).toBe(0);
    expect(ring.dashOffset).toBeCloseTo(ring.circumference);
  });

  it("computes partial and full percentages accurately", () => {
    const partial = computeDonutRing(3, 4, 62);
    expect(partial.percentage).toBe(75);
    expect(partial.dashOffset).toBeCloseTo(partial.circumference * 0.25);

    const full = computeDonutRing(5, 5, 62);
    expect(full.percentage).toBe(100);
    expect(full.dashOffset).toBeCloseTo(0);
  });
});

describe("formatReminderMessage", () => {
  it("renders a helpful empty state when no upcoming renewal exists", () => {
    expect(formatReminderMessage(null)).toContain("No upcoming renewals scheduled yet");
  });

  it("formats singular and plural day counts cleanly", () => {
    expect(
      formatReminderMessage({
        accountName: "GraphFlow",
        daysUntilRenewal: 1,
        renewalDateLabel: "Jun 25, 2025",
      }),
    ).toBe("GraphFlow will renew in 1 day (Jun 25, 2025)");

    expect(
      formatReminderMessage({
        accountName: "GraphFlow",
        daysUntilRenewal: 18,
        renewalDateLabel: "Jun 25, 2025",
      }),
    ).toBe("GraphFlow will renew in 18 days (Jun 25, 2025)");
  });

  it("handles due-today or overdue renewals", () => {
    expect(
      formatReminderMessage({
        accountName: "Cursor",
        daysUntilRenewal: 0,
        renewalDateLabel: "Jul 05, 2025",
      }),
    ).toBe("Cursor is due for renewal (Jul 05, 2025)");
  });
});
