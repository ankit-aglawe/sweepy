// Scans this Mac for AI / dev clutter. Never writes the scan into the app or website bundle.
//   node scan.mjs --json <file>   write the scan to a file (the Mac app's Rescan)
//   node scan.mjs --privacy       print only the privacy check (the app's "Check again")
//   node scan.mjs                 print the scan to stdout
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// SWEEPY_HOME points the scan at a pretend home folder (test/fixtures/home) to test detection
const FIXTURE = !!process.env.SWEEPY_HOME;
const H = process.env.SWEEPY_HOME || os.homedir();
const here = (() => { try { return path.dirname(fileURLToPath(import.meta.url)); } catch { return ''; } })();
// Linux keeps the same things in the XDG folders, Windows in AppData; SWEEPY_OS=linux|win32|darwin pretends (tests)
const OS = process.env.SWEEPY_OS || process.platform, LINUX = OS === 'linux', WIN = OS === 'win32';
const SH = process.env.SHELL || '/bin/sh'; // the person's login shell (zsh on a Mac, often bash on Linux)
const XDG = [[/^Library\/Application Support\//, '.config/'], [/^Library\/Caches\/Yarn$/, '.cache/yarn'], [/^Library\/Caches\b/, '.cache'], [/^Library\/Preferences\//, '.config/'],
  [/^Library\/pnpm\//, '.local/share/pnpm/'], [/^\.Trash$/, '.local/share/Trash/files'], [/^Movies$/, 'Videos'], [/^Library\/Containers\/com\.docker\.docker\/Data\/vms\//, '.docker/desktop/vms/']];
const APPDATA = [[/^Library\/Application Support\//, 'AppData/Roaming/'], [/^Library\/Caches\/ms-playwright$/, 'AppData/Local/ms-playwright'], [/^Library\/Caches\/pip$/, 'AppData/Local/pip/Cache'],
  [/^Library\/Caches\/Yarn$/, 'AppData/Local/Yarn/Cache'], [/^Library\/Caches\/claude-cli-nodejs$/, 'AppData/Local/claude-cli-nodejs/Cache'], [/^Library\/Caches\/sh\.sweepy\.app\//, 'AppData/Local/sh.sweepy.app/'], [/^Library\/Preferences\/nextjs-nodejs\//, 'AppData/Roaming/nextjs-nodejs/Config/'],
  [/^Library\/pnpm\//, 'AppData/Local/pnpm/'], [/^\.npm\/_cacache$/, 'AppData/Local/npm-cache/_cacache'], [/^\.npm\/_npx$/, 'AppData/Local/npm-cache/_npx'], [/^\.cache\/uv$/, 'AppData/Local/uv/cache'],
  [/^Movies$/, 'Videos'], [/^Library\/Containers\/com\.docker\.docker\/Data\/vms\/0\/data$/, 'AppData/Local/Docker/wsl']];
// no blanket Library/Caches → AppData/Local: Local holds installed programs (Local/Programs, JetBrains Toolbox), not just caches
// a path in the home folder, written the Mac way; on Linux and Windows, Mac-only places (Xcode, iPhone backups…) simply don't exist
const L = (p) => path.join(H, LINUX ? XDG.reduce((x, [re, to]) => x.replace(re, to), p) : WIN ? APPDATA.reduce((x, [re, to]) => x.replace(re, to), p) : p);
const tilde = (p) => p.replace(H, '~');
const q = (p) => (WIN ? `'${p.replace(/'/g, "''")}'` : `'${p.replace(/'/g, `'\\''`)}'`); // PowerShell doubles a ' inside '…'; sh closes and reopens
const exists = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };
// SWEEPY_PROFILE=1 prints how long each section took (stderr), to find what makes scans slow
const T0 = Date.now(); let TL = T0, TS = 'start';
// SWEEPY_PROGRESS=1 (the CLI sets it in a terminal): one live line on stderr while scanning, so a 20 s scan never looks stuck.
// The bar moves by each section's usual share of a scan (timed on a real Mac), not by section count.
const STEPS = { start: [0, 'Starting'], caches: [0, 'Checking AI and dev caches'], privacy: [1, 'Checking who AI apps talk to'], 'mac junk': [19, 'Looking for Mac junk'],
  startup: [30, 'Reading startup items'], docker: [35, 'Measuring Docker'], processes: [69, 'Listing running processes'], memory: [76, 'Reading memory'], ai: [77, 'Checking AI add-ons'],
  projects: [84, 'Finding projects'], hidden: [85, 'Looking for hidden space'], system: [97, 'Checking the system'], disk: [98, 'Measuring the disk'], output: [99, 'Saving'] };
const PROG = !!process.env.SWEEPY_PROGRESS && process.stderr.isTTY;
const SPIN = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'; let spin = 0;
const draw = () => { if (!PROG) return; const [pc, label] = STEPS[TS] || [99, TS], n = Math.round(pc / 5), c = (k, t) => (process.env.NO_COLOR ? t : `\x1b[${k}m${t}\x1b[0m`);
  process.stderr.write(`\r\x1b[2K  ${c('38;5;141', SPIN[spin++ % SPIN.length])} ${(label + '…').padEnd(31)} ${c('38;5;141', '█'.repeat(n))}${c('38;5;238', '░'.repeat(20 - n))} ${String(pc).padStart(2)}%  ${c('2', Math.round((Date.now() - T0) / 1000) + ' s')}`); };
const ticker = PROG ? setInterval(draw, 120) : null; ticker?.unref();
if (PROG) process.on('exit', () => process.stderr.write('\r\x1b[2K'));
const mark = (name) => { if (process.env.SWEEPY_PROFILE) process.stderr.write(`${TS.padEnd(14)} ${String(Date.now() - TL).padStart(6)} ms\n`); TL = Date.now(); TS = name; draw(); };
// test mode: <home>/.sweepy-fake.json gives made-up output for commands, keyed by how the command starts ("ps axo …": "…")
let FAKE = {}; if (FIXTURE) try { FAKE = JSON.parse(fs.readFileSync(path.join(H, '.sweepy-fake.json'), 'utf8')); } catch {}
const run = (cmd, args, timeout = 8000) => {
  const fake = FIXTURE && Object.keys(FAKE).find((k) => [cmd, ...args].join(' ').startsWith(k));
  if (fake) return FAKE[fake].replace(/~\//g, H + '/');
  if (WIN && cmd === 'find') return jsFind(args);
  if (FIXTURE && ['docker', 'ps', 'lsof', 'ss', 'ollama', SH, '/usr/bin/env', 'plutil', 'sysctl', 'memory_pressure', 'colima', 'systemctl', 'journalctl'].includes(cmd)) return null; // test mode: only the pretend home
  try { return execFileSync(cmd, args, { timeout, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64e6, env: { ...process.env, LC_ALL: 'C' } }); }
  catch { return null; }
};
const readJSON = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
const ls = (p) => { try { return fs.readdirSync(p, { withFileTypes: true }); } catch { return []; } };
// Windows: open TCP connections from netstat ([state, local, remote, pid]) and program names by pid (tasklist)
// netstat's state words are translated (German: ABHÖREN, HERGESTELLT), so tell states apart by address, the same in every language:
// only a listening socket has remote port 0; a live connection has a real one and an owner (TIME_WAIT leftovers belong to PID 0)
const listening = (c) => /:0$/.test(c[2]), connected = (c) => !/:0$/.test(c[2]) && c[3] !== '0';
let netstatOut; // one netstat per scan (privacy and ports both read it); 20 s: a busy PC can take over 10
const netstat = () => (netstatOut ??= run('netstat', ['-ano'], 20000) || '').split('\n').map((l) => l.trim().split(/\s+/)).filter((c) => c[0] === 'TCP' && c.length >= 5).map((c) => [c[3], c[1], c[2], c[4]]);
const winNames = () => new Map((run('tasklist', ['/fo', 'csv', '/nh'], 10000) || '').split('\n').map((l) => l.match(/^"([^"]+)","(\d+)"/)).filter(Boolean).map((m) => [m[2], m[1].replace(/\.exe$/i, '')]));
// Windows: look along PATH ourselves; `where` takes about a second per tool on a busy PC
const has = (bin) => WIN ? (process.env.PATH || '').split(path.delimiter).some((d) => d && ['', ...(process.env.PATHEXT || '.EXE;.CMD;.BAT').split(';')].some((x) => exists(path.join(d, bin + x))))
  : !!run('/bin/sh', ['-lc', `command -v ${bin}`], 3000)?.trim();

// Windows has no find(1). This covers exactly the expressions used in this file: roots, -mindepth/-maxdepth, -type d|f,
// -name (several joined by -o), -prune, -not -path '*/x/*', -mtime +N (days), -size +NM. Links are never followed.
// ponytail: a small subset on purpose; add an option here when a new find call needs it.
function jsFind(args) {
  const roots = [], o = { names: [], notIn: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i], v = args[i + 1];
    if (a === '-maxdepth') { o.max = +v; i++; } else if (a === '-mindepth') { o.min = +v; i++; } else if (a === '-type') { o.type = v; i++; }
    else if (a === '-name') { o.names.push(v); i++; } else if (a === '-prune') o.prune = true; else if (a === '-mtime') { o.days = +v.replace('+', ''); i++; }
    else if (a === '-size') { o.size = parseFloat(v.slice(1)) * 1048576; i++; } else if (a === '-path') { o.notIn.push(v.replace(/^\*\/|\/\*$/g, '')); i++; }
    else if (!a.startsWith('-') && !['(', ')', '-o', '-not', '-print'].includes(a)) roots.push(a);
  }
  const out = [], now = Date.now();
  const walk = (dir, depth) => {
    for (const e of ls(dir)) {
      const p = path.join(dir, e.name), d = depth + 1, isDir = e.isDirectory();
      if (o.notIn.includes(e.name) && isDir) continue;
      let hit = d >= (o.min || 0) && (!o.type || (o.type === 'd' ? isDir : e.isFile())) && (!o.names.length || o.names.some((n) => n === e.name || (n.includes('*') && new RegExp('^' + n.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$').test(e.name))));
      if (hit && (o.days != null || o.size != null)) { try { const st = fs.lstatSync(p); hit = (o.days == null || now - st.mtimeMs > o.days * 864e5) && (o.size == null || st.size > o.size); } catch { hit = false; } }
      if (hit) out.push(p);
      if (isDir && !(hit && o.prune) && (o.max == null || d < o.max)) walk(p, d);
    }
  };
  for (const r of roots) walk(r, 0);
  return out.join('\n');
}
// Windows has no du either: add up file sizes (links not followed)
async function jsSize(p) {
  let t = 0;
  const step = async (d) => { let es; try { es = await fs.promises.readdir(d, { withFileTypes: true }); } catch { return; }
    await Promise.all(es.map(async (e) => { const f = path.join(d, e.name); if (e.isDirectory()) return step(f); if (e.isFile()) { try { const n = (await fs.promises.lstat(f)).size; t += n; } catch {} } })); }; // not t += await …: that reads t before the await and parallel stats overwrite each other
  try { const st = await fs.promises.lstat(p); if (!st.isDirectory()) return st.size; } catch { return null; }
  await step(p); return t;
}

const SECRET_NAME = /key|token|secret|password|passwd|auth|credential/i;
const redact = (t) => String(t || '')
  .replace(/((?:key|token|secret|password|auth)[\w-]*[=:\s]+)\S+/gi, '$1•••')
  .replace(/([?&][^=&]*(?:key|token|secret|sig)[^=&]*=)[^&\s]+/gi, '$1•••')
  .replace(/\b(?:sk|pk|ghp|gho|xox[bap]|AIza)[-_A-Za-z0-9]{12,}\b/g, '•••')
  .replace(/\b[A-Za-z0-9_\-]{40,}\b/g, '•••');

// Typed actions. The Mac app runs only these (no shell), and only ones this scan produced.
// `cmd` on each item is the same action written as a Terminal command, for "Copy commands" and the website.
const del = (...paths) => ({ kind: 'delete', paths });
const toTrash = (...paths) => ({ kind: 'trash', paths }); // "Careful" items: recoverable from the Trash
// rebuildable caches are deleted for real (that's the point); anything Careful goes to the Trash
const delOr = (level, ...paths) => (level === 'caution' ? toTrash(...paths) : del(...paths));
const tool = (bin, args, cwd) => (cwd ? { kind: 'tool', bin, args, cwd } : { kind: 'tool', bin, args });
const toolOf = (line) => { const [bin, ...args] = line.split(' '); return tool(bin, args); }; // fixed commands written in this file only
// Windows startup items: your Run key and Startup folder; turning one off flips Task Manager's own Disable switch
const WIN_RUN = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', WIN_APPROVED = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved';
const EMPTY_TRASH = LINUX ? del(L('.local/share/Trash/files'), L('.local/share/Trash/info')) : tool('osascript', ['-e', 'tell application "Finder" to empty trash']);
const word = (x) => (/^[\w@%+=:,./-]+$/.test(x) ? x : q(x));
// Windows: PowerShell (5.1 has no &&, so commands are joined with ;). q()'s single quotes work there too
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return true; } };
const winShow = (a) => a.kind === 'delete' ? a.paths.map((p) => `Remove-Item -Recurse -Force ${q(p)}`).join('; ')
  : a.kind === 'trash' ? 'Add-Type -AssemblyName Microsoft.VisualBasic; ' + a.paths.map((p) => `[Microsoft.VisualBasic.FileIO.FileSystem]::Delete${isDir(p) ? 'Directory' : 'File'}(${q(p)}, 'OnlyErrorDialogs', 'SendToRecycleBin')`).join('; ')
  : a.kind === 'tool' ? (a.cwd ? `Set-Location ${q(a.cwd)}; ` : '') + [a.bin, ...a.args].map(word).join(' ')
  : a.kind === 'prune' ? `Get-ChildItem ${q(a.dir)} -Recurse -File | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-${a.days}) -and $_.FullName -notmatch '[\\\\/]memory[\\\\/]' } | Remove-Item` : null;
const show = (a) => !a ? '' : WIN && winShow(a) != null ? winShow(a) : a.kind === 'delete' ? a.paths.map((p) => `rm -rf ${q(p)}`).join(' && ')
  : a.kind === 'trash' ? a.paths.map((p) => LINUX ? `gio trash ${q(p)}` : `mv ${q(p)} ~/.Trash/`).join(' && ')
  : a.kind === 'tool' ? (a.cwd ? `cd ${q(a.cwd)} && ` : '') + [a.bin, ...a.args].map(word).join(' ')
  : a.kind === 'prune' ? `find ${q(a.dir)} -type f -mtime +${a.days} -not -path '*/memory/*' -delete`
  : a.kind === 'kill' ? (WIN ? `taskkill /PID ${a.pid} /F` : `kill ${a.pid}`) : a.kind === 'startup' && WIN ? `reg add "${WIN_APPROVED}\\${a.path.startsWith(WIN_RUN) ? 'Run' : 'StartupFolder'}" /v "${a.path.split(/[\\/]/).pop()}" /t REG_BINARY /d 030000000000000000000000 /f`
  : a.kind === 'startup' ? (!LINUX ? `launchctl bootout gui/$(id -u) ${q(a.path)}; mv ${q(a.path)} ~/.Trash/`
    : (a.path.endsWith('.service') ? `systemctl --user disable --now ${q(path.basename(a.path))} && ` : '') + `gio trash ${q(a.path)}`) : '';

// du -sk for many paths in one go -> {path: bytes}
// folder sizes with du: small batches, six at a time (du is mostly waiting on the disk, so parallel is much faster)
async function sizes(paths, timeout = 90000) {
  const ok = paths.filter(exists), res = {}, batches = [];
  if (WIN) { for (let i = 0; i < ok.length; i += 6) await Promise.all(ok.slice(i, i + 6).map(async (p) => { const b = await jsSize(p); if (b != null) res[p] = b; })); return res; }
  for (let i = 0; i < ok.length; i += 8) batches.push(ok.slice(i, i + 8));
  const one = (b) => new Promise((done) => execFile('du', ['-sk', ...b], { timeout, encoding: 'utf8', maxBuffer: 64e6 }, (_, out) => {
    // du exits non-zero if any folder is unreadable (e.g. Trash without Full Disk Access): keep the rest
    for (const line of String(out || '').split('\n')) { const m = line.match(/^(\d+)\s+(.+)$/); if (m) res[m[2]] = +m[1] * 1024; }
    done();
  }));
  for (let i = 0; i < batches.length; i += 6) await Promise.all(batches.slice(i, i + 6).map(one));
  return res;
}
// node_modules, .venv, target and worktrees are huge and rarely change size without their top-level timestamp changing:
// reuse the last measured size while the folder's mtime is the same (at most 24 h), measure only the rest.
// ponytail: top-level mtime as the change signal; a deep-only change shows up within a day
const SIZE_CACHE = L('Library/Caches/sh.sweepy.app/sizes.json');
let sizeCache = {}; try { if (!FIXTURE) sizeCache = JSON.parse(fs.readFileSync(SIZE_CACHE, 'utf8')); } catch {}
async function sizesCached(paths) {
  const res = {}, todo = [], now = Date.now();
  for (const p of paths) { let m = 0; try { m = fs.statSync(p).mtimeMs; } catch { continue; } const c = sizeCache[p];
    if (c && c.m === m && now - c.t < 864e5) res[p] = c.b; else todo.push([p, m]); }
  const fresh = await sizes(todo.map(([p]) => p));
  for (const [p, m] of todo) if (fresh[p] != null) { res[p] = fresh[p]; sizeCache[p] = { m, b: fresh[p], t: now }; }
  return res;
}
const saveSizeCache = () => { if (FIXTURE) return; try { fs.mkdirSync(path.dirname(SIZE_CACHE), { recursive: true }); const keep = Object.fromEntries(Object.entries(sizeCache).filter(([, c]) => Date.now() - c.t < 7 * 864e5)), tmp = `${SIZE_CACHE}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(keep)); fs.renameSync(tmp, SIZE_CACHE); } catch {} };
// start a slow command now and pick up its output later (same rules as run(): null on failure or in test mode)
const runLater = (cmd, args, timeout = 8000) => (FIXTURE && cmd === 'memory_pressure') ? Promise.resolve(null) : (WIN && cmd === 'find') ? Promise.resolve(jsFind(args))
  : new Promise((done) => execFile(cmd, args, { timeout, encoding: 'utf8', maxBuffer: 64e6, env: { ...process.env, LC_ALL: 'C' } }, (e, out) => done(e && !out ? null : String(out || ''))));

const SCAN_VERSION = 17; // bump when the scan's shape changes (the app and CLI rescan older ones)
const data = { v: SCAN_VERSION, os: LINUX ? 'linux' : WIN ? 'windows' : 'mac', scannedAt: new Date().toISOString(), home: H }; // home: so the app can show ~ paths in Finder

mark('caches');
// ---------- Caches ----------
// the project search and memory_pressure don't depend on anything: start them now, read them later
const PROJECT_ROOTS = ['Desktop', 'Documents', 'Developer', 'code', 'Code', 'projects', 'Projects', 'dev', 'work', 'src', 'repos', 'GitHub', 'workspace', 'Sites'].map(L).filter(exists);
const projectFind = PROJECT_ROOTS.length ? runLater('find', [...PROJECT_ROOTS, '-maxdepth', '6', '-type', 'd', '(', '-name', 'node_modules', '-o', '-name', '.venv*', '-o', '-name', 'venv*', '-o', '-name', '.next', '-o', '-name', 'target', '-o', '-name', '.turbo', ')', '-prune', '-print'], 40000) : Promise.resolve('');
// model weights people keep outside the known caches (a GGUF next to a script, a fine-tune folder): files of 200 MB+
const MODEL_ROOTS = FIXTURE ? [] : ls(H).filter((e) => e.isDirectory() && !e.name.startsWith('.') && !['Library', 'Applications', 'Movies', 'Music', 'Pictures', 'Public'].includes(e.name)).map((e) => path.join(H, e.name));
const modelFind = MODEL_ROOTS.length && !WIN ? runLater('find', [...MODEL_ROOTS, '-maxdepth', '6', '(', '-name', 'node_modules', '-o', '-name', '.git', '-o', '-name', 'Library', ')', '-prune', '-o', '-type', 'f',
  '(', '-name', '*.gguf', '-o', '-name', '*.safetensors', '-o', '-name', '*.ggml', '-o', '-name', '*.mlpackage', '-o', '-name', '*.onnx', '-o', '-name', '*.pt', '-o', '-name', '*.ckpt', ')', '-size', '+200M', '-print'], 30000) : Promise.resolve('');
// Windows: the process list (PowerShell + WMI) takes 5 to 30 seconds, so it runs alongside everything else
const winPSLater = WIN && !FIXTURE ? runLater('powershell', ['-NoProfile', '-NonInteractive', '-Command',
  "$p = Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,WorkingSetSize,SessionId,Name,CommandLine,@{n='Started';e={if ($_.CreationDate) { $_.CreationDate.ToString('o') } else { '' }}}; " +
  "$f = Get-CimInstance Win32_PageFileUsage | Select-Object AllocatedBaseSize,CurrentUsage; @{p=@($p); f=@($f)} | ConvertTo-Json -Compress -Depth 3"], 90000) : Promise.resolve(null);
const pressureLater = FIXTURE || LINUX || WIN ? Promise.resolve(null) : runLater('memory_pressure', [], 8000);
const WT_ROOTS = [...PROJECT_ROOTS, L('.cache'), L('.claude'), ...ls(H).filter((e) => e.isDirectory() && /(-wt|worktrees?)$/.test(e.name)).map((e) => L(e.name))].filter(exists);
const gitFind = runLater('find', [...WT_ROOTS, '-maxdepth', '5', '-name', '.git', '-type', 'f', '-not', '-path', '*/node_modules/*'], 30000);
const oldFind = Object.fromEntries([L('.claude/projects'), L('.codex/sessions')].map((dir) => [dir, exists(dir) ? runLater('find', [dir, '-type', 'f', '-mtime', '+7', '-not', '-path', '*/memory/*'], 20000) : Promise.resolve('')]));

mark('privacy');
// ---------- Privacy: which servers the AI apps talk to right now, and every sharing (telemetry) setting we know ----------
// Only app names, server addresses and on/off states are kept. `node scan.mjs --privacy` prints just this (the app's "Check again").
const KNOWN_HOSTS = [
  // [host, company, what it's for, kind: chat | stats | errors | updates | other]
  ['api.anthropic.com', 'Anthropic', 'chats, sign-in and updates', 'chat'], ['claude.ai', 'Anthropic', 'chats, sign-in and updates', 'chat'], ['downloads.claude.ai', 'Anthropic', 'app updates', 'updates'],
  ['api.statsig.com', 'Statsig', 'usage stats and feature flags', 'stats'], ['statsig.anthropic.com', 'Statsig', 'usage stats and feature flags', 'stats'], ['featuregates.org', 'Statsig', 'usage stats and feature flags', 'stats'],
  ['sentry.io', 'Sentry', 'error reports', 'errors'], ['o1158394.ingest.us.sentry.io', 'Sentry', 'error reports', 'errors'], ['http-intake.logs.us5.datadoghq.com', 'Datadog', 'usage logs', 'stats'],
  ['api.segment.io', 'Segment', 'usage stats', 'stats'], ['us.i.posthog.com', 'PostHog', 'usage stats', 'stats'], ['app.posthog.com', 'PostHog', 'usage stats', 'stats'],
  ['api.openai.com', 'OpenAI', 'chats and answers', 'chat'], ['chatgpt.com', 'OpenAI', 'chats and answers', 'chat'], ['ab.chatgpt.com', 'OpenAI', 'experiments and usage stats', 'stats'],
  ['generativelanguage.googleapis.com', 'Google', 'Gemini chats (or its usage stats)', 'chat'], ['cloudcode-pa.googleapis.com', 'Google', 'Gemini chats (or its usage stats)', 'chat'], ['play.googleapis.com', 'Google', 'Gemini chats (or its usage stats)', 'chat'],
  ['api2.cursor.sh', 'Cursor', 'chats, code search and usage stats', 'chat'], ['api.github.com', 'GitHub', 'GitHub (repos, Copilot, plugins)', 'other'], ['github.com', 'GitHub', 'GitHub (repos, Copilot, plugins)', 'other'],
  ['registry.npmjs.org', 'npm', 'package downloads (MCP servers, tools)', 'other'], ['huggingface.co', 'Hugging Face', 'model downloads', 'other'], ['registry.ollama.ai', 'Ollama', 'model downloads', 'other'],
];
const AI_PROC = /^(claude|codex|cursor|chatgpt|ollama|gemini|windsurf|opencode|goose|kimi|copilot|lm studio|zed|cline|aider)/i;
// The environment a terminal you open would have (your shell's startup files, .zshrc too), started clean: Sweepy's own
// environment is whatever launched it (the Dock, or a terminal or AI tool with its own variables), so it says little.
// Windows keeps these variables in the registry, which every program inherits.
function shellEnv() {
  if (WIN) return process.env;
  const out = run('/usr/bin/env', ['-i', `HOME=${H}`, `USER=${os.userInfo().username}`, `SHELL=${SH}`, 'TERM=dumb', 'PATH=/usr/bin:/bin:/usr/sbin:/sbin', SH, '-ilc', 'echo __SWEEPY_ENV__; env'], 8000) || '';
  const i = out.lastIndexOf('__SWEEPY_ENV__\n');
  return i < 0 ? {} : Object.fromEntries(out.slice(i + 15).split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
}
async function privacy() {
  const conns = WIN ? (() => { // the same lines the app parses: "<command> <pid> ->ip:port"
    const names = winNames(), lines = netstat().filter(connected).map(([, , to, pid]) => `${(names.get(pid) || '?').replace(/ /g, '\\x20')} ${pid} ->${to}`);
    return lines.length ? 'COMMAND PID NAME\n' + lines.join('\n') : '';
  })() : !LINUX ? run('lsof', ['+c', '0', '-nP', '-iTCP', '-sTCP:ESTABLISHED'], 8000) || '' : (() => {
    const lines = (run('ss', ['-Htnp', 'state', 'established'], 8000) || '').split('\n').map((l) => { // Recv-Q Send-Q Local Peer users:(("name",pid=N,fd=N))
      const c = l.trim().split(/\s+/), u = l.match(/\("([^"]+)",pid=(\d+)/);
      return u && c[3] ? `${u[1].replace(/ /g, '\\x20')} ${u[2]} ->${c[3].replace(/^\[::ffff:([\d.]+)\]/, '$1')}` : '';
    }).filter(Boolean);
    return lines.length ? 'COMMAND PID NAME\n' + lines.join('\n') : '';
  })();
  // who owns each address: known AI and stats servers first, then the public owner record (whois) for the rest
  const owners = {};
  if (conns) {
    const dns = await import('node:dns');
    await Promise.all(KNOWN_HOSTS.map(async ([host, company, what, kind]) => {
      try { for (const r of await dns.promises.lookup(host, { all: true })) (owners[r.address] ||= []).push({ host, company, what, kind }); } catch {}
    }));
    const unknown = new Set();
    for (const line of conns.split('\n').slice(1)) {
      const to = (line.match(/->(\S+)/) || [])[1], cmd = line.trim().split(/\s+/)[0].replace(/\\x20/g, ' ');
      if (!to || !AI_PROC.test(cmd)) continue;
      const ip = to.replace(/:\d+$/, '').replace(/^\[|\]$/g, '');
      if (!owners[ip] && !/^(127\.|::1|localhost)/.test(ip)) unknown.add(ip);
    }
    // ponytail: whois, 8 addresses max, all at once (one by one took up to 40 s); a bundled IP-owner table if this gets slow
    await Promise.all([...unknown].slice(0, 8).map(async (ip) => {
      const w = (await runLater('whois', [ip], 5000)) || '';
      const org = [...w.matchAll(/^(?:OrgName|org-name|owner|descr):\s*(.+)$/gim)].map((m) => m[1].trim()).filter((x) => !/early registration|reserved/i.test(x)).pop();
      if (org) owners[ip] = [{ host: '', company: org, what: /amazon|google|microsoft|digitalocean|railway|vercel|render|fly\.io|hetzner|ovh|cloudflare/i.test(org) ? 'a server hosted here (often an online MCP server or plugin)' : 'unknown', kind: 'other' }];
    }));
  }
  const settings = [];
  const env = shellEnv(), on = (v) => !!v && v !== '0' && v !== 'false';
  const txt = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } };
  const flatGet = (t, key) => (t?.match(new RegExp(`"${key.replace(/\./g, '\\.')}"\\s*:\\s*"?([\\w-]+)`)) || [])[1];
  const add = (x) => settings.push(x);
  if (exists(L('.claude'))) {
    // off in Claude Code's settings file, or exported in your shell settings (never Sweepy's own environment, see shellEnv)
    const ce = { ...(readJSON(L('.claude/settings.json'))?.env || {}) }, all = on(ce.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC) || on(env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC);
    const cc = (id, label, note, key) => add({ id, tool: 'Claude Code', icon: 'claudecode', label, note, kind: 'json', file: '~/.claude/settings.json', path: ['env', key], offValue: '1', off: all || on(ce[key]) || on(env[key]) });
    cc('cc-stats', 'Usage stats', 'How you use it (not your chats), sent to Statsig and Datadog for Anthropic.', 'DISABLE_TELEMETRY');
    cc('cc-errors', 'Error reports', 'Crash details sent to Sentry for Anthropic.', 'DISABLE_ERROR_REPORTING');
    cc('cc-bug', 'Feedback reports (/bug)', 'Lets /bug send your chat to Anthropic when you report a problem.', 'DISABLE_BUG_COMMAND');
    const otel = on(ce.CLAUDE_CODE_ENABLE_TELEMETRY) || on(env.CLAUDE_CODE_ENABLE_TELEMETRY);
    add({ id: 'cc-otel', tool: 'Claude Code', icon: 'claudecode', label: 'OpenTelemetry export', kind: 'info', off: !otel, tag: otel ? 'Sending' : 'Not set up', good: !otel,
      note: otel ? `Sends a copy of your activity to ${ce.OTEL_EXPORTER_OTLP_ENDPOINT || env.OTEL_EXPORTER_OTLP_ENDPOINT || 'a monitoring server set in your settings'}.` : 'Not set up: no copy of your activity goes to a monitoring server.' });
  }
  if (exists(L('.codex'))) {
    // [otel] exporter = "none", or a table: exporter = { otlp-http = { endpoint = "https://…" } }
    const raw = ((txt(L('.codex/config.toml')) || '').match(/\[otel\][^[]*?exporter\s*=\s*([^\n]+)/) || [])[1]?.trim() || '';
    const ex = raw.startsWith('{') ? raw.match(/[\w-]+/)?.[0] : raw.replace(/["']/g, '').split(/\s|#/)[0], to = raw.match(/endpoint\s*=\s*"([^"]+)"/)?.[1] || ex, sending = !!ex && ex !== 'none';
    add({ id: 'cx-otel', tool: 'Codex', icon: 'codex', label: 'OpenTelemetry export', kind: 'info', off: !sending, tag: sending ? 'Sending' : 'Not set up', good: !sending,
      note: sending ? `Sends a copy of your activity to ${to} (set in ~/.codex/config.toml).` : 'Not set up: no copy of your activity goes to a monitoring server.' });
  }
  if (exists(L('.gemini'))) {
    const g = readJSON(L('.gemini/settings.json')) || {}, v = g.privacy?.usageStatisticsEnabled ?? g.usageStatisticsEnabled, t = g.telemetry || {};
    add({ id: 'gm-stats', tool: 'Gemini CLI', icon: 'geminicli', label: 'Usage stats', note: 'How you use Gemini CLI, sent to Google.', kind: 'json', file: '~/.gemini/settings.json', path: ['privacy', 'usageStatisticsEnabled'], offValue: false, onValue: true, off: v === false });
    add({ id: 'gm-otel', tool: 'Gemini CLI', icon: 'geminicli', label: 'OpenTelemetry export', kind: 'info', off: !t.enabled, tag: t.enabled ? 'Sending' : 'Not set up', good: !t.enabled,
      note: t.enabled ? `Sends a copy of your activity to ${t.otlpEndpoint || (t.target === 'gcp' ? 'Google Cloud' : 'a local file')}.` : 'Not set up: no copy of your activity goes to a monitoring server.' });
  }
  for (const [app, icon] of [['Code', ''], ['Cursor', 'cursor'], ['Windsurf', 'windsurf']]) {
    const f = L(`Library/Application Support/${app}/User/settings.json`);
    if (!exists(f)) continue;
    const lvl = flatGet(txt(f), 'telemetry.telemetryLevel') || 'all';
    add({ id: 'ed-' + app.toLowerCase(), tool: app === 'Code' ? 'VS Code' : app, icon, emo: '📝', label: 'Usage stats and crash reports', note: `Editor telemetry, now "${lvl}". ${app === 'Cursor' ? 'Cursor’s Privacy Mode is a separate switch in its own settings.' : 'Sent to Microsoft.'}`,
      kind: 'flat', file: tilde(f), key: 'telemetry.telemetryLevel', offValue: 'off', off: lvl === 'off' });
  }
  const nx = L('Library/Preferences/nextjs-nodejs/config.json');
  if (exists(nx)) add({ id: 'next', tool: 'Next.js', icon: '', emo: '▲', label: 'Usage stats', note: 'Build and command stats, sent to Vercel.', kind: 'json', file: tilde(nx), path: ['telemetry', 'enabled'], offValue: false, onValue: true, off: readJSON(nx)?.telemetry?.enabled === false || on(env.NEXT_TELEMETRY_DISABLED) });
  const brew = run(SH, ['-lc', 'brew analytics state'], 5000);
  if (brew) add({ id: 'brew', tool: 'Homebrew', icon: '', emo: '🍺', label: 'Install stats', note: 'Which packages you install, sent to Homebrew.', kind: 'cmd', actionOn: tool('brew', ['analytics', 'on']), actionOff: tool('brew', ['analytics', 'off']), off: /disabled/i.test(brew) || on(env.HOMEBREW_NO_ANALYTICS) });
  if (exists(L('.cache/huggingface'))) add({ id: 'hf', tool: 'Hugging Face', icon: 'huggingface', label: 'Download stats', kind: 'info', off: on(env.HF_HUB_DISABLE_TELEMETRY) || on(env.DO_NOT_TRACK), tag: on(env.HF_HUB_DISABLE_TELEMETRY) || on(env.DO_NOT_TRACK) ? 'Off' : 'On', good: on(env.HF_HUB_DISABLE_TELEMETRY) || on(env.DO_NOT_TRACK),
    note: on(env.HF_HUB_DISABLE_TELEMETRY) ? 'Off.' : 'On. Turn off by adding HF_HUB_DISABLE_TELEMETRY=1 to your shell settings.' });
  add({ id: 'dnt', tool: 'All command-line tools', icon: '', emo: '🙅', label: 'Do Not Track', kind: 'info', off: !on(env.DO_NOT_TRACK), tag: on(env.DO_NOT_TRACK) ? 'On' : 'Not set', good: on(env.DO_NOT_TRACK),
    note: on(env.DO_NOT_TRACK) ? 'On: tools that respect DO_NOT_TRACK send no stats.' : 'Not set. Adding DO_NOT_TRACK=1 to your shell settings turns off stats in many tools at once.' });
  for (const ip of Object.keys(owners)) if (!conns.includes(ip + ':')) delete owners[ip]; // keep only the servers in use now
  return { conns, owners, settings };
}
if (process.argv.includes('--privacy')) { process.stdout.write(JSON.stringify(await privacy())); process.exit(0); }
const privacyLater = privacy(); // network lookups run while the rest of the scan measures folders
const cacheDefs = [
  // [id, name, group, path, clean command, level, note]
  ['claude-projects', 'Claude Code chat history', 'Claude', L('.claude/projects'), null, 'caution', 'Old session transcripts. Deleting loses /resume history.'],
  ['claude-file-history', 'Claude Code file history', 'Claude', L('.claude/file-history'), null, 'caution', 'Undo snapshots: how Claude Code rolls back its own edits. Goes to the Trash.'],
  ['claude-todos', 'Claude Code todos', 'Claude', L('.claude/todos'), null, 'safe', 'Leftover task lists.'],
  ['claude-shell', 'Claude Code shell snapshots', 'Claude', L('.claude/shell-snapshots'), null, 'safe', 'Shell state captures.'],
  ['claude-debug', 'Claude Code debug logs', 'Claude', L('.claude/debug'), null, 'safe', 'Debug logs.'],
  // not ~/.claude/plugins/cache: installed plugins run from there (remove plugins on the Plugins page instead)
  ['claude-cli-cache', 'Claude CLI cache', 'Claude', L('Library/Caches/claude-cli-nodejs'), null, 'safe', 'CLI logs and cache.'],
  ['claude-desktop', 'Claude desktop cache', 'Claude', L('Library/Application Support/Claude/Cache'), null, 'safe', 'Desktop app web cache.'],
  ['codex-sessions', 'Codex sessions', 'Codex', L('.codex/sessions'), null, 'caution', 'Codex CLI session logs.'],
  ['gemini-tmp', 'Gemini CLI temp', 'Gemini', L('.gemini/tmp'), null, 'safe', 'Gemini CLI temp files.'],
  ['kimi', 'Kimi CLI sessions', 'Kimi', L('.kimi/sessions'), null, 'caution', 'Kimi CLI chat history.'],
  ['opencode', 'OpenCode sessions', 'OpenCode', L('.local/share/opencode'), null, 'caution', 'OpenCode sessions and logs.'],
  ['goose', 'Goose sessions', 'Goose', L('.local/share/goose/sessions'), null, 'caution', 'Goose chat history.'],
  ['amp', 'Amp threads', 'Amp', L('.local/share/amp'), null, 'caution', 'Amp threads and logs.'],
  ['cline', 'Cline tasks', 'Editors', L('Library/Application Support/Code/User/globalStorage/saoudrizwan.claude-dev/tasks'), null, 'caution', 'Cline chats and checkpoints.'],
  ['continue', 'Continue sessions', 'Editors', L('.continue/sessions'), null, 'caution', 'Continue chat history.'],
  ['zed-ai', 'Zed AI conversations', 'Editors', L('.config/zed/conversations'), null, 'caution', 'Saved Zed assistant chats.'],
  ['windsurf-cache', 'Windsurf cache', 'Editors', L('Library/Application Support/Windsurf/Cache'), null, 'safe', 'Editor web cache.'],
  ['cursor-cache', 'Cursor cache', 'Editors', L('Library/Application Support/Cursor/Cache'), null, 'safe', 'Editor web cache.'],
  ['cursor-cached-data', 'Cursor cached data', 'Editors', L('Library/Application Support/Cursor/CachedData'), null, 'safe', 'Old editor builds data.'],
  ['code-vsix', 'VS Code extension downloads', 'Editors', L('Library/Application Support/Code/CachedExtensionVSIXs'), null, 'safe', 'Downloaded extension installers.'],
  ['hf', 'Hugging Face models', 'Models', L('.cache/huggingface'), null, 'caution', 'Downloaded models and datasets.'],
  ['ollama', 'Ollama models', 'Models', L('.ollama/models'), null, 'caution', 'Local LLM weights. Remove with `ollama rm`.'],
  ['lmstudio', 'LM Studio models', 'Models', L('.lmstudio/models'), null, 'caution', 'Local LLM weights.'],
  ['lmstudio-cache', 'LM Studio cache', 'Models', L('.cache/lm-studio'), null, 'caution', 'LM Studio data.'],
  ['torch', 'PyTorch hub cache', 'Models', L('.cache/torch'), null, 'safe', 'Downloaded checkpoints.'],
  ['whisper', 'Whisper models', 'Models', L('.cache/whisper'), null, 'caution', 'Speech models.'],
  ['playwright', 'Playwright browsers', 'Testing', L('Library/Caches/ms-playwright'), 'npx playwright uninstall --all', 'safe', 'Headless browsers for tests and browser agents.'],
  ['puppeteer', 'Puppeteer browsers', 'Testing', L('.cache/puppeteer'), null, 'safe', 'Chrome for Puppeteer.'],
  ['npm', 'npm cache', 'Packages', L('.npm/_cacache'), 'npm cache clean --force', 'safe', 'Package download cache.'],
  ['npx', 'npx cache', 'Packages', L('.npm/_npx'), null, 'safe', 'One-off packages (many MCP servers live here).'],
  ['pnpm', 'pnpm store', 'Packages', L('Library/pnpm/store'), 'pnpm store prune', 'safe', 'Shared package store.'],
  ['bun', 'Bun cache', 'Packages', L('.bun/install/cache'), 'bun pm cache rm', 'safe', 'Package download cache.'],
  ['yarn', 'Yarn cache', 'Packages', L('Library/Caches/Yarn'), 'yarn cache clean', 'safe', 'Package download cache.'],
  ['pip', 'pip cache', 'Packages', L('Library/Caches/pip'), 'pip cache purge', 'safe', 'Python wheel cache.'],
  ['uv', 'uv cache', 'Packages', L('.cache/uv'), 'uv cache clean', 'safe', 'Python package cache.'],
  ['conda', 'Conda packages', 'Packages', L('miniconda3/pkgs'), 'conda clean --all -y', 'safe', 'Unpacked conda packages.'],
  ['brew', 'Homebrew cache', 'Packages', L('Library/Caches/Homebrew'), null, 'safe', 'Old package downloads. Homebrew downloads again when needed (installed packages are not touched).'],
  ['xcode', 'Xcode DerivedData', 'Build', L('Library/Developer/Xcode/DerivedData'), null, 'safe', 'Build outputs, regenerated on next build.'],
  ['gradle', 'Gradle caches', 'Build', L('.gradle/caches'), null, 'safe', 'Downloaded dependencies and build cache. Rebuilt on the next build.'],
  ['gradle-dists', 'Gradle versions', 'Build', L('.gradle/wrapper/dists'), null, 'safe', 'Downloaded Gradle versions; fetched again when a project needs one.'],
  ['maven', 'Maven repository', 'Packages', L('.m2/repository'), null, 'safe', 'Downloaded Java libraries.'],
  ['cargo', 'Cargo registry', 'Packages', L('.cargo/registry'), null, 'safe', 'Downloaded Rust crates.'],
  ['gomod', 'Go module cache', 'Packages', L('go/pkg/mod'), 'go clean -modcache', 'safe', 'Downloaded Go modules.'],
  ['cocoapods', 'CocoaPods cache', 'Packages', L('Library/Caches/CocoaPods'), null, 'safe', 'Downloaded pods.'],
];
const cs = await sizes(cacheDefs.map((d) => d[3]));
data.caches = cacheDefs.filter((d) => cs[d[3]] > 0).map(([id, name, group, p, cmd, level, note]) => ({
  id: 'cache-' + id, name, group, path: p.replace(H, '~'), bytes: cs[p], level, note,
  action: cmd ? toolOf(cmd) : delOr(level, p), cmd: cmd ? cmd : show(delOr(level, p)),
}));

mark('mac junk');
// ---------- Mac junk (CleanMyMac / PureMac style), feeding the same Smart Clean ----------
const macDefs = [
  ['logs', 'App logs', 'Logs', L('Library/Logs'), null, 'safe', 'Diagnostic logs apps write. Safe to remove.'],
  // learned from PureMac's built-in list: well-known caches that apps rebuild
  ['crash', 'Crash reports', 'Logs', L('Library/Logs/DiagnosticReports'), null, 'safe', 'Old crash reports.'],
  ['docker-desk-cache', 'Docker Desktop cache & logs', 'Docker', L('Library/Containers/com.docker.docker/Data/cache'), null, 'safe', 'Rebuilt by Docker Desktop.'],
  ['docker-desk-log', 'Docker Desktop logs', 'Logs', L('Library/Containers/com.docker.docker/Data/log'), null, 'safe', 'Docker Desktop log files.'],
  ['xc-previews', 'Xcode previews', 'Xcode', L('Library/Developer/Xcode/UserData/Previews'), null, 'safe', 'SwiftUI preview builds.'],
  ['xc-testdev', 'Xcode test devices', 'Xcode', L('Library/Developer/XCTestDevices'), null, 'safe', 'Simulators made for tests.'],
  ['xc-watch', 'Old Apple Watch support files', 'Xcode', L('Library/Developer/Xcode/watchOS DeviceSupport'), null, 'safe', 'Downloaded again when needed.'],
  ['jetbrains', 'JetBrains IDE caches', 'App Caches', L('Library/Caches/JetBrains'), null, 'safe', 'Indexes and caches; rebuilt on open.'],
  ['swiftpm', 'Swift package cache', 'App Caches', L('Library/Caches/org.swift.swiftpm'), null, 'safe', 'Downloaded packages.'],
  ['trash', 'Trash', 'Trash', L('.Trash'), null, 'caution', 'Files you already deleted. Emptying is permanent.'],
  ['mail', 'Mail attachments you opened', 'Mail', L('Library/Containers/com.apple.mail/Data/Library/Mail Downloads'), null, 'safe', 'Copies saved when you opened attachments. The emails keep the originals.'],
  ['devsupport', 'Old iPhone support files', 'Xcode', L('Library/Developer/Xcode/iOS DeviceSupport'), null, 'safe', 'Downloaded again when you plug in that iPhone.'],
  ['archives', 'Xcode app archives', 'Xcode', L('Library/Developer/Xcode/Archives'), null, 'caution', 'Builds you shipped. Keep the ones you may need to debug.'],
  ['simcache', 'Simulator caches', 'Xcode', L('Library/Developer/CoreSimulator/Caches'), null, 'safe', 'Rebuilt by the simulator.'],
  ['simdev', 'Unavailable iOS simulators', 'Xcode', L('Library/Developer/CoreSimulator/Devices'), 'xcrun simctl delete unavailable', 'safe', 'Simulators for iOS versions you no longer have. The ones you can still run are kept.'],
  ['backups', 'iPhone & iPad backups', 'Backups', L('Library/Application Support/MobileSync/Backup'), null, 'caution', 'Old device backups. Make sure you have a newer one first.'],
];
const ms = await sizes(macDefs.map((d) => d[3]));
const LOGS = L('Library/Logs');
data.mac = macDefs.filter((d) => ms[d[3]] > 0).map(([id, name, group, p, cmd, level, note]) => ({ id: 'mac-' + id, name, group, path: tilde(p), bytes: ms[p], level, note,
  action: id === 'trash' ? EMPTY_TRASH : cmd ? toolOf(cmd) : delOr(level, p), cmd: id === 'trash' ? show(EMPTY_TRASH) : cmd || show(delOr(level, p)) }));
// App logs: empty the folder rather than delete it (apps expect ~/Library/Logs to exist)
{ const lg = data.mac.find((x) => x.id === 'mac-logs'); const kids = ls(LOGS).map((e) => path.join(LOGS, e.name));
  if (lg && kids.length) Object.assign(lg, { note: 'Diagnostic logs apps write. Empties the folder; the folder itself stays.', action: del(...kids), cmd: `find ${q(LOGS)} -mindepth 1 -maxdepth 1 -exec rm -rf {} +` }); else if (lg) data.mac.splice(data.mac.indexOf(lg), 1); }
// the simulator item frees only the unavailable devices, so measure just those (not the whole Devices folder)
{ const sim = data.mac.find((x) => x.id === 'mac-simdev');
  if (sim && !FIXTURE) {
    let udids = []; try { udids = Object.values(JSON.parse(run('xcrun', ['simctl', 'list', 'devices', 'unavailable', '-j'], 15000) || '{}').devices || {}).flat().map((d) => d.udid).filter(Boolean); } catch {}
    const dirs = udids.map((u) => L('Library/Developer/CoreSimulator/Devices/' + u)).filter(exists), z = await sizes(dirs);
    sim.bytes = dirs.reduce((t, d) => t + (z[d] || 0), 0);
    if (!sim.bytes) data.mac.splice(data.mac.indexOf(sim), 1);
  }
}
// app caches inside ~/Library/Caches that aren't already a dev/AI cache above
const lc = L('Library/Caches'), covered = cacheDefs.map((d) => d[3]);
const kids = ls(lc).filter((e) => e.isDirectory()).map((e) => path.join(lc, e.name)).filter((p) => !covered.some((c) => c === p || c.startsWith(p + '/')));
const ks = await sizes(kids);
const friendly = (n) => n.replace(/^(com|org|net|io|app)\./, '').replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
data.mac.push(...kids.filter((k) => ks[k] > 50e6).sort((a, b) => ks[b] - ks[a]).slice(0, 15).map((k) => ({
  id: 'mac-cache-' + path.basename(k), name: friendly(path.basename(k)) + ' cache', group: 'App Caches', path: tilde(k), bytes: ks[k], level: 'safe', note: 'Rebuilt by the app when needed.', action: del(k), cmd: `rm -rf ${q(k)}` })));
// Full Disk Access: reading ~/.Trash needs it. The read also lists Sweepy under Privacy & Security → Full Disk Access, ready to switch on.
if (!LINUX && !WIN) { let fda = true; try { fs.readdirSync(L('.Trash')); } catch (e) { fda = e.code === 'ENOENT'; } data.access = { fullDisk: fda };
  // sandboxed apps keep their caches inside their own container. Only with Full Disk Access: without it macOS asks
  // "access data from other apps" for each one. Empties the Caches folder; the folder itself stays (the sandbox expects it).
  if (fda) {
    const real = (p) => { try { return fs.realpathSync(p); } catch { return null; } };
    const sb = [['Library/Containers', 'Data/Library/Caches'], ['Library/Group Containers', 'Library/Caches']].flatMap(([root, sub]) => {
      const rr = real(L(root)); // no links inside a container (an app could point its Caches anywhere): it must resolve to itself
      return ls(L(root)).map((e) => [e.name, path.join(L(root), e.name, sub)]).filter(([n, p]) => rr && real(p) === path.join(rr, n, sub));
    });
    const ss = await sizes(sb.map(([, p]) => p));
    for (const [id, p] of sb.filter(([, p]) => ss[p] > 50e6).sort((a, b) => ss[b[1]] - ss[a[1]]).slice(0, 15)) {
      const kids = ls(p).map((e) => path.join(p, e.name)); if (!kids.length) continue;
      data.mac.push({ id: 'mac-sbcache-' + id, name: friendly(id.replace(/^group\./, '')) + ' cache', group: 'App Caches', path: tilde(p), bytes: ss[p], level: 'safe',
        note: 'Cache inside the app’s own sandbox. Rebuilt by the app when needed.', action: del(...kids), cmd: `find ${q(p)} -mindepth 1 -maxdepth 1 -exec rm -rf {} +` });
    }
  }
}
// large files and old downloads (review, never automatic)
const big = (run('find', [L('Downloads'), L('Desktop'), L('Documents'), L('Movies')].filter(exists).concat(['-maxdepth', '4', '-type', 'f', '-size', '+500M']), 20000) || '').split('\n').filter(Boolean).slice(0, 15);
for (const f of big) { try { const st = fs.statSync(f); data.mac.push({ id: 'mac-big-' + f, name: path.basename(f), group: 'Large Files', path: tilde(path.dirname(f)), bytes: st.size, level: 'caution', note: `Last changed ${new Date(st.mtimeMs).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`, action: toTrash(f), cmd: show(toTrash(f)) }); } catch {} }
const oldDl = !exists(L('Downloads')) ? [] : (run('find', [L('Downloads'), '-mindepth', '1', '-maxdepth', '1', '-mtime', '+365'], 10000) || '').split('\n').filter(Boolean);
if (oldDl.length) {
  const os2 = await sizes(oldDl); const tot = Object.values(os2).reduce((a, b) => a + b, 0);
  if (tot) data.mac.push({ id: 'mac-olddl', name: `${oldDl.length} downloads older than a year`, group: 'Large Files', path: '~/Downloads', bytes: tot, level: 'caution', note: 'Check them in Finder before removing. They go to the Trash.', action: toTrash(...oldDl), cmd: `find ${q(L('Downloads'))} -mindepth 1 -maxdepth 1 -mtime +365 -exec ${LINUX ? 'gio trash {} +' : 'mv {} ~/.Trash/ \\;'}` });
}

mark('startup');
// ---------- Startup items: things that start with your Mac ----------
// agents installed by an employer's IT (device management, security, VPN) are never offered for removal
const MANAGED = /datto|forti|ninja|connectwise|screenconnect|splashtop|kaseya|n-able|atera|logmein|bomgar|beyondtrust|openvpn|jamf|kandji|mosyle|addigy|intune|microsoft\.(wdav|dlp|autoupdate)|crowdstrike|falcon|sentinel|zscaler|cisco|anyconnect|paloalto|globalprotect|okta|jumpcloud|sophos|eset|malwarebytes|tanium|netskope|kolide|carbonblack|cylance|absolute|workspaceone|airwatch|vmware(?![- ]user)|1password|tailscale/i;
// helpers an app installs for everyone stay behind when the app is deleted (seen: com.docker.vmnetd with no Docker.app)
const leftoverHelper = (label) => /^com\.docker\./.test(label) && !exists('/Applications/Docker.app');
const PLAIN_PLIST = /^\/Library\/Launch(Agents|Daemons)\/[A-Za-z0-9._-]+\.plist$/; // the only shape the admin job accepts
data.startup = [];
// Linux: login apps (~/.config/autostart, /etc/xdg/autostart) and systemd services (yours in ~/.config/systemd/user, everyone's in /etc/systemd/system)
const PLAIN_SYS = /^\/etc\/(xdg\/autostart\/[A-Za-z0-9._-]+\.desktop|systemd\/system\/[A-Za-z0-9._@-]+\.service)$/; // the only shapes the admin job accepts
if (LINUX) {
  const ini = (f) => { const o = {}; try { for (const m of fs.readFileSync(f, 'utf8').matchAll(/^([A-Za-z][\w-]*)\s*=\s*(.*)$/gm)) if (!(m[1] in o)) o[m[1]] = m[2].trim(); } catch {} return o; };
  const wanted = (dir, name) => ls(dir).some((e) => e.name.endsWith('.wants') && exists(path.join(dir, e.name, name))); // systemd: enabled = linked from a *.wants folder
  const dirs = [[L('.config/autostart'), 'you'], [L('.config/systemd/user'), 'you'], ...(FIXTURE ? [] : [['/etc/xdg/autostart', 'all'], ['/etc/systemd/system', 'system']])];
  for (const [dir, scope] of dirs) for (const e of ls(dir).filter((e) => e.isFile() && /\.(desktop|service)$/.test(e.name))) {
    const f = path.join(dir, e.name), j = ini(f), unit = e.name.endsWith('.service');
    if (unit ? !wanted(dir, e.name) : j.Hidden === 'true' || j['X-GNOME-Autostart-enabled'] === 'false') continue; // already off
    const prog = ((unit ? j.ExecStart : j.Exec) || '').replace(/^[-@+!:]+/, '').split(/\s+/)[0] || '';
    const label = e.name.replace(/\.(desktop|service)$/, ''), managed = scope !== 'you' && MANAGED.test(label + ' ' + (j.Name || ''));
    const missing = !managed && !!prog && prog.startsWith('/') && !exists(prog);
    if (scope === 'all' && !missing && (/^\/usr\/lib(exec)?\//.test(prog) || j['X-GNOME-Autostart-Phase'] || j.OnlyShowIn)) continue; // the desktop's own parts (settings daemon, keyring…), like macOS's own agents
    // everyone's login apps belong to the desktop itself unless their program is gone; snap services belong to snapd
    const fixable = scope === 'you' || (!managed && PLAIN_SYS.test(f) && (unit ? !/^snap[.-]/.test(label) : missing));
    const action = !fixable ? null : scope === 'you' ? { kind: 'startup', path: f } : { kind: 'admin', task: 'startup', path: f };
    data.startup.push({ id: 'start-' + label, label, name: j.Name || friendly(label), scope, managed, program: tilde(prog), missing, runAtLoad: true, keepAlive: unit && /always|on-failure/.test(j.Restart || ''), path: tilde(f), action,
      cmd: scope === 'you' ? show({ kind: 'startup', path: f }) : unit ? `sudo systemctl disable --now ${q(e.name)}` : `sudo mv ${q(f)} ${q(f + '.disabled')}` });
  }
}
const REMOTE = /chromoting|remoting|teamviewer|anydesk|screenconnect|splashtop|rustdesk|parsec|vnc/i;
const bootout = (f) => `sudo launchctl bootout ${/\/LaunchAgents\//.test(f) ? 'gui/$(id -u)' : 'system'} ${q(f)}`; // agents run in your session, daemons in the system's
if (WIN) { // test mode: only the Startup folder (no registry)
  const vals = (key) => FIXTURE ? [] : vals0(key), vals0 = (key) => [...(run('reg', ['query', key], 5000) || '').matchAll(/^ {4}(.+?) {4}(REG_\w+) {4}(.*)$/gm)].map((m) => ({ name: m[1], data: m[3].trim() }));
  const off = (sub) => new Set(vals(`${WIN_APPROVED}\\${sub}`).filter((v) => parseInt(v.data.slice(0, 2), 16) % 2).map((v) => v.name)); // odd first byte = disabled
  const exe = (cmd) => (cmd.match(/^"([^"]+)"/) || [])[1] || cmd.split(/\s+/)[0] || '';
  const add = (o) => data.startup.push({ runAtLoad: true, keepAlive: false, ...o, id: 'start-' + o.label, name: o.label.replace(/\.lnk$/i, ''), managed: !!o.managed, missing: !o.managed && /^[A-Za-z]:\\/.test(o.program || '') && !exists(o.program), program: tilde(o.program || '') });
  const offRun = off('Run'), offFolder = off('StartupFolder');
  for (const v of vals(WIN_RUN).filter((v) => !offRun.has(v.name))) {
    const action = { kind: 'startup', path: `${WIN_RUN}\\${v.name}` };
    add({ label: v.name, scope: 'you', program: exe(v.data), path: action.path, action, cmd: show(action) });
  }
  const folder = L('AppData/Roaming/Microsoft/Windows/Start Menu/Programs/Startup');
  for (const e of ls(folder).filter((e) => e.isFile() && !offFolder.has(e.name) && e.name !== 'desktop.ini')) {
    const action = { kind: 'startup', path: path.join(folder, e.name) };
    add({ label: e.name, scope: 'you', path: tilde(action.path), action, cmd: show(action) });
  }
  // for everyone (HKLM): shown, not changed from Sweepy (IT tools and drivers live here)
  if (!FIXTURE) for (const v of vals(WIN_RUN.replace('HKCU', 'HKLM'))) add({ label: v.name, scope: 'all', program: exe(v.data), managed: MANAGED.test(v.name + ' ' + v.data), path: WIN_RUN.replace('HKCU', 'HKLM'), action: null, cmd: '' });
}
for (const [dir, scope] of LINUX || WIN ? [] : FIXTURE ? [[L('Library/LaunchAgents'), 'you']] : [[L('Library/LaunchAgents'), 'you'], ['/Library/LaunchAgents', 'all'], ['/Library/LaunchDaemons', 'system']]) {
  for (const e of ls(dir).filter((e) => e.name.endsWith('.plist'))) {
    const f = path.join(dir, e.name);
    let j = {}; try { j = JSON.parse(run('plutil', ['-convert', 'json', '-o', '-', f], 3000) || '{}'); } catch {}
    const prog = j.Program || (j.ProgramArguments || [])[0] || '';
    const label = j.Label || e.name.replace(/\.plist$/, '');
    const managed = scope !== 'you' && MANAGED.test(label + ' ' + e.name);
    // for everyone (/Library): removed with one Mac password prompt, the file goes to your Trash; IT-managed agents never
    const action = scope === 'you' ? { kind: 'startup', path: f } : !managed && PLAIN_PLIST.test(f) ? { kind: 'admin', task: 'startup', path: f } : null;
    data.startup.push({ id: 'start-' + label, label, name: friendly(label.replace(/\.(agent|helper|plist|launcher|daemon)$/i, '')), scope, managed, program: tilde(prog), missing: !managed && ((!!prog && prog.startsWith('/') && !exists(prog)) || leftoverHelper(label)),
      runAtLoad: !!j.RunAtLoad, keepAlive: !!j.KeepAlive, path: tilde(f), action,
      remote: REMOTE.test(label + ' ' + prog), // lets someone control this Mac from elsewhere
      cmd: scope === 'you' ? show({ kind: 'startup', path: f }) : `${bootout(f)}; sudo mv ${q(f)} ~/.Trash/` });
    const st = data.startup[data.startup.length - 1], svc = scope === 'you' && /^homebrew\.mxcl\.(.+)$/.exec(label);
    if (svc && has('brew')) Object.assign(st, { action: tool('brew', ['services', 'stop', svc[1]]), cmd: `brew services stop ${q(svc[1])}` }); // brew re-adds a plist it still thinks is on
  }
}

mark('docker');
// ---------- Docker ----------
const dock = { installed: has('docker'), running: false, containers: [], images: [], volumes: [], df: [] };
// which engine runs Docker here, so the app can say "Colima is stopped" rather than always naming Docker Desktop
const dockCtx = dock.installed ? (run('docker', ['context', 'show'], 3000) || '').trim() : ''; // the engine Docker actually talks to
dock.engine = /colima/.test(dockCtx) ? 'Colima' : /orbstack/.test(dockCtx) ? 'OrbStack' : /desktop/.test(dockCtx) || (dockCtx === 'default' && (exists('/Applications/Docker.app') || exists('C:/Program Files/Docker/Docker'))) ? 'Docker Desktop' : has('colima') ? 'Colima' : 'Docker';
// a busy Mac can make Docker (often inside a VM) slow to answer: try again with a longer wait before calling it off
const dockInfo = dock.installed && (run('docker', ['info', '--format', '{{.ServerVersion}}'], 6000) || run('docker', ['info', '--format', '{{.ServerVersion}}'], 15000));
if (dock.installed && !dockInfo) dock.state = dock.engine === 'Colima' && /^default\s+Running/m.test(run('colima', ['list'], 5000) || '') ? 'busy' : 'stopped';
if (dockInfo) {
  dock.running = true;
  const jl = (args) => (run('docker', args, 10000) || '').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  // sizes and "used by" counts per volume and image come from `docker system df -v` (slow on big setups, so it gets its own wait)
  let dfv = null; try { dfv = JSON.parse(run('docker', ['system', 'df', '-v', '--format', '{{json .}}'], 30000) || 'null'); } catch {}
  const vinfo = new Map((dfv?.Volumes || []).map((v) => [v.Name, v]));
  const dsz = (t) => { const m = /([\d.]+)\s*([kKMGT]?)B/.exec(t || ''); return m ? Math.round(m[1] * 1000 ** (m[2] ? 'kMGT'.indexOf(m[2] === 'K' ? 'k' : m[2]) + 1 : 0)) : 0; };
  dock.containers = jl(['ps', '-a', '--size', '--format', '{{json .}}']).map((c) => ({
    id: 'docker-c-' + c.ID, name: c.Names, image: c.Image, state: c.State, status: c.Status, size: c.Size, ports: c.Ports,
    action: tool('docker', ['rm', '-f', c.ID]), cmd: show(tool('docker', ['rm', '-f', c.ID])),
  }));
  // one image can have several names (same ID): each name is its own row, removed by name (rmi <ID> refuses then).
  // Sizes count shared layers once per image; "unique" is what removing that image frees.
  const short = (id) => String(id).replace(/^sha256:/, '').slice(0, 12); // df -v gives the full sha256, `docker images` the short ID
  const uniq = new Map((dfv?.Images || []).map((x) => [short(x.ID) + ' ' + x.Repository + ':' + x.Tag, dsz(x.UniqueSize)]));
  dock.images = jl(['images', '--format', '{{json .}}']).map((i) => ({ ...((ref) => ({ id: 'docker-i-' + (ref.includes('<none>') ? i.ID : ref), name: ref, unique: uniq.get(short(i.ID) + ' ' + ref) ?? null,
    action: tool('docker', ['rmi', ref.includes('<none>') ? i.ID : ref]), cmd: show(tool('docker', ['rmi', ref.includes('<none>') ? i.ID : ref])) }))(i.Repository + ':' + i.Tag), size: i.Size, created: /^5\d years ago$/.test(i.CreatedSince) ? 'build date unknown' : i.CreatedSince, // no build date reads as 1970
  }));
  dock.volumes = jl(['volume', 'ls', '--format', '{{json .}}']).map((v) => { const i = vinfo.get(v.Name);
    return { id: 'docker-v-' + v.Name, name: v.Name, driver: v.Driver, size: i?.Size, bytes: i ? dsz(i.Size) : 0, links: i ? +i.Links : null,
      anonymous: /com\.docker\.volume\.anonymous/.test(v.Labels || i?.Labels || '') || /^[0-9a-f]{64}$/.test(v.Name),
      action: tool('docker', ['volume', 'rm', v.Name]), cmd: show(tool('docker', ['volume', 'rm', v.Name])) }; });
  // what `docker volume prune -f` really removes: since Docker 23 only unnamed volumes no container uses (named ones need --all)
  const pruneAll = (parseInt(dockInfo, 10) || 99) < 23;
  dock.volumePrune = dock.volumes.filter((v) => v.links === 0 && (pruneAll || v.anonymous)).reduce((t, v) => t + v.bytes, 0);
  dock.df = jl(['system', 'df', '--format', '{{json .}}']);
  dock.quick = [['prune', 'system prune -f', 'Remove stopped containers, unused networks, dangling images', 'caution'], // stopped containers can hold data ['builder', 'builder prune -f', 'Clear build cache', 'safe'],
    ['images', 'image prune -a -f', 'Remove every image not used by a container', 'caution'], ['volumes', 'volume prune -f', pruneAll ? 'Remove unused volumes (their data goes too)' : 'Remove unused unnamed volumes (their data goes too; named ones are kept)', 'caution']]
    .map(([id, args, name, level]) => ({ id: 'docker-quick-' + id, name, level, action: tool('docker', args.split(' ')), cmd: 'docker ' + args, ...(id === 'volumes' ? { bytes: dock.volumePrune } : {}) }));
}
data.docker = dock;

mark('processes');
// ---------- Processes & ports ----------
// first match wins; apps first so their long argument lists don't look like MCP servers
const kinds = [
  [/com\.docker|docker-proxy|vpnkit|qemu-system/i, 'Docker'], [/Cursor\.app|cursor helper/i, 'Cursor'],
  [/Claude\.app|claude-code\/|(^|\/)claude( |$)/i, 'Claude'], [/(^|\/)codex( |$)/i, 'Codex'],
  [/vitest/i, 'Vitest'], [/\bjest\b/i, 'Jest'], [/next(-server| dev)/i, 'Next.js'], [/\bvite\b/i, 'Vite'], [/storybook/i, 'Storybook'],
  [/webpack|esbuild|turbo|nodemon|tsc .*--watch/i, 'Bundler'], [/ms-playwright|chrome-headless|puppeteer/i, 'Browser bot'],
  [/\b(npm|pnpm|yarn|bun)\s+(run\s+)?(dev|start|serve|preview)\b|webpack-dev-server|\b(astro|nuxt|remix|wrangler) dev\b|\brails s(erver)?\b|manage\.py runserver|artisan serve/i, 'Dev server'],
  [/(^|\/)tail\s+-[fF]|\bfswatch\b|\bwatchman\b|chokidar|(^|\/)entr\s/i, 'Watcher'], [/(^|\/)ssh\s(?=.*\s-[A-Za-z]*[LRDN])/, 'SSH tunnel'], [/cloudflared|(^|\/)ngrok\s|localtunnel/i, 'Tunnel'],
  [/ollama/i, 'Ollama'], [/LM Studio|(^|\/)lms /i, 'LM Studio'],
  [/jupyter|ipykernel|uvicorn|gradio|streamlit|fastapi|flask|mlx_lm|http\.server/i, 'Python server'], [/mcp/i, 'MCP'],
  [/Virtualization\.VirtualMachine|limactl|(^|\/)colima /i, 'Docker'], [/(^|\/)python[0-9.]*\s+(?!\/usr\/(share|lib|libexec)\/)\S+\.py\b/i, 'Python'] /* not the desktop's own Python (input methods, applets) */,
];
// Windows: one PowerShell call for processes (start time as ISO text, the same text Stop checks) and the page file
const winPS = await winPSLater.then((o) => { try { return JSON.parse(o || 'null'); } catch { return null; } });
const elapsed = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), t = [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':'); return d ? `${d}-${t}` : t; };
const ps = WIN ? [] : (run('ps', ['axo', 'pid=,ppid=,rss=,etime=,lstart=,pgid=,command=']) || '').split('\n');
const PS_LINE = /^(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(\w{3}\s+\w{3}\s+\d{1,2}\s+[\d:]{8}\s+\d{4})\s+(\d+)\s+(.+)$/;
// [1] pid [2] ppid [3] rss KB [4] elapsed [5] start time [6] command [7] process group
const psRow = (l) => { const m = l.trim().match(PS_LINE); return m && [m[0], m[1], m[2], m[3], m[4], m[5], m[7], m[6]]; };
// Windows rows take the same shape (no process groups there: 0)
const byPid = new Map((WIN ? (winPS?.p || []).filter((x) => x.ProcessId).map((x) => ['', String(x.ProcessId), String(x.ParentProcessId), String(Math.round((x.WorkingSetSize || 0) / 1024)),
  elapsed(Date.now() - Date.parse(x.Started || 0)), x.Started || '', (x.CommandLine || x.Name || '').replace(/\\/g, '/').replace(/"/g, '').replace(/\.exe\b/gi, ''), '0'])
  : ps.map(psRow).filter(Boolean)).map((m) => [+m[1], m]));
// owner of each process: Running lists only yours (system helpers like com.docker.vmnetd run as root and can't be stopped by you)
const mySession = WIN ? (winPS?.p || []).find((x) => x.ProcessId === process.pid)?.SessionId : null; // Windows: your processes run in your session; services in session 0
const sessionOf = new Map((winPS?.p || []).map((x) => [x.ProcessId, x.SessionId]));
const uidOf = WIN ? new Map() : new Map((run('ps', ['axo', 'pid=,uid=']) || '').split('\n').map((l) => l.trim().split(/\s+/).map(Number)).filter((a) => a.length === 2));
const mine = (pid) => FIXTURE || (WIN ? mySession != null && sessionOf.get(pid) === mySession : uidOf.get(pid) === process.getuid());
// Which AI tool session started each process (see AGENTS below). Claude Code puts CLAUDECODE=1, CLAUDE_CODE_SESSION_ID and CLAUDE_PID
// (the claude process running that session) into the environment of everything it starts; other tools leave their own
// markers (see MARKS below). Only those and PWD are read,
// only for your own processes; no other environment value is kept. macOS: `ps eww`; Linux: /proc/<pid>/environ.
const envs = new Map();
const readEnv = (t) => { const e = {}; for (const m of t.matchAll(/(?:^|\s)(CLAUDECODE|CLAUDE_CODE_SESSION_ID|CLAUDE_PID|GEMINI_CLI|CODEX_THREAD_ID|CODEX_CI|CODEX_SANDBOX|VSCODE_PID|PWD)=(.*?)(?=\s[A-Za-z_]\w*=|\n|$)/g)) e[m[1]] = m[2]; return e; };
if (LINUX && !FIXTURE) { for (const pid of byPid.keys()) if (mine(pid)) try { envs.set(pid, readEnv(fs.readFileSync(`/proc/${pid}/environ`, 'utf8').replace(/\0/g, '\n'))); } catch {} }
else if (!WIN) { // a command can span lines: a record starts where a line begins with a known PID and that process's command
  let cur = 0, buf = '';
  for (const l of (run('ps', ['eww', '-ax', '-o', 'pid=,command=']) || '').split('\n')) {
    const id = +(l.match(/^\s*(\d+) /) || [])[1], m = byPid.get(id);
    if (m && l.replace(/^\s*\d+ /, '').startsWith(m[6].slice(0, 40))) { if (cur) envs.set(cur, readEnv(buf)); cur = id; buf = l; } else buf += '\n' + l;
  }
  if (cur) envs.set(cur, readEnv(buf));
}
// The AI tool each process belongs to, for every tool: (1) its parent chain reaches the tool's own process (the general
// method); (2) the tool left a marker in its environment: Claude Code (CLAUDE_PID = the claude running the chat, and the
// chat's id), VS Code and its forks Cursor and Windsurf (VSCODE_PID, set in their terminals, which Cline, Continue and
// Copilot also use), Gemini CLI (GEMINI_CLI=1), Codex (CODEX_THREAD_ID = the thread, CODEX_CI, CODEX_SANDBOX); (3) a tool
// an earlier scan saw as its ancestor (kept in sessions.json, for tools with no marker); (4) same process group as a known one.
// A session is alive while its tool process runs. Nothing is guessed: a leftover with no link says "unknown tool".
const AGENTS = [ // [command, tool, CLI agent (its folder is a session folder)]
  [/claude-code\/|(^|\/)claude( |$)/, 'Claude Code', 1], [/Claude\.app\/Contents\//, 'Claude desktop'], [/(^|\/)codex( |$)|Codex\.app\/Contents\//, 'Codex', 1],
  [/(^|\/)gemini( |$)|@google\/gemini-cli/, 'Gemini CLI', 1], [/Cursor\.app\/Contents\/|(^|\/)cursor(-agent)?( |$)/i, 'Cursor'], [/Windsurf\.app\/Contents\/|(^|\/)windsurf( |$)/i, 'Windsurf'],
  [/Visual Studio Code[^/]*\.app\/Contents\/|(^|\/)code( |$)/, 'VS Code'], [/(^|\/)opencode( |$)/, 'OpenCode', 1], [/(^|\/)aider( |$)|-m aider\b/, 'Aider', 1],
  [/(^|\/)goose( |$)|Goose\.app\/Contents\//, 'Goose', 1], [/(^|\/)amp( |$)|@sourcegraph\/amp/, 'Amp', 1], [/(^|\/)kimi( |$)|kimi-cli/, 'Kimi', 1],
];
const MARKS = [['CLAUDECODE', 'Claude Code'], ['GEMINI_CLI', 'Gemini CLI'], ['CODEX_THREAD_ID', 'Codex'], ['CODEX_CI', 'Codex'], ['CODEX_SANDBOX', 'Codex'], ['VSCODE_PID', 'VS Code-family editor']];
const agentOf = (pid) => { const c = byPid.get(pid)?.[6] || ''; return AGENTS.find(([re]) => re.test(c)); };
const startMs = (pid) => Date.parse(byPid.get(pid)?.[5] || '') || 0;
const sessions = new Map(); // pid -> { tool, id, owner, alive }
for (const [pid, m] of byPid) {
  if (!mine(pid) || agentOf(pid)) continue; // a tool's own processes aren't part of a session
  const e = envs.get(pid) || {}, mark = MARKS.find(([k]) => e[k]);
  let owner = +e.CLAUDE_PID || 0, tool = owner ? 'Claude Code' : '';
  if (!owner) for (let up = byPid.get(+m[2]), i = 0; up && i < 8; up = byPid.get(+up[2]), i++) { const a = agentOf(+up[1]); if (a) { owner = +up[1]; tool = a[1]; break; } }
  if (!owner && +e.VSCODE_PID) owner = +e.VSCODE_PID;
  if (!owner && !mark) continue;
  // alive: the tool process still runs, and started before this one (so a reused PID doesn't count)
  const a = owner && agentOf(owner), alive = !!a && startMs(owner) <= startMs(pid) + 1000;
  sessions.set(pid, { tool: (alive && a[1]) || tool || mark?.[1] || 'unknown tool', id: e.CLAUDE_CODE_SESSION_ID || e.CODEX_THREAD_ID || '', owner, alive, strict: !!e.CLAUDE_PID || !e.CLAUDECODE });
}
// what an earlier scan saw: a process whose tool has exited since loses its parent chain, but the scan that saw both
// remembered which tool (and session) it belonged to. Keyed by PID + start time, so a reused PID never matches.
// ponytail: only as good as the last scan; a tool that started and exited between two scans stays "unknown tool"
const SES_CACHE = L(WIN ? 'AppData/Local/sh.sweepy.app/sessions.json' : LINUX ? '.cache/sh.sweepy.app/sessions.json' : 'Library/Caches/sh.sweepy.app/sessions.json'), st = (pid) => (byPid.get(pid)?.[5] || '').replace(/\s+/g, ' ');
const remembered = (FIXTURE ? FAKE.remembered : readJSON(SES_CACHE)) || {};
for (const pid of byPid.keys()) if (mine(pid) && !sessions.has(pid) && !agentOf(pid)) {
  const c = remembered[`${pid} ${st(pid)}`]; if (!c) continue;
  const [op, ...os] = c.owner.split(' '), alive = st(+op) === os.join(' ') && !!agentOf(+op);
  sessions.set(pid, { tool: c.tool, id: c.id || '', owner: +op, alive, strict: true, via: 'remembered' });
}
if (!FIXTURE) try { // remember every process of an open session (only while it still runs: the file stays small)
  const keep = Object.fromEntries([...sessions].filter(([, x]) => x.alive && x.owner && x.tool !== 'unknown tool').map(([pid, x]) => [`${pid} ${st(pid)}`, { tool: x.tool, id: x.id, owner: `${x.owner} ${st(x.owner)}` }]));
  for (const [k, v] of Object.entries(remembered)) if (st(+k.split(' ')[0]) === k.split(' ').slice(1).join(' ')) keep[k] ||= v;
  fs.mkdirSync(path.dirname(SES_CACHE), { recursive: true }); fs.writeFileSync(SES_CACHE + '.tmp', JSON.stringify(keep)); fs.renameSync(SES_CACHE + '.tmp', SES_CACHE);
} catch {}
// Claude Code gives CLAUDE_PID only to what its Bash tool starts, and those die with that claude process (a resumed chat
// runs in a new one that doesn't know them). Anything else with the chat's id (MCP servers and what they start) lives
// as long as the chat does.
const liveIds = new Set([...sessions.values()].filter((x) => x.alive && x.id).map((x) => x.id));
for (const x of sessions.values()) if (!x.alive && !x.strict && liveIds.has(x.id)) x.alive = true;
// no environment to read (cleared, or not readable): same process group as a process of a session
for (const [pid, m] of byPid) if (mine(pid) && !sessions.has(pid) && !agentOf(pid) && +m[7] > 1) {
  const q = [...byPid.values()].find((x) => x[7] === m[7] && sessions.has(+x[1]));
  if (q) sessions.set(pid, sessions.get(+q[1]));
}
// Sweepy itself (the app and this scan) may have been opened from a chat: never list it
const self = new Set(); for (let p = process.pid; p > 1 && !self.has(p); p = +(byPid.get(p)?.[2] || 0)) self.add(p);
data.processes = [];
for (const m of byPid.values()) {
  const pid = +m[1];
  if (self.has(pid) || self.has(+m[2]) || !mine(pid)) continue;
  const k = kinds.find(([re]) => re.test(m[6].slice(0, 200))), s = sessions.get(pid), cwd = envs.get(pid)?.PWD;
  // anything else a closed session left running (a script, a test worker, a server) is listed too
  if ((!k && !(s && !s.alive)) || /\bps -axo\b/.test(m[6])) continue;
  data.processes.push({ id: 'proc-' + m[1], pid, ppid: +m[2], pgid: +m[7], kind: k ? k[1] : 'Other', rss: +m[3] * 1024, uptime: m[4], cmd: redact(m[6].slice(0, 220)), kill: `kill ${m[1]}`,
    ...(s ? { session: { tool: s.tool, ...(s.id ? { id: s.id } : {}), alive: s.alive, ...(s.owner ? { owner: s.owner } : {}), ...(s.via ? { via: s.via } : {}) } } : {}), ...(cwd ? { cwd: tilde(cwd) } : {}), // owner: the tool PID; cwd: the folder it was started in
    // Stop checks the PID still has this start time, so an old scan can't hit a new process (and no command text is needed)
    action: { kind: 'kill', pid, started: m[5].replace(/\s+/g, ' ') } });
}
data.processes.sort((a, b) => b.rss - a.rss);
// an app's cache while that app is open fills up again right away (and deleting it under a running app can upset it)
{
  const open = new Map([...byPid.values()].map((m) => (m[6].match(/\/([^/]+)\.app\/Contents\/MacOS\//) || [])[1]).filter(Boolean).map((n) => [n.toLowerCase().replace(/[^a-z0-9]/g, ''), n]));
  for (const x of data.mac.filter((x) => x.id.startsWith('mac-cache-'))) {
    const f = x.id.slice(10).toLowerCase(), toks = [f, f.split('.').pop(), f.split(/[-_ ]/)[0]].map((t) => t.replace(/[^a-z0-9]/g, ''));
    const app = toks.map((t) => open.get(t)).find(Boolean);
    if (!app) continue;
    const abs = x.path.replace(/^~/, H);
    Object.assign(x, { level: 'caution', openApp: app, note: `${app} is open, so this cache fills up again while it runs. Quit ${app} first, then clean.`, action: delOr('caution', abs), cmd: show(delOr('caution', abs)) });
  }
}
if (data.processes.some((x) => x.kind === 'Claude')) for (const x of data.caches.filter((x) => ['cache-claude-shell', 'cache-claude-desktop'].includes(x.id))) {
  const abs = x.path.replace(/^~/, H);
  Object.assign(x, { level: 'caution', note: x.id === 'cache-claude-shell' ? 'Claude Code is running, and its open sessions use these. Quit Claude Code first, then clean.' : 'Claude is open, so this cache fills up again while it runs. Quit Claude first, then clean.',
    action: delOr('caution', abs), cmd: show(delOr('caution', abs)) });
}
const agentCwd = new Map(); // pid -> folder each Claude Code / Codex process runs in
// Which chat each Claude Code / Codex process belongs to, read from the apps' own files on this Mac:
// Claude desktop keeps a title per session, Claude in Terminal writes it into the session log, Codex keeps an index.
{
  const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const byId = new Map(), byCwd = new Map(); // byCwd: newest titled session per folder
  const desk = L('Library/Application Support/Claude/claude-code-sessions');
  for (const a of ls(desk)) for (const b of ls(path.join(desk, a.name))) for (const f of ls(path.join(desk, a.name, b.name)).filter((e) => /^local_.*\.json$/.test(e.name))) {
    const d = readJson(path.join(desk, a.name, b.name, f.name));
    if (!d?.title) continue;
    if (d.cliSessionId) byId.set(d.cliSessionId, d.title);
    for (const c of [d.cwd, d.originCwd].filter(Boolean)) if (!byCwd.has(c) || byCwd.get(c).at < (d.lastActivityAt || 0)) byCwd.set(c, { title: d.title, at: d.lastActivityAt || 0 });
  }
  for (const line of (() => { try { return fs.readFileSync(L('.codex/session_index.jsonl'), 'utf8').split('\n'); } catch { return []; } })()) {
    try { const j = JSON.parse(line); if (j.id && j.thread_name) byId.set(j.id, j.thread_name); } catch {}
  }
  const cliTitle = (id) => { // Terminal sessions: last /rename or auto title in ~/.claude/projects/*/<id>.jsonl
    if (!/^[0-9a-f-]{36}$/.test(id)) return null;
    for (const d of ls(L('.claude/projects'))) {
      const f = path.join(L('.claude/projects'), d.name, id + '.jsonl');
      if (!exists(f)) continue;
      const t = (() => { try { const fd = fs.openSync(f, 'r'), size = fs.fstatSync(fd).size, n = Math.min(size, 256e3), buf = Buffer.alloc(n); fs.readSync(fd, buf, 0, n, size - n); fs.closeSync(fd); return buf.toString('utf8'); } catch { return ''; } })();
      const all = [...t.matchAll(/"(?:customTitle|aiTitle|summary)":"((?:[^"\\]|\\.){1,120})"/g)];
      return all.length ? JSON.parse('"' + all.at(-1)[1] + '"') : null;
    }
    return null;
  };
  const agents = data.processes.filter((p) => (p.kind === 'Claude' && !/Claude Helper|Claude\.app\/Contents\/MacOS\/Claude( |$)|chrome_crashpad/.test(byPid.get(p.pid)?.[6] || '')) || p.kind === 'Codex');
  const cwds = agentCwd, cli = [...new Set([...agents.map((p) => p.pid), ...[...byPid.keys()].filter((pid) => mine(pid) && agentOf(pid)?.[2])])]; // every CLI agent's folder
  if (LINUX) for (const pid of cli) { try { cwds.set(pid, fs.readlinkSync(`/proc/${pid}/cwd`)); } catch {} }
  else if (cli.length) for (const l of (run('lsof', ['-a', '-d', 'cwd', '-Fpn', '-p', cli.join(',')], 5000) || '').split('\n').reduce((acc, l) => (l[0] === 'p' ? acc.push([+l.slice(1)]) : l[0] === 'n' && acc.at(-1)?.push(l.slice(1)), acc), [])) cwds.set(l[0], l[1]);
  for (const p of agents) {
    const raw = byPid.get(p.pid)?.[6] || '', cwd = cwds.get(p.pid);
    const id = (raw.match(/--(?:resume|session-id)[= ]([0-9a-f-]{36})|\bresume ([0-9a-f-]{36})/) || []).slice(1).find(Boolean);
    const title = (id && (byId.get(id) || cliTitle(id))) || (cwd && byCwd.get(cwd)?.title) || (cwd && cwd !== H ? path.basename(cwd) : '');
    if (title) p.task = title.slice(0, 80);
  }
  for (const p of agents) if (cwds.get(p.pid)) p.cwd = tilde(cwds.get(p.pid));
  // every process a session started carries that chat's title (closed ones too: it says which chat left it running)
  const titles = new Map();
  for (const p of data.processes.filter((p) => p.session?.id)) {
    const id = p.session.id;
    if (!titles.has(id)) titles.set(id, (byId.get(id) || cliTitle(id) || '').slice(0, 80));
    if (titles.get(id)) p.session.title = titles.get(id);
    if (p.session.alive && !p.task && titles.get(id)) p.chat = titles.get(id);
  }
  // MCP servers and other helpers started by a chat say which one
  for (const p of data.processes.filter((p) => !p.task && !p.chat)) {
    const own = p.session?.alive && data.processes.find((q) => q.pid === sessions.get(p.pid)?.owner && q.task);
    if (own) { p.chat = own.task; continue; }
    for (let up = byPid.get(p.ppid), i = 0; up && i < 4; up = byPid.get(+up[2]), i++) { const a = data.processes.find((q) => q.pid === +up[1] && q.task && q !== p); if (a) { p.chat = a.task; break; } }
  }
  // last resort, folders: a process with no link that was started inside the folder a CLI agent runs in belongs to that
  // agent's open session (in use, never a leftover). Only open sessions: a closed one's folder proves nothing.
  const homes = [...cwds].filter(([pid, d]) => d && d !== H && agentOf(pid)?.[2]);
  for (const p of data.processes.filter((p) => !p.session && p.cwd && !agentOf(p.pid))) {
    const abs = p.cwd.replace(/^~/, H), hit = homes.find(([, d]) => abs === d || abs.startsWith(d + '/'));
    if (hit) p.session = { tool: agentOf(hit[0])[1], alive: true, owner: +hit[0], via: 'folder' };
  }
}
mark('memory');
// ---------- Memory and swap ----------
// A full swap file plus a nearly full disk is what freezes a Mac (seen: 23 GB swap used, 3 GB disk free).
const num = (x) => +(String(x ?? '').match(/[\d.]+/) || [0])[0];
const memsize = num(run('sysctl', ['-n', 'hw.memsize'], 3000));
const swap = run('sysctl', ['-n', 'vm.swapusage'], 3000) || ''; // "total = 23552.00M  used = 23241.00M  free = 311.00M  (encrypted)"
const swapMB = (k) => num((swap.match(new RegExp(k + ' = ([\\d.]+)M')) || [])[1]) * 1048576;
const pressure = (await pressureLater) || ''; // last line: "System-wide memory free percentage: 29%"
data.memory = WIN ? (() => { // the page file is Windows' swap
  if (FIXTURE) return null;
  const f = winPS?.f || [], mb = (k) => f.reduce((t, x) => t + (x[k] || 0), 0) * 1048576;
  return { total: os.totalmem(), swapTotal: mb('AllocatedBaseSize'), swapUsed: mb('CurrentUsage'), freePct: Math.round(100 * os.freemem() / os.totalmem()) };
})() : LINUX ? (() => { // MemAvailable is what Linux can hand out without swapping
  if (FIXTURE) return null;
  const mi = {}; try { for (const m of fs.readFileSync('/proc/meminfo', 'utf8').matchAll(/^(\w+):\s+(\d+)/gm)) mi[m[1]] = +m[2] * 1024; } catch {}
  return mi.MemTotal ? { total: mi.MemTotal, swapTotal: mi.SwapTotal || 0, swapUsed: (mi.SwapTotal || 0) - (mi.SwapFree || 0), freePct: Math.round(100 * (mi.MemAvailable || 0) / mi.MemTotal) } : null;
})() : memsize ? { total: memsize, swapTotal: swapMB('total'), swapUsed: swapMB('used'), freePct: num((pressure.match(/free percentage:\s*(\d+)/) || [])[1]) } : null;
data.ports = [];
const seen = new Set();
const ssOut = LINUX ? run('ss', ['-Htlnp'], 8000) : null; // Linux: ss (iproute2); lsof if ss is missing
const listens = WIN ? netstat().filter(listening).map(([, local, , pid]) => [local.split(':').pop(), pid, (byPid.get(+pid)?.[6] || '?').split(/[ /]/).filter(Boolean).pop()])
  : ssOut != null // [port, pid, name]; ss shows the process only for your own servers
  ? ssOut.split('\n').map((l) => { const c = l.trim().split(/\s+/), u = l.match(/\("([^"]+)",pid=(\d+)/); return [(c[3] || '').split(':').pop(), u ? u[2] : '0', u ? u[1] : 'system services', /^(\*|0\.0\.0\.0|\[::\]):/.test(c[3] || '')]; })
  : (run('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN'], 8000) || '').split('\n').slice(1).map((line) => { const p = line.split(/\s+/); return [(p[8] || '').split(':').pop(), p[1], p[0], /^(\*|0\.0\.0\.0|\[::\]):/.test(p[8] || '')]; });
for (const [port, pid, pname, open] of listens) {
  const p = [pname, pid];
  if (!port || seen.has(port + p[1])) continue;
  seen.add(port + p[1]);
  const pm = byPid.get(+p[1]), cmd = pm ? pm[6] : '';
  // macOS's own listeners (AirPlay receiver, Handoff…) are never offered; your own apps get a Stop
  const apple = !cmd || /^\/(System|usr\/libexec|usr\/sbin|sbin)\//.test(cmd) || !mine(+p[1]); // macOS's own, or not yours to stop
  data.ports.push({ port: +port, pid: +p[1], name: p[0].replace(/\\x20/g, ' '), cmd: redact(cmd.slice(0, 220)), network: !!open, // listens on every network, not just this Mac
    action: apple ? null : { kind: 'kill', pid: +p[1], started: pm[5].replace(/\s+/g, ' ') } });
}
data.ports.sort((a, b) => a.port - b.port);
for (const p of data.processes) { const ports = data.ports.filter((x) => x.pid === p.pid).map((x) => x.port); if (ports.length) p.ports = ports; }

// Leftovers: what a closed AI tool session left running (dev servers, watchers, tunnels, test runners, browsers,
// scripts), one item per session; and test runners, bundlers and browser bots whose parent has exited (parent PID 1).
// Seen on a real Mac: 37 vitest workers holding 2.6 GB, with swap full.
// Apps and engines people run on purpose (Docker, Ollama…) are never leftovers, even when a chat started them.
const STAYS = ['Claude', 'Codex', 'Cursor', 'Docker', 'Ollama', 'LM Studio'];
// no link at all: dev tooling whose parent has exited (parent PID 1) is a leftover of an unknown tool
const LEFTOVER = ['Vitest', 'Jest', 'Bundler', 'Browser bot', 'Next.js', 'Vite', 'Storybook', 'Dev server', 'Watcher', 'Tunnel', 'SSH tunnel'];
const left = new Map();
for (const p of data.processes) {
  if (STAYS.includes(p.kind) || p.session?.alive) continue;
  const o = p.session?.owner, key = p.session ? 's-' + (p.session.id || `${p.session.tool.replace(/\W+/g, '-')}-${o || p.pgid}`) : p.ppid === 1 && LEFTOVER.includes(p.kind) ? 'unknown-' + (p.cwd || p.kind) : null; // unknown tool: grouped by folder
  if (!key) continue;
  if (!p.session) p.session = { tool: 'unknown tool', alive: false }; // parent gone, no marker: say so, don't guess
  p.leftover = true; (left.get(key) || left.set(key, []).get(key)).push(p);
}
data.leftovers = [...left].map(([key, list]) => {
  const ses = list[0].session, n = list.length, es = n > 1 ? 'es' : '', ports = list.flatMap((p) => p.ports || []), known = ses.tool !== 'unknown tool';
  const from = ses.title ? `${ses.tool}’s closed chat “${ses.title}”` : known ? `a closed ${ses.tool} session${ses.id ? ' ' + ses.id.slice(0, 8) : ''}` : 'an unknown tool';
  return { id: 'left-' + key, kind: known ? 'Session' : list[0].kind, tool: ses.tool, count: n, rss: list.reduce((t, p) => t + p.rss, 0), group: 'Running',
    level: ports.length ? 'caution' : 'safe', session: ses, ...(ports.length ? { ports } : {}),
    name: known ? `${n} leftover process${es} from ${from}` : n > 1 ? `${n} leftover processes${list[0].cwd ? ' in ' + list[0].cwd : ''} (unknown tool)` : `1 leftover ${list[0].kind} process${list[0].cwd ? ' in ' + list[0].cwd : ''} (unknown tool)`,
    note: (known ? `The ${ses.tool} session that started ${n > 1 ? 'these' : 'it'} has ended.` : `${n > 1 ? 'Their' : 'Its'} parent process has exited; no AI tool marker says which tool started ${n > 1 ? 'them' : 'it'}.`)
      + (ports.length ? ` Still holds port ${ports.map((x) => ':' + x).join(' ')}: stop ${n > 1 ? 'them' : 'it'} unless you still use ${n > 1 ? 'them' : 'it'} in the browser.` : ` Nothing is using ${n > 1 ? 'them' : 'it'}.`),
    procs: list.map((p) => ({ pid: p.pid, kind: p.kind, rss: p.rss, uptime: p.uptime, ...(p.ports ? { ports: p.ports } : {}), cmd: p.cmd.slice(0, 120) })),
    action: list.map((p) => p.action), cmd: 'kill ' + list.map((p) => p.pid).join(' ') };
}).sort((a, b) => b.rss - a.rss);

data.privacy = await privacyLater;

mark('ai');
// ---------- AI harnesses: skills, MCP servers, plugins, agents, and how each tool is paid for ----------
// Safety: only names, descriptions and yes/no facts are kept. Secret VALUES never leave this script.
const ai = { skills: [], mcp: [], plugins: [], agents: [], commands: [], clis: [] };
const readText = (p, max = 200e3) => { try { const b = fs.readFileSync(p); return b.subarray(0, max).toString('utf8'); } catch { return ''; } };
const levelOf = (flags) => flags.some((f) => f.level === 'risky') ? 'risky' : flags.some((f) => f.level === 'review') ? 'review' : 'ok';

function walk(dir, depth = 3, out = []) {
  for (const e of ls(dir)) {
    if (out.length > 400 || e.name === 'node_modules' || e.name.startsWith('.git')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (depth > 0) walk(p, depth - 1, out); } else out.push(p);
  }
  return out;
}
function frontmatter(md) {
  const fm = (md.match(/^---\s*\n([\s\S]*?)\n---/) || [])[1] || '';
  const get = (k) => {
    const m = fm.match(new RegExp('^' + k + ':\\s*(.*)$', 'm'));
    if (!m) return '';
    let v = m[1].trim();
    if (/^[>|]-?$/.test(v)) v = fm.slice(fm.indexOf(m[0]) + m[0].length).split('\n').filter((l) => /^\s+\S/.test(l)).slice(0, 4).map((l) => l.trim()).join(' ');
    return v.replace(/^["']|["']$/g, '');
  };
  return { name: get('name'), description: get('description') || (md.replace(/^---[\s\S]*?---/, '').match(/^[^#\n].{20,}$/m) || [''])[0] };
}
function inspectSkill(dir, name, harness, source) {
  const md = readText(path.join(dir, 'SKILL.md'));
  const files = walk(dir);
  const scripts = files.filter((f) => /\.(sh|bash|zsh|py|js|mjs|cjs|ts|rb|ps1)$/i.test(f));
  const uncomment = (t) => (t || '').replace(/^\s*(#|\/\/|\*|--\s).*$/gm, ''); // comments may say "sudo" without running it
  const code = scripts.slice(0, 20).map((f) => uncomment(readText(f, 100e3))).join('\n');
  const RISKY = /rm -rf\s+[~/$]|\bsudo\b|chmod\s+777|\beval\s*\(|curl[^\n|]*\|\s*(ba|z)?sh/i;
  const flags = [];
  // every warning names the file and line that set it off, so you can judge it yourself
  // a line counts only if it does the thing, not if it says not to ("Never sudo", "without sudo", a list of commands to block)
  const NEG = /\b(never|without|don'?t|do not|avoid|no need|instead of|refuse[sd]?|block(ed|s)?|deny|denied|prevent|forbid|dangerous|not allowed)\b/i;
  const lineHit = (re, t) => (t || '').split('\n').find((l) => re.test(l) && !NEG.test(l));
  const hit = (re, list) => { for (const f of list) { const l = lineHit(re, f === md ? md : uncomment(readText(f, 100e3)));
    if (l) return ` (${f === md ? 'SKILL.md' : path.relative(dir, f)}: "${l.trim().slice(0, 90)}")`; } return ''; };
  // a real outside address (a host with a dot), not localhost, an XML namespace or a font link
  const NET = /\b(curl|wget)\s+['"-]?\w|fetch\(|requests\.(get|post)|urlopen|https?:\/\/(?!localhost|127\.0\.0\.1|www\.w3\.org|example\.com|fonts\.(googleapis|gstatic)\.com)[a-z0-9-]+\.[a-z]/i;
  if (scripts.length) flags.push({ level: 'ok', text: `Comes with ${scripts.length} script file${scripts.length > 1 ? 's' : ''} it can run on your Mac` });
  if (lineHit(RISKY, code)) flags.push({ level: 'risky', text: 'Its scripts use powerful commands (deleting files, sudo, eval or running downloaded code)' + hit(RISKY, scripts.slice(0, 20)) });
  else if (lineHit(RISKY, md)) flags.push({ level: 'review', text: 'Its instructions mention powerful commands (delete, sudo, eval)' + hit(RISKY, [md]) });
  if (lineHit(NET, code)) flags.push({ level: 'review', text: 'Its scripts reach the internet' + hit(NET, scripts.slice(0, 20)) });
  // ponytail: instructions that mention curl/wget are normal for most skills (45 of 60 flags were this): a note, not a warning
  else if (lineHit(/\b(curl|wget)\s+\S/, md)) flags.push({ level: 'ok', text: 'Its instructions download things from the internet' + hit(/\b(curl|wget)\s+\S/, [md]) });
  if (/(api[_-]?key|secret|token)\s*[:=]\s*['"][A-Za-z0-9_\-]{20,}['"]/i.test(md + code)) flags.push({ level: 'risky', text: 'Looks like a secret key is written inside it' });
  const fm = frontmatter(md);
  return { id: 'skill:' + harness + ':' + source + ':' + name, kind: 'skill', name: fm.name || name, harness, source,
    description: fm.description.slice(0, 400), path: tilde(dir), files: files.length,
    scripts: scripts.slice(0, 12).map((f) => path.relative(dir, f)), flags, level: levelOf(flags),
    text: redact(md.slice(0, 6000) + scripts.slice(0, 3).map((f) => `\n\n--- ${path.relative(dir, f)} ---\n` + readText(f, 2500)).join('')) };
}
const skillsIn = (dir, harness, source) => ls(dir).filter((e) => e.isDirectory() || e.isSymbolicLink())
  .filter((e) => exists(path.join(dir, e.name, 'SKILL.md'))).map((e) => inspectSkill(path.join(dir, e.name), e.name, harness, source));

ai.skills.push(...skillsIn(L('.claude/skills'), 'claude-code', 'Personal'));
const pcache = L('.claude/plugins/cache');
const enabled = readJSON(L('.claude/settings.json'))?.enabledPlugins || {};
for (const m of ls(pcache)) for (const p of ls(path.join(pcache, m.name))) {
  if (!p.isDirectory()) continue;
  const base = path.join(pcache, m.name, p.name);
  const vers = ls(base).filter((v) => v.isDirectory()).map((v) => path.join(base, v.name)).sort();
  const root = [...vers].reverse().find((d) => exists(path.join(d, '.claude-plugin')) || exists(path.join(d, 'skills'))) || base;
  const meta = readJSON(path.join(root, '.claude-plugin/plugin.json')) || {};
  const count = (d) => ls(path.join(root, d)).length;
  const hooks = exists(path.join(root, 'hooks')) || !!meta.hooks;
  const pmcp = readJSON(path.join(root, '.mcp.json'))?.mcpServers || meta.mcpServers;
  const flags = [];
  if (hooks) flags.push({ level: 'review', text: 'Has hooks: runs its own commands automatically when Claude Code starts or uses tools' });
  if (pmcp && typeof pmcp === 'object') flags.push({ level: 'review', text: `Starts ${Object.keys(pmcp).length} MCP server(s) of its own` });
  const skills = skillsIn(path.join(root, 'skills'), 'claude-code', 'Plugin: ' + p.name);
  if (skills.some((k) => k.level === 'risky')) flags.push({ level: 'risky', text: 'One of its skills uses risky commands' });
  const key = Object.keys(enabled).find((k) => k.startsWith(p.name + '@'));
  ai.plugins.push({ id: 'plugin:' + m.name + ':' + p.name, kind: 'plugin', name: p.name, harness: 'claude-code', source: m.name,
    description: (meta.description || '').slice(0, 400), version: meta.version || path.basename(root), author: meta.author?.name || meta.author || '',
    enabled: key ? !!enabled[key] : null, path: tilde(root),
    parts: { skills: count('skills'), commands: count('commands'), agents: count('agents'), hooks, mcp: pmcp ? Object.keys(pmcp).length : 0 },
    flags, level: levelOf(flags),
    text: redact(JSON.stringify(meta).slice(0, 2000) + '\n' + ['hooks/hooks.json', 'README.md'].map((f) => readText(path.join(root, f), 2500)).join('\n')) });
  ai.skills.push(...skills);
}
ai.skills.push(...skillsIn(L('.codex/skills'), 'codex', 'Personal'));
ai.skills.push(...skillsIn(L('.gemini/skills'), 'gemini', 'Personal'));
ai.skills.push(...skillsIn(L('.config/opencode/skill'), 'opencode', 'Personal'));
ai.skills.push(...skillsIn(L('.agents/skills'), 'agents', 'Shared (.agents)'));
const mdNames = (d) => ls(d).filter((e) => e.name.endsWith('.md')).map((e) => { const t = readText(path.join(d, e.name), 20e3); return { name: e.name.replace(/\.md$/, ''), description: frontmatter(t).description.slice(0, 300), path: tilde(path.join(d, e.name)), text: redact(t.slice(0, 6000)) }; });
ai.agents = mdNames(L('.claude/agents')).map((x) => ({ ...x, id: 'agent:' + x.name, kind: 'agent', harness: 'claude-code', flags: [], level: 'ok' }));
ai.commands = mdNames(L('.claude/commands')).map((x) => ({ ...x, id: 'cmd:' + x.name, kind: 'command', harness: 'claude-code', flags: [], level: 'ok' }));

function addMcp(servers, harness, source, cwd) {
  for (const [name, s] of Object.entries(servers || {})) {
    if (!s || typeof s !== 'object') continue;
    const url = s.url || s.serverUrl || '';
    const type = s.type || (url ? (/sse/i.test(url) ? 'sse' : 'http') : 'stdio');
    const args = (s.args || []).map(String);
    const env = Object.entries(s.env || {}), headers = Object.keys(s.headers || {});
    const keys = env.filter(([k, v]) => SECRET_NAME.test(k) && v && !/^\$\{?\w+\}?$/.test(String(v))).map(([k]) => k);
    const flags = [];
    if (url && /[?&][\w-]*(key|token|secret|auth)[\w-]*=[^&#]{8,}/i.test(url)) flags.push({ level: 'review', text: 'Your API key is part of the server address (URL), saved as plain text in the config file' });
    if (url && /^http:\/\//.test(url) && !/localhost|127\.0\.0\.1/.test(url)) flags.push({ level: 'risky', text: 'Talks to a server without encryption (http, not https)' });
    else if (url && !/localhost|127\.0\.0\.1/.test(url)) flags.push({ level: 'ok', text: 'Runs on an outside server: ' + new URL(url).host });
    if (/^(npx|bunx|pnpm|uvx|pipx)$/.test(path.basename(s.command || ''))) {
      const pkg = args.find((x) => !x.startsWith('-') && x !== 'dlx' && x !== 'run');
      if (pkg && !/@[\d^~]/.test(pkg.replace(/^@[^/]+\//, '')) && !/==/.test(pkg)) flags.push({ level: 'review', text: `Downloads the newest "${pkg}" every time it starts (version not pinned)` });
    }
    if (keys.length) flags.push({ level: 'review', text: `Your API key (${keys.join(', ')}) is saved as plain text in the config file` });
    if (/docker/.test(s.command || '') && args.includes('--privileged')) flags.push({ level: 'risky', text: 'Runs a Docker container with full access to your Mac' });
    ai.mcp.push({ id: 'mcp:' + harness + ':' + source + ':' + name, kind: 'mcp', name, harness, source, type,
      target: redact(url || [s.command, ...args].filter(Boolean).join(' ')).slice(0, 220),
      env: env.map(([k]) => k), headers, auth: keys.length || headers.some((h) => SECRET_NAME.test(h)) ? 'byok' : url ? 'login' : 'none',
      disabled: !!s.disabled, cwd, flags, level: levelOf(flags),
      text: redact(JSON.stringify({ name, type, command: s.command, args, url, envNames: env.map(([k]) => k), headerNames: headers })) });
  }
}
const cj = readJSON(L('.claude.json'));
if (cj) {
  addMcp(cj.mcpServers, 'claude-code', 'All projects');
  for (const [proj, v] of Object.entries(cj.projects || {})) addMcp(v.mcpServers, 'claude-code', 'Project: ' + path.basename(proj), proj);
}
const desktopCfg = L('Library/Application Support/Claude/claude_desktop_config.json');
addMcp(readJSON(desktopCfg)?.mcpServers, 'claude-desktop', 'Desktop app');
addMcp(readJSON(L('.cursor/mcp.json'))?.mcpServers, 'cursor', 'Global');
addMcp(readJSON(L('.codeium/windsurf/mcp_config.json'))?.mcpServers, 'windsurf', 'Global');
const gem = readJSON(L('.gemini/settings.json'));
addMcp(gem?.mcpServers, 'gemini', 'Global');
addMcp(readJSON(L('Library/Application Support/Code/User/mcp.json'))?.servers, 'vscode', 'User');
addMcp(readJSON(L('.kimi/mcp.json'))?.mcpServers, 'kimi', 'Global');
addMcp(readJSON(L('.config/goose/mcp.json'))?.mcpServers, 'goose', 'Global');
addMcp(readJSON(L('.pi/agent/mcp.json'))?.mcpServers, 'pi', 'Global');
{ // OpenCode: "mcp": { name: { type, command: [...], url } }
  const oc = readJSON(L('.config/opencode/opencode.json'))?.mcp || {};
  addMcp(Object.fromEntries(Object.entries(oc).map(([k, v]) => [k, { ...v, type: v.type === 'remote' ? 'http' : 'stdio', command: Array.isArray(v.command) ? v.command[0] : v.command, args: Array.isArray(v.command) ? v.command.slice(1) : v.args }])), 'opencode', 'Global');
}
try {
  const toml = fs.readFileSync(L('.codex/config.toml'), 'utf8');
  const servers = {};
  for (const m of toml.matchAll(/^\[mcp_servers\.([^\]]+)\]\s*\n([\s\S]*?)(?=^\[|$(?![\s\S]))/gm)) {
    const body = m[2], get = (k) => (body.match(new RegExp('^' + k + '\\s*=\\s*"([^"]*)"', 'm')) || [])[1];
    const args = (body.match(/^args\s*=\s*\[([^\]]*)\]/m) || [])[1];
    const env = (body.match(/^env\s*=\s*\{([^}]*)\}/m) || [])[1];
    if (m[1].endsWith('.env')) { const p = servers[m[1].slice(0, -4)]; if (p) for (const x of body.matchAll(/^"?(\w+)"?\s*=\s*"([^"]*)"/gm)) p.env[x[1]] = x[2]; continue; } // [mcp_servers.<name>.env]
    if (m[1].includes('.')) continue; // other sub-tables of a server are settings, not servers
    servers[m[1]] = { command: get('command'), url: get('url'), args: args ? [...args.matchAll(/"([^"]*)"/g)].map((x) => x[1]) : [],
      env: env ? Object.fromEntries([...env.matchAll(/"?(\w+)"?\s*=\s*"([^"]*)"/g)].map((x) => [x[1], x[2]])) : {} };
  }
  addMcp(servers, 'codex', 'Global');
} catch {}

// How each harness is paid for: a subscription login, or your own API key (BYOK). Only yes/no is kept.
const shellHas = (v) => (run(SH, ['-ic', `[ -n "$${v}" ] && echo set`], 5000) || '').includes('set');
const claudeSettings = readJSON(L('.claude/settings.json')) || {};
const ccKey = shellHas('ANTHROPIC_API_KEY') || !!claudeSettings.apiKeyHelper || !!claudeSettings.env?.ANTHROPIC_API_KEY;
const ccSub = !!cj?.oauthAccount;
const codexAuth = readJSON(L('.codex/auth.json'));
const gemAuth = gem?.security?.auth?.selectedType || gem?.selectedAuthType || '';
const auth = (kind, note) => ({ kind, note });
const HARNESS = [
  ['claude-code', 'Claude Code', '✳️', exists(L('.claude')) || !!cj,
    ccKey && ccSub ? auth('both', 'Signed in to a Claude plan, but an API key is also set, and the API key wins: usage is billed to that key.')
      : ccKey ? auth('byok', 'Uses your own Anthropic API key, billed per use.') : ccSub ? auth('subscription', 'Signed in with a Claude plan (Pro/Max/Team).') : auth('unknown', 'Not signed in yet.')],
  ['claude-desktop', 'Claude Desktop', '🖥️', exists(L('Library/Application Support/Claude')), auth('subscription', 'Uses your claude.ai account.')],
  ['codex', 'Codex', '🧬', exists(L('.codex')),
    codexAuth?.OPENAI_API_KEY ? auth('byok', 'Uses your own OpenAI API key, billed per use.') : codexAuth?.tokens ? auth('subscription', 'Signed in with ChatGPT (Plus/Pro/Team).') : auth('unknown', 'Not signed in yet.')],
  ['gemini', 'Gemini CLI', '✨', exists(L('.gemini')),
    /api-key/.test(gemAuth) ? auth('byok', 'Uses your own Gemini API key.') : /vertex/.test(gemAuth) ? auth('byok', 'Uses Google Cloud (Vertex AI) billing.') : /oauth/.test(gemAuth) ? auth('subscription', 'Signed in with a Google account.') : auth('unknown', 'Sign-in type not found.')],
  ['cursor', 'Cursor', '🖱️', exists(L('.cursor')), auth('unknown', 'Cursor keeps its account inside the app; open Cursor settings to see if you added your own keys.')],
  ['vscode', 'VS Code', '📝', exists(L('Library/Application Support/Code/User')), auth('unknown', 'Depends on which AI extension you use.')],
  ['windsurf', 'Windsurf', '🏄', exists(L('.codeium/windsurf')), auth('unknown', 'Account kept inside the app.')],
  ['kimi', 'Kimi CLI', '🌙', exists(L('.kimi')), auth('unknown', '')],
  ['opencode', 'OpenCode', '⌘', exists(L('.config/opencode')) || exists(L('.local/share/opencode')), auth('unknown', '')],
  ['goose', 'Goose', '🪿', exists(L('.config/goose')), auth('unknown', '')],
  ['pi', 'Pi', 'π', exists(L('.pi/agent')), auth('unknown', '')],
  ['amp', 'Amp', '⚡', exists(L('.local/share/amp')) || exists(L('.config/amp')), auth('unknown', '')],
  ['agents', 'Shared skills', '◆', exists(L('.agents/skills')), auth('unknown', '')],
];
ai.harnesses = HARNESS.map(([id, name, emoji, installed, a]) => ({ id, name, emoji, installed, auth: a,
  items: [...ai.skills, ...ai.mcp, ...ai.plugins, ...ai.agents, ...ai.commands].filter((x) => x.harness === id).length }))
  .filter((h) => h.installed); // every AI tool on this Mac, even with nothing plugged in (the AI apps page shows how each is billed)

for (const [bin, label] of [['claude', 'Claude Code'], ['codex', 'Codex CLI'], ['gemini', 'Gemini CLI'], ['ollama', 'Ollama'], ['lms', 'LM Studio'], ['aider', 'Aider'], ['cursor', 'Cursor'], ['opencode', 'OpenCode'], ['goose', 'Goose'], ['uv', 'uv'], ['docker', 'Docker'], ['bun', 'Bun'], ['pnpm', 'pnpm']]) {
  if (has(bin)) ai.clis.push(label);
}
ai.ollama = (run('ollama', ['list'], 5000) || '').split('\n').slice(1).filter(Boolean).map((l) => {
  const p = l.split(/\s{2,}/);
  return { id: 'ollama-' + p[0], name: p[0], size: p[2], modified: p[3], action: tool('ollama', ['rm', p[0]]), cmd: show(tool('ollama', ['rm', p[0]])) };
});
// how to remove each AI add-on, and how to show it in Finder (typed actions, see `del`/`tool` above)
for (const x of [...ai.skills, ...ai.mcp, ...ai.plugins, ...ai.agents, ...ai.commands]) {
  const abs = x.path ? x.path.replace(/^~/, H) : null;
  x.remove = x.kind === 'mcp' ? (x.harness === 'claude-code' ? tool('claude', x.cwd ? ['mcp', 'remove', x.name] : ['mcp', 'remove', x.name, '-s', 'user'], x.cwd) : ['codex', 'pi'].includes(x.harness) ? tool(x.harness, ['mcp', 'remove', x.name]) : null)
    : x.kind === 'plugin' ? tool('claude', ['plugin', 'uninstall', `${x.name}@${x.source}`])
    : String(x.source).startsWith('Plugin') ? null : abs ? toTrash(abs) : null; // your own skills/agents: to the Trash
  x.removeCmd = show(x.remove);
  if (abs) x.reveal = { kind: 'reveal', path: abs };
}
data.ai = ai;

mark('projects');
// ---------- Projects: node_modules, .venv, vitest cache ----------
const found = (await projectFind) || '';
const dirs = found.split('\n').filter(Boolean).filter((d) => !here || !d.startsWith(here))
  .filter((d) => path.basename(d) !== 'target' || exists(path.join(path.dirname(d), 'Cargo.toml'))) // only Rust build folders are called target/ safely
  .filter((d) => !/^\.?venv/.test(path.basename(d)) || exists(path.join(d, 'pyvenv.cfg'))) // a venv-named folder counts only if it is one
  .slice(0, 150);
const vit = dirs.filter((d) => d.endsWith('node_modules')).flatMap((d) => [path.join(d, '.vite/vitest'), path.join(d, '.vitest')]).filter(exists);
const ds = await sizesCached([...dirs, ...vit]);
// node_modules of a project touched in the last 14 days is "Careful": you're probably still working on it.
// ponytail: project folder mtime (changes when files are added/removed at its top level); git activity if this misjudges
const recent = (d) => { try { return Date.now() - fs.statSync(path.dirname(d)).mtimeMs < 14 * 864e5; } catch { return false; } };
// how to get it back: a lockfile or requirements next to it means one command rebuilds it
const REBUILD = { venv: [['uv.lock', 'uv sync'], ['poetry.lock', 'poetry install'], ['Pipfile.lock', 'pipenv install'], ['requirements.txt', 'pip install -r requirements.txt'], ['pyproject.toml', 'pip install -e .'], ['environment.yml', 'conda env create']],
  node_modules: [['pnpm-lock.yaml', 'pnpm install'], ['yarn.lock', 'yarn'], ['bun.lockb', 'bun install'], ['package-lock.json', 'npm ci'], ['package.json', 'npm install']] };
const rebuildNote = (d) => { const k = /\/\.?venv[^/]*$/.test(d) ? 'venv' : path.basename(d) === 'node_modules' ? 'node_modules' : null; if (!k) return null;
  const hit = REBUILD[k].find(([f]) => exists(path.join(path.dirname(d), f)));
  return hit ? `Can be rebuilt: ${hit[0]} is next to it (run \`${hit[1]}\`).` : k === 'venv' ? 'No lockfile or requirements file next to it: deleting it loses the packages in this environment.' : 'No package.json next to it: check before deleting.'; };
const baseName = (d) => path.basename(path.dirname(d)), dupe = (d) => dirs.filter((x) => baseName(x) === baseName(d) && x !== d).length > 0;
data.projects = dirs.filter((d) => ds[d]).map((d) => ({
  id: 'proj-' + d, project: dupe(d) ? `${path.basename(path.dirname(path.dirname(d)))}/${baseName(d)}` : baseName(d), name: `${baseName(d)} · ${path.basename(d)}`, group: 'Projects', path: path.dirname(d).replace(H, '~'),
  kind: /\/\.?venv[^/]*$/.test(d) ? '.venv' : path.basename(d), folder: path.basename(d), note: rebuildNote(d) || undefined, bytes: ds[d], mtime: (() => { try { return fs.statSync(path.dirname(d)).mtimeMs; } catch { return 0; } })(), ...((level) => ({ level, action: delOr(level, d), cmd: show(delOr(level, d)) }))(/\/\.?venv[^/]*$/.test(d) || recent(d) ? 'caution' : 'safe'),
})).sort((a, b) => b.bytes - a.bytes);
const covered2 = cacheDefs.map((x) => x[3]);
const mfiles = ((await modelFind) || '').split('\n').filter(Boolean).filter((f) => !covered2.some((c) => f.startsWith(c + '/')) && !f.startsWith(here));
const mby = new Map(); for (const f of mfiles) { let b = 0; try { b = fs.statSync(f).size; } catch {} if (b) (mby.get(path.dirname(f)) || mby.set(path.dirname(f), []).get(path.dirname(f))).push([f, b]); }
// one file: name it after the file ("qwen8b-base-Q4_K_M.gguf" → "qwen8b-base model", Q4_K_M in the note); generic names like model.safetensors keep the folder's name
const QUANT = /[-_.]((?:I?Q\d(?:_[A-Z0-9]+)*)|B?F16|FP16|F32)$/i;
const modelName = (d, fs2) => { if (fs2.length > 1) return [`${path.basename(d)} · ${fs2.length} model files`, '']; const stem = path.basename(fs2[0][0], path.extname(fs2[0][0])), m = stem.match(QUANT), base = m ? stem.slice(0, m.index) : stem;
  return /^(model|pytorch_model|diffusion_pytorch_model|ggml-model|weights|consolidated)\b/i.test(base) || !base ? [`${path.basename(d)} · 1 model file`, ''] : [`${base} model`, m ? m[1] + ' ' : '']; };
data.caches.push(...[...mby].map(([d, fs2]) => ({ id: 'model-' + d, name: modelName(d, fs2)[0], group: 'Models', path: tilde(d),
  bytes: fs2.reduce((t, [, b]) => t + b, 0), level: 'caution', note: `${modelName(d, fs2)[1]}${fs2.map(([f]) => path.extname(f).slice(1)).filter((v, i, a) => a.indexOf(v) === i).join(', ')} weights in ${tilde(d)}, outside the usual model caches. ${fs2.length > 1 ? 'They go' : 'It goes'} to the Trash; the folder stays.`,
  action: toTrash(...fs2.map(([f]) => f)), cmd: show(toTrash(...fs2.map(([f]) => f))) })));
data.vitest = vit.map((d) => ({ id: 'vitest-' + d, project: path.basename(path.dirname(path.dirname(d).replace(/\/node_modules$/, ''))) || d, group: 'Testing', level: 'safe', path: d.replace(H, '~'), bytes: ds[d] || 0, action: del(d), cmd: `rm -rf ${q(d)}` }));

mark('hidden');
// ---------- Hidden space: big things outside the usual cache folders ----------
// Seen on one Mac in one day: a 104 GB local database, a 39 GB VM disk, an 11.5 GB AI app VM, 6 GB of unknown ~/.cache folders.
data.hidden = [];
const hid = (o) => { if (o.bytes > 0) data.hidden.push(o); };
const fmtB = (b) => { const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (b >= 1000 && i < 4) { b /= 1000; i++; } return (b >= 100 || !i ? b.toFixed(0) : b.toFixed(1)) + ' ' + u[i]; };
const atLeast = (n) => (FIXTURE ? 1 : n); // size floors; the test fixture uses tiny files
const mtimeOf = (d) => { let t = 0; try { t = fs.statSync(d).mtimeMs; } catch {} for (const e of ls(d).slice(0, 300)) { try { t = Math.max(t, fs.statSync(path.join(d, e.name)).mtimeMs); } catch {} } return t; };
const daysAgo = (t) => (t ? Math.floor((Date.now() - t) / 864e5) : null);

// Local databases (Homebrew). Never deleted as files: that breaks the server. MySQL ones are dropped through the mysql client.
const MYSQL = [...byPid.values()].some((m) => /mariadbd/.test(m[6])) || exists('/opt/homebrew/opt/mariadb') ? 'MariaDB' : 'MySQL';
for (const v of (FIXTURE ? [L('brew/var')] : ['/opt/homebrew/var', '/usr/local/var']).filter(exists)) {
  const my = path.join(v, 'mysql');
  const dbs = ls(my).filter((e) => e.isDirectory() && !/^(mysql|sys|performance_schema|information_schema|#.*)$/.test(e.name)).map((e) => path.join(my, e.name));
  const dz = await sizes(dbs);
  for (const d of dbs.filter((d) => dz[d] > atLeast(20e6))) {
    const name = path.basename(d).replace(/@([0-9a-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))); // MySQL writes "-" as @002d
    hid({ id: 'db-mysql-' + name, group: 'Local Databases', name: `${MYSQL} · ${name}`, path: tilde(d), bytes: dz[d], level: 'caution', lastUsed: daysAgo(mtimeOf(d)),
      note: 'A database on this Mac, dropped through MySQL itself (deleting its folder would break the server). Permanent: it does not go to the Trash.',
      action: /^[A-Za-z0-9_$-]+$/.test(name) ? tool('mysql', ['-u', 'root', '-e', 'DROP DATABASE `' + name + '`']) : null, cmd: `mysql -u root -e ${q('DROP DATABASE `' + name + '`')}` });
  }
  for (const e of ls(v).filter((e) => /^(postgres(ql(@\d+)?)?|mongodb)$/.test(e.name))) {
    const d = path.join(v, e.name), b = (await sizes([d]))[d] || 0, mongo = e.name === 'mongodb';
    if (b > atLeast(100e6)) hid({ id: 'db-' + e.name, group: 'Local Databases', name: mongo ? 'MongoDB data' : `PostgreSQL data (${e.name})`, path: tilde(d), bytes: b, level: 'caution', lastUsed: daysAgo(mtimeOf(d)),
      note: 'Every database of this server. List them, then drop the ones you no longer need from inside the database.', action: null, cmd: mongo ? `mongosh --eval 'db.adminCommand({listDatabases: 1})'` : 'psql -l' });
  }
}

// VM disks. Docker on a Mac runs inside a Linux VM whose disk only grows; after pruning images, a trim hands the space back.
const colimaUp = /^default\s+Running/m.test(run('colima', ['list'], 5000) || ''); // `colima status` prints to stderr
const vms = [
  ['colima', 'Docker VM (Colima)', L('.colima'), colimaUp ? tool('colima', ['ssh', '--', 'sudo', 'fstrim', '-a']) : null,
    colimaUp ? 'Docker runs in this VM. Remove unused images on the Docker page first, then reclaim: gives the freed space back to macOS (seen: 40 GB → 17 GB).' : 'Docker runs in this VM. Start Colima to reclaim space from it.'],
  ['lima', 'Lima VM disks', L('.lima'), null, 'Linux VMs. Remove ones you no longer use with `limactl delete <name>`.'],
  ['orbstack', 'OrbStack data', L('Library/Group Containers/HUAQ24HBR6.dev.orbstack/data'), null, 'OrbStack containers and machines. Clean up inside OrbStack.'],
  ['podman', 'Podman machine', L('.local/share/containers/podman/machine'), null, 'Podman VM. Run `podman system prune` inside it.'],
  ['docker-desktop', 'Docker Desktop disk', L('Library/Containers/com.docker.docker/Data/vms/0/data'), null, 'Docker Desktop VM disk. Prune on the Docker page; Docker Desktop shrinks it over time.'],
];
const vz = await sizes(vms.map((x) => x[2]));
// inside the Colima VM: bytes in use on its real disks (not tmpfs/overlay), so a trim's gain can be estimated
const colimaUsed = colimaUp && !FIXTURE ? (run('colima', ['ssh', '--', 'df', '-B1', '-x', 'tmpfs', '-x', 'devtmpfs', '-x', 'overlay', '-x', 'squashfs', '--output=used,source'], 10000) || '')
  .split('\n').slice(1).map((l) => l.trim().split(/\s+/)).filter(([u, src]) => +u && /^\/dev\//.test(src || '')).reduce((m, [u, src]) => m.set(src, +u), new Map()) : null;
for (const [id, name, p, action, note] of vms) if (vz[p] > atLeast(1e9)) {
  const inside = id === 'colima' && colimaUsed?.size ? [...colimaUsed.values()].reduce((a, b) => a + b, 0) : 0;
  const est = inside ? Math.max(0, vz[p] - inside) : 0; // ponytail: disk files minus used blocks; the real gain is a little less (filesystem overhead)
  hid({ id: 'vm-' + id, group: 'VM Disks', name: inside ? 'Empty space in the Docker VM (Colima)' : name, path: tilde(p), bytes: inside ? est : vz[p], level: 'safe', action, cmd: action ? show(action) : '', runLast: id === 'colima',
    note: inside ? `Docker keeps your images, containers and volumes in this VM. Its disk takes ${fmtB(vz[p])} on your Mac but only ${fmtB(inside)} is in use, so about ${fmtB(est)} is empty space macOS can have back. Nothing inside is deleted. Remove unused Docker images and volumes first to free more.` : note,
    ...(inside ? { diskBytes: vz[p] } : { frees: 'unknown' }) });
}

// AI app sandboxes: VMs and runtimes AI desktop apps download.
const boxes = [
  ['claude-vm', 'Claude desktop VM', L('Library/Application Support/Claude/vm_bundles'), 'The Linux VM Claude desktop uses for its sandbox. Downloaded again when needed. Quit Claude first.'],
  ['claude-code-vm', 'Claude Code VM files', L('Library/Application Support/Claude/claude-code-vm'), 'Claude Code’s VM runtime inside the desktop app. Downloaded again when needed.'],
];
const bz = await sizes(boxes.map((x) => x[2]));
for (const [id, name, p, note] of boxes) if (bz[p] > atLeast(200e6)) hid({ id: 'box-' + id, group: 'AI App Sandboxes', name, path: tilde(p), bytes: bz[p], level: 'caution', note, action: toTrash(p), cmd: show(toTrash(p)) });

// Unknown folders in ~/.cache over 500 MB (seen: 5.7 GB from one tool nobody remembered)
const knownPaths = [...cacheDefs, ...macDefs].map((d) => d[3]);
const cacheKids = LINUX ? [] : ls(L('.cache')).filter((e) => e.isDirectory()).map((e) => path.join(L('.cache'), e.name)).filter((p) => !knownPaths.some((k) => k === p || k.startsWith(p + '/')));
const cz = await sizes(cacheKids);
for (const p of cacheKids.filter((p) => cz[p] > atLeast(500e6))) hid({ id: 'xcache-' + path.basename(p), group: 'Other Caches', name: `${path.basename(p)} (in ~/.cache)`, path: tilde(p), bytes: cz[p], level: 'caution', lastUsed: daysAgo(mtimeOf(p)),
  note: 'A tool keeps data here. Usually rebuildable, but check the name first. Goes to the Trash.', action: toTrash(p), cmd: show(toTrash(p)) });

// Git worktrees left behind by agents and scripts. Removed with git, which refuses if anything is uncommitted.
const gitFiles = ((await gitFind) || '').split('\n').filter(Boolean).slice(0, 80);
const wts = [];
for (const g of gitFiles) {
  const gitdir = (readText(g, 2000).match(/^gitdir:\s*(.+)$/m) || [])[1]?.trim();
  if (!gitdir || !gitdir.includes('/.git/worktrees/')) continue; // submodules use a .git file too (git writes / even on Windows)
  const abs = path.resolve(path.dirname(g), gitdir).replace(/\\/g, '/'); // git may write it relative to the worktree
  wts.push({ wt: path.dirname(g), main: path.normalize(abs.slice(0, abs.indexOf('/.git/worktrees/'))) });
}
const wz = await sizesCached(wts.map((w) => w.wt));
// uncommitted changes make `git worktree remove` refuse: those go to the Trash instead, so the changes can be got back
const dirty = await Promise.all(wts.map(({ wt, main }) => exists(main) ? runLater('git', ['-C', wt, 'status', '--porcelain'], 8000) : null));
// folders in use right now: where your processes were started, and where each Claude Code / Codex session runs
const inUse = [...[...envs].filter(([pid]) => !self.has(pid)).map(([pid, e]) => [e.PWD, pid]), ...[...agentCwd].map(([pid, d]) => [d, pid])].filter(([d]) => d);
for (const [i, { wt, main }] of wts.entries()) {
  const age = daysAgo(mtimeOf(wt)), users = [...new Set(inUse.filter(([d]) => d === wt || d.startsWith(wt + '/')).map(([, pid]) => pid))];
  const changes = !!dirty[i]?.trim(), base = { id: 'wt-' + wt, group: 'Agent Worktrees', name: `${path.basename(wt)} · worktree of ${path.basename(main)}`, path: tilde(wt), bytes: wz[wt] || 0, level: 'caution', lastUsed: age }; // work, not cache: never ticked by Smart Clean
  for (const p of data.processes) if (p.cwd && (p.cwd.replace(/^~/, H) + '/').startsWith(wt + '/')) p.worktree = tilde(wt);
  if (users.length) { // a session or process works in it: nothing to offer until it stops
    const names = [...new Set(users.map((pid) => data.processes.find((p) => p.pid === pid)?.kind || (byPid.get(pid)?.[6] || '').split(/\s/)[0].split('/').pop()))].slice(0, 3).join(', ');
    hid({ ...base, inUse: users.length, note: `In use by ${users.length} running process${users.length > 1 ? 'es' : ''} (${names}). Stop ${users.length > 1 ? 'them' : 'it'} or close that chat first.`, action: null, cmd: '' });
    continue;
  }
  const action = exists(main) && !changes ? tool('git', ['-C', main, 'worktree', 'remove', wt]) : toTrash(wt);
  hid({ ...base, ...(changes ? { uncommitted: true } : {}), action, cmd: show(action),
    note: !exists(main) ? 'Its main repository is gone. Goes to the Trash.' : changes ? `Last changed ${age} days ago. It has uncommitted changes, so it goes to the Trash (you can get them back); the branch stays.`
      : `Last changed ${age} days ago. git removes it only if nothing is uncommitted; the branch stays.` });
}

// Old session logs: keep the last 30 days instead of all-or-nothing (seen: 12 GB of Claude Code history).
// Chat history: the whole folder is never offered (it also holds Claude's memory/ and the chats running right now).
// Instead: chats older than 7 days (Careful: you can't /resume them after) and older than 30 days (safe: Claude Code
// deletes those itself by default). Both keep every memory/ folder (the prune action skips it).
for (const [id, label, dir, group] of [['claude', 'Claude Code chats', L('.claude/projects'), 'Claude'], ['codex', 'Codex sessions', L('.codex/sessions'), 'Codex']]) {
  const files = ((await (oldFind[dir] || Promise.resolve(''))) || '').split('\n').filter(Boolean)
    .map((f) => { try { const st = fs.statSync(f); return [st.size, st.mtimeMs]; } catch { return null; } }).filter(Boolean);
  const older = (days) => files.filter(([, m]) => Date.now() - m > days * 864e5).reduce((t, [b]) => t + b, 0);
  const whole = data.caches.find((c) => c.id === `cache-${id === 'claude' ? 'claude-projects' : 'codex-sessions'}`);
  if (whole) { // the folder card becomes the 7-day clean-up
    const b7 = older(7);
    if (b7 > atLeast(10e6)) Object.assign(whole, { name: id === 'claude' ? 'Claude Code chat history' : 'Codex sessions', bytes: b7, level: 'caution',
      note: `Chats older than 7 days. Keeps ${id === 'claude' ? "Claude's memory" : 'memory files'} and this week's chats.`,
      action: { kind: 'prune', dir, days: 7 }, cmd: show({ kind: 'prune', dir, days: 7 }) });
    else data.caches.splice(data.caches.indexOf(whole), 1); // nothing old enough: no card
  }
  const b30 = older(30);
  if (b30 > atLeast(10e6)) data.caches.push({ id: 'cache-' + id + '-old', name: `${label} older than 30 days`, group, path: tilde(dir), bytes: b30, level: 'safe',
    subsetOf: whole && data.caches.includes(whole) ? whole.id : undefined, // counted inside the 7-day item
    note: 'Old enough that most people never reopen them. Keeps memory files.', action: { kind: 'prune', dir, days: 30 }, cmd: show({ kind: 'prune', dir, days: 30 }) });
}

mark('system');
// ---------- System: folders outside your home that only an admin may clean ----------
// Looking needs no password. Cleaning runs one of a few fixed jobs in the Mac app (src-tauri/src/actions.rs),
// all in one macOS password prompt. The page can only name a job, never a path or a command.
data.system = [];
const admin = (task, extra) => ({ kind: 'admin', task, ...extra });
if (!FIXTURE && !LINUX) {
  const sysItem = (id, group, name, path, bytes, level, note, cmd, extra = {}) => data.system.push({ id: 'sys-' + id, group, name, path, bytes, level, note, action: admin(id), cmd: 'sudo ' + cmd, ...extra });
  const sumFiles = (list) => list.reduce((t, f) => { try { return t + fs.statSync(f).size; } catch { return t; } }, 0);
  // system-wide app caches, except Apple's own
  const lcKids = ls('/Library/Caches').filter((e) => e.isDirectory() && !e.name.startsWith('com.apple.')).map((e) => path.join('/Library/Caches', e.name));
  const lcs = Object.values(await sizes(lcKids)).reduce((a, b) => a + b, 0);
  if (lcs > 1e6) sysItem('library-caches', 'System Caches', 'System app caches', '/Library/Caches', lcs, 'safe', 'Caches apps keep for every user. Apple’s own caches are left alone; the rest is rebuilt when needed.', "find /Library/Caches -mindepth 1 -maxdepth 1 ! -name 'com.apple.*' -exec rm -rf {} +");
  // logs older than a week, crash reports, rotated log archives (never live logs)
  const oldLogs = (run('find', ['/Library/Logs', '-path', '/Library/Logs/DiagnosticReports', '-prune', '-o', '-type', 'f', '-mtime', '+7', '-print'], 15000) || '').split('\n').filter(Boolean);
  const ol = sumFiles(oldLogs);
  if (ol > 1e6) sysItem('library-logs', 'System Logs', 'System logs older than a week', '/Library/Logs', ol, 'safe', `${oldLogs.length} log files from installers and system tools.`, 'find /Library/Logs -path /Library/Logs/DiagnosticReports -prune -o -type f -mtime +7 -delete');
  const crashes = (run('find', ['/Library/Logs/DiagnosticReports', '-type', 'f'], 10000) || '').split('\n').filter(Boolean);
  const cr = sumFiles(crashes);
  if (cr > 1e5) sysItem('crash-reports', 'System Logs', 'System crash reports', '/Library/Logs/DiagnosticReports', cr, 'safe', `${crashes.length} reports from crashed system services and apps.`, 'find /Library/Logs/DiagnosticReports -type f -delete');
  const archives = (run('find', ['/private/var/log', '-type', 'f', '(', '-name', '*.gz', '-o', '-name', '*.bz2', '-o', '-name', '*.[0-9]', ')'], 10000) || '').split('\n').filter(Boolean);
  const ar = sumFiles(archives);
  if (ar > 1e6) sysItem('var-log', 'System Logs', 'Old system log archives', '/private/var/log', ar, 'safe', `${archives.length} rotated (finished) log files. Live logs are left alone.`, "find /private/var/log -type f \\( -name '*.gz' -o -name '*.bz2' -o -name '*.[0-9]' \\) -delete");
  // Time Machine local snapshots only (macOS update snapshots, com.apple.os.update-*, are never touched)
  const tm = (run('tmutil', ['listlocalsnapshots', '/'], 8000) || '').split('\n').filter((l) => /^com\.apple\.TimeMachine\./.test(l.trim()));
  if (tm.length) sysItem('tm-snapshots', 'Time Machine', `${tm.length} Time Machine local snapshot${tm.length > 1 ? 's' : ''}`, 'Startup disk', 0, 'caution',
    'Hourly copies Time Machine keeps on this disk while your backup drive is away. Your backups on the drive are not affected. macOS also removes them itself when space runs low.', 'tmutil deletelocalsnapshots <date>   # for each Time Machine snapshot', { frees: 'unknown' });
  // system startup items whose app is gone
  for (const x of data.startup.filter((x) => x.scope !== 'you' && x.missing)) { // IT-managed agents are never marked missing
    const p = x.path.replace(/^~/, H), name = path.basename(p);
    if (!PLAIN_PLIST.test(p)) continue;
    data.system.push({ id: 'sys-startup-' + name, group: 'Startup Items', name: `${x.name} (app is gone)`, path: p, bytes: (() => { try { return fs.statSync(p).size; } catch { return 0; } })(), level: 'caution',
      note: `Starts with your Mac for everyone, but its program ${x.program} no longer exists. Removing it moves the file to your Trash.`, action: admin('startup', { path: p }), cmd: `${bootout(p)}; sudo mv ${q(p)} ~/.Trash/` });
  }
}

if (!FIXTURE && LINUX) {
  const sysItem = (id, group, name, path, bytes, level, note, cmd, extra = {}) => data.system.push({ id: 'sys-' + id, group, name, path, bytes, level, note, action: admin(id), cmd: 'sudo ' + cmd, ...extra });
  const sumFiles = (list) => list.reduce((t, f) => { try { return t + fs.statSync(f).size; } catch { return t; } }, 0);
  for (const [id, dir, name, cmd] of [['apt-cache', '/var/cache/apt/archives', 'Downloaded apt packages', 'apt-get clean'], ['dnf-cache', exists('/var/cache/libdnf5') ? '/var/cache/libdnf5' : '/var/cache/dnf', 'dnf package cache', 'dnf clean all'] /* dnf5 (Fedora 41+) keeps it in libdnf5 */, ['pacman-cache', '/var/cache/pacman/pkg', 'pacman package cache', 'pacman -Sc --noconfirm']]) {
    const b = exists(dir) ? (await sizes([dir]))[dir] || 0 : 0;
    if (b > 50e6) sysItem(id, 'Package Caches', name, dir, b, 'safe', 'Installers your package manager already used. Downloaded again if ever needed.', cmd);
  }
  // the system journal: keep the last week (the size shown is all of it, so Smart Clean doesn't count it)
  const ju = (run('journalctl', ['--disk-usage'], 5000) || '').match(/([\d.]+)([KMGT])/);
  if (ju) { const b = ju[1] * 1024 ** ' KMGT'.indexOf(ju[2]); if (b > 200e6) sysItem('journal', 'System Logs', `System journal (${fmtB(b)} in all)`, '/var/log/journal', 0, 'safe', 'Logs from system services. Keeps the last 7 days.', 'journalctl --vacuum-time=7d', { frees: 'unknown' }); }
  const crashes = exists('/var/crash') ? (run('find', ['/var/crash', '-type', 'f'], 10000) || '').split('\n').filter(Boolean) : [];
  const cr = sumFiles(crashes);
  if (cr > 1e5) sysItem('crash-reports', 'System Logs', 'System crash reports', '/var/crash', cr, 'safe', `${crashes.length} reports from crashed programs.`, 'find /var/crash -type f -delete');
  const archives = (run('find', ['/var/log', '-type', 'f', '(', '-name', '*.gz', '-o', '-name', '*.xz', '-o', '-name', '*.[0-9]', ')'], 10000) || '').split('\n').filter(Boolean);
  const ar = sumFiles(archives);
  if (ar > 1e6) sysItem('var-log', 'System Logs', 'Old system log archives', '/var/log', ar, 'safe', `${archives.length} rotated (finished) log files. Live logs are left alone.`, "find /var/log -type f \\( -name '*.gz' -o -name '*.xz' -o -name '*.[0-9]' \\) -delete");
  for (const x of data.startup.filter((x) => x.scope !== 'you' && x.missing && PLAIN_SYS.test(x.path))) {
    data.system.push({ id: 'sys-startup-' + path.basename(x.path), group: 'Startup Items', name: `${x.name} (app is gone)`, path: x.path, bytes: 0, level: 'caution',
      note: `Starts for everyone, but its program ${x.program} no longer exists.`, action: admin('startup', { path: x.path }), cmd: x.cmd });
  }
}

mark('disk');
// ---------- Disk ----------
const df = WIN ? null : (run('df', ['-k', H]) || '').split('\n')[1]?.split(/\s+/);
data.disk = WIN ? (() => { try { const f = fs.statfsSync(H); return { total: f.blocks * f.bsize, used: (f.blocks - f.bfree) * f.bsize, free: f.bavail * f.bsize }; } catch { return null; } })()
  : df ? { total: +df[1] * 1024, used: +df[2] * 1024, free: +df[3] * 1024 } : null;

saveSizeCache();
mark('output');
// ---------- Output ----------
const jsonAt = process.argv.indexOf('--json');
if (jsonAt > 0) {
  // write then rename: a crash or two scans at once never leave a half-written scan behind
  const outFile = process.argv[jsonAt + 1], tmp = `${outFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data)); fs.renameSync(tmp, outFile);
  console.log(`scan written: ${data.mac.length} mac junk, ${data.caches.length} caches, ${data.processes.length} processes, ${ai.skills.length} skills, ${ai.mcp.length} MCP`);
} else process.stdout.write(JSON.stringify(data));
