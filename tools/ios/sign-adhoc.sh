#!/usr/bin/env bash
# Makes a signed ad-hoc .ipa that installs on the iPhones listed in the provisioning profile.
# Run after build-ios.sh. Needs these values (GitHub secrets in CI):
#   IOS_CERT_P12       base64 of the "Apple Distribution" certificate exported as .p12
#   IOS_CERT_PASSWORD  password chosen when exporting the .p12
#   IOS_PROFILE        base64 of the ad-hoc .mobileprovision for App ID org.cdflgmis.field.uat
#   IOS_TEAM_ID        10-character Apple Developer Team ID
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
B="$ROOT/build/ios"
W=$(mktemp -d)
KC="$W/sign.keychain-db"; KP=$(uuidgen)
echo "$IOS_CERT_P12" | base64 --decode > "$W/cert.p12"
echo "$IOS_PROFILE" | base64 --decode > "$W/profile.mobileprovision"
security create-keychain -p "$KP" "$KC"
security set-keychain-settings -lut 3600 "$KC"
security unlock-keychain -p "$KP" "$KC"
security import "$W/cert.p12" -P "$IOS_CERT_PASSWORD" -A -t cert -f pkcs12 -k "$KC"
security set-key-partition-list -S apple-tool:,apple: -k "$KP" "$KC" >/dev/null
security list-keychains -d user -s "$KC" $(security list-keychains -d user | tr -d '"')
security cms -D -i "$W/profile.mobileprovision" > "$W/profile.plist"
UUID=$(/usr/libexec/PlistBuddy -c 'Print :UUID' "$W/profile.plist")
PNAME=$(/usr/libexec/PlistBuddy -c 'Print :Name' "$W/profile.plist")
mkdir -p "$HOME/Library/MobileDevice/Provisioning Profiles"
cp "$W/profile.mobileprovision" "$HOME/Library/MobileDevice/Provisioning Profiles/$UUID.mobileprovision"

cd "$B/ios/App"
if [ -d App.xcworkspace ]; then P=(-workspace App.xcworkspace); else P=(-project App.xcodeproj); fi
xcodebuild "${P[@]}" -scheme App -configuration Release -destination 'generic/platform=iOS' \
  -archivePath "$W/App.xcarchive" -derivedDataPath "$B/dd-signed" \
  CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM="$IOS_TEAM_ID" CODE_SIGN_IDENTITY="Apple Distribution" \
  PROVISIONING_PROFILE_SPECIFIER="$PNAME" OTHER_CODE_SIGN_FLAGS="--keychain $KC" -quiet archive
cat > "$W/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>release-testing</string>
  <key>teamID</key><string>$IOS_TEAM_ID</string>
  <key>signingStyle</key><string>manual</string>
  <key>provisioningProfiles</key><dict><key>org.cdflgmis.field.uat</key><string>$PNAME</string></dict>
</dict></plist>
PLIST
xcodebuild -exportArchive -archivePath "$W/App.xcarchive" -exportOptionsPlist "$W/export.plist" -exportPath "$W/export"
cp "$W/export/"*.ipa "$ROOT/build/out/cdf-field-ios-adhoc.ipa"
security delete-keychain "$KC"
echo "Signed ad-hoc build: build/out/cdf-field-ios-adhoc.ipa"
