# ShortStopper site

Static product page deployed from this directory by the root Vercel configuration.

Preview with `python3 -m http.server --directory site 8080`. Vercel redirects `/download` to `/bin/shortstopper.zip`; in a plain local server, open the ZIP path directly. The install guide and release notes do not depend on JavaScript. The only script copies Chrome’s extensions address when the clipboard API is available.

When publishing a new release, update the version and release links in `index.html` and `manifest.json`, and use the root packaging script to refresh the ZIP.
