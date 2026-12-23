export interface NotificationHistoryItem {
  id: string;
  accountName: string;
  platformName: string;
  detail: string;
  firedAt: string;
  notificationId?: number;
}

const STORAGE_KEY = "tally.notification_history.v2";
const MAX_HISTORY_ITEMS = 200;

const SAMPLE_HISTORY: NotificationHistoryItem[] = [
  {
    id: "sample-claude-1",
    accountName: "Personal",
    platformName: "Claude",
    detail: "Credits reset · Next renewal cycle started.",
    firedAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
  },
  {
    id: "sample-cursor-2",
    accountName: "Work",
    platformName: "Cursor",
    detail: "Credits reset and ready to use.",
    firedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "sample-chatgpt-3",
    accountName: "Studio",
    platformName: "ChatGPT",
    detail: "Monthly allowance renewed.",
    firedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  },
];

export function loadNotificationHistory(): NotificationHistoryItem[] {
  if (typeof window === "undefined" || !window.localStorage) return SAMPLE_HISTORY;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      saveNotificationHistory(SAMPLE_HISTORY);
      return SAMPLE_HISTORY;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as NotificationHistoryItem[]) : [];
  } catch {
    return [];
  }
}

export function saveNotificationHistory(items: NotificationHistoryItem[]): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Ignore storage quota errors
  }
}

export function appendNotificationHistory(
  prev: NotificationHistoryItem[],
  item: NotificationHistoryItem,
): NotificationHistoryItem[] {
  if (prev.some((existing) => existing.id === item.id)) {
    return prev;
  }
  const next = [item, ...prev].slice(0, MAX_HISTORY_ITEMS);
  saveNotificationHistory(next);
  return next;
}

export function clearNotificationHistory(): NotificationHistoryItem[] {
  saveNotificationHistory([]);
  return [];
}

export function loadSampleNotificationHistory(): NotificationHistoryItem[] {
  const samples = SAMPLE_HISTORY.map((item, idx) => ({
    ...item,
    id: `${item.id}-${Date.now()}-${idx}`,
  }));
  saveNotificationHistory(samples);
  return samples;
}
