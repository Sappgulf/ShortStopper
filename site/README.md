# ShortStopper site

Static product page. The root Vercel configuration deploys this directory.

- The homepage exists once per language: `index.html`, `es.html`, `fr.html`, `de.html` and `pt-br.html`. `npm run build` makes them from `site-src/index.html` and the texts in `site-src/texts.json`, so edit those two. The version comes from the extension's `manifest.json`.
- `styles.css` is written by hand.
- `fixes.json` is the list that quick fixes read. Copies of the extension look at it once a day, so a repair is live as soon as it is deployed. `hide` takes selectors and `block` takes address beginnings, both per site: `{ "version": 1, "hide": { "youtube": ["ytd-example"] }, "block": { "tiktok": ["/new-feed"] } }`.
- `app.js` is generated from `site-src/checker.js` by `npm run build`. It holds the extension's own route rules, so the link check on the page and the extension always agree.
- `bin/shortstopper.zip` is made by `bash scripts/package-chrome.sh`, which also writes the checksum file.
- The pictures show the extension's real pages with sample numbers. `store/scene.html` draws them.

Preview with `python3 -m http.server --directory site 8080`. Vercel sends `/download` to the ZIP; a plain local server doesn't.

For a new release, update the version in both `manifest.json` files, then run `npm run build` and the packaging script.
