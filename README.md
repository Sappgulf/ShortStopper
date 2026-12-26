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

**Video posts it can hide while you scroll:** Reddit, X, LinkedIn, Threads and Tumblr, plus clips on Twitch. These start off, and Chrome asks for access when you switch one on.

## Install

### Chrome (Recommended)

1. Download [ShortStopper-chrome.zip](https://short-stopper.vercel.app/download).
2. Unzip the file into a folder you can keep, such as Documents/ShortStopper.
3. Open `chrome://extensions` in Chrome
4. Enable **Developer mode** (toggle in top right)
5. Click **Load unpacked**.
6. Select the extracted folder that contains `manifest.json`. A page opens where you pick how firm it should be: gentle, balanced or strict. Pin ShortStopper from the extensions menu to reach its pause and site controls.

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

GitHub runs all tests on every push to `main` and every pull request, and the live check every day. When a feed gets through, that check opens an issue.

The package carries a generated, self-contained content script, so Chrome does not need to load extension modules through the page.

### Edge, Firefox and Safari

The same code runs in other browsers. Only the manifest differs, and `scripts/manifests.mjs` writes it.

```sh
npm run package:browsers      # Edge and Firefox ZIPs, in dist/
bash scripts/safari.sh ios    # iPhone and iPad app, needs Xcode
bash scripts/safari.sh macos  # Mac app, needs Xcode
```

- **Edge** takes the Chrome package as it is. Open `edge://extensions`, turn on Developer mode and load the folder.
- **Firefox** 140 or later. Open `about:debugging`, choose This Firefox, then Load Temporary Add-on. It stays until Firefox closes. A lasting install needs Mozilla's signature. This build has not been run in Firefox yet.
- **Safari** 18 or later. The script builds an unsigned app for the simulator. For your own phone or the App Store, see [store/APP_STORE.md](store/APP_STORE.md). The app has been tried with TikTok in the iPhone and iPad simulators, not yet on a real device. The Mac build has only been compiled.

On a phone it covers websites in the browser. No extension can reach the YouTube, Instagram or TikTok apps.

## Features

### Setup
Gentle, Balanced or Strict sets everything in one tap. Every part can be changed later.

### Blocking
- **Feeds only.** Normal videos, search, profiles and messages stay open.
- **A useful way out.** A Short opens in YouTube's regular player. Other feeds send you to the site's home page. Where that page is a feed too, as on TikTok, a block screen offers search and messages instead.
- **Single videos.** Let the one a friend sent open, always or a few times a day. The next one is still stopped. Off by default.
- **Allowed creators.** Allow the short videos of YouTube channels and of Instagram and TikTok accounts you pick, or give a YouTube channel its own setting.
- **A quieter YouTube.** Hide the suggestions on the home page and at the end of a video, and turn autoplay off. Each has its own switch, off by default.
- **Quick fixes.** Off by default. Once a day, fetch a small list that repairs blocking when a site changes.

### Your rules
- **Pause** for 10 minutes, an hour or until tomorrow. Blocking comes back by itself.
- **Daily minutes.** A few minutes a day instead of none. The clock runs only while you watch, and then feeds are closed until tomorrow. A notice appears one minute before the end. With wind-down on, the minutes shrink each week.
- **Blocking hours** on the days and times you choose, for everything or for one site.
- **Hours without breaks** for the times you slip most. No pause and no daily minutes then. Stats finds those times and sets them with one button.
- **Ask me why first.** Pick a reason before a pause or a feed opens. Stats show what pulls you in.
- **Your own block screen.** Add a message with a link, and a list of better things to do.
- **Keyboard shortcuts** to open the popup, and to pause and start again.
- **Focus lock.** Take one calm breath, wait 30 seconds or type a sentence before you can loosen anything. It slows you down. It can't stop you from removing the extension.

### Ads
- **One switch, off by default.** It hides posts, results and banners that YouTube, Instagram, Facebook, Pinterest and TikTok search mark as ads.
- **YouTube video ads** play muted at high speed behind a cover, or jump to the end when that is safe.
- **Creators' own content stays**, such as merch, paid partnerships and sponsor reads.
- **No request blocking**, no filter lists and nothing downloaded. Ads a site doesn't label can still show.

### Stats
- A nine-day scoreboard, a streak without a break, week against week, and an estimate of time saved that you can adjust.
- Each short video or feed counts once. Links and posts that are only hidden don't count.
- Last week's recap, pennants for 7, 30, 100 and 365 days, and a picture of your scoreboard to share.

### Languages
English, Spanish, French, German and Brazilian Portuguese. Texts are in `_locales`. Corrections from native speakers are welcome.

## How it works

1. A content script notices when a site changes its address.
2. `policy/route_policy.js` decides what kind of page it is.
3. A feed is redirected or covered.
4. CSS rules hide links, rows and menu entries that lead to feeds.

## Privacy

**ShortStopper does not collect, transmit, or sell anything about you.**

- Settings stored in `chrome.storage.sync`, which Chrome copies between your browsers if Chrome Sync is on
- All stats stored locally in `chrome.storage.local`
- No network requests, unless you switch on quick fixes. That fetches one public file a day and sends nothing about you
- "Something slipped through?" opens a GitHub form that you send yourself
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
