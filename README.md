<div align="center">

<img src="./docs/assets/lumen-banner.svg" alt="Lumeen — Free and Open-Source Dynamic Island for Windows 10 and Windows 11" width="100%" />

# Lumeen (Lumen) — Dynamic Island for Windows 10 & 11

**Your desktop's little island — Apple-inspired craft, 100% free & MIT open source.**  
A lightweight, zero-telemetry Dynamic Island & notch utility for **Windows 10 (1809+)** and **Windows 11**, published by **Obsession E7 Technologies** and built with **Rust**, **Tauri v2**, and **React 19**.

[![Try Live Interactive Demo](https://img.shields.io/badge/Live_Interactive_Demo-lumeen.abunayem.com-00B4D8?style=for-the-badge&logo=googlechrome&logoColor=white)](https://lumeen.abunayem.com/)
[![Download Latest](https://img.shields.io/github/v/release/devabunayem/lumeen?style=for-the-badge&label=Download&color=30D158&logo=windows)](https://github.com/devabunayem/lumeen/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-000000?style=for-the-badge)](./LICENSE)
[![Zero Telemetry](https://img.shields.io/badge/Telemetry-Zero-0077B6?style=for-the-badge&logo=shield&logoColor=white)](https://lumeen.abunayem.com/privacy)

<p>
  <a href="https://github.com/devabunayem/lumeen/stargazers"><img src="https://img.shields.io/github/stars/devabunayem/lumeen?style=flat-square&color=90E0EF&labelColor=03045E" alt="GitHub Stars" /></a>
  <a href="https://github.com/devabunayem/lumeen/network/members"><img src="https://img.shields.io/github/forks/devabunayem/lumeen?style=flat-square&color=90E0EF&labelColor=03045E" alt="GitHub Forks" /></a>
  <a href="https://github.com/devabunayem/lumeen/issues"><img src="https://img.shields.io/github/issues/devabunayem/lumeen?style=flat-square&color=90E0EF&labelColor=03045E" alt="GitHub Issues" /></a>
  <a href="https://github.com/devabunayem/lumeen/releases"><img src="https://img.shields.io/github/downloads/devabunayem/lumeen/total?style=flat-square&color=30D158&labelColor=03045E" alt="Total Downloads" /></a>
  <img src="https://img.shields.io/github/repo-size/devabunayem/lumeen?style=flat-square&color=CAF0F8&labelColor=03045E" alt="Repo Size" />
  <img src="https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011%20(x64%20%26%20ARM64)-0A84FF?style=flat-square&labelColor=03045E" alt="Windows 10 & 11" />
</p>

<p>
  <a href="https://lumeen.abunayem.com/">Live Demo</a> ·
  <a href="#download--install">Download</a> ·
  <a href="#why-lumeen-vs-other-notch-apps">Comparisons</a> ·
  <a href="#features">Features</a> ·
  <a href="#tech-stack">Tech Stack</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="https://lumeen.abunayem.com/blog">Blog & Guides</a> ·
  <a href="https://lumeen.abunayem.com/privacy">Privacy Policy</a> ·
  <a href="./CONTRIBUTING.md">Collaborate</a>
</p>

</div>

---

## Live Interactive Experience

Test the real Lumeen notch UI (Home, Calendar Hub, System & Shelf, and `Lumi` companion) directly in your browser before installing:

- **Website & Live Notch Demo:** [https://lumeen.abunayem.com/](https://lumeen.abunayem.com/)
- **Mac Notch Apps Comparison:** [Mac Dynamic Island for Windows (Boring Notch / Alcove / DynamicLake)](https://lumeen.abunayem.com/alternatives/mac-dynamic-island-for-windows)
- **Notchify Comparison:** [Free Open-Source Notchify Alternative](https://lumeen.abunayem.com/alternatives/notchify-alternative)
- **Windows 11 & Microsoft Store Guide:** [Best Free Notch App for Windows 11 & Store](https://lumeen.abunayem.com/for/windows-11-dynamic-island)
- **বাংলা সংস্করণ:** [https://lumeen.abunayem.com/bn](https://lumeen.abunayem.com/bn)

---

## Download & Install

```powershell
winget install Etarnity.Lumen
```

Or download prebuilt **Windows 10 / 11 (x64)** binaries directly from **[GitHub Releases](https://github.com/devabunayem/lumeen/releases/latest)**:

| Package                               | Best For                                          | Direct Download                                                                                                                  |
| ------------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Windows Installer (`*-setup.exe`)** | Standard installation & Start Menu shortcut       | [Download `Lumen_1.0.0_x64-setup.exe`](https://github.com/devabunayem/lumeen/releases/latest/download/Lumen_1.0.0_x64-setup.exe) |
| **Portable Executable (`lumen.exe`)** | Double-click & run immediately without installing | [Download `lumen.exe`](https://github.com/devabunayem/lumeen/releases/latest/download/lumen.exe)                                 |
| **Portable Archive (`.zip`)**         | Compressed standalone portable download           | [Download `Lumen-portable-x64.zip`](https://github.com/devabunayem/lumeen/releases/latest/download/Lumen-portable-x64.zip)       |
| **Checksums & MSI**                   | Enterprise `.msi` installer & `SHA256SUMS.txt`    | [Browse All Release Assets](https://github.com/devabunayem/lumeen/releases/latest)                                               |

> **SmartScreen & Checksums:** Requires Microsoft Edge WebView2 Runtime (pre-installed on Windows 11 and modern Windows 10). Every GitHub Release ships with `SHA256SUMS.txt` (`certutil -hashfile Lumen_1.0.0_x64-setup.exe SHA256`) so you can verify integrity before running.

---

## Why Lumeen vs Other Notch Apps?

| Capability                        | **Lumeen (Windows 10 & 11)**                      | **Mac Notch Apps** _(Boring Notch, Alcove, DynamicLake)_ | **Freemium Store Clones** _(Notchify, Island)_ | **NabyScape / Windhawk**     |
| --------------------------------- | ------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------- | ---------------------------- |
| **Pricing & License**             | **100% Free Forever · MIT Open Source**           | Paid ($5–$25) or Mac-only                                | Freemium / Paid unlock                         | Free / FOSS or Shell Mod     |
| **Windows 10 & 11 Native**        | **Yes (Rust + Tauri v2 + Win32)**                 | macOS only                                               | Yes                                            | Yes                          |
| **Click-Through Safety**          | **60 Hz `WS_EX_TRANSPARENT`**                     | macOS menu bar                                           | Varies                                         | Explorer DLL hook (Windhawk) |
| **Zero Telemetry & Local SQLite** | **100% Local-First · OTP Masking**                | Varies                                                   | Closed-source                                  | Local                        |
| **Media & Audio Sync**            | **SMTC (Spotify, Chrome, Edge) + VLC/mpv**        | macOS Now Playing                                        | Media + Lyrics                                 | Media                        |
| **Calendar, Tasks & Focus**       | **Unified Calendar Hub + Pomodoro + Blocker**     | Paid/partial                                             | Partial                                        | Basic / external             |
| **Offline Prayer & Day Arc**      | **Built-in Rust `lumen-prayer` + Qibla + Tasbih** | Not included                                             | Not included                                   | Not included                 |
| **Open Collaboration & SDK**      | **Sandboxed Plugin SDK + PRs Welcome**            | Mostly closed                                            | Closed                                         | Source edits                 |

---

## Tech Stack

<div align="center">

<a href="https://skillicons.dev">
  <img src="https://skillicons.dev/icons?i=rust,tauri,react,ts,tailwind,vite,sqlite" alt="Rust, Tauri v2, React 19, TypeScript, Tailwind CSS, Vite, SQLite" />
</a>

</div>

- **Native Core & Shell:** [Rust](https://www.rust-lang.org/) (`windows-rs`, `tokio`, `rusqlite`, `adhan`) + [Tauri v2](https://tauri.app/)
- **Frontend UI:** **React 19** (`^19.3`), TypeScript, Vite, Tailwind CSS v4 (CSS Variable Design Tokens)
- **Physics & State:** [Motion](https://motion.dev/) (calibrated spring presets + Windows Reduce Motion), Zustand, deterministic finite state machine
- **Typography & Localization:** Bundled Inter Variable (`@fontsource-variable/inter`), JetBrains Mono, Noto Sans Bengali (`en` & `bn`)

---

## Features (3 Built-In Notch Pages)

| Page / Module                  | Highlights                                                                                                                                                                                                                  |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Page 1 · Home**              | Live SMTC (Spotify, browsers) & VLC/mpv media controls, album-art beat glow, offline `lumen-prayer` Waqt Timeline & solar/moon arc, `WaterCard` hydration tracker, Pomodoro/stopwatch pills, and OTP-masked clipboard badge |
| **Page 2 · Calendar Hub**      | Unified Month/Week calendar, inline Quick-Add (`Ctrl+N`), natural English/Banglish parsing, drag-and-drop scheduling, `ICS`/Google/Microsoft Calendar sync, meeting join buttons, and `25/5/15` Focus Flow timer            |
| **Page 3 · System & Shelf**    | Local File Shelf (`50` items max, native picker + OS drag-and-drop), `1 Hz` visibility-gated CPU/RAM/GPU/Network sparklines, searchable Clipboard history (`30s` auto-wiped secrets), and sandboxed Plugin SDK slots        |
| **Win32 Click-Through & HUDs** | 60 Hz `WS_EX_TRANSPARENT` hit-testing outside pill bounds, fullscreen game/movie auto-hide, `WDA_EXCLUDEFROMCAPTURE` screen-share hiding, and 64 px System HUDs (Volume, Brightness, Caps Lock, Battery, Bluetooth, DND)    |

---

## Architecture

System integrations, Win32 APIs, SQLite persistence, and timers live inside modular Rust crates under `src-tauri/crates/`. React 19 renders state and dispatches typed Tauri IPC commands without touching OS APIs directly.

```text
lumen/
├─ src-tauri/
│  ├─ crates/
│  │  ├─ lumen-core/      # Deterministic island state machine, event bus, settings
│  │  ├─ lumen-windows/   # Transparent top-centre window, 60 Hz hit-testing, fullscreen, monitors
│  │  ├─ lumen-media/     # Windows SMTC media bridge, volume, LRCLIB cache
│  │  ├─ lumen-prayer/    # Offline adhan wrapper, locations, Qibla, reminders
│  │  ├─ lumen-notify/    # Toast notification pipeline & privacy filters
│  │  ├─ lumen-storage/   # SQLite persistence, migrations, JSON export/import
│  │  └─ lumen-plugins/   # Widget manifest, permission checks, sandbox loader
│  └─ src/                # Tauri commands & app wiring
├─ src/
│  ├─ app/                # Island shell & finite state machine hooks
│  ├─ design/             # Colour tokens, continuous squircle paths, Motion spring presets
│  ├─ widgets/            # Built-in widgets & FR-PL-1 TypeScript widget contract
│  ├─ settings/           # Separate Settings window UI
│  ├─ i18n/               # en.json, bn.json
│  └─ lib/                # Typed IPC client & utilities
└─ docs/                  # Architecture, design system & decision records
```

---

## Getting Started & Open Collaboration

### Prerequisites

- Windows 10 (1809+) or Windows 11 (x64 / ARM64)
- [Rust](https://www.rust-lang.org/tools/install) (`rustfmt` & `clippy`), [Node.js](https://nodejs.org/) 20+, [pnpm](https://pnpm.io/)
- Visual Studio C++ Build Tools & Microsoft Edge WebView2 Runtime

### Run in Development Mode

```bash
git clone https://github.com/devabunayem/lumeen.git
cd lumeen
pnpm install
pnpm tauri dev
```

### Run Checks & Tests

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
cargo fmt --manifest-path src-tauri/Cargo.toml --all -- --check
cargo clippy --manifest-path src-tauri/Cargo.toml --workspace --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml --workspace
```

---

## Delivery Roadmap

| Phase         | Milestone                                                                                      | Status  |
| ------------- | ---------------------------------------------------------------------------------------------- | ------- |
| **Phase 0–3** | Rust + Tauri v2 core, 60 Hz click-through, SMTC media, SQLite, Offline Prayer Times            | ✅ Done |
| **Phase 4–6** | Pomodoro timer, File Shelf, System HUDs, Privacy Notifications, Multi-monitor DPI, Bangla i18n | ✅ Done |
| **Phase 7**   | Third-party Plugin SDK, MSI/NSIS installers (`v1.0.0`), Winget & Scoop                         | ✅ Done |
| **Phase 8**   | Ask (BYO-key AI), Weather, Calendar Sync, Clipboard & System Stats                             | ✅ Done |

---

## Privacy & License

- **Zero Telemetry:** Lumeen collects zero analytics, crash telemetry, or tracking identifiers. Read the full [Lumeen Privacy Policy](https://lumeen.abunayem.com/privacy).
- **100% Free & Open Source:** Released under the [MIT License](./LICENSE) by **Obsession E7 Technologies** (`devabunayem`). Collaborators and PRs are always welcome!
