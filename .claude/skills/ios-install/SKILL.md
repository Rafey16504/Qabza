---
name: ios-install
description: Give the exact steps to get Qabza onto the user's iPhone from Windows (xtool in WSL, free Apple ID): first-time setup, installing the latest or an older build, and re-signing when the 7-day signature runs out. Checks what's already done and lists only the steps left. Only runs when the user invokes /ios-install; never trigger it on your own.
disable-model-invocation: true
---

# iOS install

Install only. This skill doesn't check iOS parity or Apple's rules (that's `/ios-sync`) and doesn't change app code.
Background, one-time setup details and troubleshooting: [../ios-sync/reference/xtool.md](../ios-sync/reference/xtool.md).

```
GitHub Actions (macOS) --> unsigned .ipa --> .ios-build/ on the PC --> xtool (WSL) signs + installs --> iPhone (7 days)
```

Claude never runs git commands that change anything (CLAUDE.md rule 3), and never runs `sudo` or admin
PowerShell for the user: hand those over as commands. The user's Apple ID and password are typed only into
`xtool auth login`; never ask for them or log them.

## 1. Check the current state (run these, don't ask)

- Builds: `gh run list --workflow ios-unsigned.yml --limit 5 --json databaseId,headSha,status,conclusion,createdAt`
  (artifacts are deleted 7 days after the run).
- Code: `git rev-parse HEAD`, `git log origin/main -1 --format=%H`, `git status --short`
  (CI builds what's pushed, not the working tree).
- Local .ipa: `Get-ChildItem .ios-build` and `.ios-build/last-install.txt` (date, run id, commit of the last install).
- xtool: `wsl -d Ubuntu -- bash -lc "command -v xtool && xtool auth status && command -v unzip zip"`
  (the login token's expiry is in the status).
- Relay (the way that works for this iPhone, see "Why the relay" below):
  `wsl -d Ubuntu -- ip route list default` (host IP, e.g. `192.168.64.1`) must match `listenaddress` in
  `netsh interface portproxy show v4tov4`; `Get-NetTCPConnection -LocalPort 27015 -State Listen` shows Apple's
  service is listening (while iTunes or Apple Devices is open). End-to-end from WSL (write it as a script file;
  inline `bash -lc` mangles `/dev/tcp`): `timeout 5 bash -c '</dev/tcp/<host IP>/27015' && echo open`, then
  `USBMUXD_SOCKET_ADDRESS=<host IP>:27015 idevice_id -l` prints the phone's UDID once it's plugged in and unlocked.
  Port closed from WSL while `Test-NetConnection <host IP> -Port 27015` passes on Windows = firewall (errors table).
- Hosted DB: `npx supabase migration list --linked`. Any local migration with no remote means the app on the phone
  may call RPCs the hosted project doesn't have; the user runs `npx supabase db push`.

Then pick the case below and give **only the steps still needed**, numbered, with full commands.

## 2. Cases

### A. From scratch (no xtool, no login, or a new PC)

1. In Ubuntu (`wsl -d Ubuntu`):
   ```bash
   sudo apt-get update && sudo apt-get install -y usbmuxd libimobiledevice-utils libfuse2 unzip zip
   curl -fL "https://github.com/xtool-org/xtool/releases/latest/download/xtool-$(uname -m).AppImage" -o xtool
   chmod +x xtool && sudo mv xtool /usr/local/bin/
   xtool auth login     # 1: Password, then the Apple ID email, password, and the 6-digit code on the iPhone
   ```
   Any Apple ID works, including the one on the phone. Log in once; the token lasts about a year.
2. Repo variables (once per repo): `gh variable list` should show `EXPO_PUBLIC_SUPABASE_URL`,
   `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (`EXPO_PUBLIC_API_URL` is optional
   until the server is hosted). Missing ones: `gh variable set <NAME> --body <value from apps/mobile/.env>`
   (the user runs it; never print the values).
3. Relay setup (admin PowerShell, once; redo the `portproxy` line, and the firewall range if it no longer covers it, when the host IP from the checks changes):
   ```powershell
   New-NetFirewallRule -DisplayName "WSL relay 27015" -Direction Inbound -Protocol TCP -LocalPort 27015 -RemoteAddress 192.168.64.0/20 -Action Allow
   netsh interface portproxy set v4tov4 listenport=27015 connectaddress=127.0.0.1 connectport=27015 listenaddress=<host IP>
   ```
4. Then case B.

### B. Install the latest code (new build)

1. Push first (user runs git) if `HEAD` isn't on `origin/main` or the app has uncommitted changes.
2. Build (20-30 min; macOS minutes bill 10x on a private repo):
   ```
   gh workflow run ios-unsigned.yml -f configuration=Release
   gh run watch $(gh run list --workflow ios-unsigned.yml --limit 1 --json databaseId -q '.[0].databaseId')
   ```
   Another branch: add `--ref <branch>` (the branch must contain `.github/workflows/ios-unsigned.yml`).
3. Download: `gh run download <run id> -n qabza-ios-unsigned -D .ios-build` . gh refuses to overwrite,
   so first rename the old one to `Qabza-<short sha of its commit>.ipa` (Claude can do this; it's in `.ios-build/`).
4. Then "Install" below.

### C. Refresh the 7-day signature (same code)

The free Apple ID's profile lasts 7 days; after that iOS won't open the app. No rebuild: re-sign the same .ipa
with "Install" below. Re-installing keeps the app's data and the Qabza sign-in. If `.ios-build/` has no .ipa
and the last run's artifact is older than 7 days, it's gone: do case B (the same commit builds the same app).

### D. Install an older build

- Run under 7 days old: `gh run download <that run id> -n qabza-ios-unsigned -D .ios-build/<run id>`, then
  "Install" with that path.
- Older commit: artifacts are gone, so build it. The user makes a branch at that commit and pushes it
  (`git branch ios/<short sha> <sha>` + `git push -u origin ios/<short sha>`), then case B step 2 with
  `--ref ios/<short sha>` (the workflow file must exist at that commit: it was added in `c1fd6bce`).
- An older build talks to the same hosted database, which only moves forward; old app code against newer
  migrations usually works but isn't guaranteed.

### Install (every case)

1. Open **Apple Devices** or **iTunes** (Microsoft Store apps; either runs Apple's service on port 27015), plug
   the iPhone in, unlock it, tap **Trust** if asked. Keep the app open. The relay check (`idevice_id -l`) is the
   real test: the app's window may not show the phone even when the relay works. If the phone was attached to WSL
   with usbipd, first `usbipd detach --busid <busid>` (admin PowerShell), or Windows can't see it.
2. Install through the relay (use the host IP from the checks):
   ```
   wsl -d Ubuntu -- bash -lc 'export USBMUXD_SOCKET_ADDRESS=<host IP>:27015; ideviceinfo -k DeviceName && xtool install /mnt/d/Developer/Qabza/.ios-build/Qabza-Release-unsigned.ipa'
   ```
   Keep the phone unlocked until it finishes.
3. First install on this phone only: Settings > Privacy & Security > **Developer Mode** on > Restart > Turn On
   (it appears after the first sideload attempt; if missing, try opening Qabza once, or run step 2 again).
4. If Qabza won't open: Settings > General > **VPN & Device Management** > the Apple ID > **Trust**.
5. Once the user confirms it opens, write `.ios-build/last-install.txt` (gitignored):
   `installed: YYYY-MM-DD`, `expires: +7 days`, `run: <run id>`, `commit: <headSha>`.

## Why the relay, not usbipd

Ubuntu's usbmuxd 1.1.1 sends a 65,536-byte USB packet this iPhone rejects (`journalctl -u usbmuxd`:
`asyncReadComplete, message was too large (65536 bytes, max = 65535)`), so with usbipd `xtool install` hangs at
`[Connecting] 100%` and `ideviceinfo` then fails with `Mux error (-8)`. The relay sends the data through Apple's
own service in iTunes. usbipd is still fine for `ideviceinfo` checks.

## Errors seen so far

| Output | Fix |
|---|---|
| `Executable "unzip"` / `"zip" is not found` | `wsl -d Ubuntu -- sudo apt-get install -y unzip zip` |
| `usbipd` not recognized | open a new admin PowerShell (old windows keep the old PATH) |
| Hangs at `[Connecting] 100%`, `Mux error (-8)` | use the relay (Install step 1-2) |
| `ideviceinfo` fails through the relay | iTunes closed or the phone isn't showing in it; host IP changed (redo `portproxy`) |
| `Waiting for device to be connected...` forever | phone locked or not trusted; relay env var not set |
| `Unable to retrieve device list` / port closed from WSL (Windows reaches it) | the old adapter-name firewall rule stopped matching (seen after WSL 3.0.5): admin `New-NetFirewallRule -DisplayName "WSL relay 27015" -Direction Inbound -Protocol TCP -LocalPort 27015 -RemoteAddress 192.168.64.0/20 -Action Allow` + `Restart-Service iphlpsvc` (in place since 2026-11-22) |
| `409 ... no current IOS devices on this team` at Provisioning | Apple still registering the phone: run `xtool install` again |
| `gh run download`: `openat Qabza-Release-unsigned.ipa: file exists` | gh won't overwrite: rename the old one (`Qabza-<short sha>.ipa`) and download again |

End with one line: "iPhone: <installed run/commit> · expires <date> · next: <rebuild / refresh / nothing>."
