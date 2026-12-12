/* Demo video (ui-demo skill): Discover → Rehearse → Record.
   node tests/demo.mjs --rehearse     checks every selector, records nothing
   node tests/demo.mjs                records media/demo-physics-lab.webm (+ .mp4 if ffmpeg exists)
   Server must be running on :5317. Uses the Playwright copy already on this machine (PW env to override). */
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const BASE = process.env.BASE || 'http://localhost:5317';
const PW = process.env.PW || join(homedir(), '.cache/khaam-motion/toolkit/node_modules/playwright/index.mjs');
const { chromium } = await import(PW);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'media'), TMP = join(OUT, '.raw');
const REHEARSAL = process.argv.includes('--rehearse');
const W = 1280, H = 720;

/* ---------- overlays (re-injected after every navigation) ---------- */
async function overlays(page) {
  await page.evaluate(() => {
    if (!document.getElementById('demo-cursor')) {
      const c = document.createElement('div'); c.id = 'demo-cursor';
      c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M5 3L19 12L12 13L9 20L5 3Z" fill="white" stroke="black" stroke-width="1.5" stroke-linejoin="round"/></svg>';
      c.style.cssText = 'position:fixed;z-index:999999;pointer-events:none;width:26px;height:26px;left:640px;top:360px;transition:left .1s,top .1s;filter:drop-shadow(1px 2px 3px rgba(0,0,0,.4))';
      document.body.appendChild(c);
      document.addEventListener('mousemove', e => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; });
    }
    if (!document.getElementById('demo-subtitle')) {
      const b = document.createElement('div'); b.id = 'demo-subtitle'; b.dir = 'rtl';
      b.style.cssText = 'position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:999998;max-width:80%;text-align:center;padding:10px 22px;border-radius:12px;background:rgba(0,0,0,.78);color:#fff;font:600 20px "IBM Plex Sans Arabic",system-ui,sans-serif;transition:opacity .3s;pointer-events:none;opacity:0';
      document.body.appendChild(b);
    }
  });
}
async function say(page, t, hold = 900) {
  await page.evaluate(t => { const b = document.getElementById('demo-subtitle'); if (!b) return; if (t) { b.textContent = t; b.style.opacity = '1'; } else b.style.opacity = '0'; }, t);
  if (t) await page.waitForTimeout(hold);
}
async function moveAndClick(page, sel, label, after = 900) {
  const el = typeof sel === 'string' ? page.locator(sel).first() : sel;
  if (!await el.isVisible().catch(() => false)) { console.error(`WARNING: "${label}" not visible (${sel})`); return false; }
  await el.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  const box = await el.boundingBox();
  if (box) { await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 14 }); await page.waitForTimeout(350); }
  await el.click(); await page.waitForTimeout(after); return true;
}
const smooth = (page, y) => page.evaluate(y => window.scrollTo({ top: y, behavior: 'smooth' }), y);
const smoothTo = (page, sel, off = 90) => page.evaluate(([s, o]) => { const e = document.querySelector(s); if (e) window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - o, behavior: 'smooth' }); }, [sel, off]);
async function go(page, hash) { await page.goto(BASE + '/' + hash); await page.waitForSelector('#app *'); await page.waitForTimeout(600); await overlays(page); }

/* ---------- the story ---------- */
const STEPS = [
  ['#/', '#app a.exp-card[href="#/exp/pendulum"]', 'pendulum card'],
  ['#/exp/pendulum', '[data-mode=watch]', 'watch-mode button'],
  ['#/exp/pendulum', '.anat-fr', 'interactive figure'],
  ['#/exp/pendulum', '#themeBtn', 'theme toggle'],
  ['#/exp/sound', '#labHost canvas', 'sound lab'],
  ['#/learn', '[data-deck]', 'flashcard deck'],
  ['#/progress', '#app h1, #app h2', 'progress page'],
];

const browser = await chromium.launch();
if (REHEARSAL) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block' }); const page = await ctx.newPage();
  let ok = true;
  for (const [hash, sel, label] of STEPS) {
    await go(page, hash); const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded().catch(() => {});
    const v = await el.isVisible().catch(() => false); console.log(`${v ? 'REHEARSAL OK  ' : 'REHEARSAL FAIL'} ${label}  (${hash} ${sel})`); ok &&= v;
  }
  await browser.close(); console.log(ok ? 'REHEARSAL PASSED' : 'REHEARSAL FAILED'); process.exit(ok ? 0 : 1);
}

rmSync(TMP, { recursive: true, force: true }); mkdirSync(TMP, { recursive: true });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: TMP, size: { width: W, height: H } }, serviceWorkers: 'block', locale: 'ar-EG', colorScheme: 'dark' });
await ctx.addInitScript(() => { localStorage.setItem('pl:toured', 'true'); localStorage.setItem('pl:mute', 'true'); localStorage.setItem('pl:theme', '"dark"'); });
const page = await ctx.newPage();
try {
  // 1 — entry
  await go(page, '#/'); await page.waitForTimeout(1500);
  await say(page, 'معمل الفيزياء التفاعلي — 8 تجارب بتتعمل قدامك', 2600);
  await smoothTo(page, '#app a.exp-card[href="#/exp/pendulum"]', 160); await page.waitForTimeout(1600);
  await say(page, 'اختار تجربة… البندول البسيط', 600);
  await moveAndClick(page, '#app a.exp-card[href="#/exp/pendulum"]', 'pendulum card', 1800); await overlays(page);

  // 2 — the lab runs the experiment by itself
  await say(page, 'المعمل الافتراضي: «شاهد التجربة» بيعملها خطوة بخطوة', 600);
  await smoothTo(page, '#labHost', 70); await page.waitForTimeout(1200);
  await moveAndClick(page, '[data-mode=watch]', 'watch mode', 900);
  await moveAndClick(page, '.start-ov [data-go]', 'start demo', 600);
  await page.waitForTimeout(6500);
  await say(page, 'القراءات بتتسجّل في الجدول، والجراف والحسابات بتطلع لوحدها', 600);
  await smoothTo(page, '#resHost', 80); await page.waitForTimeout(3800);

  // 3 — interactive figure
  await say(page, 'شكل تفاعلي لكل تجربة — دوس عليه وغيّر الطول', 600);
  await page.locator('.anat-fr').scrollIntoViewIfNeeded(); await page.frameLocator('.anat-fr').locator('[data-readout]').waitFor();
  await smoothTo(page, '.anat-fr', 20); await page.waitForTimeout(2200);
  const fr = page.locator('.anat-fr'); const fb = await fr.boundingBox();
  if (fb) { for (let k = 0; k < 2; k++) { await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height * 0.4, { steps: 12 }); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(2600); } }

  // 4 — variation: light theme
  await say(page, 'ثيم فاتح وغامق', 300);
  await moveAndClick(page, '#themeBtn', 'theme toggle', 2200);
  await moveAndClick(page, '#themeBtn', 'theme toggle back', 1200);

  // 5 — another experiment
  await go(page, '#/exp/sound'); await say(page, 'سرعة الصوت بأنبوبة الرنين', 400);
  await smoothTo(page, '#labHost', 70); await page.waitForTimeout(1500);
  await moveAndClick(page, '[data-mode=watch]', 'watch mode', 700); await moveAndClick(page, '.start-ov [data-go]', 'start demo', 5200);

  // 6 — study tools
  await go(page, '#/learn'); await say(page, 'مذاكرة: فلاش كاردز بتكرار متباعد', 600);
  await moveAndClick(page, '[data-deck]', 'deck', 1200); await moveAndClick(page, '.fc-card', 'flip card', 1800);
  await moveAndClick(page, '[data-ans="1"]', 'knew it', 1400);

  // 7 — result
  await go(page, '#/progress'); await say(page, 'تقدّمك: مستوى، شارات، وسلسلة أيام', 2400);
  await smooth(page, 500); await page.waitForTimeout(1800);
  await say(page, 'Designed & developed by Morfi', 2600); await say(page, '');
} catch (e) { console.error('DEMO ERROR:', e.message); }
finally {
  const v = page.video(); await ctx.close(); await browser.close();
  mkdirSync(OUT, { recursive: true });
  const webm = join(OUT, 'demo-physics-lab.webm'); copyFileSync(await v.path(), webm); rmSync(TMP, { recursive: true, force: true });
  console.log('Video saved:', webm);
  try {
    const mp4 = join(OUT, 'demo-physics-lab.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'slow', '-movflags', '+faststart', mp4]);
    if (existsSync(mp4)) console.log('MP4 saved:', mp4);
  } catch (e) { console.warn('ffmpeg conversion skipped:', e.message.split('\n')[0]); }
}
