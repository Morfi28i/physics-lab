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

/* ---- solved problems (js/solved.js): re-solve each one from its own given data and check the printed answer ---- */
const { SOLVED, SOLVED_STEPS } = await import('../js/solved.js');
const approx = (got, want, tol, what) => assert.ok(Math.abs(got - want) <= tol, `${what}: got ${got}, the page says ${want}`);
const col = (p, i) => p.given.rows.map(r => +r[i]);

test('solved problems: every experiment has one, in the five report steps, Arabic and English for every text', () => {
  assert.deepEqual(SOLVED_STEPS.map(s => s[0]), ['aim', 'theory', 'tools', 'steps', 'results']);
  for (const id of ['pendulum', 'hooke', 'wax', 'specific', 'cooling', 'viscosity', 'surface', 'sound']) {
    const p = SOLVED[id]; assert.ok(p, id);
    for (const k of ['q', 'aim', 'theory', 'answer']) assert.ok(p[k][0] && p[k][1], `${id}.${k} needs both languages`);
    for (const k of ['tools', 'steps']) assert.equal(p[k][0].length, p[k][1].length, `${id}.${k}: Arabic and English lists differ in length`);
  }
});
test('solved pendulum: g from the slope of T² vs L is 981.8 cm/s² (0.18 % error)', () => {
  const p = SOLVED.pendulum, L = col(p, 0), T = col(p, 1).map(t => t / 10);
  const g = 4 * Math.PI ** 2 / linreg(L.map((x, i) => ({ x, y: T[i] ** 2 }))).m;
  approx(g, 981.8, 0.1, 'g');
});
test('solved hooke: k from F vs Δx is 26 102 dyne/cm', () => {
  const p = SOLVED.hooke, k = linreg(col(p, 0).map((m, i) => ({ x: col(p, 1)[i] - 20, y: m * 980 }))).m;
  approx(k, 26102, 2, 'k');
});
test('solved wax: the plateau 240–390 s averages 53.95 °C', () => {
  const T = SOLVED.wax.given.rows.filter(r => r[0] >= 240 && r[0] <= 390).map(r => r[1]);
  approx(mean(T), 53.95, 0.001, 'T_f');
});
test('solved specific heat: C_s of copper is 0.0938 cal/g·°C', () => {
  const [Ms, Ti, Mw, Mc, Tw, Tf] = SOLVED.specific.given.rows[0];
  approx((Mw * 1 + Mc * 0.21) * (Tf - Tw) / (Ms * (Ti - Tf)), 0.0938, 0.00005, 'C_s');
});
test('solved cooling: τ from ln(T − 25) vs t is 12.0 min', () => {
  const p = SOLVED.cooling, m = linreg(col(p, 0).map((t, i) => ({ x: t, y: Math.log(col(p, 1)[i] - 25) }))).m;
  approx(-1 / m, 11.99, 0.01, 'τ');
});
test('solved viscosity: η from v vs r² is 9.57 P', () => {
  const p = SOLVED.viscosity, m = linreg(col(p, 0).map((r, i) => ({ x: r * r, y: 40 / col(p, 1)[i] }))).m;
  approx(2 * (7.8 - 1.26) * 980 / (9 * m), 9.57, 0.01, 'η');
});
test('solved surface tension: γ from h vs 1/r is 71.8 dyne/cm', () => {
  const p = SOLVED.surface, m = linreg(col(p, 0).map((r, i) => ({ x: 1 / r, y: col(p, 1)[i] }))).m;
  approx(980 * m / 2, 71.79, 0.01, 'γ');
});
test('solved sound: mean v with the 0.6d end correction is 34 323 cm/s', () => {
  const p = SOLVED.sound, v = col(p, 0).map((F, i) => 4 * (col(p, 1)[i] + 1.8) * F);
  approx(mean(v), 34323, 1, 'v');
});

/* ---- problem 2 per experiment = the lab worksheets: re-solve each from its given table ---- */
const { SHEET } = await import('../js/solved.js');
const scol = (id, i) => SHEET[id].given.rows.map(r => +r[i]);
test('sheet problems: all 8 exist, bilingual, each with its figure on disk', () => {
  const { existsSync } = require_fs;
  for (const id of ['pendulum', 'hooke', 'wax', 'specific', 'cooling', 'viscosity', 'surface', 'sound']) {
    const p = SHEET[id]; assert.ok(p, id);
    for (const k of ['q', 'aim', 'theory', 'answer', 'fig']) assert.ok(p[k][0] && p[k][1], `${id}.${k} needs both languages`);
    for (const k of ['tools', 'steps']) assert.equal(p[k][0].length, p[k][1].length, `${id}.${k} lists differ`);
    assert.ok(existsSync(new URL('../' + p.img, import.meta.url)), `${id} figure missing`);
  }
});
const require_fs = await import('node:fs');
test('sheet pendulum: end-point slope 0.04025 → g 980.8, best fit → 979.9 cm/s²', () => {
  const L = scol('pendulum', 1).map(l => l + 1), T2 = scol('pendulum', 2).map(t => (t / 10) ** 2);
  approx(4 * Math.PI ** 2 / ((2.82 - 1.21) / 40), 980.8, 0.05, 'g (end points)');
  approx(4 * Math.PI ** 2 / linreg(L.map((x, i) => ({ x, y: T2[i] }))).m, 979.9, 0.05, 'g (best fit)');
});
test('sheet hooke: k = 24 500 dyne/cm', () => {
  approx(linreg(scol('hooke', 2).map((m, i) => ({ x: scol('hooke', 3)[i] - 15, y: m * 980 }))).m, 24500, 0.5, 'k');
});
test('sheet viscosity: η = 8.90 P for every ball and from the slope', () => {
  const r = scol('viscosity', 1), v = scol('viscosity', 3).map(t => 36 / t);
  r.forEach((ri, i) => approx(2 * ri * ri * 6.54 * 980 / (9 * v[i]), 8.90, 0.005, 'η ball ' + (i + 1)));
});
test('sheet wax: plateau 3.5–6.0 min is 54.0 °C', () => {
  const g = SHEET.wax.given; const T = g.head.slice(1).map((t, i) => [+t, g.rows[0][i + 1]]).filter(([t]) => t >= 3.5 && t <= 6).map(x => x[1]);
  assert.equal(T.length, 6); approx(mean(T), 54.0, 1e-9, 'T_f');
});
test('sheet specific heat: C_s = 0.0932 cal/g·°C', () => {
  const [Ms, Mc, Mw, Ti, Tw, Tf] = SHEET.specific.given.rows[0];
  approx((Mw + Mc * 0.093) * (Tf - Tw) / (Ms * (Ti - Tf)), 0.0932, 0.00005, 'C_s');
});
test('sheet cooling: τ ≈ 20.0 min', () => {
  const g = SHEET.cooling.given; const pts = g.head.slice(1).map((t, i) => ({ x: +t, y: Math.log(g.rows[0][i + 1] - 25) }));
  approx(-1 / linreg(pts).m, 20.0, 0.05, 'τ');
});
test('sheet sound: mean V = 344.3 m/s', () => {
  const v = scol('sound', 1).map((F, i) => 4 * (scol('sound', 3)[i] + 1.8) * F / 100);
  approx(mean(v), 344.3, 0.05, 'V');
});
test('sheet surface tension: mean γ = 72.75 dyne/cm', () => {
  const g = scol('surface', 1).map((r, i) => scol('surface', 2)[i] * 980 * r / 2);
  approx(mean(g), 72.75, 0.01, 'γ');
});

/* ---- "حل كأنك في الامتحان" practice generators (js/solve.js): every random question must be solvable to its own answer ---- */
const { GEN, mark } = await import('../js/solve.js');
const G = (p, i) => p.given.rows.map(r => +r[i]);
const resolve = {
  pendulum: p => 4 * Math.PI ** 2 / linreg(G(p, 0).map((L, i) => ({ x: L, y: (G(p, 1)[i] / 10) ** 2 }))).m,
  hooke: p => { const x0 = +p.q[1].match(/x₀ = ([\d.]+)/)[1]; return linreg(G(p, 0).map((m, i) => ({ x: +(G(p, 1)[i] - x0).toFixed(1), y: m * 980 }))).m; },
  wax: p => { const T = G(p, 1); return mean(T.slice(T.length - 10, T.length - 4)); },
  specific: p => { const [Ms, Ti, Mw, Mc, Tw, Tf] = p.given.rows[0].map(Number); return (Mw + Mc * 0.21) * (Tf - Tw) / (Ms * (Ti - Tf)); },
  cooling: p => { const Tr = +p.q[1].match(/T_r = (\d+)/)[1]; return -1 / linreg(G(p, 0).map((t, i) => ({ x: t, y: Math.log(G(p, 1)[i] - Tr) }))).m; },
  viscosity: p => 2 * 6.54 * 980 / (9 * linreg(G(p, 0).map((r, i) => ({ x: r * r, y: 40 / G(p, 1)[i] }))).m),
  surface: p => mean(G(p, 0).map((r, i) => G(p, 1)[i] * 980 * r / 2)),
  sound: p => mean(G(p, 0).map((F, i) => 4 * (G(p, 1)[i] + 1.8) * F / 100)),
};
test('practice generators: 30 random questions per experiment each re-solve to their own answer, and that answer is physical', () => {
  const sane = { pendulum: [940, 1020], hooke: [12000, 40000], wax: [48, 60], specific: [0.07, 0.25], cooling: [8, 28], viscosity: [7, 13], surface: [66, 79], sound: [330, 360] };
  for (const id in GEN) for (let n = 0; n < 30; n++) {
    const p = GEN[id]();
    approx(resolve[id](p), p.ask.val, Math.abs(p.ask.val) * 0.002, `${id} #${n}`);
    assert.ok(p.ask.val > sane[id][0] && p.ask.val < sane[id][1], `${id}: ${p.ask.val} is not physical`);
    for (const k of ['q', 'answer']) assert.ok(p[k][0] && p[k][1], `${id}.${k} bilingual`);
  }
});
test('mark: accepts within tolerance, rejects outside, ignores junk, reads Arabic digits', () => {
  const a = { val: 980, tol: 0.02 };
  assert.equal(mark(a, '985'), true); assert.equal(mark(a, '1010'), false); assert.equal(mark(a, 'abc'), null);
  assert.equal(mark(a, '٩٨٢'), true);
  assert.equal(mark({ val: 54, abs: 0.6 }, '54.5'), true); assert.equal(mark({ val: 54, abs: 0.6 }, '55'), false);
});
