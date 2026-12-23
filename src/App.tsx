import { useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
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
  const [profilesFilter, setProfilesFilter] = useState<AccountFilter>("all");
  const [profilesSearch, setProfilesSearch] = useState("");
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
    saveEntry,
    logUsage,
    resetEntry,
    removeEntry,
    ackNotification,
  } = useTallyData();

  const reminderCount = summary.upcoming_count + summary.overdue_count;
  const isDashboard = activeNav === "Dashboard";

  function openProfiles(filter: AccountFilter = "all", search = "") {
    setProfilesFilter(filter);
    setProfilesSearch(search);
    setActiveNav("Profiles");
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
        <header className="window-titlebar" data-tauri-drag-region>
          <div className="window-controls">
            <button
              type="button"
              className="window-control-btn"
              aria-label="Minimize window"
              onClick={() => {
                void getCurrentWindow().minimize().catch(() => undefined);
              }}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <line x1="1" y1="5" x2="9" y2="5" stroke="currentColor" strokeWidth="1.2" />
              </svg>
            </button>
            <button
              type="button"
              className="window-control-btn"
              aria-label="Maximize or restore window"
              onClick={() => {
                void getCurrentWindow().toggleMaximize().catch(() => undefined);
              }}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <rect
                  x="1.5"
                  y="1.5"
                  width="7"
                  height="7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.2"
                />
              </svg>
            </button>
            <button
              type="button"
              className="window-control-btn is-close"
              aria-label="Close window"
              onClick={() => {
                void getCurrentWindow().close().catch(() => undefined);
              }}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <line x1="1.5" y1="1.5" x2="8.5" y2="8.5" stroke="currentColor" strokeWidth="1.2" />
                <line x1="8.5" y1="1.5" x2="1.5" y2="8.5" stroke="currentColor" strokeWidth="1.2" />
              </svg>
            </button>
          </div>
        </header>
        <main className={`workspace${isDashboard ? "" : " workspace-scrollable"}`}>
          {error ? (
            <div className="ipc-error-banner" role="alert">
              {error}
            </div>
          ) : null}

          {activeNav === "Dashboard" ? (
            <DashboardView
              profiles={profiles}
              kpiMetrics={kpiMetrics}
              upcomingRenewal={upcomingRenewal}
              timelineItems={timelineItems}
              onNavigateAccounts={openProfiles}
              onNavigateCalendar={() => setActiveNav("Calendar")}
            />
          ) : activeNav === "Profiles" ? (
            <AccountsView
              profiles={profiles}
              entries={entries}
              filter={profilesFilter}
              initialSearch={profilesSearch}
              onFilterChange={setProfilesFilter}
              onSaveProfile={saveProfile}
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
                {activeNav === "Settings"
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
