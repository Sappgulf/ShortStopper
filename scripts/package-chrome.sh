#!/usr/bin/env bash
# Builds the Chrome package from only the files the extension loads.
#   package-chrome.sh           ZIP for GitHub and the download site
#   package-chrome.sh --store   ZIP for the Chrome Web Store (site untouched)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="$ROOT/dist"
VERSION="$(node -p "require('$ROOT/manifest.json').version")"
STORE=0
[[ "${1:-}" == "--store" ]] && STORE=1

if [[ $STORE == 1 ]]; then OUT_ZIP="$OUT_DIR/ShortStopper-$VERSION-store.zip"
else OUT_ZIP="$OUT_DIR/ShortStopper-chrome.zip"; fi

mkdir -p "$OUT_DIR"
rm -f "$OUT_ZIP"
cd "$ROOT"

FILES=(
  manifest.json
  adapters/chrome/service_worker.js
  adapters/chrome/storage.js
  adapters/chrome/generated/content.js
  adapters/chrome/no_shorts.css
  adapters/chrome/block-overlay.css
  adapters/chrome/popup/popup.html
  adapters/chrome/popup/popup.css
  adapters/chrome/popup/popup.js
  adapters/chrome/options/options.html
  adapters/chrome/options/options.css
  adapters/chrome/options/options.js
  adapters/chrome/stats/stats.html
  adapters/chrome/stats/stats.css
  adapters/chrome/stats/stats.js
  platform/chrome.js
  platform/messages.js
  policy/shortform.js
  policy/shorts.js
  storage/settings.js
  storage/stats.js
  assets/icon16.png
  assets/icon32.png
  assets/icon48.png
  assets/icon128.png
)

# -X leaves out machine-specific file details, so the same files give the same list.
zip -q -X "$OUT_ZIP" "${FILES[@]}"
echo "Created: $OUT_ZIP"

if [[ $STORE == 0 ]]; then
  mkdir -p "$ROOT/site/bin"
  cp "$OUT_ZIP" "$ROOT/site/bin/shortstopper.zip"
  echo "Copied to: $ROOT/site/bin/shortstopper.zip"
fi
