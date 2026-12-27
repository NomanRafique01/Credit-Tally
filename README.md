<p align="center">
  <img src="src/assets/app-icon.png" width="180" height="180" alt="Credit Tally logo"/>
</p>

<h1 align="center">Credit Tally</h1>

<p align="center">
  <strong>Local-first credit, usage-limit, and renewal tracker for Windows.</strong><br/>
  <sub>Track AI & cloud credit balances, renewal schedules, and custom desktop alerts — 100% locally with zero cloud accounts, zero telemetry, and instant tray access.</sub>
</p>

<p align="center">
  <a href="https://github.com/NomanRafique01/Credit-Tally/releases/latest">
    <img src="https://img.shields.io/github/v/release/NomanRafique01/Credit-Tally?style=flat-square&color=0a3d7a" alt="Latest release"/>
  </a>
  <img src="https://img.shields.io/badge/platform-Windows%20x64-0078d4?style=flat-square&logo=windows&logoColor=white" alt="Platform: Windows x64"/>
  <img src="https://img.shields.io/badge/Tauri-2-24c8db?style=flat-square&logo=tauri&logoColor=white" alt="Tauri 2"/>
  <img src="https://img.shields.io/badge/Rust-backend-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust"/>
  <img src="https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=black" alt="React 19"/>
  <img src="https://img.shields.io/badge/SQLite-local-003b57?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite"/>
  <img src="https://hits.sh/github.com/NomanRafique01/Credit-Tally.svg?style=flat-square&label=Visitors&color=5a93d6&labelColor=002147" alt="Repository visitor counter"/>
</p>

<p align="center">
  <a href="#download">
    <img src="https://img.shields.io/badge/Download-Latest%20Version-5a93d6?style=for-the-badge&logo=windows&logoColor=white&labelColor=002147" alt="Download latest version"/>
  </a>
  <a href="#features">
    <img src="https://img.shields.io/badge/Explore-Features-1b5599?style=for-the-badge&logo=sparkles&logoColor=white&labelColor=002147" alt="Explore features"/>
  </a>
</p>

---

## Table of Contents

- [Why Credit Tally](#why-credit-tally)
- [Download](#download)
- [Features](#features)
- [Installation](#installation)
- [Development](#development)
- [Architecture](#architecture)
- [FAQ](#faq)
- [Feedback](#feedback)

## Why Credit Tally

Spreadsheets and manual reminders make it easy to miss when AI or cloud credits reset. Credit Tally keeps every account, quota, and renewal schedule in one fast, offline-first desktop workspace:

|                     | Manual tracking            | **Credit Tally**                                                |
| ------------------- | -------------------------- | --------------------------------------------------------------- |
| Storage & privacy   | Cloud notes / spreadsheets | **Local SQLite database on your machine**                       |
| Accounts / sign-ups | Required                   | **None**                                                        |
| Renewal alerts      | Easy to miss               | **Custom themed desktop toast + alert tones**                   |
| Calendar view       | Manual dates               | **Automatic monthly renewal calendar**                          |
| System footprint    | Heavy browser tabs         | **Lightweight Tauri 2 + Rust native shell (~3.8 MB installer)** |
| Background presence | Closes with browser        | **Runs quietly in the Windows system tray**                     |

## Download

<p align="center">
  <a href="https://github.com/NomanRafique01/Credit-Tally/releases/latest/download/Credit.Tally_0.1.0_x64-setup.exe">
    <img src="https://img.shields.io/badge/Download-Windows%20x64%20Installer-5a93d6?style=for-the-badge&logo=windows&logoColor=white&labelColor=002147" alt="Download Windows installer"/>
  </a>
  <a href="https://github.com/NomanRafique01/Credit-Tally/releases/latest">
    <img src="https://img.shields.io/badge/All%20Releases-GitHub-64748b?style=for-the-badge&logo=github&logoColor=white&labelColor=002147" alt="All releases"/>
  </a>
</p>

The latest Windows installer is available on the [releases page](https://github.com/NomanRafique01/Credit-Tally/releases/latest).

## Features

### Local-first & private

- **100% local SQLite storage** — all profiles, credit entries, and reminder rules stay in your OS app-data directory
- **Zero telemetry** — no cloud sync, no analytics, no external requests

### Credit & renewal tracking

- **Dashboard overview** — live KPI strip, upcoming renewal callout, account state ring, platform breakdown, and renewal timeline
- **Multi-platform accounts** — group credit quotas across providers (Cursor, Antigravity, Claude, OpenAI, Cloud APIs, and custom platforms)
- **Flexible cadences** — daily, weekly, monthly, custom day intervals, or one-time schedules
- **Renewal Calendar** — monthly grid with first-renewal highlights and per-day renewal schedules

### Custom desktop notifications

- **Themed desktop toast** — frameless Prussian Blue notification banner positioned cleanly above the Windows taskbar
- **In-app history** — deduplicated notification log with quick jump to the matching account and accurate sidebar count
- **Custom alert tones** — built-in Web Audio notification chimes with sound toggle in Settings
- **System tray mode** — closing the window minimizes to the tray so background reminders keep firing

## Installation

Pre-built packages are available for 64-bit Windows.

| Package                | Description                                                                   | Download                                                                                                             |
| ---------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Installer** (`.exe`) | NSIS setup wizard with Start Menu shortcut, desktop shortcut, and uninstaller | [Download](https://github.com/NomanRafique01/Credit-Tally/releases/latest/download/Credit.Tally_0.1.0_x64-setup.exe) |

### System Requirements

| Component | Minimum                 | Recommended            |
| --------- | ----------------------- | ---------------------- |
| OS        | Windows 10 (x64)        | Windows 11 (x64)       |
| Runtime   | Microsoft Edge WebView2 | Included on Windows 11 |
| Memory    | 2 GB RAM                | 4 GB+ RAM              |
| Storage   | 50 MB free              | 100 MB free            |
| Network   | Not required            | Not required           |

## Development

### Prerequisites

- Node.js 18+ and npm
- Rust stable toolchain and Cargo
- Tauri 2 prerequisites (WebView2 on Windows)

### Setup

```bash
# Clone and install dependencies
git clone https://github.com/NomanRafique01/Credit-Tally.git
cd Credit-Tally
npm install

# Launch the desktop app in development mode
npm run start
```

### Quality checks & tests

```bash
npm run typecheck
npm run build
npm test
cargo test --manifest-path src-tauri/Cargo.toml
```

### Build Windows installer

```bash
npm run installer:build
```

Outputs the NSIS installer to `installers/windows/`.

## Architecture

```
Credit Tally/
├── src/                    # React 19 + TypeScript frontend
│   ├── components/         # Dashboard cards, KPI strip, custom RenewalBanner
│   ├── views/              # Dashboard, Accounts, Notifications, Calendar, Settings, About
│   ├── lib/                # IPC bindings, formatters, calendar & notification helpers
│   ├── styles/             # Theme design tokens (Prussian Blue & Porcelain White)
│   ├── App.tsx             # Main workspace shell
│   └── ToastApp.tsx        # Frameless desktop notification toast window
├── src-tauri/              # Tauri 2 + Rust backend
│   └── src/
│       ├── db/             # SQLite schema, models, repository, renewal math
│       ├── commands/       # Tauri IPC command handlers
│       ├── scheduler.rs    # Event-driven background reminder scheduler
│       └── lib.rs          # Tray icon, window lifecycle, custom toast dispatcher
└── scripts/                # Installer asset generation and packaging
```

## FAQ

<details>
<summary><b>Does Credit Tally require an internet connection?</b></summary>
No. Everything runs locally on your machine with an embedded SQLite database.
</details>

<details>
<summary><b>Do reminders still fire when I close the main window?</b></summary>
Yes. Closing the main window hides it to the Windows system tray so the background scheduler continues checking due renewals. Use the tray menu's <b>Quit</b> option to exit completely.
</details>

<details>
<summary><b>Where is my data stored?</b></summary>
All data is stored locally in your Windows application data directory inside <code>credit-tally.db</code>.
</details>

## Feedback

Found a bug or have a feature request? Please open an issue on the [GitHub repository](https://github.com/NomanRafique01/Credit-Tally/issues).

---

<p align="center">
  <sub>Built by <a href="https://github.com/NomanRafique01">Noman Rafique</a></sub>
</p>
