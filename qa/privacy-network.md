# Privacy & Network Audit (`qa/privacy-network.md`)

## 1. Outbound Network Capture on Fresh / Unconsented Launch

- **Expected:** Zero outbound network traffic until the user explicitly enables Weather/Location, Calendar Sync, or Update Checks.
- **Observed (`BUG-008` — S0 Privacy Blocker):**
  - During the live unconsented run on the host ([`net-and-crash-probe.txt`](./evidence/cross/net-and-crash-probe.txt)), **`lumen.exe` (`PID 16744`) opened an active outbound HTTPS (`:443`) connection to `188.40.99.226` (`customer-api-eu02.open-meteo.com`)**!
  - Additionally, WebView2 (`msedgewebview2.exe`) opened connections to Microsoft Edge endpoints (`150.171.28.16:443` in Sandbox, `52.98.54.130:443` on Host).
- **Verdict:** **FAIL (`S0` Blocker)** — Lumen itself initiates an unrequested Open-Meteo weather request on startup without explicit user opt-in.

## 2. Data Storage, Logs & Token Hygiene

- **Actual Data Paths:** `%APPDATA%\io.etarnity.lumen\` (`lumen.db`, `settings.json`, `logs\`, `captures\`, `plugins\`) and `%LOCALAPPDATA%\io.etarnity.lumen\EBWebView\`.
- **Log Inspection ([`privacy-appdata-check.txt`](./evidence/cross/privacy-appdata-check.txt)):**
  - `lumen.log`: `12,300 bytes`, `192` lines, **`0` secret/token pattern hits** (`ya29.`, `Bearer `, `client_secret`, `refresh_token`, `access_token`, `password`).
- **OAuth Tokens:** Stored strictly via `keyring` (Windows Credential Manager) in `lumen-sync` (`6/6` unit tests passed); not stored in `settings.json` or `lumen.log`.
- **Screen-Share Hiding (`WDA_EXCLUDEFROMCAPTURE`):** **Pass** — verified invisible in Windows Sandbox `Graphics.CopyFromScreen` capture ([`sandbox-first-run.png`](./evidence/install/sandbox-first-run.png)).
- **Uninstall Data Cleanup Gap (`BUG-009` — S1):** NSIS hook targets `$APPDATA\Lumen` instead of `$APPDATA\io.etarnity.lumen` & `$LOCALAPPDATA\io.etarnity.lumen`, leaving user data and WebView2 cache behind after uninstall.
- **30m Idle + 30m Active Packet Capture (`pktmon`):** `Not tested` full 60-minute capture (`Get-NetTCPConnection` snapshots used for unconsented startup probe, which already caught `open-meteo.com`).
