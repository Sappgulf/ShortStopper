<p align="center">
  <img src="assets/logo.png" alt="ShortStopper" width="128" height="128">
</p>

<h1 align="center">ShortStopper</h1>

<p align="center">
  <strong>Keep the videos. Skip the feed.</strong>
</p>

<p align="center">
  <a href="https://short-stopper.vercel.app/download">Download ZIP</a> •
  <a href="#install">Install</a> •
  <a href="#features">Features</a> •
  <a href="#privacy">Privacy</a>
</p>

---

## What it does

ShortStopper is a Chrome extension that blocks short video feeds. The rest of each site keeps working.

**Feeds it blocks:** YouTube Shorts, Instagram Reels, TikTok, Facebook Reels, Snapchat Spotlight and Pinterest Watch.

**Video posts it can hide while you scroll:** Reddit, X, LinkedIn and Threads. These start off, and Chrome asks for access when you switch one on.

## Install

### Chrome (Recommended)

1. Download [ShortStopper-chrome.zip](https://short-stopper.vercel.app/download).
2. Unzip the file into a folder you can keep, such as Documents/ShortStopper.
3. Open `chrome://extensions` in Chrome
4. Enable **Developer mode** (toggle in top right)
5. Click **Load unpacked**.
6. Select the extracted folder that contains `manifest.json`. A page opens where you choose your sites. Pin ShortStopper from the extensions menu to reach its pause and site controls.

> This is an unpacked Chrome release, not a Chrome Web Store listing. For an update, replace the files in the same unpacked folder and use **Reload** on its extension card. Then reload any site tabs that were already open.

### Build and verify from source

```sh
npm ci
npm run build
npm test
npm run check:build
bash scripts/package-chrome.sh          # GitHub and download-site ZIP
bash scripts/package-chrome.sh --store  # Chrome Web Store ZIP
```

To run the browser tests, use `npx playwright install chromium` and `npm run test:browser`. They run the real extension against local copies of the sites, so no login is needed. `npm run check:live` opens the real sites, signed out.

GitHub runs all tests on every push to `main` and every pull request, and the live check once a week.

The package carries a generated, self-contained content script, so Chrome does not need to load extension modules through the page.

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

### Blocking
- **Feeds only.** Normal videos, search, profiles and messages stay open.
- **A useful way out.** A Short opens in YouTube's regular player. Other feeds send you to the site's home page. Where that page is a feed too, as on TikTok, a block screen offers search and messages instead.
- **Single videos.** Let the one a friend sent open, always or a few times a day. The next one is still stopped. Off by default.
- **YouTube channels.** Allow the Shorts of channels you pick, or give a channel its own setting.

### Your rules
- **Pause** for 10 minutes, an hour or until tomorrow. Blocking comes back by itself.
- **Blocking hours** on the days and times you choose.
- **Focus lock.** Wait 30 seconds or type a sentence before you can loosen anything. It slows you down. It can't stop you from removing the extension.

### Ads
- **One switch, off by default.** It hides posts, results and banners that YouTube, Instagram, Facebook, Pinterest and TikTok search mark as ads.
- **YouTube video ads** play muted at high speed behind a cover, or jump to the end when that is safe.
- **Creators' own content stays**, such as merch, paid partnerships and sponsor reads.
- **No request blocking**, no filter lists and nothing downloaded. Ads a site doesn't label can still show.

### Stats
- A nine-day scoreboard, a streak without a break, week against week, and an estimate of time saved that you can adjust.
- Each short video or feed counts once. Links and posts that are only hidden don't count.

### Languages
English, Spanish, French, German and Brazilian Portuguese. Texts are in `_locales`. Corrections from native speakers are welcome.

## How it works

1. A content script notices when a site changes its address.
2. `policy/route_policy.js` decides what kind of page it is.
3. A feed is redirected or covered.
4. CSS rules hide links, rows and menu entries that lead to feeds.

## Privacy

**ShortStopper does not collect, transmit, or sell any data.**

- Settings stored in `chrome.storage.sync`, which Chrome copies between your browsers if Chrome Sync is on
- All stats stored locally in `chrome.storage.local`
- No external network requests
- No analytics or tracking
- No accounts required

See [PRIVACY.md](PRIVACY.md) for details.

## Security

- Manifest V3 architecture
- Strict Content Security Policy
- Minimal permissions (only requested sites)
- All data validated before use

See [SECURITY.md](SECURITY.md) for details.

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting changes.

## License

MIT
