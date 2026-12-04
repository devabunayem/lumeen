# Security Audit (`qa/security.md`)

## 1. Tauri Capabilities & Content Security Policy (CSP)

- **Capabilities ([`default.json`](../src-tauri/capabilities/default.json)):** **Pass** — Restricted strictly to `["island", "settings"]` windows with `["core:default", "core:event:default"]` only (no `shell:allow-open`, `fs:allow-*`, or arbitrary IPC plugins exposed).
- **CSP ([`tauri.conf.json`](../src-tauri/tauri.conf.json)):** **Pass** — Production CSP locks `default-src 'self'`, `connect-src 'self' ipc: http://ipc.localhost` (no external fetch from WebView2 JS).

## 2. Dependency & Secret Scans

- **Secret Pattern Scan (`src/`, `src-tauri/`):** **Pass** — `0` matches for API keys/private keys ([`security-audit.txt`](./evidence/cross/security-audit.txt)).
- **`pnpm audit`:** Found **2 devDependency vulnerabilities** in `eslint -> cross-spawn` (`1 high`: `GHSA-m6qr-m48x-3xhh`, `1 critical`: `GHSA-ghv9-86vm-4v8m` via transitive `eslint@10.x` tooling). **`0` production runtime npm vulnerabilities.**
- **`cargo-audit` ([`cargo-audit.txt`](./evidence/cross/cargo-audit.txt)):** **Pass** — Exit code `0` (`0` critical/high Rust CVEs; `7` informational warnings for transitive `zvariant_derive` unmaintained, Unix-only `rustix 1.1.5` xattr, and yanked `async-executor` / `pin-project-lite`).
- **`cargo-deny` ([`cargo-deny-check.txt`](./evidence/cross/cargo-deny-check.txt), [`cargo-deny-licenses.txt`](./evidence/cross/cargo-deny-licenses.txt)):** **Pass (Licenses & Sources)** — All Rust crates use permissive licenses (`MIT`, `Apache-2.0`, `BSD-3-Clause`, `0BSD`, `ISC`, `MPL-2.0`, `Unicode-3.0`, `Unlicense`, `Zlib`) plus `LGPL-2.1-or-later` (zero `GPL`/`AGPL`); `1` `unmaintained` advisory (`chrono`).
- **`gitleaks`:** `Not tested` (`gitleaks.exe` not found on PATH/disk).

## 3. Sandbox, Path Traversal & Signatures

- **Plugin Sandbox & Traversal (`lumen-plugins`):** **Pass** — `iframe sandbox="allow-scripts"` blocks `window.__TAURI_INTERNALS__`, and `WidgetManifest::validate` rejects `..` traversal and absolute paths (`2/2` unit tests).
- **Code Signing (`Authenticode`):** **Not Signed (`NotSigned`)** on `lumen.exe`, `*-setup.exe`, and `*.msi` ([`release-hashes.txt`](./evidence/env/release-hashes.txt)). Windows SmartScreen will warn users on first download until Authenticode signing is added (documented in `README.md`, `S2`/known risk for public beta).
