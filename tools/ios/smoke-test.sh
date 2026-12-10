#!/usr/bin/env bash
# Installs the simulator build on an iPhone simulator, opens it and checks it is still running
# after 20 seconds. Saves a screenshot to build/out/ios-simulator.png.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
T=$(mktemp -d)
unzip -q "$ROOT/build/out/cdf-field-ios-simulator.zip" -d "$T"
UDID=$(xcrun simctl list devices available -j | python3 -c 'import json,sys; d=json.load(sys.stdin)["devices"]; print(next(x["udid"] for k,v in d.items() if "iOS" in k for x in v if x["name"].startswith("iPhone")))')
xcrun simctl boot "$UDID" || true
xcrun simctl bootstatus "$UDID" -b
xcrun simctl install "$UDID" "$T/App.app"
xcrun simctl privacy "$UDID" grant location org.cdflgmis.field.uat || true
xcrun simctl launch "$UDID" org.cdflgmis.field.uat
sleep 20
xcrun simctl spawn "$UDID" launchctl list | grep -q org.cdflgmis.field.uat || { echo "App is not running after 20 s"; exit 1; }
xcrun simctl io "$UDID" screenshot "$ROOT/build/out/ios-simulator.png"
echo "Smoke test passed: app launched and kept running on $UDID"
