# CaelTemplate

Starter GitHub Template Repository for fast, single-binary, offline-first CaelApps desktop applications built on [`cael-kit`](https://github.com/cael-apps/cael-kit) (`tao` + `wry` + vanilla JS/CSS).

## Starting a New CaelApp

```powershell
Set-Location <workspace>
gh repo create cael-apps/cael<tool> --template cael-apps/cael-app-template --public --clone
Set-Location <workspace>\cael<tool>
powershell -ExecutionPolicy Bypass -File scripts\init-template.ps1 -Tool <Tool> -Description "Short app description"
powershell -ExecutionPolicy Bypass -File scripts\setup-local.ps1
```

Then:
1. Replace `assets/icon-source.png` with your app's `1024×1024` squircle icon and run `scripts\generate-icon.ps1 -EmitLinuxPng`.
2. Run `..\.github\scripts\bootstrap-repo.ps1 -Repo cael<tool> -Description "..." -Topics "rust,windows,linux,offline"`.
3. Expand `locales/` to the 66-locale baseline and switch `check_locales.py` to `--strict`.

## What's Included
- Zero-flash `tao` + `wry` shell wired to `cael-kit` (`cael-core`, `cael-shell`, `cael-ui`).
- Canonical `CaelUI.renderStandardToolbar` (`standardActions: { reload, sidebar, find }`, zoom `50%`–`250%`, centered `84px` `#btn-theme`, always-on-top pin).
- Preferences modal with 12-theme pack, configurable Light & Dark accent colors, bundled Atkinson Hyperlegible fonts, and live localization.
- `@v1` reusable workflow stubs (`release.yml`, `enforce-issue-template.yml`, `sync-cael-kit.yml`), SHA-pinned `ci.yml`, manual `winget.yml`, and `.forgejo/workflows/ci.yml`.
- Kept continuously synced with `cael-kit` via `cael-kit-sync` — this template never rots.
- Automatically inherits org `.github/ISSUE_TEMPLATE/` and `.github/FUNDING.yml` from `cael-apps/.github`.

## Privacy Policy
This application operates strictly offline with zero telemetry, zero analytics, and zero background network calls. External update checks and repository links only run when explicitly triggered by the user.

## Code Signing Policy
Release binaries are built transparently in GitHub Actions with SLSA build-provenance attestations and SHA-256 checksums.

## License
MIT — see [`LICENSE`](LICENSE) and [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).
