// Self-check: run after `npm run build`. Checks the size/time parsers, the scan output (on the test fixture), and that no scan is bundled.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('./src/app.js', import.meta.url), 'utf8');
const helpers = src.slice(src.indexOf('const esc'), src.indexOf('const ago'));
const { esc, fmt, parseSize, secs } = new Function(helpers + '; return { esc, fmt, parseSize, secs };')();

assert.equal(fmt(0), '0 B');
assert.equal(fmt(1500), '1.5 KB'); // decimal units, like Finder and Docker
assert.equal(fmt(5e9), '5.0 GB');
assert.equal(fmt(parseSize('2.3GB')), '2.3 GB'); // Docker's sizes read back the same
assert.equal(parseSize('2.3GB'), 2.3e9);
assert.equal(parseSize('512kB'), 512e3);
assert.equal(parseSize('1.2GB (40%)'), 1.2e9);
assert.equal(parseSize('0B'), 0);
assert.equal(parseSize('n/a'), 0);
assert.equal(secs('05:03'), 303);
assert.equal(secs('01:00:00'), 3600);
assert.equal(secs('2-03:00:00'), 2 * 86400 + 3 * 3600);
assert.equal(esc('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;');

// the app bundle must never carry a scan of the machine that built it
assert.ok(!fs.existsSync(new URL('./dist/data.js', import.meta.url)), 'dist/data.js would ship this Mac\'s scan inside the app');

const { execFileSync } = await import('node:child_process');
const tmp = (await import('node:os')).tmpdir() + '/sweepy-test.json';
const fixture = new URL('./test/fixtures/home', import.meta.url).pathname;
execFileSync('node', [new URL('./scan.mjs', import.meta.url).pathname, '--json', tmp], { env: { ...process.env, SWEEPY_OS: 'darwin', SWEEPY_HOME: fixture }, stdio: 'pipe' });
const S = JSON.parse(fs.readFileSync(tmp, 'utf8'));
for (const k of ['caches', 'docker', 'processes', 'ports', 'ai', 'projects', 'vitest']) assert.ok(k in S, 'missing ' + k);
const KINDS = ['delete', 'trash', 'prune', 'kill', 'tool', 'startup', 'reveal'];
for (const list of [S.caches, S.mac, S.projects, S.vitest]) for (const it of list) {
  assert.ok(it.id && it.cmd, 'item needs id and cmd');
  assert.ok(it.bytes >= 0);
  // the app runs only typed actions; `cmd` is just the copy-to-Terminal text
  assert.ok(KINDS.includes(it.action?.kind), `${it.id} needs a typed action`);
  if (it.action.kind === 'delete' || it.action.kind === 'trash') for (const p of it.action.paths) assert.ok(p.startsWith(fixture + '/'), p);
  // every delete is a single-quoted path inside the home folder (double quotes would let $(...) run)
  if (it.cmd.startsWith('rm ')) assert.match(it.cmd, /^rm -rf '\/[^']+\/[^']+'$/, it.cmd); // one quoted absolute path
}
for (const p of S.processes) assert.ok(p.action.kind === 'kill' && p.action.pid === p.pid && /^\w{3} \w{3} \d{1,2} [\d:]{8} \d{4}$/.test(p.action.started), JSON.stringify(p.action));
for (const x of [...S.ai.skills, ...S.ai.mcp, ...S.ai.plugins, ...S.ai.agents, ...S.ai.commands]) {
  assert.ok(!/"/.test(x.removeCmd || ''), `${x.id}: remove command must not use double quotes: ${x.removeCmd}`);
  if (x.remove) assert.ok(KINDS.includes(x.remove.kind), x.id);
}
assert.ok(S.ai.mcp.some((m) => m.remove?.cwd), 'project MCP servers are removed inside their project folder');
console.log('ok: helpers + scan output (' + S.caches.length + ' caches, ' + S.ai.mcp.length + ' MCP, ' + S.processes.length + ' processes)');
// "Careful" items are moved to the Trash, never deleted for real
for (const it of [...S.caches, ...S.mac, ...S.projects]) if (it.level === 'caution' && it.action.paths) assert.equal(it.action.kind, 'trash', it.id);
assert.ok(S.ai.skills.filter((x) => x.remove).every((x) => x.remove.kind === 'trash'), 'removing a skill moves it to the Trash');
// Markdown renderer: pipe tables, dividers and front matter (SKILL.md pages)
{
  const a = src.indexOf('function renderMd'), b = src.indexOf('function itemPage');
  const renderMd = new Function('esc', src.slice(a, b) + '; return renderMd;')(esc);
  const html = renderMd('---\nname: x\ndescription: "quoted"\nmetadata:\n  k: v\n---\n| A | B |\n|---|:---:|\n| 1 | **2** |\n\n---\nend');
  assert.match(html, /<table><thead><tr><th>A<\/th><th style="text-align:center">B<\/th><\/tr><\/thead><tbody><tr><td>1<\/td><td style="text-align:center"><b>2<\/b><\/td><\/tr><\/tbody><\/table>/);
  assert.ok(html.includes('<hr>') && html.includes('<dd>quoted</dd>') && !html.includes('metadata'), html);
  assert.ok(!renderMd('<script>alert(1)</script>').includes('<script'), 'Markdown text is escaped');
  console.log('ok: Markdown tables, dividers, front matter');
}

// translations: every string has one entry per language
{
  const w = {}; new Function('window', fs.readFileSync(new URL('./src/i18n.js', import.meta.url), 'utf8'))(w);
  const keys = [...fs.readFileSync(new URL('./src/i18n.js', import.meta.url), 'utf8').matchAll(/^  (['"])(.*?)\1: \[/gm)].map((m) => m[2]);
  assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), [], 'a string listed twice: the later one silently wins');
  for (const [k, v] of Object.entries(w.I18N)) {
    assert.equal(v.length, w.I18N_LANGS.length, `i18n "${k}" needs ${w.I18N_LANGS.length} translations`);
    const n = (k.match(/\{n\}/g) || []).length;
    v.forEach((x) => assert.equal((x.match(/\{n\}/g) || []).length, n, `i18n "${k}": every language keeps its ${n} {n}`));
  }
  // app.js lookup: exact text, numbers and sizes as {n}, " · " parts one by one
  const tSrc = src.slice(src.indexOf('const NUM'), src.indexOf('const LINUX'));
  const t = new Function('window', 'LANG_I', tSrc + '; return t;')(w, w.I18N_LANGS.indexOf('de'));
  assert.equal(t('3 of 10 selected'), '3 von 10 ausgewählt');
  assert.equal(t('Clean 4.0 GB'), '4.0 GB bereinigen');
  assert.equal(t('Checking…'), 'Wird geprüft…');
  assert.equal(t('12d ago'), 'vor 12 T.');
  assert.equal(t('PID 42 · up 7d'), 'PID 42 · seit 7 T.');
  assert.equal(t('qwen8b-base model'), null);
  // SkillSpector's report -> verdict: "do not install" is high risk, findings are some risk, none is safe even if partial
  const ssVerdict = new Function(src.slice(src.indexOf('const SS_RANK'), src.indexOf('const aiConf')) + '; return ssVerdict;')();
  const rep = (recommendation, issues, is_complete = true) => ({ risk_assessment: { recommendation, score: 50 }, analysis_completeness: { is_complete }, issues });
  const hit = (pattern, severity, file) => ({ pattern, severity, location: { file, start_line: 3 } });
  assert.equal(ssVerdict(rep('DO_NOT_INSTALL', [hit('External Script Fetching', 'HIGH', 'SKILL.md')])).verdict, 'unsafe');
  assert.equal(ssVerdict(rep('CAUTION', [hit('Sudo', 'MEDIUM', 'a.sh'), hit('Sudo', 'MEDIUM', 'a.sh'), hit('Secrets', 'HIGH', 'b.py')])).reasons[0], 'Secrets · b.py:3', 'worst first');
  assert.equal(ssVerdict(rep('CAUTION', [hit('Sudo', 'MEDIUM', 'a.sh'), hit('Sudo', 'MEDIUM', 'a.sh')])).reasons[0], 'Sudo (2×) · a.sh:3', 'repeats grouped');
  const partial = ssVerdict(rep('CAUTION', [], false));
  assert.equal(partial.verdict, 'safe'); assert.ok(partial.reasons.some((r) => /not checked/.test(r)), 'a partial scan says so');
  console.log(`ok: translations (${Object.keys(w.I18N).length} strings × ${w.I18N_LANGS.length} languages)`);
}

// Stop ends a process without a rescan: it has to leave every list and the open sheet, or reopening brings it back
{
  const body = src.slice(src.indexOf('let openSes = null'), src.indexOf('const sesOpen'));
  const REG = new Map(), reg = (o) => (REG.set(o.id, o), o), P = (pid, extra) => reg({ id: 'proc-' + pid, pid, rss: 10, ...extra });
  const procs = [P(1), P(2, { ports: [4740] }), P(3)], forgotten = [procs[2]], S = { ports: [{ pid: 2, port: 4740 }, { pid: 9, port: 53 }] };
  const leftovers = [reg({ id: 'left-a', name: '2 leftover processes from x', procs: [{ pid: 3, rss: 10 }, { pid: 4, rss: 5 }], action: [{ pid: 3 }, { pid: 4 }] }), reg({ id: 'left-b', procs: [{ pid: 2, rss: 10 }], action: [{ pid: 2 }] })];
  let drawn = 0, sheet = { open: false, close() { this.open = false; } }, reopened = null;
  const forgetPids = new Function('procs', 'forgotten', 'S', 'leftovers', 'REG', 'procLine', '$', 'render', 'openItem', body + '; return forgetPids;')(
    procs, forgotten, S, leftovers, REG, (p) => 'p' + p.pid, (q) => (q === '#inspect' ? sheet : null), () => drawn++, (id) => (reopened = id));
  forgetPids(new Set([2, 3]));
  assert.deepEqual(procs.map((p) => p.pid), [1]); assert.equal(forgotten.length, 0); assert.ok(!REG.has('proc-2') && !REG.has('left-b'));
  assert.deepEqual(S.ports.map((p) => p.pid), [9], 'its ports go too');
  assert.deepEqual(leftovers.map((l) => [l.id, l.count, l.rss, l.name]), [['left-a', 1, 5, '1 leftover process from x']], 'a leftover keeps what is still running');
  assert.equal(drawn, 1, 'the page redraws');
  console.log('ok: a stopped process leaves the lists');
}

// one click may only stop a process (l/p/o.action are kill actions); anything that deletes goes through the plan first
{
  const used = [...src.matchAll(/copyBtn\(([\w.]+)/g)].map((m) => m[1]).filter((x) => x !== 'action');
  assert.deepEqual([...new Set(used)].sort(), ['l.action', 'o.action', 'p.action'], 'a one-click button that deletes: send it through openClean');
  console.log('ok: one-click buttons only stop processes');
}

// boot.js, i18n.js and app.js are plain scripts on one page: a top-level name declared in two of them stops the later one loading
{
  const fs2 = await import('node:fs');
  const names = (f) => [...fs2.readFileSync(new URL(f, import.meta.url), 'utf8').matchAll(/^(?:const|let|class|function)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
  const seen = new Map();
  for (const f of ['src/boot.js', 'src/i18n.js', 'src/app.js']) for (const n of names(f)) { if (seen.has(n)) throw new Error(`${n} is declared in both ${seen.get(n)} and ${f}`); seen.set(n, f); }
  console.log('ok: page scripts share no top-level names');
  // the app (boot.js) and the CLI each check the scan's version: one out of step means a full rescan on every launch
  const v = (f, re) => +(fs2.readFileSync(new URL(f, import.meta.url), 'utf8').match(re) || [])[1];
  const want = v('scan.mjs', /SCAN_VERSION = (\d+)/), got = { 'src/boot.js': v('src/boot.js', /\.v !== (\d+)/), 'sweepy.mjs': v('sweepy.mjs', /SCAN_V = (\d+)/) };
  for (const [f, n] of Object.entries(got)) if (n !== want) throw new Error(`${f} expects scan version ${n}, scan.mjs writes ${want}`);
  console.log(`ok: app and CLI expect scan version ${want}`);
}
