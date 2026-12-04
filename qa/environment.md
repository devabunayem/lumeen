# QA Audit Environment (`Phase 1`)

## 1. Build & Repository Under Audit

- **Git Commit:** `e18b7442869e8cf8aa48907003cb0809a53799be` (`e18b744`)
- **App Version (`tauri.conf.json`):** `1.0.0` (Audited for `v0.1.0` Public Beta Launch Pack)
- **Build Command:** `pnpm tauri build` (Production release build; Rust `release` profile finished in `4m 45s`, Vite bundle built in `2.07s`)

### Release Artifacts & Cryptographic Hashes

Evidence: [`qa/evidence/env/release-hashes.txt`](./evidence/env/release-hashes.txt)

| Artifact                                                         | Size (Bytes) | Size (MiB) | SHA-256                                                            | Authenticode Status |
| ---------------------------------------------------------------- | -----------: | ---------: | ------------------------------------------------------------------ | ------------------- |
| `src-tauri/target/release/lumen.exe`                             |  `7,266,816` | `6.93 MiB` | `7050321CC8733C0E1AA8815F3B422D8A887F2361D00AFE78FFF0838BB446E804` | `NotSigned`         |
| `src-tauri/target/release/bundle/nsis/Lumen_1.0.0_x64-setup.exe` |  `2,861,676` | `2.73 MiB` | `47F343DC38823434E967554FB207A9207FDB6514E13DE31A1A66487A31500FB6` | `NotSigned`         |
| `src-tauri/target/release/bundle/msi/Lumen_1.0.0_x64_en-US.msi`  |  `3,764,224` | `3.59 MiB` | `69D264FA8CFCD2ABE961C7200C5D20D5C140A20A9FAFCE39FBCAA1865FDAC417` | `NotSigned`         |

## 2. Host Hardware & OS

- **OS:** Microsoft Windows 11 Pro (`10.0.26300`, Build `26300`)
- **CPU:** AMD Ryzen 7 5700G with Radeon Graphics (`16` logical threads)
- **RAM:** `13.9 GB`
- **GPU:** AMD Radeon(TM) Graphics
- **Monitors:** `1` physical monitor (Multi-monitor / different-DPI hot-plug marked `Not tested`)
- **Battery:** `0` / Desktop PC (Laptop battery drain & hardware Wi-Fi/Bluetooth radios marked `Not tested`)
- **Windows 10 22H2:** Not available locally (marked `Not tested` unless VM provided)

## 3. Toolchain & Audit Tools

- **Rust / Cargo:** `rustc 1.99.0 (b940084d7 2026-09-28)`, `cargo 1.99.0 (5f94df478 2026-08-27)`
- **Node / pnpm:** `v24.21.0` / `pnpm 12.23.0`
- **Windows Sandbox:** Available (`C:\Windows\System32\WindowsSandbox.exe` = `True`)
- **Network Capture:** `pktmon` available (`True`)
- **Security Scanners:** `cargo-audit` (`True`), `cargo-deny` (`True`), `gitleaks` (`False` — not found on disk/PATH) — `pnpm audit` available natively.
