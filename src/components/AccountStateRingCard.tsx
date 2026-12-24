import { computeAccountStateRing } from "../lib/dashboardFormatters";
import { AccountStateIcon } from "./Icons";

export type AccountStateFilter = "pending" | "renewed";

type AccountStateRingCardProps = {
  pendingAccounts: number;
  renewedAccounts: number;
  onSelectAccountState?: (state: AccountStateFilter) => void;
};

export function AccountStateRingCard({
  pendingAccounts,
  renewedAccounts,
}: AccountStateRingCardProps) {
  const pending = Math.max(0, pendingAccounts);
  const renewed = Math.max(0, renewedAccounts);
  const radius = 68;
  const strokeWidth = 9;
  const ring = computeAccountStateRing(pending, renewed, radius);

  const hasBoth = pending > 0 && renewed > 0;
  const canRoundBoth =
    hasBoth &&
    ring.pendingSegmentLength > strokeWidth * 1.4 &&
    ring.renewedSegmentLength > strokeWidth * 1.4;

  const gap = hasBoth
    ? canRoundBoth
      ? strokeWidth + 6
      : Math.min(5, ring.pendingSegmentLength / 2, ring.renewedSegmentLength / 2)
    : 0;

  const pendingArc = Math.max(0, ring.pendingSegmentLength - gap);
  const renewedArc = Math.max(0, ring.renewedSegmentLength - gap);

  const headerStatus =
    ring.total === 0 ? null : pending === 0 ? "All renewed" : `${pending} due`;

  return (
    <section className="dashboard-card account-state-card" aria-labelledby="account-state-title">
      <div className="dashboard-card-header">
        <div className="dashboard-card-title-group">
          <span className="dashboard-card-icon" aria-hidden="true">
            <AccountStateIcon />
          </span>
          <div className="dashboard-card-heading">
            <h2 id="account-state-title">Account States</h2>
            <p>Renewal status</p>
          </div>
        </div>
        {headerStatus ? (
          <span className={`asr-status-badge ${pending === 0 ? "is-complete" : ""}`}>
            {headerStatus}
          </span>
        ) : null}
      </div>

      <div className="asr-body">
        <div className="asr-ring-stage">
          <div className="asr-ring-box">
            <svg
              viewBox="0 0 180 180"
              role="img"
              aria-label={`Account states: ${pending} pending (${ring.pendingPercentage}%), ${renewed} renewed (${ring.renewedPercentage}%), ${ring.total} total.`}
            >
              <defs>
                <linearGradient id="asr-grad-pending" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
                <linearGradient id="asr-grad-renewed" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#14b8a6" />
                  <stop offset="100%" stopColor="#0f766e" />
                </linearGradient>
              </defs>

              <circle
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke="var(--color-border-subtle)"
                strokeWidth={strokeWidth}
              />

              <circle
                cx="90"
                cy="90"
                r={radius - strokeWidth / 2 - 4}
                fill="none"
                stroke="var(--color-border-subtle)"
                strokeWidth="1"
              />

              <g transform="rotate(-90 90 90)">
                {pending > 0 ? (
                  <circle
                    cx="90"
                    cy="90"
                    r={radius}
                    fill="none"
                    stroke="url(#asr-grad-pending)"
                    strokeWidth={strokeWidth}
                    strokeLinecap={canRoundBoth || renewed === 0 ? "round" : "butt"}
                    strokeDasharray={`${pendingArc} ${ring.circumference - pendingArc}`}
                    strokeDashoffset={-gap / 2}
                  />
                ) : null}

                {renewed > 0 ? (
                  <circle
                    cx="90"
                    cy="90"
                    r={radius}
                    fill="none"
                    stroke="url(#asr-grad-renewed)"
                    strokeWidth={strokeWidth}
                    strokeLinecap={canRoundBoth || pending === 0 ? "round" : "butt"}
                    strokeDasharray={`${renewedArc} ${ring.circumference - renewedArc}`}
                    strokeDashoffset={-(ring.pendingSegmentLength + gap / 2)}
                  />
                ) : null}
              </g>
            </svg>

            <div className="asr-center" aria-hidden="true">
              <strong className="asr-center-value">{ring.total}</strong>
              <span className="asr-center-label">Total Accounts</span>
            </div>
          </div>
        </div>

        <div className="asr-inline-legend" aria-hidden="true">
          <span className="asr-legend-item">
            <span className="asr-dot asr-dot-pending" />
            <span>Pending</span>
            <strong>{pending}</strong>
          </span>
          <span className="asr-legend-item">
            <span className="asr-dot asr-dot-renewed" />
            <span>Renewed</span>
            <strong>{renewed}</strong>
          </span>
        </div>
      </div>
    </section>
  );
}
