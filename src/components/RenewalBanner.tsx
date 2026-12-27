import { useEffect, useState } from "react";
import { PlatformIcon } from "./PlatformIcon";

export interface RenewalBannerItem {
  id: string;
  accountName: string;
  platformName: string;
  renewalDate?: string;
  notificationId?: number;
}

interface RenewalBannerStackProps {
  items: RenewalBannerItem[];
  durationMs: number;
  onView: (item: RenewalBannerItem) => void;
  onDismiss: (item: RenewalBannerItem) => void;
}

export function RenewalBannerCard({
  item,
  durationMs,
  onView,
  onDismiss,
}: {
  item: RenewalBannerItem;
  durationMs: number;
  onView: (item: RenewalBannerItem) => void;
  onDismiss: (item: RenewalBannerItem) => void;
}) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => onDismiss(item), durationMs);
    return () => window.clearTimeout(timer);
  }, [durationMs, item, onDismiss, paused]);

  return (
    <div
      className="renewal-banner"
      role="status"
      aria-live="polite"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="renewal-banner-icon" aria-hidden="true">
        <PlatformIcon platform={item.platformName} width={18} height={18} />
      </div>

      <div className="renewal-banner-copy">
        <p className="renewal-banner-title">
          <strong>{item.accountName}</strong>
          <span className="renewal-banner-sep" aria-hidden="true">
            ·
          </span>
          <span>{item.platformName}</span>
        </p>
        <p className="renewal-banner-detail">
          {item.renewalDate ? `Credits renewed · ${item.renewalDate}` : "Credits renewed"}
        </p>
      </div>

      <div className="renewal-banner-actions">
        <button type="button" className="renewal-banner-view" onClick={() => onView(item)}>
          View
        </button>
        <button
          type="button"
          className="renewal-banner-close"
          aria-label={`Dismiss ${item.accountName} ${item.platformName} renewal notice`}
          onClick={() => onDismiss(item)}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <line
              x1="2"
              y1="2"
              x2="10"
              y2="10"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="10"
              y1="2"
              x2="2"
              y2="10"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}

export function RenewalBannerStack({ items, durationMs, onView, onDismiss }: RenewalBannerStackProps) {
  const active = items[0];
  if (!active) return null;

  return (
    <div className="renewal-banner-stack" aria-label="Renewal notifications">
      <RenewalBannerCard
        key={active.id}
        item={active}
        durationMs={durationMs}
        onView={onView}
        onDismiss={onDismiss}
      />
    </div>
  );
}
