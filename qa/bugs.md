# Lumen `v0.1.0` Public Beta — Bug Log

## BUG-008: Unconsented Outbound HTTPS Request to `open-meteo.com` on Fresh Launch (**S0 Privacy Blocker**)

- **Area:** `CC-01 Network & Privacy` (`TP-CC01`)
- **Severity:** `S0` (Launch Blocker — violates zero-network-until-consent privacy promise)
- **Launch Blocker:** **Yes (`S0`)**
- **Steps to Reproduce:**
  1. Ensure `locationOptIn = false` / fresh unconsented launch of `src-tauri\target\release\lumen.exe`.
  2. Wait `8` seconds and inspect active TCP connections for `lumen.exe` PID (`Get-NetTCPConnection`).
- **Expected:** Zero outbound connections from `lumen.exe` until the user opts into Location/Weather or Updates/Calendar Sync.
- **Actual:** `lumen.exe` (`PID 16744`) establishes `188.40.99.226:443` (`customer-api-eu02.open-meteo.com`).
- **Reproduction Rate:** `1/1` live probe (`net-and-crash-probe.txt`).
- **Environment:** Windows 11 Pro Build `26300`, commit `e18b744`.
- **Evidence:** [`qa/evidence/cross/net-and-crash-probe.txt`](./evidence/cross/net-and-crash-probe.txt).
- **Confidence:** `High`.

## BUG-009: NSIS Uninstaller & Docs Reference `%APPDATA%\Lumen` Instead of Actual `%APPDATA%\io.etarnity.lumen`

- **Area:** `A. Install & Uninstall` (`TP-A04`), `CC-02 Privacy`, `CC-07 Docs vs Code`
- **Severity:** `S1` (Major — uninstall data-wipe hook leaves user SQLite DB, captures, logs, and `EBWebView` cache orphaned)
- **Launch Blocker:** No (`S1`, serious privacy/cleanup gap)
- **Steps to Reproduce:**
  1. Run `lumen.exe` and inspect where Tauri stores `lumen.db`, `settings.json`, `logs/`, `captures/`, and `EBWebView`.
  2. Compare with `src-tauri/windows/nsis-hooks.nsh` (`$APPDATA\Lumen`).
- **Expected:** Uninstaller removes `$APPDATA\io.etarnity.lumen` and `$LOCALAPPDATA\io.etarnity.lumen` when user confirms data deletion, and docs match the real folder path.
- **Actual:** Data lives in `%APPDATA%\io.etarnity.lumen` and `%LOCALAPPDATA%\io.etarnity.lumen`, while `nsis-hooks.nsh` deletes `$APPDATA\Lumen` (non-existent).
- **Reproduction Rate:** `3/3` (verified directory tree on host).
- **Environment:** Windows 11 Pro Build `26300`, commit `e18b744`.
- **Evidence:** `Get-ChildItem $env:APPDATA, $env:LOCALAPPDATA -Filter "*etarnity*"` (`steps/10789/output.txt`).
- **Confidence:** `High`.

## BUG-001: First-Launch `HKCU\...\Run\Lumen` Autostart Key Missing After 12s in Clean Sandbox / Fresh Run

- **Area:** `A. Install & First Run` (`TP-A02`)
- **Severity:** `S1` (Major — contradicts `start_with_windows: true` first-run default and leaves no persisted `settings.json` on initial launch)
- **Launch Blocker:** No (`S1`)
- **Steps to Reproduce:**
  1. Install `Lumen_1.0.0_x64-setup.exe /S` in clean Windows Sandbox (or run `lumen.exe` on fresh profile).
  2. Wait `12` seconds after launch.
  3. Inspect `HKCU\Software\Microsoft\Windows\CurrentVersion\Run\Lumen` and `%APPDATA%\Lumen\`.
- **Expected:** `HKCU\...\Run\Lumen` is registered (`start_with_windows = true`), and `%APPDATA%\Lumen\settings.json` is written.
- **Actual:** `HKCU\...\Run\Lumen` is empty and `%APPDATA%\Lumen` contains `0` files at `12s`.
- **Reproduction Rate:** `2/2` (Sandbox + Host fresh `%APPDATA%\Lumen`).
- **Environment:** Windows 11 Pro Build `26300` & Sandbox, commit `e18b744`.
- **Evidence:** [`qa/evidence/install/sandbox-install-report.txt`](./evidence/install/sandbox-install-report.txt), [`qa/evidence/shell/live-release-probe.txt`](./evidence/shell/live-release-probe.txt).
- **Confidence:** `High`.

## BUG-002: Incomplete Bangla (`bn`) Localization & Stale Live-Save Toast in Settings & Preview Matrices

- **Area:** `J. Settings & i18n` (`TP-J01`), `C. Home` (`TP-C01`), `D. Calendar Hub` (`TP-D01`), `G. System & Shelf` (`TP-G01`)
- **Severity:** `S2` (Minor — degrades Bangla UX with mixed English strings)
- **Launch Blocker:** No (`S2`)
- **Steps to Reproduce:**
  1. Open `http://localhost:1426/?window=settings`, switch `Language` to `বাংলা`.
  2. Inspect `সাধারণ`, `চেহারা`, `নোটিফিকেশন`, `উইজেট`, `প্লাগইন`, `সম্পর্কে` tabs and trigger a toggle.
  3. Open `/dev/states` Bangla states (`Home #20`, `Calendar Hub #16`, `System & Shelf #7`).
- **Expected:** All UI labels, descriptions, badges (`code`/`link`/`color`), and live-save toast messages render in Bangla.
- **Actual:** Several section labels/descriptions in Settings remain English (e.g., `Scale Size`, `Island Shape`, `Notification Popups`, `About Lumen`), live-save toast shows English `"Saved & applied live"` in Bangla and stale Bangla text right after switching back to English, and System & Shelf badges (`"code"`, `"link"`, `"color"`) remain English.
- **Reproduction Rate:** `3/3` in `http://localhost:1426`.
- **Environment:** Production Vite preview (`e18b744`).
- **Evidence:** Browser audit `b75821d6-c4c8-414f-9813-96cf59890adc` (`step_100_shot_4`–`step_130_shot_1`).
- **Confidence:** `High`.

## BUG-003: `"↓ Scroll for more"` Pill Overlaps List Rows in `System & Shelf` `overflow-lists` State

- **Area:** `G. Tools & System Shelf` (`TP-G01`, `TP-G02`)
- **Severity:** `S2` (Minor — visual overlap over last visible File Shelf and Clipboard row)
- **Launch Blocker:** No (`S2`)
- **Steps to Reproduce:**
  1. Open `http://localhost:1426/dev/states` -> `System & Shelf` tab -> `overflow-lists` state.
- **Expected:** `"↓ Scroll for more"` cue sits cleanly at the bottom edge fade without obscuring row text.
- **Actual:** The `"↓ Scroll for more"` pill overlaps `"roadmap.md"` in File Shelf and clip text in Clipboard.
- **Reproduction Rate:** `3/3` in `http://localhost:1426/dev/states`.
- **Evidence:** Browser audit `b75821d6-c4c8-414f-9813-96cf59890adc` (`step_4_shot_5_ss_overflow-lists.png`).
- **Confidence:** `High`.

## BUG-004: `Calendar Hub` `rtl-preview` State Remains LTR

- **Area:** `D. Calendar Hub` (`TP-D01`)
- **Severity:** `S3` (Polish — `/dev/states` RTL preview label does not mirror layout)
- **Launch Blocker:** No (`S3`)
- **Steps to Reproduce:**
  1. Open `http://localhost:1426/dev/states` -> `Calendar Hub` -> `rtl-preview`.
- **Expected:** RTL mirrored column order / alignment.
- **Actual:** Keeps Calendar on left and Focus on right with LTR alignment.
- **Reproduction Rate:** `3/3`.
- **Evidence:** Browser audit `b75821d6-c4c8-414f-9813-96cf59890adc` (`step_40_shot_12_cal_rtl-preview.png`).
- **Confidence:** `High`.

## BUG-005: `640×312` Text Truncation on Media Title/Source & Water Sublabel (`Home` & `P4`)

- **Area:** `C. Home` (`TP-C05`, `TP-C06`)
- **Severity:** `S3` (Polish — ellipsis truncation on `"Evening dr..."`, `"Spotify...."`, `"of 1.5 L · tap +..."`)
- **Launch Blocker:** No (`S3`)
- **Reproduction Rate:** `3/3`.
- **Evidence:** Browser audit `b75821d6-c4c8-414f-9813-96cf59890adc` (`step_14_shot_1_home_default.png`, `step_53_shot_10_launch_p4-water-empty.png`).
- **Confidence:** `High`.

## BUG-006: Launch Pack `P1` Mock Shows Active Weather Text (`Khulna · rain in 25 min`) While Banner Says `"Set your city"`

- **Area:** `C. Home` (`TP-C02`)
- **Severity:** `S3` (Polish — contradictory mock weather string in `/dev/states` `p1-location-unset` card + banner overlaps arc curve)
- **Launch Blocker:** No (`S3`)
- **Reproduction Rate:** `3/3`.
- **Evidence:** Browser audit `b75821d6-c4c8-414f-9813-96cf59890adc` (`step_53_shot_9_launch_p1-location-unset.png`).
- **Confidence:** `High`.

## BUG-007: Hero Lumi Top Flame Slightly Clipped at `Scale: 150%` in `/dev/lumi`

- **Area:** `H. Lumi` (`TP-H01`)
- **Severity:** `S3` (Polish)
- **Launch Blocker:** No (`S3`)
- **Reproduction Rate:** `3/3`.
- **Evidence:** Browser audit `b75821d6-c4c8-414f-9813-96cf59890adc` (`step_73_shot_1_lumi_accessories_scaled.png`).
- **Confidence:** `High`.
