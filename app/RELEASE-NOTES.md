The first public release of Sweepy: it finds what Claude Code, Codex, Cursor and your dev tools leave behind (caches, old chats, models, Docker data, forgotten servers, risky add-ons) and cleans only what you pick.

## Download

| System | File |
|---|---|
| Mac (Apple Silicon, macOS 13+) | `Sweepy_0.1.0_aarch64.dmg` |
| Windows 10 and 11 (64-bit) | `Sweepy_0.1.0_x64-setup.exe` |
| Ubuntu, Debian, Mint (x86_64 / ARM) | `Sweepy_0.1.0_amd64.deb` / `Sweepy_0.1.0_arm64.deb` |
| Fedora, openSUSE (x86_64 / ARM) | `Sweepy-0.1.0-1.x86_64.rpm` / `Sweepy-0.1.0-1.aarch64.rpm` |

Install steps for each system: https://sweepy.sh/download.html

## First open

Sweepy isn't signed by Apple or Microsoft yet, so your system asks once:

- **Mac:** open Sweepy, then System Settings → Privacy & Security → **Open Anyway** (on macOS 13 and 14, right-click → Open also works).
- **Windows:** if SmartScreen appears, click **More info → Run anyway**.
- **Linux:** `sudo apt install ./Sweepy_*.deb` or `sudo dnf install ./Sweepy-*.rpm`.

Check a download against `SHA256SUMS` with `shasum -a 256 -c SHA256SUMS` (Mac, Linux) or `Get-FileHash` (Windows).

## Updates

Mac and Windows update themselves from this page (every update is signed). On Linux, install the next package the same way.

## Also in the box

- `sweepy` command for the terminal: scan, list, plan, clean, stop
- MCP server for Claude Code, Codex and other agents (read-only: agents plan, you clean)
- Low disk warning (off until you turn it on in Settings): one notification when free space drops under 10 GB, and a menu bar / tray icon while it's on
