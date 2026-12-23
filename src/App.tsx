import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { BrandLogoIcon, NavigationIcon } from "./components/Icons";
import { KpiStrip, type KpiMetrics } from "./components/KpiStrip";
import { ReminderCallout } from "./components/ReminderCallout";
import { TopBar } from "./components/TopBar";
import { WelcomeBanner } from "./components/WelcomeBanner";
import {
  TALLY_APP_NAME,
  TALLY_FOOTER_NAVIGATION,
  TALLY_NAVIGATION,
  type TallyNavItem,
} from "./lib/appMetadata";
import "./App.css";

type AppInfo = {
  name: string;
  version: string;
};

function App() {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [activeNav, setActiveNav] = useState<TallyNavItem>("Dashboard");
  const [searchQuery, setSearchQuery] = useState("");
  const reminderCount = 0;
  const kpiMetrics: KpiMetrics = {
    totalAccounts: 0,
    activeAccounts: 0,
    inactiveAccounts: 0,
    renewedCredits: 0,
  };

  useEffect(() => {
    void invoke<AppInfo>("app_info").then(setAppInfo);
  }, []);

  return (
    <div className="app-shell">
      <aside className="app-rail" aria-label="Primary navigation">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <BrandLogoIcon />
          </div>
          <div>
            <p className="brand-name">{TALLY_APP_NAME}</p>
            <p className="brand-subtitle">Renewal tracker</p>
          </div>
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

          <div className="rail-footer">
            <span className="system-dot" aria-hidden="true" />
            <span>{appInfo ? `${appInfo.name} ${appInfo.version}` : "Local data only"}</span>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          reminderCount={reminderCount}
          onOpenReminders={() => setActiveNav("Reminders")}
          onOpenProfiles={() => setActiveNav("Profiles")}
        />

        <main className="workspace">
          <WelcomeBanner />

          <KpiStrip
            metrics={kpiMetrics}
            onSelectFilter={() => {
              setActiveNav("Accounts");
            }}
          />

          <ReminderCallout
            upcoming={null}
            onViewDetails={() => {
              setActiveNav("Accounts");
            }}
          />

          <section className="foundation-panel" aria-labelledby="foundation-title">
            <div className="panel-status-label">
              {appInfo ? `${appInfo.name} ${appInfo.version}` : "Local workspace ready"}
            </div>
            <h2 id="foundation-title">{activeNav}</h2>
            <p>
              Local SQLite storage is initialized. Account overview and renewal timeline cards will complete
              the dashboard next.
            </p>
            <div className="panel-actions">
              <button className="primary-action" type="button" onClick={() => setActiveNav("Accounts")}>
                Add your first account
              </button>
              <span className="secondary-note">
                {searchQuery.trim()
                  ? `Filtering by "${searchQuery.trim()}"`
                  : "No accounts have been added yet."}
              </span>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

export default App;
