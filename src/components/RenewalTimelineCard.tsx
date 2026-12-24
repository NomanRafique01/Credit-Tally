import { CalendarIcon, ChevronRightIcon } from "./Icons";
import { PlatformIcon } from "./PlatformIcon";

export type RenewalTimelineItem = {
  id: string;
  accountName: string;
  platform: string;
  dateLabel: string;
  countdownLabel: string;
  statusLabel: string;
  state: "upcoming" | "completed" | "overdue";
};

type RenewalTimelineCardProps = {
  items: RenewalTimelineItem[];
  onViewCalendar: () => void;
};

export function RenewalTimelineCard({ items, onViewCalendar }: RenewalTimelineCardProps) {
  return (
    <section className="dashboard-card renewal-timeline-card" aria-labelledby="renewal-timeline-title">
      <div className="dashboard-card-header">
        <div className="dashboard-card-title-group">
          <span className="dashboard-card-icon" aria-hidden="true">
            <CalendarIcon />
          </span>
          <h2 id="renewal-timeline-title">Renewal Timeline</h2>
        </div>
        <button type="button" className="text-link-btn" onClick={onViewCalendar}>
          <span>View Calendar</span>
          <ChevronRightIcon />
        </button>
      </div>

      {items.length === 0 ? (
        <div className="dashboard-empty-state">
          <span className="dashboard-empty-icon" aria-hidden="true">
            <CalendarIcon />
          </span>
          <strong className="dashboard-empty-title">No renewal events yet</strong>
          <p className="dashboard-empty-copy">
            Upcoming and completed resets will appear here.
          </p>
        </div>
      ) : (
        <ul className="timeline-list">
          {items.map((item) => (
            <li key={item.id} className="timeline-item">
              <span
                className={`timeline-platform-badge timeline-node-${item.state}`}
                aria-hidden="true"
              >
                <PlatformIcon platform={item.platform} width={15} height={15} />
              </span>
              <div className="timeline-content">
                <div className="timeline-title-row">
                  <strong>{item.accountName}</strong>
                  <span className="timeline-platform-tag">{item.platform}</span>
                </div>
                <span className="timeline-date-row">
                  {item.dateLabel}
                </span>
              </div>
              <span className={`timeline-pill timeline-pill-${item.state}`}>{item.statusLabel}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
