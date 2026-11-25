# Sweepy

Cleans up after AI coding tools on your Mac or Linux PC: caches, old chats, forgotten dev servers, Docker leftovers, and risky add-ons (skills, MCP servers, plugins). You see the plan first; nothing is removed until you confirm, and careful items go to the Trash.

## What's here

- `app/src-tauri`: the desktop app (Tauri, Rust): cleaning, safety checks, updates
- `app/src`: the app's UI
- `app/scan.mjs`: the scanner
- `app/sweepy.mjs`: the `sweepy` command and a read-only MCP server for Claude Code and Codex

## Build

Needs Node, Rust and [bun](https://bun.sh).

```bash
cd app
npm install
npm test
npm run app            # Mac app (Apple Silicon)
./build-linux.sh       # Linux .deb and .rpm in Docker (add amd64 for x86_64)
```

## Command line

```bash
sweepy          # what Sweepy can do
sweepy scan     # what's using space and memory
sweepy clean    # pick, confirm, clean
```

## License

MIT
