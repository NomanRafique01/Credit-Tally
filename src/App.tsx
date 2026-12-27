import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import appIconUrl from "./assets/app-icon.png";
import { NavigationIcon } from "./components/Icons";
import { RenewalBannerStack, type RenewalBannerItem } from "./components/RenewalBanner";
import {
  appendNotificationHistory,
  clearNotificationHistory,
  loadNotificationHistory,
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
import { isTauriRuntime } from "./lib/ipc";
import { formatDateTime12Hr } from "./lib/timeUtils";
import { useTallyData } from "./lib/useTallyData";
import { AccountsView } from "./views/AccountsView";
import { AboutView } from "./views/AboutView";
import { CalendarView } from "./views/CalendarView";
import { DashboardView, type AccountFilter } from "./views/DashboardView";
import { NotificationsView } from "./views/NotificationsView";
import { SettingsView } from "./views/SettingsView";
import "./App.css";

function App() {
  const [activeNav, setActiveNav] = useState<TallyNavItem>("Dashboard");
  const [profilesFilter, setProfilesFilter] = useState<AccountFilter>("all");
  const [profilesSearch, setProfilesSearch] = useState("");
  const [initialSelectedProfileId, setInitialSelectedProfileId] = useState<number | null>(null);
  const [renewalBanners, setRenewalBanners] = useState<RenewalBannerItem[]>([]);
  const [notificationHistory, setNotificationHistory] = useState<NotificationHistoryItem[]>(() =>
    loadNotificationHistory(),
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadNotificationSoundEnabled());
  const [selectedTone, setSelectedTone] = useState<NotificationToneId>(() => loadSelectedTone());
  const seenNotificationIds = useRef<Set<number> | null>(null);
  const activeBannerIdsRef = useRef<Set<string>>(new Set());
  const {
    profiles,
    entries,
    notifications,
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

  const notificationCount = notificationHistory.length;
  const isDashboard = activeNav === "Dashboard";
  const isCalendar = activeNav === "Calendar";

  const pushRenewalBanner = useCallback(
    (banner: RenewalBannerItem) => {
      if (activeBannerIdsRef.current.has(banner.id)) {
        return;
      }
      activeBannerIdsRef.current.add(banner.id);
      setRenewalBanners((prev) => (prev.some((item) => item.id === banner.id) ? prev : [...prev, banner]));
      if (soundEnabled) {
        playNotificationTone(selectedTone);
      }
      setNotificationHistory((prev) =>
        appendNotificationHistory(prev, {
          id: banner.id,
          accountName: banner.accountName,
          platformName: banner.platformName,
          renewalDate: banner.renewalDate ?? formatDateTime12Hr(new Date()),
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

  const dismissRenewalBanner = useCallback(
    (item: RenewalBannerItem) => {
      activeBannerIdsRef.current.delete(item.id);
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
    const newBanners: RenewalBannerItem[] = [];
    for (const item of notifications) {
      if (seenNotificationIds.current.has(item.id)) continue;
      seenNotificationIds.current.add(item.id);
      if (item.acknowledged) continue;

      const entry = entries.find((e) => e.id === item.entry_id);
      const profile = entry ? profiles.find((p) => p.id === entry.profile_id) : undefined;
      const renewalIso = entry?.next_reset_at ?? item.fired_at;
      newBanners.push({
        id: `notif-${item.id}`,
        accountName: profile?.name ?? "Account",
        platformName: profile?.provider ?? entry?.label ?? item.title,
        renewalDate: formatDateTime12Hr(renewalIso),
        notificationId: item.id,
      });
    }
    if (newBanners.length === 0) return;
    const timer = window.setTimeout(() => {
      for (const banner of newBanners) {
        pushRenewalBanner(banner);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [entries, notifications, profiles, pushRenewalBanner]);

  useEffect(() => {
    if (isTauriRuntime()) {
      return;
    }
    const FIRED_POPUPS_KEY = "tally.fired_renewal_popups.v1";
    const RECENT_WINDOW_MS = 15 * 60 * 1000;

    function loadFiredKeys(): Set<string> {
      try {
        const raw = window.localStorage.getItem(FIRED_POPUPS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed)
          ? new Set(parsed.filter((v): v is string => typeof v === "string"))
          : new Set();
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
          renewalDate: formatDateTime12Hr(ev.resetDate),
        });
      }

      if (changed) {
        saveFiredKeys(firedKeys);
      }
    }

    const initialTimer = window.setTimeout(checkDueRenewals, 0);
    const timer = window.setInterval(checkDueRenewals, 15_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, [entries, profiles, pushRenewalBanner]);

  useEffect(() => {
    if (!isTauriRuntime()) {
      return;
    }
    let active = true;
    const unlistenPromise = listen<string>("open-account-from-toast", (event) => {
      if (!active) return;
      setProfilesFilter("all");
      setProfilesSearch(event.payload ?? "");
      setActiveNav("Accounts");
    });
    return () => {
      active = false;
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  const handleResetEntry = useCallback(
    async (entryId: number) => {
      const updated = await resetEntry(entryId);
      const profile = profiles.find((p) => p.id === updated.profile_id);
      pushRenewalBanner({
        id: `reset-${entryId}-${Date.now()}`,
        accountName: profile?.name ?? "Account",
        platformName: profile?.provider ?? updated.label,
        renewalDate: formatDateTime12Hr(updated.next_reset_at ?? new Date()),
      });
      return updated;
    },
    [profiles, pushRenewalBanner, resetEntry],
  );

  function openProfiles(filter: AccountFilter = "all", search = "", selectedProfileId: number | null = null) {
    setProfilesFilter(filter);
    setProfilesSearch(search);
    setInitialSelectedProfileId(selectedProfileId);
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
                {item === "Notifications" && notificationCount > 0 ? (
                  <span className="nav-badge">{notificationCount}</span>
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
        <header className="window-titlebar">
          <div className="window-drag-region" data-tauri-drag-region />
          <div className="window-controls" onPointerDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="window-control-btn"
              aria-label="Minimize window"
              title="Minimize"
              onClick={() => {
                if (isTauriRuntime()) {
                  void invoke("window_minimize").catch(() =>
                    getCurrentWindow()
                      .minimize()
                      .catch(() => undefined),
                  );
                } else {
                  void getCurrentWindow()
                    .minimize()
                    .catch(() => undefined);
                }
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
              title="Maximize / Restore"
              onClick={() => {
                if (isTauriRuntime()) {
                  void invoke("window_toggle_maximize").catch(() =>
                    getCurrentWindow()
                      .toggleMaximize()
                      .catch(() => undefined),
                  );
                } else {
                  void getCurrentWindow()
                    .toggleMaximize()
                    .catch(() => undefined);
                }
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
              title="Close to tray"
              onClick={() => {
                if (isTauriRuntime()) {
                  void invoke("window_close").catch(() =>
                    getCurrentWindow()
                      .close()
                      .catch(() => undefined),
                  );
                } else {
                  void getCurrentWindow()
                    .close()
                    .catch(() => undefined);
                }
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
              onDismissOverduePlatform={(profileId) => void removeProfile([profileId])}
            />
          ) : activeNav === "Accounts" ? (
            <AccountsView
              profiles={profiles}
              entries={entries}
              notifications={notifications}
              filter={profilesFilter}
              initialSearch={profilesSearch}
              initialSelectedProfileId={initialSelectedProfileId}
              onClearInitialSelection={() => setInitialSelectedProfileId(null)}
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
            <AboutView onBackToDashboard={() => setActiveNav("Dashboard")} />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
