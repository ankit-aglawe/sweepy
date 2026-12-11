// Copies the app UI into dist/ for the Mac app (Tauri). No scan goes in here:
// the app scans the Mac it runs on at first launch (scan.mjs) and keeps the result in its own data folder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, 'dist');

// brand icons from LobeHub (@lobehub/icons-static-svg, MIT), kept in brand-icons/
export const ICONS = ['claudecode-color', 'claude-color', 'codex-color', 'geminicli-color', 'gemini-color', 'cursor', 'githubcopilot', 'windsurf', 'huggingface-color', 'ollama', 'openai', 'kimi-color', 'opencode', 'cline', 'goose', 'amp-color'];

// Copy the shared UI (app.js, style.css, brand icons) into `dest`. The website build uses this too.
export function copyUi(dest, files = ['index.html', 'i18n.js', 'boot.js', 'app.js', 'style.css']) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(path.join(dest, 'icons'), { recursive: true });
  for (const f of files) fs.copyFileSync(path.join(here, 'src', f), path.join(dest, f));
  fs.cpSync(path.join(here, 'src/fonts'), path.join(dest, 'fonts'), { recursive: true }); // bundled, so no request to Google at launch
  for (const n of ICONS) fs.copyFileSync(path.join(here, 'brand-icons', n + '.svg'), path.join(dest, 'icons', n + '.svg')); // fail loudly if a logo is missing
}

if (path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { // not URL.pathname: on Windows that is /D:/… and never matches
  copyUi(out);
  console.log('app UI copied to dist/');
}
