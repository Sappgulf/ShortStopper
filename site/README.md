# ShortStopper site

Static product page. The root Vercel configuration deploys this directory.

- `index.html` and `styles.css` are written by hand.
- `app.js` is generated from `site-src/checker.js` by `npm run build`. It holds the extension's own route rules, so the link check on the page and the extension always agree.
- `bin/shortstopper.zip` is made by `bash scripts/package-chrome.sh`, which also writes the checksum file.
- The pictures show the extension's real pages with sample numbers. `store/scene.html` draws them.

Preview with `python3 -m http.server --directory site 8080`. Vercel sends `/download` to the ZIP; a plain local server doesn't.

For a new release, update the version in `index.html` (twice) and `manifest.json`, then run the packaging script.
