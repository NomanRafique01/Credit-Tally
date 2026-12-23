import type { SVGProps } from "react";

type PlatformIconProps = SVGProps<SVGSVGElement> & {
  platform: string;
};

export function PlatformIcon({ platform, width = 14, height = 14, ...props }: PlatformIconProps) {
  const key = platform.trim().toLowerCase();

  switch (key) {
    case "antigravity":
      return (
        <svg
          viewBox="0 0 24 24"
          width={width}
          height={height}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          {...props}
        >
          <path d="M12 3.5L5 19.5l4-2 3-7 3 7 4 2z" />
          <path d="M4.5 13.5c3.5-2.5 11.5-2.5 15 0" />
        </svg>
      );

    case "cursor":
      return (
        <svg
          viewBox="0 0 24 24"
          width={width}
          height={height}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          {...props}
        >
          <polygon points="12 3 20 7.5 20 16.5 12 21 4 16.5 4 7.5 12 3" />
          <polyline points="4 7.5 12 12 20 7.5" />
          <line x1="12" y1="12" x2="12" y2="21" />
        </svg>
      );

    case "muse":
      return (
        <svg
          viewBox="0 0 24 24"
          width={width}
          height={height}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          {...props}
        >
          <path d="M4 17V7l4.5 6L12 8.5 15.5 13 20 7v10" />
          <circle cx="12" cy="4.5" r="1" fill="currentColor" />
        </svg>
      );

    case "codex":
      return (
        <svg
          viewBox="0 0 24 24"
          width={width}
          height={height}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          {...props}
        >
          <circle cx="12" cy="12" r="8.5" />
          <path d="M9.5 8.5L6.5 12l3 3.5" />
          <path d="M14.5 8.5l3 3.5-3 3.5" />
          <line x1="13" y1="8" x2="11" y2="16" />
        </svg>
      );

    case "kiro":
      return (
        <svg
          viewBox="0 0 24 24"
          width={width}
          height={height}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          {...props}
        >
          <path d="M6.5 4.5v15" />
          <path d="M17.5 4.5L9.5 12l8 7.5" />
          <circle cx="17.5" cy="12" r="1.25" fill="currentColor" />
        </svg>
      );

    case "claude code":
      return (
        <svg
          viewBox="0 0 24 24"
          width={width}
          height={height}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          {...props}
        >
          <line x1="12" y1="3.5" x2="12" y2="20.5" />
          <line x1="3.5" y1="12" x2="20.5" y2="12" />
          <line x1="6" y1="6" x2="18" y2="18" />
          <line x1="18" y1="6" x2="6" y2="18" />
        </svg>
      );

    case "copilot":
      return (
        <svg
          viewBox="0 0 24 24"
          width={width}
          height={height}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          {...props}
        >
          <path d="M4 13a8 8 0 0 1 16 0v2.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 15.5z" />
          <rect x="6.5" y="10.5" width="4.5" height="4.5" rx="1.25" />
          <rect x="13" y="10.5" width="4.5" height="4.5" rx="1.25" />
          <line x1="11" y1="12.75" x2="13" y2="12.75" />
        </svg>
      );

    default:
      return (
        <svg
          viewBox="0 0 24 24"
          width={width}
          height={height}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          {...props}
        >
          <rect x="4.5" y="4.5" width="15" height="15" rx="4" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
      );
  }
}
