import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { NAVIGATION_ICONS } from "./components/Icons";
import { TALLY_APP_NAME, TALLY_NAVIGATION, type TallyNavItem } from "./lib/appMetadata";
import "./App.css";

type AppInfo = {
  name: string;
  version: string;
};

function App() {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [activeNav, setActiveNav] = useState<TallyNavItem>("Dashboard");

  useEffect(() => {
    void invoke<AppInfo>("app_info").then(setAppInfo);
  }, []);

  return (
    <div className="app-shell">
      <aside className="app-rail" aria-label="Primary navigation">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            T
          </div>
          <div>
            <p className="brand-name">{TALLY_APP_NAME}</p>
            <p className="brand-subtitle">Renewal tracker</p>
          </div>
        </div>

        <nav className="navigation-list">
          {TALLY_NAVIGATION.map((item) => {
            const Icon = NAVIGATION_ICONS[item];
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
                  <Icon />
                </span>
                <span>{item}</span>
              </button>
            );
          })}
        </nav>

        <div className="rail-footer">
          <span className="system-dot" aria-hidden="true" />
          <span>Local data only</span>
        </div>
      </aside>

      <main className="workspace">
        <header className="workspace-header">
          <div>
            <p className="workspace-context">TALLY workspace</p>
            <h1>Track. Organize. Never miss a renewal.</h1>
            <p className="header-copy">A quiet local home for profiles, credits, and expected reset times.</p>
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
            The Tauri shell is connected to a Rust command boundary. Profiles, entries, reminders, and local
            SQLite storage will arrive in the next phases.
          </p>
          <div className="panel-actions">
            <button className="primary-action" type="button">
              Add your first profile
            </button>
            <span className="secondary-note">No data has been added yet.</span>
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
  );
}

export default App;
