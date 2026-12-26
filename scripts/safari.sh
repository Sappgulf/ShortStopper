#!/usr/bin/env bash
# Makes the Safari app for iPhone and iPad, or for the Mac, and builds it.
#   scripts/safari.sh [ios|macos] [--open]
# It builds unsigned. To put it on your own phone or in the App Store, open the
# project in Xcode and choose your team under Signing & Capabilities.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PLATFORM="${1:-ios}"
case "$PLATFORM" in
  ios) FLAG=--ios-only; DESTINATION="generic/platform=iOS Simulator" ;;
  macos) FLAG=--macos-only; DESTINATION="generic/platform=macOS" ;;
  *) echo "Usage: scripts/safari.sh [ios|macos] [--open]" >&2; exit 1 ;;
esac
OUT="$ROOT/dist/safari-$PLATFORM"
VERSION="$(node -p "require('$ROOT/manifest.json').version")"

node "$ROOT/scripts/package-browsers.mjs"
rm -rf "$OUT"
xcrun safari-web-extension-converter "$ROOT/dist/safari" --project-location "$OUT" \
  --app-name ShortStopper --bundle-identifier app.vercel.short-stopper.ShortStopper \
  --swift "$FLAG" --copy-resources --no-open --no-prompt --force

APP="$OUT/ShortStopper/ShortStopper"
if [[ "$PLATFORM" == ios ]]; then
  cp "$ROOT/adapters/safari/Main.html" "$APP/Resources/Base.lproj/Main.html"
  # The project copies only the files it already lists, so the fonts go inside the stylesheet.
  node -e '
    const fs = require("fs"), [from, root, to] = process.argv.slice(1);
    const font = (name) => "data:font/woff2;base64," + fs.readFileSync(`${root}/assets/fonts/${name}`, "base64");
    fs.writeFileSync(to, fs.readFileSync(from, "utf8").replace(/url\("(\w+\.woff2)"\)/g, (_, name) => `url("${font(name)}")`));
  ' "$ROOT/adapters/safari/Style.css" "$ROOT" "$APP/Resources/Style.css"
  # The page may be taller than a small phone, and may read the fonts in its stylesheet.
  sed -i '' "s/scrollView.isScrollEnabled = false/scrollView.contentInsetAdjustmentBehavior = .never/" "$APP/ViewController.swift"
  sed -i '' "s/default-src 'self'/default-src 'self'; font-src data:/" "$APP/Resources/Base.lproj/Main.html"
  cp "$ROOT/store/mark.png" "$APP/Resources/Icon.png"
fi
find "$APP" -name 'universal-icon-1024@1x.png' -exec cp "$ROOT/adapters/safari/AppIcon.png" {} \;

xcodebuild -quiet -project "$OUT/ShortStopper/ShortStopper.xcodeproj" -scheme ShortStopper -configuration Release \
  -destination "$DESTINATION" -derivedDataPath "$OUT/build" MARKETING_VERSION="$VERSION" \
  CODE_SIGNING_ALLOWED=NO build
echo "Built: $(find "$OUT/build/Build/Products" -maxdepth 2 -name ShortStopper.app)"
[[ "${2:-}" == --open ]] && open "$OUT/ShortStopper/ShortStopper.xcodeproj" || true
