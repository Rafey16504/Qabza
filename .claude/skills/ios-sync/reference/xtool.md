# xtool for Qabza (Windows + iPhone, no Mac)

Researched 2026-11-14 from github.com/xtool-org/xtool (release 1.24.0, 2026-10-26) and its docs
(`Documentation/xtool.docc/`, site xtool.sh). Re-check the release notes when something breaks.

## What xtool is, and what it does for us

Open-source "cross-platform Xcode replacement" (Linux, WSL, macOS). Commands: `setup`, `auth`
(`login`/`logout`/`status`), `sdk`, `new`, `dev`, `ds` (Apple Developer Services), `devices`, `install`,
`uninstall`, `launch`. It builds **SwiftPM** apps only. It **cannot build React Native/Expo** (CocoaPods,
C++/Hermes; open feature requests #28 and #364, maintainer: "can be used to sign ... but not to build").

What we use: `xtool install <app/ipa>`. It unpacks the app, logs in, provisions (creates an App ID +
profile on the Apple ID), **re-signs** and installs over USB. So an unsigned .ipa from a cloud Mac works.

- It prefixes the bundle ID (e.g. `XTL-1234.com.qabza.app`) because free accounts can't share bundle IDs.
  The `qabza://` URL scheme is unaffected, so the OAuth redirect still works.
- Install only needs `xtool auth login`. The Swift toolchain, `Xcode.xip` and `xtool sdk` are only for
  building Swift apps; skip them.

## Free Apple ID limits (what can and can't run)

- Login mode **Password** ("works with any Apple ID but uses private APIs"); xtool's docs suggest a
  throwaway Apple ID to be cautious. Mode **API Key** needs the paid program.
- Apps expire **7 days** after signing → re-run `xtool install` with the same .ipa.
- Commonly reported free-account caps: 3 sideloaded apps active per device, 10 new App IDs per 7 days.
- Capabilities a free (personal) team can't sign: Push Notifications (`aps-environment`; the workflow
  deletes it, the app only uses local notifications), Sign in with Apple, iCloud, Associated Domains,
  App Groups (widgets sharing data), Apple Pay, Network Extensions. Some entitlements need special approval
  from Apple. xtool maps entitlements to capabilities one by one; unknown ones fail (file an xtool issue).
- HealthKit on a free team: unverified. Try it before promising it.

## Building the unsigned .ipa

Default (step 57): EAS, `npx eas-cli build -p ios --profile ios-unsigned` in `apps/mobile`. The custom build
`apps/mobile/.eas/build/ios-unsigned.yml` does the same as the workflow below (Release only, env from the EAS `preview`
environment) and attaches the .ipa to the build; `python scripts/eas_ios_download.py` fetches it. Fallback:
`.github/workflows/ios-unsigned.yml` (manual `workflow_dispatch`, input `configuration` Release|Debug):
checkout → Node 22 → `npm ci` → `npx expo prebuild --platform ios --clean` → strip `aps-environment` →
`xcodebuild ... -sdk iphoneos CODE_SIGNING_ALLOWED=NO` → zip `Payload/*.app` into
`Qabza-<config>-unsigned.ipa` → artifact `qabza-ios-unsigned` (kept 7 days).

- **Release** bundles the JS: runs anywhere, no Metro. Use this by default.
- **Debug** is the expo-dev-client: loads JS from Metro on the PC (`npx expo start --dev-client` in
  `apps/mobile`, phone and PC on the same Wi-Fi), so JS edits hot-reload without rebuilding.
- `EXPO_PUBLIC_*` values come from **repository variables** (public by design, so not secrets):
  `gh variable set EXPO_PUBLIC_SUPABASE_URL --body https://<ref>.supabase.co`, likewise
  `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_API_URL`.
  The user runs these (values from their `apps/mobile/.env`); never print or log the values.
- Private repo: macOS runners bill 10× against the free 3,000 monthly Actions minutes (one build ≈ 250-370), and a
  $0 Actions budget stops runs once they're used up. Build only for real iPhone checks. If the minutes run out and a
  build is needed, the owner may make the repo public for the build (Actions are free there), then private again.
- Build fails on Xcode version: add `sudo xcode-select -s /Applications/Xcode_<ver>.app` before prebuild
  (runner images list their Xcodes), or change `runs-on` to a newer `macos-*` image.

## One-time setup on Windows (WSL Ubuntu is already installed)

In Ubuntu (`wsl -d Ubuntu`):

```bash
sudo apt-get update && sudo apt-get install -y usbmuxd libimobiledevice-utils libfuse2 unzip zip   # xtool install shells out to unzip + zip
curl -fL "https://github.com/xtool-org/xtool/releases/latest/download/xtool-$(uname -m).AppImage" -o xtool
chmod +x xtool && sudo mv xtool /usr/local/bin/
xtool --help            # if FUSE errors: run as `xtool --appimage-extract-and-run --help`
xtool auth login        # choose 1: Password; Apple ID + password + 2FA code (sent only to Apple)
xtool auth status
```

### Getting the iPhone into WSL: option A, usbipd (xtool's documented way)

Windows PowerShell **as admin**: `winget install usbipd`, then with the iPhone plugged in and unlocked:

```powershell
usbipd list                          # find the Apple iPhone BUSID, e.g. 2-3
usbipd bind --busid 2-3              # once
usbipd attach --wsl --busid 2-3      # every time you plug in
```

In Ubuntu: `sudo usbmuxd -f &` (if not running), then `ideviceinfo -k DeviceName` and `xtool devices`.
While attached, the phone is gone from Windows/iTunes; `usbipd detach --busid 2-3` gives it back.

### Option B, iTunes / Apple Devices relay (if `AFCClient.Error.muxError`; the one this iPhone uses)

From xtool issue #19 (comment 2898986718). Apple's service on Windows (installed with iTunes or Apple Devices)
talks to the phone; WSL connects to its usbmuxd port 27015. PowerShell as admin, once:

```powershell
# By address range, not adapter name: the adapter-name rule stopped matching after a WSL update (3.0.5)
New-NetFirewallRule -DisplayName "WSL relay 27015" -Direction Inbound -Protocol TCP -LocalPort 27015 -RemoteAddress 192.168.64.0/20 -Action Allow
$myhost = (Get-NetIPAddress -InterfaceAlias "vEthernet (WSL*" -AddressFamily IPv4).IPAddress
netsh interface portproxy set v4tov4 listenport=27015 connectaddress=127.0.0.1 connectport=27015 listenaddress=$myhost
```

Each Ubuntu session: `export USBMUXD_SOCKET_ADDRESS="$(ip route list default | awk '{print $3}'):27015"`,
then `ideviceinfo` to check. (With WSL mirrored networking, `127.0.0.1:27015` may work without the proxy;
unverified.)

## On the iPhone

- First install: Settings > Privacy & Security > **Developer Mode** on (appears after the first sideload
  attempt; the phone restarts).
- After install: Settings > General > **VPN & Device Management** > the Apple ID > Trust. Needs internet once.
- "Unable to verify app" / app won't open after 7 days → re-install.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Waiting for device to be connected...` forever | phone unlocked + trusted; usbipd attached or relay env var set; `ideviceinfo` works first |
| `AFCClient.Error.muxError` | use option B |
| Hangs at `[Connecting] 100%`; then `Mux error (-8)`; `journalctl -u usbmuxd` shows `message was too large (65536 bytes, max = 65535)` | Ubuntu's usbmuxd 1.1.1 bug with this iPhone (2026-11-14): use option B (works) |
| `Executable "unzip"` / `"zip" is not found` | `sudo apt-get install -y unzip zip` |
| Provisioning/capability error | an entitlement a free team can't sign got into the app; strip it in the workflow |
| Auth error / `CERTIFICATE_VERIFY_FAILED` / `-80046` | update xtool (both fixed in past releases, issues #339, #378), `xtool auth logout` then login |
| Too many App IDs | wait out the 7-day window; xtool reuses the App ID for the same bundle ID |
| App opens to a white screen | Debug build without Metro reachable → use a Release build |
