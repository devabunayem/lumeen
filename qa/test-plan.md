# Lumen `v0.1.0` Public Beta — QA, Privacy, Security & Performance Test Plan (Phase 0 Recon)

> **Rule:** Zero code/setting/test edits during Phases 0–5. Every pass/fail claim requires saved evidence under `qa/evidence/<area>/<test-id>.*`. Anything unmeasurable on available hardware is marked `Not tested` with exact reason.

## 1. Recon Summary & Initial Doc-vs-Code Observations (Before Testing)

1. **Window Architecture Drift (`docs/window-engine.md` vs `src-tauri/tauri.conf.json` / `FEATURES.md`):**
   - `docs/window-engine.md` states the window dynamically resizes between `260×52` and `660×220`, whereas `tauri.conf.json` configures a fixed `1040×510` transparent canvas with Win32 `WS_EX_TRANSPARENT` hit-testing. Must be logged in `qa/doc-vs-code.md`.
2. **Architecture Doc Drift (`docs/architecture.md`):**
   - Lists 7 workspace crates and 5 SQLite tables, whereas `src-tauri/crates/` includes `lumen-sync` (8th crate) and `calendar_hub` / `system_shelf` / `clipboard_history` tables.
3. **Host Environment Constraints Detected:**
   - Host PC: **Windows 11 Pro (`10.0.26300 Build 26300`)**, **Windows Sandbox enabled (`True`)**, **1 physical monitor**, **Desktop (`Battery: 0`)**.
   - **Cannot be physically tested without external hardware/VM:** Multi-monitor & different-DPI hot-plug, laptop battery drain & physical Wi-Fi/Bluetooth hardware toggles, Windows 10 22H2 (unless VM supplied). These will be explicitly marked `Not tested` unless covered on additional hardware.

---

## 2. Phased Execution Plan

- **Phase 1 — Environment & Release Build:**
  - Record exact git commit, Windows build, and hardware in `qa/environment.md`.
  - Build release installer & executable (`pnpm tauri build`) cleanly without modifying source.
  - Check/install security scanners (`cargo audit`, `cargo deny`, `gitleaks`, `pnpm audit`) and network/file capture (`pktmon` / Sysinternals / Wireshark).
- **Phase 2 — Fresh Install, First Run & Uninstall (`TP-A01..TP-A04`, inside Windows Sandbox):**
  - `TP-A01`: Launch NSIS `*-setup.exe` in clean Windows Sandbox; document SmartScreen prompt text, per-user install path (`%LOCALAPPDATA%`), Start Menu & `HKCU\...\Run` entry.
  - `TP-A02`: Verify first-launch defaults before touching anything: `locationOptIn = false`, `notificationsEnabled = false`, `soundEnabled = false`, `hideFromScreenSharing = true`, `startWithWindows = true`.
  - `TP-A03`: Walk `S1–S8` onboarding (EN & BN), close mid-way & relaunch to verify `onboardingStep` resume, verify Coach Marks 12s auto-dismiss & Esc dismiss.
  - `TP-A04`: Uninstall via Windows Apps / uninstaller; verify `HKCU\...\Run\Lumen` removal, tray exit, optional `%APPDATA%\Lumen` cleanup prompt, reinstall over existing data, and upgrade preservation.
- **Phase 3 — Feature Passes A–K (`TP-B01..TP-K01`):**
  - **B. Shell & Window (`TP-B01..TP-B05`):** 60 ms hover open, 350 ms slim collapse, 5 s resting restore, pin/typing lock, wheel/dot/arrow paging, `Ctrl+Alt+L` / `Ctrl+Alt+Space`, single-instance lock, Tray (`Pause 1h`, `Hide from screen sharing`, `Check updates`, `Report problem`, `About`, `Quit`), fullscreen auto-hide, click pass-through over Chrome tabs/titlebars/desktop, no focus stealing, scales (`Auto/100/115/130/150` + Windows `100%/150%/200%`), Explorer restart, sleep/resume, lock/unlock.
  - **C. Home (`TP-C01..TP-C06`):** Day Arc prayer math vs Dhaka/Khulna reference tables, Jumu'ah, Ramadan Sehri/Iftar, moon arc, passed ticks, Tasbih, Qibla bearing, city switcher, `P1` unset city banner + 7-day snooze, Living Glow (time phases, album accent contrast `>= 4.5:1`, Focus desaturation, low-battery edge, Reduce Transparency), Shortcuts (PC vs Laptop defaults + real Win32 actions + external state sync `<= 1s`), Music card (SMTC multi-session, dedicated offline players, seek/`LIVE`, volume/mute, YouTube crop, fallback, 3D flip), Next card, Water card (`+250ml`, `P4` 0.0 L empty, undo, long-press), Clipboard OTP 30s wipe, Dev pulse.
  - **D. Calendar Hub (`TP-D01..TP-D05`):** Month/Week, day marks & `4+` overflow, color-blind marks, day filter, drag & `M` reschedule, `Ctrl+N` QuickAdd with 40+ EN/Banglish phrases, repeating & prayer-anchored reminders, Alert overlay (`Complete`/`10m Snooze`), Sync (Local, synthetic `.ics`, dummy Google PKCE / Outlook Graph, Credential Manager verification, 5m sync, 1/5/15m backoff, `Delete all calendar data`), Focus Flow (`25/5/15 x 4`, prayer modes, DND, Ledger, Free Focus log, Lumi companion), EventSheet, legacy migration.
  - **E. Notifications (`TP-E01..TP-E03`):** Synthetic Windows toast burst script (normal, 200/min flood, OTP/PIN/money/Bangla masking), `wpndatabase` fallback vs Listener, sizes `248x58..428x138`, More reader, allow/deny lists, Focus Assist, `P2` permission denied guide, `WDA_EXCLUDEFROMCAPTURE` test via screen recorder/Snipping Tool.
  - **F. Privacy Sensors & Glow (`TP-F01..TP-F02`):** Real mic/camera usage dots, resting pill non-overlap verification, audio-reactive glow start/stop/pulse rate (`<= 3/s`), protected/DRM audio fallback.
  - **G. Tools & System Shelf (`TP-G01..TP-G03`):** File Shelf (`50` cap, missing files, native picker, OS drag-drop, shell open), Screenshot to Shelf, Offline OCR to clipboard/task, 1 Hz gated System Monitor, Clipboard History (`30` unpinned, `10` pinned, `30s` secret wipe, `256KB` guard), 64 px HUDs.
  - **H–K. Lumi, Sound, Settings/i18n, Plugins/Logs (`TP-H01..TP-K01`):** 12 moods, dwell, LOD, silence rules; `waveOut` 5s close & silence rules; full EN/BN + `100%/150%/200%` overflow; Privacy `P11` 2-step wipe & sanitized log export; sandboxed plugin `iframe allow-scripts` escape tests, `..` traversal rejection, 2 MB log rotation & PII check.
- **Phase 4 — Cross-Cutting Audits & Break-It (`TP-CC01..TP-CC07`, `TP-BRK01`):**
  - 30m idle + 30m active network/file/registry capture in Sandbox on fresh unconsented install.
  - SQLite/logs/cache PII & Credential Manager token audit.
  - Security checks (`cargo audit`, `cargo deny`, `pnpm audit`, `gitleaks`, CSP/capabilities, OAuth PKCE/loopback).
  - Performance measurements (`lumen.exe` + all `msedgewebview2.exe` RAM, CPU%, GPU, handles, threads, startup ms, 100-toast burst, 500 open/close leak check, 8h soak if feasible or timed soak note).
  - Reliability & Break-It (kill & crash-guard recovery, corrupt SQLite, offline start, clock/TZ/Fajr rollover, 10,000-char toast, emoji/RTL, malformed `.ics`, revoked permissions mid-use, live config delete, pre-mortem Top 10 launch risks).
- **Phase 5 — Final Reports & Go / No-Go (`qa/00-summary.md`, `bugs.md`, `perf.md`, `privacy-network.md`, `security.md`, `reliability.md`, `a11y.md`, `i18n.md`, `doc-vs-code.md`, `missing-scenes.md`, `retest-plan.md`).**
- **Phase 6 & 7 — Approved Bug Fixes & Retest (only after owner approves specific bugs).**
