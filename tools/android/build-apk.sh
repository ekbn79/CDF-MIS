#!/usr/bin/env bash
# Builds the CDF-LGMIS field app as an Android APK (Capacitor). The web files are bundled inside
# the APK, so the app runs fully offline in local mode with simulated data.
# Needs Node 20+, JDK 21 and an Android SDK (ANDROID_HOME). GitHub's ubuntu runners have all three.
# Usage: tools/android/build-apk.sh [versionCode] [versionName]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
HERE="$ROOT/tools/android"
VCODE="${1:-1}"
VNAME="${2:-1.0.$VCODE}"
B="$ROOT/build/android"
rm -rf "$B" && mkdir -p "$B/www"

# 1. Web bundle in local mode; the app opens on the mobile field app.
cp -r "$ROOT/mobile.html" "$ROOT/ussd.html" "$ROOT/manifest.webmanifest" "$ROOT/assets" "$B/www/"
cp "$ROOT/index.html" "$B/www/web.html"
sed -i 's/mode: "auto"/mode: "local"/' "$B/www/assets/js/config.js"
cat > "$B/www/index.html" <<'HTML'
<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script>location.replace('mobile.html');</script></head><body></body></html>
HTML

# 2. Capacitor project
cd "$B"
cat > package.json <<JSON
{ "name": "cdf-field-app", "version": "$VNAME", "private": true }
JSON
npm install --no-audit --no-fund @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7 >/dev/null
cat > capacitor.config.json <<'JSON'
{ "appId": "org.cdflgmis.field.uat", "appName": "CDF Field (UAT)", "webDir": "www",
  "android": { "allowMixedContent": false } }
JSON
npx cap add android >/dev/null
npx cap sync android >/dev/null

# 3. Permissions for camera (scan a form), location (geofenced inspections) and the icon.
MAN="android/app/src/main/AndroidManifest.xml"
sed -i 's#<uses-permission android:name="android.permission.INTERNET" />#<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.CAMERA" />\n    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />\n    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n    <uses-feature android:name="android.hardware.location.gps" android:required="false" />#' "$MAN"
grep -q 'permission.CAMERA' "$MAN"
for d in android/app/src/main/res/mipmap-*; do
  for f in ic_launcher.png ic_launcher_round.png ic_launcher_foreground.png; do
    [ -f "$d/$f" ] && cp "$ROOT/assets/img/icon-192.png" "$d/$f"
  done
done
rm -f android/app/src/main/res/mipmap-anydpi-v26/ic_launcher*.xml
sed -i "s/versionCode 1$/versionCode $VCODE/; s/versionName \"1.0\"$/versionName \"$VNAME\"/" android/app/build.gradle

# 4. Sign with the shared UAT debug key so each new build installs over the last one.
mkdir -p "$HOME/.android"
cp "$HERE/uat-debug.keystore" "$HOME/.android/debug.keystore"
cd android && ./gradlew --no-daemon -q assembleDebug
mkdir -p "$ROOT/build/out"
cp app/build/outputs/apk/debug/app-debug.apk "$ROOT/build/out/cdf-field-uat.apk"
echo "Built $ROOT/build/out/cdf-field-uat.apk ($VNAME, code $VCODE)"
