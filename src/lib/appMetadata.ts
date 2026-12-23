export const TALLY_APP_NAME = "Credit Tally";

export const TALLY_NAVIGATION = [
  "Dashboard",
  "Accounts",
  "Profiles",
  "Reminders",
  "Calendar",
  "Reports",
  "Settings",
] as const;

export const TALLY_FOOTER_NAVIGATION = ["About", "Help"] as const;

export type TallyNavItem = (typeof TALLY_NAVIGATION)[number] | (typeof TALLY_FOOTER_NAVIGATION)[number];
