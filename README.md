<p align="center">
  <img src="assets/logo.png" alt="ShortStopper" width="128" height="128">
</p>

<h1 align="center">ShortStopper</h1>

<p align="center">
  <strong>Block short-form video feeds without breaking normal browsing.</strong>
</p>

<p align="center">
  <a href="https://github.com/Sappgulf/ShortStopper/releases/latest">Download ZIP</a> •
  <a href="#install">Install</a> •
  <a href="#features">Features</a> •
  <a href="#privacy">Privacy</a>
</p>

---

## What it does

ShortStopper blocks short-form video feeds across major platforms while keeping the rest of the site fully functional.

**Supported platforms:**
- YouTube Shorts
- Instagram Reels
- Facebook Reels
- TikTok
- Snapchat Spotlight
- Pinterest Watch

## Install

### Chrome (Recommended)

1. On the [latest release](https://github.com/Sappgulf/ShortStopper/releases/latest), download **ShortStopper-chrome.zip** from Assets (not the source ZIP).
2. Unzip the file into a folder you can keep, such as Documents/ShortStopper.
3. Open `chrome://extensions` in Chrome
4. Enable **Developer mode** (toggle in top right)
5. Click **Load unpacked**.
6. Select the extracted folder that contains `manifest.json`. Pin ShortStopper from the extensions menu to reach its pause and site controls.

> This is an unpacked Chrome release, not a Chrome Web Store listing. For an update, replace the files in the same unpacked folder and use **Reload** on its extension card. Then reload any site tabs that were already open.

### Build and verify from source

```sh
npm ci
npm run build
npm test
npm run check:build
bash scripts/package-chrome.sh
```

To run clean-browser tests against local copies of the supported routes, use `npx playwright install chromium` and `npm run test:browser`. No login or personal browser data is needed.

The package carries a generated, self-contained content script so Chrome does not need to load extension modules through the page. The build dependency is not part of the installed extension.

### Safari (macOS)

Safari conversion is a developer workflow, not a verified consumer installer. It requires Xcode and has not been verified as part of the Chrome release.

1. Run `scripts/package-safari-macos.sh`
2. Open the generated Xcode project at `dist/safari-macos/project/ShortStopperSafari/ShortStopperSafari.xcodeproj` if you want to sign/run it
3. Built outputs are written to `dist/safari-macos/`
   - `ShortStopperSafari-macOS-unsigned.zip`
   - `DerivedData/Build/Products/Release/ShortStopperSafari.app`

Optional bundle ID override:

`scripts/package-safari-macos.sh --bundle-id com.yourname.shortstopper`

## Features

### Core blocking
- **Smart route detection** — Blocks short-form feeds while allowing normal watch pages, search results, and profiles
- **Route-aware blocking** — Converts YouTube Shorts to ordinary watch pages, redirects blocked feeds, and offers a blocking dialog where redirecting is inappropriate
- **Per-site toggles** — Enable/disable blocking for each platform individually

### YouTube extras
- **Allowlist mode** — Block Shorts everywhere except channels you whitelist
- **Per-channel overrides** — Fine-grained control for specific channels

### Stats & insights
- **Local stats** — Track how many short-form items have been blocked
- **Optional ad/tracker blocking** — Basic ad blocker with permission-gated domains
- **Adblock insights** — See blocked request counts (domains only, no URLs stored)

## How it works

1. Content script monitors SPA navigation and URL changes
2. Routes are classified using a centralized policy
3. Short-form routes trigger a redirect to the site's home page
4. CSS rules hide Shorts shelves, links, and nav entries
5. Optional DNR rules provide strict redirect and ad blocking

## Privacy

**ShortStopper does not collect, transmit, or sell any data.**

- All settings stored locally in `chrome.storage.sync`
- All stats stored locally in `chrome.storage.local`
- No external network requests
- No analytics or tracking
- No accounts required

See [PRIVACY.md](PRIVACY.md) for details.

## Security

- Manifest V3 architecture
- Strict Content Security Policy
- Minimal permissions (only requested sites)
- Optional permissions for ad blocking (user must approve)
- All data validated before use

See [SECURITY.md](SECURITY.md) for details.

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting changes.

## License

MIT
