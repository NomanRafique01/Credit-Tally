import type { ReactNode, SVGProps } from "react";

export type AccountIconDefinition = {
  id: string;
  label: string;
  render: () => ReactNode;
};

// eslint-disable-next-line react-refresh/only-export-components
export const ACCOUNT_ICONS: readonly AccountIconDefinition[] = [
  {
    id: "person",
    label: "Person",
    render: () => (
      <>
        <circle cx="12" cy="7.5" r="3.5" />
        <path d="M5 20c0-3.5 3.1-6 7-6s7 2.5 7 6" />
      </>
    ),
  },
  {
    id: "people",
    label: "People & Family",
    render: () => (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
        <circle cx="16.5" cy="9" r="2.25" />
        <path d="M16.5 14c2.25 0 4 1.5 4 4" />
      </>
    ),
  },
  {
    id: "briefcase",
    label: "Work & Office",
    render: () => (
      <>
        <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
        <path d="M9 7.5V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2" />
        <line x1="3.5" y1="12.5" x2="20.5" y2="12.5" />
      </>
    ),
  },
  {
    id: "home",
    label: "House",
    render: () => (
      <>
        <path d="M3.5 10.5L12 3.5l8.5 7v9a1.5 1.5 0 0 1-1.5 1.5h-14A1.5 1.5 0 0 1 3.5 19.5z" />
        <path d="M9.5 21v-6h5v6" />
      </>
    ),
  },
  {
    id: "building",
    label: "Building",
    render: () => (
      <>
        <rect x="5" y="3.5" width="14" height="17" rx="1.5" />
        <line x1="9" y1="7.5" x2="10.5" y2="7.5" />
        <line x1="13.5" y1="7.5" x2="15" y2="7.5" />
        <line x1="9" y1="11.5" x2="10.5" y2="11.5" />
        <line x1="13.5" y1="11.5" x2="15" y2="11.5" />
        <path d="M10 20.5v-4.5h4v4.5" />
      </>
    ),
  },
  {
    id: "store",
    label: "Shop & Store",
    render: () => (
      <>
        <path d="M4 9l1.5-4.5h13L20 9" />
        <path d="M4 9a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0" />
        <path d="M5.5 11.5v8h13v-8" />
        <path d="M10 19.5v-4.5h4v4.5" />
      </>
    ),
  },
  {
    id: "car",
    label: "Car",
    render: () => (
      <>
        <path d="M5 11l2-4.5h10l2 4.5" />
        <rect x="3.5" y="11" width="17" height="6" rx="1.5" />
        <circle cx="7.5" cy="17" r="1.75" />
        <circle cx="16.5" cy="17" r="1.75" />
        <line x1="6.5" y1="13.5" x2="8.5" y2="13.5" />
        <line x1="15.5" y1="13.5" x2="17.5" y2="13.5" />
      </>
    ),
  },
  {
    id: "plane",
    label: "Airplane",
    render: () => (
      <path d="M21 16v-2l-7.5-4.5V4.5a1.5 1.5 0 0 0-3 0v5L3 14v2l7.5-2.25v4.5L8.5 20v1.5l3.5-1 3.5 1V20l-2-1.75v-4.5z" />
    ),
  },
  {
    id: "train",
    label: "Train",
    render: () => (
      <>
        <rect x="6" y="4" width="12" height="13" rx="3" />
        <line x1="6" y1="11" x2="18" y2="11" />
        <circle cx="9" cy="14" r="1" fill="currentColor" />
        <circle cx="15" cy="14" r="1" fill="currentColor" />
        <path d="M8 17l-2.5 3.5M16 17l2.5 3.5M9 20h6" />
      </>
    ),
  },
  {
    id: "bike",
    label: "Bicycle",
    render: () => (
      <>
        <circle cx="6.5" cy="16.5" r="3.5" />
        <circle cx="17.5" cy="16.5" r="3.5" />
        <path d="M6.5 16.5l4-7h4l3 7M10.5 9.5l2 7h5M13.5 7h2.5" />
      </>
    ),
  },
  {
    id: "ship",
    label: "Ship",
    render: () => (
      <>
        <path d="M5 13l7-3 7 3-1.5 5H6.5z" />
        <path d="M7.5 11.5V6.5h9v5" />
        <line x1="12" y1="4" x2="12" y2="6.5" />
        <path d="M3.5 20c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 3.5 0" />
      </>
    ),
  },
  {
    id: "laptop",
    label: "Laptop",
    render: () => (
      <>
        <rect x="4.5" y="5" width="15" height="10.5" rx="1.5" />
        <path d="M2.5 18.5h19l-1.5-3H4z" />
      </>
    ),
  },
  {
    id: "phone",
    label: "Phone",
    render: () => (
      <>
        <rect x="7" y="3" width="10" height="18" rx="2" />
        <line x1="10.5" y1="6" x2="13.5" y2="6" />
        <circle cx="12" cy="17.75" r="0.75" fill="currentColor" />
      </>
    ),
  },
  {
    id: "desktop",
    label: "Desktop",
    render: () => (
      <>
        <rect x="3" y="4.5" width="18" height="12" rx="1.5" />
        <line x1="12" y1="16.5" x2="12" y2="19.5" />
        <line x1="8" y1="19.5" x2="16" y2="19.5" />
      </>
    ),
  },
  {
    id: "tv",
    label: "Television",
    render: () => (
      <>
        <rect x="3.5" y="6.5" width="17" height="12" rx="2" />
        <polyline points="8.5 3.5 12 6.5 15.5 3.5" />
      </>
    ),
  },
  {
    id: "camera",
    label: "Camera",
    render: () => (
      <>
        <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.75l1.25-2h5l1.25 2h2.75A1.5 1.5 0 0 1 20 8.5v9A1.5 1.5 0 0 1 18.5 19h-13A1.5 1.5 0 0 1 4 17.5z" />
        <circle cx="12" cy="13" r="3.25" />
      </>
    ),
  },
  {
    id: "headphones",
    label: "Headphones",
    render: () => (
      <>
        <path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2" />
        <rect x="3.5" y="13.5" width="3.5" height="6" rx="1.5" />
        <rect x="17" y="13.5" width="3.5" height="6" rx="1.5" />
      </>
    ),
  },
  {
    id: "watch",
    label: "Watch",
    render: () => (
      <>
        <rect x="7" y="6.5" width="10" height="11" rx="2.5" />
        <path d="M9.5 6.5V3.5h5v3M9.5 17.5v3h5v-3" />
        <polyline points="12 9.5 12 12 14 13" />
      </>
    ),
  },
  {
    id: "coffee",
    label: "Coffee",
    render: () => (
      <>
        <path d="M4.5 9h11v6.5a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4z" />
        <path d="M15.5 10h2a2.5 2.5 0 0 1 0 5h-2" />
        <line x1="7.5" y1="4.5" x2="7.5" y2="6.5" />
        <line x1="11.5" y1="4.5" x2="11.5" y2="6.5" />
      </>
    ),
  },
  {
    id: "utensils",
    label: "Dining",
    render: () => (
      <>
        <path d="M6.5 4v6a2.5 2.5 0 0 0 5 0V4M9 4v16" />
        <path d="M16 4v16M16 4c2 0 3 2 3 4.5S18 13 16 13" />
      </>
    ),
  },
  {
    id: "shopping-bag",
    label: "Shopping Bag",
    render: () => (
      <>
        <path d="M5.5 8.5h13l1 11.5h-15z" />
        <path d="M9 8.5V6.5a3 3 0 0 1 6 0v2" />
      </>
    ),
  },
  {
    id: "cart",
    label: "Shopping Cart",
    render: () => (
      <>
        <path d="M3.5 5h2.5l2 9.5h10l2-6.5H7" />
        <circle cx="9.5" cy="18.5" r="1.5" />
        <circle cx="16.5" cy="18.5" r="1.5" />
      </>
    ),
  },
  {
    id: "credit-card",
    label: "Credit Card",
    render: () => (
      <>
        <rect x="3" y="5.5" width="18" height="13" rx="2" />
        <line x1="3" y1="10" x2="21" y2="10" />
        <line x1="6.5" y1="14.75" x2="10.5" y2="14.75" />
      </>
    ),
  },
  {
    id: "wallet",
    label: "Wallet",
    render: () => (
      <>
        <path d="M4 7.5A2 2 0 0 1 6 5.5h12.5v3H6a2 2 0 0 1-2-2z" />
        <path d="M4 7.5v10a2 2 0 0 0 2 2h14v-11H6" />
        <circle cx="16.5" cy="14" r="1" fill="currentColor" />
      </>
    ),
  },
  {
    id: "bank",
    label: "Bank",
    render: () => (
      <>
        <polygon points="12 3.5 3.5 8 20.5 8 12 3.5" />
        <line x1="6" y1="10" x2="6" y2="17" />
        <line x1="10" y1="10" x2="10" y2="17" />
        <line x1="14" y1="10" x2="14" y2="17" />
        <line x1="18" y1="10" x2="18" y2="17" />
        <line x1="3.5" y1="19.5" x2="20.5" y2="19.5" />
      </>
    ),
  },
  {
    id: "heart",
    label: "Health",
    render: () => (
      <path d="M12 20s-7.5-4.75-7.5-10a4.25 4.25 0 0 1 7.5-2.75A4.25 4.25 0 0 1 19.5 10c0 5.25-7.5 10-7.5 10z" />
    ),
  },
  {
    id: "graduation",
    label: "School",
    render: () => (
      <>
        <polygon points="12 4.5 3 9 12 13.5 21 9 12 4.5" />
        <path d="M7 11.5v5c0 1.5 2.25 2.75 5 2.75s5-1.25 5-2.75v-5" />
        <line x1="20" y1="9.5" x2="20" y2="15" />
      </>
    ),
  },
  {
    id: "book",
    label: "Book",
    render: () => (
      <>
        <path d="M4.5 5.5A2 2 0 0 1 6.5 3.5H19.5v16H6.5a2 2 0 0 0-2 2z" />
        <path d="M4.5 17.5A2 2 0 0 1 6.5 15.5h13" />
      </>
    ),
  },
  {
    id: "music",
    label: "Music",
    render: () => (
      <>
        <path d="M9 17.5V6l10-2v11.5" />
        <circle cx="6.75" cy="17.5" r="2.25" />
        <circle cx="16.75" cy="15.5" r="2.25" />
      </>
    ),
  },
  {
    id: "sun",
    label: "Outdoors",
    render: () => (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.5 1.5M16.5 16.5L18 18M18 6l-1.5 1.5M7.5 16.5L6 18" />
      </>
    ),
  },
];

const ICON_MAP = new Map<string, AccountIconDefinition>(ACCOUNT_ICONS.map((icon) => [icon.id, icon]));

type AccountIconProps = SVGProps<SVGSVGElement> & {
  name?: string | null;
};

export function AccountIcon({ name, width = 20, height = 20, ...props }: AccountIconProps) {
  const def = (name ? ICON_MAP.get(name) : undefined) ?? ACCOUNT_ICONS[0];
  return (
    <svg
      viewBox="0 0 24 24"
      width={width}
      height={height}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {def.render()}
    </svg>
  );
}
