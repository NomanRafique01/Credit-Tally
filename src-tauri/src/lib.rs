pub mod commands;
pub mod db;
pub mod scheduler;

use std::sync::Mutex;

use db::Database;
use scheduler::SchedulerSignal;
use serde::{Deserialize, Serialize};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Position, Size, WebviewUrl,
    WebviewWindowBuilder, WindowEvent,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToastPayload {
    pub id: String,
    pub account_name: String,
    pub platform_name: String,
    pub renewal_date: String,
    pub notification_id: Option<i64>,
}

#[derive(Default)]
pub struct PendingToastState(pub Mutex<Option<ToastPayload>>);

#[tauri::command]
fn take_pending_toast(state: tauri::State<'_, PendingToastState>) -> Option<ToastPayload> {
    state.0.lock().ok().and_then(|mut guard| guard.take())
}

#[tauri::command]
fn focus_main_account(app: AppHandle, account_name: String) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        let _ = window.emit("open-account-from-toast", account_name);
    }
}

pub fn show_notification_toast(app: &AppHandle, payload: ToastPayload) {
    let main_is_active = app
        .get_webview_window("main")
        .map(|w| {
            w.is_visible().unwrap_or(false)
                && w.is_focused().unwrap_or(false)
                && !w.is_minimized().unwrap_or(false)
        })
        .unwrap_or(false);

    if main_is_active {
        return;
    }

    if let Some(state) = app.try_state::<PendingToastState>() {
        if let Ok(mut guard) = state.0.lock() {
            *guard = Some(payload.clone());
        }
    }

    let app_handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        let toast_width = 368.0_f64;
        let toast_height = 72.0_f64;

        let toast_window = match app_handle.get_webview_window("notification-toast") {
            Some(win) => win,
            None => match WebviewWindowBuilder::new(
                &app_handle,
                "notification-toast",
                WebviewUrl::App("index.html?window=toast".into()),
            )
            .title("Credit Tally Notification")
            .decorations(false)
            .transparent(true)
            .shadow(false)
            .background_color(tauri::window::Color(0, 0, 0, 0))
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false)
            .focused(false)
            .inner_size(toast_width, toast_height)
            .visible(false)
            .build()
            {
                Ok(win) => win,
                Err(_) => return,
            },
        };

        if let Ok(Some(monitor)) = toast_window
            .primary_monitor()
            .or_else(|_| toast_window.current_monitor())
        {
            let scale = monitor.scale_factor();
            let safe_scale = if scale > 0.0 { scale } else { 1.0 };
            let work = monitor.work_area();
            let work_x = (work.position.x as f64) / safe_scale;
            let work_y = (work.position.y as f64) / safe_scale;
            let work_w = (work.size.width as f64) / safe_scale;
            let work_h = (work.size.height as f64) / safe_scale;

            let x = (work_x + work_w - toast_width - 24.0).max(work_x + 8.0);
            let y = (work_y + work_h - toast_height - 56.0).max(work_y + 8.0);
            let _ = toast_window.set_position(Position::Logical(LogicalPosition::new(x, y)));
        }

        let _ = app_handle.emit_to("notification-toast", "show-toast", &payload);
        let _ = toast_window.show();
    });
}

#[derive(Debug, Serialize)]
pub struct AppInfo {
    pub name: &'static str,
    pub version: &'static str,
}

#[tauri::command]
fn app_info() -> AppInfo {
    AppInfo {
        name: "Credit Tally",
        version: env!("CARGO_PKG_VERSION"),
    }
}

/// Computes responsive initial logical window dimensions clamped to 88% of the active monitor's
/// logical area so smaller laptops and high-DPI displays never clip the window frame.
pub fn compute_clamped_logical_size(
    monitor_physical_width: u32,
    monitor_physical_height: u32,
    scale_factor: f64,
    desired_width: f64,
    desired_height: f64,
) -> (f64, f64) {
    let safe_scale = if scale_factor > 0.0 {
        scale_factor
    } else {
        1.0
    };
    let logical_w = (monitor_physical_width as f64) / safe_scale;
    let logical_h = (monitor_physical_height as f64) / safe_scale;

    let max_w = (logical_w * 0.88).max(360.0);
    let max_h = (logical_h * 0.88).max(540.0);

    (
        desired_width.min(max_w).max(360.0),
        desired_height.min(max_h).max(540.0),
    )
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| std::io::Error::other(e.to_string()))?;
            let database = Database::open(&data_dir.join("credit-tally.db"))
                .map_err(|e| std::io::Error::other(e.to_string()))?;
            app.manage(database);
            app.manage(PendingToastState::default());

            let signal = SchedulerSignal::new();
            app.manage(signal.clone());
            scheduler::spawn_scheduler(app.handle().clone(), signal.clone());

            let show_item =
                MenuItem::with_id(app, "show", "Open Credit Tally", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let tray_signal = signal.clone();
            let _tray = TrayIconBuilder::new()
                .icon(tauri::include_image!("icons/icon.png"))
                .tooltip("Credit Tally")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.unminimize();
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    "quit" => {
                        tray_signal.shutdown();
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        if let Some(window) = tray.app_handle().get_webview_window("main") {
                            let _ = window.unminimize();
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                })
                .build(app)?;

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_icon(tauri::include_image!("icons/icon.png"));
                if let Ok(Some(monitor)) = window.current_monitor() {
                    let size = monitor.size();
                    let scale = monitor.scale_factor();
                    let (w, h) =
                        compute_clamped_logical_size(size.width, size.height, scale, 1180.0, 760.0);
                    let _ = window.set_size(Size::Logical(LogicalSize::new(w, h)));
                    let _ = window.center();
                }
                let _ = window.show();
            }

            let _ = WebviewWindowBuilder::new(
                app,
                "notification-toast",
                WebviewUrl::App("index.html?window=toast".into()),
            )
            .title("Credit Tally Notification")
            .decorations(false)
            .transparent(true)
            .shadow(false)
            .background_color(tauri::window::Color(0, 0, 0, 0))
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false)
            .focused(false)
            .inner_size(368.0, 72.0)
            .visible(false)
            .build();

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .invoke_handler(tauri::generate_handler![
            app_info,
            take_pending_toast,
            focus_main_account,
            commands::get_dashboard_summary,
            commands::list_profiles,
            commands::create_profile,
            commands::update_profile,
            commands::archive_profile,
            commands::delete_profile,
            commands::list_credit_entries,
            commands::upsert_credit_entry,
            commands::adjust_usage,
            commands::reset_credit_entry,
            commands::delete_credit_entry,
            commands::get_settings,
            commands::update_settings,
            commands::list_reminder_rules,
            commands::upsert_reminder_rule,
            commands::list_notifications,
            commands::acknowledge_notification
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::compute_clamped_logical_size;

    #[test]
    fn keeps_desired_size_on_large_display() {
        let (w, h) = compute_clamped_logical_size(1920, 1080, 1.0, 1120.0, 760.0);
        assert_eq!((w, h), (1120.0, 760.0));
    }

    #[test]
    fn clamps_window_on_small_or_high_dpi_display() {
        let (w, h) = compute_clamped_logical_size(1366, 768, 1.0, 1120.0, 760.0);
        assert_eq!(w, 1120.0);
        assert!((h - 768.0 * 0.88).abs() < 0.01);

        let (min_w, min_h) = compute_clamped_logical_size(1280, 720, 1.25, 1120.0, 760.0);
        assert!((min_w - 1024.0 * 0.88).abs() < 0.01);
        assert_eq!(min_h, 540.0);
    }

    #[test]
    fn handles_invalid_scale_and_tiny_displays_safely() {
        let (w, h) = compute_clamped_logical_size(320, 480, 0.0, 1120.0, 760.0);
        assert_eq!((w, h), (360.0, 540.0));
    }
}
