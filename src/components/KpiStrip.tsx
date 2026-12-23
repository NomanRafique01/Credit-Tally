import { ChevronRightIcon } from "./Icons";

export type KpiMetrics = {
  totalAccounts: number;
  activeAccounts: number;
  inactiveAccounts: number;
  renewedCredits: number;
};

type KpiStripProps = {
  metrics: KpiMetrics;
  onSelectFilter: (filter: "all" | "active" | "inactive" | "renewed") => void;
};

export function KpiStrip({ metrics, onSelectFilter }: KpiStripProps) {
  return (
    <section className="kpi-strip" aria-label="Account summary metrics">
      <button type="button" className="kpi-card kpi-blue" onClick={() => onSelectFilter("all")}>
        <span className="kpi-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="9.5" cy="8.5" r="3" />
            <path d="M3.5 18.5c0-2.75 2.7-4.5 6-4.5s6 1.75 6 4.5" />
            <circle cx="16.5" cy="9.5" r="2.25" />
            <path d="M16.5 14.5c2.2 0 4 1.25 4 3.5" />
          </svg>
        </span>
        <span className="kpi-body">
          <strong>{metrics.totalAccounts}</strong>
          <span>Total Accounts</span>
        </span>
        <ChevronRightIcon className="kpi-chevron" />
      </button>

      <button type="button" className="kpi-card kpi-green" onClick={() => onSelectFilter("active")}>
        <span className="kpi-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="8.5" />
            <polyline points="8.5 12.25 11 14.75 15.75 9.5" />
          </svg>
        </span>
        <span className="kpi-body">
          <strong>{metrics.activeAccounts}</strong>
          <span>Active Accounts</span>
        </span>
        <ChevronRightIcon className="kpi-chevron" />
      </button>

      <button type="button" className="kpi-card kpi-violet" onClick={() => onSelectFilter("inactive")}>
        <span className="kpi-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="8.5" />
            <line x1="10" y1="9" x2="10" y2="15" />
            <line x1="14" y1="9" x2="14" y2="15" />
          </svg>
        </span>
        <span className="kpi-body">
          <strong>{metrics.inactiveAccounts}</strong>
          <span>{metrics.inactiveAccounts === 1 ? "Inactive Account" : "Inactive Accounts"}</span>
        </span>
        <ChevronRightIcon className="kpi-chevron" />
      </button>

      <button type="button" className="kpi-card kpi-amber" onClick={() => onSelectFilter("renewed")}>
        <span className="kpi-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 11a8 8 0 0 0-14.5-4.5L4 8" />
            <polyline points="4 4 4 8 8 8" />
            <path d="M4 13a8 8 0 0 0 14.5 4.5L20 16" />
            <polyline points="20 20 20 16 16 16" />
          </svg>
        </span>
        <span className="kpi-body">
          <strong>{metrics.renewedCredits}</strong>
          <span>With Renewed Credits</span>
        </span>
        <ChevronRightIcon className="kpi-chevron" />
      </button>
    </section>
  );
}
