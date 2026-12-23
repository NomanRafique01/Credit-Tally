import { useEffect, useRef } from "react";
import { ChevronDownIcon, RemindersIcon, SearchIcon } from "./Icons";

type TopBarProps = {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  reminderCount: number;
  onOpenReminders: () => void;
  onOpenProfiles: () => void;
};

export function TopBar({
  searchQuery,
  onSearchChange,
  reminderCount,
  onOpenReminders,
  onOpenProfiles,
}: TopBarProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <header className="top-bar">
      <label className="search-field" aria-label="Search accounts, tools, services">
        <SearchIcon className="search-icon" />
        <input
          ref={searchInputRef}
          className="search-input"
          type="search"
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search accounts, tools, services."
        />
        <kbd className="search-shortcut" aria-hidden="true">
          Ctrl+K
        </kbd>
      </label>

      <div className="top-bar-actions">
        <button
          type="button"
          className="icon-action-btn"
          aria-label={`Reminders (${reminderCount} pending)`}
          onClick={onOpenReminders}
        >
          <RemindersIcon />
          {reminderCount > 0 ? <span className="badge-dot">{reminderCount}</span> : null}
        </button>

        <button
          type="button"
          className="user-pill-btn"
          aria-label="Switch profile or workspace"
          onClick={onOpenProfiles}
        >
          <span className="user-avatar" aria-hidden="true">
            CT
          </span>
          <ChevronDownIcon />
        </button>
      </div>
    </header>
  );
}
