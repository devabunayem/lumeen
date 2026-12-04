use serde::{Deserialize, Serialize};

/// Physical screen rectangle of the active visible island surface.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PillRect {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

/// System HUD popup payload (`FR-HUD-1..2`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct HudEvent {
    pub kind: String,
    pub label: String,
    pub value_pct: Option<u8>,
    pub active: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClipboardChipSnapshot {
    pub display_text: String,
    pub sensitive: bool,
    pub raw_hash: String,
    pub has_content: bool,
}

#[derive(Debug, Clone)]
pub struct ClipboardImageCapture {
    pub raw_hash: String,
    pub width: u32,
    pub height: u32,
    pub png_bytes: Vec<u8>,
    pub thumb_data_url: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledAppEntry {
    pub name: String,
    pub target: String,
    #[serde(default)]
    pub icon_data_url: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenMeteoWeather {
    pub temp_c: f64,
    pub weather_code: i32,
    pub condition: String,
    pub precip_note: Option<String>,
    pub city: String,
    pub fetched_at: String,
    pub offline: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LatestReleaseInfo {
    pub tag_name: String,
    pub html_url: String,
    pub published_at: Option<String>,
}

/// Detects OTP/password-like clipboard strings, masks them (e.g. `OTP 482 •••`), and flags auto-clear.
#[must_use]
pub fn classify_and_mask_clipboard(raw: &str) -> ClipboardChipSnapshot {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return ClipboardChipSnapshot {
            display_text: String::new(),
            sensitive: false,
            raw_hash: String::new(),
            has_content: false,
        };
    }

    let hash = {
        let mut h: u64 = 0xcbf2_9ce4_8422_2325;
        for b in trimmed.as_bytes() {
            h ^= u64::from(*b);
            h = h.wrapping_mul(0x0100_0000_01b3);
        }
        format!("{h:016x}")
    };

    // Pure 4..8 digit OTP (or grouped `123 456` / `123-456`)
    let compact: String = trimmed
        .chars()
        .filter(|c| !c.is_ascii_whitespace() && *c != '-')
        .collect();
    if (4..=8).contains(&compact.len()) && compact.chars().all(|c| c.is_ascii_digit()) {
        let prefix: String = compact.chars().take(3).collect();
        return ClipboardChipSnapshot {
            display_text: format!("OTP {prefix} •••"),
            sensitive: true,
            raw_hash: hash,
            has_content: true,
        };
    }

    // Extract 4..8 digit code adjacent to OTP / verification / code keywords
    let lower = trimmed.to_ascii_lowercase();
    if lower.contains("otp") || lower.contains("code") || lower.contains("verification") {
        let digits: Vec<&str> = trimmed
            .split(|c: char| !c.is_ascii_digit())
            .filter(|s| (4..=8).contains(&s.len()))
            .collect();
        if let Some(code) = digits.first() {
            let prefix: String = code.chars().take(3).collect();
            return ClipboardChipSnapshot {
                display_text: format!("OTP {prefix} •••"),
                sensitive: true,
                raw_hash: hash,
                has_content: true,
            };
        }
    }

    // Token/password-like single-token secrets (e.g. API keys or mixed symbol+digit tokens >= 12 chars)
    let is_single_token = !trimmed.chars().any(char::is_whitespace);
    let has_secret_prefix = lower.starts_with("sk_")
        || lower.starts_with("ghp_")
        || lower.starts_with("glpat-")
        || lower.starts_with("bearer ");
    let has_upper = trimmed.chars().any(|c| c.is_ascii_uppercase());
    let has_lower = trimmed.chars().any(|c| c.is_ascii_lowercase());
    let has_digit = trimmed.chars().any(|c| c.is_ascii_digit());
    let has_symbol = trimmed.chars().any(|c| !c.is_ascii_alphanumeric());
    let looks_like_password = is_single_token
        && trimmed.len() >= 10
        && !trimmed.starts_with("http")
        && (u8::from(has_upper) + u8::from(has_lower) + u8::from(has_digit) + u8::from(has_symbol)
            >= 3);

    if has_secret_prefix || looks_like_password {
        let prefix: String = trimmed.chars().take(3).collect();
        return ClipboardChipSnapshot {
            display_text: format!("{prefix} •••"),
            sensitive: true,
            raw_hash: hash,
            has_content: true,
        };
    }

    let preview: String = trimmed.chars().take(24).collect();
    ClipboardChipSnapshot {
        display_text: if trimmed.chars().count() > 24 {
            format!("{preview}…")
        } else {
            preview
        },
        sensitive: false,
        raw_hash: hash,
        has_content: true,
    }
}

/// Real-time host telemetry snapshot for Page 3 (`System & Shelf`).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemTelemetrySnapshot {
    pub cpu_percent: f32,
    pub cpu_cores: u32,
    pub ram_percent: u8,
    pub ram_used_gb: f32,
    pub ram_total_gb: f32,
    pub gpu_percent: Option<f32>,
    pub gpu_name: Option<String>,
    pub vram_used_gb: Option<f32>,
    pub vram_total_gb: Option<f32>,
    pub net_down_bps: u64,
    pub net_up_bps: u64,
    pub net_session_rx_bytes: u64,
    pub net_session_tx_bytes: u64,
    pub net_online: bool,
    pub net_interface_name: Option<String>,
}

impl Default for SystemTelemetrySnapshot {
    fn default() -> Self {
        Self {
            cpu_percent: 0.0,
            cpu_cores: 1,
            ram_percent: 0,
            ram_used_gb: 0.0,
            ram_total_gb: 0.0,
            gpu_percent: None,
            gpu_name: None,
            vram_used_gb: None,
            vram_total_gb: None,
            net_down_bps: 0,
            net_up_bps: 0,
            net_session_rx_bytes: 0,
            net_session_tx_bytes: 0,
            net_online: false,
            net_interface_name: None,
        }
    }
}

/// Computes CPU utilization `%` from two `(idle, kernel, user)` Win32 FILETIME totals.
#[must_use]
pub fn compute_cpu_percent_delta(prev: (u64, u64, u64), cur: (u64, u64, u64)) -> f32 {
    let d_idle = cur.0.saturating_sub(prev.0);
    let d_kernel = cur.1.saturating_sub(prev.1);
    let d_user = cur.2.saturating_sub(prev.2);
    // Win32 kernel time already includes idle time.
    let total = d_kernel.saturating_add(d_user);
    if total == 0 {
        return 0.0;
    }
    let busy = total.saturating_sub(d_idle);
    (((busy as f64) / (total as f64)) * 100.0).clamp(0.0, 100.0) as f32
}

/// Computes instantaneous download and upload throughput (bytes/sec) across a delta interval.
#[must_use]
pub fn compute_net_rates_bps(
    prev_rx: u64,
    prev_tx: u64,
    cur_rx: u64,
    cur_tx: u64,
    elapsed_ms: u64,
) -> (u64, u64) {
    if elapsed_ms == 0 {
        return (0, 0);
    }
    let rx_delta = cur_rx.saturating_sub(prev_rx);
    let tx_delta = cur_tx.saturating_sub(prev_tx);
    let down_bps = ((u128::from(rx_delta) * 1000) / u128::from(elapsed_ms)) as u64;
    let up_bps = ((u128::from(tx_delta) * 1000) / u128::from(elapsed_ms)) as u64;
    (down_bps, up_bps)
}

/// Classifies clipboard contents for icon/badge display (`secret`, `link`, `color`, `code`, `text`).
#[must_use]
pub fn classify_clipboard_kind(raw: &str, sensitive: bool) -> &'static str {
    if sensitive {
        return "secret";
    }
    let trimmed = raw.trim();
    let lower = trimmed.to_ascii_lowercase();
    if lower.starts_with("http://") || lower.starts_with("https://") {
        return "link";
    }
    if trimmed.starts_with('#')
        && matches!(trimmed.len(), 4 | 7 | 9)
        && trimmed[1..].chars().all(|c| c.is_ascii_hexdigit())
    {
        return "color";
    }
    if trimmed.contains('\n')
        || trimmed.contains("=>")
        || trimmed.contains('{')
        || lower.starts_with("const ")
        || lower.starts_with("let ")
        || lower.starts_with("function ")
        || lower.starts_with("import ")
        || lower.starts_with("fn ")
        || lower.starts_with("select ")
    {
        return "code";
    }
    "text"
}

/// Formats a normalized single-line clipboard preview trimmed safely on Unicode char boundaries.
#[must_use]
pub fn clipboard_preview_text(raw: &str, max_chars: usize) -> String {
    let single_line: String = raw.split_whitespace().collect::<Vec<_>>().join(" ");
    let cap = max_chars.max(8);
    let count = single_line.chars().count();
    if count <= cap {
        single_line
    } else {
        let head: String = single_line.chars().take(cap.saturating_sub(1)).collect();
        format!("{head}…")
    }
}

/// Checks local TCP dev ports (`127.0.0.1:port`) with a short non-blocking timeout.
#[must_use]
pub fn check_dev_ports(ports: &[u16]) -> Vec<u16> {
    use std::net::{SocketAddr, TcpStream};
    use std::time::Duration;

    ports
        .iter()
        .copied()
        .filter(|port| {
            let addr = SocketAddr::from(([127, 0, 0, 1], *port));
            TcpStream::connect_timeout(&addr, Duration::from_millis(55)).is_ok()
        })
        .collect()
}

/// Action triggered by a registered global hotkey (`FR-WIN-6`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HotkeyAction {
    ToggleHide,
    ToggleExpand,
}

/// Parses a human-readable hotkey chord (e.g. `"Ctrl+Alt+Space"`, `"Ctrl+Alt+L"`)
/// into Win32 `(modifiers_with_norepeat, virtual_key)`.
#[must_use]
pub fn parse_hotkey_spec(spec: &str) -> Option<(u32, u32)> {
    const MOD_ALT: u32 = 0x0001;
    const MOD_CONTROL: u32 = 0x0002;
    const MOD_SHIFT: u32 = 0x0004;
    const MOD_WIN: u32 = 0x0008;
    const MOD_NOREPEAT: u32 = 0x4000;

    let mut mods = MOD_NOREPEAT;
    let mut vk: Option<u32> = None;

    for raw_part in spec.split('+') {
        let part = raw_part.trim().to_ascii_lowercase();
        match part.as_str() {
            "" => {}
            "ctrl" | "control" => mods |= MOD_CONTROL,
            "alt" => mods |= MOD_ALT,
            "shift" => mods |= MOD_SHIFT,
            "win" | "super" | "meta" => mods |= MOD_WIN,
            "space" => vk = Some(0x20),
            "tab" => vk = Some(0x09),
            "enter" | "return" => vk = Some(0x0D),
            s if s.len() == 1 => {
                let ch = s.as_bytes()[0];
                if ch.is_ascii_lowercase() {
                    vk = Some(u32::from(ch.to_ascii_uppercase()));
                } else if ch.is_ascii_digit() {
                    vk = Some(u32::from(ch));
                } else {
                    return None;
                }
            }
            s if s.starts_with('f') => {
                let num: u32 = s[1..].parse().ok()?;
                if (1..=12).contains(&num) {
                    vk = Some(0x70 + num - 1);
                } else {
                    return None;
                }
            }
            _ => return None,
        }
    }

    let key = vk?;
    if mods == MOD_NOREPEAT {
        return None;
    }
    Some((mods, key))
}

impl PillRect {
    /// Returns `true` when screen coordinates `(px, py)` lie within the pill rectangle
    /// (with an optional hit padding margin in physical pixels).
    #[must_use]
    pub const fn contains_point(&self, px: i32, py: i32, margin: i32) -> bool {
        px >= self.x - margin
            && px <= self.x + self.width + margin
            && py >= self.y - margin
            && py <= self.y + self.height + margin
    }
}

/// Computes the physical `(x, y)` coordinates that horizontally centre `window_width`
/// at the top edge (`monitor_y`) of a monitor.
#[must_use]
pub const fn compute_top_center_position(
    monitor_x: i32,
    monitor_y: i32,
    monitor_width: i32,
    window_width: i32,
) -> (i32, i32) {
    let x = monitor_x + (monitor_width - window_width) / 2;
    (x, monitor_y)
}

/// Computes the exact physical [`PillRect`] inside the transparent top-centred window.
#[must_use]
pub const fn compute_pill_screen_rect(
    window_x: i32,
    window_y: i32,
    window_width: i32,
    pill_width: i32,
    pill_height: i32,
    top_offset: i32,
) -> PillRect {
    let x = window_x + (window_width - pill_width) / 2;
    let y = window_y + top_offset;
    PillRect {
        x,
        y,
        width: pill_width,
        height: pill_height,
    }
}

#[cfg(windows)]
mod win32 {
    use crate::{ClipboardImageCapture, InstalledAppEntry};
    use std::sync::mpsc;
    use std::sync::{Arc, Mutex, OnceLock};

    use windows::Win32::Foundation::{
        CloseHandle, ERROR_ALREADY_EXISTS, ERROR_SUCCESS, GetLastError, HWND, LPARAM, POINT, RECT,
        WPARAM,
    };
    use windows::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromWindow,
    };
    use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
    use windows::Win32::System::Registry::{
        HKEY, HKEY_CURRENT_USER, KEY_QUERY_VALUE, KEY_SET_VALUE, REG_SZ, RegCloseKey,
        RegDeleteValueW, RegOpenKeyExW, RegQueryValueExW, RegSetValueExW,
    };
    use windows::Win32::System::Threading::{CreateMutexW, GetCurrentThreadId};
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetKeyState, HOT_KEY_MODIFIERS, RegisterHotKey, UnregisterHotKey, VK_CAPITAL,
    };
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetClassNameW, GetCursorPos, GetForegroundWindow, GetMessageW, GetWindowRect,
        IsWindowVisible, IsZoomed, MSG, PM_NOREMOVE, PeekMessageW, PostThreadMessageW,
        SW_SHOWNORMAL, SWP_NOACTIVATE, SWP_NOZORDER, SetWindowPos, WM_HOTKEY, WM_USER,
    };
    use windows::core::{HSTRING, PCWSTR};

    use crate::{HotkeyAction, parse_hotkey_spec};

    const HOTKEY_ID_HIDE: i32 = 1;
    const HOTKEY_ID_EXPAND: i32 = 2;
    const WM_REBIND_HOTKEYS: u32 = WM_USER + 1;
    const RUN_KEY_PATH: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
    const RUN_VALUE_NAME: &str = "Lumen";

    static INSTANCE_MUTEX: OnceLock<usize> = OnceLock::new();

    /// Acquires a per-user named mutex so duplicate Lumen instances exit cleanly (`FR-WIN-7`).
    #[must_use]
    pub fn acquire_single_instance_mutex() -> bool {
        if INSTANCE_MUTEX.get().is_some() {
            return true;
        }
        let name = HSTRING::from("Local\\EtarnityLumenSingleInstanceMutex");
        // SAFETY: Valid null-terminated HSTRING; mutex handle is kept open for process lifetime.
        let Ok(handle) = (unsafe { CreateMutexW(None, false, &name) }) else {
            return true;
        };
        // SAFETY: `GetLastError` reads thread-local error immediately after `CreateMutexW`.
        let err = unsafe { GetLastError() };
        if err == ERROR_ALREADY_EXISTS {
            // SAFETY: Valid handle created by `CreateMutexW`.
            let _ = unsafe { CloseHandle(handle) };
            return false;
        }
        let _ = INSTANCE_MUTEX.set(handle.0 as usize);
        true
    }

    /// Reads current screen cursor coordinates for active-monitor placement (`FR-WIN-5`).
    #[must_use]
    pub fn cursor_screen_pos() -> Option<(i32, i32)> {
        let mut pt = POINT::default();
        // SAFETY: Valid mutable `POINT` pointer.
        if unsafe { GetCursorPos(&mut pt) }.is_ok() {
            Some((pt.x, pt.y))
        } else {
            None
        }
    }

    /// Checks whether Lumen is currently configured in Windows Run startup registry (`FR-WIN-7`).
    #[must_use]
    pub fn is_autostart_enabled() -> bool {
        let subkey = HSTRING::from(RUN_KEY_PATH);
        let value = HSTRING::from(RUN_VALUE_NAME);
        let mut hkey = HKEY::default();
        // SAFETY: Standard read-only registry open & query under HKCU.
        unsafe {
            if RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                Some(0),
                KEY_QUERY_VALUE,
                &mut hkey,
            ) != ERROR_SUCCESS
            {
                return false;
            }
            let status = RegQueryValueExW(hkey, PCWSTR(value.as_ptr()), None, None, None, None);
            let _ = RegCloseKey(hkey);
            status == ERROR_SUCCESS
        }
    }

    /// Enables or disables automatic launch with Windows in `HKCU\...\Run` (`FR-WIN-7`).
    pub fn set_autostart_enabled(enabled: bool, exe_path: &str) -> Result<(), String> {
        let subkey = HSTRING::from(RUN_KEY_PATH);
        let value = HSTRING::from(RUN_VALUE_NAME);
        let mut hkey = HKEY::default();
        // SAFETY: Standard HKCU Run registry modification scoped to Lumen value only.
        unsafe {
            let err = RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                Some(0),
                KEY_SET_VALUE,
                &mut hkey,
            );
            if err != ERROR_SUCCESS {
                return Err(format!("open HKCU Run key failed: {:?}", err));
            }
            let res = if enabled {
                let quoted = format!("\"{exe_path}\"");
                let mut wide: Vec<u16> = quoted.encode_utf16().collect();
                wide.push(0);
                let bytes: Vec<u8> = wide.iter().flat_map(|u| u.to_le_bytes()).collect();
                RegSetValueExW(hkey, PCWSTR(value.as_ptr()), Some(0), REG_SZ, Some(&bytes))
            } else {
                let del = RegDeleteValueW(hkey, PCWSTR(value.as_ptr()));
                if del == ERROR_SUCCESS {
                    ERROR_SUCCESS
                } else {
                    // Missing entry counts as already disabled.
                    ERROR_SUCCESS
                }
            };
            let _ = RegCloseKey(hkey);
            if res != ERROR_SUCCESS {
                return Err(format!("update HKCU Run key failed: {:?}", res));
            }
        }
        Ok(())
    }

    struct PendingBind {
        hide_spec: String,
        expand_spec: String,
        reply: Option<mpsc::SyncSender<Option<String>>>,
    }

    /// Manages Windows global hotkeys on a dedicated message-loop thread (`FR-WIN-6`).
    pub struct GlobalHotkeyManager {
        thread_id: u32,
        pending: Arc<Mutex<PendingBind>>,
    }

    impl GlobalHotkeyManager {
        pub fn start<F>(
            hide_spec: &str,
            expand_spec: &str,
            on_hotkey: F,
        ) -> Result<(Self, Option<String>), String>
        where
            F: Fn(HotkeyAction) + Send + Sync + 'static,
        {
            let pending = Arc::new(Mutex::new(PendingBind {
                hide_spec: hide_spec.to_string(),
                expand_spec: expand_spec.to_string(),
                reply: None,
            }));
            let pending_thread = Arc::clone(&pending);
            let (ready_tx, ready_rx) = mpsc::sync_channel::<(u32, Option<String>)>(1);

            std::thread::Builder::new()
                .name("lumen-hotkeys".into())
                .spawn(move || {
                    let mut msg = MSG::default();
                    // SAFETY: Initializes Win32 thread message queue before posting events.
                    unsafe {
                        let _ = PeekMessageW(&mut msg, None, 0, 0, PM_NOREMOVE);
                    }
                    let tid = unsafe { GetCurrentThreadId() };
                    let initial_warn = apply_hotkey_binds(&pending_thread);
                    let _ = ready_tx.send((tid, initial_warn));

                    // SAFETY: Thread-local Win32 message loop for `WM_HOTKEY` and rebind signals.
                    unsafe {
                        while GetMessageW(&mut msg, None, 0, 0).as_bool() {
                            if msg.message == WM_HOTKEY {
                                match msg.wParam.0 as i32 {
                                    HOTKEY_ID_HIDE => on_hotkey(HotkeyAction::ToggleHide),
                                    HOTKEY_ID_EXPAND => on_hotkey(HotkeyAction::ToggleExpand),
                                    _ => {}
                                }
                            } else if msg.message == WM_REBIND_HOTKEYS {
                                let warn = apply_hotkey_binds(&pending_thread);
                                if let Ok(mut guard) = pending_thread.lock()
                                    && let Some(tx) = guard.reply.take()
                                {
                                    let _ = tx.send(warn);
                                }
                            }
                        }
                        let _ = UnregisterHotKey(None, HOTKEY_ID_HIDE);
                        let _ = UnregisterHotKey(None, HOTKEY_ID_EXPAND);
                    }
                })
                .map_err(|e| format!("spawn hotkey thread failed: {e}"))?;

            let (thread_id, warning) = ready_rx
                .recv()
                .map_err(|e| format!("hotkey thread startup failed: {e}"))?;
            Ok((Self { thread_id, pending }, warning))
        }

        pub fn rebind(&self, hide_spec: &str, expand_spec: &str) -> Option<String> {
            let (tx, rx) = mpsc::sync_channel::<Option<String>>(1);
            if let Ok(mut guard) = self.pending.lock() {
                guard.hide_spec = hide_spec.to_string();
                guard.expand_spec = expand_spec.to_string();
                guard.reply = Some(tx);
            }
            // SAFETY: Valid Win32 thread ID captured from live hotkey thread.
            if unsafe {
                PostThreadMessageW(self.thread_id, WM_REBIND_HOTKEYS, WPARAM(0), LPARAM(0))
            }
            .is_err()
            {
                return Some("Unable to reach global hotkey thread".into());
            }
            rx.recv_timeout(std::time::Duration::from_millis(500))
                .ok()
                .flatten()
        }
    }

    fn apply_hotkey_binds(pending: &Arc<Mutex<PendingBind>>) -> Option<String> {
        let (hide_spec, expand_spec) = match pending.lock() {
            Ok(g) => (g.hide_spec.clone(), g.expand_spec.clone()),
            Err(_) => return Some("Hotkey state mutex poisoned".into()),
        };

        let mut warnings = Vec::new();
        // SAFETY: Thread-local hotkey unregistration & registration.
        unsafe {
            let _ = UnregisterHotKey(None, HOTKEY_ID_HIDE);
            let _ = UnregisterHotKey(None, HOTKEY_ID_EXPAND);

            if let Some((mods, vk)) = parse_hotkey_spec(&hide_spec) {
                if RegisterHotKey(None, HOTKEY_ID_HIDE, HOT_KEY_MODIFIERS(mods), vk).is_err() {
                    warnings.push(format!("{hide_spec} is unavailable or held by another app"));
                }
            } else {
                warnings.push(format!("Invalid hotkey format: {hide_spec}"));
            }

            if let Some((mods, vk)) = parse_hotkey_spec(&expand_spec) {
                if RegisterHotKey(None, HOTKEY_ID_EXPAND, HOT_KEY_MODIFIERS(mods), vk).is_err() {
                    warnings.push(format!(
                        "{expand_spec} is unavailable or held by another app"
                    ));
                }
            } else {
                warnings.push(format!("Invalid hotkey format: {expand_spec}"));
            }
        }

        if warnings.is_empty() {
            None
        } else {
            Some(warnings.join("; "))
        }
    }

    /// Detects whether another visible foreground application covers the entire monitor (`FR-WIN-4`).
    #[must_use]
    pub fn is_other_app_fullscreen(own_raw_hwnd: isize) -> bool {
        // SAFETY: Win32 read-only queries against foreground HWND and monitor geometry.
        unsafe {
            let fg = GetForegroundWindow();
            if fg.0.is_null() || fg.0 as isize == own_raw_hwnd || !IsWindowVisible(fg).as_bool() {
                return false;
            }

            if IsZoomed(fg).as_bool() {
                return false;
            }

            let mut class_buf = [0u16; 64];
            let len = GetClassNameW(fg, &mut class_buf);
            if len > 0 {
                let class_name = String::from_utf16_lossy(&class_buf[..len as usize]);
                if matches!(
                    class_name.as_str(),
                    "Progman" | "WorkerW" | "Shell_TrayWnd" | "Shell_SecondaryTrayWnd"
                ) {
                    return false;
                }
            }

            let mut win_rect = RECT::default();
            if GetWindowRect(fg, &mut win_rect).is_err() {
                return false;
            }

            let monitor = MonitorFromWindow(fg, MONITOR_DEFAULTTONEAREST);
            let mut mon_info = MONITORINFO {
                cbSize: core::mem::size_of::<MONITORINFO>() as u32,
                ..Default::default()
            };
            if !GetMonitorInfoW(monitor, &mut mon_info).as_bool() {
                return false;
            }

            let mr = mon_info.rcMonitor;
            win_rect.left == mr.left
                && win_rect.top == mr.top
                && win_rect.right == mr.right
                && win_rect.bottom == mr.bottom
        }
    }

    /// Reads Caps Lock toggle state (`FR-HUD-1`).
    #[must_use]
    pub fn is_caps_lock_on() -> bool {
        // SAFETY: Read-only keyboard toggle query.
        unsafe { (GetKeyState(i32::from(VK_CAPITAL.0)) & 1) != 0 }
    }

    /// Reads battery percentage and AC charging state (`FR-HUD-1`).
    #[must_use]
    pub fn battery_status() -> Option<(u8, bool)> {
        let mut status = SYSTEM_POWER_STATUS::default();
        // SAFETY: Valid pointer to stack-allocated `SYSTEM_POWER_STATUS`.
        if unsafe { GetSystemPowerStatus(&mut status) }.is_err() {
            return None;
        }
        if status.BatteryFlag == 128 || status.BatteryLifePercent > 100 {
            return None;
        }
        let charging = status.ACLineStatus == 1;
        Some((status.BatteryLifePercent, charging))
    }

    /// Returns `true` when the host has an internal battery (laptop/portable), `false` on desktop PCs.
    #[must_use]
    pub fn is_laptop_device() -> bool {
        let mut status = SYSTEM_POWER_STATUS::default();
        // SAFETY: Valid pointer to stack-allocated `SYSTEM_POWER_STATUS`.
        if unsafe { GetSystemPowerStatus(&mut status) }.is_err() {
            return false;
        }
        status.BatteryFlag != 128
    }

    /// Opens a file, folder, or URL using the Windows Shell (`FR-SH-2`).
    pub fn open_shell_target(target: &str) -> Result<(), String> {
        let verb = HSTRING::from("open");
        let file = HSTRING::from(target);
        // SAFETY: HSTRING pointers live for the duration of ShellExecuteW call.
        let res = unsafe {
            ShellExecuteW(
                None,
                PCWSTR(verb.as_ptr()),
                PCWSTR(file.as_ptr()),
                PCWSTR::null(),
                PCWSTR::null(),
                SW_SHOWNORMAL,
            )
        };
        if (res.0 as isize) <= 32 {
            return Err("failed to open target via Windows Shell".into());
        }
        Ok(())
    }

    /// Launches the native Windows Snipping Tool capture overlay (`ms-screenclip:`).
    pub fn launch_snipping_screenshot() -> Result<(), String> {
        open_shell_target("ms-screenclip:").or_else(|_| open_shell_target("SnippingTool.exe"))
    }

    /// Launches Windows Snipping Tool video recording mode (`ms-screenclip:?clippingMode=Video`).
    pub fn launch_screen_recording() -> Result<(), String> {
        open_shell_target("ms-screenclip:?clippingMode=Video")
            .or_else(|_| open_shell_target("ms-screenclip:"))
    }

    /// Checks whether user-level Windows webcam access is currently allowed (`KEY_READ` on ConsentStore).
    #[must_use]
    pub fn is_camera_access_allowed() -> bool {
        use windows::Win32::System::Registry::{KEY_READ, REG_SZ, REG_VALUE_TYPE};

        let subkey = HSTRING::from(
            "Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\webcam",
        );
        let mut root = HKEY::default();
        if unsafe {
            RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                Some(0),
                KEY_READ,
                &mut root,
            )
        } != ERROR_SUCCESS
        {
            return true;
        }
        let val_name = HSTRING::from("Value");
        let mut buf = [0u16; 32];
        let mut byte_len = (buf.len() * core::mem::size_of::<u16>()) as u32;
        let mut val_type = REG_VALUE_TYPE::default();
        let ok = unsafe {
            RegQueryValueExW(
                root,
                PCWSTR(val_name.as_ptr()),
                None,
                Some(&mut val_type),
                Some(buf.as_mut_ptr().cast::<u8>()),
                Some(&mut byte_len),
            ) == ERROR_SUCCESS
                && val_type == REG_SZ
        };
        let _ = unsafe { RegCloseKey(root) };
        if !ok || byte_len == 0 {
            return true;
        }
        let chars_len = (byte_len as usize / 2).min(buf.len());
        let val = String::from_utf16_lossy(&buf[..chars_len])
            .trim_end_matches('\0')
            .to_ascii_lowercase();
        val != "deny"
    }

    /// Launches the built-in Windows Camera application (`microsoft.windows.camera:`).
    pub fn launch_camera_app() -> Result<(), String> {
        open_shell_target("microsoft.windows.camera:")
    }

    /// Opens the official Windows Camera privacy settings page (`ms-settings:privacy-webcam`).
    pub fn open_camera_privacy_settings() -> Result<(), String> {
        open_shell_target("ms-settings:privacy-webcam")
    }

    /// Opens Windows Notifications settings (`ms-settings:notifications`).
    pub fn open_windows_notification_settings() -> Result<(), String> {
        open_shell_target("ms-settings:notifications")
    }

    /// Opens Windows Location privacy settings (`ms-settings:privacy-location`).
    pub fn open_windows_location_settings() -> Result<(), String> {
        open_shell_target("ms-settings:privacy-location")
    }

    /// Checks whether Windows toast notifications are enabled for the current user in Registry (`HKCU\...\PushNotifications\ToastEnabled != 0`).
    #[must_use]
    pub fn is_windows_toast_notifications_enabled() -> bool {
        use windows::Win32::System::Registry::{KEY_READ, REG_DWORD, REG_VALUE_TYPE};
        let subkey =
            HSTRING::from("Software\\Microsoft\\Windows\\CurrentVersion\\PushNotifications");
        let val_name = HSTRING::from("ToastEnabled");
        let mut root = HKEY::default();
        let status = unsafe {
            RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                Some(0),
                KEY_READ,
                &mut root,
            )
        };
        if status != ERROR_SUCCESS {
            return true;
        }
        let mut value: u32 = 1;
        let mut size: u32 = std::mem::size_of::<u32>() as u32;
        let mut kind = REG_VALUE_TYPE::default();
        let ok = unsafe {
            RegQueryValueExW(
                root,
                PCWSTR(val_name.as_ptr()),
                None,
                Some(&mut kind),
                Some((&mut value as *mut u32).cast()),
                Some(&mut size),
            ) == ERROR_SUCCESS
                && kind == REG_DWORD
        };
        let _ = unsafe { RegCloseKey(root) };
        if !ok {
            return true;
        }
        value != 0
    }

    /// Enables or disables Windows system toast notifications via `PushNotifications\ToastEnabled`.
    pub fn set_windows_toast_notifications_enabled(enabled: bool) -> Result<(), String> {
        use windows::Win32::System::Registry::{
            KEY_SET_VALUE, REG_DWORD, REG_OPTION_NON_VOLATILE, RegCreateKeyExW, RegSetValueExW,
        };
        let subkey =
            HSTRING::from("Software\\Microsoft\\Windows\\CurrentVersion\\PushNotifications");
        let val_name = HSTRING::from("ToastEnabled");
        let mut root = HKEY::default();
        let status = unsafe {
            RegCreateKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                Some(0),
                None,
                REG_OPTION_NON_VOLATILE,
                KEY_SET_VALUE,
                None,
                &mut root,
                None,
            )
        };
        if status != ERROR_SUCCESS {
            return Err(format!("RegCreateKeyExW failed: {:?}", status));
        }
        let val: u32 = u32::from(enabled);
        let bytes = val.to_le_bytes();
        let set_status = unsafe {
            RegSetValueExW(
                root,
                PCWSTR(val_name.as_ptr()),
                Some(0),
                REG_DWORD,
                Some(&bytes),
            )
        };
        let _ = unsafe { RegCloseKey(root) };
        if set_status != ERROR_SUCCESS {
            return Err(format!("RegSetValueExW failed: {:?}", set_status));
        }
        Ok(())
    }

    const WNF_SHEL_QUIETHOURS_ACTIVE_PROFILE_CHANGED: u64 = 0x0D83_063E_A3BF_1C75;

    #[link(name = "ntdll")]
    unsafe extern "system" {
        fn NtQueryWnfStateData(
            state_name: *const u64,
            type_id: *const core::ffi::c_void,
            explicit_scope: *const core::ffi::c_void,
            change_stamp: *mut u32,
            buffer: *mut u8,
            buffer_size: *mut u32,
        ) -> i32;

        fn NtUpdateWnfStateData(
            state_name: *const u64,
            buffer: *const u8,
            length: u32,
            type_id: *const core::ffi::c_void,
            explicit_scope: *const core::ffi::c_void,
            matching_change_stamp: u32,
            check_stamp: u8,
        ) -> i32;
    }

    fn find_cloudstore_dnd_key_path() -> Option<String> {
        use windows::Win32::System::Registry::{KEY_READ, RegEnumKeyExW};

        let parent_path = "Software\\Microsoft\\Windows\\CurrentVersion\\CloudStore\\Store\\DefaultAccount\\Current";
        let parent_h = HSTRING::from(parent_path);
        let mut parent = HKEY::default();
        if unsafe {
            RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(parent_h.as_ptr()),
                Some(0),
                KEY_READ,
                &mut parent,
            )
        } != ERROR_SUCCESS
        {
            return None;
        }

        let mut idx = 0u32;
        let mut found = None;
        loop {
            let mut name_buf = [0u16; 260];
            let mut name_len = name_buf.len() as u32;
            let res = unsafe {
                RegEnumKeyExW(
                    parent,
                    idx,
                    Some(windows::core::PWSTR(name_buf.as_mut_ptr())),
                    &mut name_len,
                    None,
                    None,
                    None,
                    None,
                )
            };
            if res != ERROR_SUCCESS {
                break;
            }
            let child = String::from_utf16_lossy(&name_buf[..name_len as usize]);
            if child.ends_with("$windows.data.donotdisturb.quiethourssettings") {
                found = Some(format!(
                    "{parent_path}\\{child}\\windows.data.donotdisturb.quiethourssettings"
                ));
                break;
            }
            idx += 1;
        }
        let _ = unsafe { RegCloseKey(parent) };
        found
    }

    fn utf16le_bytes(s: &str) -> Vec<u8> {
        s.encode_utf16().flat_map(u16::to_le_bytes).collect()
    }

    fn read_cloudstore_dnd_state() -> Option<bool> {
        use windows::Win32::System::Registry::{KEY_READ, REG_BINARY, REG_VALUE_TYPE};

        let key_path = find_cloudstore_dnd_key_path()?;
        let subkey = HSTRING::from(key_path);
        let val_name = HSTRING::from("Data");
        let mut root = HKEY::default();
        if unsafe {
            RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                Some(0),
                KEY_READ,
                &mut root,
            )
        } != ERROR_SUCCESS
        {
            return None;
        }
        let mut buf = vec![0u8; 512];
        let mut byte_len = buf.len() as u32;
        let mut kind = REG_VALUE_TYPE::default();
        let ok = unsafe {
            RegQueryValueExW(
                root,
                PCWSTR(val_name.as_ptr()),
                None,
                Some(&mut kind),
                Some(buf.as_mut_ptr()),
                Some(&mut byte_len),
            ) == ERROR_SUCCESS
                && kind == REG_BINARY
        };
        let _ = unsafe { RegCloseKey(root) };
        if !ok || byte_len == 0 {
            return None;
        }
        buf.truncate(byte_len as usize);
        let prio = utf16le_bytes("Microsoft.QuietHoursProfile.PriorityOnly");
        let alarms = utf16le_bytes("Microsoft.QuietHoursProfile.AlarmsOnly");
        let unres = utf16le_bytes("Microsoft.QuietHoursProfile.Unrestricted");
        if buf.windows(prio.len()).any(|w| w == prio.as_slice())
            || buf.windows(alarms.len()).any(|w| w == alarms.as_slice())
        {
            return Some(true);
        }
        if buf.windows(unres.len()).any(|w| w == unres.as_slice()) {
            return Some(false);
        }
        None
    }

    fn write_cloudstore_dnd_state(enabled: bool) {
        use windows::Win32::System::Registry::{
            KEY_READ, KEY_SET_VALUE, REG_BINARY, REG_VALUE_TYPE, RegSetValueExW,
        };

        let Some(key_path) = find_cloudstore_dnd_key_path() else {
            return;
        };
        let subkey = HSTRING::from(key_path);
        let val_name = HSTRING::from("Data");
        let mut root = HKEY::default();
        if unsafe {
            RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                Some(0),
                KEY_READ | KEY_SET_VALUE,
                &mut root,
            )
        } != ERROR_SUCCESS
        {
            return;
        }
        let mut buf = vec![0u8; 512];
        let mut byte_len = buf.len() as u32;
        let mut kind = REG_VALUE_TYPE::default();
        let ok = unsafe {
            RegQueryValueExW(
                root,
                PCWSTR(val_name.as_ptr()),
                None,
                Some(&mut kind),
                Some(buf.as_mut_ptr()),
                Some(&mut byte_len),
            ) == ERROR_SUCCESS
                && kind == REG_BINARY
        };
        if ok && byte_len >= 20 {
            buf.truncate(byte_len as usize);
            let prio = utf16le_bytes("Microsoft.QuietHoursProfile.PriorityOnly");
            let unres = utf16le_bytes("Microsoft.QuietHoursProfile.Unrestricted");
            let (from, to) = if enabled {
                (unres.as_slice(), prio.as_slice())
            } else {
                (prio.as_slice(), unres.as_slice())
            };
            if let Some(pos) = buf.windows(from.len()).position(|w| w == from) {
                // CloudStore stores UTF-16LE char count right before the string (0x28 = 40, 0x2A = 42).
                if pos > 0 && buf[pos - 1] == (from.len() / 2) as u8 {
                    buf[pos - 1] = (to.len() / 2) as u8;
                }
                buf.splice(pos..pos + from.len(), to.iter().copied());
                // Increment 32-bit CloudStore timestamp revision at offset 10 so Shell picks it up.
                let rev = u32::from_le_bytes([buf[10], buf[11], buf[12], buf[13]]).wrapping_add(1);
                buf[10..14].copy_from_slice(&rev.to_le_bytes());
                let _ = unsafe {
                    RegSetValueExW(
                        root,
                        PCWSTR(val_name.as_ptr()),
                        Some(0),
                        REG_BINARY,
                        Some(&buf),
                    )
                };
            }
        }
        let _ = unsafe { RegCloseKey(root) };
    }

    /// Queries the live Windows 10/11 Do Not Disturb (Quiet Hours) profile via WNF
    /// (`WNF_SHEL_QUIETHOURS_ACTIVE_PROFILE_CHANGED != 0`), falling back to CloudStore & `ToastEnabled`.
    #[must_use]
    pub fn is_windows_dnd_enabled() -> bool {
        let state_id = WNF_SHEL_QUIETHOURS_ACTIVE_PROFILE_CHANGED;
        let mut buf = [0u8; 4];
        let mut size = 4u32;
        let mut stamp = 0u32;
        // SAFETY: Read-only NT WNF query into a fixed 4-byte stack buffer.
        let status = unsafe {
            NtQueryWnfStateData(
                &raw const state_id,
                core::ptr::null(),
                core::ptr::null(),
                &raw mut stamp,
                buf.as_mut_ptr(),
                &raw mut size,
            )
        };
        if status >= 0 && size >= 4 {
            return u32::from_le_bytes(buf) != 0;
        }
        if let Some(cs) = read_cloudstore_dnd_state() {
            return cs;
        }
        !is_windows_toast_notifications_enabled()
    }

    fn send_win_chord(vk: u16) {
        use windows::Win32::UI::Input::KeyboardAndMouse::{
            INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, SendInput, VIRTUAL_KEY,
            VK_LWIN,
        };
        let inputs = [
            INPUT {
                r#type: INPUT_KEYBOARD,
                Anonymous: INPUT_0 {
                    ki: KEYBDINPUT {
                        wVk: VK_LWIN,
                        ..Default::default()
                    },
                },
            },
            INPUT {
                r#type: INPUT_KEYBOARD,
                Anonymous: INPUT_0 {
                    ki: KEYBDINPUT {
                        wVk: VIRTUAL_KEY(vk),
                        ..Default::default()
                    },
                },
            },
            INPUT {
                r#type: INPUT_KEYBOARD,
                Anonymous: INPUT_0 {
                    ki: KEYBDINPUT {
                        wVk: VIRTUAL_KEY(vk),
                        dwFlags: KEYEVENTF_KEYUP,
                        ..Default::default()
                    },
                },
            },
            INPUT {
                r#type: INPUT_KEYBOARD,
                Anonymous: INPUT_0 {
                    ki: KEYBDINPUT {
                        wVk: VK_LWIN,
                        dwFlags: KEYEVENTF_KEYUP,
                        ..Default::default()
                    },
                },
            },
        ];
        unsafe {
            let _ = SendInput(&inputs, std::mem::size_of::<INPUT>() as i32);
        }
    }

    fn send_escape_key() {
        use windows::Win32::UI::Input::KeyboardAndMouse::{
            INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, SendInput, VK_ESCAPE,
        };
        let inputs = [
            INPUT {
                r#type: INPUT_KEYBOARD,
                Anonymous: INPUT_0 {
                    ki: KEYBDINPUT {
                        wVk: VK_ESCAPE,
                        ..Default::default()
                    },
                },
            },
            INPUT {
                r#type: INPUT_KEYBOARD,
                Anonymous: INPUT_0 {
                    ki: KEYBDINPUT {
                        wVk: VK_ESCAPE,
                        dwFlags: KEYEVENTF_KEYUP,
                        ..Default::default()
                    },
                },
            },
        ];
        unsafe {
            let _ = SendInput(&inputs, std::mem::size_of::<INPUT>() as i32);
        }
    }

    fn toggle_shell_control_via_uia(
        chord_vk: u16,
        match_names: &'static [&'static str],
        desired_state: Option<bool>,
    ) -> Option<bool> {
        use windows::Win32::System::Com::{
            CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, CoCreateInstance, CoInitializeEx,
            CoUninitialize,
        };
        use windows::Win32::System::Variant::{
            VARIANT, VARIANT_0, VARIANT_0_0, VARIANT_0_0_0, VT_BSTR, VT_I4, VariantClear,
        };
        use windows::Win32::UI::Accessibility::{
            CUIAutomation, IUIAutomation, IUIAutomationInvokePattern, IUIAutomationTogglePattern,
            ToggleState_On, TreeScope_Children, TreeScope_Descendants, UIA_ButtonControlTypeId,
            UIA_ClassNamePropertyId, UIA_ControlTypePropertyId, UIA_InvokePatternId,
            UIA_TogglePatternId,
        };
        use windows::core::BSTR;

        std::thread::Builder::new()
            .name("lumen-uia-toggle".into())
            .spawn(move || unsafe {
                let hr_co = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
                let should_uninit = hr_co.is_ok();
                let uia_res: windows::core::Result<IUIAutomation> =
                    CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER);
                let mut toggled_to: Option<bool> = None;
                if let Ok(uia) = uia_res {
                    send_win_chord(chord_vk);
                    let mut cond_var = VARIANT {
                        Anonymous: VARIANT_0 {
                            Anonymous: std::mem::ManuallyDrop::new(VARIANT_0_0 {
                                vt: VT_I4,
                                wReserved1: 0,
                                wReserved2: 0,
                                wReserved3: 0,
                                Anonymous: VARIANT_0_0_0 {
                                    lVal: UIA_ButtonControlTypeId.0,
                                },
                            }),
                        },
                    };
                    let mut shell_class_var = VARIANT {
                        Anonymous: VARIANT_0 {
                            Anonymous: std::mem::ManuallyDrop::new(VARIANT_0_0 {
                                vt: VT_BSTR,
                                wReserved1: 0,
                                wReserved2: 0,
                                wReserved3: 0,
                                Anonymous: VARIANT_0_0_0 {
                                    bstrVal: std::mem::ManuallyDrop::new(BSTR::from(
                                        "Windows.UI.Core.CoreWindow",
                                    )),
                                },
                            }),
                        },
                    };
                    let conditions = (
                        uia.CreatePropertyCondition(UIA_ControlTypePropertyId, &cond_var),
                        uia.CreatePropertyCondition(UIA_ClassNamePropertyId, &shell_class_var),
                    );
                    let _ = VariantClear(&mut cond_var);
                    let _ = VariantClear(&mut shell_class_var);
                    if let (Ok(btn_cond), Ok(shell_cond)) = conditions {
                        for _attempt in 0..16 {
                            std::thread::sleep(std::time::Duration::from_millis(30));
                            let Ok(root) = uia.GetRootElement() else {
                                continue;
                            };
                            let Ok(shell_wins) = root.FindAll(TreeScope_Children, &shell_cond)
                            else {
                                continue;
                            };
                            let win_count = shell_wins.Length().unwrap_or(0);
                            let mut found = false;
                            'win_loop: for w_idx in 0..win_count {
                                let Ok(shell_win) = shell_wins.GetElement(w_idx) else {
                                    continue;
                                };
                                let Ok(arr) = shell_win.FindAll(TreeScope_Descendants, &btn_cond)
                                else {
                                    continue;
                                };
                                let len = arr.Length().unwrap_or(0);
                                for i in 0..len {
                                    let Ok(el) = arr.GetElement(i) else {
                                        continue;
                                    };
                                    let name = el
                                        .CurrentName()
                                        .map(|b| b.display().to_string().to_lowercase())
                                        .unwrap_or_default();
                                    let auto_id = el
                                        .CurrentAutomationId()
                                        .map(|b| b.display().to_string().to_lowercase())
                                        .unwrap_or_default();
                                    let is_match = match_names.iter().any(|needle| {
                                        let n = needle.to_lowercase();
                                        name.contains(&n) || auto_id.contains(&n)
                                    });
                                    if !is_match {
                                        continue;
                                    }
                                    found = true;
                                    if let Ok(toggle_pat) = el
                                        .GetCurrentPatternAs::<IUIAutomationTogglePattern>(
                                            UIA_TogglePatternId,
                                        )
                                    {
                                        let cur_on = toggle_pat
                                            .CurrentToggleState()
                                            .is_ok_and(|s| s == ToggleState_On);
                                        if desired_state.is_none_or(|want| want != cur_on)
                                            && toggle_pat.Toggle().is_ok()
                                        {
                                            toggled_to = Some(!cur_on);
                                        } else if let Some(want) = desired_state {
                                            toggled_to = Some(want);
                                        }
                                        break 'win_loop;
                                    }
                                    if let Ok(invoke_pat) = el
                                        .GetCurrentPatternAs::<IUIAutomationInvokePattern>(
                                            UIA_InvokePatternId,
                                        )
                                        && invoke_pat.Invoke().is_ok()
                                    {
                                        toggled_to = desired_state.or(Some(true));
                                        break 'win_loop;
                                    }
                                }
                            }
                            if found {
                                break;
                            }
                        }
                    }
                    std::thread::sleep(std::time::Duration::from_millis(25));
                    send_escape_key();
                }
                if should_uninit {
                    CoUninitialize();
                }
                toggled_to
            })
            .ok()?
            .join()
            .ok()
            .flatten()
    }

    /// Toggles Windows 10/11 Do Not Disturb (`Priority Only` = `1` / `Off` = `0`) immediately via
    /// Windows 11 Notification Center UIA (so the taskbar DND icon flips reliably) + CloudStore + WNF.
    pub fn set_windows_dnd_enabled(enabled: bool) -> Result<(), String> {
        let _ = set_windows_toast_notifications_enabled(true);
        if is_windows_dnd_enabled() == enabled {
            return Ok(());
        }
        // 0x4E = 'N' (Win+N opens Windows 11 Notification Center with Do Not Disturb toggle)
        let uia_ok = toggle_shell_control_via_uia(
            0x4E,
            &[
                "do not disturb",
                "donotdisturb",
                "quiet hours",
                "quiethours",
            ],
            Some(enabled),
        )
        .is_some();
        if uia_ok {
            std::thread::sleep(std::time::Duration::from_millis(60));
            return Ok(());
        }
        write_cloudstore_dnd_state(enabled);
        let state_id = WNF_SHEL_QUIETHOURS_ACTIVE_PROFILE_CHANGED;
        let profile: u32 = u32::from(enabled);
        let bytes = profile.to_le_bytes();
        // SAFETY: Fallback update for the current user session's Quiet Hours profile WNF state.
        let status = unsafe {
            NtUpdateWnfStateData(
                &raw const state_id,
                bytes.as_ptr(),
                4,
                core::ptr::null(),
                core::ptr::null(),
                0,
                0,
            )
        };
        if status < 0 {
            return Err(format!("NtUpdateWnfStateData failed: 0x{status:08X}"));
        }
        Ok(())
    }

    /// Excludes or includes an overlay HWND from Windows screen capture/recording (`WDA_EXCLUDEFROMCAPTURE` / `WDA_NONE`).
    pub fn set_window_exclude_from_capture(raw_hwnd: isize, exclude: bool) -> bool {
        if raw_hwnd == 0 {
            return false;
        }
        use windows::Win32::UI::WindowsAndMessaging::{
            SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE, WDA_NONE,
        };
        let affinity = if exclude {
            WDA_EXCLUDEFROMCAPTURE
        } else {
            WDA_NONE
        };
        // SAFETY: Valid overlay HWND owned by the current process.
        unsafe { SetWindowDisplayAffinity(HWND(raw_hwnd as *mut core::ffi::c_void), affinity) }
            .is_ok()
    }

    /// Checks whether a dedicated screen capture or broadcasting process is currently running.
    #[must_use]
    pub fn is_screen_capture_active() -> bool {
        use windows::Win32::Foundation::CloseHandle;
        use windows::Win32::System::Diagnostics::ToolHelp::{
            CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW,
            TH32CS_SNAPPROCESS,
        };
        const CAPTURE_EXES: &[&str] = &[
            "obs64.exe",
            "obs32.exe",
            "obs.exe",
            "streamlabs obs.exe",
            "xsplit.core.exe",
            "sharex.exe",
            "snippingtool.exe",
            "screenclippinghost.exe",
            "bandicam.exe",
            "camtasia.exe",
            "loom.exe",
            "fraps.exe",
            "action.exe",
        ];
        unsafe {
            let Ok(snapshot) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else {
                return false;
            };
            let mut entry = PROCESSENTRY32W {
                dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
                ..Default::default()
            };
            let mut found = false;
            if Process32FirstW(snapshot, &mut entry).is_ok() {
                loop {
                    let len = entry
                        .szExeFile
                        .iter()
                        .position(|&c| c == 0)
                        .unwrap_or(entry.szExeFile.len());
                    let exe =
                        String::from_utf16_lossy(&entry.szExeFile[..len]).to_ascii_lowercase();
                    if CAPTURE_EXES.iter().any(|candidate| exe == *candidate) {
                        found = true;
                        break;
                    }
                    if Process32NextW(snapshot, &mut entry).is_err() {
                        break;
                    }
                }
            }
            let _ = CloseHandle(snapshot);
            found
        }
    }

    /// Checks active camera (ConsentStore `KEY_READ`) and real-time WASAPI active microphone capture sessions.
    #[must_use]
    pub fn privacy_device_status() -> (bool, bool) {
        let webcam = is_consent_device_active(
            "Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\webcam",
        );
        let mic = is_wasapi_mic_capture_active();
        (webcam, mic)
    }

    fn is_wasapi_mic_capture_active() -> bool {
        use windows::Win32::Media::Audio::{
            AudioSessionStateActive, DEVICE_STATE_ACTIVE, IAudioSessionManager2,
            IMMDeviceEnumerator, MMDeviceEnumerator, eCapture,
        };
        use windows::Win32::System::Com::{
            CLSCTX_ALL, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx,
        };
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let Ok(enumerator): Result<IMMDeviceEnumerator, _> =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
            else {
                return false;
            };
            let Ok(collection) = enumerator.EnumAudioEndpoints(eCapture, DEVICE_STATE_ACTIVE)
            else {
                return false;
            };
            let count = collection.GetCount().unwrap_or(0);
            for dev_idx in 0..count {
                let Ok(device) = collection.Item(dev_idx) else {
                    continue;
                };
                let Ok(mgr) = device.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) else {
                    continue;
                };
                let Ok(sessions) = mgr.GetSessionEnumerator() else {
                    continue;
                };
                let sess_count = sessions.GetCount().unwrap_or(0);
                for s_idx in 0..sess_count {
                    let Ok(ctrl) = sessions.GetSession(s_idx) else {
                        continue;
                    };
                    if ctrl.GetState().ok() == Some(AudioSessionStateActive) {
                        return true;
                    }
                }
            }
        }
        false
    }

    fn is_consent_device_active(base_subkey: &str) -> bool {
        use windows::Win32::System::Registry::{
            KEY_READ, REG_QWORD, REG_VALUE_TYPE, RegEnumKeyExW,
        };

        fn check_key(hkey: HKEY, depth: u8) -> bool {
            let mut stop_val = 0u64;
            let mut stop_size = core::mem::size_of::<u64>() as u32;
            let mut val_type = REG_VALUE_TYPE::default();
            let stop_name = HSTRING::from("LastUsedTimeStop");
            // SAFETY: Standard read-only registry query on open HKEY.
            let has_stop = unsafe {
                RegQueryValueExW(
                    hkey,
                    PCWSTR(stop_name.as_ptr()),
                    None,
                    Some(&mut val_type),
                    Some((&mut stop_val as *mut u64).cast::<u8>()),
                    Some(&mut stop_size),
                ) == ERROR_SUCCESS
                    && val_type == REG_QWORD
            };
            if has_stop && stop_val == 0 {
                let mut start_val = 0u64;
                let mut start_size = core::mem::size_of::<u64>() as u32;
                let start_name = HSTRING::from("LastUsedTimeStart");
                let has_start = unsafe {
                    RegQueryValueExW(
                        hkey,
                        PCWSTR(start_name.as_ptr()),
                        None,
                        None,
                        Some((&mut start_val as *mut u64).cast::<u8>()),
                        Some(&mut start_size),
                    ) == ERROR_SUCCESS
                };
                if has_start && start_val > 0 {
                    return true;
                }
            }

            if depth >= 2 {
                return false;
            }

            let mut idx = 0u32;
            loop {
                let mut buf = [0u16; 256];
                let mut len = buf.len() as u32;
                // SAFETY: Enumerating subkeys of an open HKCU key.
                let err = unsafe {
                    RegEnumKeyExW(
                        hkey,
                        idx,
                        Some(windows::core::PWSTR(buf.as_mut_ptr())),
                        &mut len,
                        None,
                        None,
                        None,
                        None,
                    )
                };
                if err != ERROR_SUCCESS {
                    break;
                }
                idx += 1;
                let mut sub = HKEY::default();
                // SAFETY: `buf[..len]` is valid UTF-16 subkey name.
                let sub_wide: Vec<u16> = buf[..len as usize].iter().copied().chain([0]).collect();
                if unsafe {
                    RegOpenKeyExW(hkey, PCWSTR(sub_wide.as_ptr()), Some(0), KEY_READ, &mut sub)
                } == ERROR_SUCCESS
                {
                    let active = check_key(sub, depth + 1);
                    let _ = unsafe { RegCloseKey(sub) };
                    if active {
                        return true;
                    }
                }
            }
            false
        }

        let subkey = HSTRING::from(base_subkey);
        let mut root = HKEY::default();
        // SAFETY: Read-only open under HKCU with KEY_READ so NonPackaged subkeys enumerate.
        if unsafe {
            RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                Some(0),
                KEY_READ,
                &mut root,
            )
        } != ERROR_SUCCESS
        {
            return false;
        }
        let active = check_key(root, 0);
        let _ = unsafe { RegCloseKey(root) };
        active
    }

    /// Locks the active Windows workstation session (`LockWorkStation`).
    pub fn lock_workstation() -> Result<(), String> {
        // SAFETY: Standard Win32 user-session lock call with no pointer arguments.
        unsafe {
            windows::Win32::System::Shutdown::LockWorkStation()
                .map_err(|e| format!("LockWorkStation failed: {e}"))
        }
    }

    fn capture_primary_bgra() -> Result<(i32, i32, Vec<u8>), String> {
        use windows::Win32::Graphics::Gdi::{
            BI_RGB, BITMAPINFO, BITMAPINFOHEADER, BitBlt, CreateCompatibleBitmap,
            CreateCompatibleDC, DIB_RGB_COLORS, DeleteDC, DeleteObject, GetDC, GetDIBits,
            ReleaseDC, SRCCOPY, SelectObject,
        };
        use windows::Win32::UI::WindowsAndMessaging::{GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN};

        // SAFETY: Standard Win32 GDI screen capture of primary display into a top-down BGRA buffer.
        unsafe {
            let w = GetSystemMetrics(SM_CXSCREEN);
            let h = GetSystemMetrics(SM_CYSCREEN);
            if w <= 0 || h <= 0 {
                return Err("invalid screen dimensions".into());
            }
            let screen_dc = GetDC(None);
            let mem_dc = CreateCompatibleDC(Some(screen_dc));
            let bmp = CreateCompatibleBitmap(screen_dc, w, h);
            let old = SelectObject(mem_dc, bmp.into());
            let blit_ok = BitBlt(mem_dc, 0, 0, w, h, Some(screen_dc), 0, 0, SRCCOPY).is_ok();

            let mut bmi = BITMAPINFO {
                bmiHeader: BITMAPINFOHEADER {
                    biSize: core::mem::size_of::<BITMAPINFOHEADER>() as u32,
                    biWidth: w,
                    biHeight: -h,
                    biPlanes: 1,
                    biBitCount: 32,
                    biCompression: BI_RGB.0,
                    ..Default::default()
                },
                ..Default::default()
            };
            let mut pixels = vec![0u8; (w as usize) * (h as usize) * 4];
            let lines = if blit_ok {
                GetDIBits(
                    mem_dc,
                    bmp,
                    0,
                    h as u32,
                    Some(pixels.as_mut_ptr().cast()),
                    &mut bmi,
                    DIB_RGB_COLORS,
                )
            } else {
                0
            };

            SelectObject(mem_dc, old);
            let _ = DeleteObject(bmp.into());
            let _ = DeleteDC(mem_dc);
            let _ = ReleaseDC(None, screen_dc);

            if lines == 0 {
                return Err("screen capture failed".into());
            }
            Ok((w, h, pixels))
        }
    }

    fn copy_unicode_to_clipboard(text: &str) -> Result<(), String> {
        use windows::Win32::Foundation::HANDLE;
        use windows::Win32::System::DataExchange::{
            CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData,
        };
        use windows::Win32::System::Memory::{
            GMEM_MOVEABLE, GlobalAlloc, GlobalLock, GlobalUnlock,
        };

        const CF_UNICODETEXT: u32 = 13;
        let mut wide: Vec<u16> = text.encode_utf16().collect();
        wide.push(0);
        let byte_len = wide.len() * 2;

        // SAFETY: Standard Win32 clipboard allocation and ownership transfer on success.
        unsafe {
            OpenClipboard(None).map_err(|e| format!("OpenClipboard failed: {e}"))?;
            let _ = EmptyClipboard();
            let Ok(hmem) = GlobalAlloc(GMEM_MOVEABLE, byte_len) else {
                let _ = CloseClipboard();
                return Err("GlobalAlloc failed".into());
            };
            let ptr = GlobalLock(hmem);
            if ptr.is_null() {
                let _ = CloseClipboard();
                return Err("GlobalLock failed".into());
            }
            core::ptr::copy_nonoverlapping(wide.as_ptr().cast::<u8>(), ptr.cast::<u8>(), byte_len);
            let _ = GlobalUnlock(hmem);
            if SetClipboardData(CF_UNICODETEXT, Some(HANDLE(hmem.0))).is_err() {
                let _ = CloseClipboard();
                return Err("SetClipboardData failed".into());
            }
            let _ = CloseClipboard();
        }
        Ok(())
    }

    pub fn write_clipboard_text(text: &str) -> Result<(), String> {
        copy_unicode_to_clipboard(text)
    }

    fn base64_encode_bytes(bytes: &[u8]) -> String {
        const TABLE: &[u8; 64] =
            b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
        for chunk in bytes.chunks(3) {
            let b0 = u32::from(chunk[0]);
            let b1 = if chunk.len() > 1 {
                u32::from(chunk[1])
            } else {
                0
            };
            let b2 = if chunk.len() > 2 {
                u32::from(chunk[2])
            } else {
                0
            };
            let n = (b0 << 16) | (b1 << 8) | b2;
            out.push(TABLE[((n >> 18) & 63) as usize] as char);
            out.push(TABLE[((n >> 12) & 63) as usize] as char);
            out.push(if chunk.len() > 1 {
                TABLE[((n >> 6) & 63) as usize] as char
            } else {
                '='
            });
            out.push(if chunk.len() > 2 {
                TABLE[(n & 63) as usize] as char
            } else {
                '='
            });
        }
        out
    }

    fn encode_bgra_to_png_bytes(w: u32, h: u32, bgra: &[u8]) -> Result<Vec<u8>, String> {
        use windows::Graphics::Imaging::{BitmapAlphaMode, BitmapEncoder, BitmapPixelFormat};
        use windows::Storage::Streams::{DataReader, InMemoryRandomAccessStream};

        let stream =
            InMemoryRandomAccessStream::new().map_err(|e| format!("create stream failed: {e}"))?;
        let encoder = BitmapEncoder::CreateAsync(
            BitmapEncoder::PngEncoderId().map_err(|e| e.to_string())?,
            &stream,
        )
        .map_err(|e| format!("BitmapEncoder::CreateAsync failed: {e}"))?
        .join()
        .map_err(|e| format!("BitmapEncoder join failed: {e}"))?;
        encoder
            .SetPixelData(
                BitmapPixelFormat::Bgra8,
                BitmapAlphaMode::Premultiplied,
                w,
                h,
                96.0,
                96.0,
                bgra,
            )
            .map_err(|e| format!("SetPixelData failed: {e}"))?;
        encoder
            .FlushAsync()
            .map_err(|e| format!("FlushAsync failed: {e}"))?
            .join()
            .map_err(|e| format!("FlushAsync join failed: {e}"))?;

        let size = stream.Size().map_err(|e| e.to_string())? as usize;
        let _ = stream.Seek(0);
        let reader = DataReader::CreateDataReader(&stream).map_err(|e| e.to_string())?;
        reader
            .LoadAsync(size as u32)
            .map_err(|e| e.to_string())?
            .join()
            .map_err(|e| e.to_string())?;
        let mut png_bytes = vec![0u8; size];
        reader
            .ReadBytes(&mut png_bytes)
            .map_err(|e| e.to_string())?;
        Ok(png_bytes)
    }

    fn downscale_bgra_nearest(w: u32, h: u32, bgra: &[u8], max_w: u32) -> (u32, u32, Vec<u8>) {
        if w <= max_w || w == 0 || h == 0 {
            return (w, h, bgra.to_vec());
        }
        let tw = max_w;
        let th = ((u64::from(h) * u64::from(tw)) / u64::from(w)).max(1) as u32;
        let mut out = vec![0u8; (tw as usize) * (th as usize) * 4];
        for ty in 0..th {
            let sy =
                ((u64::from(ty) * u64::from(h)) / u64::from(th)).min(u64::from(h - 1)) as usize;
            for tx in 0..tw {
                let sx =
                    ((u64::from(tx) * u64::from(w)) / u64::from(tw)).min(u64::from(w - 1)) as usize;
                let src_idx = (sy * (w as usize) + sx) * 4;
                let dst_idx = ((ty as usize) * (tw as usize) + (tx as usize)) * 4;
                out[dst_idx..dst_idx + 4].copy_from_slice(&bgra[src_idx..src_idx + 4]);
            }
        }
        (tw, th, out)
    }

    #[must_use]
    pub fn read_clipboard_image() -> Option<ClipboardImageCapture> {
        use windows::Win32::Graphics::Gdi::BITMAPINFOHEADER;
        use windows::Win32::System::DataExchange::{
            CloseClipboard, GetClipboardData, IsClipboardFormatAvailable, OpenClipboard,
        };
        use windows::Win32::System::Memory::{GlobalLock, GlobalSize, GlobalUnlock};

        const CF_DIB: u32 = 8;
        let dib_bytes: Vec<u8> = unsafe {
            if IsClipboardFormatAvailable(CF_DIB).is_err() || OpenClipboard(None).is_err() {
                return None;
            }
            let result = (|| {
                let handle = GetClipboardData(CF_DIB).ok()?;
                let hmem = windows::Win32::Foundation::HGLOBAL(handle.0);
                let byte_len = GlobalSize(hmem);
                if byte_len < core::mem::size_of::<BITMAPINFOHEADER>()
                    || byte_len > 64 * 1024 * 1024
                {
                    return None;
                }
                let ptr = GlobalLock(hmem);
                if ptr.is_null() {
                    return None;
                }
                let slice = core::slice::from_raw_parts(ptr.cast::<u8>(), byte_len);
                let owned = slice.to_vec();
                let _ = GlobalUnlock(hmem);
                Some(owned)
            })();
            let _ = CloseClipboard();
            result
        }?;

        let hdr_size = core::mem::size_of::<BITMAPINFOHEADER>();
        if dib_bytes.len() < hdr_size {
            return None;
        }
        let mut hdr = BITMAPINFOHEADER::default();
        // SAFETY: Copy unaligned BITMAPINFOHEADER bytes cleanly.
        unsafe {
            core::ptr::copy_nonoverlapping(
                dib_bytes.as_ptr(),
                core::ptr::addr_of_mut!(hdr).cast::<u8>(),
                hdr_size,
            );
        }
        let w = hdr.biWidth;
        let h_signed = hdr.biHeight;
        let top_down = h_signed < 0;
        let h = h_signed.unsigned_abs();
        if w <= 0 || w > 8192 || h == 0 || h > 8192 {
            return None;
        }
        let w = w as u32;
        let bpp = hdr.biBitCount;
        if bpp != 32 && bpp != 24 {
            return None;
        }
        let extra_masks = if hdr.biCompression == 3 && hdr.biSize as usize == hdr_size {
            12usize
        } else {
            0usize
        };
        let pixel_offset = (hdr.biSize as usize)
            .saturating_add(extra_masks)
            .saturating_add((hdr.biClrUsed as usize) * 4);
        if pixel_offset >= dib_bytes.len() {
            return None;
        }
        let stride = (((w as usize) * (bpp as usize)).div_ceil(32)) * 4;
        let needed = pixel_offset.saturating_add(stride.saturating_mul(h as usize));
        if dib_bytes.len() < needed {
            return None;
        }

        let mut bgra = vec![0u8; (w as usize) * (h as usize) * 4];
        for row in 0..(h as usize) {
            let src_row = if top_down {
                row
            } else {
                (h as usize) - 1 - row
            };
            let row_start = pixel_offset + src_row * stride;
            let dst_start = row * (w as usize) * 4;
            if bpp == 32 {
                let src = &dib_bytes[row_start..row_start + (w as usize) * 4];
                bgra[dst_start..dst_start + (w as usize) * 4].copy_from_slice(src);
                for px in bgra[dst_start..dst_start + (w as usize) * 4]
                    .as_chunks_mut::<4>()
                    .0
                {
                    if px[3] == 0 {
                        px[3] = 255;
                    }
                }
            } else {
                for x in 0..(w as usize) {
                    let s = row_start + x * 3;
                    let d = dst_start + x * 4;
                    bgra[d] = dib_bytes[s];
                    bgra[d + 1] = dib_bytes[s + 1];
                    bgra[d + 2] = dib_bytes[s + 2];
                    bgra[d + 3] = 255;
                }
            }
        }

        let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
        for b in w.to_le_bytes().into_iter().chain(h.to_le_bytes()) {
            hash ^= u64::from(b);
            hash = hash.wrapping_mul(0x0100_0000_01b3);
        }
        let step = (bgra.len() / 2048).max(1);
        for &b in bgra.iter().step_by(step) {
            hash ^= u64::from(b);
            hash = hash.wrapping_mul(0x0100_0000_01b3);
        }
        let raw_hash = format!("img-{w}x{h}-{hash:016x}");

        let png_bytes = encode_bgra_to_png_bytes(w, h, &bgra).ok()?;
        let (tw, th, thumb_bgra) = downscale_bgra_nearest(w, h, &bgra, 140);
        let thumb_png = encode_bgra_to_png_bytes(tw, th, &thumb_bgra).ok()?;
        let thumb_data_url = format!("data:image/png;base64,{}", base64_encode_bytes(&thumb_png));

        Some(ClipboardImageCapture {
            raw_hash,
            width: w,
            height: h,
            png_bytes,
            thumb_data_url,
        })
    }

    pub fn write_clipboard_png_bytes(png_bytes: &[u8]) -> Result<(), String> {
        use windows::Graphics::Imaging::{
            BitmapAlphaMode, BitmapDecoder, BitmapPixelFormat, BitmapTransform,
            ColorManagementMode, ExifOrientationMode,
        };
        use windows::Storage::Streams::{DataWriter, InMemoryRandomAccessStream};
        use windows::Win32::Foundation::HANDLE;
        use windows::Win32::Graphics::Gdi::{BI_RGB, BITMAPINFOHEADER};
        use windows::Win32::System::DataExchange::{
            CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData,
        };
        use windows::Win32::System::Memory::{
            GMEM_MOVEABLE, GlobalAlloc, GlobalLock, GlobalUnlock,
        };

        let stream = InMemoryRandomAccessStream::new().map_err(|e| format!("stream error: {e}"))?;
        let writer = DataWriter::CreateDataWriter(&stream).map_err(|e| e.to_string())?;
        writer.WriteBytes(png_bytes).map_err(|e| e.to_string())?;
        writer
            .StoreAsync()
            .map_err(|e| e.to_string())?
            .join()
            .map_err(|e| e.to_string())?;
        let _ = writer.DetachStream();
        let _ = stream.Seek(0);

        let decoder = BitmapDecoder::CreateAsync(&stream)
            .map_err(|e| format!("BitmapDecoder failed: {e}"))?
            .join()
            .map_err(|e| format!("BitmapDecoder join failed: {e}"))?;
        let w = decoder.PixelWidth().map_err(|e| e.to_string())?;
        let h = decoder.PixelHeight().map_err(|e| e.to_string())?;
        let provider = decoder
            .GetPixelDataTransformedAsync(
                BitmapPixelFormat::Bgra8,
                BitmapAlphaMode::Premultiplied,
                &BitmapTransform::new().map_err(|e| e.to_string())?,
                ExifOrientationMode::RespectExifOrientation,
                ColorManagementMode::DoNotColorManage,
            )
            .map_err(|e| e.to_string())?
            .join()
            .map_err(|e| e.to_string())?;
        let pixels = provider
            .DetachPixelData()
            .map_err(|e| format!("DetachPixelData failed: {e}"))?;

        let hdr_size = core::mem::size_of::<BITMAPINFOHEADER>();
        let total_len = hdr_size + pixels.len();
        let hdr = BITMAPINFOHEADER {
            biSize: hdr_size as u32,
            biWidth: w as i32,
            biHeight: -(h as i32),
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            biSizeImage: pixels.len() as u32,
            ..Default::default()
        };

        const CF_DIB: u32 = 8;
        unsafe {
            OpenClipboard(None).map_err(|e| format!("OpenClipboard failed: {e}"))?;
            let _ = EmptyClipboard();
            let Ok(hmem) = GlobalAlloc(GMEM_MOVEABLE, total_len) else {
                let _ = CloseClipboard();
                return Err("GlobalAlloc failed".into());
            };
            let ptr = GlobalLock(hmem);
            if ptr.is_null() {
                let _ = CloseClipboard();
                return Err("GlobalLock failed".into());
            }
            core::ptr::copy_nonoverlapping(
                core::ptr::addr_of!(hdr).cast::<u8>(),
                ptr.cast::<u8>(),
                hdr_size,
            );
            core::ptr::copy_nonoverlapping(
                pixels.as_ptr(),
                ptr.cast::<u8>().add(hdr_size),
                pixels.len(),
            );
            let _ = GlobalUnlock(hmem);
            if SetClipboardData(CF_DIB, Some(HANDLE(hmem.0))).is_err() {
                let _ = CloseClipboard();
                return Err("SetClipboardData(CF_DIB) failed".into());
            }
            let _ = CloseClipboard();
        }
        Ok(())
    }

    #[must_use]
    pub fn read_clipboard_text() -> Option<String> {
        use windows::Win32::System::DataExchange::{
            CloseClipboard, GetClipboardData, IsClipboardFormatAvailable, OpenClipboard,
        };
        use windows::Win32::System::Memory::{GlobalLock, GlobalUnlock};

        const CF_UNICODETEXT: u32 = 13;
        unsafe {
            if IsClipboardFormatAvailable(CF_UNICODETEXT).is_err() {
                return None;
            }
            if OpenClipboard(None).is_err() {
                return None;
            }
            let result = (|| {
                let handle = GetClipboardData(CF_UNICODETEXT).ok()?;
                let hmem = windows::Win32::Foundation::HGLOBAL(handle.0);
                let ptr = GlobalLock(hmem);
                if ptr.is_null() {
                    return None;
                }
                let wide_ptr = ptr.cast::<u16>();
                let mut len = 0usize;
                while len < 4096 && *wide_ptr.add(len) != 0 {
                    len += 1;
                }
                let slice = core::slice::from_raw_parts(wide_ptr, len);
                let text = String::from_utf16_lossy(slice);
                let _ = GlobalUnlock(hmem);
                Some(text)
            })();
            let _ = CloseClipboard();
            result
        }
    }

    pub fn clear_clipboard_if_matching(expected_text: &str) -> bool {
        use windows::Win32::System::DataExchange::{CloseClipboard, EmptyClipboard, OpenClipboard};

        let Some(current) = read_clipboard_text() else {
            return false;
        };
        if current.trim() != expected_text.trim() {
            return false;
        }
        unsafe {
            if OpenClipboard(None).is_err() {
                return false;
            }
            let cleared = EmptyClipboard().is_ok();
            let _ = CloseClipboard();
            cleared
        }
    }

    #[must_use]
    pub fn quick_radios_status() -> (Option<bool>, Option<bool>) {
        use windows::Devices::Radios::{Radio, RadioKind, RadioState};

        let _ = Radio::RequestAccessAsync().and_then(|op| op.join());
        let Ok(op) = Radio::GetRadiosAsync() else {
            return (None, None);
        };
        let Ok(radios) = op.join() else {
            return (None, None);
        };
        let mut wifi: Option<bool> = None;
        let mut bt: Option<bool> = None;
        for radio in radios {
            let Ok(kind) = radio.Kind() else {
                continue;
            };
            let Some(is_on) = radio.State().ok().map(|s| s == RadioState::On) else {
                continue;
            };
            if kind == RadioKind::WiFi {
                wifi = Some(wifi.unwrap_or(false) || is_on);
            } else if kind == RadioKind::Bluetooth {
                bt = Some(bt.unwrap_or(false) || is_on);
            }
        }
        (wifi, bt)
    }

    /// Reads whether Windows Airplane Mode (`SystemRadioState`) is currently active.
    #[must_use]
    pub fn is_airplane_mode_on() -> bool {
        use windows::Win32::System::Registry::{
            HKEY_LOCAL_MACHINE, KEY_READ, REG_DWORD, REG_VALUE_TYPE,
        };
        let subkey =
            HSTRING::from("SYSTEM\\CurrentControlSet\\Control\\RadioManagement\\SystemRadioState");
        let mut root = HKEY::default();
        let status = unsafe {
            RegOpenKeyExW(
                HKEY_LOCAL_MACHINE,
                PCWSTR(subkey.as_ptr()),
                Some(0),
                KEY_READ,
                &mut root,
            )
        };
        if status != ERROR_SUCCESS {
            return false;
        }
        let mut value: u32 = 0;
        let mut size: u32 = std::mem::size_of::<u32>() as u32;
        let mut kind = REG_VALUE_TYPE::default();
        let ok = unsafe {
            RegQueryValueExW(
                root,
                PCWSTR::null(),
                None,
                Some(&mut kind),
                Some((&mut value as *mut u32).cast()),
                Some(&mut size),
            ) == ERROR_SUCCESS
                && kind == REG_DWORD
        };
        let _ = unsafe { RegCloseKey(root) };
        ok && value != 0
    }

    pub fn toggle_radio_kind(wifi: bool) -> Result<bool, String> {
        use windows::Devices::Radios::{Radio, RadioAccessStatus, RadioKind, RadioState};

        let access = Radio::RequestAccessAsync()
            .map_err(|e| format!("radio access request failed: {e}"))?
            .join()
            .map_err(|e| format!("radio access join failed: {e}"))?;
        let radios = Radio::GetRadiosAsync()
            .map_err(|e| format!("enumerate radios failed: {e}"))?
            .join()
            .map_err(|e| format!("enumerate radios join failed: {e}"))?;
        let target_kind = if wifi {
            RadioKind::WiFi
        } else {
            RadioKind::Bluetooth
        };
        let mut any_found = false;
        let mut desired_next: Option<bool> = None;
        let mut winrt_denied = access != RadioAccessStatus::Allowed;
        for radio in radios {
            if radio.Kind().ok() == Some(target_kind) {
                any_found = true;
                let current = radio.State().unwrap_or(RadioState::Off);
                let next_on = desired_next.unwrap_or(current != RadioState::On);
                desired_next = Some(next_on);
                let next = if next_on {
                    RadioState::On
                } else {
                    RadioState::Off
                };
                if let Ok(op) = radio.SetStateAsync(next)
                    && let Ok(status) = op.join()
                    && status == RadioAccessStatus::Allowed
                {
                    continue;
                }
                winrt_denied = true;
            }
        }
        if any_found && !winrt_denied {
            return Ok(desired_next.unwrap_or(false));
        }
        // Fallback for unpackaged Win32 apps when Windows blocks Radio::SetStateAsync:
        // toggle via Windows Quick Settings (Win+A) UI Automation.
        let needles: &[&str] = if wifi {
            &["wi-fi", "wifi"]
        } else {
            &["bluetooth"]
        };
        if let Some(new_state) = toggle_shell_control_via_uia(0x41, needles, desired_next) {
            return Ok(new_state);
        }
        if !any_found {
            return Err("requested radio adapter not found".into());
        }
        Err("radio control denied by Windows".into())
    }

    static KEEP_AWAKE_TX: std::sync::OnceLock<std::sync::mpsc::Sender<bool>> =
        std::sync::OnceLock::new();
    static KEEP_AWAKE_ACTIVE: std::sync::atomic::AtomicBool =
        std::sync::atomic::AtomicBool::new(false);

    /// Controls Windows display/system idle sleep prevention on a persistent thread (`SetThreadExecutionState`).
    pub fn set_keep_awake(enabled: bool) -> bool {
        use std::sync::atomic::Ordering;
        use windows::Win32::System::Power::{
            ES_CONTINUOUS, ES_DISPLAY_REQUIRED, ES_SYSTEM_REQUIRED, SetThreadExecutionState,
        };

        KEEP_AWAKE_ACTIVE.store(enabled, Ordering::Relaxed);
        let tx = KEEP_AWAKE_TX.get_or_init(|| {
            let (tx, rx) = std::sync::mpsc::channel::<bool>();
            let _ = std::thread::Builder::new()
                .name("lumen-keep-awake".into())
                .spawn(move || {
                    while let Ok(on) = rx.recv() {
                        unsafe {
                            let flags = if on {
                                ES_CONTINUOUS | ES_DISPLAY_REQUIRED | ES_SYSTEM_REQUIRED
                            } else {
                                ES_CONTINUOUS
                            };
                            let _ = SetThreadExecutionState(flags);
                        }
                    }
                });
            tx
        });
        let _ = tx.send(enabled);
        enabled
    }

    #[must_use]
    pub fn is_keep_awake() -> bool {
        KEEP_AWAKE_ACTIVE.load(std::sync::atomic::Ordering::Relaxed)
    }

    /// Reads current Windows Geolocation coordinates using fast OS cached/timed lookup.
    pub fn get_windows_location_opt_in() -> Result<(f64, f64), String> {
        use windows::Devices::Geolocation::{Geolocator, PositionAccuracy};
        use windows::Foundation::TimeSpan;

        let locator = Geolocator::new().map_err(|e| format!("Geolocator init failed: {e}"))?;
        let _ = locator.SetDesiredAccuracy(PositionAccuracy::Default);
        let max_age = TimeSpan {
            duration: 10 * 60 * 10_000_000,
        };
        let timeout = TimeSpan {
            duration: 5 * 10_000_000,
        };
        let pos = locator
            .GetGeopositionAsyncWithAgeAndTimeout(max_age, timeout)
            .map_err(|e| format!("GetGeopositionAsyncWithAgeAndTimeout failed: {e}"))?
            .join()
            .map_err(|e| format!("Geoposition join failed: {e}"))?;
        let coord = pos
            .Coordinate()
            .map_err(|e| format!("Coordinate failed: {e}"))?;
        let point = coord.Point().map_err(|e| format!("Point failed: {e}"))?;
        let basic = point
            .Position()
            .map_err(|e| format!("Position failed: {e}"))?;
        if !basic.Latitude.is_finite() || !basic.Longitude.is_finite() {
            return Err("invalid non-finite geolocation coordinates".into());
        }
        Ok((basic.Latitude, basic.Longitude))
    }

    /// Fetches local current temperature and 15-min precipitation forecast from Open-Meteo.
    pub fn fetch_open_meteo_weather(
        city: &str,
        lat: f64,
        lon: f64,
    ) -> Result<crate::OpenMeteoWeather, String> {
        use windows::Foundation::Uri;
        use windows::Web::Http::HttpClient;

        let url = format!(
            "https://api.open-meteo.com/v1/forecast?latitude={lat:.4}&longitude={lon:.4}&current=temperature_2m,weather_code&minutely_15=precipitation&forecast_minutely_15=4&timezone=auto"
        );
        let uri = Uri::CreateUri(&HSTRING::from(url)).map_err(|e| format!("uri error: {e}"))?;
        let client = HttpClient::new().map_err(|e| format!("http client error: {e}"))?;
        let body = client
            .GetStringAsync(&uri)
            .map_err(|e| format!("weather request failed: {e}"))?
            .join()
            .map_err(|e| format!("weather fetch failed: {e}"))?
            .to_string_lossy()
            .to_string();

        let json: serde_json::Value =
            serde_json::from_str(&body).map_err(|e| format!("invalid weather json: {e}"))?;
        let temp_c = json["current"]["temperature_2m"]
            .as_f64()
            .ok_or_else(|| "missing temperature_2m".to_string())?;
        let code = json["current"]["weather_code"].as_i64().unwrap_or(0) as i32;
        let condition = match code {
            0 | 1 => "clear",
            2 | 3 | 45 | 48 => "cloudy",
            51..=67 | 80..=82 => "rain",
            95..=99 => "storm",
            _ => "clear",
        }
        .to_string();

        let mut precip_note = None;
        if let Some(arr) = json["minutely_15"]["precipitation"].as_array() {
            for (idx, v) in arr.iter().enumerate() {
                if v.as_f64().unwrap_or(0.0) >= 0.1 {
                    let mins = (idx as i32 + 1) * 15;
                    precip_note = Some(format!("rain in {mins} min"));
                    break;
                }
            }
        }

        Ok(crate::OpenMeteoWeather {
            temp_c,
            weather_code: code,
            condition,
            precip_note,
            city: city.to_string(),
            fetched_at: chrono::Utc::now().to_rfc3339(),
            offline: false,
        })
    }

    /// Queries GitHub public latest release metadata (`P6` link-only release checker).
    pub fn fetch_latest_github_release(
        owner_repo: &str,
    ) -> Result<crate::LatestReleaseInfo, String> {
        use windows::Foundation::Uri;
        use windows::Web::Http::HttpClient;

        let url = format!("https://api.github.com/repos/{owner_repo}/releases/latest");
        let uri = Uri::CreateUri(&HSTRING::from(url)).map_err(|e| format!("uri error: {e}"))?;
        let client = HttpClient::new().map_err(|e| format!("http client error: {e}"))?;
        if let Ok(headers) = client.DefaultRequestHeaders() {
            let _ = headers.TryAppendWithoutValidation(
                &HSTRING::from("User-Agent"),
                &HSTRING::from("Lumen-Windows"),
            );
            let _ = headers.TryAppendWithoutValidation(
                &HSTRING::from("Accept"),
                &HSTRING::from("application/vnd.github+json"),
            );
        }
        let body = client
            .GetStringAsync(&uri)
            .map_err(|e| format!("release request failed: {e}"))?
            .join()
            .map_err(|e| format!("release fetch failed: {e}"))?
            .to_string_lossy()
            .to_string();

        let json: serde_json::Value =
            serde_json::from_str(&body).map_err(|e| format!("invalid release json: {e}"))?;
        let tag_name = json["tag_name"]
            .as_str()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .ok_or_else(|| "missing release tag_name".to_string())?
            .to_string();
        let html_url = json["html_url"]
            .as_str()
            .map(str::trim)
            .filter(|s| s.starts_with("https://"))
            .unwrap_or("https://github.com/devabunayem/lumen/releases/latest")
            .to_string();
        let published_at = json["published_at"].as_str().map(ToOwned::to_owned);

        Ok(crate::LatestReleaseInfo {
            tag_name,
            html_url,
            published_at,
        })
    }

    /// Captures the primary screen, writes a PNG file to `output_path`, and copies its path.
    pub fn capture_screen_to_png(output_path: &std::path::Path) -> Result<String, String> {
        let (w, h, pixels) = capture_primary_bgra()?;
        if let Some(parent) = output_path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let png_bytes = encode_bgra_to_png_bytes(w as u32, h as u32, &pixels)?;
        std::fs::write(output_path, &png_bytes).map_err(|e| format!("write png failed: {e}"))?;
        Ok(output_path.to_string_lossy().to_string())
    }

    /// Runs offline Windows WinRT OCR (`Windows.Media.Ocr`) on the current screen and copies text to clipboard.
    pub fn ocr_screen_to_clipboard() -> Result<String, String> {
        use windows::Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap};
        use windows::Media::Ocr::OcrEngine;
        use windows::Storage::Streams::DataWriter;

        let (w, h, pixels) = capture_primary_bgra()?;
        let writer = DataWriter::new().map_err(|e| format!("DataWriter failed: {e}"))?;
        writer
            .WriteBytes(&pixels)
            .map_err(|e| format!("WriteBytes failed: {e}"))?;
        let buffer = writer
            .DetachBuffer()
            .map_err(|e| format!("DetachBuffer failed: {e}"))?;
        let bitmap = SoftwareBitmap::CreateCopyFromBuffer(&buffer, BitmapPixelFormat::Bgra8, w, h)
            .map_err(|e| format!("SoftwareBitmap failed: {e}"))?;

        let engine = OcrEngine::TryCreateFromUserProfileLanguages()
            .map_err(|e| format!("OCR engine unavailable: {e}"))?;
        let result = engine
            .RecognizeAsync(&bitmap)
            .map_err(|e| format!("RecognizeAsync failed: {e}"))?
            .join()
            .map_err(|e| format!("OCR join failed: {e}"))?;
        let text = result
            .Text()
            .map(|t| t.to_string_lossy().trim().to_string())
            .unwrap_or_default();
        if !text.is_empty() {
            let _ = copy_unicode_to_clipboard(&text);
        }
        Ok(text)
    }

    /// Atomically moves and resizes an overlay HWND in a single DWM frame without cursor flicker.
    pub fn set_window_bounds_atomic(raw_hwnd: isize, x: i32, y: i32, width: i32, height: i32) {
        if raw_hwnd == 0 {
            return;
        }
        // SAFETY: Valid HWND belonging to our Tauri overlay window.
        let _ = unsafe {
            SetWindowPos(
                HWND(raw_hwnd as *mut core::ffi::c_void),
                None,
                x,
                y,
                width,
                height,
                SWP_NOZORDER | SWP_NOACTIVATE,
            )
        };
    }

    const WS_EX_LAYERED_FLAG: isize = 0x00080000;
    const WS_EX_TRANSPARENT_FLAG: isize = 0x00000020;
    const GWL_EXSTYLE_INDEX: windows::Win32::UI::WindowsAndMessaging::WINDOW_LONG_PTR_INDEX =
        windows::Win32::UI::WindowsAndMessaging::GWL_EXSTYLE;

    /// Toggles click pass-through on the overlay window (`WS_EX_TRANSPARENT`).
    /// When pass_through is true, mouse clicks pass directly to underlying applications (Chrome, Desktop, etc).
    /// When false, mouse clicks are handled by the Island.
    pub fn set_click_through(raw_hwnd: isize, pass_through: bool) {
        if raw_hwnd == 0 {
            return;
        }
        let hwnd = HWND(raw_hwnd as *mut core::ffi::c_void);
        unsafe {
            use windows::Win32::UI::WindowsAndMessaging::{
                GetWindowLongPtrW, SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
                SWP_NOZORDER, SetWindowLongPtrW, SetWindowPos,
            };
            let current = GetWindowLongPtrW(hwnd, GWL_EXSTYLE_INDEX);
            let target = if pass_through {
                current | WS_EX_LAYERED_FLAG | WS_EX_TRANSPARENT_FLAG
            } else {
                (current | WS_EX_LAYERED_FLAG) & !WS_EX_TRANSPARENT_FLAG
            };
            if current != target {
                SetWindowLongPtrW(hwnd, GWL_EXSTYLE_INDEX, target);
                let _ = SetWindowPos(
                    hwnd,
                    None,
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
                );
            }
        }
    }

    /// Clips the OS window's hit-testable & DWM region to the exact active pill rectangle
    /// (in window-relative physical pixels) so surrounding transparent canvas pixels
    /// are completely non-existent to mouse events and never block apps behind the notch.
    pub fn set_window_pill_region(
        raw_hwnd: isize,
        rel_x: i32,
        rel_y: i32,
        width: i32,
        height: i32,
        corner_radius_px: i32,
        visible: bool,
    ) {
        if raw_hwnd == 0 {
            return;
        }
        let hwnd = HWND(raw_hwnd as *mut core::ffi::c_void);
        unsafe {
            use windows::Win32::Foundation::POINT;
            use windows::Win32::Graphics::Gdi::{
                CombineRgn, CreatePolygonRgn, CreateRectRgn, CreateRoundRectRgn, DeleteObject,
                RGN_OR, SetWindowRgn, WINDING,
            };
            let hrgn = if !visible || width <= 0 || height <= 0 {
                CreateRectRgn(0, 0, 0, 0)
            } else if corner_radius_px > 0 {
                let diam = corner_radius_px * 2;
                let rgn_round =
                    CreateRoundRectRgn(rel_x, rel_y, rel_x + width, rel_y + height, diam, diam);
                // In flush-top Notch mode (rel_y <= 0), keep the top corners square and use
                // tight curved polygons for the concave top ears so no rectangular corner
                // artifacts ever appear when clicking/focusing the island.
                if rel_y <= 0 && !rgn_round.is_invalid() {
                    let top_strip_h = corner_radius_px.min(height);
                    let rgn_top = CreateRectRgn(rel_x, rel_y, rel_x + width, rel_y + top_strip_h);
                    if !rgn_top.is_invalid() {
                        let _ = CombineRgn(Some(rgn_round), Some(rgn_round), Some(rgn_top), RGN_OR);
                        let _ = DeleteObject(rgn_top.into());
                    }
                    let ear = (corner_radius_px * 3 / 4).clamp(16, 24).min(height);
                    let left_pts = [
                        POINT {
                            x: rel_x - ear,
                            y: rel_y,
                        },
                        POINT {
                            x: rel_x + 2,
                            y: rel_y,
                        },
                        POINT {
                            x: rel_x + 2,
                            y: rel_y + ear,
                        },
                        POINT {
                            x: rel_x - ear / 4,
                            y: rel_y + ear / 2,
                        },
                    ];
                    let rgn_left_ear = CreatePolygonRgn(&left_pts, WINDING);
                    if !rgn_left_ear.is_invalid() {
                        let _ = CombineRgn(
                            Some(rgn_round),
                            Some(rgn_round),
                            Some(rgn_left_ear),
                            RGN_OR,
                        );
                        let _ = DeleteObject(rgn_left_ear.into());
                    }
                    let right_pts = [
                        POINT {
                            x: rel_x + width - 2,
                            y: rel_y,
                        },
                        POINT {
                            x: rel_x + width + ear,
                            y: rel_y,
                        },
                        POINT {
                            x: rel_x + width + ear / 4,
                            y: rel_y + ear / 2,
                        },
                        POINT {
                            x: rel_x + width - 2,
                            y: rel_y + ear,
                        },
                    ];
                    let rgn_right_ear = CreatePolygonRgn(&right_pts, WINDING);
                    if !rgn_right_ear.is_invalid() {
                        let _ = CombineRgn(
                            Some(rgn_round),
                            Some(rgn_round),
                            Some(rgn_right_ear),
                            RGN_OR,
                        );
                        let _ = DeleteObject(rgn_right_ear.into());
                    }
                }
                rgn_round
            } else {
                CreateRectRgn(rel_x, rel_y, rel_x + width, rel_y + height)
            };
            if !hrgn.is_invalid() && SetWindowRgn(hwnd, Some(hrgn), false) == 0 {
                let _ = DeleteObject(hrgn.into());
            }
        }
    }

    /// Low-overhead Windows CPU, GPU (PDH + DXGI), RAM, and Network speed sampler.
    pub struct SystemTelemetrySampler {
        prev_cpu: Option<(u64, u64, u64)>,
        prev_net: Option<(u64, u64, std::time::Instant)>,
        session_rx_bytes: u64,
        session_tx_bytes: u64,
        gpu_query: isize,
        gpu_counter: isize,
        gpu_initialized: bool,
        gpu_name: Option<String>,
        vram_total_gb: Option<f32>,
    }

    impl Default for SystemTelemetrySampler {
        fn default() -> Self {
            Self::new()
        }
    }

    impl Drop for SystemTelemetrySampler {
        fn drop(&mut self) {
            if self.gpu_query != 0 {
                use windows::Win32::System::Performance::{PDH_HQUERY, PdhCloseQuery};
                unsafe {
                    let _ = PdhCloseQuery(PDH_HQUERY(self.gpu_query as *mut core::ffi::c_void));
                }
                self.gpu_query = 0;
            }
        }
    }

    impl SystemTelemetrySampler {
        #[must_use]
        pub fn new() -> Self {
            let (gpu_query, gpu_counter) = Self::init_gpu_pdh();
            let (gpu_name, _, vram_total_gb) = Self::query_dxgi_adapter_memory();
            let prev_cpu = Self::read_cpu_times();
            let prev_net = Self::read_net_counters()
                .ok()
                .map(|(rx, tx, _, _)| (rx, tx, std::time::Instant::now()));

            Self {
                prev_cpu,
                prev_net,
                session_rx_bytes: 0,
                session_tx_bytes: 0,
                gpu_query,
                gpu_counter,
                gpu_initialized: false,
                gpu_name,
                vram_total_gb,
            }
        }

        fn filetime_to_u64(ft: windows::Win32::Foundation::FILETIME) -> u64 {
            (u64::from(ft.dwHighDateTime) << 32) | u64::from(ft.dwLowDateTime)
        }

        fn read_cpu_times() -> Option<(u64, u64, u64)> {
            use windows::Win32::Foundation::FILETIME;
            use windows::Win32::System::Threading::GetSystemTimes;
            let (mut idle, mut kernel, mut user) = (
                FILETIME::default(),
                FILETIME::default(),
                FILETIME::default(),
            );
            unsafe {
                GetSystemTimes(Some(&mut idle), Some(&mut kernel), Some(&mut user)).ok()?;
            }
            Some((
                Self::filetime_to_u64(idle),
                Self::filetime_to_u64(kernel),
                Self::filetime_to_u64(user),
            ))
        }

        fn read_cpu_cores_and_ram() -> (u32, u8, f32, f32) {
            use windows::Win32::System::SystemInformation::{
                GetSystemInfo, GlobalMemoryStatusEx, MEMORYSTATUSEX, SYSTEM_INFO,
            };
            unsafe {
                let mut si = SYSTEM_INFO::default();
                GetSystemInfo(&mut si);
                let cores = si.dwNumberOfProcessors.max(1);

                let mut mem = MEMORYSTATUSEX {
                    dwLength: core::mem::size_of::<MEMORYSTATUSEX>() as u32,
                    ..Default::default()
                };
                if GlobalMemoryStatusEx(&mut mem).is_ok() && mem.ullTotalPhys > 0 {
                    let total_gb = (mem.ullTotalPhys as f64 / (1024.0 * 1024.0 * 1024.0)) as f32;
                    let avail_gb = (mem.ullAvailPhys as f64 / (1024.0 * 1024.0 * 1024.0)) as f32;
                    let used_gb = (total_gb - avail_gb).max(0.0);
                    let pct = mem.dwMemoryLoad.min(100) as u8;
                    (cores, pct, used_gb, total_gb)
                } else {
                    (cores, 0, 0.0, 0.0)
                }
            }
        }

        fn init_gpu_pdh() -> (isize, isize) {
            use windows::Win32::System::Performance::{
                PDH_HCOUNTER, PDH_HQUERY, PdhAddEnglishCounterW, PdhCloseQuery,
                PdhCollectQueryData, PdhOpenQueryW,
            };
            unsafe {
                let mut query = PDH_HQUERY::default();
                if PdhOpenQueryW(PCWSTR::null(), 0, &mut query) != 0 {
                    return (0, 0);
                }
                let path = HSTRING::from(r"\GPU Engine(*)\Utilization Percentage");
                let mut counter = PDH_HCOUNTER::default();
                if PdhAddEnglishCounterW(query, PCWSTR(path.as_ptr()), 0, &mut counter) != 0 {
                    let _ = PdhCloseQuery(query);
                    return (0, 0);
                }
                let _ = PdhCollectQueryData(query);
                (query.0 as isize, counter.0 as isize)
            }
        }

        fn sample_gpu_percent(&mut self) -> Option<f32> {
            use std::collections::HashMap;
            use windows::Win32::System::Performance::{
                PDH_FMT_COUNTERVALUE_ITEM_W, PDH_FMT_DOUBLE, PDH_HCOUNTER, PDH_HQUERY,
                PdhCollectQueryData, PdhGetFormattedCounterArrayW,
            };

            if self.gpu_query == 0 || self.gpu_counter == 0 {
                return None;
            }
            let query = PDH_HQUERY(self.gpu_query as *mut core::ffi::c_void);
            let counter = PDH_HCOUNTER(self.gpu_counter as *mut core::ffi::c_void);

            unsafe {
                if PdhCollectQueryData(query) != 0 {
                    return None;
                }
                if !self.gpu_initialized {
                    self.gpu_initialized = true;
                    return Some(0.0);
                }
                let mut buf_size = 0u32;
                let mut item_count = 0u32;
                let status = PdhGetFormattedCounterArrayW(
                    counter,
                    PDH_FMT_DOUBLE,
                    &mut buf_size,
                    &mut item_count,
                    None,
                );
                const PDH_MORE_DATA_STATUS: u32 = 0x8000_07D2;
                if status != PDH_MORE_DATA_STATUS || buf_size == 0 || item_count == 0 {
                    return Some(0.0);
                }
                let elem_bytes = core::mem::size_of::<PDH_FMT_COUNTERVALUE_ITEM_W>();
                let cap = (buf_size as usize).div_ceil(elem_bytes);
                let mut items = Vec::<PDH_FMT_COUNTERVALUE_ITEM_W>::with_capacity(cap);
                let ptr = items.as_mut_ptr();
                if PdhGetFormattedCounterArrayW(
                    counter,
                    PDH_FMT_DOUBLE,
                    &mut buf_size,
                    &mut item_count,
                    Some(ptr),
                ) != 0
                {
                    return Some(0.0);
                }
                items.set_len((item_count as usize).min(cap));

                let mut engine_totals: HashMap<String, f64> = HashMap::new();
                for item in &items {
                    if item.FmtValue.CStatus != 0 {
                        continue;
                    }
                    let val = item.FmtValue.Anonymous.doubleValue;
                    if !val.is_finite() || val <= 0.0 {
                        continue;
                    }
                    let name = if item.szName.is_null() {
                        String::from("eng_0")
                    } else {
                        item.szName.to_string().unwrap_or_else(|_| "eng_0".into())
                    };
                    let bucket = name.split("engtype_").nth(1).unwrap_or("3D").to_string();
                    *engine_totals.entry(bucket).or_insert(0.0) += val;
                }
                let max_pct = engine_totals
                    .values()
                    .copied()
                    .fold(0.0f64, f64::max)
                    .clamp(0.0, 100.0);
                Some(max_pct as f32)
            }
        }

        fn query_dxgi_adapter_memory() -> (Option<String>, Option<f32>, Option<f32>) {
            use windows::Win32::Graphics::Dxgi::{
                CreateDXGIFactory1, DXGI_MEMORY_SEGMENT_GROUP_LOCAL, DXGI_QUERY_VIDEO_MEMORY_INFO,
                IDXGIAdapter3, IDXGIFactory1,
            };
            use windows::core::Interface;

            unsafe {
                let Ok(factory) = CreateDXGIFactory1::<IDXGIFactory1>() else {
                    return (None, None, None);
                };
                let mut best: Option<(String, Option<f32>, f32, usize)> = None;
                let mut idx = 0u32;
                while let Ok(adapter) = factory.EnumAdapters1(idx) {
                    idx += 1;
                    let Ok(desc) = adapter.GetDesc1() else {
                        continue;
                    };
                    // Skip software Basic Render Driver (DXGI_ADAPTER_FLAG_SOFTWARE == 2).
                    if (desc.Flags & 2) != 0 {
                        continue;
                    }
                    let raw_name = &desc.Description;
                    let nul = raw_name
                        .iter()
                        .position(|&c| c == 0)
                        .unwrap_or(raw_name.len());
                    let name = String::from_utf16_lossy(&raw_name[..nul])
                        .trim()
                        .to_string();
                    let total_bytes = desc.DedicatedVideoMemory;
                    let total_gb = (total_bytes as f64 / (1024.0 * 1024.0 * 1024.0)) as f32;
                    let used_gb = adapter.cast::<IDXGIAdapter3>().ok().and_then(|a3| {
                        let mut info = DXGI_QUERY_VIDEO_MEMORY_INFO::default();
                        a3.QueryVideoMemoryInfo(0, DXGI_MEMORY_SEGMENT_GROUP_LOCAL, &mut info)
                            .ok()?;
                        Some((info.CurrentUsage as f64 / (1024.0 * 1024.0 * 1024.0)) as f32)
                    });
                    if best.as_ref().is_none_or(|b| total_bytes > b.3) {
                        best = Some((name, used_gb, total_gb, total_bytes));
                    }
                }
                match best {
                    Some((name, used, total, _)) => {
                        (Some(name), used, (total > 0.05).then_some(total))
                    }
                    None => (None, None, None),
                }
            }
        }

        fn read_net_counters() -> Result<(u64, u64, bool, Option<String>), String> {
            use windows::Win32::Foundation::NO_ERROR;
            use windows::Win32::NetworkManagement::IpHelper::{
                FreeMibTable, GetIfTable2, MIB_IF_TABLE2,
            };
            use windows::Win32::NetworkManagement::Ndis::IfOperStatusUp;

            unsafe {
                let mut table: *mut MIB_IF_TABLE2 = core::ptr::null_mut();
                let err = GetIfTable2(&mut table);
                if err != NO_ERROR || table.is_null() {
                    return Err("GetIfTable2 failed".into());
                }
                let count = (*table).NumEntries as usize;
                let rows = core::slice::from_raw_parts((*table).Table.as_ptr(), count);
                let mut rx_total = 0u64;
                let mut tx_total = 0u64;
                let mut online = false;
                let mut best_if_name: Option<(u64, String)> = None;

                for row in rows {
                    if row.OperStatus != IfOperStatusUp {
                        continue;
                    }
                    // Include physical/connected adapters (Ethernet=6, Wi-Fi=71, WWAN=243/244).
                    let is_real_adapter = matches!(row.Type, 6 | 71 | 243 | 244)
                        || (row.Type != 24
                            && row.Type != 131
                            && (row.InterfaceAndOperStatusFlags._bitfield & 1) != 0);
                    if !is_real_adapter {
                        continue;
                    }
                    online = true;
                    rx_total = rx_total.saturating_add(row.InOctets);
                    tx_total = tx_total.saturating_add(row.OutOctets);

                    let alias_len = row
                        .Alias
                        .iter()
                        .position(|&c| c == 0)
                        .unwrap_or(row.Alias.len());
                    let alias = String::from_utf16_lossy(&row.Alias[..alias_len])
                        .trim()
                        .to_string();
                    let traffic = row.InOctets.saturating_add(row.OutOctets);
                    if !alias.is_empty() && best_if_name.as_ref().is_none_or(|b| traffic > b.0) {
                        best_if_name = Some((traffic, alias));
                    }
                }

                FreeMibTable(table.cast());
                Ok((rx_total, tx_total, online, best_if_name.map(|b| b.1)))
            }
        }

        pub fn sample(&mut self) -> crate::SystemTelemetrySnapshot {
            let cur_cpu = Self::read_cpu_times();
            let cpu_percent = match (self.prev_cpu, cur_cpu) {
                (Some(prev), Some(cur)) => crate::compute_cpu_percent_delta(prev, cur),
                _ => 0.0,
            };
            if cur_cpu.is_some() {
                self.prev_cpu = cur_cpu;
            }

            let (cpu_cores, ram_percent, ram_used_gb, ram_total_gb) =
                Self::read_cpu_cores_and_ram();
            let gpu_percent = self.sample_gpu_percent();
            let (dyn_name, vram_used_gb, dyn_total) = Self::query_dxgi_adapter_memory();
            if self.gpu_name.is_none() {
                self.gpu_name = dyn_name;
            }
            if self.vram_total_gb.is_none() {
                self.vram_total_gb = dyn_total;
            }

            let now = std::time::Instant::now();
            let (net_down_bps, net_up_bps, net_online, net_interface_name) =
                if let Ok((cur_rx, cur_tx, online, if_name)) = Self::read_net_counters() {
                    let (down, up) = if let Some((prev_rx, prev_tx, prev_at)) = self.prev_net {
                        let elapsed_ms = now.duration_since(prev_at).as_millis() as u64;
                        let rx_d = cur_rx.saturating_sub(prev_rx);
                        let tx_d = cur_tx.saturating_sub(prev_tx);
                        self.session_rx_bytes = self.session_rx_bytes.saturating_add(rx_d);
                        self.session_tx_bytes = self.session_tx_bytes.saturating_add(tx_d);
                        crate::compute_net_rates_bps(prev_rx, prev_tx, cur_rx, cur_tx, elapsed_ms)
                    } else {
                        (0, 0)
                    };
                    self.prev_net = Some((cur_rx, cur_tx, now));
                    (down, up, online, if_name)
                } else {
                    (0, 0, false, None)
                };

            crate::SystemTelemetrySnapshot {
                cpu_percent,
                cpu_cores,
                ram_percent,
                ram_used_gb,
                ram_total_gb,
                gpu_percent,
                gpu_name: self.gpu_name.clone(),
                vram_used_gb,
                vram_total_gb: self.vram_total_gb,
                net_down_bps,
                net_up_bps,
                net_session_rx_bytes: self.session_rx_bytes,
                net_session_tx_bytes: self.session_tx_bytes,
                net_online,
                net_interface_name,
            }
        }
    }

    /// Opens the native Windows multi-file picker on a dedicated STA thread and returns selected paths.
    pub fn pick_shelf_files() -> Result<Vec<String>, String> {
        std::thread::Builder::new()
            .name("lumen-file-picker".into())
            .spawn(|| -> Result<Vec<String>, String> {
                use windows::Win32::System::Com::{
                    CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, CoCreateInstance,
                    CoInitializeEx, CoTaskMemFree, CoUninitialize,
                };
                use windows::Win32::UI::Shell::{
                    FOS_ALLOWMULTISELECT, FOS_FILEMUSTEXIST, FOS_FORCEFILESYSTEM, FileOpenDialog,
                    IFileOpenDialog, SIGDN_FILESYSPATH,
                };

                // SAFETY: Dedicated STA thread created solely for standard Windows IFileOpenDialog.
                unsafe {
                    let hr_init = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
                    let res = (|| -> Result<Vec<String>, String> {
                        let dialog: IFileOpenDialog =
                            CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER)
                                .map_err(|e| format!("FileOpenDialog init failed: {e}"))?;
                        let opts = dialog.GetOptions().unwrap_or_default();
                        let _ = dialog.SetOptions(
                            opts | FOS_ALLOWMULTISELECT | FOS_FORCEFILESYSTEM | FOS_FILEMUSTEXIST,
                        );
                        if dialog.Show(None).is_err() {
                            return Ok(Vec::new());
                        }
                        let results = dialog
                            .GetResults()
                            .map_err(|e| format!("GetResults failed: {e}"))?;
                        let count = results.GetCount().unwrap_or(0);
                        let mut paths = Vec::new();
                        for idx in 0..count {
                            if let Ok(item) = results.GetItemAt(idx)
                                && let Ok(pwstr) = item.GetDisplayName(SIGDN_FILESYSPATH)
                            {
                                if let Ok(s) = pwstr.to_string()
                                    && !s.is_empty()
                                {
                                    paths.push(s);
                                }
                                CoTaskMemFree(Some(pwstr.0.cast()));
                            }
                        }
                        Ok(paths)
                    })();
                    if hr_init.is_ok() {
                        CoUninitialize();
                    }
                    res
                }
            })
            .map_err(|e| format!("spawn file picker failed: {e}"))?
            .join()
            .map_err(|_| "file picker thread panicked".to_string())?
    }

    pub fn list_installed_windows_apps() -> Result<Vec<InstalledAppEntry>, String> {
        use std::os::windows::process::CommandExt;

        let out = std::process::Command::new("powershell")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                "Get-StartApps | Where-Object { $_.Name -and $_.AppID } | Sort-Object Name | ConvertTo-Json -Compress",
            ])
            .creation_flags(0x0800_0000)
            .output()
            .map_err(|e| format!("failed to list installed apps: {e}"))?;
        if !out.status.success() {
            return Err(String::from_utf8_lossy(&out.stderr).trim().to_string());
        }
        let stdout = String::from_utf8_lossy(&out.stdout);
        let parsed: serde_json::Value =
            serde_json::from_str(stdout.trim()).unwrap_or(serde_json::Value::Array(Vec::new()));
        let arr = match parsed {
            serde_json::Value::Array(items) => items,
            obj @ serde_json::Value::Object(_) => vec![obj],
            _ => Vec::new(),
        };
        let mut seen = std::collections::HashSet::new();
        let mut apps = Vec::new();
        for item in arr {
            let Some(name) = item.get("Name").and_then(|v| v.as_str()).map(str::trim) else {
                continue;
            };
            let Some(app_id) = item.get("AppID").and_then(|v| v.as_str()).map(str::trim) else {
                continue;
            };
            if name.is_empty() || app_id.is_empty() || !seen.insert(app_id.to_string()) {
                continue;
            }
            apps.push(InstalledAppEntry {
                name: name.to_string(),
                target: format!("shell:AppsFolder\\{app_id}"),
                icon_data_url: None,
            });
        }
        Ok(apps)
    }

    fn extract_app_icon_on_sta(target: &str) -> Option<String> {
        use windows::Win32::Foundation::SIZE;
        use windows::Win32::Graphics::Gdi::{
            BI_RGB, BITMAP, BITMAPINFO, BITMAPINFOHEADER, CreateCompatibleDC, DIB_RGB_COLORS,
            DeleteDC, DeleteObject, GetDIBits, GetObjectW, HGDIOBJ,
        };
        use windows::Win32::System::Com::{
            COINIT_APARTMENTTHREADED, CoInitializeEx, CoUninitialize,
        };
        use windows::Win32::UI::Shell::{
            IShellItemImageFactory, SHCreateItemFromParsingName, SIIGBF_BIGGERSIZEOK,
            SIIGBF_ICONONLY,
        };
        use windows::core::HSTRING;

        let trimmed = target.trim();
        if trimmed.is_empty() {
            return None;
        }
        let parsing_str = if std::path::Path::new(trimmed).exists() || trimmed.contains(':') {
            trimmed.to_string()
        } else {
            format!("shell:AppsFolder\\{trimmed}")
        };
        let parsing = HSTRING::from(parsing_str);

        unsafe {
            let hr_co = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
            let should_uninit = hr_co.is_ok();
            let factory_res: windows::core::Result<IShellItemImageFactory> =
                SHCreateItemFromParsingName(&parsing, None);
            let result = match factory_res {
                Ok(factory) => match factory.GetImage(
                    SIZE { cx: 48, cy: 48 },
                    SIIGBF_ICONONLY | SIIGBF_BIGGERSIZEOK,
                ) {
                    Ok(hbmp) => {
                        let mut bmp = BITMAP::default();
                        let got = GetObjectW(
                            HGDIOBJ(hbmp.0),
                            std::mem::size_of::<BITMAP>() as i32,
                            Some((&mut bmp as *mut BITMAP).cast()),
                        );
                        let png_opt = if got > 0
                            && bmp.bmWidth > 0
                            && bmp.bmWidth <= 512
                            && bmp.bmHeight > 0
                            && bmp.bmHeight <= 512
                        {
                            let w = bmp.bmWidth as u32;
                            let h = bmp.bmHeight as u32;
                            let mut bgra = vec![0u8; (w * h * 4) as usize];
                            let mut bmi = BITMAPINFO {
                                bmiHeader: BITMAPINFOHEADER {
                                    biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                                    biWidth: bmp.bmWidth,
                                    biHeight: -bmp.bmHeight,
                                    biPlanes: 1,
                                    biBitCount: 32,
                                    biCompression: BI_RGB.0,
                                    ..Default::default()
                                },
                                ..Default::default()
                            };
                            let hdc = CreateCompatibleDC(None);
                            let lines = if !hdc.is_invalid() {
                                let count = GetDIBits(
                                    hdc,
                                    hbmp,
                                    0,
                                    h,
                                    Some(bgra.as_mut_ptr().cast()),
                                    &mut bmi,
                                    DIB_RGB_COLORS,
                                );
                                let _ = DeleteDC(hdc);
                                count
                            } else {
                                0
                            };
                            if lines > 0 {
                                encode_bgra_to_png_bytes(w, h, &bgra).ok()
                            } else {
                                None
                            }
                        } else {
                            None
                        };
                        let _ = DeleteObject(HGDIOBJ(hbmp.0));
                        png_opt.map(|png| {
                            format!("data:image/png;base64,{}", base64_encode_bytes(&png))
                        })
                    }
                    Err(_) => None,
                },
                Err(_) => None,
            };
            if should_uninit {
                CoUninitialize();
            }
            result
        }
    }

    pub fn extract_app_icon_data_url(target: &str) -> Option<String> {
        let owned = target.trim().to_string();
        if owned.is_empty() {
            return None;
        }
        std::thread::Builder::new()
            .name("lumen-app-icon".into())
            .spawn(move || extract_app_icon_on_sta(&owned))
            .ok()?
            .join()
            .ok()
            .flatten()
    }

    pub fn pick_app_executable() -> Result<Option<InstalledAppEntry>, String> {
        let picked = pick_shelf_files()?;
        let Some(first) = picked.into_iter().next() else {
            return Ok(None);
        };
        let name = std::path::Path::new(&first)
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("App")
            .to_string();
        let icon_data_url = extract_app_icon_data_url(&first);
        Ok(Some(InstalledAppEntry {
            name,
            target: first,
            icon_data_url,
        }))
    }

    pub fn launch_custom_app_target(target: &str) -> Result<(), String> {
        let trimmed = target.trim();
        if trimmed.is_empty() {
            return Err("empty app target".into());
        }
        if std::path::Path::new(trimmed).exists() || trimmed.contains(':') {
            return open_shell_target(trimmed);
        }
        open_shell_target(&format!("shell:AppsFolder\\{trimmed}"))
    }

    fn focus_running_window_matching(query: &str) -> bool {
        use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM};
        use windows::Win32::System::Threading::{
            OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
            QueryFullProcessImageNameW,
        };
        use windows::Win32::UI::WindowsAndMessaging::{
            EnumWindows, GetWindowTextW, GetWindowThreadProcessId, IsWindowVisible, SW_RESTORE,
            SetForegroundWindow, ShowWindow,
        };
        use windows::core::{BOOL, PWSTR};

        let needle = query.trim().to_ascii_lowercase();
        if needle.len() < 2 {
            return false;
        }
        struct Search {
            needle: String,
            matched: Option<isize>,
        }
        unsafe extern "system" fn cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
            let st = unsafe { &mut *(lparam.0 as *mut Search) };
            if !unsafe { IsWindowVisible(hwnd).as_bool() } {
                return BOOL(1);
            }
            let mut title_buf = [0u16; 256];
            let tlen = unsafe { GetWindowTextW(hwnd, &mut title_buf) } as usize;
            let title = String::from_utf16_lossy(&title_buf[..tlen]).to_ascii_lowercase();
            let mut pid = 0u32;
            unsafe {
                GetWindowThreadProcessId(hwnd, Some(&mut pid));
            }
            let mut exe_name = String::new();
            if pid != 0
                && let Ok(proc_h) =
                    unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) }
            {
                let mut path_buf = [0u16; 260];
                let mut plen = path_buf.len() as u32;
                if unsafe {
                    QueryFullProcessImageNameW(
                        proc_h,
                        PROCESS_NAME_WIN32,
                        PWSTR(path_buf.as_mut_ptr()),
                        &mut plen,
                    )
                }
                .is_ok()
                {
                    exe_name =
                        String::from_utf16_lossy(&path_buf[..plen as usize]).to_ascii_lowercase();
                }
                let _ = unsafe { CloseHandle(proc_h) };
            }
            if title.contains(&st.needle) || exe_name.contains(&st.needle) {
                st.matched = Some(hwnd.0 as isize);
                return BOOL(0);
            }
            BOOL(1)
        }
        let mut search = Search {
            needle,
            matched: None,
        };
        let ptr = core::ptr::addr_of_mut!(search) as isize;
        let _ = unsafe { EnumWindows(Some(cb), LPARAM(ptr)) };
        if let Some(raw) = search.matched {
            let hwnd = HWND(raw as *mut core::ffi::c_void);
            unsafe {
                let _ = ShowWindow(hwnd, SW_RESTORE);
                let _ = SetForegroundWindow(hwnd);
            }
            return true;
        }
        false
    }

    /// Activates/focuses a running app window matching a clicked notification or launches its
    /// Windows `AppsFolder` AUMID target.
    pub fn activate_app_for_notification(
        source_app_id: Option<&str>,
        app_name: &str,
    ) -> Result<(), String> {
        if focus_running_window_matching(app_name) {
            return Ok(());
        }
        if let Some(aumid) = source_app_id
            && !aumid.trim().is_empty()
            && launch_custom_app_target(aumid).is_ok()
        {
            return Ok(());
        }
        if let Ok(apps) = list_installed_windows_apps() {
            let lower = app_name.trim().to_ascii_lowercase();
            if let Some(found) = apps
                .into_iter()
                .find(|a| a.name.to_ascii_lowercase().contains(&lower))
            {
                return launch_custom_app_target(&found.target);
            }
        }
        Err(format!("Could not activate {app_name}"))
    }
}

#[cfg(not(windows))]
mod win32 {
    use crate::HotkeyAction;

    pub const fn set_window_bounds_atomic(
        _raw_hwnd: isize,
        _x: i32,
        _y: i32,
        _width: i32,
        _height: i32,
    ) {
    }

    pub const fn set_click_through(_raw_hwnd: isize, _pass_through: bool) {}

    pub const fn set_window_pill_region(
        _raw_hwnd: isize,
        _rel_x: i32,
        _rel_y: i32,
        _width: i32,
        _height: i32,
        _corner_radius_px: i32,
        _visible: bool,
    ) {
    }

    #[must_use]
    pub const fn acquire_single_instance_mutex() -> bool {
        true
    }

    #[must_use]
    pub const fn cursor_screen_pos() -> Option<(i32, i32)> {
        None
    }

    #[must_use]
    pub const fn is_autostart_enabled() -> bool {
        false
    }

    pub fn set_autostart_enabled(_enabled: bool, _exe_path: &str) -> Result<(), String> {
        Ok(())
    }

    pub struct GlobalHotkeyManager;

    impl GlobalHotkeyManager {
        pub fn start<F>(
            _hide_spec: &str,
            _expand_spec: &str,
            _on_hotkey: F,
        ) -> Result<(Self, Option<String>), String>
        where
            F: Fn(HotkeyAction) + Send + Sync + 'static,
        {
            Ok((Self, None))
        }

        pub fn rebind(&self, _hide_spec: &str, _expand_spec: &str) -> Option<String> {
            None
        }
    }

    #[must_use]
    pub const fn is_other_app_fullscreen(_own_raw_hwnd: isize) -> bool {
        false
    }

    #[must_use]
    pub const fn is_caps_lock_on() -> bool {
        false
    }

    #[must_use]
    pub const fn battery_status() -> Option<(u8, bool)> {
        None
    }

    #[must_use]
    pub const fn is_laptop_device() -> bool {
        false
    }

    pub fn open_shell_target(_target: &str) -> Result<(), String> {
        Ok(())
    }

    pub fn launch_snipping_screenshot() -> Result<(), String> {
        Ok(())
    }

    pub fn launch_screen_recording() -> Result<(), String> {
        Ok(())
    }

    #[must_use]
    pub const fn is_camera_access_allowed() -> bool {
        true
    }

    pub fn launch_camera_app() -> Result<(), String> {
        Ok(())
    }

    pub fn open_camera_privacy_settings() -> Result<(), String> {
        Ok(())
    }

    pub fn open_windows_notification_settings() -> Result<(), String> {
        Ok(())
    }

    pub fn open_windows_location_settings() -> Result<(), String> {
        Ok(())
    }

    #[must_use]
    pub const fn is_windows_toast_notifications_enabled() -> bool {
        true
    }

    pub fn set_windows_toast_notifications_enabled(_enabled: bool) -> Result<(), String> {
        Ok(())
    }

    #[must_use]
    pub const fn is_windows_dnd_enabled() -> bool {
        false
    }

    pub fn set_windows_dnd_enabled(_enabled: bool) -> Result<(), String> {
        Ok(())
    }

    pub const fn set_window_exclude_from_capture(_raw_hwnd: isize, _exclude: bool) -> bool {
        false
    }

    #[must_use]
    pub const fn is_screen_capture_active() -> bool {
        false
    }

    pub fn lock_workstation() -> Result<(), String> {
        Ok(())
    }

    pub fn capture_screen_to_png(output_path: &std::path::Path) -> Result<String, String> {
        Ok(output_path.to_string_lossy().to_string())
    }

    pub fn ocr_screen_to_clipboard() -> Result<String, String> {
        Ok(String::new())
    }

    #[must_use]
    pub const fn privacy_device_status() -> (bool, bool) {
        (false, false)
    }

    pub fn write_clipboard_text(_text: &str) -> Result<(), String> {
        Ok(())
    }

    #[must_use]
    pub const fn read_clipboard_text() -> Option<String> {
        None
    }

    #[must_use]
    pub const fn read_clipboard_image() -> Option<ClipboardImageCapture> {
        None
    }

    pub fn write_clipboard_png_bytes(_png_bytes: &[u8]) -> Result<(), String> {
        Ok(())
    }

    pub const fn clear_clipboard_if_matching(_expected_text: &str) -> bool {
        false
    }

    #[must_use]
    pub const fn quick_radios_status() -> (Option<bool>, Option<bool>) {
        (None, None)
    }

    pub const fn is_airplane_mode_on() -> bool {
        false
    }

    pub fn toggle_radio_kind(_wifi: bool) -> Result<bool, String> {
        Err("unavailable".into())
    }

    pub const fn set_keep_awake(_enabled: bool) -> bool {
        false
    }

    #[must_use]
    pub const fn is_keep_awake() -> bool {
        false
    }

    pub fn get_windows_location_opt_in() -> Result<(f64, f64), String> {
        Err("unavailable".into())
    }

    pub fn fetch_open_meteo_weather(
        _city: &str,
        _lat: f64,
        _lon: f64,
    ) -> Result<crate::OpenMeteoWeather, String> {
        Err("unavailable".into())
    }

    pub fn fetch_latest_github_release(
        _owner_repo: &str,
    ) -> Result<crate::LatestReleaseInfo, String> {
        Err("unavailable".into())
    }

    #[derive(Default)]
    pub struct SystemTelemetrySampler;

    impl SystemTelemetrySampler {
        #[must_use]
        pub fn new() -> Self {
            Self
        }

        pub fn sample(&mut self) -> crate::SystemTelemetrySnapshot {
            crate::SystemTelemetrySnapshot::default()
        }
    }

    pub fn pick_shelf_files() -> Result<Vec<String>, String> {
        Ok(Vec::new())
    }

    pub fn list_installed_windows_apps() -> Result<Vec<InstalledAppEntry>, String> {
        Ok(Vec::new())
    }

    pub fn pick_app_executable() -> Result<Option<InstalledAppEntry>, String> {
        Ok(None)
    }

    pub fn extract_app_icon_data_url(_target: &str) -> Option<String> {
        None
    }

    pub fn launch_custom_app_target(_target: &str) -> Result<(), String> {
        Ok(())
    }

    pub fn activate_app_for_notification(
        _source_app_id: Option<&str>,
        _app_name: &str,
    ) -> Result<(), String> {
        Ok(())
    }
}

pub use win32::{
    GlobalHotkeyManager, SystemTelemetrySampler, acquire_single_instance_mutex,
    activate_app_for_notification, battery_status, capture_screen_to_png,
    clear_clipboard_if_matching, cursor_screen_pos, extract_app_icon_data_url,
    fetch_latest_github_release, fetch_open_meteo_weather, get_windows_location_opt_in,
    is_airplane_mode_on, is_autostart_enabled, is_camera_access_allowed, is_caps_lock_on,
    is_keep_awake, is_laptop_device, is_other_app_fullscreen, is_screen_capture_active,
    is_windows_dnd_enabled, is_windows_toast_notifications_enabled, launch_camera_app,
    launch_custom_app_target, launch_screen_recording, launch_snipping_screenshot,
    list_installed_windows_apps, lock_workstation, ocr_screen_to_clipboard,
    open_camera_privacy_settings, open_shell_target, open_windows_location_settings,
    open_windows_notification_settings, pick_app_executable, pick_shelf_files,
    privacy_device_status, quick_radios_status, read_clipboard_image, read_clipboard_text,
    set_autostart_enabled, set_click_through, set_keep_awake, set_window_bounds_atomic,
    set_window_exclude_from_capture, set_window_pill_region, set_windows_dnd_enabled,
    set_windows_toast_notifications_enabled, toggle_radio_kind, write_clipboard_png_bytes,
    write_clipboard_text,
};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn centers_window_at_top_of_1920x1080_monitor() {
        let (x, y) = compute_top_center_position(0, 0, 1920, 260);
        assert_eq!(x, 830);
        assert_eq!(y, 0);
    }

    #[test]
    fn supports_secondary_monitor_offset() {
        let (x, y) = compute_top_center_position(-1920, 0, 1920, 260);
        assert_eq!(x, -1090);
        assert_eq!(y, 0);
    }

    #[test]
    fn pill_hit_test_allows_clicks_outside_pill_over_browser_tabs() {
        let rect = compute_pill_screen_rect(830, 0, 260, 200, 32, 0);
        assert_eq!(rect.x, 860);
        assert_eq!(rect.y, 0);
        assert!(rect.contains_point(960, 16, 4));
        assert!(!rect.contains_point(650, 16, 4));
        assert!(!rect.contains_point(1200, 16, 4));
        assert!(!rect.contains_point(960, 80, 4));
    }

    #[test]
    fn handles_negative_secondary_monitor_pill_hit_test() {
        let rect = compute_pill_screen_rect(-1090, 0, 260, 200, 32, 8);
        assert!(rect.contains_point(-960, 20, 2));
        assert!(!rect.contains_point(-960, 2, 2));
    }

    #[test]
    fn parses_global_hotkey_specs_with_modifiers_and_keys() {
        let space = parse_hotkey_spec("Ctrl+Alt+Space").expect("valid chord");
        assert_eq!(space, (0x4000 | 0x0002 | 0x0001, 0x20));

        let letter = parse_hotkey_spec("Ctrl+Alt+L").expect("valid letter chord");
        assert_eq!(letter, (0x4000 | 0x0002 | 0x0001, u32::from(b'L')));

        let fn_key = parse_hotkey_spec("Shift+Win+F9").expect("valid fn chord");
        assert_eq!(fn_key, (0x4000 | 0x0004 | 0x0008, 0x78));

        assert!(parse_hotkey_spec("Space").is_none());
        assert!(parse_hotkey_spec("Ctrl+Alt+UnknownKey").is_none());
    }

    #[test]
    fn masks_otp_and_secret_clipboard_items() {
        let otp = classify_and_mask_clipboard("482910");
        assert!(otp.sensitive);
        assert_eq!(otp.display_text, "OTP 482 •••");

        let msg = classify_and_mask_clipboard("Your verification code is 719304");
        assert!(msg.sensitive);
        assert_eq!(msg.display_text, "OTP 719 •••");

        let plain = classify_and_mask_clipboard("Standup meeting notes");
        assert!(!plain.sensitive);
        assert_eq!(plain.display_text, "Standup meeting notes");

        assert_eq!(classify_clipboard_kind("482910", true), "secret");
        assert_eq!(
            classify_clipboard_kind("https://lumen.dev/docs", false),
            "link"
        );
        assert_eq!(classify_clipboard_kind("#30d158", false), "color");
        assert_eq!(classify_clipboard_kind("const x = () => 1;", false), "code");
        assert_eq!(
            clipboard_preview_text("hello\n   world\tfrom lumen", 20),
            "hello world from lu…"
        );
    }

    #[test]
    fn computes_cpu_percent_and_network_throughput_rates() {
        // 50% busy delta: d_idle=500, d_kernel=700, d_user=300 => total=1000, busy=500 -> 50%
        let cpu = compute_cpu_percent_delta((1000, 2000, 1000), (1500, 2700, 1300));
        assert!((cpu - 50.0).abs() < 0.01);
        assert_eq!(compute_cpu_percent_delta((10, 10, 10), (10, 10, 10)), 0.0);

        // 1 MiB down & 256 KiB up over 500ms -> 2 MiB/s down, 512 KiB/s up
        let (down, up) = compute_net_rates_bps(100, 50, 100 + 1_048_576, 50 + 262_144, 500);
        assert_eq!(down, 2_097_152);
        assert_eq!(up, 524_288);
    }
}
