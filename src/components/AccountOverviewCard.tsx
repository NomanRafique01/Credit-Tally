import { computeDonutRing } from "../lib/dashboardFormatters";
import { ChevronRightIcon, ReportsIcon } from "./Icons";

type AccountOverviewCardProps = {
  activeAccounts: number;
  inactiveAccounts: number;
  onViewAll: () => void;
};

export function AccountOverviewCard({
  activeAccounts,
  inactiveAccounts,
  onViewAll,
}: AccountOverviewCardProps) {
  const total = activeAccounts + inactiveAccounts;
  const radius = 62;
  const { percentage, circumference, dashOffset } = computeDonutRing(activeAccounts, total, radius);

  return (
    <section className="dashboard-card" aria-labelledby="account-overview-title">
      <div className="dashboard-card-header">
        <div className="dashboard-card-title-group">
          <span className="dashboard-card-icon" aria-hidden="true">
            <ReportsIcon />
          </span>
          <h2 id="account-overview-title">Account Overview</h2>
        </div>
        <button type="button" className="text-link-btn" onClick={onViewAll}>
          <span>View All</span>
          <ChevronRightIcon />
        </button>
      </div>

      <div className="overview-body">
        <div className="donut-wrap">
          <svg
            viewBox="0 0 160 160"
            width="160"
            height="160"
            role="img"
            aria-label={`${percentage}% Active accounts`}
          >
            <circle cx="80" cy="80" r={radius} fill="none" stroke="var(--color-border)" strokeWidth="16" />
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="var(--color-cobalt-end)"
              strokeWidth="16"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 80 80)"
            />
          </svg>
          <div className="donut-center">
            <strong>{percentage}%</strong>
            <span>Active</span>
          </div>
        </div>

        <dl className="overview-legend">
          <div className="legend-row">
            <dt>
              <span className="legend-dot legend-dot-active" aria-hidden="true" />
              Active
            </dt>
            <dd>{activeAccounts}</dd>
          </div>
          <div className="legend-row">
            <dt>
              <span className="legend-dot legend-dot-inactive" aria-hidden="true" />
              Inactive
            </dt>
            <dd>{inactiveAccounts}</dd>
          </div>
          <div className="legend-row legend-row-total">
            <dt>Total</dt>
            <dd>{total}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
