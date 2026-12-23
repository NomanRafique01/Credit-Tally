import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ACCOUNT_ICONS, AccountIcon } from "../components/AccountIcons";
import { SearchIcon } from "../components/Icons";
import { PlatformIcon } from "../components/PlatformIcon";
import type {
  CreditEntry,
  CreditEntryInput,
  Profile,
  ProfileInput,
  RenewalCadence,
} from "../lib/ipc";
import type { AccountFilter } from "./DashboardView";

type AccountsViewProps = {
  profiles: Profile[];
  entries: CreditEntry[];
  filter: AccountFilter;
  onFilterChange: (filter: AccountFilter) => void;
  onSaveProfile: (input: ProfileInput) => Promise<Profile>;
  onSaveEntry: (input: CreditEntryInput) => Promise<CreditEntry>;
  onLogUsage: (entryId: number, delta: number) => Promise<CreditEntry>;
  onResetEntry: (entryId: number) => Promise<CreditEntry>;
  onDeleteEntry: (entryId: number) => Promise<void>;
};

type PlatformEntryDraft = {
  platform: string;
  addedDate: string;
};

type ProfileDraft = {
  id: number | null;
  name: string;
  provider: string;
  addedDate: string;
  icon: string;
  queuedPlatforms: PlatformEntryDraft[];
};

const PRESET_PLATFORMS = [
  "Antigravity",
  "Cursor",
  "Muse",
  "Codex",
  "Kiro",
  "Claude Code",
  "Copilot",
] as const;

const CUSTOM_PLATFORMS_KEY = "tally.custom_platforms";

function loadCustomPlatforms(): string[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_PLATFORMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function todayDateInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDayName(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { weekday: "long" });
}

function formatAddedDateLabel(value: string): string {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(`${value}T00:00:00`);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
  }
  return value;
}

function formatRenewalDateTime(isoOrDate: string): string {
  if (!isoOrDate) return "Not scheduled";
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return isoOrDate;
  return parsed.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getPlatformRenewalInfo(profile: Profile, profileEntries: CreditEntry[]) {
  const entryWithReset = profileEntries.find((e) => e.next_reset_at);
  const primaryEntry = entryWithReset ?? profileEntries[0] ?? null;

  let targetDate: Date | null = null;
  if (primaryEntry?.next_reset_at) {
    const d = new Date(primaryEntry.next_reset_at);
    if (!Number.isNaN(d.getTime())) targetDate = d;
  }

  if (!targetDate) {
    const noteMatch = profile.notes.match(/Added:\s*(\d{4}-\d{2}-\d{2})/);
    const baseStr = /^\d{4}-\d{2}-\d{2}$/.test(profile.category)
      ? profile.category
      : noteMatch?.[1] ?? "";
    const created = new Date(profile.created_at);
    if (baseStr) {
      const base = new Date(`${baseStr}T00:00:00`);
      if (!Number.isNaN(base.getTime())) {
        if (!Number.isNaN(created.getTime())) {
          base.setHours(created.getHours(), created.getMinutes(), 0, 0);
        }
        base.setMonth(base.getMonth() + 1);
        targetDate = base;
      }
    } else if (!Number.isNaN(created.getTime())) {
      const next = new Date(created);
      next.setMonth(next.getMonth() + 1);
      targetDate = next;
    }
  }

  let progressPct = 65;
  if (primaryEntry && primaryEntry.total_limit > 0) {
    const remaining = Math.max(0, primaryEntry.total_limit - primaryEntry.used_amount);
    progressPct = Math.max(6, Math.min(100, Math.round((remaining / primaryEntry.total_limit) * 100)));
  } else if (targetDate) {
    const msLeft = targetDate.getTime() - Date.now();
    const daysLeft = msLeft / (1000 * 60 * 60 * 24);
    progressPct = Math.max(8, Math.min(100, Math.round((daysLeft / 30) * 100)));
  }

  const dateTimeLabel = targetDate ? formatRenewalDateTime(targetDate.toISOString()) : "Not scheduled";
  return {
    platform: profile.provider || "General",
    dateTimeLabel,
    progressPct,
  };
}

function pickRandomIconId(): string {
  const idx = Math.floor(Math.random() * ACCOUNT_ICONS.length);
  return ACCOUNT_ICONS[idx]?.id ?? "person";
}

type EntryDraft = {
  id: number | null;
  profile_id: number;
  label: string;
  total_limit: string;
  used_amount: string;
  unit: string;
  renewal_cadence: RenewalCadence;
  custom_interval_days: string;
  next_reset_at: string;
};

const EMPTY_PROFILE_DRAFT: ProfileDraft = {
  id: null,
  name: "",
  provider: "Antigravity",
  addedDate: todayDateInput(),
  icon: "person",
  queuedPlatforms: [],
};

export function AccountsView({
  profiles,
  entries,
  filter,
  onFilterChange,
  onSaveProfile,
  onSaveEntry,
  onLogUsage,
}: AccountsViewProps) {
  const [selectedProfileId, setSelectedProfileId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>(EMPTY_PROFILE_DRAFT);
  const [customPlatforms, setCustomPlatforms] = useState<string[]>(() => loadCustomPlatforms());
  const [platformMenuOpen, setPlatformMenuOpen] = useState(false);
  const [addingCustomPlatform, setAddingCustomPlatform] = useState(false);
  const [newPlatformName, setNewPlatformName] = useState("");

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryDraft, setEntryDraft] = useState<EntryDraft | null>(null);

  const [usageTarget, setUsageTarget] = useState<CreditEntry | null>(null);
  const [usageDelta, setUsageDelta] = useState("1");

  const searchInputRef = useRef<HTMLInputElement>(null);
  const cardRefs = useRef<Map<number, HTMLElement>>(new Map());

  useEffect(() => {
    if (selectedProfileId === null) return;
    const cardEl = cardRefs.current.get(selectedProfileId);
    if (!cardEl) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = prefersReduced ? "auto" : "smooth";

    const adjustScroll = () => {
      const container = cardEl.closest(".workspace-scrollable") as HTMLElement | null;
      if (!container) {
        cardEl.scrollIntoView({ behavior, block: "nearest", inline: "nearest" });
        return;
      }

      const cardRect = cardEl.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      const margin = 16;

      if (cardRect.height + margin * 2 > containerRect.height) {
        const delta = cardRect.top - containerRect.top - margin;
        if (Math.abs(delta) > 2) {
          container.scrollBy({ top: delta, behavior });
        }
        return;
      }

      if (cardRect.bottom + margin > containerRect.bottom) {
        container.scrollBy({
          top: cardRect.bottom + margin - containerRect.bottom,
          behavior,
        });
      } else if (cardRect.top - margin < containerRect.top) {
        container.scrollBy({
          top: cardRect.top - margin - containerRect.top,
          behavior,
        });
      }
    };

    const rafId = window.requestAnimationFrame(adjustScroll);
    const timerId = window.setTimeout(adjustScroll, 260);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [selectedProfileId]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === "Escape") {
        setPlatformMenuOpen(false);
        setProfileModalOpen(false);
        setEntryModalOpen(false);
        setUsageTarget(null);
        setFormError(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const entriesByProfile = useMemo(() => {
    const map = new Map<number, CreditEntry[]>();
    for (const e of entries) {
      const list = map.get(e.profile_id) ?? [];
      list.push(e);
      map.set(e.profile_id, list);
    }
    return map;
  }, [entries]);

  const filteredProfiles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return profiles.filter((p) => {
      if (filter === "active" && p.archived) return false;
      if (filter === "inactive" && !p.archived) return false;
      if (filter === "renewed") {
        const pEntries = entriesByProfile.get(p.id) ?? [];
        if (!pEntries.some((e) => e.last_reset_at !== null)) return false;
      }
      if (!query) return true;
      return (
        p.name.toLowerCase().includes(query) ||
        p.provider.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query)
      );
    });
  }, [profiles, entriesByProfile, filter, searchQuery]);

  const groupedProfiles = useMemo(() => {
    const groups = new Map<
      string,
      {
        key: string;
        primary: Profile;
        platforms: string[];
        profileIds: number[];
        rows: Profile[];
      }
    >();
    for (const profile of filteredProfiles) {
      const key = profile.name.trim().toLowerCase() || String(profile.id);
      const existing = groups.get(key);
      if (existing) {
        existing.profileIds.push(profile.id);
        existing.rows.push(profile);
        if (profile.provider.trim() && !existing.platforms.includes(profile.provider.trim())) {
          existing.platforms.push(profile.provider.trim());
        }
      } else {
        groups.set(key, {
          key,
          primary: profile,
          platforms: profile.provider.trim() ? [profile.provider.trim()] : [],
          profileIds: [profile.id],
          rows: [profile],
        });
      }
    }
    return Array.from(groups.values());
  }, [filteredProfiles]);

  const availablePlatforms = useMemo(() => {
    const set = new Set<string>(PRESET_PLATFORMS);
    for (const p of customPlatforms) {
      if (p.trim()) set.add(p.trim());
    }
    for (const p of profiles) {
      if (p.provider.trim()) set.add(p.provider.trim());
    }
    return Array.from(set);
  }, [customPlatforms, profiles]);

  function openNewProfile() {
    setFormError(null);
    setPlatformMenuOpen(false);
    setAddingCustomPlatform(false);
    setNewPlatformName("");
    setProfileDraft({
      ...EMPTY_PROFILE_DRAFT,
      addedDate: todayDateInput(),
      icon: pickRandomIconId(),
      queuedPlatforms: [],
    });
    setProfileModalOpen(true);
  }

  function openEditProfile(profile: Profile) {
    setFormError(null);
    setPlatformMenuOpen(false);
    setAddingCustomPlatform(false);
    setNewPlatformName("");
    setProfileDraft({
      id: profile.id,
      name: profile.name,
      provider: profile.provider || PRESET_PLATFORMS[0],
      addedDate: /^\d{4}-\d{2}-\d{2}$/.test(profile.category)
        ? profile.category
        : todayDateInput(),
      icon: profile.icon || pickRandomIconId(),
      queuedPlatforms: [],
    });
    setProfileModalOpen(true);
  }

  function registerCustomPlatform(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return "";
    if (!availablePlatforms.includes(trimmed)) {
      const next = [...customPlatforms, trimmed];
      setCustomPlatforms(next);
      try {
        window.localStorage.setItem(CUSTOM_PLATFORMS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
    }
    return trimmed;
  }

  function handleAddCustomPlatform() {
    const trimmed = registerCustomPlatform(newPlatformName);
    if (!trimmed) return;
    setProfileDraft((prev) => ({ ...prev, provider: trimmed }));
    setNewPlatformName("");
    setAddingCustomPlatform(false);
  }

  function handleQueueCurrentPlatform() {
    const currentPlatform =
      addingCustomPlatform && newPlatformName.trim()
        ? registerCustomPlatform(newPlatformName)
        : profileDraft.provider;
    if (!currentPlatform) return;
    const currentDate = profileDraft.addedDate || todayDateInput();
    setProfileDraft((prev) => {
      const alreadyQueued = prev.queuedPlatforms.some(
        (item) => item.platform === currentPlatform && item.addedDate === currentDate,
      );
      if (alreadyQueued) return prev;
      return {
        ...prev,
        queuedPlatforms: [
          ...prev.queuedPlatforms,
          { platform: currentPlatform, addedDate: currentDate },
        ],
        addedDate: todayDateInput(),
      };
    });
    setNewPlatformName("");
    setAddingCustomPlatform(false);
    setPlatformMenuOpen(false);
  }

  function handleRemoveQueuedPlatform(index: number) {
    setProfileDraft((prev) => ({
      ...prev,
      queuedPlatforms: prev.queuedPlatforms.filter((_, i) => i !== index),
    }));
  }

  async function handleProfileSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFormError(null);
    const currentPlatform =
      addingCustomPlatform && newPlatformName.trim()
        ? registerCustomPlatform(newPlatformName)
        : profileDraft.provider;
    const currentDate = profileDraft.addedDate || todayDateInput();

    try {
      if (profileDraft.id !== null) {
        await onSaveProfile({
          id: profileDraft.id,
          name: profileDraft.name,
          provider: currentPlatform,
          category: currentDate,
          notes: "",
          icon: profileDraft.icon || pickRandomIconId(),
        });
        for (const extra of profileDraft.queuedPlatforms) {
          await onSaveProfile({
            id: null,
            name: profileDraft.name,
            provider: extra.platform,
            category: extra.addedDate,
            notes: "",
            icon: pickRandomIconId(),
          });
        }
      } else {
        const toCreate: PlatformEntryDraft[] = [...profileDraft.queuedPlatforms];
        const hasCurrent = toCreate.some(
          (item) => item.platform === currentPlatform && item.addedDate === currentDate,
        );
        if (!hasCurrent && currentPlatform) {
          toCreate.push({ platform: currentPlatform, addedDate: currentDate });
        }
        for (const item of toCreate) {
          await onSaveProfile({
            id: null,
            name: profileDraft.name,
            provider: item.platform,
            category: item.addedDate,
            notes: "",
            icon: pickRandomIconId(),
          });
        }
      }
      setProfileModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleEntrySubmit(event: FormEvent) {
    event.preventDefault();
    if (!entryDraft) return;
    const totalLimit = Number(entryDraft.total_limit);
    const usedAmount = Number(entryDraft.used_amount);
    if (!Number.isFinite(totalLimit) || totalLimit < 0 || !Number.isFinite(usedAmount) || usedAmount < 0) {
      setFormError("Total limit and used amount must be non-negative numbers.");
      return;
    }

    setBusy(true);
    setFormError(null);
    try {
      const nextResetIso = entryDraft.next_reset_at
        ? new Date(`${entryDraft.next_reset_at}T00:00:00.000Z`).toISOString()
        : null;
      await onSaveEntry({
        id: entryDraft.id,
        profile_id: entryDraft.profile_id,
        label: entryDraft.label,
        total_limit: totalLimit,
        used_amount: usedAmount,
        unit: entryDraft.unit || "credits",
        renewal_cadence: entryDraft.renewal_cadence,
        custom_interval_days:
          entryDraft.renewal_cadence === "custom_days"
            ? Math.max(1, Number(entryDraft.custom_interval_days) || 30)
            : null,
        next_reset_at: nextResetIso,
      });
      setEntryModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleUsageSubmit(event: FormEvent) {
    event.preventDefault();
    if (!usageTarget) return;
    const delta = Number(usageDelta);
    if (!Number.isFinite(delta)) {
      setFormError("Usage delta must be a valid number.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await onLogUsage(usageTarget.id, delta);
      setUsageTarget(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="accounts-view">
      <header className="view-header">
        <div>
          <h1 className="view-title">Profiles</h1>
          <p className="view-subtitle">
            Manage personal profiles, track remaining credits, and log renewals.
          </p>
        </div>
        <div className="view-actions">
          <label className="accounts-search" aria-label="Filter profiles or credit entries">
            <SearchIcon className="accounts-search-icon" width={15} height={15} />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter profiles…"
              aria-label="Filter profiles or credit entries"
            />
            {searchQuery ? (
              <button
                type="button"
                className="accounts-search-clear"
                onClick={() => {
                  setSearchQuery("");
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear filter"
              >
                ×
              </button>
            ) : (
              <kbd className="accounts-search-kbd" aria-hidden="true">
                Ctrl+K
              </kbd>
            )}
          </label>
          <button type="button" className="btn-secondary" onClick={openNewProfile}>
            + New Profile
          </button>
        </div>
      </header>

      <div className="toolbar-row">
        <div className="filter-group" role="tablist" aria-label="Account status filter">
          {(["all", "active", "inactive", "renewed"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={filter === tab}
              className={`filter-tab${filter === tab ? " is-active" : ""}`}
              onClick={() => onFilterChange(tab)}
            >
              {tab === "all"
                ? "All"
                : tab === "active"
                  ? "Active"
                  : tab === "inactive"
                    ? "Archived"
                    : "Renewed"}
            </button>
          ))}
        </div>
      </div>

      {profiles.length === 0 ? (
        <section className="empty-state-card">
          <h2>No profiles yet</h2>
          <p>
            Create your first profile (for example OpenAI, Cursor, or AWS) to start tracking credit
            limits and renewal dates.
          </p>
          <button type="button" className="btn-primary" onClick={openNewProfile}>
            Add your first profile
          </button>
        </section>
      ) : (
        <div className="accounts-stack">
          <section className="accounts-cards-section" aria-label="Profiles">
            <div className="panel-heading">
              <h2>Profiles ({groupedProfiles.length})</h2>
            </div>

            <div className="account-cards-grid">
              {groupedProfiles.map(({ key, primary, platforms, profileIds, rows }) => {
                const isSelected =
                  selectedProfileId !== null && profileIds.includes(selectedProfileId);

                return (
                  <article
                    key={key}
                    ref={(el) => {
                      if (el) cardRefs.current.set(primary.id, el);
                      else cardRefs.current.delete(primary.id);
                    }}
                    className={`account-card${isSelected ? " is-selected" : ""}${
                      primary.archived ? " is-archived" : ""
                    }`}
                  >
                    <div className="account-card-header">
                      <button
                        type="button"
                        className="account-card-header-toggle"
                        aria-expanded={isSelected}
                        onClick={() =>
                          setSelectedProfileId((prev) =>
                            prev !== null && profileIds.includes(prev) ? null : primary.id,
                          )
                        }
                      >
                        <span className="account-card-icon" aria-hidden="true">
                          <AccountIcon name={primary.icon} width={22} height={22} />
                        </span>
                        <span className="account-card-identity">
                          <strong className="account-card-name">{primary.name}</strong>
                        </span>
                      </button>

                      <div className="account-card-header-actions">
                        <span
                          className={`status-tag ${
                            primary.archived ? "status-warning" : "status-ok"
                          }`}
                        >
                          {primary.archived ? "Archived" : "Active"}
                        </span>
                        <button
                          type="button"
                          className="account-card-edit-btn"
                          onClick={() => openEditProfile(primary)}
                        >
                          Edit
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="account-card-body-btn"
                      aria-expanded={isSelected}
                      onClick={() =>
                        setSelectedProfileId((prev) =>
                          prev !== null && profileIds.includes(prev) ? null : primary.id,
                        )
                      }
                    >
                      {platforms.length > 0 ? (
                        <div className="card-platforms-list" aria-label="Platforms">
                          {platforms.map((platform) => (
                            <span key={platform} className="card-platform-pill">
                              <PlatformIcon platform={platform} width={14} height={14} />
                              <span>{platform}</span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="account-card-empty-hint">Click to view renewals</span>
                      )}
                    </button>

                    <div
                      className={`account-renewal-drawer${isSelected ? " is-open" : ""}`}
                      aria-hidden={!isSelected}
                    >
                      <div className="account-renewal-drawer-inner">
                        <div className="account-renewal-panel">
                          <div className="account-renewal-panel-title">Platform Renewals</div>
                          <ul className="account-renewal-list">
                            {rows.map((row) => {
                              const info = getPlatformRenewalInfo(
                                row,
                                entriesByProfile.get(row.id) ?? [],
                              );
                              return (
                                <li key={row.id} className="account-renewal-item">
                                  <div className="account-renewal-row-top">
                                    <span className="account-renewal-platform">
                                      <PlatformIcon platform={info.platform} width={14} height={14} />
                                      <span>{info.platform}</span>
                                    </span>
                                    <time className="account-renewal-time">{info.dateTimeLabel}</time>
                                  </div>
                                  <div className="account-renewal-bar-track" aria-hidden="true">
                                    <div
                                      className="account-renewal-bar-fill"
                                      style={{ width: `${info.progressPct}%` }}
                                    />
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

        </div>
      )}

      {profileModalOpen ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setProfileModalOpen(false)}>
          <div
            className="modal-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="profile-modal-title">
              {profileDraft.id ? "Edit Profile" : "New Profile"}
            </h2>
            {formError ? <p className="form-error">{formError}</p> : null}
            <form className="modal-form" onSubmit={handleProfileSubmit}>
              <label>
                <span>Account Name</span>
                <input
                  required
                  autoFocus
                  value={profileDraft.name}
                  onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })}
                  placeholder="e.g. Noman Personal"
                />
              </label>

              <div className="platform-field-group">
                <div className="platform-field-header">
                  <span>Platform</span>
                  <div className="platform-header-actions">
                    <button
                      type="button"
                      className="text-link-btn"
                      onClick={() => {
                        setPlatformMenuOpen(false);
                        setAddingCustomPlatform((prev) => !prev);
                      }}
                    >
                      {addingCustomPlatform ? "Back to list" : "+ Custom"}
                    </button>
                    <button
                      type="button"
                      className="add-platform-pill-btn"
                      onClick={handleQueueCurrentPlatform}
                    >
                      + Add Platform
                    </button>
                  </div>
                </div>

                {addingCustomPlatform ? (
                  <div className="platform-custom-row">
                    <input
                      value={newPlatformName}
                      onChange={(e) => setNewPlatformName(e.target.value)}
                      placeholder="Enter custom platform name"
                    />
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={handleAddCustomPlatform}
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <div className="themed-select-wrap">
                    <button
                      type="button"
                      className={`themed-select-trigger${platformMenuOpen ? " is-open" : ""}`}
                      aria-haspopup="listbox"
                      aria-expanded={platformMenuOpen}
                      onClick={() => setPlatformMenuOpen((prev) => !prev)}
                    >
                      <span>
                        <span className="platform-inline-label">
                          <PlatformIcon platform={profileDraft.provider} width={15} height={15} />
                          <span>{profileDraft.provider}</span>
                        </span>
                      </span>
                      <span className="themed-select-caret" aria-hidden="true">
                        ▾
                      </span>
                    </button>
                    {platformMenuOpen ? (
                      <ul
                        className="themed-select-menu"
                        role="listbox"
                        aria-label="Available platforms"
                      >
                        {availablePlatforms.map((platform) => {
                          const isSelected = profileDraft.provider === platform;
                          return (
                            <li key={platform} role="option" aria-selected={isSelected}>
                              <button
                                type="button"
                                className={`themed-select-option${isSelected ? " is-selected" : ""}`}
                                onClick={() => {
                                  setProfileDraft({ ...profileDraft, provider: platform });
                                  setPlatformMenuOpen(false);
                                }}
                              >
                                <span className="platform-inline-label">
                                  <PlatformIcon platform={platform} width={15} height={15} />
                                  <span>{platform}</span>
                                </span>
                                {isSelected ? <span className="option-check">✓</span> : null}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </div>
                )}
              </div>

              <label>
                <span>Date &amp; Day Added</span>
                <div className="date-day-row">
                  <input
                    type="date"
                    value={profileDraft.addedDate}
                    onChange={(e) =>
                      setProfileDraft({ ...profileDraft, addedDate: e.target.value })
                    }
                  />
                  <span className="day-badge">
                    {formatDayName(profileDraft.addedDate) || "Today"}
                  </span>
                </div>
              </label>

              {profileDraft.queuedPlatforms.length > 0 ? (
                <div className="queued-platforms-box">
                  <span className="queued-platforms-title">
                    Added Platforms ({profileDraft.queuedPlatforms.length})
                  </span>
                  <ul className="queued-platforms-list">
                    {profileDraft.queuedPlatforms.map((item, idx) => (
                      <li key={`${item.platform}-${item.addedDate}`} className="queued-platform-item">
                        <span className="queued-platform-info">
                          <strong>{item.platform}</strong>
                          <span>{formatAddedDateLabel(item.addedDate)}</span>
                        </span>
                        <button
                          type="button"
                          className="queued-platform-remove"
                          aria-label={`Remove ${item.platform}`}
                          onClick={() => handleRemoveQueuedPlatform(idx)}
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setProfileModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={busy}>
                  {busy ? "Saving..." : "Save Profile"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {entryModalOpen && entryDraft ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setEntryModalOpen(false)}>
          <div
            className="modal-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="entry-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="entry-modal-title">
              {entryDraft.id ? "Edit Credit Entry" : "Add Credit Entry"}
            </h2>
            {formError ? <p className="form-error">{formError}</p> : null}
            <form className="modal-form" onSubmit={handleEntrySubmit}>
              <label>
                <span>Profile</span>
                <select
                  value={entryDraft.profile_id}
                  onChange={(e) =>
                    setEntryDraft({ ...entryDraft, profile_id: Number(e.target.value) })
                  }
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Credit Label</span>
                <input
                  required
                  autoFocus
                  value={entryDraft.label}
                  onChange={(e) => setEntryDraft({ ...entryDraft, label: e.target.value })}
                  placeholder="e.g. Fast Requests"
                />
              </label>
              <div className="form-row-3">
                <label>
                  <span>Total Limit</span>
                  <input
                    required
                    type="number"
                    step="any"
                    min="0"
                    value={entryDraft.total_limit}
                    onChange={(e) =>
                      setEntryDraft({ ...entryDraft, total_limit: e.target.value })
                    }
                  />
                </label>
                <label>
                  <span>Used</span>
                  <input
                    required
                    type="number"
                    step="any"
                    min="0"
                    value={entryDraft.used_amount}
                    onChange={(e) =>
                      setEntryDraft({ ...entryDraft, used_amount: e.target.value })
                    }
                  />
                </label>
                <label>
                  <span>Unit</span>
                  <input
                    value={entryDraft.unit}
                    onChange={(e) => setEntryDraft({ ...entryDraft, unit: e.target.value })}
                    placeholder="credits"
                  />
                </label>
              </div>
              <div className="form-row-2">
                <label>
                  <span>Renewal Cadence</span>
                  <select
                    value={entryDraft.renewal_cadence}
                    onChange={(e) =>
                      setEntryDraft({
                        ...entryDraft,
                        renewal_cadence: e.target.value as RenewalCadence,
                      })
                    }
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="custom_days">Custom Days</option>
                    <option value="one_time">One-Time</option>
                  </select>
                </label>
                {entryDraft.renewal_cadence === "custom_days" ? (
                  <label>
                    <span>Interval (Days)</span>
                    <input
                      type="number"
                      min="1"
                      value={entryDraft.custom_interval_days}
                      onChange={(e) =>
                        setEntryDraft({ ...entryDraft, custom_interval_days: e.target.value })
                      }
                    />
                  </label>
                ) : (
                  <label>
                    <span>Next Reset Date (Optional)</span>
                    <input
                      type="date"
                      value={entryDraft.next_reset_at}
                      onChange={(e) =>
                        setEntryDraft({ ...entryDraft, next_reset_at: e.target.value })
                      }
                    />
                  </label>
                )}
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setEntryModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={busy}>
                  {busy ? "Saving..." : "Save Credit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {usageTarget ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setUsageTarget(null)}>
          <div
            className="modal-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="usage-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="usage-modal-title">Log Usage — {usageTarget.label}</h2>
            {formError ? <p className="form-error">{formError}</p> : null}
            <form className="modal-form" onSubmit={handleUsageSubmit}>
              <label>
                <span>Amount Used (+ to add, - to refund)</span>
                <input
                  required
                  autoFocus
                  type="number"
                  step="any"
                  value={usageDelta}
                  onChange={(e) => setUsageDelta(e.target.value)}
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setUsageTarget(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={busy}>
                  {busy ? "Updating..." : "Apply Usage"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
