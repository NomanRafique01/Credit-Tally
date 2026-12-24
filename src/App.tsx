import { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import appIconUrl from "./assets/app-icon.png";
import { NavigationIcon } from "./components/Icons";
import { RenewalBannerStack, type RenewalBannerItem } from "./components/RenewalBanner";
import {
  appendNotificationHistory,
  clearNotificationHistory,
  loadNotificationHistory,
  loadSampleNotificationHistory,
  type NotificationHistoryItem,
} from "./lib/notificationHistory";
import {
  loadNotificationSoundEnabled,
  loadSelectedTone,
  playNotificationTone,
  saveNotificationSoundEnabled,
  saveSelectedTone,
  type NotificationToneId,
} from "./lib/notificationTones";
import {
  TALLY_APP_NAME,
  TALLY_FOOTER_NAVIGATION,
  TALLY_NAVIGATION,
  type TallyNavItem,
} from "./lib/appMetadata";
import { buildCalendarRenewalEvents } from "./lib/calendarUtils";
import { formatTime12Hr } from "./lib/timeUtils";
import { useTallyData } from "./lib/useTallyData";
import { AccountsView } from "./views/AccountsView";
import { CalendarView } from "./views/CalendarView";
import { DashboardView, type AccountFilter } from "./views/DashboardView";
import { NotificationsView } from "./views/NotificationsView";
import { SettingsView } from "./views/SettingsView";
import "./App.css";

function App() {
  const [activeNav, setActiveNav] = useState<TallyNavItem>("Dashboard");
  const [profilesFilter, setProfilesFilter] = useState<AccountFilter>("all");
  const [profilesSearch, setProfilesSearch] = useState("");
  const [renewalBanners, setRenewalBanners] = useState<RenewalBannerItem[]>([]);
  const [notificationHistory, setNotificationHistory] = useState<NotificationHistoryItem[]>(() =>
    loadNotificationHistory(),
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadNotificationSoundEnabled());
  const [selectedTone, setSelectedTone] = useState<NotificationToneId>(() => loadSelectedTone());
  const seenNotificationIds = useRef<Set<number> | null>(null);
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
    removeProfile,
    saveEntry,
    logUsage,
    resetEntry,
    removeEntry,
    ackNotification,
  } = useTallyData();

  const reminderCount = summary.upcoming_count + summary.overdue_count;
  const isDashboard = activeNav === "Dashboard";
  const isCalendar = activeNav === "Calendar";

  const pushRenewalBanner = useCallback(
    (banner: RenewalBannerItem) => {
      let added = false;
      setRenewalBanners((prev) => {
        if (prev.some((item) => item.id === banner.id)) return prev;
        added = true;
        return [...prev, banner];
      });
      if (added && soundEnabled) {
        playNotificationTone(selectedTone);
      }
      setNotificationHistory((prev) =>
        appendNotificationHistory(prev, {
          id: banner.id,
          accountName: banner.accountName,
          platformName: banner.platformName,
          detail: banner.detail ?? "Credits reset and ready to use.",
          firedAt: new Date().toISOString(),
          notificationId: banner.notificationId,
        }),
      );
    },
    [selectedTone, soundEnabled],
  );

  const handleToggleSound = useCallback((enabled: boolean) => {
    setSoundEnabled(enabled);
    saveNotificationSoundEnabled(enabled);
  }, []);

  const handleSelectTone = useCallback((toneId: NotificationToneId) => {
    setSelectedTone(toneId);
    saveSelectedTone(toneId);
  }, []);

  const handleClearHistory = useCallback(() => {
    setNotificationHistory(clearNotificationHistory());
  }, []);

  const handleLoadSampleHistory = useCallback(() => {
    setNotificationHistory(loadSampleNotificationHistory());
  }, []);

  const dismissRenewalBanner = useCallback(
    (item: RenewalBannerItem) => {
      setRenewalBanners((prev) => prev.filter((b) => b.id !== item.id));
      if (item.notificationId !== undefined) {
        void ackNotification(item.notificationId);
      }
    },
    [ackNotification],
  );

  const viewRenewalBanner = useCallback(
    (item: RenewalBannerItem) => {
      dismissRenewalBanner(item);
      setProfilesFilter("all");
      setProfilesSearch(item.accountName);
      setActiveNav("Accounts");
      const win = getCurrentWindow();
      void win
        .unminimize()
        .then(() => win.show())
        .then(() => win.setFocus())
        .catch(() => undefined);
    },
    [dismissRenewalBanner],
  );

  useEffect(() => {
    if (seenNotificationIds.current === null) {
      seenNotificationIds.current = new Set(notifications.map((n) => n.id));
      return;
    }
    for (const item of notifications) {
      if (seenNotificationIds.current.has(item.id)) continue;
      seenNotificationIds.current.add(item.id);
      if (item.acknowledged) continue;

      const entry = entries.find((e) => e.id === item.entry_id);
      const profile = entry ? profiles.find((p) => p.id === entry.profile_id) : undefined;
      pushRenewalBanner({
        id: `notif-${item.id}`,
        accountName: profile?.name ?? "Account",
        platformName: profile?.provider ?? entry?.label ?? item.title,
        detail: item.body || "Credits reset and ready to use.",
        notificationId: item.id,
      });
    }
  }, [entries, notifications, profiles, pushRenewalBanner]);

  useEffect(() => {
    const FIRED_POPUPS_KEY = "tally.fired_renewal_popups.v1";
    const RECENT_WINDOW_MS = 15 * 60 * 1000;

    function loadFiredKeys(): Set<string> {
      try {
        const raw = window.localStorage.getItem(FIRED_POPUPS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? new Set(parsed.filter((v): v is string => typeof v === "string")) : new Set();
      } catch {
        return new Set();
      }
    }

    function saveFiredKeys(keys: Set<string>): void {
      try {
        window.localStorage.setItem(FIRED_POPUPS_KEY, JSON.stringify([...keys].slice(-200)));
      } catch {
        // Ignore storage errors
      }
    }

    function checkDueRenewals() {
      const now = new Date();
      const nowMs = now.getTime();
      const events = buildCalendarRenewalEvents(profiles, entries, now);
      const firedKeys = loadFiredKeys();
      let changed = false;

      for (const ev of events) {
        const resetMs = ev.resetDate.getTime();
        const elapsedMs = nowMs - resetMs;
        if (elapsedMs < 0 || elapsedMs > RECENT_WINDOW_MS) continue;

        const key = `${ev.id}:${ev.resetDate.toISOString()}`;
        if (firedKeys.has(key)) continue;

        firedKeys.add(key);
        changed = true;
        pushRenewalBanner({
          id: `due-${ev.id}-${resetMs}`,
          accountName: ev.profileName,
          platformName: ev.platform,
          detail: `Scheduled renewal at ${formatTime12Hr(ev.resetDate)} — credits ready.`,
        });
      }

      if (changed) {
        saveFiredKeys(firedKeys);
      }
    }

    checkDueRenewals();
    const timer = window.setInterval(checkDueRenewals, 15_000);
    return () => window.clearInterval(timer);
  }, [entries, profiles, pushRenewalBanner]);

  const handleResetEntry = useCallback(
    async (entryId: number) => {
      const updated = await resetEntry(entryId);
      const profile = profiles.find((p) => p.id === updated.profile_id);
      pushRenewalBanner({
        id: `reset-${entryId}-${Date.now()}`,
        accountName: profile?.name ?? "Account",
        platformName: profile?.provider ?? updated.label,
        detail: "Credits reset and ready to use.",
      });
      return updated;
    },
    [profiles, pushRenewalBanner, resetEntry],
  );

  function openProfiles(filter: AccountFilter = "all", search = "") {
    setProfilesFilter(filter);
    setProfilesSearch(search);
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
                {item === "Notifications" && reminderCount > 0 ? (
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
        <main
          className={`workspace${
            isCalendar ? " workspace-fixed" : isDashboard ? " workspace-dashboard" : " workspace-scrollable"
          }`}
        >
          <RenewalBannerStack
            items={renewalBanners}
            durationMs={renewalBanners.length > 2 ? 2500 : 4000}
            onView={viewRenewalBanner}
            onDismiss={dismissRenewalBanner}
          />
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
          ) : activeNav === "Accounts" ? (
            <AccountsView
              profiles={profiles}
              entries={entries}
              filter={profilesFilter}
              initialSearch={profilesSearch}
              onSearchChange={setProfilesSearch}
              onFilterChange={setProfilesFilter}
              onSaveProfile={saveProfile}
              onDeleteProfile={removeProfile}
              onSaveEntry={saveEntry}
              onLogUsage={logUsage}
              onResetEntry={handleResetEntry}
              onDeleteEntry={removeEntry}
            />
          ) : activeNav === "Calendar" ? (
            <CalendarView profiles={profiles} entries={entries} onResetEntry={handleResetEntry} />
          ) : activeNav === "Notifications" ? (
            <NotificationsView
              history={notificationHistory}
              onClearHistory={handleClearHistory}
              onLoadSamples={handleLoadSampleHistory}
              onOpenAccount={(accountName) => openProfiles("all", accountName)}
            />
          ) : activeNav === "Settings" ? (
            <SettingsView
              soundEnabled={soundEnabled}
              selectedTone={selectedTone}
              onToggleSound={handleToggleSound}
              onSelectTone={handleSelectTone}
            />
          ) : (
            <section className="empty-state-card">
              <h1>{activeNav}</h1>
              <p>{`${TALLY_APP_NAME} — Local-first credit and renewal tracker.`}</p>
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
