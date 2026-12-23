import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { BrandLogoIcon, NavigationIcon } from "./components/Icons";
import { TopBar } from "./components/TopBar";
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
          <header className="workspace-header">
            <div>
              <p className="workspace-context">{activeNav}</p>
              <h1>Track. Organize. Never miss a renewal.</h1>
              <p className="header-copy">
                A quiet local home for profiles, credits, and expected reset times.
              </p>
            </div>
            <div className="header-status" aria-live="polite">
              <span className="status-dot" aria-hidden="true" />
              {appInfo ? `${appInfo.name} ${appInfo.version}` : "Starting local app"}
            </div>
          </header>

          <section className="foundation-panel" aria-labelledby="foundation-title">
            <div className="panel-status-label">Foundation ready</div>
            <h2 id="foundation-title">Your renewal workspace starts here.</h2>
            <p>
              The Tauri shell is connected to local SQLite storage. Profiles, credit entries, reminders, and
              calendar views will populate this workspace next.
            </p>
            <div className="panel-actions">
              <button className="primary-action" type="button" onClick={() => setActiveNav("Profiles")}>
                Add your first profile
              </button>
              <span className="secondary-note">
                {searchQuery.trim() ? `Filtering by "${searchQuery.trim()}"` : "No data has been added yet."}
              </span>
            </div>
          </section>

          <section className="metric-strip" aria-label="Workspace summary">
            <div>
              <strong>0</strong>
              <span>Profiles</span>
            </div>
            <div>
              <strong>0</strong>
              <span>Tracked entries</span>
            </div>
            <div>
              <strong>0</strong>
              <span>Upcoming</span>
            </div>
            <div>
              <strong>0</strong>
              <span>Overdue</span>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

export default App;
