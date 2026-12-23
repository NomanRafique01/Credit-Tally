import { CalendarIcon, ChevronRightIcon } from "./Icons";

export type RenewalTimelineItem = {
  id: string;
  dateLabel: string;
  title: string;
  statusLabel: string;
  state: "upcoming" | "completed" | "overdue";
};

type RenewalTimelineCardProps = {
  items: RenewalTimelineItem[];
  onViewCalendar: () => void;
};

export function RenewalTimelineCard({ items, onViewCalendar }: RenewalTimelineCardProps) {
  return (
    <section className="dashboard-card" aria-labelledby="renewal-timeline-title">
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
        <div className="timeline-empty">
          <p>No renewal events yet. Upcoming and completed resets will appear here.</p>
        </div>
      ) : (
        <ul className="timeline-list">
          {items.map((item) => (
            <li key={item.id} className="timeline-item">
              <span className={`timeline-node timeline-node-${item.state}`} aria-hidden="true">
                {item.state === "completed" ? (
                  <svg
                    viewBox="0 0 16 16"
                    width="12"
                    height="12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="3.5 8.5 6.5 11.5 12.5 4.5" />
                  </svg>
                ) : (
                  <span className="timeline-dot-inner" />
                )}
              </span>
              <div className="timeline-content">
                <strong>{item.dateLabel}</strong>
                <span>{item.title}</span>
              </div>
              <span className={`timeline-pill timeline-pill-${item.state}`}>{item.statusLabel}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
