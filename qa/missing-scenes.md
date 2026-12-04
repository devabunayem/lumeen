# Missing / Unverified Scenes & Test Coverage Gaps (`qa/missing-scenes.md`)

- **`Home (20 States)` in `/dev/states`:** Missing dedicated `Resting Pill`, `High/Low Battery`, and `Water 0.0 L` cards inside the Home 20-state tab (`Water 0.0 L` exists in Launch Pack `P4`).
- **`Launch Pack` in `/dev/states`:** Skips `S4` (jumps `S3 -> S5`, intentional per Launch Pack spec, though numbering looks like a gap to reviewers).
- **Hardware-Dependent Gaps (`Not tested`):**
  - Multi-monitor & mixed-DPI hot-plug (`1` monitor on host)
  - Laptop battery drain & physical Wi-Fi / Bluetooth hardware radios (`Battery: 0` on host)
  - Windows 10 22H2 compatibility (host is Windows 11 Build `26300`)
  - Live Google/Microsoft OAuth PKCE flow with dummy accounts, live `200/min` Windows toast flood, Windows Narrator / High Contrast theme, and 8-hour soak.
