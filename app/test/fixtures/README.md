# Detection fixtures

`home/` is a pretend home folder laid out the way real AI apps store their files:
Claude Code (`.claude/`, `.claude.json`), Codex (`.codex/`), Gemini CLI (`.gemini/`), Cursor (`.cursor/mcp.json`),
Kimi (`.kimi/`), OpenCode (`.config/opencode/`), the shared `.agents/skills`, plus Playwright and npm caches.
Files are tiny placeholders; the API key in `.claude.json` is fake and only checks that Sweepy never copies secret values.

`npm test` runs the scanner with `SWEEPY_HOME=test/fixtures/home` (Docker, processes, ports and disk checks are skipped)
and `test/detect.mjs` asserts what it found.

To cover a new app: add its folders and config here the way that app writes them, add the paths to `build.mjs`,
then add one `check(...)` line in `test/detect.mjs`.
