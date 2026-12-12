const root = process.argv[2];
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => mem[k] = String(v), removeItem: k => delete mem[k] };
globalThis.window = globalThis; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.document = { documentElement: {}, querySelector: () => null, createElement: () => ({}) };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#888' });
globalThis.performance ??= { now: () => Date.now() };
const mkCtx = () => { const grad = { addColorStop() {} }; return new Proxy({}, { get: (t, k) => k in t ? t[k] : (k.startsWith('create') ? () => grad : k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: (t, k, v) => (t[k] = v, true) }); };
const P = { bg: '#000', panel: '#111', text: '#fff', muted: '#999', line: '#333', accent: '#fb5', d1: '#4cc', d2: '#7f9', d3: '#fb4', d4: '#f57', glass: '#fff', metal: '#ccc', dark: true };
const ids = (process.argv[3] || 'pendulum,hooke,wax,specific,cooling,viscosity,surface,sound').split(',');
for (const id of ids) {
  const sim = (await import(`${root}/js/sims/${id}.js`)).default;
  const Pm = {}; sim.controls.forEach(c => Pm[c.id] = c.value);
  const lab = { speed: sim.defaultSpeed || 1, t: 0, s: null, mode: 'watch', setParam(k, v) { Pm[k] = v; sim.onParam && sim.onParam(lab.s, k, v, lab); }, say() {}, record() { return L.record(); }, beep() {} };
  lab.s = sim.init({ P: Pm, lab });
  const rows = []; let draws = 0, errs = [];
  const ctx = mkCtx();
  const stepFor = (sec, pred) => { const dt = Math.min(sim.maxDt || 1 / 60, 0.05); let t = 0; while (t < sec) { sim.step(lab.s, dt, lab); lab.t += dt; t += dt; if (pred && pred(lab.s)) return true; if ((Math.round(t / dt) % 400) === 0) { try { sim.draw(ctx, lab.s, { w: 900, h: 560, t: lab.t, P, forces: true }); draws++; } catch (e) { errs.push('draw: ' + e.stack.split('\n').slice(0, 2).join(' ')); return true; } } } return false; };
  const L = {
    say() {}, speed(v) { lab.speed = v; }, pause: async () => {},
    wait: async s => { stepFor(s); }, waitFor: async (p, m = 600) => { if (!stepFor(m, p)) errs.push('waitFor timeout ' + p.toString().slice(0, 60)); },
    set: async (k, v) => lab.setParam(k, v), act: k => sim.onAction(lab.s, k, lab),
    record: () => { const r = sim.record(lab.s, lab); if (r.error) errs.push('record: ' + r.error); else rows.push(r.row); return r; }, get s() { return lab.s; }
  };
  sim.hud(lab.s, lab);
  const t0 = Date.now();
  try { await sim.demo(L, lab.s); } catch (e) { errs.push('demo: ' + e.stack.split('\n').slice(0, 3).join(' ')); }
  try { sim.thumb(ctx, 300, 180, 1.3, P); } catch (e) { errs.push('thumb: ' + e.message); }
  const f = {}; sim.analysis.fields.forEach(x => f[x.id] = x.value); if (sim.syncFields) Object.assign(f, sim.syncFields(Pm));
  const out = sim.analysis.compute(f, rows), so = sim.analysis.compute(f, sim.analysis.sample());
  const r = out.result, rs = so.result;
  console.log(`\n== ${id}  rows=${rows.length} draws=${draws} simT=${lab.t.toFixed(0)}s wall=${Date.now() - t0}ms`);
  console.log('  rows:', JSON.stringify(rows).slice(0, 300));
  console.log('  demo result:', r ? `${r.label} = ${r.value?.toFixed(4)} ${r.unit} theo=${r.theo} err=${r.theo ? (Math.abs(r.value - r.theo) / r.theo * 100).toFixed(2) + '%' : '-'}` : out.need);
  console.log('  sample result:', rs ? `${rs.value?.toFixed(4)} theo=${rs.theo}` : so.need, ' charts:', so.charts.length);
  if (errs.length) console.log('  ERRORS:', errs.slice(0, 5));
}
