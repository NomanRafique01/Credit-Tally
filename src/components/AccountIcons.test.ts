import { describe, expect, it } from "vitest";
import { ACCOUNT_ICONS } from "./AccountIcons";

describe("ACCOUNT_ICONS", () => {
  it("provides exactly 30 unique account icons", () => {
    expect(ACCOUNT_ICONS).toHaveLength(30);

    const ids = new Set(ACCOUNT_ICONS.map((icon) => icon.id));
    const labels = new Set(ACCOUNT_ICONS.map((icon) => icon.label));
    expect(ids.size).toBe(30);
    expect(labels.size).toBe(30);
  });
});
