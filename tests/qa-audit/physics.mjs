// Full QA audit of the physics lab (static PWA). Read-only against the app: no source edits.
//   node tests/qa-audit/physics.mjs [baseURL]      default http://localhost:5317
import { suite, overflow, smallTargets, axe, hasAxe, VIEWPORTS } from './lib.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = (process.argv[2] || 'http://localhost:5317').replace(/\/$/, '');
const EXPS = ['pendulum', 'hooke', 'wax', 'specific', 'cooling', 'viscosity', 'surface', 'sound'];
const ROUTES = ['#/', '#/learn', '#/exam', '#/progress', '#/tools', '#/report', '#/about', ...EXPS.map(e => '#/exp/' + e)];
const S = suite('physics', join(HERE, 'results-physics'));
const toured = () => { localStorage.setItem('pl:toured', 'true'); };
const go = async (p, hash, wait = 700) => { await p.goto(BASE + '/' + hash); await p.waitForSelector('#app > *'); await p.waitForTimeout(wait); };
const XSS = `"><img src=x onerror="window.__xss=(window.__xss||0)+1"><svg onload="window.__xss=(window.__xss||0)+1">`;
const xssFired = p => p.evaluate(() => window.__xss || 0);

await S.start();
console.log('QA — physics lab @ ' + BASE);

// ─────────── Phase 2: functional / navigation ───────────
{
  const p = await S.page({ init: toured });
  for (const r of ROUTES) {
    await go(p, r);
    const st = await p.evaluate(() => ({ err: !!document.querySelector('.err-card'), h1: document.querySelectorAll('#app h1').length, title: document.title, txt: document.querySelector('#app').innerText.length }));
    S.rec('2-functional', `route ${r} renders`, !st.err && st.txt > 100 ? 'ok' : 'fail', st);
    if (st.h1 !== 1) S.rec('13-seo', `route ${r} has exactly one <h1>`, 'fail', `found ${st.h1}`);
  }
  const net = p.net, app = p.errors;
  S.rec('2-functional', 'no JavaScript errors across all 15 routes', app.length ? 'fail' : 'ok', app.slice(0, 5));
  if (net.length) S.rec('12-resilience', 'third-party resources that failed to load (fonts/CDN)', 'warn', [...new Set(p.failed)].slice(0, 5));
  // unknown routes
  for (const r of ['#/nope', '#/exp/xyz', '#/exp/pendulum/zzz']) {
    await go(p, r);
    const st = await p.evaluate(() => ({ text: document.querySelector('#app').innerText.slice(0, 120), links: document.querySelectorAll('#app a[href="#/"]').length }));
    S.rec('2-functional', `unknown route ${r} shows a useful page with a way home`, st.links ? 'ok' : 'warn', st);
  }
  // back / forward
  await go(p, '#/'); await go(p, '#/tools'); await go(p, '#/exp/hooke');
  await p.goBack(); await p.waitForTimeout(600); const b1 = await p.evaluate(() => location.hash);
  await p.goForward(); await p.waitForTimeout(600); const f1 = await p.evaluate(() => location.hash);
  S.rec('2-functional', 'browser back/forward move between routes', b1 === '#/tools' && f1 === '#/exp/hooke' ? 'ok' : 'fail', { back: b1, fwd: f1 });
  // per-route document titles
  const titles = new Set();
  for (const r of ['#/', '#/tools', '#/exp/hooke', '#/learn']) { await go(p, r); titles.add(await p.title()); }
  S.rec('13-seo', 'each route sets its own document title', titles.size >= 4 ? 'ok' : 'warn', [...titles]);
  await p.context().close();
}

// lab flow: DIY record → persists after reload; CSV export matches table
{
  const p = await S.page({ init: toured });
  await go(p, '#/exp/hooke/lab', 1200);
  await go(p, '#/exp/hooke/results', 900);
  await p.click('[data-r=sample]'); await p.waitForTimeout(700);
  const rows1 = await p.$$eval('.tbl tbody tr', t => t.length);
  await p.reload(); await p.waitForSelector('#app > *'); await p.waitForTimeout(900);
  const rows2 = await p.$$eval('.tbl tbody tr', t => t.length);
  S.rec('14-data', 'results table survives a reload', rows1 > 0 && rows1 === rows2 ? 'ok' : (rows1 ? 'fail' : 'unverified'), { before: rows1, after: rows2 });
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 4000 }).catch(() => null), p.click('[data-r=csv]').catch(() => {})]);
  if (dl) {
    const path = await dl.path(); const csv = (await import('node:fs')).readFileSync(path, 'utf8');
    writeFileSync(join(S.outDir, 'export.csv'), csv);
    const lines = csv.trim().split(/\r?\n/).filter(l => /^\s*\d+\s*,/.test(l)).length;
    S.rec('14-data', 'CSV export has one line per table row', lines === rows2 ? 'ok' : 'fail', { csvRows: lines, tableRows: rows2, bom: csv.charCodeAt(0) === 0xfeff });
  } else S.rec('14-data', 'CSV export downloads', 'unverified', 'no download event (button not found or no rows)');
  // boundary input in a table cell
  const cell = await p.$('.tbl tbody input');
  if (cell) {
    for (const v of ['-5', '0', '1e308', '99999999999999999999', '٢٫٥']) {
      await cell.evaluate((e, v) => { e.value = v; }, v); await cell.dispatchEvent('input'); await cell.dispatchEvent('change'); await p.waitForTimeout(150);
    }
    const appErr = p.errors.filter(e => !/Failed to load resource/.test(e));
    S.rec('2-functional', 'table accepts extreme numbers without errors', appErr.length ? 'fail' : 'ok', appErr.slice(0, 3));
    // type on the real table cell, the way an Arabic keyboard sends it
    await cell.evaluate(e => { e.value = ''; e.focus(); }); await p.keyboard.type('٢٫٥'); await p.waitForTimeout(200);
    const ar = (await cell.inputValue()) === '2.5';
    S.rec('10-i18n', 'number fields accept Arabic-Indic digits (٢٫٥ → 2.5)', ar ? 'ok' : 'fail', await cell.inputValue());
  }
  await p.context().close();
}

// ─────────── Phase 3 + 5: forms, weird input, XSS ───────────
{
  const p = await S.page({ init: toured });
  // report: name field → stored → rendered in the report preview
  await go(p, '#/report', 900);
  await p.fill('#rName', XSS); await p.dispatchEvent('#rName', 'input'); await p.dispatchEvent('#rName', 'change'); await p.waitForTimeout(500);
  await p.click('#app button.primary').catch(() => {}); await p.waitForTimeout(700);
  await p.reload(); await p.waitForSelector('#app > *'); await p.waitForTimeout(900);
  await p.click('#app button.primary').catch(() => {}); await p.waitForTimeout(700);
  const r1 = await xssFired(p);
  S.rec('5-security', 'report: student name with HTML is not executed (stored XSS)', r1 ? 'fail' : 'ok', r1 ? `payload executed ${r1}× after reload — js/tools.js:86 puts info.name raw into value="…", line 95 into the report HTML` : 'not executed');
  await S.shot(p, 'xss-report');
  // plotter axis labels
  await go(p, '#/tools', 900);
  if (await p.$('#plX')) { await p.fill('#plX', XSS); await p.dispatchEvent('#plX', 'input'); await p.waitForTimeout(500); }
  const r2 = await xssFired(p);
  S.rec('5-security', 'grapher: axis label with HTML is not executed (DOM XSS)', r2 > r1 ? 'fail' : 'ok', r2 > r1 ? 'js/tools2.js:65 passes the label into chartSVG → innerHTML' : 'escaped');
  // glossary search + stats textarea + sig figs + unit converter weird inputs
  await p.fill('#gQ', XSS); await p.waitForTimeout(300);
  await p.fill('#stIn', XSS + ' ' + 'x'.repeat(12000)); await p.dispatchEvent('#stIn', 'input'); await p.waitForTimeout(300);
  const r3 = await xssFired(p);
  S.rec('5-security', 'glossary search + stats box ignore HTML payloads', r3 > r2 ? 'fail' : 'ok', r3 > r2 ? 'executed' : '');
  const stats = await p.$eval('#stIn', e => e.closest('.tool').innerText.replace(/\s+/g, ' ').slice(0, 200));
  S.rec('2-functional', 'stats tool with 12k chars of junk shows no NaN/Infinity', /NaN|Infinity|undefined/.test(stats) ? 'fail' : 'ok', stats);
  for (const [v, label] of [['', 'empty'], ['-1', 'negative'], ['1e308', 'huge'], ['abc', 'text'], ['0', 'zero']]) {
    await p.$eval('#uVal', (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v); await p.waitForTimeout(150);
    const out = await p.$eval('#uVal', e => e.closest('.tool').innerText.replace(/\s+/g, ' ').slice(-120));
    if (/NaN|undefined|Infinity/.test(out)) S.rec('3-forms', `unit converter with ${label} input`, 'warn', out);
  }
  if (await p.$('#sgIn')) for (const v of ['', '0', '-0.00', '1e-30', '٠٫٠٠٤٥', '12345678901234567890']) {
    await p.fill('#sgIn', v); await p.dispatchEvent('#sgIn', 'input'); await p.waitForTimeout(150);
    const out = await p.$eval('#sgIn', e => e.closest('.tool').innerText.replace(/\s+/g, ' ').slice(-140));
    if (/NaN|undefined|Infinity/.test(out)) S.rec('3-forms', `sig-figs tool with "${v}"`, 'warn', out);
  }
  // header search
  await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press('/'); await p.waitForTimeout(400);
  await p.fill('#searchIn', XSS); await p.waitForTimeout(400);
  const r4 = await xssFired(p);
  S.rec('5-security', 'site search ignores HTML payloads', r4 > r3 ? 'fail' : 'ok');
  await p.keyboard.press('Escape');
  // notes: payload stored, shown again after reload
  await go(p, '#/exp/pendulum/notes', 900);
  await p.fill('#notesIn', XSS); await p.dispatchEvent('#notesIn', 'input'); await p.waitForTimeout(1500);
  await p.reload(); await p.waitForSelector('#notesIn'); await p.waitForTimeout(900);
  const kept = await p.$eval('#notesIn', e => e.value);
  const r5 = await xssFired(p);
  S.rec('14-data', 'notes are saved exactly as typed (incl. symbols)', kept === XSS ? 'ok' : 'fail', kept === XSS ? '' : { kept: kept.slice(0, 80) });
  S.rec('5-security', 'notes with HTML are not executed', r5 ? 'fail' : 'ok');
  await p.context().close();
}

// backup import: a crafted backup file (someone shares "my backup" in a group)
{
  const p = await S.page({ init: toured });
  p.removeAllListeners('dialog'); p.on('dialog', d => d.accept());
  await go(p, '#/tools', 900);
  // same shape as a real export (store.all() drops the pl: prefix) and the same UTF-8 BOM the app writes
  const evil = '\ufeff' + JSON.stringify({ report: { name: XSS, code: '1', group: '', date: '' }, 'data:pendulum': { rows: [[XSS, '1']] } });
  const f = join(S.outDir, 'evil-backup.json'); writeFileSync(f, evil);
  await p.setInputFiles('#bkIn', f); await p.waitForTimeout(2500);
  await go(p, '#/report', 900); await p.click('#app button.primary').catch(() => {}); await p.waitForTimeout(700);
  await go(p, '#/exp/pendulum/results', 900);
  const r = await xssFired(p);
  const keys = await p.evaluate(() => Object.keys(localStorage).filter(k => /report|data:pend/.test(k)));
  const restored = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('pl:report')).code === '1'; } catch { return false; } });
  S.rec('14-data', 'importing a backup (with the BOM the app itself writes) restores the data', restored ? 'ok' : 'fail', keys);
  S.rec('5-security', 'importing a crafted backup file cannot run script', r ? 'fail' : 'ok', r ? `executed ${r}×; imported keys ${keys}` : `keys after import: ${keys}`);
  // round trip: export → import gives the same data
  await go(p, '#/tools', 900);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 4000 }).catch(() => null), p.click('#bkOut')]);
  if (dl) {
    const txt = (await import('node:fs')).readFileSync(await dl.path(), 'utf8'); writeFileSync(join(S.outDir, 'export-backup.json'), txt); let ok = false, why = ''; try { ok = typeof JSON.parse(txt) === 'object'; } catch (e) { why = e.message; }
    S.rec('14-data', 'backup file opens in other tools (JSON.parse without stripping a BOM)', ok ? 'ok' : 'warn', `${txt.length} bytes ${why} — the app's own import still reads it`);
  } else S.rec('14-data', 'backup export downloads', 'fail', 'no download');
  await p.context().close();
}

// ─────────── Phase 12: storage blocked / corrupt, offline ───────────
{
  const p = await S.page({ init: () => { Storage.prototype.getItem = () => { throw new Error('blocked'); }; Storage.prototype.setItem = () => { throw new Error('blocked'); }; } });
  await go(p, '#/', 1200); await go(p, '#/exp/pendulum', 1200);
  const err = await p.evaluate(() => !!document.querySelector('.err-card'));
  S.rec('12-resilience', 'app works with localStorage blocked (private mode / disabled cookies)', !err && !p.errors.filter(e => !/blocked/.test(e)).length ? 'ok' : 'fail', p.errors.slice(0, 3));
  await p.context().close();
  const q = await S.page({ init: () => { for (const k of ['pl:progress', 'pl:report', 'pl:data:pendulum', 'pl:theme', 'pl:srs']) localStorage.setItem(k, '{not json'); localStorage.setItem('pl:toured', 'true'); } });
  for (const r of ['#/', '#/progress', '#/report', '#/exp/pendulum', '#/learn']) await go(q, r, 700);
  const err2 = await q.evaluate(() => !!document.querySelector('.err-card'));
  S.rec('12-resilience', 'corrupt saved data does not break any page', !err2 && !q.errors.length ? 'ok' : 'fail', q.errors.slice(0, 3));
  await q.context().close();
}

// ─────────── Phase 8: responsive ───────────
{
  const bad = [], tiny = {};
  for (const [w, h] of VIEWPORTS) {
    const p = await S.page({ viewport: { width: w, height: h }, init: toured });
    for (const r of ROUTES) {
      await go(p, r, 500);
      const o = await overflow(p); if (o.over > 1) bad.push(`${w}×${h} ${r}: +${o.over}px ${o.bad.join(', ')}`);
      if (w === 375) { const s = await smallTargets(p, 24); if (s.length) tiny[r] = s.slice(0, 6); }
    }
    if ([320, 375, 1280, 2560].includes(w)) { await go(p, '#/', 900); await S.shot(p, `home-${w}`); await go(p, '#/exp/pendulum', 1200); await S.shot(p, `pendulum-${w}`); }
    await p.context().close();
  }
  S.rec('8-responsive', `no horizontal scroll on ${VIEWPORTS.length} viewports × ${ROUTES.length} routes`, bad.length ? 'fail' : 'ok', bad.slice(0, 8));
  S.rec('8-responsive', 'no tap target under 24×24 px on a 375 px phone (WCAG 2.5.8)', Object.keys(tiny).length ? 'warn' : 'ok', tiny);
  const p = await S.page({ viewport: { width: 375, height: 812 }, init: toured, ctx: { isMobile: true, hasTouch: true } }); // a real phone: touch pointer
  const t44 = {}; const t44list = {}; for (const r of ['#/', '#/exp/pendulum', '#/tools', '#/learn']) { await go(p, r, 700); const l = await smallTargets(p, 44); t44[r] = l.length; if (l.length) t44list[r] = l.slice(0, 6); }
  S.rec('8-responsive', 'tap targets at least 44×44 px on a phone (best practice)', Object.values(t44).some(n => n > 0) ? 'warn' : 'ok', Object.keys(t44list).length ? t44list : t44);
  await p.context().close();
  // 200% zoom ≈ 640 css px wide on a 1280 screen
  const z = await S.page({ viewport: { width: 640, height: 400 }, init: toured }); const zb = [];
  for (const r of ROUTES) { await go(z, r, 400); const o = await overflow(z); if (o.over > 1) zb.push(r + ' +' + o.over); }
  S.rec('8-responsive', '200% zoom (640×400 css px) has no horizontal scroll', zb.length ? 'fail' : 'ok', zb);
  await z.context().close();
  S.rec('8-responsive', 'Firefox + WebKit (Safari) runs', 'unverified', 'only Chromium is installed on this machine; Firefox/WebKit need `npx playwright install firefox webkit` (~200 MB) — waiting for Morfi');
}

// ─────────── Phase 9: accessibility ───────────
{
  if (!hasAxe) S.rec('9-a11y', 'axe-core scan', 'unverified', 'axe-core not installed in QA_TOOLS');
  else for (const scheme of ['dark', 'light']) {
    const p = await S.page({ scheme, init: (s => () => { localStorage.setItem('pl:toured', 'true'); localStorage.setItem('pl:theme', JSON.stringify(s)); })(scheme) });
    const all = {};
    for (const r of ROUTES) { await go(p, r, 1300); await p.evaluate(() => document.querySelectorAll('[data-reveal]').forEach(e => e.classList.add('in'))); await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important}' }); await p.waitForTimeout(400); /* measure finished colours, not mid-fade */ for (const v of await axe(p)) { (all[v.id] ||= { impact: v.impact, help: v.help, routes: [], n: 0, targets: v.targets }).routes.push(r); all[v.id].n += v.n; } }
    const list = Object.entries(all);
    S.rec('9-a11y', `axe-core WCAG 2.2 AA, ${scheme} theme, all routes`, list.some(([, v]) => ['critical', 'serious'].includes(v.impact)) ? 'fail' : list.length ? 'warn' : 'ok', list.map(([id, v]) => `${id} (${v.impact}, ${v.n} nodes on ${v.routes.length} routes: ${v.routes.slice(0, 3).join(' ')}) e.g. ${v.targets[0]}`));
    await p.context().close();
  }
  // keyboard: tab through home, every focus visible
  const p = await S.page({ init: toured }); await go(p, '#/', 900);
  const noRing = [];
  for (let i = 0; i < 40; i++) {
    await p.keyboard.press('Tab');
    const f = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); const vis = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 || cs.boxShadow !== 'none'; return { el: e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''), vis }; });
    if (f && !f.vis) noRing.push(f.el);
  }
  S.rec('9-a11y', 'every element reached with Tab shows a focus ring (home, 40 stops)', noRing.length ? 'fail' : 'ok', [...new Set(noRing)]);
  const lang = await p.evaluate(() => [document.documentElement.lang, document.documentElement.dir]);
  S.rec('10-i18n', 'html lang="ar" dir="rtl"', lang[0] === 'ar' && lang[1] === 'rtl' ? 'ok' : 'fail', lang);
  const fonts = await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family).filter((v, i, a) => a.indexOf(v) === i); });
  S.rec('10-i18n', 'Arabic web fonts actually load', fonts.length ? 'ok' : 'fail', fonts);
  await p.context().close();
  const rm = await S.page({ reduced: true, init: toured }); await go(rm, '#/', 1000);
  const anim = await rm.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && (a.effect?.getTiming().iterations === Infinity)).map(a => a.animationName || a.effect?.target?.className).slice(0, 6));
  S.rec('9-a11y', 'prefers-reduced-motion: no endless animations on home', anim.length ? 'warn' : 'ok', anim);
  await rm.context().close();
}

// ─────────── Phase 11: performance ───────────
{
  const p = await S.page({ init: toured });
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const t0 = Date.now(); await p.goto(BASE + '/#/'); await p.waitForSelector('#app h1'); const tH1 = Date.now() - t0;
  await p.waitForLoadState('load'); const tLoad = Date.now() - t0;
  const bytes = await p.evaluate(() => performance.getEntriesByType('resource').reduce((s, r) => s + (r.transferSize || r.encodedBodySize || 0), 0) + (performance.getEntriesByType('navigation')[0]?.transferSize || 0));
  S.rec('11-performance', 'first visit on slow 4G + 4× slower CPU: headline visible', tH1 < 4000 ? 'ok' : 'warn', { headlineMs: tH1, loadMs: tLoad, kB: Math.round(bytes / 1024) });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  // memory: walk the routes 4 times
  await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage');
  const heap = async () => (await cdp.send('Runtime.getHeapUsage')).usedSize;
  await go(p, '#/'); const h0 = await heap();
  for (let k = 0; k < 4; k++) for (const r of ROUTES) await go(p, r, 250);
  await go(p, '#/'); await p.waitForTimeout(800); await cdp.send('HeapProfiler.collectGarbage'); const h1 = await heap();
  S.rec('11-performance', 'memory after visiting 60 pages (GC forced)', h1 - h0 < 15e6 ? 'ok' : 'warn', { startMB: +(h0 / 1e6).toFixed(1), endMB: +(h1 / 1e6).toFixed(1) });
  // long data: 1000 rows in a results table
  await p.evaluate(() => localStorage.setItem('pl:data:hooke', JSON.stringify({ rows: Array.from({ length: 1000 }, (_, i) => [50 + i, (i * 0.42).toFixed(2)]) })));
  const t1 = Date.now(); await go(p, '#/exp/hooke/results', 300); await p.waitForSelector('.tbl tbody tr'); const tRows = Date.now() - t1;
  const n = await p.$$eval('.tbl tbody tr', t => t.length);
  S.rec('11-performance', '1000-row results table renders', n >= 1000 && tRows < 5000 ? 'ok' : 'warn', { rows: n, ms: tRows, errors: p.errors.slice(0, 2) });
  await p.context().close();
}

// ─────────── Phase 13: SEO + links ───────────
{
  const p = await S.page({ init: toured });
  const links = new Set();
  for (const r of ROUTES) { await go(p, r, 400); (await p.$$eval('a[href]', as => as.map(a => a.href))).forEach(h => links.add(h)); }
  const files = [...links].filter(h => h.startsWith(BASE) && !h.includes('#'));
  const ext = [...links].filter(h => !h.startsWith(BASE) && /^https?:/.test(h));
  const broken = [];
  for (const u of new Set([...files, ...['/robots.txt', '/sitemap.xml', '/manifest.webmanifest', '/icons/og.png', '/icons/favicon-32.png', '/icons/apple-touch-icon.png'].map(x => BASE + x)])) {
    const r = await p.request.get(u).catch(e => ({ status: () => e.message })); if (r.status() !== 200) broken.push(`${u} → ${r.status()}`);
  }
  S.rec('13-seo', `internal files linked from every page load (${files.length} + 6 meta files)`, broken.length ? 'fail' : 'ok', broken);
  const extBad = [];
  for (const u of ext) { const r = await p.request.get(u, { timeout: 15000, maxRedirects: 5 }).catch(e => ({ status: () => 'ERR ' + e.message.slice(0, 40) })); if (r.status() >= 400 || typeof r.status() === 'string') extBad.push(`${u} → ${r.status()}`); }
  S.rec('13-seo', `external links reachable (${ext.length})`, extBad.length ? 'warn' : 'ok', extBad);
  await go(p, '#/');
  const meta = await p.evaluate(() => ({ title: document.title, desc: document.querySelector('meta[name=description]')?.content?.length, canon: document.querySelector('link[rel=canonical]')?.href, og: document.querySelector('meta[property="og:image"]')?.content, tw: document.querySelector('meta[name="twitter:card"]')?.content, icon: !!document.querySelector('link[rel*=icon]') }));
  S.rec('13-seo', 'title, description, canonical, og:image, twitter card, favicon', meta.title && meta.desc > 50 && meta.canon && /^https:/.test(meta.og || '') && meta.tw && meta.icon ? 'ok' : 'fail', meta);
  await p.context().close();
}

// ─────────── Phase 12: offline + SW update ───────────
{
  const p = await S.page({ sw: 'allow', init: toured });
  await go(p, '#/', 1500); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(1500);
  await p.context().setOffline(true);
  await go(p, '#/exp/wax', 1500).catch(() => {});
  const ok = await p.evaluate(() => !!document.querySelector('#app canvas')).catch(() => false);
  S.rec('12-resilience', 'offline after first visit: an experiment page still opens', ok ? 'ok' : 'fail');
  const pdf = await p.evaluate(async () => { const r = await fetch('pdf/wax.pdf').catch(() => null); return r ? { status: r.status, text: r.status === 200 ? '' : (await r.text()).slice(0, 4000) } : { status: 'offline', text: '' }; }).catch(() => ({ status: 'n/a', text: '' }));
  const explained = pdf.status === 200 || /محتاج نت/.test(pdf.text);
  S.rec('12-resilience', 'offline: a lab-manual PDF not opened before opens or explains why not', explained ? 'ok' : 'warn', `fetch pdf offline → ${pdf.status}${explained && pdf.status !== 200 ? ' with an Arabic "needs internet the first time" page' : ''}`);
  await p.context().close();
}

const checks = await S.end();
process.exitCode = checks.some(c => c.status === 'fail') ? 1 : 0;
