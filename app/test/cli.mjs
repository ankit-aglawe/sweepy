// CLI + MCP check on the test fixture: `sweepy scan/plan --json` and a full MCP session over stdio.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const cli = path.join(here, '..', 'sweepy.mjs');
const env = { ...process.env, SWEEPY_OS: 'darwin', SWEEPY_HOME: path.join(here, 'fixtures/home') }; // the fixture is laid out like a Mac
const run = (...a) => JSON.parse(execFileSync('node', [cli, ...a, '--json'], { env, encoding: 'utf8' }));

const s = run('scan');
assert.ok(s.biggest.length && s.aiAddons.skills >= 1, 'scan summary');
const p = run('plan', 'cache-npm', 'db-mysql-shop-dev', 'nope');
assert.deepEqual(p.notFound, ['nope']);
assert.equal(p.items.find((x) => x.id === 'db-mysql-shop-dev').does, 'runs mysql -u root -e DROP DATABASE `shop-dev`');
assert.match(p.howToClean, /open Sweepy/);
assert.ok(run('audit').some((x) => x.name === 'danger-zone' && x.level === 'risky'), 'audit lists the risky skill');
// terminal use: errors exit 1, items by part of a name or by number from the last list
const term = (...a) => { try { return { out: execFileSync('node', [cli, ...a], { env: { ...env, NO_COLOR: '1' }, encoding: 'utf8', stdio: 'pipe' }), code: 0 }; } catch (e) { return { out: String(e.stdout) + e.stderr, code: e.status }; } };
assert.equal(term('bogus').code, 1, 'unknown command fails');
assert.match(term('list', 'nope').out, /Pick one of: caches/);
assert.equal(term('plan').code, 1, 'plan needs items');
assert.ok(!/import \{/.test(term('--help').out), 'help shows no source code');
assert.equal(run('plan', 'npm cache').items[0].id, 'cache-npm', 'plan by part of a name');
term('list', 'caches'); const first = run('list', 'caches')[0].id;
assert.equal(run('plan', '1').items[0].id, first, 'plan by number from the last list');
for (const c of ['startup', 'ports', 'skills', 'mcp', 'plugins', 'agents', 'docker', 'system']) assert.ok(Array.isArray(run('list', c)), 'list ' + c);
assert.ok(run('list', 'skills').some((x) => x.name.startsWith('danger-zone') && x.level === 'risky'), 'skills list shows risk level');
for (const c of ['clean', 'stop', 'remove']) assert.equal(term(c).code, 1, c + ' refuses without a terminal');
assert.match(term().out, /sweepy stop/, 'welcome lists the commands');

// MCP: initialize, list tools (all read-only), call one, unknown method
const srv = spawn('node', [cli, 'mcp'], { env });
const lines = [];
srv.stdout.on('data', (d) => lines.push(...String(d).split('\n').filter(Boolean)));
const send = (o) => srv.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...o }) + '\n');
send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } } });
send({ method: 'notifications/initialized' });
send({ id: 2, method: 'tools/list' });
send({ id: 3, method: 'tools/call', params: { name: 'sweepy_list', arguments: { category: 'hidden' } } });
send({ id: 4, method: 'tools/call', params: { name: 'sweepy_clean', arguments: {} } });
send({ id: 5, method: 'nope' });
send({ id: 6, method: 'tools/call', params: { name: 'sweepy_plan', arguments: { ids: ['3'] } } }); // an agent passing a row number
const deadline = Date.now() + 60000;
while (lines.length < 6 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 100));
srv.kill();
const res = Object.fromEntries(lines.map((l) => JSON.parse(l)).map((m) => [m.id, m]));
assert.equal(res[1].result.serverInfo.name, 'sweepy');
const tools = res[2].result.tools;
assert.deepEqual(tools.map((t) => t.name), ['sweepy_scan', 'sweepy_list', 'sweepy_processes', 'sweepy_audit_addons', 'sweepy_plan']);
assert.ok(tools.every((t) => t.annotations.readOnlyHint), 'every tool is read-only');
assert.ok(JSON.parse(res[3].result.content[0].text).some((x) => x.id === 'db-mysql-shop-dev'), 'list hidden returns the database');
assert.ok(res[4].result.isError, 'there is no clean tool');
assert.equal(res[5].error.code, -32601);
assert.ok(!res[6].result.isError && JSON.parse(res[6].result.content[0].text).notFound.length === 1, 'a row number from an agent is not found, not a crash');
console.log(`ok: CLI + MCP (${tools.length} read-only tools)`);
