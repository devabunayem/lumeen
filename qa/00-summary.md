# Lumen `v0.1.0` Public Beta — Audit Summary & Launch Decision

## Verdict: **NO-GO**

Per launch rules (_"Launch = No-Go if any S0 is open or if any privacy promise is unproven"_), **Lumen `v0.1.0` Public Beta is currently NO-GO for public launch** due to **1 open `S0` privacy blocker (`BUG-008`)** and **2 `S1` major defects (`BUG-001`, `BUG-009`)** discovered in live Release testing on Windows 11 Pro (`Build 26300`) and Windows Sandbox.

---

## Findings Summary

| ID               |     Severity     | Area                  | Summary                                                                                                                                                                                   | Evidence                                                                      |
| ---------------- | :--------------: | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| **BUG-008**      | **`S0` Blocker** | Privacy & Network     | Unconsented outbound HTTPS request to `customer-api-eu02.open-meteo.com:443` on fresh launch                                                                                              | [`net-and-crash-probe.txt`](./evidence/cross/net-and-crash-probe.txt)         |
| **BUG-009**      |  **`S1` Major**  | Uninstall & Docs      | Real app data lives in `%APPDATA%\io.etarnity.lumen` & `%LOCALAPPDATA%\io.etarnity.lumen`, while `nsis-hooks.nsh` & docs reference `%APPDATA%\Lumen` (leaving data orphaned on uninstall) | `steps/10789/output.txt`, [`doc-vs-code.md`](./doc-vs-code.md)                |
| **BUG-001**      |  **`S1` Major**  | First Run / Autostart | `HKCU\...\Run\Lumen` autostart key not registered after 12s on first launch despite `start_with_windows: true`                                                                            | [`sandbox-install-report.txt`](./evidence/install/sandbox-install-report.txt) |
| **BUG-002**      |    `S2` Minor    | i18n (`bn`)           | Incomplete Bangla strings in Settings & System/Shelf badges; stale live-save toast after language switch                                                                                  | [`i18n.md`](./i18n.md)                                                        |
| **BUG-003**      |    `S2` Minor    | System & Shelf        | `"↓ Scroll for more"` pill overlaps list rows in `overflow-lists`                                                                                                                         | [`bugs.md`](./bugs.md)                                                        |
| **BUG-004..007** |   `S3` Polish    | UI Gallery            | `rtl-preview` stays LTR, `640×312` media/water ellipsis, `P1` mock weather contradiction, `150%` `/dev/lumi` top clip                                                                     | [`bugs.md`](./bugs.md)                                                        |

---

## Top 10 Launch Risks (Pre-Mortem)

1. **Unconsented Open-Meteo Call (`BUG-008`, `S0`)** — Privacy-focused users running a firewall/Wireshark check see an immediate connection to `open-meteo.com`.
2. **Orphaned Data on Uninstall (`BUG-009`, `S1`)** — Users expecting clean data removal retain `io.etarnity.lumen` (`lumen.db`, `captures/`, `EBWebView`).
3. **First-Run Autostart Missing (`BUG-001`, `S1`)** — New users rebooting PC find Lumen didn't start automatically.
4. **SmartScreen Warning (`NotSigned`)** — Unsigned `.exe`/`.msi` triggers Defender SmartScreen until signed.
5. **Cold RAM Peak vs README (`191.60 MB` vs `< 120 MB`)** — Initial WebView2 boot exceeds `README.md` claim before trimming to `27.7–57.6 MB`.
6. **Doc-vs-Code Path Drift (`%APPDATA%\Lumen` vs `io.etarnity.lumen`)** — Plugin authors & support guides point to the wrong directory.
7. **Incomplete Bangla UI (`BUG-002`)** — Mixed English labels on Settings tabs & System/Shelf badges.
8. **Scroll Cue Overlap (`BUG-003`)** — Visual overlap on long File Shelf / Clipboard lists.
9. **Multi-Monitor / Mixed-DPI Unknowns (`Not tested`)** — Only 1 monitor available on audit machine.
10. **Laptop Battery & Physical Radios (`Not tested`)** — Desktop PC (`Battery: 0`) could not verify hardware Wi-Fi/Bluetooth/battery drain.

---

## Deliverables Index

- [`qa/inventory.csv`](./inventory.csv) · [`qa/test-plan.md`](./test-plan.md) · [`qa/environment.md`](./environment.md)
- [`qa/bugs.md`](./bugs.md) · [`qa/perf.md`](./perf.md) · [`qa/privacy-network.md`](./privacy-network.md) · [`qa/security.md`](./security.md)
- [`qa/reliability.md`](./reliability.md) · [`qa/a11y.md`](./a11y.md) · [`qa/i18n.md`](./i18n.md) · [`qa/doc-vs-code.md`](./doc-vs-code.md) · [`qa/missing-scenes.md`](./missing-scenes.md) · [`qa/retest-plan.md`](./retest-plan.md)

---

## Next Step (Phase 6 — Owner Approval Required)

No code or tests have been modified. Please confirm which bugs you approve for **Phase 6 (one bug per commit + regression test)** — strongly recommend fixing **`BUG-008` (`S0`), `BUG-009` (`S1`), `BUG-001` (`S1`), `BUG-002` (`S2`), and `BUG-003` (`S2`)** before retesting in **Phase 7**.
