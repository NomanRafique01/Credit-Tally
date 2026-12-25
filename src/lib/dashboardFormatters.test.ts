import { describe, expect, it } from "vitest";
import { computeAccountStateRing, computeDonutRing, formatReminderMessage } from "./dashboardFormatters";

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

describe("computeAccountStateRing", () => {
  it("splits the ring between pending and renewed accounts", () => {
    const ring = computeAccountStateRing(3, 1, 48);

    expect(ring.total).toBe(4);
    expect(ring.pendingPercentage).toBe(75);
    expect(ring.renewedPercentage).toBe(25);
    expect(ring.pendingSegmentLength).toBeCloseTo(ring.circumference * 0.75);
    expect(ring.renewedSegmentLength).toBeCloseTo(ring.circumference * 0.25);
    expect(ring.renewedSegmentOffset).toBeCloseTo(-ring.circumference * 0.75);
  });

  it("handles no accounts and a single account state", () => {
    const empty = computeAccountStateRing(0, 0, 48);
    expect(empty.total).toBe(0);
    expect(empty.pendingPercentage).toBe(0);
    expect(empty.renewedPercentage).toBe(0);
    expect(empty.pendingSegmentLength).toBe(0);
    expect(empty.renewedSegmentLength).toBe(0);

    const allRenewed = computeAccountStateRing(0, 5, 48);
    expect(allRenewed.pendingPercentage).toBe(0);
    expect(allRenewed.renewedPercentage).toBe(100);
    expect(allRenewed.renewedSegmentLength).toBeCloseTo(allRenewed.circumference);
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
