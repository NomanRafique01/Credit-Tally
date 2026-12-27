export interface NotificationHistoryItem {
  id: string;
  accountName: string;
  platformName: string;
  renewalDate: string;
  firedAt: string;
  notificationId?: number;
}

const STORAGE_KEY = "tally.notification_history.v3";
const MAX_HISTORY_ITEMS = 200;

export function loadNotificationHistory(): NotificationHistoryItem[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return [];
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
  if (
    prev.some(
      (existing) =>
        existing.id === item.id ||
        (item.notificationId !== undefined && existing.notificationId === item.notificationId) ||
        (existing.accountName === item.accountName &&
          existing.platformName === item.platformName &&
          existing.renewalDate === item.renewalDate &&
          Math.abs(new Date(existing.firedAt).getTime() - new Date(item.firedAt).getTime()) < 60_000),
    )
  ) {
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
