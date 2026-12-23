import type { SVGProps } from "react";
import type { TallyNavItem } from "../lib/appMetadata";

type IconProps = SVGProps<SVGSVGElement>;

const baseProps: IconProps = {
  viewBox: "0 0 24 24",
  width: 20,
  height: 20,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

export function DashboardIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1" />
    </svg>
  );
}

export function ProfilesIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 19.5c0-3.25 3.13-5.5 7-5.5s7 2.25 7 5.5" />
    </svg>
  );
}

export function NotificationsIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M6 10a6 6 0 1 1 12 0c0 4.5 2 6 2 6H4s2-1.5 2-6" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </svg>
  );
}

export function CalendarIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
      <line x1="3.5" y1="9.5" x2="20.5" y2="9.5" />
      <line x1="8" y1="3" x2="8" y2="6.5" />
      <line x1="16" y1="3" x2="16" y2="6.5" />
    </svg>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2M12 18.5v2M4.64 7.75l1.73 1M17.63 15.25l1.73 1M4.64 16.25l1.73-1M17.63 8.75l1.73-1" />
    </svg>
  );
}

export function NavigationIcon({ item, ...props }: IconProps & { item: TallyNavItem }) {
  switch (item) {
    case "Dashboard":
      return <DashboardIcon {...props} />;
    case "Profiles":
      return <ProfilesIcon {...props} />;
    case "Notifications":
      return <NotificationsIcon {...props} />;
    case "Calendar":
      return <CalendarIcon {...props} />;
    case "Settings":
      return <SettingsIcon {...props} />;
  }
}
