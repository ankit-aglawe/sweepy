// Detection test: scans test/fixtures/home (a pretend home laid out like real AI apps) and checks what Sweepy finds.
// Add a folder there to cover a new app, then add a line below. Run: npm test
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = path.join(os.tmpdir(), 'sweepy-detect.json');
// git can't store paths named .git, so the worktree fixture (main repo + linked worktree) is made before the first scan
const fx = path.join(here, 'fixtures/home/Desktop');
fs.mkdirSync(path.join(fx, 'shop/.git/worktrees/feature-x'), { recursive: true });
fs.writeFileSync(path.join(fx, 'shop/.git/worktrees/feature-x/HEAD'), 'ref: refs/heads/feature-x\n');
fs.mkdirSync(path.join(fx, 'shop-feature-x'), { recursive: true });
fs.writeFileSync(path.join(fx, 'shop-feature-x/.git'), 'gitdir: ../shop/.git/worktrees/feature-x\n');
execFileSync('node', [path.join(here, '..', 'scan.mjs'), '--json', out], { env: { ...process.env, SWEEPY_OS: 'darwin', DISABLE_BUG_COMMAND: '1', SWEEPY_HOME: path.join(here, 'fixtures/home') }, stdio: 'pipe' });
const raw = fs.readFileSync(out, 'utf8'), S = JSON.parse(raw), ai = S.ai;
const by = (list, h) => list.filter((x) => x.harness === h).map((x) => x.name).sort();
const ok = [];
const check = (label, fn) => { fn(); ok.push(label); };

check('Claude Code skills', () => assert.deepEqual(by(ai.skills, 'claude-code'), ['danger-zone', 'plugin-skill', 'tidy-notes']));
check('Codex skills', () => assert.deepEqual(by(ai.skills, 'codex'), ['codex-helper']));
check('shared .agents skills', () => assert.deepEqual(by(ai.skills, 'agents'), ['shared-skill']));
check('Claude Code MCP (global + project)', () => assert.deepEqual(by(ai.mcp, 'claude-code'), ['github', 'plain-http', 'remote-docs']));
check('Codex MCP (config.toml)', () => assert.deepEqual(by(ai.mcp, 'codex'), ['fs']));
check('Gemini CLI MCP', () => assert.deepEqual(by(ai.mcp, 'gemini'), ['gem-tool']));
check('Cursor MCP', () => assert.deepEqual(by(ai.mcp, 'cursor'), ['cursor-db']));
check('Kimi MCP', () => assert.deepEqual(by(ai.mcp, 'kimi'), ['kimi-search']));
check('OpenCode MCP', () => assert.deepEqual(by(ai.mcp, 'opencode'), ['oc-files']));
check('Pi MCP, removed with pi', () => { assert.deepEqual(by(ai.mcp, 'pi'), ['pi-notes']); assert.deepEqual(ai.mcp.find((m) => m.name === 'pi-notes').remove.args, ['mcp', 'remove', 'pi-notes']); assert.ok(ai.harnesses.some((h) => h.id === 'pi')); });
check('plugin with hooks', () => { const p = ai.plugins.find((x) => x.name === 'demo-plugin'); assert.ok(p && p.parts.hooks && p.level === 'review'); });
check('agents and commands', () => { assert.deepEqual(ai.agents.map((a) => a.name), ['reviewer']); assert.deepEqual(ai.commands.map((c) => c.name), ['ship']); });
check('risky script flagged', () => assert.equal(ai.skills.find((x) => x.name === 'danger-zone').level, 'risky'));
check('safe skill not flagged', () => assert.equal(ai.skills.find((x) => x.name === 'tidy-notes').level, 'ok'));
check('plain-text API key flagged', () => assert.ok(ai.mcp.find((m) => m.name === 'github').flags.some((f) => /API key/.test(f.text))));
check('unencrypted http flagged risky', () => assert.equal(ai.mcp.find((m) => m.name === 'plain-http').level, 'risky'));
check('unpinned npx flagged', () => assert.ok(ai.mcp.find((m) => m.name === 'github').flags.some((f) => /not pinned/.test(f.text))));
check('secret value never stored', () => assert.ok(!/ghp_x{20}/.test(raw)));
check('installed AI tools are listed, with how each is billed', () => {
  assert.deepEqual(ai.harnesses.map((h) => h.id).sort(), ['agents', 'claude-code', 'claude-desktop', 'codex', 'cursor', 'gemini', 'kimi', 'opencode', 'pi']);
  assert.equal(ai.harnesses.find((h) => h.id === 'claude-code').auth.kind, 'subscription'); // fixture .claude.json has an oauthAccount, no API key
});
check('privacy: sharing switches and OpenTelemetry state found', () => { const ids = S.privacy.settings.map((x) => x.id); for (const id of ['cc-stats', 'cc-errors', 'cc-bug', 'cc-otel', 'cx-otel', 'gm-stats', 'gm-otel', 'dnt']) assert.ok(ids.includes(id), id);
  // Sweepy's own environment says DISABLE_BUG_COMMAND=1, the settings file doesn't: the switch follows the file
  assert.equal(S.privacy.settings.find((x) => x.id === 'cc-bug').off, false, 'switch shows the file, not Sweepy’s environment');
  // what a fresh terminal exports counts (DO_NOT_TRACK, DISABLE_TELEMETRY in .zshrc); Codex's exporter written as a table is found
  const pv = (id) => S.privacy.settings.find((x) => x.id === id);
  assert.equal(pv('dnt').tag, 'On'); assert.equal(pv('cc-stats').off, true, 'exported in the shell settings');
  assert.equal(pv('cx-otel').tag, 'Sending'); assert.match(pv('cx-otel').note, /otel\.example\.com/); });
check('caches found (Gemini, Kimi, Playwright, npm); chat folders never offered whole', () => {
  const ids = S.caches.map((c) => c.id);
  for (const id of ['cache-gemini-tmp', 'cache-kimi', 'cache-playwright', 'cache-npm']) assert.ok(ids.includes(id), id);
  // chat history: only old chats, always keeping memory/ (the whole folder also holds Claude's memory and live chats)
  for (const c of S.caches.filter((c) => /claude-projects|codex-sessions/.test(c.id))) assert.ok(c.action.kind === 'prune' && c.action.days === 7, c.id + ' prunes old chats only');
  assert.ok(!S.caches.some((c) => ['delete', 'trash'].includes(c.action?.kind) && c.action.paths.some((p) => /\.claude\/projects$|\.codex\/sessions$/.test(p))), 'no item deletes or trashes a whole chat folder');
});
// sessions: made-up processes in fixtures/home/.sweepy-fake.json (also what the website demo shows)
const pr = (pid) => S.processes.find((p) => p.pid === pid), lo = (tool) => S.leftovers.filter((l) => l.tool === tool);
check('open Claude Code chat: dev server, MCP and shell tied to it by env, ancestry and title', () => {
  for (const pid of [4210, 4150, 4200]) assert.deepEqual([pr(pid).session.tool, pr(pid).session.alive, pr(pid).chat], ['Claude Code', true, 'Fix the checkout total'], String(pid));
  assert.deepEqual(pr(4210).ports, [3000]); assert.ok(!pr(4210).leftover);
});
check('closed Claude Code chat: dev server, watcher, ssh tunnel, Playwright browser and a same-group script are one leftover', () => {
  const [l] = lo('Claude Code');
  assert.deepEqual(l.procs.map((p) => p.pid).sort(), [3950, 3960, 3970, 3980, 3990]);
  assert.deepEqual(l.action.map((a) => a.kind), Array(5).fill('kill')); assert.ok(l.action.every((a) => a.started));
  assert.deepEqual(l.ports.sort(), [5173, 5432]); assert.equal(l.level, 'caution'); assert.match(l.name, /Try the new pricing page/);
  assert.equal(pr(3990).kind, 'Other'); // no marker of its own: found through its process group
});
check('other tools: Gemini CLI and Cursor by ancestry (open), Codex by its marker (closed)', () => {
  assert.deepEqual([pr(5120).session.tool, pr(5120).session.alive], ['Gemini CLI', true]);
  assert.deepEqual([pr(6030).session.tool, pr(6030).session.alive], ['Cursor', true]);
  assert.deepEqual(lo('Codex').map((l) => l.procs.map((p) => p.pid)), [[5300]]); assert.equal(pr(5300).session.id, '0199aaaa-bbbb-7ccc-8ddd-eeeeffff0000'); // CODEX_THREAD_ID
});
check('a tool with no marker (Aider) named from what an earlier scan saw, after it exited', () => {
  assert.deepEqual(pr(7100).session, { tool: 'Aider', alive: false, owner: 7000, via: 'remembered' }); assert.deepEqual(lo('Aider').map((l) => l.procs.map((p) => p.pid)), [[7100]]);
});
check('no link: "unknown tool", never a guess; a folder an open agent works in counts as in use', () => {
  // dev tooling whose parent exited, no marker: one leftover per folder (a dev server on a port, a watcher), named "unknown tool"
  assert.deepEqual(lo('unknown tool').map((l) => l.procs.map((p) => p.pid).sort()).sort(), [[5400], [7200, 7210]]);
  assert.match(lo('unknown tool').find((l) => l.count === 2).name, /^2 leftover processes in ~\/Desktop\/notes \(unknown tool\)$/);
  assert.deepEqual(pr(4300).session, { tool: 'Claude Code', alive: true, owner: 4100, via: 'folder' }); assert.ok(!pr(4300).leftover);
  assert.ok(!pr(4100).session && !pr(6000).session, 'a tool is not part of its own session');
});
check('worktree a process is using is not offered', () => { const w = S.hidden.find((h) => h.id.endsWith('/shop-feature-x')); assert.ok(w && w.action === null && w.inUse === 1 && /Vite/.test(w.note)); assert.equal(pr(3950).worktree, '~/Desktop/shop-feature-x'); });
check('no environment value besides the markers is kept', () => assert.ok(!/CLAUDE_PID|VSCODE_PID|CODEX_CI|CODEX_THREAD_ID/.test(raw)));
console.log(`ok: detection (${ok.length} checks: ${ok.join(', ')})`);

// ---------- new checks: hidden space, old logs (sizes floors are 1 byte in fixture mode) ----------
// git doesn't keep file times, so age the "old" session log here, before scanning again
const old = Date.now() / 1000 - 40 * 86400;
fs.utimesSync(path.join(here, 'fixtures/home/.claude/projects/-Users-you-shop/old-session.jsonl'), old, old);
execFileSync('node', [path.join(here, '..', 'scan.mjs'), '--json', out], { env: { ...process.env, SWEEPY_OS: 'darwin', SWEEPY_HOME: path.join(here, 'fixtures/home') }, stdio: 'pipe' });
const S2 = JSON.parse(fs.readFileSync(out, 'utf8')), hid = (id) => S2.hidden.find((h) => h.id === id);
const ok2 = [];
const check2 = (label, fn) => { fn(); ok2.push(label); };
check2('MySQL database found, named, dropped through mysql (never its folder)', () => { const d = hid('db-mysql-shop-dev'); assert.ok(d && d.action?.kind === 'tool' && d.action.bin === 'mysql' && d.action.args.at(-1) === 'DROP DATABASE `shop-dev`' && /DROP DATABASE `shop-dev`/.test(d.cmd)); assert.ok(!hid('db-mysql-mysql'), 'system schema skipped'); });
check2('VM disk found', () => assert.ok(hid('vm-colima')));
check2('Claude desktop VM goes to the Trash', () => assert.equal(hid('box-claude-vm')?.action.kind, 'trash'));
check2('unknown ~/.cache folder found', () => assert.equal(hid('xcache-mystery-tool')?.action.kind, 'trash'));
check2('agent worktree found (relative gitdir), held back while in use', () => { const w = S2.hidden.find((h) => h.group === 'Agent Worktrees'); assert.ok(w.name.includes('worktree of shop') && w.action === null); });
check2('old Claude chats pruned, memory kept', () => { const c = S2.caches.find((x) => x.id === 'cache-claude-old'); assert.ok(c && c.action.kind === 'prune' && c.action.days === 30 && /-not -path '\*\/memory\/\*'/.test(c.cmd)); });
console.log(`ok: new checks (${ok2.length}: ${ok2.join(', ')})`);

// ---------- Linux: the same tools in the XDG folders, login apps and systemd services ----------
const lx = fs.mkdtempSync(path.join(os.tmpdir(), 'sweepy-linux-home-'));
const put = (f, t = 'x'.repeat(2048)) => { fs.mkdirSync(path.dirname(path.join(lx, f)), { recursive: true }); fs.writeFileSync(path.join(lx, f), t); };
put('.config/Cursor/Cache/data');
put('.config/autostart/old-tool.desktop', '[Desktop Entry]\nName=Old Tool\nExec=/nope/old-tool --tray\n');
put('.config/autostart/off.desktop', '[Desktop Entry]\nName=Off\nExec=/bin/true\nHidden=true\n');
put('.config/systemd/user/sync.service', '[Unit]\nDescription=Sync\n[Service]\nExecStart=/usr/bin/sync-thing\nRestart=always\n');
put('.config/systemd/user/idle.service', '[Service]\nExecStart=/bin/true\n');
fs.mkdirSync(path.join(lx, '.config/systemd/user/default.target.wants'), { recursive: true });
fs.symlinkSync('../sync.service', path.join(lx, '.config/systemd/user/default.target.wants/sync.service'));
put('.local/share/Trash/files/old.txt');
put('.config/Code/User/settings.json', '{"telemetry.telemetryLevel": "all"}');
// real git worktrees: a clean one is removed with git, one with uncommitted changes goes to the Trash
const g = (...a) => execFileSync('git', a, { cwd: lx, stdio: 'pipe', env: { ...process.env, GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@example.test', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@example.test' } });
put('Desktop/app/a.txt', 'a'); g('-C', 'Desktop/app', 'init', '-q'); g('-C', 'Desktop/app', 'add', '.'); g('-C', 'Desktop/app', 'commit', '-qm', 'a');
g('-C', 'Desktop/app', 'worktree', 'add', '-q', '../app-clean'); g('-C', 'Desktop/app', 'worktree', 'add', '-q', '../app-dirty'); put('Desktop/app-dirty/a.txt', 'changed');
const out3 = path.join(os.tmpdir(), 'sweepy-detect-linux.json');
execFileSync('node', [path.join(here, '..', 'scan.mjs'), '--json', out3], { env: { ...process.env, SWEEPY_OS: 'linux', SWEEPY_HOME: lx }, stdio: 'pipe' });
const S3 = JSON.parse(fs.readFileSync(out3, 'utf8')), ok3 = [];
const check3 = (label, fn) => { fn(); ok3.push(label); };
check3('marked as Linux', () => assert.equal(S3.os, 'linux'));
check3('Cursor cache in ~/.config', () => assert.equal(S3.caches.find((c) => c.id === 'cache-cursor-cache')?.path, '~/.config/Cursor/Cache'));
check3('login app found, hidden one skipped', () => { const s = S3.startup.find((x) => x.label === 'old-tool'); assert.ok(s && s.missing && s.action.kind === 'startup' && s.name === 'Old Tool'); assert.ok(!S3.startup.some((x) => x.label === 'off')); });
check3('enabled systemd service only', () => { assert.ok(S3.startup.find((x) => x.label === 'sync')?.keepAlive); assert.ok(!S3.startup.some((x) => x.label === 'idle')); });
check3('Trash emptied as files + info', () => assert.deepEqual(S3.mac.find((x) => x.id === 'mac-trash')?.action.paths.map((p) => p.replace(lx, '~')), ['~/.local/share/Trash/files', '~/.local/share/Trash/info']));
check3('clean worktree removed with git, one with uncommitted changes goes to the Trash', () => {
  const w = (n) => S3.hidden.find((h) => h.id.endsWith('/' + n));
  assert.deepEqual(w('app-clean').action.args.slice(-3, -1), ['worktree', 'remove']);
  assert.ok(w('app-dirty').action.kind === 'trash' && w('app-dirty').uncommitted && /uncommitted/.test(w('app-dirty').note));
});
check3('editor sharing switch points at ~/.config', () => assert.equal(S3.privacy.settings.find((x) => x.id === 'ed-code')?.file, '~/.config/Code/User/settings.json'));
fs.rmSync(lx, { recursive: true, force: true });
console.log(`ok: Linux (${ok3.length}: ${ok3.join(', ')})`);


// Mac Full Disk Access: a readable Trash means access, so app sandbox caches are listed (emptied, not removed; links skipped);
// an unreadable Trash means no access: say so, and don't read other apps' containers (macOS would ask for each one)
{ const mh = fs.mkdtempSync(path.join(os.tmpdir(), 'sweepy-fda-')), mo = path.join(mh, 'out.json');
  const sbc = path.join(mh, 'Library/Containers/com.acme.notes/Data/Library/Caches');
  fs.mkdirSync(path.join(mh, '.Trash'), { recursive: true }); fs.mkdirSync(sbc, { recursive: true });
  fs.writeFileSync(path.join(sbc, 'blob'), Buffer.alloc(60e6, 1));
  const evil = path.join(mh, 'Library/Containers/com.evil/Data/Library'); fs.mkdirSync(evil, { recursive: true }); fs.symlinkSync(path.join(mh, 'Library/Containers/com.acme.notes/Data/Library/Caches'), path.join(evil, 'Caches'));
  const scan = () => { execFileSync('node', [path.join(here, '..', 'scan.mjs'), '--json', mo], { env: { ...process.env, SWEEPY_OS: 'darwin', DISABLE_BUG_COMMAND: '1', SWEEPY_HOME: mh }, stdio: 'pipe' }); return JSON.parse(fs.readFileSync(mo, 'utf8')); };
  let M = scan(); const sb = M.mac.filter((x) => x.id.startsWith('mac-sbcache-'));
  assert.equal(M.access.fullDisk, true);
  assert.deepEqual(sb.map((x) => [x.id, x.group, x.level, x.action.kind, x.action.paths]), [['mac-sbcache-com.acme.notes', 'App Caches', 'safe', 'delete', [path.join(sbc, 'blob')]]]);
  fs.chmodSync(path.join(mh, '.Trash'), 0); M = scan();
  assert.equal(M.access.fullDisk, false); assert.ok(!M.mac.some((x) => x.id.startsWith('mac-sbcache-')));
  fs.chmodSync(path.join(mh, '.Trash'), 0o755); fs.rmSync(mh, { recursive: true, force: true });
  console.log('ok: Mac Full Disk Access (readable Trash -> sandbox caches listed, link skipped; unreadable -> asked, containers not read)'); }
