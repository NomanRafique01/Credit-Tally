import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { SearchIcon } from "../components/Icons";
import {
  classifyCreditHealth,
  computeRemainingCredit,
  formatRenewalCountdown,
} from "../lib/creditFormatters";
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
  onToggleArchiveProfile: (profileId: number, archived: boolean) => Promise<void>;
  onSaveEntry: (input: CreditEntryInput) => Promise<CreditEntry>;
  onLogUsage: (entryId: number, delta: number) => Promise<CreditEntry>;
  onResetEntry: (entryId: number) => Promise<CreditEntry>;
  onDeleteEntry: (entryId: number) => Promise<void>;
};

type ProfileDraft = {
  id: number | null;
  name: string;
  provider: string;
  category: string;
  notes: string;
};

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
  provider: "",
  category: "",
  notes: "",
};

export function AccountsView({
  profiles,
  entries,
  filter,
  onFilterChange,
  onSaveProfile,
  onToggleArchiveProfile,
  onSaveEntry,
  onLogUsage,
}: AccountsViewProps) {
  const [selectedProfileId, setSelectedProfileId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>(EMPTY_PROFILE_DRAFT);

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryDraft, setEntryDraft] = useState<EntryDraft | null>(null);

  const [usageTarget, setUsageTarget] = useState<CreditEntry | null>(null);
  const [usageDelta, setUsageDelta] = useState("1");

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === "Escape") {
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

  function openNewProfile() {
    setFormError(null);
    setProfileDraft(EMPTY_PROFILE_DRAFT);
    setProfileModalOpen(true);
  }

  function openEditProfile(profile: Profile) {
    setFormError(null);
    setProfileDraft({
      id: profile.id,
      name: profile.name,
      provider: profile.provider,
      category: profile.category,
      notes: profile.notes,
    });
    setProfileModalOpen(true);
  }

  function openNewEntry(defaultProfileId?: number) {
    const fallbackProfile = defaultProfileId ?? selectedProfileId ?? profiles[0]?.id;
    if (!fallbackProfile) {
      openNewProfile();
      return;
    }
    setFormError(null);
    setEntryDraft({
      id: null,
      profile_id: fallbackProfile,
      label: "",
      total_limit: "100",
      used_amount: "0",
      unit: "credits",
      renewal_cadence: "monthly",
      custom_interval_days: "30",
      next_reset_at: "",
    });
    setEntryModalOpen(true);
  }

  async function handleProfileSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      await onSaveProfile({
        id: profileDraft.id,
        name: profileDraft.name,
        provider: profileDraft.provider,
        category: profileDraft.category,
        notes: profileDraft.notes,
      });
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
          <h1 className="view-title">Accounts &amp; Credit Balances</h1>
          <p className="view-subtitle">
            Manage personal profiles, track remaining credits, and log renewals.
          </p>
        </div>
        <div className="view-actions">
          <button type="button" className="btn-secondary" onClick={openNewProfile}>
            + New Profile
          </button>
        </div>
      </header>

      <div className="toolbar-row">
        <div className="search-field">
          <SearchIcon className="search-field-icon" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter profiles or credits (Ctrl+K)"
            aria-label="Filter profiles or credit entries"
          />
        </div>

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
        <div className="accounts-layout">
          <section className="profiles-panel" aria-label="Profiles">
            <div className="panel-heading">
              <h2>Profiles ({filteredProfiles.length})</h2>
            </div>

            <ul className="profile-list">
              {filteredProfiles.map((profile) => {
                const count = (entriesByProfile.get(profile.id) ?? []).length;
                const isSelected = selectedProfileId === profile.id;
                return (
                  <li
                    key={profile.id}
                    className={`profile-card${isSelected ? " is-selected" : ""}${
                      profile.archived ? " is-archived" : ""
                    }`}
                  >
                    <button
                      type="button"
                      className="profile-select-btn"
                      onClick={() =>
                        setSelectedProfileId((prev) => (prev === profile.id ? null : profile.id))
                      }
                    >
                      <div className="profile-card-top">
                        <strong>{profile.name}</strong>
                        <span className="tabular-count">{count}</span>
                      </div>
                      <span className="profile-meta">
                        {[profile.provider, profile.category].filter(Boolean).join(" · ") ||
                          "Personal"}
                      </span>
                    </button>
                    <div className="profile-card-actions">
                      <button
                        type="button"
                        className="inline-action-btn"
                        onClick={() => openEditProfile(profile)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="inline-action-btn"
                        onClick={() => void onToggleArchiveProfile(profile.id, !profile.archived)}
                      >
                        {profile.archived ? "Restore" : "Archive"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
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
                <span>Profile Name</span>
                <input
                  required
                  autoFocus
                  value={profileDraft.name}
                  onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })}
                  placeholder="e.g. OpenAI Personal"
                />
              </label>
              <div className="form-row-2">
                <label>
                  <span>Provider</span>
                  <input
                    value={profileDraft.provider}
                    onChange={(e) =>
                      setProfileDraft({ ...profileDraft, provider: e.target.value })
                    }
                    placeholder="e.g. OpenAI"
                  />
                </label>
                <label>
                  <span>Category</span>
                  <input
                    value={profileDraft.category}
                    onChange={(e) =>
                      setProfileDraft({ ...profileDraft, category: e.target.value })
                    }
                    placeholder="e.g. AI / Cloud"
                  />
                </label>
              </div>
              <label>
                <span>Notes</span>
                <textarea
                  rows={2}
                  value={profileDraft.notes}
                  onChange={(e) => setProfileDraft({ ...profileDraft, notes: e.target.value })}
                  placeholder="Optional billing notes"
                />
              </label>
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
