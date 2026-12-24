import { PlatformIcon } from "../components/PlatformIcon";
import type { NotificationHistoryItem } from "../lib/notificationHistory";
import { formatDateTime12Hr } from "../lib/timeUtils";

type NotificationsViewProps = {
  history: NotificationHistoryItem[];
  onClearHistory: () => void;
  onLoadSamples: () => void;
  onOpenAccount: (accountName: string) => void;
};

export function NotificationsView({
  history,
  onClearHistory,
  onLoadSamples,
  onOpenAccount,
}: NotificationsViewProps) {
  return (
    <div className="accounts-view">
      <header className="view-header">
        <div>
          <h1 className="view-title">Notifications</h1>
          <p className="view-subtitle">
            Popped-up renewal notifications and history.
          </p>
        </div>
      </header>

      <section className="entries-panel" aria-label="Notification history">
        <div className="panel-heading">
          <h2>Notification History ({history.length})</h2>
          <div className="history-heading-actions">
            <button
              type="button"
              className="inline-action-btn"
              onClick={onLoadSamples}
            >
              Add Test
            </button>
            <button
              type="button"
              className="clear-history-btn"
              disabled={history.length === 0}
              onClick={onClearHistory}
            >
              Clear
            </button>
          </div>
        </div>
        {history.length === 0 ? (
          <div className="empty-state-card">
            <p>No renewal notifications have popped up yet.</p>
          </div>
        ) : (
          <ul className="history-list">
            {history.map((item) => (
              <li key={item.id} className="history-item">
                <div className="history-item-icon" aria-hidden="true">
                  <PlatformIcon platform={item.platformName} width={16} height={16} />
                </div>
                <div className="history-item-body">
                  <strong>
                    {item.accountName} · {item.platformName} renewed
                  </strong>
                  <div className="profile-meta">{item.detail}</div>
                  <div className="entry-secondary">
                    {formatDateTime12Hr(item.firedAt)}
                  </div>
                </div>
                <button
                  type="button"
                  className="inline-action-btn"
                  onClick={() => onOpenAccount(item.accountName)}
                >
                  View
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
