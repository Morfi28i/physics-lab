/* End-to-end tests (e2e-testing skill) — real Chromium via Playwright, against the local server.
   Run:  node tests/e2e.mjs                       (server must be up on :5317 — .claude/launch.json "physics-lab")
         BASE=http://localhost:5317 PW=/path/to/node_modules/playwright node tests/e2e.mjs
   Uses the Playwright library already on this machine (no install); set PW to point at another copy. */
import { homedir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.BASE || 'http://localhost:5317';
const PW = process.env.PW || join(homedir(), '.cache/khaam-motion/toolkit/node_modules/playwright/index.mjs');
const { chromium } = await import(PW);
const EXPS = ['pendulum', 'hooke', 'wax', 'specific', 'cooling', 'viscosity', 'surface', 'sound'];
const ROUTES = ['#/', '#/learn', '#/exam', '#/progress', '#/tools', '#/report', '#/about', ...EXPS.map(e => '#/exp/' + e)];

const results = []; let failed = 0;
async function test(name, fn) {
  const t0 = Date.now();
  try { await fn(); results.push(`  ✓ ${name} (${Date.now() - t0} ms)`); }
  catch (e) { failed++; results.push(`  ✗ ${name}\n      ${String(e.message || e).split('\n')[0]}`); }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

const browser = await chromium.launch();
/* fresh context per test: no shared localStorage / service worker between tests */
async function page({ mobile = false, sw = 'block', reduced = false } = {}) {
  const ctx = await browser.newContext({ reducedMotion: reduced ? 'reduce' : 'no-preference', viewport: mobile ? { width: 375, height: 812 } : { width: 1280, height: 800 }, isMobile: mobile, hasTouch: mobile, serviceWorkers: sw, locale: 'ar-EG' });
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/favicon|fonts\.g|ERR_INTERNET|net::/.test(m.text())) p.errors.push(m.text()); });
  return p;
}
const go = async (p, hash) => { await p.goto(BASE + '/' + hash); await p.waitForSelector('#app *'); await p.waitForTimeout(400); };

await test('home renders 8 experiment cards with no console errors', async () => {
  const p = await page(); await go(p, '#/');
  const n = await p.locator('a[href^="#/exp/"]').count();
  expect(n >= 8, `only ${n} experiment links`); expect(!p.errors.length, p.errors.join(' | ')); await p.context().close();
});

await test('every experiment page loads its lab canvas and its interactive figure', async () => {
  const p = await page();
  for (const id of EXPS) {
    await go(p, '#/exp/' + id);
    await p.waitForSelector('#labHost canvas', { timeout: 8000 });
    const fr = p.locator('.anat-fr'); await fr.scrollIntoViewIfNeeded();
    const readout = await p.frameLocator('.anat-fr').locator('[data-readout]').textContent({ timeout: 8000 });
    expect(readout && readout.trim().length > 3, `${id}: empty figure readout`);
  }
  expect(!p.errors.length, p.errors.join(' | ')); await p.context().close();
});

await test('all 15 routes: no horizontal overflow on a 375 px phone, tab bar visible', async () => {
  const p = await page({ mobile: true });
  for (const r of ROUTES) {
    await go(p, r);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(over <= 0, `${r}: overflows by ${over}px`);
  }
  expect(await p.locator('.tabbar').isVisible(), 'tab bar hidden on mobile');
  expect(!p.errors.length, p.errors.join(' | ')); await p.context().close();
});

await test('regression: choosing Light in Settings switches the theme immediately', async () => {
  // the first-visit tour opens at 1.4 s and covers the header: this test is about the theme, so start as a returning visitor
  const p = await page(); await p.addInitScript(() => localStorage.setItem('pl:toured', 'true')); await go(p, '#/');
  await p.waitForSelector('#setBtn', { state: 'visible' }); await p.click('#setBtn'); await p.waitForSelector('[data-set=theme]', { state: 'visible' }); await p.selectOption('[data-set=theme]', 'light');
  expect(await p.evaluate(() => document.documentElement.dataset.theme) === 'light', 'theme did not change');
  await p.selectOption('[data-set=theme]', 'dark');
  expect(await p.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'theme did not change back');
  await p.context().close();
});

await test('regression: mute stays in sync between the header button and the lab button', async () => {
  const p = await page(); await go(p, '#/exp/sound'); await p.waitForSelector('[data-t=snd]');
  const before = await p.innerHTML('[data-t=snd]');
  await p.click('#sndBtn');
  expect(await p.innerHTML('[data-t=snd]') !== before, 'lab button icon did not follow the header');
  await p.click('[data-t=snd]');
  expect(!(await p.locator('#sndBtn').getAttribute('class')).includes('off'), 'header did not follow the lab button');
  await p.context().close();
});

await test('regression: a double tap on a flashcard answer counts once and skips nothing', async () => {
  const p = await page(); await go(p, '#/learn');
  await p.click('[data-deck]'); await p.click('.fc-card'); await p.waitForTimeout(250);
  await p.locator('[data-ans="1"]').dblclick(); await p.waitForTimeout(600);
  expect((await p.textContent('.fc-count')).startsWith('2 /'), 'card counter skipped: ' + await p.textContent('.fc-count'));
  const cards = await p.evaluate(() => JSON.parse(localStorage.getItem('pl:prog') || '{}').cards);
  expect(cards === 1, `counted ${cards} reviews`); await p.context().close();
});

await test('mock exam: answer every question → score screen, review list, one saved attempt', async () => {
  const p = await page(); await go(p, '#/exam');
  await p.selectOption('#exT', '0'); await p.click('#exGo');
  const n = await p.locator('.exam-dots i').count();
  for (let i = 0; i < n; i++) { await p.locator('.exam-q [data-o]').first().click(); await p.waitForTimeout(950); }
  await p.waitForSelector('#exAgain');
  expect(await p.locator('.exam-review .rv').count() === n, 'review rows missing');
  const exams = await p.evaluate(() => JSON.parse(localStorage.getItem('pl:prog')).exams.length);
  expect(exams === 1, `${exams} exam attempts saved`); await p.context().close();
});

await test('lab: watch mode runs the demo and fills the results table', async () => {
  const p = await page(); await go(p, '#/exp/hooke'); await p.waitForSelector('#labHost canvas');
  await p.click('[data-mode=watch]'); await p.click('.start-ov [data-go]');
  await p.selectOption('[data-t=speed]', { index: (await p.locator('[data-t=speed] option').count()) - 1 }).catch(() => {});
  await p.waitForFunction(() => document.querySelectorAll('#resHost tbody tr').length >= 3, null, { timeout: 60000 });
  expect(!p.errors.length, p.errors.join(' | ')); await p.context().close();
});

await test('regression: the running demo does not pull the page back while you read further down', async () => {
  const p = await page(); await go(p, '#/exp/pendulum'); await p.waitForSelector('#labHost canvas');
  await p.click('[data-mode=watch]'); await p.click('.start-ov [data-go]'); await p.waitForTimeout(800);
  await p.locator('#s-theory').scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  const y0 = await p.evaluate(() => scrollY); await p.waitForTimeout(7000);
  const y1 = await p.evaluate(() => scrollY);
  expect(Math.abs(y1 - y0) < 40, `page jumped from ${y0} to ${y1}`); await p.context().close();
});

await test('regression: every page renders with reduced motion and without View Transitions', async () => {
  for (const noVT of [false, true]) {
    const p = await page({ reduced: !noVT });
    if (noVT) await p.addInitScript(() => { delete Document.prototype.startViewTransition; });
    for (const r of ROUTES) {
      await go(p, r);
      expect(!(await p.locator('.err-card').count()), `${noVT ? 'no View Transitions' : 'reduced motion'}: ${r} shows the error page`);
    }
    expect(!p.errors.length, p.errors.join(' | ')); await p.context().close();
  }
});

await test('sim that fails to load shows an error card, and "try again" recovers it', async () => {
  const p = await page(); let block = true;
  await p.route(/\/js\/sims\/wax\.js(\?.*)?$/, r => block ? r.abort() : r.continue());
  await go(p, '#/exp/wax'); await p.waitForSelector('.err-card [data-retry-sim]', { timeout: 8000 });
  block = false; await p.click('[data-retry-sim]');
  await p.waitForSelector('#labHost canvas', { timeout: 8000 }); await p.context().close();
});

await test('PWA: after the first visit the app opens with the network off', async () => {
  const p = await page({ sw: 'allow' }); await go(p, '#/');
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(800);
  await p.context().setOffline(true); await p.reload(); await p.waitForSelector('#app *', { timeout: 8000 });
  const txt = await p.textContent('#app'); expect(txt.trim().length > 50, 'blank page offline');
  await p.context().close();
});

await test('keyboard: "/" opens search, Esc closes the settings dialog and returns focus', async () => {
  const p = await page(); await go(p, '#/');
  await p.keyboard.press('/'); await p.waitForTimeout(200);
  expect(await p.evaluate(() => document.activeElement?.tagName) === 'INPUT', 'search did not take focus'); await p.keyboard.press('Escape');
  await p.focus('#setBtn'); await p.keyboard.press('Enter'); await p.waitForSelector('.modal'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  expect(await p.evaluate(() => document.activeElement?.id) === 'setBtn', 'focus not restored');
  await p.context().close();
});

await browser.close();
console.log(`\nE2E — ${BASE}\n` + results.join('\n') + `\n\n${failed ? '✗ ' + failed + ' failed' : '✓ all ' + results.length + ' passed'}`);
process.exit(failed ? 1 : 0);
