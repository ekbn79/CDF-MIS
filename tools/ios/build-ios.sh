#!/usr/bin/env bash
# Builds the CDF-LGMIS field app for iPhone (Capacitor). The web files are bundled inside the app,
# so it runs fully offline in local mode with simulated data. Runs on macOS with Xcode 16+ and Node 20+.
# Outputs in build/out/:
#   cdf-field-ios-simulator.zip  App for the iOS Simulator on a Mac (no Apple account needed)
#   cdf-field-ios-unsigned.ipa   Device build WITHOUT a signature: it must be signed before an iPhone accepts it
# Usage: tools/ios/build-ios.sh [buildNumber] [versionName]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BUILD="${1:-1}"
VNAME="${2:-1.0.$BUILD}"
B="$ROOT/build/ios"
OUT="$ROOT/build/out"
rm -rf "$B" && mkdir -p "$B/www" "$OUT"

# 1. Web bundle in local mode; the app opens on the mobile field app.
cp -r "$ROOT/mobile.html" "$ROOT/ussd.html" "$ROOT/manifest.webmanifest" "$ROOT/assets" "$B/www/"
cp "$ROOT/index.html" "$B/www/web.html"
perl -pi -e 's/mode: "auto"/mode: "local"/' "$B/www/assets/js/config.js"
cat > "$B/www/index.html" <<'HTML'
<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<script>location.replace('mobile.html');</script></head><body></body></html>
HTML

# 2. Capacitor iOS project (Swift Package Manager, no CocoaPods)
cd "$B"
cat > package.json <<JSON
{ "name": "cdf-field-app", "version": "$VNAME", "private": true }
JSON
npm install --no-audit --no-fund @capacitor/core@7 @capacitor/cli@7 @capacitor/ios@7 >/dev/null
cat > capacitor.config.json <<'JSON'
{ "appId": "org.cdflgmis.field.uat", "appName": "CDF Field (UAT)", "webDir": "www",
  "ios": { "contentInset": "always" } }
JSON
npx cap add ios --packagemanager SPM
npx cap sync ios

# 3. Permission texts (camera to scan forms, location for geofenced inspections), version and icon.
PL="ios/App/App/Info.plist"
PB=/usr/libexec/PlistBuddy
$PB -c "Add :NSCameraUsageDescription string 'The camera is used to scan paper CDF forms and photograph project sites.'" "$PL"
$PB -c "Add :NSPhotoLibraryUsageDescription string 'Photos you choose are attached to inspections and records.'" "$PL"
$PB -c "Add :NSLocationWhenInUseUsageDescription string 'Your location confirms that an inspection is done at the project site.'" "$PL"
$PB -c "Set :CFBundleShortVersionString $VNAME" "$PL" 2>/dev/null || $PB -c "Add :CFBundleShortVersionString string $VNAME" "$PL"
$PB -c "Set :CFBundleVersion $BUILD" "$PL" 2>/dev/null || $PB -c "Add :CFBundleVersion string $BUILD" "$PL"
perl -pi -e "s/MARKETING_VERSION = [^;]+;/MARKETING_VERSION = $VNAME;/g; s/CURRENT_PROJECT_VERSION = [^;]+;/CURRENT_PROJECT_VERSION = $BUILD;/g" ios/App/App.xcodeproj/project.pbxproj
ICON=$(ls ios/App/App/Assets.xcassets/AppIcon.appiconset/*.png | head -1)
# App icons must have no transparency: flatten onto the app's background colour at 1024 px.
sips -s format jpeg "$ROOT/assets/img/icon-512.png" --out "$B/icon.jpg" >/dev/null
sips -z 1024 1024 -s format png "$B/icon.jpg" --out "$ICON" >/dev/null

# 4. Build
cd ios/App
if [ -d App.xcworkspace ]; then P=(-workspace App.xcworkspace); else P=(-project App.xcodeproj); fi
xcodebuild "${P[@]}" -scheme App -configuration Debug -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath "$B/dd" \
  CODE_SIGNING_ALLOWED=NO -quiet build
xcodebuild "${P[@]}" -scheme App -configuration Release -sdk iphoneos \
  -destination 'generic/platform=iOS' -derivedDataPath "$B/dd" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" -quiet build

SIM="$B/dd/Build/Products/Debug-iphonesimulator/App.app"
DEV="$B/dd/Build/Products/Release-iphoneos/App.app"
(cd "$(dirname "$SIM")" && rm -f "$OUT/cdf-field-ios-simulator.zip" && zip -qr "$OUT/cdf-field-ios-simulator.zip" App.app)
rm -rf "$B/Payload" && mkdir "$B/Payload" && cp -R "$DEV" "$B/Payload/"
(cd "$B" && rm -f "$OUT/cdf-field-ios-unsigned.ipa" && zip -qr "$OUT/cdf-field-ios-unsigned.ipa" Payload)
echo "Built $OUT/cdf-field-ios-simulator.zip and $OUT/cdf-field-ios-unsigned.ipa ($VNAME, build $BUILD)"
