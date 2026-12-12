/* Experiment 4 — Freezing point of wax. Newton cooling + latent heat (plateau) + slight supercooling. Time unit: s (table in min). */
import { text, gauss, fmt, mean, roundRect, thermometer, miniPlot, Particles, clamp, lerp } from '../lib.js';
import { hotplate, beaker, stand, glassTube } from './_kit.js';

// per-minute constants, converted to per-second in step()
const WAX = {
  manual: { name: 'شمع المادة (رسمة الـ PDF ≈ 80°C)', Tf: 80, kl: .067, ks: .035, Lp: 29.5 },
  paraffin: { name: 'شمع برافين (≈ 56°C)', Tf: 56, kl: .09, ks: .05, Lp: 22 }
};
const TA = 25;

export default {
  speeds: [1, 5, 10, 30, 60], defaultSpeed: 30, maxDt: 1 / 20,
  recordHint: 'شغّل السخان لحد ما الشمع يسيح ويوصل 90°C، شيل الأنبوبة، والقراءات بتتسجل كل 30 ثانية لوحدها.',
  controls: [
    { id: 'wax', type: 'select', label: 'نوع الشمع', value: 'manual', options: Object.entries(WAX).map(([k, v]) => [k, v.name]) },
    { id: 'auto', type: 'toggle', label: 'تسجيل تلقائي كل 30 ثانية', value: true },
    { id: 'every', type: 'range', label: 'الفترة بين القراءات', min: 15, max: 60, step: 15, value: 30, unit: 's' }
  ],
  actions: [
    { id: 'heat', label: s => s.heater ? 'اطفي السخان' : 'شغّل السخان', icon: '🔥', primary: true, enabled: s => s.phase !== 'cool' },
    { id: 'remove', label: 'شيل الأنبوبة وسيبها تبرد', icon: '⇡', enabled: s => s.phase === 'heat' && s.T >= 85 },
    { id: 'stop', label: 'وقّف التسجيل', icon: '■', enabled: s => s.phase === 'cool' && !s.stopped }
  ],
  init({ P }) { return { P, phase: 'idle', heater: false, Tb: TA, T: TA, f: 0, nuc: false, tc: 0, next: 0, pos: 0, ps: new Particles(160), hist: [], stopped: false, n: 0 }; },
  W(s) { return WAX[s.P.wax]; },
  onParam(s, id) { if (id === 'wax') Object.assign(s, this.init({ P: s.P })); },
  onAction(s, id) {
    if (id === 'heat') { s.heater = !s.heater; if (s.phase === 'idle') s.phase = 'heat'; }
    if (id === 'remove') { s.phase = 'cool'; s.heater = false; s.tc = 0; s.next = 0; s.hist = []; s.nuc = false; s.stopped = false; }
    if (id === 'stop') s.stopped = true;
  },
  clock(s) { return s.phase === 'cool' ? s.tc : 0; },
  step(s, dt, lab) {
    const W = this.W(s), kl = W.kl / 60, ks = W.ks / 60;
    // bath
    s.Tb = Math.min(99.5, s.Tb + ((s.heater ? .004 * (105 - s.Tb) : 0) - .0006 * (s.Tb - TA)) * dt); // bath settles ≈ 95°C
    s.pos = s.phase === 'cool' ? Math.min(1, s.pos + dt * .5 / Math.max(1, lab.speed)) : Math.max(0, s.pos - dt * .5);
    if (s.phase !== 'cool') {
      const kb = .006;
      if (s.T >= W.Tf && s.f < 1 && s.Tb > W.Tf) { s.f = Math.min(1, s.f + kb * (s.Tb - W.Tf) / W.Lp * dt); s.T = W.Tf; }
      else s.T += kb * (s.Tb - s.T) * dt;
      if (s.T < W.Tf - .5 && s.f > 0) s.f = Math.max(0, s.f - .001 * dt);
    } else {
      s.tc += dt;
      if (s.f >= 1 && !s.nuc) { s.T += -kl * (s.T - TA) * dt; if (s.T < W.Tf - .6) s.nuc = true; }
      else if (s.f > 0) { s.f = Math.max(0, s.f - kl * (W.Tf - TA) / W.Lp * dt); s.T += (W.Tf - s.T) * Math.min(1, .2 * dt); }
      else s.T += -ks * (s.T - TA) * dt;
      if (!s.stopped && s.tc >= s.next) {
        s.hist.push({ x: s.tc / 60, y: s.T });
        if (s.P.auto) { s.n++; lab.record(true, true); }
        s.next += +s.P.every;
        if (s.tc > 40 * 60 || s.T < TA + 1.5) s.stopped = true;
      }
    }
    const rdt = dt / lab.speed; // real seconds — particles live in real time
    if (s.Tb > 75 && Math.random() < (s.Tb - 75) / 25 * 6 * rdt) s.ps.emit({ kind: 'b', x: Math.random(), vx: 0, vy: 0, r: 1 + Math.random() * 2.2, ttl: 1 + Math.random() });
    s.ps.step(rdt);
  },
  canRecord: s => s.phase === 'cool',
  record(s) {
    if (s.phase !== 'cool') return { error: 'القراءات بتتسجل أثناء التبريد — شيل الأنبوبة من السخان الأول' };
    return { row: [+(s.tc / 60).toFixed(2), +(Math.round((s.T + gauss(.12)) * 10) / 10).toFixed(1)], dp: 2 };
  },
  hud(s) {
    const st = s.f >= 1 ? 'سائل' : s.f <= 0 ? 'صلب' : `بيتجمد ${Math.round((1 - s.f) * 100)}%`;
    return [['T wax', fmt(s.T, 1) + '°C', s.phase === 'cool' && s.f > 0 && s.f < 1 ? 'ok' : ''], ['T bath', fmt(s.Tb, 1) + '°C'], ['الحالة', st, s.f > 0 && s.f < 1 ? 'live' : ''],
      ...(s.phase === 'cool' ? [['t', fmt(s.tc / 60, 2) + ' min']] : [])];
  },
  draw(ctx, s, v) {
    const { P } = v, W = this.W(s), base = v.h - 60;
    const bx = v.w * .5 - 210, bw = 170, bh = 180, by = base - 36 - bh;
    hotplate(ctx, bx - 15, base - 30, bw + 30, s.heater ? clamp((s.Tb - 30) / 60 + .4, .4, 1) : 0, P);
    const wl = beaker(ctx, bx, by, bw, bh, .72, s.Tb, P, { label: 'حمام مائي' });
    // bubbles inside the beaker
    ctx.save(); ctx.beginPath(); ctx.rect(bx, wl, bw, by + bh - wl); ctx.clip();
    s.ps.p.filter(q => q.kind === 'b').forEach(q => { const y = lerp(by + bh - 6, wl, 1 - q.life), px = bx + 10 + q.x * (bw - 20); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px + Math.sin(q.life * 20) * 2, y, q.r, 0, 7); ctx.stroke(); });
    ctx.restore();
    // stand on the right
    const sx = v.w * .5 + 140; stand(ctx, sx, by - 70, base, sx - 90, by - 40, P);
    // tube position: in beaker → on stand
    const tw = 38, th = 170, tx = lerp(bx + bw / 2 - tw / 2, sx - 90 - tw / 2, s.pos), ty = lerp(by - 30, by - 40, s.pos) - Math.sin(s.pos * Math.PI) * 70;
    // wax fill
    const fillTop = ty + 50, fillH = th - 50;
    ctx.save(); ctx.beginPath(); ctx.moveTo(tx, fillTop); ctx.lineTo(tx, ty + th - tw / 2); ctx.arc(tx + tw / 2, ty + th - tw / 2, tw / 2, Math.PI, 0, true); ctx.lineTo(tx + tw, fillTop); ctx.closePath(); ctx.clip();
    const solidC = '#f1e4c4', liqC = 'rgba(255,196,92,.62)';
    ctx.fillStyle = s.f > 0 ? liqC : solidC; ctx.fillRect(tx, fillTop, tw, fillH + 4);
    if (s.f > 0 && s.f < 1) { // crust growing from walls & bottom
      const c = (1 - s.f) * tw / 2; ctx.fillStyle = solidC;
      ctx.fillRect(tx, fillTop, c, fillH + 4); ctx.fillRect(tx + tw - c, fillTop, c, fillH + 4); ctx.fillRect(tx, ty + th - c * 2.2, tw, c * 2.2);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(tx + c - 1, fillTop + i * fillH / 6 + ((v.t * 20) % 8), 2, 3); ctx.fillRect(tx + tw - c - 1, fillTop + i * fillH / 6 + 4, 2, 3); }
    }
    if (s.f >= 1) { ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(tx, fillTop, tw, 3); }
    ctx.restore();
    glassTube(ctx, tx, ty, tw, th, P);
    // thermometer inside the wax
    ctx.strokeStyle = P.dark ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(tx + tw / 2, ty - 60); ctx.lineTo(tx + tw / 2, ty + th - 16); ctx.stroke();
    ctx.fillStyle = '#ff4d5e'; ctx.beginPath(); ctx.arc(tx + tw / 2, ty + th - 14, 4, 0, 7); ctx.fill();
    // big thermometer readout
    thermometer(ctx, v.w - 60, 60, base - 120, s.T, 20, 100, { P, w: 16 });
    text(ctx, 'حرارة الشمع', v.w - 60, base - 30, { size: 11, color: P.muted, font: 'IBM Plex Sans Arabic' });
    // Tf ghost line on the thermometer
    const yTf = 60 + (base - 120) - (W.Tf - 20) / 80 * (base - 120 - 16 * .6);
    ctx.setLineDash([3, 3]); ctx.strokeStyle = P.d4; ctx.beginPath(); ctx.moveTo(v.w - 90, yTf); ctx.lineTo(v.w - 70, yTf); ctx.stroke(); ctx.setLineDash([]);
    // live curve
    if (s.phase === 'cool') miniPlot(ctx, 14, 56, 250, 150, s.hist, { xmax: Math.max(16, Math.ceil(s.tc / 60 / 4) * 4), ymin: 20, ymax: 95, color: P.accent, P, xl: 't (min)', yl: 'T (°C)' });
    if (s.phase === 'heat' && s.T > W.Tf - 1 && s.f < 1) text(ctx, `الشمع بيسيح عند ${W.Tf}°C والحرارة ثابتة لحد ما يسيح كله`, v.w / 2, 30 + 30, { size: 13, color: P.accent, font: 'IBM Plex Sans Arabic' });
    if (s.phase === 'cool' && s.f > 0 && s.f < 1) text(ctx, '⟵ الهضبة: الشمع بيتجمد والحرارة ثابتة (Q = mL بتطلع)', 280, 140, { size: 12, color: P.ok || P.d3, align: 'left', font: 'IBM Plex Sans Arabic' });
  },
  async demo(L) {
    L.speed(30); await L.set('auto', true); await L.set('every', 30);
    await L.say('بنحط أنبوبة الشمع في الحمام المائي على السخان لحد ما الشمع كله يسيح ويوصل <b>90°C</b>.', 0); L.act('heat');
    await L.waitFor(s => s.T >= 90, 3600); await L.wait(5);
    await L.say('بنشيل الأنبوبة من على السخان ونسيبها تبرد.', 1); L.act('remove'); await L.wait(20);
    await L.say('بنسجل حرارة الشمع <b>كل 30 ثانية</b> أثناء التبريد (الجدول تحت بيتملي لوحده).', 2);
    await L.waitFor(s => s.f < 1 && s.f > 0, 1800);
    await L.say('لاحظ: الحرارة <b>وقفت</b> — الشمع بيتجمد وبيطلّع حرارة كامنة $Q = mL$ من غير ما حرارته تقل.', 3);
    await L.waitFor(s => s.f <= 0, 3600); await L.wait(60);
    await L.say('خلص التجمد — الشمع الصلب بيكمل يبرد. بنكمل لحد 15 دقيقة زي جدول المادة.', 3);
    await L.waitFor(s => s.tc >= 15 * 60 + 1, 3600); L.act('stop');
    await L.say('بنرسم T مقابل t ونحدد درجة التجمد من <b>الجزء الأفقي (Plateau)</b>.', 4); await L.pause(2500);
  },
  analysis: {
    fields: [{ id: 'tol', label: 'التسامح بين قراءتين (°C)', value: .3, step: .1 }],
    cols: ['t (min)', 'T (°C)'], derived: ['ΔT عن اللي قبلها'],
    sample() { const k = [[0, 90], [1, 89], [2, 84], [3, 81], [4, 80], [5, 80], [6, 80], [7, 80], [8, 80], [9, 80], [10, 80], [11, 80], [12, 79.5], [13, 78.5], [14, 78], [15, 76]]; const out = []; for (let t = 0; t <= 15; t += .5) { const i = Math.floor(t), a = k[i], b = k[Math.min(i + 1, 15)]; out.push([t, +(a[1] + (b[1] - a[1]) * (t - i)).toFixed(1)]); } return out; },
    compute(f, rows) {
      const r = rows.filter(x => isFinite(x[0]) && isFinite(x[1]));
      const derived = rows.map((x, i) => [i ? fmt(x[1] - rows[i - 1][1], 2) : '—']);
      let best = [0, 0], st = 0;
      for (let i = 1; i <= r.length; i++) { if (i === r.length || Math.abs(r[i][1] - r[i - 1][1]) > f.tol) { if (i - st > best[1] - best[0]) best = [st, i]; st = i; } }
      const run = r.slice(best[0], best[1]), pts = r.map(x => ({ x: x[0], y: x[1] }));
      const out = { derived, summary: [], charts: [] };
      if (run.length >= 3) {
        const Tf = mean(run.map(x => x[1]));
        out.result = { label: 'درجة التجمد T_f', value: Tf, unit: '°C', dp: 1 };
        out.summary = [['بداية الهضبة', fmt(run[0][0], 1) + ' min'], ['نهاية الهضبة', fmt(run.at(-1)[0], 1) + ' min'], ['مدة التجمد', fmt(run.at(-1)[0] - run[0][0], 1) + ' min'], ['عدد قراءات الهضبة', run.length]];
        out.insight = 'مدة الهضبة بتتناسب مع كتلة الشمع وحرارته الكامنة: كل ما الكتلة تزيد الهضبة تطول، لكن درجة التجمد نفسها ثابتة.';
        out.charts.push({ title: 'منحنى التبريد T مقابل t', series: [{ pts, line: true, area: true }], hlines: [{ y: Tf, label: `T_f = ${fmt(Tf, 1)}°C` }], xlabel: 't (min)', ylabel: 'T (°C)' });
      } else { out.need = 'محتاج 3 قراءات ثابتة على الأقل (الهضبة)'; if (pts.length) out.charts.push({ title: 'منحنى التبريد', series: [{ pts, line: true }], xlabel: 't (min)', ylabel: 'T (°C)' }); }
      return out;
    }
  },
  thumb(ctx, w, hh, t, P) {
    const x0 = 24, y0 = 16, W = w - 48, H = hh - 34, u = (t * .25) % 1.2;
    ctx.strokeStyle = P.line; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + H); ctx.lineTo(x0 + W, y0 + H); ctx.stroke();
    const T = x => x < .25 ? 90 - 40 * (x / .25) ** .7 : x < .6 ? 50 : 50 - 25 * (1 - Math.exp(-(x - .6) * 4));
    ctx.strokeStyle = P.accent; ctx.lineWidth = 2.4; ctx.beginPath();
    for (let x = 0; x <= Math.min(1, u); x += .01) { const yy = y0 + H - (T(x) - 20) / 75 * H; x ? ctx.lineTo(x0 + x * W, yy) : ctx.moveTo(x0, yy); } ctx.stroke();
    ctx.setLineDash([3, 4]); ctx.strokeStyle = P.d4; ctx.lineWidth = 1; const yp = y0 + H - 30 / 75 * H; ctx.beginPath(); ctx.moveTo(x0, yp); ctx.lineTo(x0 + W, yp); ctx.stroke(); ctx.setLineDash([]);
  }
};
