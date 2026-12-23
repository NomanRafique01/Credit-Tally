import { formatReminderMessage, type UpcomingRenewalSummary } from "../lib/dashboardFormatters";
import { ChevronRightIcon, RemindersIcon } from "./Icons";

type ReminderCalloutProps = {
  upcoming: UpcomingRenewalSummary | null;
  onViewDetails: () => void;
};

export function ReminderCallout({ upcoming, onViewDetails }: ReminderCalloutProps) {
  return (
    <section className="reminder-callout" aria-labelledby="reminder-callout-title">
      <div className="reminder-callout-left">
        <span className="reminder-callout-icon" aria-hidden="true">
          <RemindersIcon />
        </span>
        <div>
          <h2 id="reminder-callout-title" className="reminder-callout-title">
            Upcoming Renewal Reminder
          </h2>
          <p className="reminder-callout-copy">{formatReminderMessage(upcoming)}</p>
        </div>
      </div>

      <button type="button" className="callout-action-btn" onClick={onViewDetails}>
        <span>{upcoming ? "View Details" : "Add Account"}</span>
        <ChevronRightIcon />
      </button>
    </section>
  );
}
