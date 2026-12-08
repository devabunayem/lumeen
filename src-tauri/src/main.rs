// Prevents an additional console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // Ensure WebView2 uses a writable per-user data directory inside MSIX/Store sandboxes.
    if std::env::var_os("WEBVIEW2_USER_DATA_FOLDER").is_none()
        && let Some(local_app_data) = std::env::var_os("LOCALAPPDATA")
    {
        let wv2_dir = std::path::PathBuf::from(local_app_data)
            .join("Lumeen")
            .join("WebView2");
        let _ = std::fs::create_dir_all(&wv2_dir);
        // SAFETY: Called once at process startup before spawning any threads.
        unsafe {
            std::env::set_var("WEBVIEW2_USER_DATA_FOLDER", wv2_dir);
        }
    }
    lumen_lib::run();
}
