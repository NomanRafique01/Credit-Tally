use serde::Serialize;
use tauri::{LogicalSize, Manager, Size};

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

/// Computes responsive initial logical window dimensions clamped to 92% of the active monitor's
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

    let max_w = (logical_w * 0.92).max(360.0);
    let max_h = (logical_h * 0.92).max(540.0);

    (
        desired_width.min(max_w).max(360.0),
        desired_height.min(max_h).max(540.0),
    )
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                if let Ok(Some(monitor)) = window.current_monitor() {
                    let size = monitor.size();
                    let scale = monitor.scale_factor();
                    let (w, h) =
                        compute_clamped_logical_size(size.width, size.height, scale, 1120.0, 760.0);
                    let _ = window.set_size(Size::Logical(LogicalSize::new(w, h)));
                    let _ = window.center();
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![app_info])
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
        assert!((h - 768.0 * 0.92).abs() < 0.01);

        let (min_w, min_h) = compute_clamped_logical_size(1280, 720, 1.25, 1120.0, 760.0);
        assert!((min_w - 1024.0 * 0.92).abs() < 0.01);
        assert_eq!(min_h, 540.0);
    }
}
