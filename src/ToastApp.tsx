import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useCallback, useEffect, useState } from "react";
import { RenewalBannerCard, type RenewalBannerItem } from "./components/RenewalBanner";
import { formatDateTime12Hr } from "./lib/timeUtils";
import "./App.css";

interface ToastPayload {
  id: string;
  account_name: string;
  platform_name: string;
  renewal_date: string;
  notification_id?: number;
}

function toBannerItem(payload: ToastPayload): RenewalBannerItem {
  return {
    id: payload.id,
    accountName: payload.account_name,
    platformName: payload.platform_name,
    renewalDate: formatDateTime12Hr(payload.renewal_date),
    notificationId: payload.notification_id,
  };
}

export function ToastApp() {
  const [item, setItem] = useState<RenewalBannerItem | null>(null);

  useEffect(() => {
    let active = true;
    void invoke<ToastPayload | null>("take_pending_toast")
      .then((payload) => {
        if (active && payload) {
          setItem(toBannerItem(payload));
        }
      })
      .catch(() => undefined);

    const unlistenPromise = listen<ToastPayload>("show-toast", (event) => {
      if (active && event.payload) {
        setItem(toBannerItem(event.payload));
      }
    });

    return () => {
      active = false;
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  const handleDismiss = useCallback((dismissed: RenewalBannerItem) => {
    setItem(null);
    if (dismissed.notificationId !== undefined) {
      void invoke("acknowledge_notification", { notificationId: dismissed.notificationId }).catch(
        () => undefined,
      );
    }
    void getCurrentWindow()
      .hide()
      .catch(() => undefined);
  }, []);

  const handleView = useCallback((selected: RenewalBannerItem) => {
    setItem(null);
    if (selected.notificationId !== undefined) {
      void invoke("acknowledge_notification", { notificationId: selected.notificationId }).catch(
        () => undefined,
      );
    }
    void invoke("focus_main_account", { accountName: selected.accountName }).catch(() => undefined);
    void getCurrentWindow()
      .hide()
      .catch(() => undefined);
  }, []);

  if (!item) {
    return null;
  }

  return (
    <div className="toast-window-root">
      <RenewalBannerCard
        key={item.id}
        item={item}
        durationMs={4500}
        onView={handleView}
        onDismiss={handleDismiss}
      />
    </div>
  );
}
