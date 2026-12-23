# TALLY

TALLY is a local-first desktop application for tracking credit, usage-limit, and renewal schedules across personal profiles. It is built with Tauri 2, Rust, React, TypeScript, Vite, and SQLite.

## Current status

Phase 1 establishes the Tauri shell, Rust command boundary, responsive foundation, and project quality tooling. Profiles, SQLite persistence, reminders, and notifications are added in later phases.

## Requirements

- Node.js and npm
- Rust stable toolchain and Cargo
- Tauri 2 desktop prerequisites for the target operating system
- On Windows, WebView2 is required by the Tauri webview
- On Linux, install the WebKitGTK and related Tauri build dependencies for your distribution
- On macOS, install Xcode Command Line Tools

## Development

```bash
npm install
npm run tauri dev
```

The web frontend can be run by itself with `npm run dev`, but the full app requires the Tauri shell.

## Quality checks

```bash
npm run typecheck
npm run lint
npm run format:check
npm run build
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo check --manifest-path src-tauri/Cargo.toml
```

The test command is present from the foundation stage and will grow with the domain implementation:

```bash
npm test
```

## Data and privacy

TALLY is designed to work without a cloud account or required network connection. Application data will live in the operating system's application-config directory once SQLite persistence is enabled. Backups will be user-selected local files; the application will not claim that a provider has actually reset credits unless a future official integration can verify it.

## Notifications

Native notifications depend on operating-system permission, power state, desktop environment, and whether TALLY is running or available in tray/background mode. The first release will recover pending reminders after a normal restart but will not promise delivery after the process is fully terminated.

## Project map

- Product brief: `TALLY_Project_Overview.md`
- Technical plan: `TALLY_Technical_Stack_and_Development_Plan.md`
- Master execution plan: `.agents/memory/plans/main-plan.md`
- Phase files: `.agents/memory/phases/`
- Domain glossary: `GLOSSARY.md`
