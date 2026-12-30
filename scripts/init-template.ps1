[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Tool,
    [Parameter(Mandatory = $true)]
    [string]$Description,
    [switch]$KeepScript
)

$ErrorActionPreference = "Stop"

if ($Tool -notmatch '^[A-Z][A-Za-z0-9]*$') {
    throw "Tool name must be PascalCase alphanumeric starting with an uppercase letter (e.g. Notes)."
}

$root = Split-Path -Parent $PSScriptRoot
$display = "Cael$Tool"
$slug = "cael$($Tool.ToLowerInvariant())"
$upper = "CAEL$($Tool.ToUpperInvariant())"
$oldDesc = "Starter template repository for fast, offline-first CaelApps desktop applications built on cael-kit"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$textExts = @(".toml", ".rs", ".js", ".css", ".json", ".md", ".yml", ".yaml", ".desktop", ".txt", ".ps1", ".py")
Get-ChildItem -Path $root -Recurse -File | Where-Object {
    $_.FullName -notmatch '\\\.git\\' -and
    $_.FullName -notmatch '\\target\\' -and
    $_.FullName -notmatch '\\__pycache__\\' -and
    $_.FullName -notmatch '\\scripts\\ci\\' -and
    $_.Name -ne "init-template.ps1" -and
    $_.Name -ne "tidy_builds.py" -and
    $_.Name -ne "Cargo.lock" -and
    $textExts -contains $_.Extension.ToLowerInvariant()
} | ForEach-Object {
    $text = [System.IO.File]::ReadAllText($_.FullName)
    $updated = $text.Replace($oldDesc, $Description)
    $updated = $updated.Replace("CaelTemplate", $display)
    $updated = $updated.Replace("cael-app-template", $slug)
    $updated = $updated.Replace("caeltemplate", $slug)
    $updated = $updated.Replace("CAELTEMPLATE", $upper)
    if ($updated -ne $text) {
        [System.IO.File]::WriteAllText($_.FullName, $updated, $utf8NoBom)
    }
}

$oldDesktop = Join-Path $root "packaging\linux\caeltemplate.desktop"
$newDesktop = Join-Path $root "packaging\linux\$slug.desktop"
if (Test-Path $oldDesktop) {
    Move-Item -Force $oldDesktop $newDesktop
}

$cargoLock = Join-Path $root "Cargo.lock"
if (Test-Path $cargoLock) {
    $lockText = [System.IO.File]::ReadAllText($cargoLock)
    $lockUpdated = $lockText.Replace('name = "caeltemplate"', "name = `"$slug`"")
    if ($lockUpdated -ne $lockText) {
        [System.IO.File]::WriteAllText($cargoLock, $lockUpdated, $utf8NoBom)
    }
}

$readme = @"
# $display

$Description

## Building & Testing

``````powershell
Set-Location <workspace>\$slug
cargo fmt --all -- --check
cargo clippy --all-targets -- -D warnings
cargo test
cargo build --release
``````

## Privacy Policy
This application operates strictly offline with zero telemetry, zero analytics, and zero background network calls. External update checks and repository links only run when explicitly triggered by the user.

## Code Signing Policy
Release binaries are built transparently in GitHub Actions with SLSA build-provenance attestations and SHA-256 checksums.

## License
MIT — see [``LICENSE``](LICENSE) and [``THIRD_PARTY_LICENSES.md``](THIRD_PARTY_LICENSES.md).
"@
[System.IO.File]::WriteAllText((Join-Path $root "README.md"), $readme + "`n", $utf8NoBom)

$changelog = @"
# Changelog

All notable changes to **$display** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Initial **$display** scaffold created from ``cael-apps/cael-app-template``.
"@
[System.IO.File]::WriteAllText((Join-Path $root "CHANGELOG.md"), $changelog + "`n", $utf8NoBom)

if ((Test-Path -LiteralPath (Join-Path $root "Cargo.toml")) -and (Get-Command cargo -ErrorAction SilentlyContinue)) {
    Push-Location $root
    try {
        cargo fmt --all
        if ($LASTEXITCODE -ne 0) {
            Write-Warning "cargo fmt --all exited with status $LASTEXITCODE."
        }
    } finally {
        Pop-Location
    }
}

if (-not $KeepScript) {
    Remove-Item -Force $PSCommandPath
}

Write-Host "Initialized $display ($slug) in $root."
Write-Host "Next steps:"
Write-Host "  1. Run scripts\setup-local.ps1"
Write-Host "  2. Replace assets\icon-source.png and run scripts\generate-icon.ps1 -EmitLinuxPng"
Write-Host "  3. Run ..\.github\scripts\bootstrap-repo.ps1 -Repo $slug -Description `"$Description`""
