# Retest Plan (`Phase 7` Verification Matrix)

1. **`BUG-008` (`S0` — Unconsented Open-Meteo call):**
   - Rebuild release `lumen.exe`, run on fresh `%APPDATA%\io.etarnity.lumen`, wait `30s` with `locationOptIn = false` and `cityConfirmed = false`, verify `0` outbound `lumen.exe` TCP connections (`Get-NetTCPConnection`). Then opt into location/city and verify weather fetches cleanly.
2. **`BUG-009` (`S1` — NSIS Uninstaller Path):**
   - Install release `*-setup.exe` in Windows Sandbox, launch once so `%APPDATA%\io.etarnity.lumen` & `%LOCALAPPDATA%\io.etarnity.lumen` exist, run interactive uninstall choosing "Yes" to wipe local data, verify both directories are removed.
3. **`BUG-001` (`S1` — First-Run `HKCU\...\Run\Lumen`):**
   - In clean Windows Sandbox, launch installed `lumen.exe`, wait `10s`, verify `HKCU\Software\Microsoft\Windows\CurrentVersion\Run\Lumen` exists and points to `lumen.exe`.
4. **`BUG-002` (`S2` — Bangla i18n & Stale Toast):**
   - Verify all Settings tabs, System & Shelf badges (`code`/`link`/`color`), and live-save toast render in Bangla when `language = "bn"` and switch immediately back to English when changed.
5. **`BUG-003` (`S2` — Overflow Scroll Cue Overlap):**
   - Re-check `System & Shelf` `overflow-lists` in `/dev/states` and confirm `"↓ Scroll for more"` no longer overlaps row text.
6. **Hardware/VM Items Currently `Not tested` (Optional External Verification):**
   - Multi-monitor & mixed-DPI hot-plug, Laptop battery drain & hardware Wi-Fi/BT, Windows 10 22H2 VM, Windows Narrator/High Contrast OS pass, and `cargo-audit`/`gitleaks` once installed.
