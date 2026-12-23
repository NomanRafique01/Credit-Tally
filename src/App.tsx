import { useState } from "react";
import appIconUrl from "./assets/app-icon.png";
import { NavigationIcon } from "./components/Icons";
import {
  TALLY_APP_NAME,
  TALLY_FOOTER_NAVIGATION,
  TALLY_NAVIGATION,
  type TallyNavItem,
} from "./lib/appMetadata";
import { useTallyData } from "./lib/useTallyData";
import { AccountsView } from "./views/AccountsView";
import { CalendarView } from "./views/CalendarView";
import { DashboardView, type AccountFilter } from "./views/DashboardView";
import { NotificationsView } from "./views/NotificationsView";
import "./App.css";

function App() {
  const [activeNav, setActiveNav] = useState<TallyNavItem>("Dashboard");
  const [accountsFilter, setAccountsFilter] = useState<AccountFilter>("all");
  const {
    profiles,
    entries,
    notifications,
    summary,
    error,
    kpiMetrics,
    upcomingRenewal,
    timelineItems,
    saveProfile,
    toggleArchiveProfile,
    saveEntry,
    logUsage,
    resetEntry,
    removeEntry,
    ackNotification,
  } = useTallyData();

  const reminderCount = summary.upcoming_count + summary.overdue_count;
  const isDashboard = activeNav === "Dashboard";

  function openAccounts(filter: AccountFilter = "all") {
    setAccountsFilter(filter);
    setActiveNav("Accounts");
  }

  return (
    <div className="app-shell">
      <aside className="app-rail" aria-label="Primary navigation">
        <div className="brand-lockup">
          <img className="brand-mark-img" src={appIconUrl} alt="" width={44} height={44} />
          <p className="brand-name">{TALLY_APP_NAME}</p>
        </div>

        <nav className="navigation-list" aria-label="Workspace sections">
          {TALLY_NAVIGATION.map((item) => {
            const isActive = item === activeNav;
            return (
              <button
                aria-current={isActive ? "page" : undefined}
                className={`navigation-item${isActive ? " is-active" : ""}`}
                key={item}
                onClick={() => setActiveNav(item)}
                type="button"
              >
                <span className="navigation-glyph" aria-hidden="true">
                  <NavigationIcon item={item} />
                </span>
                <span className="navigation-label">{item}</span>
                {item === "Reminders" && reminderCount > 0 ? (
                  <span className="nav-badge">{reminderCount}</span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="rail-footer-group">
          <nav className="navigation-list" aria-label="Support and info">
            {TALLY_FOOTER_NAVIGATION.map((item) => {
              const isActive = item === activeNav;
              return (
                <button
                  aria-current={isActive ? "page" : undefined}
                  className={`navigation-item${isActive ? " is-active" : ""}`}
                  key={item}
                  onClick={() => setActiveNav(item)}
                  type="button"
                >
                  <span className="navigation-glyph" aria-hidden="true">
                    <NavigationIcon item={item} />
                  </span>
                  <span className="navigation-label">{item}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      <div className="main-column">
        <main className={`workspace${isDashboard ? "" : " workspace-scrollable"}`}>
          {error ? (
            <div className="ipc-error-banner" role="alert">
              {error}
            </div>
          ) : null}

          {activeNav === "Dashboard" ? (
            <DashboardView
              kpiMetrics={kpiMetrics}
              upcomingRenewal={upcomingRenewal}
              timelineItems={timelineItems}
              onNavigateAccounts={openAccounts}
              onNavigateCalendar={() => setActiveNav("Calendar")}
            />
          ) : activeNav === "Accounts" || activeNav === "Profiles" ? (
            <AccountsView
              profiles={profiles}
              entries={entries}
              filter={activeNav === "Profiles" ? "all" : accountsFilter}
              onFilterChange={setAccountsFilter}
              onSaveProfile={saveProfile}
              onToggleArchiveProfile={toggleArchiveProfile}
              onSaveEntry={saveEntry}
              onLogUsage={logUsage}
              onResetEntry={resetEntry}
              onDeleteEntry={removeEntry}
            />
          ) : activeNav === "Calendar" ? (
            <CalendarView profiles={profiles} entries={entries} onResetEntry={resetEntry} />
          ) : activeNav === "Reminders" ? (
            <NotificationsView
              profiles={profiles}
              entries={entries}
              notifications={notifications}
              onAcknowledge={ackNotification}
              onResetEntry={resetEntry}
            />
          ) : (
            <section className="empty-state-card">
              <h1>{activeNav}</h1>
              <p>
                {activeNav === "Settings" || activeNav === "Reports"
                  ? "Local backup, export, and notification preferences are scheduled for Phase 6."
                  : `${TALLY_APP_NAME} — Local-first credit and renewal tracker.`}
              </p>
              <button type="button" className="btn-primary" onClick={() => setActiveNav("Dashboard")}>
                Back to Dashboard
              </button>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
