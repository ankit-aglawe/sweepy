// Load the newest scan saved by "Rescan"; on first launch (or after an update that changes the scan), scan this Mac first.
// A separate file, not inline, so the app's CSP can stay `script-src 'self'`.
// The Linux app runs this same page: Mac words become Linux ones as text is shown (app.js uses osWords too)
// The Windows app runs it too: there the words become Windows ones (Recycle Bin, File Explorer, Credential Manager)
const BOOT_WIN = !!window.__TAURI__ && /Windows/.test(navigator.userAgent);
const BOOT_LINUX = !!window.__TAURI__ && !BOOT_WIN && /Linux/.test(navigator.userAgent);
if (BOOT_LINUX || BOOT_WIN) document.documentElement.classList.add('linux', ...(BOOT_WIN ? ['windows'] : [])); // .linux: own title bar, no Full Disk Access
window.osWords = (s) => !(BOOT_LINUX || BOOT_WIN) || typeof s !== 'string' ? s : s
  .replace(/macOS’s own window/g, 'your system’s password prompt').replace(/Mac password/g, 'password').replace(/Sweepy Mac app/g, 'Sweepy app')
  .replace(/Starts with Your Mac/g, BOOT_WIN ? 'Starts with Windows' : 'Starts at login').replace(/Mac [Jj]unk/g, (m) => (m[4] === 'J' ? 'System Junk' : 'System junk')).replace(/\b(this|your|the|This|Your|The) Mac\b/g, BOOT_WIN ? '$1 PC' : '$1 computer')
  .replace(/Part of macOS \([^)]*\)/g, 'Part of your system').replace(/\bFinder\b/g, BOOT_WIN ? 'File Explorer' : 'Files').replace(/Keychain/g, BOOT_WIN ? 'Credential Manager' : 'keyring')
  .replace(/\bthe Trash\b/g, BOOT_WIN ? 'the Recycle Bin' : 'the Trash').replace(/\bTrash\b/g, BOOT_WIN ? 'Recycle Bin' : 'Trash')
  .replace(/[,、] ?Xcode/g, '').replace(/\b([Dd]ieser|[Dd]iesen|[Dd]iesem|[Dd]ein|[Dd]einen|[Dd]einem|Ihr|Ihren|Ihrem) Mac\b/g, BOOT_WIN ? '$1 PC' : '$1 Computer') // German: "Dieser Linux" is wrong
  .replace(/\b([Ee]ste|del|[Tt]u) Mac\b/g, BOOT_WIN ? '$1 PC' : '$1 equipo').replace(/\b([Cc])e Mac\b/g, BOOT_WIN ? '$1e PC' : '$1et ordinateur').replace(/\b([Tt]on|du) Mac\b/g, BOOT_WIN ? '$1 PC' : '$1 ordinateur') // "Este Linux", "Ce Linux" read wrong
  .replace(/(この|这台 ?|이 )Mac/g, (m, p) => BOOT_WIN ? m.replace('Mac', 'PC') : ({ 'この': 'このコンピュータ', '이 ': '이 컴퓨터' })[p] || '这台电脑').replace(/电脑 (?=\p{Script=Han})/gu, '电脑')
  .replace(/macOS/g, BOOT_WIN ? 'Windows' : 'Linux').replace(/\bMac\b/g, BOOT_WIN ? 'PC' : 'Linux');
// theme now, not when app.js runs: the page stays hidden until the app has drawn (html.ready), but the background shows
try { const th = localStorage.getItem('sweepy-theme'); document.documentElement.dataset.theme = !th || th === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : th; } catch {}
// .ready shows the page; the Mac window itself starts hidden and is shown here, after the theme is set, so it never flashes white
const bootReady = () => { document.documentElement.classList.add('ready'); window.__TAURI__?.window?.getCurrentWindow().show().catch(() => {}); };
(async () => {
  const t = window.__TAURI__;
  if (!t) { bootReady(); document.body.textContent = 'This is the Sweepy Mac app UI. Open it with `npm run app`, or see the website in the sweepy-website folder next to this repo.'; return; }
  let j = null;
  try { j = await t.core.invoke('load_scan'); } catch (e) { console.warn(e); }
  let scan = null; // parsed once: the scan is a few MB, and the page stays hidden until it has drawn
  try { scan = j && JSON.parse(j); if (scan && scan.v !== 17) scan = null; } catch { scan = null; } // older scans have older actions: scan again (keep in step with SCAN_VERSION in scan.mjs)
  if (!scan) j = null;
  if (!j) {
    const o = document.getElementById('first-scan');
    // theme and language before app.js loads, so the first screen already looks right
    let pref = {}; try { pref = { theme: localStorage.getItem('sweepy-theme') || 'system', lang: localStorage.getItem('sweepy-lang') || 'system', seen: localStorage.getItem('sweepy-welcomed') }; } catch {}
    document.documentElement.dataset.theme = pref.theme === 'system' || !pref.theme ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : pref.theme;
    const li = (window.I18N_LANGS || []).indexOf(pref.lang === 'system' || !pref.lang ? (navigator.language || 'en').slice(0, 2) : pref.lang);
    const tr = (en) => window.osWords((li >= 0 && window.I18N?.[en]?.[li]) || en);
    // first launch ever: the minute of scanning doubles as the welcome; a button takes you in once the scan is done
    const first = !pref.seen, go = document.getElementById('fs-go');
    if (first) {
      o.classList.add('welcome');
      const w = document.getElementById('fs-welcome'); w.hidden = false;
      w.querySelectorAll('[data-t]').forEach((el) => { el.textContent = tr(el.dataset.t); });
      document.getElementById('fs-fda').hidden = BOOT_LINUX || BOOT_WIN; // Full Disk Access is a Mac thing
      document.getElementById('fs-fda').addEventListener('click', () => t.core.invoke('open_full_disk_access').catch(() => {}));
    } else { o.querySelector('h2').textContent = tr('Scanning your Mac…'); }
    bootReady(); o.hidden = false;
    try { await t.core.invoke('rescan'); j = await t.core.invoke('load_scan'); }
    catch (e) { o.classList.remove('welcome'); document.getElementById('fs-welcome').hidden = true; o.querySelector('p').textContent = String(e); return; }
    try { localStorage.setItem('sweepy-welcomed', '1'); } catch {}
    if (first) { // wait for the person: no screen jumping away on its own
      go.disabled = false; go.querySelector('[data-t]').textContent = tr('See what I found') + ' →';
      await new Promise((r) => go.addEventListener('click', r, { once: true }));
    }
    o.hidden = true;
  }
  window.SCAN = scan || JSON.parse(j);
  const s = document.createElement('script'); s.src = '/app.js'; s.onload = s.onerror = bootReady; document.body.append(s); // shown even if app.js throws
})();
