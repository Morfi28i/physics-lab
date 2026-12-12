/* Unit tests (tdd skill) — node --test tests/unit.test.mjs
   Seams: (1) the math helpers in js/lib.js that every results table and graph uses,
          (2) the physics shown by the anatomy figures (figures/figs/*.mjs) against textbook values and the sims.
   Expected values are worked by hand / taken from the lab manual — never recomputed the way the code does. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// lib.js touches the DOM at import time in a few helpers: give it the minimum it needs.
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.window = globalThis; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.document = { documentElement: {}, querySelector: () => null, createElement: () => ({}), addEventListener() {}, dispatchEvent() {} };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
const { linreg, mean, std, sig, fmt, num, clamp } = await import('../js/lib.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`);

/* ---------- seam 1: statistics behind the results ---------- */
test('linreg: exact line y = 2x + 1 → slope 2, intercept 1, R² = 1', () => {
  const f = linreg([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }, { x: 3, y: 7 }]);
  near(f.m, 2, 1e-12); near(f.b, 1, 1e-12); near(f.r2, 1, 1e-12);
});

test('linreg: worked example with scatter (x 1..5, y 2,4,5,4,5) → m 0.6, b 2.2, R² 0.6', () => {
  const f = linreg([[1, 2], [2, 4], [3, 5], [4, 4], [5, 5]].map(([x, y]) => ({ x, y })));
  near(f.m, 0.6, 1e-9); near(f.b, 2.2, 1e-9); near(f.r2, 0.6, 1e-9);
});

test('linreg through the origin: Hooke data F = k·x gives k from Σxy/Σx²', () => {
  // x: 1.96, 3.92, 5.88 cm under 49000, 98000, 147000 dyne → k = 25000 dyne/cm exactly
  const f = linreg([[1.96, 49000], [3.92, 98000], [5.88, 147000]].map(([x, y]) => ({ x, y })), true);
  near(f.m, 25000, 1e-6); assert.equal(f.b, 0);
});

test('linreg ignores blank cells and refuses degenerate input', () => {
  assert.equal(linreg([{ x: 1, y: 2 }]), null, 'one point');
  assert.equal(linreg([{ x: 2, y: 1 }, { x: 2, y: 5 }]), null, 'vertical line');
  const f = linreg([{ x: 0, y: 0 }, { x: NaN, y: 9 }, { x: 1, y: 1 }, { x: 2, y: 2 }]);
  near(f.m, 1, 1e-12);
});

test('mean / std (sample) of the pendulum timings 1.55, 1.57, 1.56 s', () => {
  near(mean([1.55, 1.57, 1.56]), 1.56, 1e-12);
  near(std([1.55, 1.57, 1.56]), 0.01, 1e-12);
  assert.ok(Number.isNaN(mean([]))); assert.ok(Number.isNaN(std([5])));
});

test('sig keeps the requested significant figures', () => {
  assert.equal(sig(9.80665, 4), '9.807');
  assert.equal(sig(346.4512, 4), '346.5');
  assert.equal(sig(0.092, 2), '0.092');
  assert.equal(sig(0, 4), '0');
  assert.equal(sig(Infinity), '—');
});

test('sig keeps significant figures for very small values too (e.g. 1.2346e-4)', () => {
  assert.equal(sig(0.00012346, 4), '0.0001235');
});

test('fmt and num handle empty / bad input without throwing', () => {
  assert.equal(fmt(null), '—'); assert.equal(fmt(NaN), '—'); assert.equal(fmt(2.5, 1), '2.5');
  assert.ok(Number.isNaN(num(''))); assert.equal(num(' 3.5 '), 3.5); assert.equal(clamp(12, 0, 10), 10);
});

/* ---------- seam 2: physics the figures show ---------- */
const figSrc = n => readFileSync(new URL(`../figures/figs/${n}.mjs`, import.meta.url), 'utf8');
const simSrc = n => readFileSync(new URL(`../js/sims/${n}.js`, import.meta.url), 'utf8');

test('pendulum figure: T = 2π√(L/g) — 100 cm → 2.007 s (manual value)', () => {
  const T = L => 2 * Math.PI * Math.sqrt(L / 980);
  near(T(100), 2.007, 0.001); assert.match(figSrc('pendulum'), /G = 980/);
});

test('hooke figure uses the same spring constant as the sim (k = 25000 dyne/cm)', () => {
  assert.match(figSrc('hooke'), /K = 25000/);
  assert.match(simSrc('hooke'), /25000|2\.5e4/);
});

test('sound figure: 256 Hz, 3 cm tube at 25 °C → first resonance ≈ 32.9 cm, v ≈ 346.45 m/s', () => {
  const v = (331.3 + 0.606 * 25) * 100, L = v / (4 * 256) - 0.3 * 3;
  near(v / 100, 346.45, 0.01); near(L, 32.93, 0.01); assert.match(figSrc('sound'), /331\.3 \+ 0\.606/);
});

test('specific-heat figure: 100 g copper at 100 °C into 100 g water + 50 g Cu cup at 25 °C → 31.1 °C', () => {
  // heat balance by hand: 100·0.092·(100−T) = (100 + 50·0.092)(T − 25)  →  T = 3535 / 113.8 = 31.06
  const T = (100 * 0.092 * 100 + (100 + 4.6) * 25) / (100 * 0.092 + 104.6);
  near(T, 31.06, 0.05); assert.match(figSrc('specific'), /MCAL = 50, CCAL = 0\.092/);
});

test('viscosity figure matches the sim liquid (glycerin ρ 1.26, η 9.5 P) → v_t(r = 0.1 cm) ≈ 1.50 cm/s', () => {
  const vt = 2 / 9 * 0.1 ** 2 * (7.8 - 1.26) * 980 / 9.5;
  near(vt, 1.50, 0.01); assert.match(simSrc('viscosity'), /rho: 1\.26, eta: 9\.5/);
  assert.match(figSrc('viscosity'), /RHO1 = 1\.26, RHO2 = 7\.8, ETA = 9\.5/);
});

test('surface figure: water in a 0.25 mm tube rises ≈ 5.88 cm; mercury is depressed', () => {
  const h = (g, rho, th, r) => 2 * g * Math.cos(th * Math.PI / 180) / (r * rho * 980);
  near(h(72, 1, 0, 0.025), 5.88, 0.01); assert.ok(h(465, 13.6, 140, 0.025) < 0);
});

test('cooling figure: τ = (m + mC)/K for 150 g water ≈ 12 min, as in the sim', () => {
  near((150 + 50 * 0.092) / 0.2147 / 60, 12, 0.05); assert.match(simSrc('cooling'), /K0 = 0\.2147/);
});

/* Deploy seam: GitHub Pages runs Jekyll, which silently drops files and folders starting with "_"
   (js/sims/_kit.js went missing live and 4 labs failed). .nojekyll turns that off. */
test('deploy: any _file in the site needs .nojekyll at the root', async () => {
  const { readdirSync, existsSync } = await import('node:fs');
  const root = (await import('node:url')).fileURLToPath(new URL('..', import.meta.url));
  const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'tests' ? [] : e.isDirectory() ? walk(d + e.name + '/') : [d + e.name]);
  const underscored = walk(root).filter(f => f.slice(root.length).split('/').some(part => part.startsWith('_')));
  if (underscored.length) assert.ok(existsSync(root + '.nojekyll'), `.nojekyll missing; Pages would drop: ${underscored.slice(0, 3).join(', ')}`);
});
