Sweepy finds what Claude Code, Codex, Cursor and your dev tools leave behind (caches, old chats, models, Docker data, forgotten servers, risky add-ons) and cleans only what you pick.

## What's new in 0.1.1

- **Mac: signed and notarized by Apple.** Sweepy opens with a normal double-click, no "Open Anyway" step. Full Disk Access now stays granted across updates (grant it once more after this update).
- **Linux: new-version notice.** Sweepy tells you when a newer version is out, with a Download button in Settings → Updates.

## Download

| System | File |
|---|---|
| Mac (Apple Silicon, macOS 13+) | `Sweepy_0.1.1_aarch64.dmg` |
| Windows 10 and 11 (64-bit) | `Sweepy_0.1.1_x64-setup.exe` |
| Ubuntu, Debian, Mint (x86_64 / ARM) | `Sweepy_0.1.1_amd64.deb` / `Sweepy_0.1.1_arm64.deb` |
| Fedora, openSUSE (x86_64 / ARM) | `Sweepy-0.1.1-1.x86_64.rpm` / `Sweepy-0.1.1-1.aarch64.rpm` |

Install steps for each system: https://sweepy.sh/download.html

## First open

- **Mac:** open the .dmg and drag Sweepy to Applications.
- **Windows:** the installer isn't code-signed yet, so if SmartScreen appears, click **More info → Run anyway**.
- **Linux:** `sudo apt install ./Sweepy_*.deb` or `sudo dnf install ./Sweepy-*.rpm`.

Check a download against `SHA256SUMS` with `shasum -a 256 -c SHA256SUMS` (Mac, Linux) or `Get-FileHash` (Windows).

## Updates

Mac and Windows update themselves from this page (every update is signed). On Linux, Sweepy tells you when a new version is out; install the new package the same way.
