#!/usr/bin/env bash
# Makes the Safari app for iPhone and iPad, or for the Mac, and builds it.
#   scripts/safari.sh [ios|macos] [--open]
# It builds unsigned. For your own phone or the App Store, put your ten-character
# team ID in front, and Xcode signs with it:
#   SHORTSTOPPER_TEAM=ABCDE12345 scripts/safari.sh ios --open
# store/APP_STORE.md has the rest of the steps.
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
  # The page may read the fonts in its stylesheet.
  sed -i '' "s/default-src 'self'/default-src 'self'; font-src data:/" "$APP/Resources/Base.lproj/Main.html"
  cp "$ROOT/adapters/safari/ViewController.swift" "$APP/ViewController.swift"
  # What App Store Connect would ask for with every upload.
  PLIST="$APP/Info.plist"
  /usr/libexec/PlistBuddy -c "Add :ITSAppUsesNonExemptEncryption bool false" \
    -c "Add :LSApplicationCategoryType string public.app-category.productivity" \
    -c "Add :CFBundleLocalizations array" \
    -c "Add :CFBundleLocalizations: string en" -c "Add :CFBundleLocalizations: string es" -c "Add :CFBundleLocalizations: string fr" \
    -c "Add :CFBundleLocalizations: string de" -c "Add :CFBundleLocalizations: string pt-BR" "$PLIST"
  cp "$ROOT/store/mark.png" "$APP/Resources/Icon.png"
fi
find "$APP" -name 'universal-icon-1024@1x.png' -exec cp "$ROOT/adapters/safari/AppIcon.png" {} \;

# Older and newer versions of Xcode name this file differently.
PROJECT="$(find "$OUT/ShortStopper/ShortStopper.xcodeproj" -maxdepth 1 \( -name project.pbxproj -o -name project.xcproj \) | head -1)"
EDITS=(-e "s/(MARKETING_VERSION\"?( =|:) \"?)1\.0/\\1$VERSION/")
# The extension's manifest asks for Safari 18.
[[ "$PLATFORM" == ios ]] && EDITS+=(-e "s/(IPHONEOS_DEPLOYMENT_TARGET\"?( =|:) \"?)1[0-7]\.[0-9]/\\118.0/")
if [[ -n "${SHORTSTOPPER_TEAM:-}" ]]; then
  [[ "$SHORTSTOPPER_TEAM" =~ ^[A-Z0-9]{10}$ ]] || { echo "SHORTSTOPPER_TEAM must be the ten-character team ID" >&2; exit 1; }
  if [[ "$PROJECT" == *.xcproj ]]; then
    EDITS+=(-e "s/^( *)(\"MARKETING_VERSION\".*)/\\1\"DEVELOPMENT_TEAM\": \"$SHORTSTOPPER_TEAM\",\\n\\1\\2/")
  else
    EDITS+=(-e "s/^(\t*)(MARKETING_VERSION.*)/\\1DEVELOPMENT_TEAM = $SHORTSTOPPER_TEAM;\\n\\1\\2/")
  fi
fi
sed -E -i '' "${EDITS[@]}" "$PROJECT"

xcodebuild -quiet -project "$OUT/ShortStopper/ShortStopper.xcodeproj" -scheme ShortStopper -configuration Release \
  -destination "$DESTINATION" -derivedDataPath "$OUT/build" MARKETING_VERSION="$VERSION" \
  CODE_SIGNING_ALLOWED=NO build
echo "Built: $(find "$OUT/build/Build/Products" -maxdepth 2 -name ShortStopper.app)"
[[ "${2:-}" == --open ]] && open "$OUT/ShortStopper/ShortStopper.xcodeproj" || true
