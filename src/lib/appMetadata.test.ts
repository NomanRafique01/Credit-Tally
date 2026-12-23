import { describe, expect, it } from "vitest";
import { NavigationIcon } from "../components/Icons";
import { TALLY_APP_NAME, TALLY_NAVIGATION } from "./appMetadata";

describe("TALLY foundation metadata", () => {
  it("keeps the product identity and primary navigation stable", () => {
    expect(TALLY_APP_NAME).toBe("Credit Tally");
    expect(TALLY_NAVIGATION).toEqual(["Dashboard", "Profiles", "Notifications", "Calendar", "Settings"]);
  });

  it("provides a dedicated SVG icon for every primary navigation item", () => {
    for (const item of TALLY_NAVIGATION) {
      const element = NavigationIcon({ item });
      expect(element).toBeTruthy();
    }
  });
});
