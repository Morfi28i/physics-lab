/* Experiment 10 — Newton's law of cooling. dT/dt = -(T-Ta)/τ, τ = mC/K (corrected; the PDF writes K/mC). Time unit: s (table in min). */
import { text, gauss, fmt, sig, linreg, thermometer, miniPlot, Particles, clamp, lerp, roundRect } from '../lib.js';
import { hotplate, stand } from './_kit.js';

const MC = 50 * 0.092;   // calorimeter heat capacity (cal/°C)
const K0 = 0.2147;       // cal/(s·°C) — gives τ ≈ 12 min for 150 g of water

export default {
  speeds: [1, 10, 30, 60, 120], defaultSpeed: 60, maxDt: 1 / 10,
  recordHint: 'سخّن المية، شيل المسعر من على السخان، والقراءات بتتسجل كل دقيقة لوحدها.',
  controls: [
    { id: 'm', type: 'range', label: 'كتلة المية m', min: 50, max: 300, step: 10, value: 150, unit: 'g' },
    { id: 'T0', type: 'range', label: 'سخّن لحد', min: 50, max: 90, step: 5, value: 80, unit: '°C' },
    { id: 'Ta', type: 'range', label: 'حرارة الغرفة Tₐ', min: 15, max: 35, step: 1, value: 25, unit: '°C' },
    { id: 'lid', type: 'toggle', label: 'غطا على المسعر (K أقل)', value: false },
    { id: 'auto', type: 'toggle', label: 'تسجيل تلقائي كل دقيقة', value: true }
  ],
  actions: [
    { id: 'heat', label: s => s.heater ? 'اطفي السخان' : 'شغّل السخان', icon: '🔥', primary: true, enabled: s => s.phase !== 'cool' },
    { id: 'remove', label: 'شيله من على السخان', icon: '⇢', enabled: s => s.phase === 'heat' && s.T > +s.P.Ta + 15 },
    { id: 'stop', label: 'وقّف التسجيل', icon: '■', enabled: s => s.phase === 'cool' && !s.stopped }
  ],
  init({ P }) { return { P, phase: 'idle', heater: false, T: +P.Ta, tc: 0, next: 0, pos: 0, ps: new Particles(120), hist: [], lnh: [], stopped: false, T0c: null }; },
  syncFields: P => ({ Ta: +P.Ta }),
  tau(s) { return (+s.P.m * 1 + MC) / (K0 * (s.P.lid ? .7 : 1)); },
  onParam(s, id) { if (id === 'Ta' || id === 'm') { if (s.phase === 'idle') s.T = +s.P.Ta; } },
  onAction(s, id) {
    if (id === 'heat') { s.heater = !s.heater; if (s.phase === 'idle') s.phase = 'heat'; }
    if (id === 'remove') { s.phase = 'cool'; s.heater = false; s.tc = 0; s.next = 0; s.hist = []; s.lnh = []; s.stopped = false; s.T0c = s.T; }
    if (id === 'stop') s.stopped = true;
  },
  clock(s) { return s.phase === 'cool' ? s.tc : 0; },
  step(s, dt, lab) {
    const Ta = +s.P.Ta, tau = this.tau(s);
    let q = 0; if (s.heater) { q = 14.3 / (+s.P.m + MC); if (s.T >= +s.P.T0) { q = 0; s.T = Math.min(s.T, +s.P.T0 + .3); } }
    s.T += (q - (s.T - Ta) / tau) * dt;
    s.pos = s.phase === 'cool' ? Math.min(1, s.pos + dt * .6 / lab.speed) : 0;
    if (s.phase === 'cool') {
      s.tc += dt;
      if (!s.stopped && s.tc >= s.next) {
        s.hist.push({ x: s.tc / 60, y: s.T }); if (s.T - Ta > .3) s.lnh.push({ x: s.tc / 60, y: Math.log(s.T - Ta) });
        if (s.P.auto) lab.record(true, true);
        s.next += 60; if (s.T - Ta < .8 || s.tc > 90 * 60) s.stopped = true;
      }
    }
    const rdt = dt / lab.speed;
    if (Math.random() < clamp((s.T - Ta - 10) / 50, 0, 1) * 14 * rdt) s.ps.emit({ kind: 's', x: (Math.random() - .5) * 50, y: 0, vx: (Math.random() - .5) * 12, vy: -(16 + Math.random() * 18), r: 5 + Math.random() * 8, ttl: 2.2 });
    s.ps.step(rdt);
  },
  canRecord: s => s.phase === 'cool',
  record(s) {
    if (s.phase !== 'cool') return { error: 'القراءات بتتسجل أثناء التبريد — شيل المسعر من على السخان الأول' };
    return { row: [+(s.tc / 60).toFixed(2), +(Math.round((s.T + gauss(.1)) * 10) / 10).toFixed(1)], dp: 2 };
  },
  hud(s) {
    const Ta = +s.P.Ta, out = [['T', fmt(s.T, 1) + '°C'], ['T − Tₐ', fmt(s.T - Ta, 1) + '°C'], ['τ (نظري)', fmt(this.tau(s) / 60, 1) + ' min']];
    if (s.phase === 'cool' && s.T0c) out.push(['ΔT متبقي', fmt((s.T - Ta) / (s.T0c - Ta) * 100, 1) + '%', (s.T - Ta) / (s.T0c - Ta) < .368 ? 'ok' : '']);
    return out;
  },
  draw(ctx, s, v) {
    const { P } = v, base = v.h - 60, Ta = +s.P.Ta;
    const hx = v.w * .5 - 230; hotplate(ctx, hx, base - 30, 170, s.heater ? .9 : 0, P);
    const sx = v.w * .5 + 40;
    stand(ctx, sx + 140, base - 300, base, sx + 60, base - 260, P);
    // calorimeter (double-walled cup) slides from hot plate to bench
    const cw = 120, ch = 140, cx = lerp(hx + 25, sx, s.pos), cy = base - 36 - ch - Math.sin(s.pos * Math.PI) * 40;
    ctx.fillStyle = P.dark ? '#323a44' : '#d4d8de'; roundRect(ctx, cx - 10, cy - 6, cw + 20, ch + 12, 10); ctx.fill();
    const g = ctx.createLinearGradient(cx, 0, cx + cw, 0); g.addColorStop(0, '#8a5a2b'); g.addColorStop(.5, '#e7a964'); g.addColorStop(1, '#8a5a2b');
    ctx.fillStyle = g; roundRect(ctx, cx, cy, cw, ch, 6); ctx.fill();
    const lvl = cy + ch * (1 - .35 - +s.P.m / 300 * .45), warm = clamp((s.T - 20) / 70, 0, 1);
    ctx.fillStyle = `rgba(${90 + 150 * warm},${170 - 60 * warm},${240 - 150 * warm},.85)`; roundRect(ctx, cx + 6, lvl, cw - 12, cy + ch - lvl - 6, 4); ctx.fill();
    if (s.P.lid) { ctx.fillStyle = P.dark ? '#46505c' : '#8d959f'; roundRect(ctx, cx - 12, cy - 12, cw + 24, 9, 4); ctx.fill(); }
    // steam
    s.ps.draw(ctx, (c, q) => { c.fillStyle = P.dark ? `rgba(220,230,240,${q.life * .14})` : `rgba(110,120,140,${q.life * .16})`; c.beginPath(); c.arc(cx + cw / 2 + q.x, cy - 8 + q.y * (1 - q.life) * 6, q.r * (2 - q.life), 0, 7); c.fill(); });
    // thermometer dipped in the water
    ctx.strokeStyle = P.dark ? 'rgba(255,255,255,.75)' : 'rgba(0,0,0,.55)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx + cw * .7, cy - 90); ctx.lineTo(cx + cw * .7, cy + ch - 20); ctx.stroke();
    ctx.fillStyle = '#ff4d5e'; ctx.beginPath(); ctx.arc(cx + cw * .7, cy + ch - 18, 4, 0, 7); ctx.fill();
    thermometer(ctx, v.w - 76, 60, base - 120, s.T, 10, 100, { P, w: 16 });
    // live plots
    if (s.phase === 'cool') {
      const xm = Math.max(20, Math.ceil(s.tc / 60 / 10) * 10);
      miniPlot(ctx, 14, 52, 230, 130, s.hist, { xmax: xm, ymin: Math.floor(Ta / 10) * 10, ymax: 100, color: P.d4, P, xl: 't (min)', yl: 'T', hline: Ta });
      const lnMax = Math.log(Math.max(2, (s.T0c || 80) - Ta)) + .3;
      miniPlot(ctx, 14, 192, 230, 130, s.lnh, { xmax: xm, ymin: Math.min(-1, lnMax - 4), ymax: lnMax, color: P.accent, P, xl: 't (min)', yl: 'ln(T−Tₐ)' });
      if (s.T0c && (s.T - Ta) / (s.T0c - Ta) < .368 && !s.tauAt) s.tauAt = s.tc;
      if (s.tauAt) text(ctx, `وصل 36.8% بعد ${fmt(s.tauAt / 60, 1)} min ≈ τ`, 130, 340, { size: 11, color: P.d3, font: 'IBM Plex Sans Arabic' });
    } else s.tauAt = 0;
    text(ctx, `Tₐ = ${Ta}°C`, sx + 140, base - 310, { size: 11, color: P.muted });
  },
  async demo(L) {
    L.speed(60); await L.set('m', 150); await L.set('T0', 80); await L.set('lid', false); await L.set('auto', true);
    await L.say('بنملا المسعر لنصه مية ونسخّنها بالسخان الكهربي. <small>(المادة كاتبة 20°C وده غلط مطبعي — لازم أعلى من الغرفة، هنسخّن لـ 80°C)</small>', 0);
    L.act('heat'); await L.waitFor(s => s.T >= 79.7, 7200); await L.wait(10);
    await L.say('بنشيل المسعر من على السخان ونسيبه يبرد.', 1); L.act('remove'); await L.wait(30);
    await L.say('بنسجل الحرارة <b>كل دقيقة</b> لحد ما تقرب من حرارة الغرفة.', 2);
    await L.waitFor(s => s.tc > 12 * 60, 7200);
    await L.say('لاحظ الجراف التاني: $\\ln(T - T_a)$ مقابل $t$ <b>خط مستقيم</b> — ده إثبات قانون نيوتن.', 3);
    await L.waitFor(s => s.tc > 30 * 60, 7200); L.act('stop');
    await L.say('بنحسب الميل — وهو $-1/\\tau$.', 4); await L.pause(2200);
    await L.say('ومنه ثابت الزمن $\\tau = -1/\\text{slope} = mC/K$.', 5); await L.pause(2200);
  },
  analysis: {
    fields: [{ id: 'Ta', label: 'حرارة الغرفة Tₐ (°C)', value: 25, step: .1 }],
    cols: ['t (min)', 'T (°C)'], derived: ["T' = T−Tₐ", "ln T'"],
    sample() { const n = [.1, -.1, .2, 0, -.2, .1, .1, -.1, 0, .2, -.1, .1, 0, -.2, .1, 0, .1, -.1, .2, 0, -.1]; return n.map((e, t) => [t, +(25 + 55 * Math.exp(-t / 12) + e).toFixed(1)]); },
    compute(f, rows) {
      const derived = [], pts = [], raw = [], bad = [];
      rows.forEach(([t, T], i) => { const d = T - f.Ta, ok = d > 0; bad[i] = !ok; derived.push([fmt(d, 2), ok ? fmt(Math.log(d), 4) : '—']); raw.push({ x: t, y: T }); if (ok) pts.push({ x: t, y: Math.log(d) }); });
      const fit = linreg(pts), out = { derived, bad, summary: [], charts: [] };
      if (fit && fit.m < 0) {
        const tau = -1 / fit.m, T0p = Math.exp(fit.b);
        out.result = { label: 'ثابت الزمن τ', value: tau, unit: 'min', dp: 2 };
        out.summary = [['الميل = −1/τ', sig(fit.m, 4) + ' min⁻¹'], ["T₀' من التقاطع", fmt(T0p, 2) + '°C'], ['K/mC = 1/τ', sig(1 / tau, 4) + ' min⁻¹'], ['R² (خطية ln)', fmt(fit.r2, 5), 'hl'], ['τ بالثواني', fmt(tau * 60, 0) + ' s']];
        out.insight = fit.r2 > .995 ? `الخط مستقيم جداً (R² = ${fmt(fit.r2, 4)}) → قانون نيوتن متحقق ✔. بعد τ ≈ ${fmt(tau, 1)} min فرق الحرارة بيبقى 36.8% من أوله.` : 'في انحناء في رسم ln — غالباً تبخّر أو إشعاع أو Tₐ مش مظبوطة.';
        const model = []; const tm = Math.max(...raw.map(p => p.x)); for (let i = 0; i <= 40; i++) { const t = tm * i / 40; model.push({ x: t, y: f.Ta + T0p * Math.exp(-t / tau) }); }
        out.charts.push({ title: 'T مقابل t (منحنى أسّي)', series: [{ pts: raw }, { pts: model, line: true, color: 'var(--accent)' }], hlines: [{ y: f.Ta, label: 'Tₐ' }], vlines: [{ x: tau, label: 't = τ' }], xlabel: 't (min)', ylabel: 'T (°C)' });
      } else out.need = 'محتاج قراءتين على الأقل أعلى من حرارة الغرفة';
      out.charts.push({ title: 'ln(T − Tₐ) مقابل t — خط مستقيم', series: [{ pts, fit: fit && fit.m < 0 ? fit : null }], xlabel: 't (min)', ylabel: 'ln(T − Tₐ)', note: 'الميل = −1/τ' });
      return out;
    }
  },
  thumb(ctx, w, hh, t, P) {
    const x0 = 24, y0 = 14, W = w - 48, H = hh - 30, u = (t * .3) % 1.3;
    ctx.strokeStyle = P.line; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + H); ctx.lineTo(x0 + W, y0 + H); ctx.stroke();
    ctx.strokeStyle = P.d4; ctx.lineWidth = 2.4; ctx.beginPath();
    for (let x = 0; x <= Math.min(1, u); x += .01) { const yy = y0 + H - (.15 + .8 * Math.exp(-x * 3.2)) * H; x ? ctx.lineTo(x0 + x * W, yy) : ctx.moveTo(x0, yy); } ctx.stroke();
    for (let i = 0; i < 3; i++) { const a = (t * .6 + i / 3) % 1; ctx.fillStyle = `rgba(200,210,230,${(1 - a) * .25})`; ctx.beginPath(); ctx.arc(w - 50 + Math.sin(a * 6 + i) * 6, hh - 40 - a * 50, 6 + a * 8, 0, 7); ctx.fill(); }
  }
};
