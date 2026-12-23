import { describe, expect, it } from "vitest";
import { NavigationIcon } from "../components/Icons";
import { TALLY_APP_NAME, TALLY_FOOTER_NAVIGATION, TALLY_NAVIGATION } from "./appMetadata";

describe("Credit Tally foundation metadata", () => {
  it("keeps the product identity and primary navigation stable", () => {
    expect(TALLY_APP_NAME).toBe("Credit Tally");
    expect(TALLY_NAVIGATION).toEqual([
      "Dashboard",
      "Accounts",
      "Profiles",
      "Reminders",
      "Calendar",
      "Reports",
      "Settings",
    ]);
    expect(TALLY_FOOTER_NAVIGATION).toEqual(["About", "Help"]);
  });

  it("provides a dedicated SVG icon for every primary and footer navigation item", () => {
    for (const item of [...TALLY_NAVIGATION, ...TALLY_FOOTER_NAVIGATION]) {
      const element = NavigationIcon({ item });
      expect(element).toBeTruthy();
    }
  });
});
