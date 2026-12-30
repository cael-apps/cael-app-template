# Changelog

All notable changes to **CaelTemplate** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Tier 2 Playwright UI conformance harness stub (`examples/emit_ui_shell.rs`, `ui-test/mock.js`, `ui-test/run_ui_test.py`) wired into `.forgejo/workflows/ci.yml` (`windows-wine` and `ui` jobs) and `.github/workflows/ci.yml`.
- Initial **CaelTemplate** (`cael-app-template`) desktop starter built on `cael-kit v0.10.0`.

### Fixed
- Aligned `assets/app.js`, `src/html.rs`, `assets/app.css`, `src/main.rs`, and `locales/en-US.json` with the current `cael-kit v0.10.0` `CaelUI` API (Appearance Preferences builder, `openCommandPalette`, `setUpdateResult`, `openAboutModal` options, `#app-root` inert root, and Windows titlebar/Mica `set_pref` handlers).
- Updated `scripts/init-template.ps1` to rewrite `.py` harness files while preserving audited `scripts/ci/*` and `scripts/tidy_builds.py` files verbatim, and to generate a clean starter `README.md`.
