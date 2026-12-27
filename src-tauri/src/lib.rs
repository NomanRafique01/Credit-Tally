pub mod commands;
pub mod db;
pub mod hotkey;
pub mod scheduler;

use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};

use db::Database;
use scheduler::SchedulerSignal;
use serde::{Deserialize, Serialize};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Position, RunEvent, Size,
    WebviewUrl, WebviewWindowBuilder, WindowEvent,
};

static ALLOW_EXIT: AtomicBool = AtomicBool::new(false);

#[cfg(target_os = "windows")]
mod single_instance {
    const ERROR_ALREADY_EXISTS: u32 = 183;
    const SW_HIDE: i32 = 0;
    const SW_MAXIMIZE: i32 = 3;
    const SW_SHOW: i32 = 5;
    const SW_MINIMIZE: i32 = 6;
    const SW_RESTORE: i32 = 9;

    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn CreateMutexW(
            lp_mutex_attributes: *mut core::ffi::c_void,
            b_initial_owner: i32,
            lp_name: *const u16,
        ) -> *mut core::ffi::c_void;
        fn GetLastError() -> u32;
        fn GetCurrentThreadId() -> u32;
    }

    #[link(name = "user32")]
    unsafe extern "system" {
        fn FindWindowW(
            lp_class_name: *const u16,
            lp_window_name: *const u16,
        ) -> *mut core::ffi::c_void;
        fn ShowWindow(h_wnd: *mut core::ffi::c_void, n_cmd_show: i32) -> i32;
        fn IsZoomed(h_wnd: *mut core::ffi::c_void) -> i32;
        fn SetForegroundWindow(h_wnd: *mut core::ffi::c_void) -> i32;
        fn GetForegroundWindow() -> *mut core::ffi::c_void;
        fn GetWindowThreadProcessId(
            h_wnd: *mut core::ffi::c_void,
            lpdw_process_id: *mut u32,
        ) -> u32;
        fn AttachThreadInput(id_attach: u32, id_attach_to: u32, f_attach: i32) -> i32;
        fn BringWindowToTop(h_wnd: *mut core::ffi::c_void) -> i32;
    }

    pub fn hide_hwnd(hwnd: *mut core::ffi::c_void) {
        if !hwnd.is_null() {
            unsafe {
                ShowWindow(hwnd, SW_HIDE);
            }
        }
    }

    pub fn minimize_hwnd(hwnd: *mut core::ffi::c_void) {
        if !hwnd.is_null() {
            unsafe {
                ShowWindow(hwnd, SW_MINIMIZE);
            }
        }
    }

    pub fn toggle_maximize_hwnd(hwnd: *mut core::ffi::c_void) -> bool {
        if hwnd.is_null() {
            return false;
        }
        unsafe {
            if IsZoomed(hwnd) != 0 {
                ShowWindow(hwnd, SW_RESTORE);
                false
            } else {
                ShowWindow(hwnd, SW_MAXIMIZE);
                true
            }
        }
    }

    fn to_wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    pub fn acquire_or_focus_existing(focus_if_exists: bool) -> bool {
        let mutex_name = to_wide("Local\\CreditTallyDesktopSingleInstanceMutex");
        unsafe {
            let handle = CreateMutexW(core::ptr::null_mut(), 1, mutex_name.as_ptr());
            if !handle.is_null() && GetLastError() == ERROR_ALREADY_EXISTS {
                if focus_if_exists {
                    let title = to_wide("Credit Tally");
                    let hwnd = FindWindowW(core::ptr::null(), title.as_ptr());
                    if !hwnd.is_null() {
                        ShowWindow(hwnd, SW_SHOW);
                        ShowWindow(hwnd, SW_RESTORE);
                        SetForegroundWindow(hwnd);
                    }
                }
                return false;
            }
            let _ = handle;
        }
        true
    }

    pub fn force_focus_hwnd(hwnd: *mut core::ffi::c_void) {
        if hwnd.is_null() {
            return;
        }
        unsafe {
            let fg_hwnd = GetForegroundWindow();
            let fg_thread = if !fg_hwnd.is_null() {
                GetWindowThreadProcessId(fg_hwnd, core::ptr::null_mut())
            } else {
                0
            };
            let cur_thread = GetCurrentThreadId();
            let attached = fg_thread != 0
                && fg_thread != cur_thread
                && AttachThreadInput(cur_thread, fg_thread, 1) != 0;
            ShowWindow(hwnd, SW_SHOW);
            BringWindowToTop(hwnd);
            SetForegroundWindow(hwnd);
            if attached {
                AttachThreadInput(cur_thread, fg_thread, 0);
            }
        }
    }
}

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

fn shutdown_and_exit(app: &AppHandle) {
    ALLOW_EXIT.store(true, Ordering::SeqCst);
    if let Some(signal) = app.try_state::<SchedulerSignal>() {
        signal.shutdown();
    }
    for label in ["quick-add-account", "notification-toast"] {
        if let Some(win) = app.get_webview_window(label) {
            let _ = win.close();
        }
    }
    app.exit(0);
}

fn show_main_window_internal(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[tauri::command]
fn focus_main_account(app: AppHandle, account_name: String) {
    show_main_window_internal(&app);
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.emit("open-account-from-toast", account_name);
    }
}

fn position_random(win: &tauri::WebviewWindow, win_w: f64, win_h: f64) {
    if let Ok(Some(monitor)) = win.primary_monitor().or_else(|_| win.current_monitor()) {
        let scale = monitor.scale_factor();
        let safe_scale = if scale > 0.0 { scale } else { 1.0 };
        let work = monitor.work_area();
        let work_x = (work.position.x as f64) / safe_scale;
        let work_y = (work.position.y as f64) / safe_scale;
        let work_w = (work.size.width as f64) / safe_scale;
        let work_h = (work.size.height as f64) / safe_scale;

        let margin = 24.0;
        let max_dx = (work_w - win_w - margin * 2.0).max(0.0);
        let max_dy = (work_h - win_h - margin * 2.0).max(0.0);

        let seed = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos() as u64)
            .unwrap_or(0x5eed);
        let rx = ((seed
            .wrapping_mul(6364136223846793005)
            .wrapping_add(1442695040888963407)
            >> 32) as f64)
            / (u32::MAX as f64);
        let ry = ((seed
            .rotate_left(17)
            .wrapping_mul(2862933555777941757)
            .wrapping_add(3037000493)
            >> 32) as f64)
            / (u32::MAX as f64);

        let x = work_x + margin + max_dx * rx;
        let y = work_y + margin + max_dy * ry;
        let _ = win.set_position(Position::Logical(LogicalPosition::new(x, y)));
    }
}

fn focus_window_reliably(win: &tauri::WebviewWindow) {
    let _ = win.show();
    #[cfg(target_os = "windows")]
    if let Ok(hwnd) = win.hwnd() {
        single_instance::force_focus_hwnd(hwnd.0);
    }
    let _ = win.set_focus();
}

pub fn toggle_quick_add_account_window(app: &AppHandle) {
    let app_handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        let win_w = 396.0;
        let win_h = 450.0;
        if let Some(win) = app_handle.get_webview_window("quick-add-account") {
            if win.is_visible().unwrap_or(false) {
                let _ = win.hide();
            } else {
                position_random(&win, win_w, win_h);
                let _ = app_handle.emit_to("quick-add-account", "quick-add-account-reset", ());
                focus_window_reliably(&win);
            }
            return;
        }

        let builder = WebviewWindowBuilder::new(
            &app_handle,
            "quick-add-account",
            WebviewUrl::App("index.html?window=quick-add-account".into()),
        )
        .title("Add Account")
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .background_color(tauri::window::Color(0, 0, 0, 0))
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .inner_size(win_w, win_h)
        .visible(false);

        if let Ok(win) = builder.build() {
            position_random(&win, win_w, win_h);
        }
    });
}

#[tauri::command]
fn show_quick_add_account_window(app: AppHandle) {
    if let Some(win) = app.get_webview_window("quick-add-account") {
        position_random(&win, 396.0, 450.0);
        focus_window_reliably(&win);
    }
}

#[tauri::command]
fn hide_quick_add_account_window(app: AppHandle) {
    if let Some(win) = app.get_webview_window("quick-add-account") {
        let _ = win.hide();
    }
}

#[tauri::command]
async fn window_minimize(app: AppHandle, window: tauri::WebviewWindow) {
    let _ = app.run_on_main_thread(move || {
        #[cfg(target_os = "windows")]
        if let Ok(hwnd) = window.hwnd() {
            single_instance::minimize_hwnd(hwnd.0);
            return;
        }
        let _ = window.minimize();
    });
}

#[tauri::command]
fn window_toggle_maximize(window: tauri::WebviewWindow) -> bool {
    #[cfg(target_os = "windows")]
    if let Ok(hwnd) = window.hwnd() {
        return single_instance::toggle_maximize_hwnd(hwnd.0);
    }
    let maximized = window.is_maximized().unwrap_or(false);
    if maximized {
        let _ = window.unmaximize();
        false
    } else {
        let _ = window.maximize();
        true
    }
}

#[tauri::command]
async fn window_close(app: AppHandle, window: tauri::WebviewWindow) {
    let _ = app.run_on_main_thread(move || {
        #[cfg(target_os = "windows")]
        if let Ok(hwnd) = window.hwnd() {
            single_instance::hide_hwnd(hwnd.0);
            return;
        }
        let _ = window.hide();
    });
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

    if let Some(state) = app.try_state::<PendingToastState>()
        && let Ok(mut guard) = state.0.lock()
    {
        *guard = Some(payload.clone());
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
    let start_in_background = std::env::args().any(|arg| arg == "--background");

    #[cfg(target_os = "windows")]
    if !single_instance::acquire_or_focus_existing(!start_in_background) {
        std::process::exit(0);
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .setup(move |app| {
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
            hotkey::spawn(app.handle().clone());

            let show_item =
                MenuItem::with_id(app, "show", "Open Credit Tally", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let _tray = TrayIconBuilder::with_id("credit-tally-tray")
                .icon(tauri::include_image!("icons/icon.png"))
                .tooltip("Credit Tally")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "show" => {
                        show_main_window_internal(app);
                    }
                    "quit" => {
                        shutdown_and_exit(app);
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
                        show_main_window_internal(tray.app_handle());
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
                if !start_in_background {
                    let _ = window.show();
                }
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
                if ALLOW_EXIT.load(Ordering::SeqCst) {
                    return;
                }
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .invoke_handler(tauri::generate_handler![
            app_info,
            take_pending_toast,
            focus_main_account,
            show_quick_add_account_window,
            hide_quick_add_account_window,
            window_minimize,
            window_toggle_maximize,
            window_close,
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
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_app_handle, event| {
            if let RunEvent::ExitRequested { api, .. } = event
                && !ALLOW_EXIT.load(Ordering::SeqCst)
            {
                api.prevent_exit();
            }
        });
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
