import { CalendarIcon } from "./Icons";
import { PlatformIcon } from "./PlatformIcon";

export type RenewalTimelineItem = {
  id: string;
  profileId?: number;
  accountName: string;
  platform: string;
  dateLabel: string;
  countdownLabel: string;
  statusLabel: string;
  state: "upcoming" | "completed" | "overdue";
  progressPct?: number;
};

type RenewalTimelineCardProps = {
  items: RenewalTimelineItem[];
  onDismissOverdue?: (item: RenewalTimelineItem) => void;
};

export function RenewalTimelineCard({ items, onDismissOverdue }: RenewalTimelineCardProps) {
  return (
    <section className="dashboard-card renewal-timeline-card" aria-labelledby="renewal-timeline-title">
      <div className="dashboard-card-header">
        <div className="dashboard-card-title-group">
          <span className="dashboard-card-icon" aria-hidden="true">
            <CalendarIcon />
          </span>
          <h2 id="renewal-timeline-title">Renewal Timeline</h2>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="dashboard-empty-state">
          <span className="dashboard-empty-icon" aria-hidden="true">
            <CalendarIcon />
          </span>
          <strong className="dashboard-empty-title">No renewal events yet</strong>
          <p className="dashboard-empty-copy">Upcoming and completed resets will appear here.</p>
        </div>
      ) : (
        <ul className="timeline-list">
          {items.map((item) => {
            const pct = Math.max(0, Math.min(100, item.progressPct ?? (item.state === "upcoming" ? 0 : 100)));
            return (
              <li key={item.id} className="timeline-item">
                <span className={`timeline-platform-badge timeline-node-${item.state}`} aria-hidden="true">
                  <PlatformIcon platform={item.platform} width={15} height={15} />
                </span>
                <div className="timeline-content">
                  <div className="timeline-title-row">
                    <strong>{item.accountName}</strong>
                    <span className="timeline-platform-tag">{item.platform}</span>
                  </div>
                  <span className="timeline-date-row">{item.dateLabel}</span>
                  <div className="timeline-progress-track" aria-hidden="true">
                    <div
                      className={`timeline-progress-fill timeline-progress-${item.state}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
                <div className="timeline-item-actions">
                  <span className={`timeline-pill timeline-pill-${item.state}`}>{item.statusLabel}</span>
                  {item.state === "overdue" && onDismissOverdue ? (
                    <button
                      type="button"
                      className="timeline-dismiss-btn"
                      aria-label={`Remove ${item.platform} from ${item.accountName}`}
                      title={`Remove ${item.platform}`}
                      onClick={() => onDismissOverdue(item)}
                    >
                      ×
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
