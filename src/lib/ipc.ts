import { invoke } from "@tauri-apps/api/core";

export type RenewalCadence = "daily" | "weekly" | "monthly" | "custom_days" | "one_time";

export type CreditStatus = "ok" | "upcoming" | "overdue" | "exhausted";

export interface Profile {
  id: number;
  name: string;
  provider: string;
  category: string;
  notes: string;
  icon: string;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProfileInput {
  id?: number | null;
  name: string;
  provider: string;
  category: string;
  notes: string;
  icon?: string | null;
}

export interface CreditEntry {
  id: number;
  profile_id: number;
  label: string;
  total_limit: number;
  used_amount: number;
  unit: string;
  renewal_cadence: RenewalCadence;
  custom_interval_days: number | null;
  next_reset_at: string | null;
  last_reset_at: string | null;
  status: CreditStatus;
  created_at: string;
  updated_at: string;
}

export interface CreditEntryInput {
  id?: number | null;
  profile_id: number;
  label: string;
  total_limit: number;
  used_amount: number;
  unit: string;
  renewal_cadence: RenewalCadence;
  custom_interval_days?: number | null;
  next_reset_at?: string | null;
}

export interface DashboardSummary {
  profile_count: number;
  entry_count: number;
  upcoming_count: number;
  overdue_count: number;
}

export interface AppSettings {
  upcoming_window_hours: number;
  default_lead_minutes: number;
  notifications_enabled: boolean;
  currency_unit: string;
  theme: string;
}

export interface ReminderRule {
  id: number;
  entry_id: number;
  lead_minutes: number;
  enabled: boolean;
  last_notified_at: string | null;
}

export interface ReminderRuleInput {
  id?: number | null;
  entry_id: number;
  lead_minutes: number;
  enabled: boolean;
}

export interface NotificationLogItem {
  id: number;
  rule_id: number;
  entry_id: number;
  title: string;
  body: string;
  fired_at: string;
  acknowledged: boolean;
}

export type CommandErrorCode = "validation" | "not_found" | "database" | "unknown";

export interface CommandErrorPayload {
  code: CommandErrorCode;
  message: string;
}

export class IpcError extends Error {
  readonly code: CommandErrorCode;

  constructor(code: CommandErrorCode, message: string) {
    super(message);
    this.name = "IpcError";
    this.code = code;
  }
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function toIpcError(err: unknown): IpcError {
  if (err instanceof IpcError) {
    return err;
  }
  if (typeof err === "object" && err !== null && "code" in err && "message" in err) {
    const payload = err as Partial<CommandErrorPayload>;
    const code =
      payload.code === "validation" ||
      payload.code === "not_found" ||
      payload.code === "database"
        ? payload.code
        : "unknown";
    return new IpcError(code, String(payload.message ?? "Unknown IPC error"));
  }
  if (err instanceof Error) {
    return new IpcError("unknown", err.message);
  }
  return new IpcError("unknown", String(err));
}

async function callCommand<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (err) {
    throw toIpcError(err);
  }
}

export function getDashboardSummary(): Promise<DashboardSummary> {
  return callCommand<DashboardSummary>("get_dashboard_summary");
}

export function listProfiles(includeArchived = false): Promise<Profile[]> {
  return callCommand<Profile[]>("list_profiles", { includeArchived });
}

export function createProfile(input: Omit<ProfileInput, "id">): Promise<Profile> {
  return callCommand<Profile>("create_profile", { input: { ...input, id: null } });
}

export function updateProfile(input: ProfileInput & { id: number }): Promise<Profile> {
  return callCommand<Profile>("update_profile", { input });
}

export function archiveProfile(profileId: number, archived = true): Promise<void> {
  return callCommand<void>("archive_profile", { profileId, archived });
}

export function deleteProfile(profileId: number): Promise<void> {
  return callCommand<void>("delete_profile", { profileId });
}

export function listCreditEntries(profileId?: number): Promise<CreditEntry[]> {
  return callCommand<CreditEntry[]>("list_credit_entries", {
    profileId: profileId ?? null,
  });
}

export function upsertCreditEntry(input: CreditEntryInput): Promise<CreditEntry> {
  return callCommand<CreditEntry>("upsert_credit_entry", {
    input: {
      ...input,
      id: input.id ?? null,
      custom_interval_days: input.custom_interval_days ?? null,
      next_reset_at: input.next_reset_at ?? null,
    },
  });
}

export function adjustUsage(entryId: number, delta: number): Promise<CreditEntry> {
  return callCommand<CreditEntry>("adjust_usage", { entryId, delta });
}

export function resetCreditEntry(entryId: number): Promise<CreditEntry> {
  return callCommand<CreditEntry>("reset_credit_entry", { entryId });
}

export function deleteCreditEntry(entryId: number): Promise<void> {
  return callCommand<void>("delete_credit_entry", { entryId });
}

export function getSettings(): Promise<AppSettings> {
  return callCommand<AppSettings>("get_settings");
}

export function updateSettings(settings: AppSettings): Promise<AppSettings> {
  return callCommand<AppSettings>("update_settings", { settings });
}

export function listReminderRules(entryId: number): Promise<ReminderRule[]> {
  return callCommand<ReminderRule[]>("list_reminder_rules", { entryId });
}

export function upsertReminderRule(input: ReminderRuleInput): Promise<ReminderRule> {
  return callCommand<ReminderRule>("upsert_reminder_rule", {
    input: {
      ...input,
      id: input.id ?? null,
    },
  });
}

export function listNotifications(limit = 50): Promise<NotificationLogItem[]> {
  return callCommand<NotificationLogItem[]>("list_notifications", { limit });
}

export function acknowledgeNotification(notificationId: number): Promise<void> {
  return callCommand<void>("acknowledge_notification", { notificationId });
}
