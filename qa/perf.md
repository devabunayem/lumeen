# Performance & Resource Audit (`qa/perf.md`)

> All numbers below were measured directly on the production release build (`lumen.exe`, `7,266,816 bytes`, commit `e18b744`) on Windows 11 Pro Build `26300` (`AMD Ryzen 7 5700G`, `16` logical threads, `13.9 GB` RAM).

## 1. Measured Metrics

| Metric                                                                          | Budget / Claim                              | Measured Value                                                              | Result                                   | Evidence                                                            |
| ------------------------------------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------- |
| Release `lumen.exe` binary size                                                 | `< 20 MB` (benchmarks.md claims `4.77 MiB`) | `7,266,816 bytes` (`6.93 MiB`)                                              | **Pass** (budget) / **Drift** (vs docs)  | [`release-hashes.txt`](./evidence/env/release-hashes.txt)           |
| Cold startup time to main `HWND`                                                | Fast overlay boot                           | `370 ms`                                                                    | **Pass**                                 | [`live-release-probe.txt`](./evidence/shell/live-release-probe.txt) |
| Idle CPU % (60s resting, 12 samples @ 5s)                                       | `<= 1.0%`                                   | `0.37% – 0.68%` (mean **`0.52%`**)                                          | **Pass**                                 | [`perf-60s.txt`](./evidence/cross/perf-60s.txt)                     |
| Steady-state RAM (60s resting: `lumen.exe` + direct `ParentProcessId` children) | `< 120 MB` (`80 MB` target)                 | `27.74 – 57.58 MB` (`lumen.exe`: `13.32–16.09 MB`, child: `14.42–41.49 MB`) | **Pass** (steady trimmed)                | [`perf-60s.txt`](./evidence/cross/perf-60s.txt)                     |
| Cold-boot peak RAM (`6s` post-launch: `lumen.exe` + WebView2)                   | `< 120 MB` (`80 MB` target)                 | **`191.60 MB`** (`lumen.exe`: `63.98 MB` + WebView2: `127.62 MB`)           | **Fail** vs `README.md` `< 120 MB` claim | [`live-release-probe.txt`](./evidence/shell/live-release-probe.txt) |
| Handles & Threads (60s resting)                                                 | Stable, no leak                             | `2,380 – 2,434` handles; `42 – 51` threads (settling at `42`)               | **Pass**                                 | [`perf-60s.txt`](./evidence/cross/perf-60s.txt)                     |

## 2. Not Tested (Honest Gaps)

- **500 open/close leak cycle, 100-event toast flood live soak, 8-hour soak, and Laptop battery drain:** `Not tested` in automated live GUI soak (Desktop PC has `Battery: 0`; 60s steady idle measured instead of 10m-per-page/8h).
