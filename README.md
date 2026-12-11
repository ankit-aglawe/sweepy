<div align="center">
  <img src=".github/assets/logo.png" width="120" alt="Sweepy logo">
  <h1>Sweepy</h1>
  <p><b>Your AI coding tools, tidied up.</b></p>
  <p>A free app for Mac, Windows and Linux that finds what Claude Code, Codex, Cursor and your dev tools leave behind (old chats, models, caches, Docker data, forgotten dev servers, risky add-ons) and cleans it only when you say so.</p>
  <p>
    <b>English</b> · <a href="docs/README.es.md">Español</a> · <a href="docs/README.fr.md">Français</a> · <a href="docs/README.de.md">Deutsch</a> · <a href="docs/README.ja.md">日本語</a> · <a href="docs/README.zh.md">简体中文</a> · <a href="docs/README.ko.md">한국어</a>
  </p>
  <p>
    <a href="https://github.com/ankit-aglawe/sweepy/releases/latest"><img src="https://img.shields.io/github/v/release/ankit-aglawe/sweepy?style=flat-square&label=download&color=7b60ed" alt="Latest release"></a>
    <img src="https://img.shields.io/badge/macOS%20·%20Windows%20·%20Linux-555?style=flat-square" alt="macOS, Windows and Linux">
    <img src="https://img.shields.io/badge/telemetry-none-22c06b?style=flat-square" alt="No telemetry">
    <a href="LICENSE"><img src="https://img.shields.io/github/license/ankit-aglawe/sweepy?style=flat-square" alt="MIT license"></a>
    <a href="https://github.com/ankit-aglawe/sweepy/stargazers"><img src="https://img.shields.io/github/stars/ankit-aglawe/sweepy?style=flat-square&color=fbd34d" alt="GitHub stars"></a>
  </p>
  <p>
    <a href="https://sweepy.sh/download.html"><b>Download</b></a> · <a href="https://sweepy.sh">Website</a> · <a href="https://sweepy.sh/demo.html">Try the live demo</a>
  </p>
</div>

<p align="center">
  <img src=".github/assets/home.webp" alt="Sweepy's home screen: 34.2 GB safe to free, Docker, running dev tools, AI caches and add-ons at a glance" width="900">
</p>

> [!TIP]
> If Sweepy frees up space for you, please ⭐ **star this repo**. It is the easiest way to help other developers find it.

## Why Sweepy

AI coding tools never clean up after themselves. Every chat is saved forever, every model stays downloaded, every `npm install` leaves a `node_modules`, and the dev server a chat started weeks ago is often still running. On a busy machine that adds up to tens of gigabytes and a few gigabytes of memory.

Sweepy finds all of it in about a minute, tells you in plain words what each thing is and what happens if you remove it, and cleans only what you pick.

## See it in 40 seconds

https://github.com/user-attachments/assets/83cd5b42-0ac2-4d9d-a1b6-41d3f264f8cf

## Features

<table>
  <tr>
    <td width="50%"><img src=".github/assets/clean.gif" alt="Smart Clean frees 34 GB in one click"></td>
    <td width="50%"><h3>Smart Clean</h3>Old chats, models, caches and Docker leftovers, found in a minute. The safe ones go in one click; anything you might want waits for you to look.</td>
  </tr>
  <tr>
    <td><h3>Forgotten dev servers</h3>Closed a chat weeks ago? Its dev server is probably still running. Sweepy finds processes whose AI session has ended, shows what they use, and stops them.</td>
    <td><img src=".github/assets/sessions.gif" alt="Leftover dev servers found and stopped"></td>
  </tr>
  <tr>
    <td><img src=".github/assets/addons.gif" alt="Skills, MCP servers and plugins checked for warning signs"></td>
    <td><h3>Skill and MCP check</h3>Every skill, MCP server and plugin you installed, checked. Risky ones are flagged, such as API keys in plain text, hooks that run commands on their own, or servers that download a new version every start.</td>
  </tr>
  <tr>
    <td><h3>Who's listening</h3>See which servers your AI apps talk to right now, and switch off what they share, like usage stats and crash reports.</td>
    <td><img src=".github/assets/privacy.gif" alt="Network connections of AI apps and their sharing switches"></td>
  </tr>
  <tr>
    <td><img src=".github/assets/hidden.gif" alt="Hidden space inside Docker and VM disks"></td>
    <td><h3>Hidden disk space</h3>Empty space inside Docker and VM disks, forgotten git worktrees, old logs and simulators. Work in progress is always kept.</td>
  </tr>
</table>

**And also:**

- **Low-disk warning.** A quiet check in the background, and one heads-up when free space drops under 10 GB.
- **Projects.** `node_modules`, `target`, `.venv` and build folders in projects you haven't touched in a while.
- **Startup and ports.** Things that start with your computer and servers holding ports, with one-click stop.
- **Terminal and AI agents.** A `sweepy` command, and a read-only MCP server so Claude Code, Codex or Pi can look and plan with you.
- **7 languages.** English, Spanish, French, German, Japanese, Chinese and Korean, with light and dark themes.

## Install

| | Download | Needs |
|---|---|---|
| **macOS** | [`.dmg`](https://github.com/ankit-aglawe/sweepy/releases/latest) | Apple Silicon (M1 or later), macOS 13+ |
| **Windows** | [`setup.exe`](https://github.com/ankit-aglawe/sweepy/releases/latest) | Windows 10 or 11, 64-bit, no admin needed |
| **Linux** | [`.deb` / `.rpm`](https://github.com/ankit-aglawe/sweepy/releases/latest) | x86_64 or ARM (Ubuntu, Debian, Fedora, openSUSE…) |

Or grab the right file for your computer at **[sweepy.sh/download](https://sweepy.sh/download.html)**.

<details>
<summary><b>First launch on Mac</b></summary>

Sweepy isn't signed by Apple yet, so macOS asks the first time. Open Sweepy, then go to **System Settings → Privacy & Security** and click **Open Anyway**. On macOS 13 and 14 you can also right-click Sweepy and choose **Open**.

To count the Trash and apps' own caches, click **Allow access** in Sweepy and switch it on in the Full Disk Access list. Sweepy only reads sizes; it cleans nothing until you say so.
</details>

<details>
<summary><b>First launch on Windows</b></summary>

Sweepy isn't code-signed yet, so SmartScreen may say it protected your PC. Click **More info**, then **Run anyway**.
</details>

<details>
<summary><b>Linux</b></summary>

```bash
sudo apt install ./Sweepy_*.deb     # Ubuntu, Debian, Mint, Pop!_OS
sudo dnf install ./Sweepy-*.rpm     # Fedora, openSUSE
```
</details>

Updates: on Mac and Windows, Sweepy updates itself from inside the app, and every update is signed. On Linux, install the new package the same way.

## Our promise

- **Nothing goes without your OK.** You always see the plan first: what goes, how big it is, and what happens next.
- **Careful items go to the Trash**, so you can put them back. Anything permanent is marked as permanent before you click.
- **No scare tactics.** No red alarms, no "your computer is at risk". Each item says what it is in plain words.
- **Your scan stays on your computer.** No account, no tracking, no uploads.
- **It only cleans what it found.** The app runs only the actions from its own scan, never arbitrary commands.

## Command line

```bash
sweepy scan        # what's using space and memory
sweepy processes   # chats, dev servers and MCP servers; forgotten ones flagged
sweepy audit       # skills, MCP servers and plugins with warning signs
sweepy clean       # pick, confirm, clean
sweepy privacy     # who AI apps talk to, and the sharing switches
```

On Linux `sweepy` works right away. On Mac and Windows, open **Settings → For you → Terminal** in Sweepy and click **Copy setup**.

**For AI agents:** `sweepy mcp` is a read-only MCP server. Add it in **Settings → For AI agents** (Claude Code, Codex and Pi), or by hand:

```bash
claude mcp add sweepy -- sweepy mcp
```

Agents can look and plan; cleaning always needs you.

## Build from source

Needs Node, Rust and [bun](https://bun.sh).

```bash
cd app
npm install
npm test
npm run app            # Mac app (Apple Silicon)
./build-linux.sh       # Linux .deb and .rpm in Docker (add amd64 for x86_64)
```

`app/src-tauri` is the desktop app (Tauri, Rust), `app/src` the UI, `app/scan.mjs` the scanner, and `app/sweepy.mjs` the command line and MCP server.

## Support Sweepy

- ⭐ **Star this repo** so more developers find it.
- Share it: [post on X](https://x.com/intent/tweet?text=Sweepy%20cleans%20up%20after%20Claude%20Code%2C%20Codex%2C%20Cursor%20and%20your%20dev%20tools.%20Free%20for%20Mac%2C%20Windows%20and%20Linux.&url=https%3A%2F%2Fsweepy.sh).
- Found a bug or want something? [Open an issue](https://github.com/ankit-aglawe/sweepy/issues).
- [Buy me a coffee](https://buymeacoffee.com/AnkitAI) ☕

## License

[MIT](LICENSE) © Ankit Aglawe
