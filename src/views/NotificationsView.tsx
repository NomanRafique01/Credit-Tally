import { useMemo } from "react";
import { classifyCreditHealth, formatRenewalCountdown } from "../lib/creditFormatters";
import type { CreditEntry, NotificationLogItem, Profile } from "../lib/ipc";

type NotificationsViewProps = {
  profiles: Profile[];
  entries: CreditEntry[];
  notifications: NotificationLogItem[];
  onAcknowledge: (notificationId: number) => Promise<void>;
  onResetEntry: (entryId: number) => Promise<CreditEntry>;
};

export function NotificationsView({
  profiles,
  entries,
  notifications,
  onAcknowledge,
  onResetEntry,
}: NotificationsViewProps) {
  const profileById = useMemo(() => {
    const map = new Map<number, Profile>();
    for (const p of profiles) {
      map.set(p.id, p);
    }
    return map;
  }, [profiles]);

  const attentionEntries = useMemo(() => {
    return entries.filter((entry) => {
      const owner = profileById.get(entry.profile_id);
      if (owner?.archived) return false;
      const health = classifyCreditHealth(entry);
      return health === "overdue" || health === "warning";
    });
  }, [entries, profileById]);

  return (
    <div className="accounts-view">
      <header className="view-header">
        <div>
          <h1 className="view-title">Reminders &amp; Notifications</h1>
          <p className="view-subtitle">
            Upcoming renewal alerts and fired notification history.
          </p>
        </div>
      </header>

      <div className="accounts-layout">
        <section className="profiles-panel" aria-label="Due and upcoming renewals">
          <div className="panel-heading">
            <h2>Action Needed ({attentionEntries.length})</h2>
          </div>
          {attentionEntries.length === 0 ? (
            <p className="view-subtitle">All active credit entries are healthy.</p>
          ) : (
            <ul className="profile-list">
              {attentionEntries.map((entry) => {
                const owner = profileById.get(entry.profile_id);
                const health = classifyCreditHealth(entry);
                return (
                  <li key={entry.id} className="profile-card">
                    <div className="profile-card-top">
                      <strong>{entry.label}</strong>
                      <span className={`status-tag status-${health}`}>
                        {formatRenewalCountdown(entry.next_reset_at)}
                      </span>
                    </div>
                    <div className="profile-meta">
                      {owner ? owner.name : `Profile #${entry.profile_id}`}
                    </div>
                    <div className="profile-card-actions">
                      <button
                        type="button"
                        className="inline-action-btn"
                        onClick={() => void onResetEntry(entry.id)}
                      >
                        Mark Reset
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="entries-panel" aria-label="Notification history">
          <div className="panel-heading">
            <h2>Notification Log ({notifications.length})</h2>
          </div>
          {notifications.length === 0 ? (
            <div className="empty-state-card">
              <p>No reminder notifications have fired yet.</p>
            </div>
          ) : (
            <ul className="profile-list">
              {notifications.map((item) => (
                <li
                  key={item.id}
                  className={`agenda-item${item.acknowledged ? " is-acknowledged" : ""}`}
                >
                  <div>
                    <strong>{item.title}</strong>
                    <div className="profile-meta">{item.body}</div>
                    <div className="entry-secondary">
                      {new Date(item.fired_at).toLocaleString()}
                    </div>
                  </div>
                  {!item.acknowledged ? (
                    <button
                      type="button"
                      className="inline-action-btn"
                      onClick={() => void onAcknowledge(item.id)}
                    >
                      Acknowledge
                    </button>
                  ) : (
                    <span className="status-tag status-ok">Read</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
