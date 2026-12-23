import { describe, expect, it } from "vitest";
import { TALLY_APP_NAME, TALLY_NAVIGATION } from "./appMetadata";

describe("TALLY foundation metadata", () => {
  it("keeps the product identity and primary navigation stable", () => {
    expect(TALLY_APP_NAME).toBe("TALLY");
    expect(TALLY_NAVIGATION).toEqual(["Dashboard", "Profiles", "Notifications", "Calendar", "Settings"]);
  });
});
