// Compiles sweepy.mjs (scanner + CLI + MCP) into one program for the app to bundle: src-tauri/binaries/sweepy-cli-<target triple>.
// Builds for this computer; SWEEPY_TRIPLE=x86_64-unknown-linux-gnu (or another key below) builds for another one.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
// x86_64 uses bun's baseline build: the default one needs AVX2 and crashes on older PCs and some VMs
const TARGETS = { 'aarch64-apple-darwin': 'bun-darwin-arm64', 'x86_64-unknown-linux-gnu': 'bun-linux-x64-baseline', 'aarch64-unknown-linux-gnu': 'bun-linux-arm64', 'x86_64-pc-windows-msvc': 'bun-windows-x64-baseline' };
const triple = process.env.SWEEPY_TRIPLE || { 'darwin-arm64': 'aarch64-apple-darwin', 'linux-x64': 'x86_64-unknown-linux-gnu', 'linux-arm64': 'aarch64-unknown-linux-gnu', 'win32-x64': 'x86_64-pc-windows-msvc' }[`${process.platform}-${process.arch}`];
if (!TARGETS[triple]) throw new Error(`No CLI build for ${triple || process.platform + '-' + process.arch}`);
const version = JSON.parse(fs.readFileSync(new URL('src-tauri/tauri.conf.json', import.meta.url), 'utf8')).version;
execFileSync('bun', ['build', 'sweepy.mjs', '--compile', '--minify', '--define', `SWEEPY_VERSION='${version}'`, `--target=${TARGETS[triple]}`, '--outfile', `src-tauri/binaries/sweepy-cli-${triple}${triple.includes('windows') ? '.exe' : ''}`], { stdio: 'inherit', cwd: fileURLToPath(new URL('.', import.meta.url)) });
