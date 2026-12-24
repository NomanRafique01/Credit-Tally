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

export function BrandLogoIcon(props: IconProps) {
  return (
    <svg {...baseProps} width={24} height={24} {...props}>
      <rect x="4" y="13" width="3.5" height="7" rx="0.75" />
      <rect x="10.25" y="9" width="3.5" height="11" rx="0.75" />
      <rect x="16.5" y="5" width="3.5" height="15" rx="0.75" />
      <path d="M4 10.5L10.5 5.5L14 8L20 3" />
    </svg>
  );
}

export function DashboardIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M3.5 10.5L12 3.5l8.5 7v9.5a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z" />
    </svg>
  );
}

export function AccountsIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <line x1="3" y1="9.5" x2="21" y2="9.5" />
      <line x1="7" y1="14.5" x2="11" y2="14.5" />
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

export function RemindersIcon(props: IconProps) {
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

export function ReportsIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <line x1="5" y1="19.5" x2="19" y2="19.5" />
      <rect x="5.5" y="12.5" width="3" height="7" rx="0.5" />
      <rect x="10.5" y="8" width="3" height="11.5" rx="0.5" />
      <rect x="15.5" y="4.5" width="3" height="15" rx="0.5" />
    </svg>
  );
}

export function AccountStateIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="12" cy="12" r="8.5" strokeDasharray="40 14" transform="rotate(-90 12 12)" />
      <circle cx="12" cy="12" r="2.75" />
    </svg>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function AboutIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <line x1="12" y1="11" x2="12" y2="16" />
      <circle cx="12" cy="8" r="0.5" fill="currentColor" />
    </svg>
  );
}

export function HelpIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.5 9.25a2.5 2.5 0 0 1 4.75.75c0 1.5-2.25 2-2.25 3.25" />
      <circle cx="12" cy="16.25" r="0.5" fill="currentColor" />
    </svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <svg {...baseProps} width={18} height={18} {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <line x1="16" y1="16" x2="20" y2="20" />
    </svg>
  );
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <svg {...baseProps} width={16} height={16} {...props}>
      <polyline points="15 6 9 12 15 18" />
    </svg>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <svg {...baseProps} width={16} height={16} {...props}>
      <polyline points="9 6 15 12 9 18" />
    </svg>
  );
}

export function StarIcon({ filled = false, ...props }: IconProps & { filled?: boolean }) {
  return (
    <svg
      {...baseProps}
      width={16}
      height={16}
      fill={filled ? "currentColor" : "none"}
      {...props}
    >
      <polygon points="12 2.5 14.9 8.4 21.4 9.3 16.7 13.9 17.8 20.4 12 17.3 6.2 20.4 7.3 13.9 2.6 9.3 9.1 8.4 12 2.5" />
    </svg>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <svg {...baseProps} width={16} height={16} {...props}>
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

export function VolumeIcon(props: IconProps) {
  return (
    <svg {...baseProps} width={18} height={18} {...props}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 6a9 9 0 0 1 0 12" />
    </svg>
  );
}

export function NavigationIcon({ item, ...props }: IconProps & { item: TallyNavItem }) {
  switch (item) {
    case "Dashboard":
      return <DashboardIcon {...props} />;
    case "Accounts":
      return <ProfilesIcon {...props} />;
    case "Notifications":
      return <RemindersIcon {...props} />;
    case "Calendar":
      return <CalendarIcon {...props} />;
    case "Settings":
      return <SettingsIcon {...props} />;
    case "About":
      return <AboutIcon {...props} />;
    case "Help":
      return <HelpIcon {...props} />;
  }
}
