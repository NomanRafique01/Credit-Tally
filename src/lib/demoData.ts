import type { CreditEntry, Profile } from "./ipc";

export function createDemoAccountData(now = new Date()): {
  profiles: Profile[];
  entries: CreditEntry[];
} {
  const daysFromNow = (days: number, hour = 10) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  };

  const created = daysFromNow(-24, 9);

  const profiles: Profile[] = [
    {
      id: -101,
      name: "Karam",
      provider: "Cursor",
      category: created.slice(0, 10),
      notes: "",
      icon: "cursor",
      archived: false,
      created_at: created,
      updated_at: created,
    },
    {
      id: -102,
      name: "Karam",
      provider: "Claude Code",
      category: created.slice(0, 10),
      notes: "",
      icon: "claude code",
      archived: false,
      created_at: created,
      updated_at: created,
    },
    {
      id: -103,
      name: "Karam",
      provider: "Antigravity",
      category: created.slice(0, 10),
      notes: "",
      icon: "antigravity",
      archived: false,
      created_at: created,
      updated_at: created,
    },
    {
      id: -201,
      name: "Studio",
      provider: "Codex",
      category: created.slice(0, 10),
      notes: "",
      icon: "codex",
      archived: false,
      created_at: created,
      updated_at: created,
    },
    {
      id: -202,
      name: "Studio",
      provider: "Copilot",
      category: created.slice(0, 10),
      notes: "",
      icon: "copilot",
      archived: false,
      created_at: created,
      updated_at: created,
    },
    {
      id: -301,
      name: "Work",
      provider: "Muse",
      category: created.slice(0, 10),
      notes: "",
      icon: "muse",
      archived: false,
      created_at: created,
      updated_at: created,
    },
  ];

  const entries: CreditEntry[] = [
    {
      id: -1001,
      profile_id: -101,
      label: "Cursor Pro",
      total_limit: 500,
      used_amount: 420,
      unit: "req",
      renewal_cadence: "monthly",
      custom_interval_days: null,
      next_reset_at: daysFromNow(1, 9),
      last_reset_at: null,
      status: "upcoming",
      created_at: created,
      updated_at: created,
    },
    {
      id: -1002,
      profile_id: -102,
      label: "Claude Max",
      total_limit: 1000,
      used_amount: 640,
      unit: "credits",
      renewal_cadence: "weekly",
      custom_interval_days: null,
      next_reset_at: daysFromNow(3, 14),
      last_reset_at: null,
      status: "upcoming",
      created_at: created,
      updated_at: created,
    },
    {
      id: -1003,
      profile_id: -103,
      label: "Antigravity Quota",
      total_limit: 300,
      used_amount: 90,
      unit: "runs",
      renewal_cadence: "monthly",
      custom_interval_days: null,
      next_reset_at: daysFromNow(6, 18),
      last_reset_at: null,
      status: "ok",
      created_at: created,
      updated_at: created,
    },
    {
      id: -2001,
      profile_id: -201,
      label: "Codex Team",
      total_limit: 400,
      used_amount: 400,
      unit: "tasks",
      renewal_cadence: "monthly",
      custom_interval_days: null,
      next_reset_at: daysFromNow(-1, 11),
      last_reset_at: null,
      status: "overdue",
      created_at: created,
      updated_at: created,
    },
    {
      id: -2002,
      profile_id: -202,
      label: "Copilot Business",
      total_limit: 250,
      used_amount: 0,
      unit: "req",
      renewal_cadence: "monthly",
      custom_interval_days: null,
      next_reset_at: daysFromNow(30, 16),
      last_reset_at: now.toISOString(),
      status: "ok",
      created_at: created,
      updated_at: now.toISOString(),
    },
    {
      id: -3001,
      profile_id: -301,
      label: "Muse Studio",
      total_limit: 200,
      used_amount: 70,
      unit: "credits",
      renewal_cadence: "monthly",
      custom_interval_days: null,
      next_reset_at: daysFromNow(2, 12),
      last_reset_at: null,
      status: "upcoming",
      created_at: created,
      updated_at: created,
    },
  ];

  return { profiles, entries };
}
