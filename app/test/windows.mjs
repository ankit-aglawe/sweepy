// Windows checks. On any computer: a pretend Windows home (SWEEPY_OS=win32) for paths, the find/du stand-ins and
// Startup folder items. On real Windows (CI) also: a scan of the machine itself.  Run: node test/windows.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const fwd = (p) => String(p || '').replace(/\\/g, '/'); // real Windows writes \ in paths

// ---------- Windows: AppData paths, the find/du stand-ins, Startup folder items ----------
const wx = fs.mkdtempSync(path.join(os.tmpdir(), 'sweepy-win-home-'));
const wput = (f, t = 'x'.repeat(2048)) => { fs.mkdirSync(path.dirname(path.join(wx, f)), { recursive: true }); fs.writeFileSync(path.join(wx, f), t); };
for (let i = 0; i < 40; i++) wput(`AppData/Roaming/Cursor/Cache/d${i % 4}/data${i}`); // many files measured at once: every byte counted
wput('AppData/Local/npm-cache/_cacache/blob');
for (const f of ['AppData/Local/Programs/Ollama/ollama.exe', 'AppData/Local/JetBrains/Toolbox/apps/idea.exe']) { wput(f); fs.truncateSync(path.join(wx, f), 80e6); } // installed apps, big (sparse)
wput('AppData/Roaming/Microsoft/Windows/Start Menu/Programs/Startup/Old Tool.lnk');
wput('Desktop/web/node_modules/left-pad/index.js');
wput('Desktop/notes/target/report.txt'); // not a Rust project: never offered
wput('Desktop/rusty/Cargo.toml', '[package]'); wput('Desktop/rusty/target/debug/app');
wput('.claude/projects/p/old.jsonl'); wput('.claude/projects/p/memory/MEMORY.md');
for (const f of ['.claude/projects/p/old.jsonl']) fs.utimesSync(path.join(wx, f), new Date(Date.now() - 40 * 864e5), new Date(Date.now() - 40 * 864e5));
fs.mkdirSync(path.join(wx, 'Desktop/shop/.git/worktrees/feature-x'), { recursive: true });
wput('Desktop/shop-wt/.git', 'gitdir: ../shop/.git/worktrees/feature-x\n'); wput('Desktop/shop-wt/a.txt');
// German Windows: netstat's states are translated
fs.writeFileSync(path.join(wx, '.sweepy-fake.json'), JSON.stringify({ 'netstat -ano': '\r\nAktive Verbindungen\r\n\r\n  Proto  Lokale Adresse         Remoteadresse          Status           PID\r\n  TCP    0.0.0.0:135            0.0.0.0:0              ABHÖREN         960\r\n  TCP    127.0.0.1:3000         0.0.0.0:0              ABHÖREN         4242\r\n  TCP    [::]:445               [::]:0                 ABHÖREN         4\r\n  TCP    10.0.2.15:49700        1.2.3.4:443            HERGESTELLT     1234\r\n  TCP    10.0.2.15:49701        1.2.3.4:443            WARTEND         0\r\n  UDP    0.0.0.0:5353           *:*                                    1500\r\n' }));
const out4 = path.join(os.tmpdir(), 'sweepy-detect-win.json');
execFileSync('node', [path.join(here, '..', 'scan.mjs'), '--json', out4], { env: { ...process.env, SWEEPY_OS: 'win32', SWEEPY_HOME: wx }, stdio: 'pipe' });
const S4 = JSON.parse(fs.readFileSync(out4, 'utf8')), ok4 = [];
const check4 = (label, fn) => { fn(); ok4.push(label); };
check4('Cursor cache in AppData', () => { const c = S4.caches.find((c) => c.id === 'cache-cursor-cache'); assert.equal(fwd(c?.path), '~/AppData/Roaming/Cursor/Cache'); assert.equal(c.bytes, 40 * 2048, 'measured without du, no file lost'); });
check4('npm cache in AppData/Local', () => assert.equal(fwd(S4.caches.find((c) => c.id === 'cache-npm')?.path), '~/AppData/Local/npm-cache/_cacache'));
check4('Startup folder item, turned off like Task Manager', () => { const s = S4.startup.find((x) => x.name === 'Old Tool'); assert.ok(s && s.action.kind === 'startup' && /StartupApproved\\StartupFolder" \/v "Old Tool.lnk"/.test(s.cmd), s?.cmd); });
check4('projects found without find(1)', () => assert.ok(S4.projects.some((p) => p.name === 'web · node_modules')));
check4('target/ only in Rust projects', () => { assert.ok(S4.projects.some((p) => p.name === 'rusty · target')); assert.ok(!S4.projects.some((p) => p.project === 'notes')); });
check4('old chats pruned, memory kept', () => assert.equal(S4.caches.find((x) => x.id === 'cache-claude-old')?.action.kind, 'prune'));
check4('worktree found and removed with git', () => { const w = S4.hidden.find((h) => h.group === 'Agent Worktrees'); assert.ok(w && w.action.kind === 'tool' && w.action.args.includes('remove'), JSON.stringify(w)); });
check4('installed apps in AppData/Local never offered as caches', () => assert.ok(![...S4.caches, ...S4.mac].some((x) => /AppData\/Local\/(Programs|JetBrains)/.test(fwd(x.path || ''))), JSON.stringify(S4.mac.map((x) => x.path))));
check4('copyable commands are PowerShell, not rm/mv', () => { const cmds = [...S4.caches, ...S4.mac, ...S4.projects].map((x) => x.cmd || '').filter(Boolean); assert.ok(cmds.length && cmds.every((c) => !/^(rm -rf|mv |find )/.test(c) && !c.includes(' && ')), cmds.join('\n')); assert.ok(cmds.some((c) => /Remove-Item|SendToRecycleBin/.test(c))); });
check4('open ports found on a German Windows (netstat words translated)', () => assert.deepEqual(S4.ports.map((p) => p.port), [135, 445, 3000]));
check4('marked as Windows', () => assert.equal(S4.os, 'windows'));
fs.rmSync(wx, { recursive: true, force: true });
console.log(`ok: Windows (${ok4.length}: ${ok4.join(', ')})`);

// ---------- real Windows: scan this machine ----------
if (process.platform === 'win32') {
  const real = path.join(os.tmpdir(), 'sweepy-real-win.json');
  execFileSync('node', [path.join(here, '..', 'scan.mjs'), '--json', real], { stdio: 'pipe', timeout: 300e3 });
  const R = JSON.parse(fs.readFileSync(real, 'utf8')), ok5 = [];
  const check5 = (label, fn) => { fn(); ok5.push(label); };
  console.log('real scan:', JSON.stringify({ disk: R.disk, memory: R.memory, caches: R.caches.length, processes: R.processes.length, ports: R.ports.length, startup: R.startup.map((s) => [s.name, s.scope, !!s.action]), projects: R.projects.length, clis: R.ai.clis, docker: R.docker.installed }));
  check5('marked as Windows', () => assert.equal(R.os, 'windows'));
  const cliOut = (...a) => execFileSync('node', [path.join(here, '..', 'sweepy.mjs'), ...a], { env: { ...process.env, NO_COLOR: '1' }, encoding: 'utf8', stdio: 'pipe' });
  check5('CLI help: Windows words, Claude Code hint path not double-escaped', () => { const h = cliOut('help'); assert.match(h, /your PC/); assert.ok(!/\\\\/.test(h), h.split('\n').pop()); });
  check5('CLI ports: system listeners not called macOS', () => assert.ok(!/macOS/.test(cliOut('list', 'ports'))));
  check5('disk measured', () => assert.ok(R.disk?.total > 0 && R.disk.free > 0));
  check5('memory and page file', () => assert.ok(R.memory?.total > 0 && R.memory.freePct > 0));
  check5('open ports listed', () => assert.ok(Array.isArray(R.ports) && R.ports.length > 0, 'Windows always listens on some ports'));
  check5('startup items read from the registry', () => assert.ok(Array.isArray(R.startup)));
  check5('commands found on PATH', () => assert.ok(R.ai.clis.includes('Bun'), 'bun is installed before the tests in CI'));
  console.log(`ok: real Windows (${ok5.length}: ${ok5.join(', ')})`);
}
