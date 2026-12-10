# CDF Field app on iPhone

## What works today, with no Apple account: install from Safari

1. On the iPhone, open https://ekbn79.github.io/CDF-MIS/mobile.html in **Safari**.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Open **CDF Field** from the home screen once while online. After that it works offline.

This is the same app as the Android APK: simulated data, scan a paper form, geofenced inspections.

## The native iPhone app (built in GitHub Actions)

Every update to the repository builds the iPhone app on a Mac in GitHub Actions (workflow
"Build iOS field app"). The run's `cdf-field-ios` download holds:

| File | What it is | Who can use it |
|---|---|---|
| `cdf-field-ios-simulator.zip` | App for the iOS Simulator | Anyone with a Mac and Xcode: unzip and drag `App.app` onto a running Simulator |
| `cdf-field-ios-unsigned.ipa` | iPhone build without a signature | Nobody yet: an iPhone refuses unsigned apps. It must be signed first |
| `cdf-field-ios-adhoc.ipa` | Signed build for registered test iPhones | Appears once the signing secrets below are set |
| `ios-simulator.png` | Screenshot from the automatic launch test | Proof the build opens |

Apple only lets an app onto a real iPhone if it is signed with a paid developer account.
There is no "allow unknown sources" switch on iPhone as there is on Android.

## What you need to provide for real iPhones

1. **Apple Developer Program membership**, USD 99 a year: https://developer.apple.com/programs/enroll/
   Enrol as an organisation (council, ministry or company) if the app will carry that name. That needs a
   D-U-N-S number, which is free but can take a few weeks. An individual membership is faster for a pilot.
2. **Team ID**: Developer account > Membership details (10 characters).
3. **App ID**: Certificates, Identifiers & Profiles > Identifiers > add `org.cdflgmis.field.uat`
   (or tell us the ID you prefer).
4. **Apple Distribution certificate**, exported from Keychain Access as a `.p12` file with a password.
5. Pick one way to get the app onto phones:
   - **TestFlight (recommended)**: up to 10,000 testers, who install Apple's TestFlight app and accept
     an email invite. No device IDs needed. Each build gets a short Apple review for external testers.
     Needs an App Store Connect record for the app and an App Store Connect API key for uploads.
   - **Ad hoc**: up to 100 iPhones per year, registered by their **UDID**. Collect each tester's UDID
     (connect the iPhone to a Mac, open Finder, click the serial number until UDID shows), register them
     under Devices, then create an **Ad Hoc provisioning profile** for the App ID with those devices.
   - **Apple Business Manager / enterprise distribution**: for a later government rollout through device
     management (MDM). Not needed for UAT.

## Turning on signed builds

Add these repository secrets (Settings > Secrets and variables > Actions):

| Secret | Value |
|---|---|
| `IOS_CERT_P12` | the `.p12` file, base64 encoded (`base64 -i cert.p12 \| pbcopy` on a Mac) |
| `IOS_CERT_PASSWORD` | the `.p12` password |
| `IOS_PROFILE` | the `.mobileprovision` file, base64 encoded |
| `IOS_TEAM_ID` | the Team ID |

The next build then also produces `cdf-field-ios-adhoc.ipa`. Testers install it from a link (for
example with Apple Configurator, Diawi or an MDM). The TestFlight upload step will be added once the
App Store Connect record and API key exist. Keep certificates and keys out of the repository and out of chat.
