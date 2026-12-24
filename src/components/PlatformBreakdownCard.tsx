import { useMemo } from "react";
import type { Profile } from "../lib/ipc";
import { ChevronRightIcon, ReportsIcon } from "./Icons";
import { PlatformIcon } from "./PlatformIcon";

type PlatformBreakdownCardProps = {
  profiles: Profile[];
  onViewAll: () => void;
  onSelectPlatform: (platform: string) => void;
};

const BREAKDOWN_TONES = [
  "tone-teal",
  "tone-forest",
  "tone-amber",
  "tone-plum",
  "tone-bronze",
  "tone-slate",
] as const;

export function PlatformBreakdownCard({
  profiles,
  onViewAll,
  onSelectPlatform,
}: PlatformBreakdownCardProps) {
  const breakdown = useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>();
    for (const p of profiles) {
      if (p.archived) continue;
      const raw = p.provider.trim() || "General";
      const key = raw.toLowerCase();
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { label: raw, count: 1 });
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, 6);
  }, [profiles]);

  const maxCount = breakdown[0]?.count ?? 1;

  return (
    <section className="dashboard-card platform-breakdown-card" aria-labelledby="platform-breakdown-title">
      <div className="dashboard-card-header">
        <div className="dashboard-card-title-group">
          <span className="dashboard-card-icon" aria-hidden="true">
            <ReportsIcon />
          </span>
          <h2 id="platform-breakdown-title">Platform Breakdown</h2>
        </div>
        <button type="button" className="text-link-btn" onClick={onViewAll}>
          <span>View All</span>
          <ChevronRightIcon />
        </button>
      </div>

      {breakdown.length === 0 ? (
        <div className="dashboard-empty-state">
          <span className="dashboard-empty-icon" aria-hidden="true">
            <ReportsIcon />
          </span>
          <strong className="dashboard-empty-title">No platforms yet</strong>
          <p className="dashboard-empty-copy">
            Add an account to see your platform breakdown.
          </p>
        </div>
      ) : (
        <ul className="platform-breakdown-list">
          {breakdown.map((item, idx) => {
            const pct = Math.max(10, Math.round((item.count / maxCount) * 100));
            const tone = BREAKDOWN_TONES[idx % BREAKDOWN_TONES.length];
            return (
              <li key={item.label}>
                <button
                  type="button"
                  className="platform-breakdown-row"
                  onClick={() => onSelectPlatform(item.label)}
                >
                  <span className={`platform-breakdown-badge ${tone}`} aria-hidden="true">
                    <PlatformIcon platform={item.label} width={15} height={15} />
                  </span>
                  <div className="platform-breakdown-meta">
                    <div className="platform-breakdown-top">
                      <span className="platform-breakdown-name">{item.label}</span>
                      <span className="platform-breakdown-count">{item.count}</span>
                    </div>
                    <div className="platform-breakdown-bar-track" aria-hidden="true">
                      <div
                        className={`platform-breakdown-bar-fill ${tone}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
