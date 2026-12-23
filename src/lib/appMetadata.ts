export const TALLY_APP_NAME = "Credit Tally";

export const TALLY_NAVIGATION = ["Dashboard", "Profiles", "Notifications", "Calendar", "Settings"] as const;

export type TallyNavItem = (typeof TALLY_NAVIGATION)[number];
