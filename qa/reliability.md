# Reliability & Break-It Audit (`qa/reliability.md`)

## 1. Crash Guard & Process Resilience

- **Single-Instance Lock:** **Pass** — Launching a 2nd `lumen.exe` exits immediately without duplicating the overlay ([`live-release-probe.txt`](./evidence/shell/live-release-probe.txt)).
- **Session Lock & Crash Tracking:** Observed `logs\session.active.lock` and `logs\crash_times.txt` inside `%APPDATA%\io.etarnity.lumen\logs\` after forced process kill (`task-10789`), confirming the crash-guard files are actively created.
- **SQLite & Storage Resilience:** `13/13` unit tests in `lumen-storage` cover schema migrations, zero-loss Calendar Hub migration, and `reset_all_data` across all 18 tables.

## 2. Adversarial / Break-It & Untested Scenarios

- **Untested Live Faults (`Not tested`):** Live OS clock/TZ/DST/Fajr rollover, sleep/resume, Explorer restart, corrupt SQLite file recovery on running release `.exe`, live `10,000`-char Windows toast flood, and live config deletion mid-run.
- **Top 10 Launch-Day Pre-Mortem Risks:**
  1. **Unconsented Open-Meteo Call (`BUG-008`, Confirmed `S0`):** Users auditing network traffic on fresh install immediately see an HTTPS connection to `open-meteo.com`.
  2. **Orphaned AppData on Uninstall (`BUG-009`, Confirmed `S1`):** Uninstaller cleans `$APPDATA\Lumen` instead of `$APPDATA\io.etarnity.lumen`.
  3. **Missing Autostart on First Launch (`BUG-001`, Confirmed `S1`):** `HKCU\...\Run\Lumen` is not created on initial boot despite `start_with_windows: true`.
  4. **Unsigned Binary SmartScreen Panic:** `NotSigned` installer triggers Defender SmartScreen warning on fresh downloads.
  5. **WebView2 Cold RAM Spike (`191.6 MB`):** Higher than `README.md`'s `< 120 MB / 80 MB` claim.
  6. **Incomplete Bangla UI (`BUG-002`):** Mixed English labels/toast in Bangla locale.
  7. **Scroll Cue Overlap (`BUG-003`):** `"↓ Scroll for more"` overlaps list text in `System & Shelf`.
  8. **Doc-vs-Code Path Confusion:** Docs instruct users to put plugins/logs in `%APPDATA%\Lumen` instead of `%APPDATA%\io.etarnity.lumen`.
  9. **2-Monitor / Mixed-DPI Edge Cases:** Untested on 1-monitor host.
  10. **Laptop Radio / Battery Drain:** Untested on Desktop host (`Battery: 0`).
