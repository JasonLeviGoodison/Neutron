# CI/CD Setup Documentation

## Overview

This document describes the complete CI/CD pipeline setup for the Electron application, including versioning, building, signing, releasing, and auto-updates.

## Components Configured

### 1. Versioning with `standard-version`

- **Package**: `standard-version` installed as dev dependency
- **Configuration**: `.versionrc.json` defines commit types and changelog format
- **Usage**:
  ```bash
  npm run release        # Auto-detect version bump
  npm run release:patch  # Patch release (0.0.x)
  npm run release:minor  # Minor release (0.x.0)
  npm run release:major  # Major release (x.0.0)
  ```
- After running release: `git push --follow-tags` to trigger CI/CD

### 2. Auto-Updates with `electron-updater`

- **Configuration**: Integrated in `src/index.ts`
- **Features**:
  - Checks for updates on app start (production only)
  - Configured for private GitHub releases
  - Auto-install on app quit
  - Sends update notifications to renderer process
- **Requirements**: `GITHUB_TOKEN` environment variable for private repo access

### 3. GitHub Actions CI/CD Pipeline

- **File**: `.github/workflows/release.yml`
- **Trigger**: Git tags matching `v*.*.*`
- **Matrix Build**: macOS and Windows
- **Process**:
  1. Checkout code and setup Node.js
  2. Install dependencies
  3. Build Swift subprocess (macOS only)
  4. Import certificates and setup signing
  5. Build Electron app with `npm run make`
  6. Sign Windows installer with DigiCert KSS
  7. Upload artifacts
  8. Create draft GitHub release

### 4. Code Signing

#### macOS Signing

- **Already configured** in `forge.config.ts`
- Uses `osxSign` with Developer ID certificate
- Notarization with Apple credentials
- **Required secrets**:
  - `APPLE_ID`: Apple developer email
  - `APPLE_ID_PASSWORD`: App-specific password
  - `TEAM_ID`: Apple Developer Team ID
  - `APPLE_CERTIFICATE`: Base64-encoded .p12 certificate
  - `APPLE_CERTIFICATE_PASSWORD`: Certificate password

#### Windows Signing with DigiCert KSS

- **Scripts**:
  - `scripts/sign-windows.ps1`: PowerShell signing script
  - `scripts/sign-windows.js`: Electron Forge hook
- **Configuration**: Integrated with MakerSquirrel in `forge.config.ts`
- **Required secrets**:
  - `DIGICERT_API_KEY`: DigiCert API Key
  - `DIGICERT_CRED_ID`: DigiCert Credential ID
  - `DIGICERT_CERT_THUMBPRINT`: Certificate thumbprint
  - `DIGICERT_PFX`: Base64-encoded PFX file (optional)
  - `DIGICERT_PFX_PASS`: PFX password (optional)

## GitHub Secrets Required

Add these secrets to your GitHub repository (Settings → Secrets and variables → Actions):

| Secret Name                  | Description                                  | Required     |
| ---------------------------- | -------------------------------------------- | ------------ |
| `GITHUB_TOKEN`               | GitHub token with repo access for releases   | ✅           |
| `APPLE_ID`                   | Apple developer email                        | ✅ (macOS)   |
| `APPLE_ID_PASSWORD`          | App-specific password from appleid.apple.com | ✅ (macOS)   |
| `TEAM_ID`                    | Apple Developer Team ID                      | ✅ (macOS)   |
| `APPLE_CERTIFICATE`          | Base64-encoded .p12 certificate              | ✅ (macOS)   |
| `APPLE_CERTIFICATE_PASSWORD` | Password for the .p12 certificate            | ✅ (macOS)   |
| `DIGICERT_API_KEY`           | DigiCert API Key                             | ✅ (Windows) |
| `DIGICERT_CRED_ID`           | DigiCert Credential ID                       | ✅ (Windows) |
| `DIGICERT_CERT_THUMBPRINT`   | Certificate SHA1 thumbprint                  | ✅ (Windows) |
| `DIGICERT_PFX`               | Base64-encoded client certificate            | Optional     |
| `DIGICERT_PFX_PASS`          | Password for PFX                             | Optional     |

### How to encode certificates as Base64:

```bash
# macOS certificate
base64 -i certificate.p12 -o certificate.txt

# Windows PFX (if needed)
base64 -i client-cert.pfx -o pfx.txt
```

## Release Workflow

1. **Make code changes** and commit them
2. **Run versioning**:
   ```bash
   npm run release
   ```
3. **Push with tags**:
   ```bash
   git push --follow-tags
   ```
4. **CI/CD automatically**:
   - Builds for macOS and Windows
   - Signs both platforms
   - Creates draft release on GitHub
   - Uploads installers and update files
5. **Publish release**: Go to GitHub releases, review, and publish
6. **Users get updates**: App automatically checks and notifies users

## Local Development

### Testing Updates Locally

1. Set `GITHUB_TOKEN` in your `.env` file
2. Build a packaged version: `npm run package`
3. Run the packaged app to test update checking

### Manual Signing (Windows)

```powershell
# Run the signing script directly
./scripts/sign-windows.ps1 -FilePath "path/to/installer.exe"
```

## Troubleshooting

### macOS Notarization Issues

- Ensure Apple ID has app-specific password
- Check Team ID matches your Apple Developer account
- Verify certificate is valid Developer ID Application cert

### Windows Signing Issues

- Verify DigiCert credentials are correct
- Ensure Windows SDK is installed (for signtool.exe)
- Check certificate is valid for code signing
- Run `smctl.exe healthcheck` to verify DigiCert setup

### Auto-Update Issues

- Check `GITHUB_TOKEN` has repo access
- Verify release is published (not draft)
- Check `latest.yml` is included in release assets
- Review electron-log output for update errors

## Version Strategy

- **Patch** (0.0.x): Bug fixes, minor updates
- **Minor** (0.x.0): New features, backwards compatible
- **Major** (x.0.0): Breaking changes

Follow [Conventional Commits](https://www.conventionalcommits.org/) for automatic version detection:

- `fix:` → patch
- `feat:` → minor
- `BREAKING CHANGE:` → major
