/* Experiment 5 — Specific heat of solids, method of mixtures. Heat exchange solid ↔ (water + calorimeter) with optional realistic losses. Units: g, °C, cal, s. */
import { text, gauss, fmt, sig, mean, thermometer, miniPlot, Particles, clamp, lerp, roundRect } from '../lib.js';
import { hotplate } from './_kit.js';

const MAT = {
  cu: { name: 'نحاس', C: 0.092, rho: 8.96, col: ['#7a3d16', '#e8915a'] },
  al: { name: 'ألومنيوم', C: 0.215, rho: 2.70, col: ['#6c7480', '#dfe4ea'] },
  fe: { name: 'حديد', C: 0.113, rho: 7.87, col: ['#3d434b', '#9aa3ad'] },
  br: { name: 'نحاس أصفر (Brass)', C: 0.090, rho: 8.50, col: ['#7a5a12', '#f2cf6b'] },
  pb: { name: 'رصاص', C: 0.031, rho: 11.3, col: ['#40464f', '#8e98a5'] }
};
const MCAL = 50, CCAL = 0.092;

export default {
  speeds: [1, 2, 5, 10, 30], defaultSpeed: 2, maxDt: 1 / 30, sound: false,
  recordHint: 'سخّن العينة لحد ~90°C، أسقطها في المسعر، وسجّل أعلى حرارة وصلها المسعر.',
  controls: [
    { id: 'mat', type: 'select', label: 'مادة العينة', value: 'cu', options: Object.entries(MAT).map(([k, v]) => [k, `${v.name} (C = ${v.C})`]) },
    { id: 'V', type: 'range', label: 'حجم العينة V (m = ρV)', min: 4, max: 30, step: 1, value: 12, unit: 'cm³' },
    { id: 'Vw', type: 'range', label: 'حجم المية في المسعر', min: 50, max: 200, step: 10, value: 100, unit: 'mL' },
    { id: 'Tw', type: 'range', label: 'حرارة المية الأولية T_w', min: 15, max: 30, step: 1, value: 25, unit: '°C' },
    { id: 'loss', type: 'toggle', label: 'فقد حراري واقعي (أثناء النقل وللجو)', value: true }
  ],
  actions: [
    { id: 'boil', label: s => s.boiler ? 'اطفي الغلاية' : 'شغّل الغلاية', icon: '🔥', primary: true },
    { id: 'drop', label: 'أسقط العينة في المسعر', icon: '⤓', enabled: s => s.phase === 'heat' && s.Ts >= 80 },
    { id: 'again', label: 'محاولة جديدة', icon: '↺', enabled: s => s.phase === 'mix' && s.tm > 10 }
  ],
  syncFields: P => ({ Cref: MAT[P.mat].C }),
  init({ P }) { const Tw = +P.Tw; return { P, phase: 'prep', boiler: false, Tboil: Tw, Ts: Tw, Tw, Tw0: Tw, Ti: null, Tmax: Tw, tm: 0, anim: 0, pos: 0, ps: new Particles(120), hs: [], hw: [] }; },
  Ms(s) { return MAT[s.P.mat].rho * +s.P.V; },
  onParam(s, id) { if (s.phase !== 'mix' && ['Tw', 'Vw'].includes(id)) { s.Tw = s.Tw0 = s.Tmax = +s.P.Tw; } if (id === 'mat' || id === 'V') { if (s.phase === 'mix') { const { boiler, Tboil } = s; Object.assign(s, this.init({ P: s.P }), { boiler, Tboil, phase: boiler ? 'heat' : 'prep' }); } } },
  onAction(s, id, lab) {
    if (id === 'boil') { s.boiler = !s.boiler; if (s.phase === 'prep') s.phase = 'heat'; }
    if (id === 'drop') { s.phase = 'mix'; s.Ti = s.Ts; s.tm = 0; s.anim = 0; s.Tw0 = s.Tw; s.Tmax = s.Tw; s.hs = []; s.hw = []; if (s.P.loss) s.Ts -= 1.2 + Math.random() * .6; }
    if (id === 'again') { const { boiler, Tboil } = s; Object.assign(s, this.init({ P: s.P }), { boiler, Tboil, phase: boiler ? 'heat' : 'prep' }); }
  },
  clock(s) { return s.phase === 'mix' ? s.tm : 0; },
  step(s, dt, lab) {
    const m = MAT[s.P.mat], Ms = this.Ms(s), Cw = +s.P.Vw * 1 + MCAL * CCAL, room = 25;
    s.Tboil += ((s.boiler ? .02 * (101 - s.Tboil) : -.001 * (s.Tboil - room))) * dt; s.Tboil = Math.min(99.6, s.Tboil);
    if (s.phase !== 'mix') { s.Ts += .05 * (s.Tboil - s.Ts) * dt; s.Tw += -.002 * (s.Tw - +s.P.Tw) * dt; }
    else {
      s.tm += dt; s.anim = Math.min(1, s.anim + dt / lab.speed * 1.2);
      if (s.anim >= .6) {
        const q = .6 * (s.Ts - s.Tw) * dt;
        s.Ts -= q / (Ms * m.C); s.Tw += q / Cw;
        if (s.P.loss) s.Tw -= .045 * (s.Tw - room) / Cw * dt;
        if (s.Tw > s.Tmax) s.Tmax = s.Tw;
      }
      if (s.hw.length === 0 || s.tm - s.hw.at(-1).x > 1) { s.hs.push({ x: s.tm, y: s.Ts }); s.hw.push({ x: s.tm, y: s.Tw }); if (s.hw.length > 300) { s.hs.shift(); s.hw.shift(); } }
    }
    const rdt = dt / lab.speed;
    if (s.Tboil > 92 && Math.random() < (s.Tboil - 92) / 8 * 10 * rdt) s.ps.emit({ kind: 's', x: (Math.random() - .5) * 16, y: 0, vx: 8 + Math.random() * 10, vy: -(10 + Math.random() * 14), r: 4 + Math.random() * 6, ttl: 2 });
    s.ps.step(rdt);
  },
  canRecord(s) { return s.phase === 'mix' && s.tm > 8; },
  record(s) {
    if (s.phase !== 'mix') return { error: 'أسقط العينة في المسعر الأول' };
    const r1 = v => Math.round((v + gauss(.08)) * 10) / 10;
    return { row: [+this.Ms(s).toFixed(2), +s.P.Vw, r1(s.Tw0), r1(s.Ti), r1(s.Tmax)], msg: s.Tw < s.Tmax - .05 ? 'سجّلنا أعلى حرارة وصلها المسعر' : '', dp: 2 };
  },
  hud(s) {
    const o = [['M_s', fmt(this.Ms(s), 1) + ' g'], ['T العينة', fmt(s.Ts, 1) + '°C'], ['T المسعر', fmt(s.Tw, 1) + '°C', s.phase === 'mix' ? 'live' : '']];
    if (s.phase === 'mix') o.push(['أعلى T', fmt(s.Tmax, 1) + '°C', 'ok']);
    return o;
  },
  draw(ctx, s, v) {
    const { P } = v, base = v.h - 60, m = MAT[s.P.mat];
    // boiler on hot plate (left)
    const bx = Math.max(30, v.w * .5 - 240), bw = 120, // never off the left edge on narrow stages
      bh = 160, by = base - 36 - bh;
    hotplate(ctx, bx - 20, base - 30, bw + 40, s.boiler ? .9 : 0, P);
    const gb = ctx.createLinearGradient(bx, 0, bx + bw, 0); gb.addColorStop(0, '#6b3b17'); gb.addColorStop(.5, '#d98c4a'); gb.addColorStop(1, '#6b3b17');
    ctx.fillStyle = gb; roundRect(ctx, bx, by, bw, bh, 12); ctx.fill();
    ctx.fillStyle = P.dark ? '#1b2027' : '#e9ecef'; roundRect(ctx, bx + bw / 2 - 18, by - 10, 36, bh - 20, 6); ctx.fill(); // inner tube
    ctx.fillStyle = P.dark ? '#2a3038' : '#c3c8cf'; ctx.fillRect(bx + bw - 4, by + 20, 34, 8); // steam outlet
    s.ps.draw(ctx, (c, q) => { c.fillStyle = P.dark ? `rgba(220,230,240,${q.life * .16})` : `rgba(110,120,140,${q.life * .18})`; c.beginPath(); c.arc(bx + bw + 32 + q.x * (1 - q.life) * 4, by + 24 + q.y * (1 - q.life) * 4, q.r * (2 - q.life), 0, 7); c.fill(); });
    // sample pellets
    const pellet = (x, y) => { const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, 7); g.addColorStop(0, m.col[1]); g.addColorStop(1, m.col[0]); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); };
    const n = clamp(Math.round(+s.P.V / 3), 2, 10);
    // calorimeter (right) slides under boiler when dropping
    const cw = 120, ch = 120, cx = v.w * .5 + 10, cy = base - ch;
    // pellets path
    for (let i = 0; i < n; i++) {
      let x = bx + bw / 2 + ((i % 2) - .5) * 12, y = by + 20 + Math.floor(i / 2) * 13;
      if (s.phase === 'mix') { const f = clamp(s.anim / .6, 0, 1); const tx = cx + cw / 2 + ((i % 3) - 1) * 14, ty = cy + ch - 16 - Math.floor(i / 3) * 10; x = lerp(x, tx, ease(f)); y = lerp(y, ty, f * f) - Math.sin(f * Math.PI) * 80; }
      pellet(x, y);
    }
    // thermometer 1 in the boiler tube
    ctx.strokeStyle = P.dark ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx + bw / 2 + 10, by - 70); ctx.lineTo(bx + bw / 2 + 10, by + 60); ctx.stroke();
    // calorimeter body
    ctx.fillStyle = P.dark ? '#323a44' : '#d4d8de'; roundRect(ctx, cx - 10, cy - 6, cw + 20, ch + 6, 10); ctx.fill();
    const g = ctx.createLinearGradient(cx, 0, cx + cw, 0); g.addColorStop(0, '#8a5a2b'); g.addColorStop(.5, '#e7a964'); g.addColorStop(1, '#8a5a2b');
    ctx.fillStyle = g; roundRect(ctx, cx, cy, cw, ch - 4, 6); ctx.fill();
    const lvl = cy + (ch - 4) * (1 - .25 - +s.P.Vw / 200 * .55), warm = clamp((s.Tw - 20) / 40, 0, 1);
    ctx.fillStyle = `rgba(${90 + 150 * warm},${170 - 60 * warm},${240 - 150 * warm},.85)`; roundRect(ctx, cx + 6, lvl, cw - 12, cy + ch - 10 - lvl, 4); ctx.fill();
    if (s.phase === 'mix' && s.anim > .55 && s.anim < .95) { const k = (s.anim - .55) / .4; for (let i = 0; i < 8; i++) { const a = -Math.PI * (i + .5) / 8; ctx.fillStyle = `rgba(140,200,255,${1 - k})`; ctx.beginPath(); ctx.arc(cx + cw / 2 + Math.cos(a) * 40 * k, lvl + Math.sin(a) * 40 * k + 60 * k * k, 3, 0, 7); ctx.fill(); } }
    // thermometer 2 + stirrer
    ctx.strokeStyle = P.dark ? 'rgba(255,255,255,.75)' : 'rgba(0,0,0,.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx + cw * .78, cy - 80); ctx.lineTo(cx + cw * .78, cy + ch - 20); ctx.stroke();
    ctx.strokeStyle = P.muted; ctx.lineWidth = 2; const st = s.phase === 'mix' ? Math.sin(v.t * 6) * 8 : 0; ctx.beginPath(); ctx.moveTo(cx + cw * .25, cy - 40 + st); ctx.lineTo(cx + cw * .25, cy + ch - 24 + st); ctx.lineTo(cx + cw * .45, cy + ch - 24 + st); ctx.stroke();
    text(ctx, 'المسعر', cx + cw / 2, base + 16, { size: 11, color: P.muted, font: 'IBM Plex Sans Arabic' });
    text(ctx, 'الغلاية', bx + bw / 2, base + 16, { size: 11, color: P.muted, font: 'IBM Plex Sans Arabic' });
    // two big thermometers
    thermometer(ctx, v.w - 175, 60, base - 140, s.Ts, 10, 100, { P, w: 14, color: P.d2 });
    thermometer(ctx, v.w - 95, 60, base - 140, s.Tw, 10, 100, { P, w: 14, color: P.d1 });
    text(ctx, 'العينة', v.w - 175, base - 52, { size: 10, color: P.d2, font: 'IBM Plex Sans Arabic' }); text(ctx, 'المسعر', v.w - 95, base - 52, { size: 10, color: P.d1, font: 'IBM Plex Sans Arabic' });
    if (s.phase === 'mix') {
      miniPlot(ctx, 14, 52, 240, 140, s.hs, { xmax: Math.max(60, Math.ceil(s.tm / 30) * 30), ymin: 10, ymax: 100, color: P.d2, P, xl: 't (s)', yl: 'T (°C)', hline: s.Tmax });
      miniPlot(ctx, 14, 52, 240, 140, s.hw, { xmax: Math.max(60, Math.ceil(s.tm / 30) * 30), ymin: 10, ymax: 100, color: P.d1, P: { ...P, dark: P.dark }, xl: '', yl: '' });
    }
  },
  async demo(L) {
    L.speed(1); await L.set('mat', 'cu'); await L.set('V', 12); await L.set('Vw', 100); await L.set('Tw', 25); await L.set('loss', true);
    await L.say('بنحسب كتلة العينة من $m = \\rho V$: نحاس $\\rho = 8.96$ g/cm³ × 12 cm³ ≈ <b>107.5 g</b>.', 0); await L.wait(3);
    await L.say('بنملا الغلاية لنصها ونبدأ التسخين.', 1); L.act('boil'); await L.wait(2.5);
    await L.say('العينة في الأنبوبة الداخلية للغلاية ومعاها ترمومتر (الأحمر).', 2); await L.wait(2.5);
    await L.say('المسعر فيه 100 mL مية (m = ρV = 100 g) وحرارتها $T_w = 25$°C (الترمومتر الأزرق).', 3); await L.wait(2.5);
    await L.say('بنراقب ترمومتر العينة لحد ما يوصل حوالي <b>90°C</b> (الزمن متسرّع ×30).', 4); L.speed(30); await L.waitFor(s => s.Ts >= 90, 900); L.speed(1); await L.wait(1);
    await L.say('بنقرّب المسعر من فوهة الغلاية ونسيب العينة تقع فيه بسرعة.', 5); L.act('drop'); await L.wait(2.5);
    await L.say('بنقلّب ونراقب الترمومتر التاني ونسجل <b>أعلى</b> حرارة $T_f$ يوصلها المسعر.', 6); L.speed(10); await L.waitFor(s => s.tm > 70, 400); L.speed(1); L.record(); await L.wait(1.5);
    await L.say('محاولة تانية بنفس العينة بس بكمية مية أكبر (150 mL) عشان نتأكد من النتيجة…', 7); L.act('again'); await L.set('Vw', 150); L.speed(30);
    await L.waitFor(s => s.Ts >= 90, 900); L.speed(1); L.act('drop'); await L.wait(1.5); L.speed(10); await L.waitFor(s => s.tm > 70, 400); L.speed(1); L.record(); await L.wait(1);
    await L.say('ونحسب $C_s = \\dfrac{(M_wC_w + M_cC_c)(T_f - T_w)}{M_s(T_i - T_f)}$ — وبعدها جرّب الألومنيوم بنفسك: حرارته النوعية أكبر بكتير.', 7); await L.pause(2600);
  },
  analysis: {
    fields: [{ id: 'Mc', label: 'كتلة المسعر M_c (g)', value: 50, step: .1 }, { id: 'Cc', label: 'C_c المسعر (cal/g·°C)', value: .092, step: .001 }, { id: 'Cw', label: 'C_w المية', value: 1, step: .01 }, { id: 'Cref', label: 'C المرجعي للمقارنة', value: .092, step: .001 }],
    cols: ['M_s (g)', 'M_w (g)', 'T_w (°C)', 'T_i (°C)', 'T_f (°C)'], derived: ['C_s (cal/g·°C)', 'Q_lost (cal)', 'Q_gained (cal)'],
    minRows: 1,
    sample() { return [[107.5, 100, 25, 90.2, 30.7], [107.5, 100, 25.1, 89.8, 30.8]]; },
    compute(f, rows) {
      const derived = [], cs = [], pts = [];
      rows.forEach(([Ms, Mw, Tw, Ti, Tf], i) => {
        const gain = (Mw * f.Cw + f.Mc * f.Cc) * (Tf - Tw), C = gain / (Ms * (Ti - Tf));
        derived.push([fmt(C, 4), fmt(C * Ms * (Ti - Tf), 1), fmt(gain, 1)]);
        if (isFinite(C) && C > 0) { cs.push(C); pts.push({ x: i + 1, y: C }); }
      });
      const out = { derived, summary: [], charts: [] };
      if (cs.length) {
        const C = mean(cs), near = Object.values(MAT).map(m => [m, Math.abs(m.C - C) / m.C]).sort((a, b) => a[1] - b[1])[0][0];
        out.result = { label: 'الحرارة النوعية C_s (متوسط)', value: C, unit: 'cal/g·°C', theo: f.Cref > 0 ? f.Cref : undefined, dp: 4 };
        out.summary = [['C_s بالـ SI', fmt(C * 4186, 0) + ' J/kg·K', 'hl'], ['أقرب مادة معروفة', `${near.name} (${near.C})`], ['عدد المحاولات', cs.length]];
        out.insight = 'لو النتيجة طالعة أقل من المرجع: غالباً في حرارة ضاعت أثناء نقل العينة، أو اتسجلت T_f قبل ما توصل لأعلاها.';
        out.charts.push({ title: 'C_s لكل محاولة', series: [{ pts }], hlines: f.Cref > 0 ? [{ y: f.Cref, label: 'المرجع' }] : [], xlabel: 'المحاولة', ylabel: 'C_s (cal/g·°C)', zero: true });
      } else out.need = 'سجّل محاولة واحدة على الأقل';
      return out;
    }
  },
  thumb(ctx, w, hh, t, P) {
    const u = (t * .5) % 2, cx = w / 2;
    ctx.fillStyle = '#c47a3c'; roundRect(ctx, cx - 70, 20, 50, 70, 8); ctx.fill();
    const g = ctx.createLinearGradient(cx + 10, 0, cx + 70, 0); g.addColorStop(0, '#8a5a2b'); g.addColorStop(.5, '#e7a964'); g.addColorStop(1, '#8a5a2b'); ctx.fillStyle = g; roundRect(ctx, cx + 10, hh - 60, 60, 46, 6); ctx.fill();
    ctx.fillStyle = 'rgba(120,190,255,.8)'; ctx.fillRect(cx + 16, hh - 46, 48, 26);
    const f = clamp(u, 0, 1), x = lerp(cx - 45, cx + 40, f), y = lerp(40, hh - 30, f * f) - Math.sin(f * Math.PI) * 30;
    ctx.fillStyle = P.d2; ctx.shadowColor = P.d2; ctx.shadowBlur = 12 * (1 - f); ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }
};
const ease = t => 1 - Math.pow(1 - t, 3);
