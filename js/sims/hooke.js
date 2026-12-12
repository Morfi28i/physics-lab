/* Experiment 2 — Hooke's law. Damped mass–spring with a real elastic limit (plastic set). Units: g, cm, s, dyne. */
import { arrow, text, ruler, gauss, linreg, fmt, sig, roundTo, miniPlot, roundRect, clamp } from '../lib.js';

const SPRINGS = { A: { k: 15000, lim: 40, name: 'A — لين' }, B: { k: 25000, lim: 30, name: 'B — متوسط' }, C: { k: 40000, lim: 22, name: 'C — جامد' } };
const L0 = 20; // scale reading of the last coil with no load (cm)

export default {
  speeds: [0.25, 0.5, 1, 2], defaultSpeed: 1, maxDt: 1 / 500, forces: true,
  recordHint: 'علّق كتل، استنى لما الزنبرك يستقر (الشيب يبقى أخضر)، وسجّل.',
  controls: [
    { id: 'sp', type: 'select', label: 'الزنبرك', value: 'B', options: Object.entries(SPRINGS).map(([k, v]) => [k, `${v.name} (k = ${v.k / 1000} N/m)`]) },
    { id: 'g', type: 'range', label: 'عجلة الجاذبية g', min: 960, max: 1000, step: 1, value: 980, unit: 'cm/s²' }
  ],
  actions: [
    { id: 'a50', label: '+ 50 g', icon: '⬇' }, { id: 'a100', label: '+ 100 g', icon: '⬇' }, { id: 'a200', label: '+ 200 g', icon: '⬇', primary: true },
    { id: 'pop', label: 'شيل آخر كتلة', icon: '⬆', enabled: s => s.masses.length > 0 }, { id: 'clear', label: 'شيل الكل', icon: '✕', enabled: s => s.masses.length > 0 }
  ],
  init({ P }) { return { P, masses: [], y: 0, v: 0, perm: 0, damaged: false, time: 0, drop: 0, live: [] }; },
  syncFields: P => ({ kth: SPRINGS[P.sp].k, g: +P.g }),
  M(s) { return s.masses.reduce((a, b) => a + b, 0); },
  onParam(s, id) { if (id === 'sp') { s.masses = []; s.y = 0; s.v = 0; s.perm = 0; s.damaged = false; } },
  onAction(s, id) {
    if (id.startsWith('a')) { if (this.M(s) + +id.slice(1) > 1500) return; s.masses.push(+id.slice(1)); s.drop = 1; }
    if (id === 'pop') s.masses.pop();
    if (id === 'clear') s.masses = [];
  },
  k(s) { return SPRINGS[s.P.sp].k * (s.damaged ? 0.82 : 1); },
  step(s, dt) {
    s.time += dt; s.drop = Math.max(0, s.drop - dt * 3);
    const m = Math.max(12, this.M(s)), g = +s.P.g, sp = SPRINGS[s.P.sp];
    const a = (this.M(s) * g - this.k(s) * s.y) / m - 2.2 * s.v;
    s.v += a * dt; s.y += s.v * dt;
    if (s.y > sp.lim) { s.perm += (s.y - sp.lim) * 0.8 * dt; if (!s.damaged && s.perm > .3) s.damaged = true; }
  },
  settled(s) { const yeq = this.M(s) * +s.P.g / this.k(s); return Math.abs(s.v) < 0.4 && Math.abs(s.y - yeq) < 0.06; },
  reading(s) { return L0 + s.perm + s.y; },
  canRecord(s) { return s.masses.length > 0 && this.settled(s); },
  record(s) {
    if (!s.masses.length) return { error: 'علّق كتلة الأول' };
    if (!this.settled(s)) return { error: 'استنى لما الزنبرك يستقر — القراءة وهو بيتهز غلط' };
    const xi = roundTo(this.reading(s) + gauss(0.04), 0.1);
    s.live.push({ x: xi - L0, y: this.M(s) * +s.P.g });
    return { row: [this.M(s), +xi.toFixed(1)], msg: s.damaged ? 'الزنبرك اتشوّه — القراءة دي برا حد المرونة!' : '', dp: 1 };
  },
  hud(s) {
    return [['m', this.M(s) + ' g'], ['F = mg', sig(this.M(s) * s.P.g, 4) + ' dyne'], ['x', fmt(this.reading(s), 2) + ' cm', this.settled(s) && s.masses.length ? 'ok' : 'live'],
      ['Δx', fmt(this.reading(s) - L0, 2) + ' cm'], ...(s.damaged ? [['⚠', 'تخطّى حد المرونة', 'warn']] : [])];
  },
  draw(ctx, s, v) {
    const { P } = v, top = 44, sc = (v.h - top - 70) / 85, cx = v.w * .45;
    const Y = cm => top + cm * sc, endY = Y(this.reading(s));
    // support
    ctx.fillStyle = P.dark ? '#2a3038' : '#c9cdd3'; roundRect(ctx, cx - 140, top - 22, 280, 14, 4); ctx.fill();
    ctx.fillRect(cx - 140, top - 22, 10, v.h - top + 10);
    for (let i = 0; i < 14; i++) { ctx.strokeStyle = P.line; ctx.beginPath(); ctx.moveTo(cx - 130 + i * 20, top - 22); ctx.lineTo(cx - 140 + i * 20, top - 8); ctx.stroke(); }
    // spring helix (back + front strokes for depth)
    const N = 16, r = 15, y0 = top + 6, len = endY - y0 - 10;
    ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.strokeStyle = P.dark ? '#2b3440' : '#9aa3ad'; ctx.beginPath();
    for (let i = 0; i <= N * 24; i++) { const u = i / (N * 24), a = u * N * Math.PI * 2; if (Math.sin(a) < 0) { ctx.moveTo(cx + r * Math.cos(a), y0 + 6 + u * len); continue; } ctx.lineTo(cx + r * Math.cos(a), y0 + 6 + u * len); }
    ctx.stroke();
    const grd = ctx.createLinearGradient(cx - r, 0, cx + r, 0); grd.addColorStop(0, '#7b8794'); grd.addColorStop(.5, s.damaged ? '#ffb0b8' : '#eef2f6'); grd.addColorStop(1, '#7b8794');
    ctx.strokeStyle = grd; ctx.beginPath(); let pen = false;
    for (let i = 0; i <= N * 24; i++) { const u = i / (N * 24), a = u * N * Math.PI * 2, x = cx + r * Math.cos(a), y = y0 + 6 + u * len; if (Math.sin(a) >= 0) { pen = false; continue; } pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true; }
    ctx.stroke();
    ctx.strokeStyle = P.text; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, y0); ctx.lineTo(cx, y0 + 6); ctx.moveTo(cx, endY - 4); ctx.lineTo(cx, endY + 6); ctx.stroke();
    // pointer at last coil → ruler
    const rx = cx + 120;
    ctx.strokeStyle = P.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx + r, endY - 4); ctx.lineTo(rx - 2, endY - 4); ctx.stroke();
    ctx.fillStyle = P.accent; ctx.beginPath(); ctx.moveTo(rx - 2, endY - 4); ctx.lineTo(rx - 10, endY - 9); ctx.lineTo(rx - 10, endY + 1); ctx.fill();
    ruler(ctx, rx, top, Y(85), 0, 85, { major: 10, minor: 1, width: 34 });
    // x0 marker
    ctx.setLineDash([4, 4]); ctx.strokeStyle = P.d1; ctx.beginPath(); ctx.moveTo(cx - 40, Y(L0 + s.perm) - 4); ctx.lineTo(rx, Y(L0 + s.perm) - 4); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, 'x₀', cx - 48, Y(L0 + s.perm) - 4, { size: 12, color: P.d1, align: 'right' });
    if (s.masses.length) { const dy = endY - Y(L0 + s.perm); ctx.strokeStyle = P.d4; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx - 34, Y(L0 + s.perm) - 4); ctx.lineTo(cx - 34, endY - 4); ctx.stroke(); text(ctx, 'Δx', cx - 42, Y(L0 + s.perm) + dy / 2, { size: 12, color: P.d4, align: 'right' }); }
    // loupe on the ruler
    const lx = rx + 96, ly = clamp(endY, top + 50, v.h - 60), LR = 42;
    ctx.save(); ctx.beginPath(); ctx.arc(lx, ly, LR, 0, 7); ctx.fillStyle = 'rgba(255,214,140,.96)'; ctx.fill(); ctx.clip();
    const val = this.reading(s), zs = 22; // px per cm inside loupe
    ctx.strokeStyle = '#3b2a10'; ctx.fillStyle = '#3b2a10';
    for (let c = Math.floor(val - 3); c <= val + 3; c += .1) { const yy = ly + (c - val) * zs, mm = Math.round(c * 10); const isC = mm % 10 === 0, isH = mm % 5 === 0; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(lx - LR, yy); ctx.lineTo(lx - LR + (isC ? 26 : isH ? 18 : 10), yy); ctx.stroke(); if (isC) text(ctx, String(Math.round(c)), lx - LR + 34, yy, { size: 12, color: '#3b2a10', align: 'left' }); }
    ctx.strokeStyle = P.d2; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx - LR, ly); ctx.lineTo(lx + LR, ly); ctx.stroke();
    ctx.restore(); ctx.strokeStyle = P.text; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(lx, ly, LR, 0, 7); ctx.stroke();
    ctx.strokeStyle = P.line; ctx.beginPath(); ctx.moveTo(rx + 34, endY - 4); ctx.lineTo(lx - LR, ly); ctx.stroke();
    text(ctx, fmt(val, 1) + ' cm', lx, ly + LR + 14, { size: 12, color: P.accent });
    // hanger + slotted masses
    let yy = endY + 6; ctx.strokeStyle = P.text; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, yy + 5, 5, Math.PI, 0); ctx.stroke(); yy += 8;
    ctx.fillStyle = P.muted; ctx.fillRect(cx - 1.5, yy, 3, 6); yy += 6;
    s.masses.forEach((m, i) => {
      const hh = 6 + m / 18, w = 54 + m / 12, drop = i === s.masses.length - 1 ? s.drop * 30 : 0;
      const gg = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); gg.addColorStop(0, '#6b4e1f'); gg.addColorStop(.5, '#e0b259'); gg.addColorStop(1, '#6b4e1f');
      ctx.fillStyle = gg; roundRect(ctx, cx - w / 2, yy - drop, w, hh, 3); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(cx - 2, yy - drop, 4, hh);
      if (hh > 9) text(ctx, m + 'g', cx + w / 2 - 14, yy + hh / 2 - drop, { size: 9, color: '#2a1d05' });
      yy += hh + 1;
    });
    // forces
    if (v.forces && s.masses.length) {
      const W = this.M(s) * s.P.g, Fs = this.k(s) * s.y, sc2 = 70 / Math.max(W, 1);
      arrow(ctx, cx - 70, yy - 10, cx - 70, yy - 10 + W * sc2, P.d2, 'W = mg');
      arrow(ctx, cx - 70, endY + 4, cx - 70, endY + 4 - Fs * sc2, P.d3, 'F = kΔx');
    }
    // live F–Δx mini graph
    const sp = SPRINGS[s.P.sp], fmax = sp.k * (sp.lim + 10);
    const pts = s.live.slice(); pts.sort((a, b) => a.x - b.x);
    miniPlot(ctx, 14, v.h - 170, 200, 150, [{ x: 0, y: 0 }, ...pts], { xmax: sp.lim + 10, ymin: 0, ymax: fmax, color: P.d3, P, xl: 'Δx (cm)', yl: 'F', marks: [{ x: Math.min(s.y, sp.lim + 10), y: Math.min(this.M(s) * s.P.g, fmax), color: P.accent }] });
    const lx2 = 14 + 30 + sp.lim / (sp.lim + 10) * 160; ctx.setLineDash([3, 3]); ctx.strokeStyle = P.d2; ctx.beginPath(); ctx.moveTo(lx2, v.h - 160); ctx.lineTo(lx2, v.h - 40); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, 'حد المرونة', lx2 - 4, v.h - 152, { size: 10, color: P.d2, align: 'right', font: 'IBM Plex Sans Arabic' });
  },
  async demo(L) {
    L.speed(1); await L.set('sp', 'B');
    await L.say('بنعلّق الزنبرك في قضيب الحامل.', 0); await L.wait(1.5);
    await L.say('بنقرا موضع آخر لفة على المسطرة ونسجله $x_0 = 20.0$ cm (الخط الأزرق).', 1); await L.wait(2);
    await L.say('بنعلّق كتلة حوالي <b>200 جرام</b> ونقرا موضع نفس اللفة $x_i$ بعد ما يستقر.', 2); L.act('a200'); await L.waitFor(s => this.settled(s), 20); await L.wait(.6);
    await L.say('الإزاحة $\\Delta x = x_i - x_0$ — والقوة $F = mg$ بالداين.', 3); L.record(); await L.wait(1.4);
    for (const m of [300, 400, 500, 600]) {
      await L.say(`بنكرر بكتلة مختلفة: <b>${m} g</b>`, 4); L.act('a100'); await L.wait(.4);
      await L.waitFor(s => this.settled(s), 20); await L.wait(.5); L.record(); await L.wait(.8);
    }
    await L.say('بنرسم $F = mg$ مقابل $\\Delta x$ — خط مستقيم.', 5); await L.pause(2200);
    await L.say('بنعمل fit لخط $y = mx + b$ — الميل هو ثابت الزنبرك $k$.', 6); await L.pause(2000);
    await L.say('وبونص: لو حمّلنا الزنبرك فوق حد المرونة؟ 👀 جرّب في «اعملها بنفسك» تعلّق كيلو على الزنبرك A.'); await L.pause(2400);
    L.act('clear');
  },
  analysis: {
    fields: [{ id: 'x0', label: 'x₀ (cm)', value: 20.0, step: .1 }, { id: 'g', label: 'g (cm/s²)', value: 980, step: 1 }, { id: 'kth', label: 'k المرجعي (dyne/cm) — 0 لو مش معروف', value: 25000, step: 100 }],
    cols: ['m (g)', 'xᵢ (cm)'], derived: ['F = mg (dyne)', 'Δx (cm)'],
    sample() { return [200, 300, 400, 500, 600].map((m, i) => [m, +(20 + m * 980 / 25000 + [.05, -.08, .06, -.03, .07][i]).toFixed(1)]); },
    compute(f, rows) {
      const derived = [], pts = [];
      rows.forEach(([m, xi]) => { const F = m * f.g, dx = xi - f.x0; derived.push([sig(F, 5), fmt(dx, 2)]); pts.push({ x: dx, y: F }); });
      const fit = linreg(pts), out = { derived, summary: [], charts: [{ title: 'F مقابل Δx', series: [{ pts, fit }], xlabel: 'Δx (cm)', ylabel: 'F (dyne)', zero: true, note: 'الميل = k (ثابت الزنبرك)' }] };
      if (fit && fit.m > 0) {
        out.result = { label: 'ثابت الزنبرك k', value: fit.m, unit: 'dyne/cm', dp: 0, ...(f.kth > 0 ? { theo: f.kth } : {}) };
        out.summary = [['k بالـ SI', fmt(fit.m / 1000, 2) + ' N/m', 'hl'], ['الجزء المقطوع b', sig(fit.b, 3) + ' dyne'], ['R²', fmt(fit.r2, 5)], ['عدد القراءات', fit.n]];
        out.insight = Math.abs(fit.b) > fit.m * 1.5 ? 'التقاطع b كبير — اتأكد إن x₀ مظبوط، أو إن مفيش قراءة برا حد المرونة.' : 'النقط على خط مستقيم → القوة بتتناسب طردياً مع الاستطالة = قانون هوك ✔';
      } else out.need = 'محتاج قراءتين على الأقل';
      return out;
    }
  },
  thumb(ctx, w, hh, t, P) {
    const cx = w / 2, y0 = 14, ext = 50 + 16 * Math.sin(t * 3) * Math.exp(-((t % 4)) * .6);
    ctx.strokeStyle = P.muted; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 40, y0); ctx.lineTo(cx + 40, y0); ctx.stroke();
    ctx.strokeStyle = P.d3; ctx.beginPath(); for (let i = 0; i <= 200; i++) { const u = i / 200; ctx.lineTo(cx + 12 * Math.cos(u * 12 * Math.PI * 2), y0 + 6 + u * ext); } ctx.stroke();
    ctx.fillStyle = '#e0b259'; roundRect(ctx, cx - 22, y0 + ext + 10, 44, 18, 3); ctx.fill();
  }
};
