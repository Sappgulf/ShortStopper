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
  _locales
  adapters/chrome/service_worker.js
  adapters/chrome/storage.js
  adapters/chrome/optional_sites.js
  adapters/chrome/fixes.js
  adapters/chrome/generated/content.js
  adapters/chrome/no_shorts.css
  adapters/chrome/block-overlay.css
  adapters/chrome/ui
  adapters/chrome/popup
  adapters/chrome/options
  adapters/chrome/stats
  adapters/chrome/welcome
  platform
  policy/fixes.js
  policy/lock_policy.js
  policy/route_policy.js
  policy/settings_policy.js
  policy/shortform.js
  policy/shorts.js
  policy/time_policy.js
  runtime/channel.js
  storage
  ui/lock.js
  assets/fonts
  assets/icon16.png
  assets/icon32.png
  assets/icon48.png
  assets/icon128.png
)

# -X leaves out machine-specific file details, so the same files give the same list.
zip -q -X -r "$OUT_ZIP" "${FILES[@]}" -x "*.DS_Store"
CHECK="$(mktemp -d)"
trap 'rm -rf "$CHECK"' EXIT
unzip -q "$OUT_ZIP" -d "$CHECK"
node scripts/package-check.mjs "$CHECK" || { rm -f "$OUT_ZIP"; exit 1; }
echo "Created: $OUT_ZIP"

if [[ $STORE == 0 ]]; then
  mkdir -p "$ROOT/site/bin"
  cp "$OUT_ZIP" "$ROOT/site/bin/shortstopper.zip"
  rm -f "$ROOT"/site/checksums/*.txt
  (cd "$OUT_DIR" && shasum -a 256 ShortStopper-chrome.zip) > "$ROOT/site/checksums/ShortStopper-$VERSION-SHA256.txt"
  echo "Copied to: $ROOT/site/bin/shortstopper.zip"
fi
