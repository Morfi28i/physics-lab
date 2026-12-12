/* Experiment 1 — Simple pendulum. Full nonlinear θ'' = -(g/L)·sinθ solved with RK4. Units: cm, s. */
import { arrow, text, ruler, gauss, linreg, fmt, pctErr, sig, clamp } from '../lib.js';

const G = { earth: 980, moon: 162, mars: 371 };
const deg = r => r * 180 / Math.PI, rad = d => d * Math.PI / 180;

export default {
  speeds: [0.25, 0.5, 1, 2, 4, 8], defaultSpeed: 1, maxDt: 1 / 600, forces: true,
  recordHint: 'اسحب الكرة بالماوس أو استخدم «اترك الكرة»، بعدين «عُدّ 10 اهتزازات» وسجّل.',
  controls: [
    { id: 'l', type: 'range', label: 'طول الخيط l', min: 20, max: 120, step: 1, value: 50, unit: 'cm' },
    { id: 'r', type: 'range', label: 'نصف قطر الكرة r', min: 0.5, max: 2.5, step: 0.05, value: 1.0, unit: 'cm', fmt: v => (+v).toFixed(2) },
    { id: 'a', type: 'range', label: 'زاوية السحب θ', min: 2, max: 60, step: 1, value: 5, unit: '°' },
    { id: 'g', type: 'select', label: 'مكان التجربة', value: 'earth', options: [['earth', 'الأرض (g = 980)'], ['moon', 'القمر (g = 162)'], ['mars', 'المريخ (g = 371)']] }
  ],
  actions: [
    { id: 'release', label: 'اترك الكرة', icon: '↺', primary: true },
    { id: 'count', label: 'عُدّ 10 اهتزازات', icon: '⏱', enabled: s => s.released && !s.cnt.armed },
    { id: 'stop', label: 'وقّف البندول', icon: '■', enabled: s => s.released }
  ],
  init({ P }) { return { P, th: 0, w: 0, released: false, drag: false, time: 0, trail: [], cnt: { armed: false, run: false, n: 0, t0: 0, el: 0, done: false, t10: 0 } }; },
  syncFields: P => ({ r: +P.r, gth: G[P.g] }),
  L(s) { return +s.P.l + +s.P.r; },
  onParam(s, id) { if (id === 'l' || id === 'r' || id === 'g') { s.released = false; s.th = 0; s.w = 0; s.trail = []; this.resetCount(s); } },
  resetCount(s) { s.cnt = { armed: false, run: false, n: 0, t0: 0, el: 0, done: false, t10: 0 }; },
  onAction(s, id) {
    if (id === 'release') { s.th = rad(+s.P.a); s.w = 0; s.released = true; s.trail = []; this.resetCount(s); }
    if (id === 'count') { this.resetCount(s); s.cnt.armed = true; }
    if (id === 'stop') { s.released = false; s.th = 0; s.w = 0; this.resetCount(s); }
  },
  acc(s, th, w) { const g = G[s.P.g]; return -(g / this.L(s)) * Math.sin(th) - 0.0035 * w; },
  step(s, dt) {
    s.time += dt;
    if (!s.released || s.drag) return;
    const f = (th, w) => [w, this.acc(s, th, w)];
    const k1 = f(s.th, s.w), k2 = f(s.th + k1[0] * dt / 2, s.w + k1[1] * dt / 2), k3 = f(s.th + k2[0] * dt / 2, s.w + k2[1] * dt / 2), k4 = f(s.th + k3[0] * dt, s.w + k3[1] * dt);
    const prev = s.th;
    s.th += dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); s.w += dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    // crossing equilibrium moving in + direction = one full cycle mark
    if (prev < 0 && s.th >= 0) {
      const tc = s.time - dt * s.th / (s.th - prev), c = s.cnt;
      if (c.armed && !c.run) { c.run = true; c.t0 = tc; c.n = 0; }
      else if (c.run) { c.n++; if (c.n >= 10) { c.run = false; c.armed = false; c.done = true; c.t10 = tc - c.t0 + gauss(0.05); c.el = c.t10; } }
    }
    if (s.cnt.run) s.cnt.el = s.time - s.cnt.t0;
    if (Math.random() < 0.5) { s.trail.push(s.th); if (s.trail.length > 70) s.trail.shift(); }
  },
  geo(s, v) {
    const top = 46, sc = (v.h - top - 40) / 125, px = v.w * 0.44;
    const L = this.L(s) * sc;
    return { top, sc, px, L, bx: px + L * Math.sin(s.th), by: top + L * Math.cos(s.th), br: Math.max(6, +s.P.r * sc * 1.6) };
  },
  pointer: {
    hover(s, p) { const g = this.geo(s, p); return Math.hypot(p.x - g.bx, p.y - g.by) < g.br + 14; },
    down(s, p) { const g = this._g(s, p); if (Math.hypot(p.x - g.bx, p.y - g.by) < g.br + 16) { s.drag = true; s.released = true; return true; } },
    move(s, p) { const g = this._g(s, p); s.th = clamp(Math.atan2(p.x - g.px, p.y - g.top), -rad(70), rad(70)); s.w = 0; },
    up(s, p, lab) { s.drag = false; s.w = 0; s.trail = []; const a = Math.round(Math.abs(deg(s.th))); if (a < 1) { s.released = false; return; } lab.sim.resetCount(s); const sg = Math.sign(s.th); lab.setParam('a', Math.min(60, a)); s.th = sg * rad(Math.min(60, a)); s.released = true; }
  },
  canRecord: s => s.cnt.done,
  record(s) {
    if (!s.cnt.done) return { error: 'لازم تعدّ 10 اهتزازات الأول (زرار «عُدّ 10 اهتزازات»)' };
    const row = [+s.P.l, +s.cnt.t10.toFixed(2)]; this.resetCount(s);
    return { row, msg: Math.abs(+s.P.a) > 15 ? 'الزاوية كبيرة! القانون تقريبي' : '' };
  },
  hud(s) {
    const c = s.cnt;
    return [['L = l + r', fmt(this.L(s), 2) + ' cm'], ['θ', fmt(deg(s.th), 1) + '°'],
      ['الاهتزازات', `${c.n} / 10`, c.run ? 'live' : c.done ? 'ok' : ''], ['t₁₀', fmt(c.el || c.t10, 2) + ' s', c.done ? 'ok' : '']];
  },
  draw(ctx, s, v) {
    const { P } = v, g = this.geo(s, v);
    this.pointer._g = (st, p) => this.geo(st, p);
    this.pointer.geo = this.geo.bind(this);
    // stand
    ctx.fillStyle = P.dark ? '#2a3038' : '#c9cdd3';
    ctx.fillRect(g.px - 150, g.top - 18, 300, 10); ctx.fillRect(g.px - 150, g.top - 18, 10, v.h - g.top);
    ctx.fillStyle = P.dark ? '#3a424d' : '#9aa1aa'; ctx.fillRect(g.px - 12, g.top - 12, 24, 14);
    ctx.fillRect(g.px - 190, v.h - 14, 90, 10);
    // equilibrium line
    ctx.setLineDash([4, 6]); ctx.strokeStyle = P.muted; ctx.globalAlpha = .6; ctx.beginPath(); ctx.moveTo(g.px, g.top); ctx.lineTo(g.px, v.h - 10); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    // protractor
    const pr = 64; ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(g.px, g.top, pr, Math.PI * .1, Math.PI * .9); ctx.stroke();
    for (let d = -70; d <= 70; d += 5) { const a = Math.PI / 2 - rad(d), l = d % 10 ? 4 : 8; ctx.beginPath(); ctx.moveTo(g.px + Math.cos(a) * pr, g.top + Math.sin(a) * pr); ctx.lineTo(g.px + Math.cos(a) * (pr - l), g.top + Math.sin(a) * (pr - l)); ctx.stroke(); }
    if (Math.abs(s.th) > 0.005) { ctx.strokeStyle = P.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(g.px, g.top, pr - 14, Math.PI / 2, Math.PI / 2 - s.th, s.th > 0); ctx.stroke(); text(ctx, `θ=${fmt(Math.abs(deg(s.th)), 1)}°`, g.px + (s.th > 0 ? 38 : -38), g.top + pr + 8, { size: 11, color: P.accent }); }
    // trail
    ctx.lineWidth = 2; s.trail.forEach((th, i) => { if (!i) return; const a = s.trail[i - 1]; ctx.strokeStyle = P.d1; ctx.globalAlpha = i / s.trail.length * .5; ctx.beginPath(); ctx.moveTo(g.px + g.L * Math.sin(a), g.top + g.L * Math.cos(a)); ctx.lineTo(g.px + g.L * Math.sin(th), g.top + g.L * Math.cos(th)); ctx.stroke(); }); ctx.globalAlpha = 1;
    // thread
    ctx.strokeStyle = P.dark ? '#e6e9ee' : '#333'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(g.px, g.top); ctx.lineTo(g.bx, g.by); ctx.stroke();
    // displacement x
    if (Math.abs(s.th) > 0.02) { ctx.strokeStyle = P.d4; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(g.px, g.by); ctx.lineTo(g.bx, g.by); ctx.stroke(); ctx.setLineDash([]); text(ctx, 'x', (g.px + g.bx) / 2, g.by - 10, { size: 12, color: P.d4 }); }
    // bob
    const grd = ctx.createRadialGradient(g.bx - g.br * .35, g.by - g.br * .4, g.br * .1, g.bx, g.by, g.br);
    grd.addColorStop(0, '#ffffff'); grd.addColorStop(.35, '#c7d0db'); grd.addColorStop(1, '#4b5563');
    ctx.shadowColor = 'rgba(76,201,240,.5)'; ctx.shadowBlur = s.drag ? 24 : 12; ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(g.bx, g.by, g.br, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    // forces
    if (v.forces && Math.abs(s.th) > 0.01) {
      const F = 70, th = s.th;
      arrow(ctx, g.bx, g.by, g.bx, g.by + F, P.d2, 'mg');
      const ft = F * Math.sin(Math.abs(th)), sg = Math.sign(th);
      if (ft > 5) arrow(ctx, g.bx, g.by, g.bx - sg * ft * Math.cos(th), g.by + sg * ft * Math.sin(th), P.accent, 'mg sinθ');
      arrow(ctx, g.bx, g.by, g.bx - Math.sin(th) * F * .9, g.by - Math.cos(th) * F * .9, P.d3, 'T');
    }
    // ruler (length scale)
    const rx = g.px + 170; ruler(ctx, rx, g.top, g.top + 125 * g.sc, 0, 125, { major: 10, minor: 1, width: 30 });
    ctx.strokeStyle = P.accent; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(g.px, g.top + g.L); ctx.lineTo(rx, g.top + g.L); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, `L = ${fmt(this.L(s), 1)} cm`, rx + 36, g.top + g.L, { size: 11, color: P.accent, align: 'left' });
    // stopwatch dial
    const cx = 64, cy = v.h - 64, R = 40, c = s.cnt, el = c.run ? c.el : c.t10;
    ctx.fillStyle = P.dark ? '#151a20' : '#fff'; ctx.strokeStyle = c.run ? P.d3 : P.line; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.muted; ctx.fillRect(cx - 5, cy - R - 10, 10, 8);
    for (let i = 0; i < 60; i += 5) { const a = i / 60 * Math.PI * 2 - Math.PI / 2; ctx.fillRect(cx + Math.cos(a) * (R - 6) - 1, cy + Math.sin(a) * (R - 6) - 1, 2, 2); }
    const ha = (el % 60) / 60 * Math.PI * 2 - Math.PI / 2; ctx.strokeStyle = P.d2; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ha) * (R - 8), cy + Math.sin(ha) * (R - 8)); ctx.stroke();
    text(ctx, fmt(el, 2) + 's', cx, cy + 14, { size: 10, color: P.text });
    text(ctx, `${c.n}/10`, cx, cy - 12, { size: 10, color: c.run ? P.d3 : P.muted });
    if (c.armed && !c.run) text(ctx, 'مستني أول مرور بنقطة الاتزان…', cx + 54, cy, { size: 11, color: P.accent, align: 'left', font: 'IBM Plex Sans Arabic' });
    if (!s.released) text(ctx, '⇠ اسحب الكرة بالماوس ⇢', g.px, g.by + g.br + 24, { size: 12, color: P.muted, font: 'IBM Plex Sans Arabic' });
  },
  async demo(L) {
    L.speed(1);
    await L.say('بنقيس نصف قطر الكرة بالفرنية: <b>r = 1.00 cm</b>', 0); await L.set('r', 1.0); await L.wait(1.6);
    await L.say('بنضبط طول الخيط <b>l = 20 cm</b> بالمسطرة.', 1); await L.set('l', 20); await L.wait(1.2);
    await L.say('بنسحب البندول بزاوية صغيرة <b>θ = 5°</b> ونسيبه.', 2); await L.set('a', 5); L.act('release'); await L.wait(2.2);
    await L.say('بنعد <b>10 اهتزازات كاملة</b> ونقيس زمنها $t_{10}$ — الساعة بتبدأ وإحنا بنعدي نقطة الاتزان.', 3);
    L.speed(4); L.act('count'); await L.waitFor(s => s.cnt.done, 120); L.record(); await L.wait(1);
    for (let l = 30; l <= 110; l += 10) {
      await L.say(`بنغيّر طول الخيط لـ <b>l = ${l} cm</b> ونكرر (المادة بتطلب 10 أطوال).`, 4);
      await L.set('l', l, .5); L.act('release'); await L.wait(.6); L.act('count');
      await L.waitFor(s => s.cnt.done, 160); L.record(); await L.wait(.6);
    }
    L.speed(1);
    await L.say('بنحسب $L = l + r$ و $T = t_{10}/10$ ثم $T^2$ لكل قراءة (الجدول تحت بيعملها أوتوماتيك).', 5); await L.pause(2600);
    await L.say('بنرسم $T^2$ مقابل $L$ — خط مستقيم ميله $4\\pi^2/g$، ومنه $g = 4\\pi^2/\\text{slope}$.', 6); await L.pause(2600);
    await L.say('وأخيراً نسبة الخطأ $= |980 - g_{exp}|/980 \\times 100$.', 7); await L.pause(2200);
  },
  analysis: {
    fields: [{ id: 'r', label: 'نصف قطر الكرة r (cm)', value: 1.0, step: .01 }, { id: 'gth', label: 'g النظرية (cm/s²)', value: 980, step: 1 }],
    cols: ['l (cm)', 't₁₀ (s)'], derived: ['L = l+r (cm)', 'T (s)', 'T² (s²)'],
    sample() { const n = [0.02, -0.03, 0.01, 0.03, -0.02, 0, 0.02, -0.01, 0.03, -0.02]; return n.map((e, i) => { const l = 20 + 10 * i; return [l, +(10 * 2 * Math.PI * Math.sqrt((l + 1) / 980) + e).toFixed(2)]; }); },
    compute(f, rows) {
      const derived = [], pts = [];
      rows.forEach(([l, t]) => { const L = l + f.r, T = t / 10; derived.push([fmt(L, 2), fmt(T, 3), fmt(T * T, 4)]); pts.push({ x: L, y: T * T }); });
      const fit = linreg(pts), out = { derived, summary: [], charts: [] };
      out.charts.push({ title: 'T² مقابل L — خط مستقيم', series: [{ pts, fit }], xlabel: 'L (cm)', ylabel: 'T² (s²)', zero: true, note: 'الميل = 4π²/g' });
      if (fit && fit.m > 0) {
        const g = 4 * Math.PI ** 2 / fit.m;
        out.result = { label: 'عجلة الجاذبية التجريبية g', value: g, unit: 'cm/s²', theo: f.gth, dp: 1 };
        out.summary = [['الميل slope', sig(fit.m, 5) + ' s²/cm'], ['الجزء المقطوع', sig(fit.b, 3) + ' s²'], ['معامل التحديد R²', fmt(fit.r2, 5)], ['g بالـ SI', fmt(g / 100, 3) + ' m/s²']];
        if (Math.abs(fit.b) > .08) out.insight = 'الخط مش معدي بنقطة الأصل كويس — غالباً في خطأ ثابت في قياس الطول (اتأكد إنك ضفت r).';
        else out.insight = `القانون بيتنبأ إن الخط يعدي بالأصل، وده متحقق تقريباً (b = ${sig(fit.b, 2)}).`;
      } else out.need = 'محتاج قراءتين على الأقل بميل موجب';
      return out;
    }
  },
  thumb(ctx, w, hh, t, P) {
    const px = w / 2, top = 16, L = hh * .66, th = .5 * Math.cos(t * 2.2);
    ctx.strokeStyle = P.muted; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px - 40, top); ctx.lineTo(px + 40, top); ctx.stroke();
    ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px, top, L, Math.PI / 2 - .55, Math.PI / 2 + .55); ctx.stroke();
    const bx = px + L * Math.sin(th), by = top + L * Math.cos(th);
    ctx.strokeStyle = P.text; ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(bx, by); ctx.stroke();
    ctx.fillStyle = P.d1; ctx.shadowColor = P.d1; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(bx, by, 9, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }
};
