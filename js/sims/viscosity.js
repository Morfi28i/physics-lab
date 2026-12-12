/* Experiment 6 — Viscosity by Stokes' law (falling ball). CGS units.
   m dv/dt = W − B − 6πηrv  → integrated exactly (v → v_t with τ = 2ρ₂r²/9η). Optional wall effect (Ladenburg 1 + 2.4 r/R). */
import { text, gauss, fmt, sig, mean, linreg, clamp, lerp, arrow, ruler, roundRect, beep } from '../lib.js';
import { glassTube } from './_kit.js';

const LIQ = {
  gly: { name: 'جلسرين', rho: 1.26, eta: 9.5, col: [255, 214, 140] },
  cas: { name: 'زيت خروع', rho: 0.96, eta: 6.5, col: [255, 190, 80] }
};
const G = 980, RHO2 = 7.8, TUBE = 100, RT = 2.5, TOPMARK = 20;
const vt = (s, r) => { const L = LIQ[s.P.liq], v = 2 / 9 * r * r * (RHO2 - L.rho) * G / L.eta; return s.P.wall ? v / (1 + 2.4 * r / RT) : v; };

export default {
  speeds: [0.5, 1, 2, 4, 8], defaultSpeed: 1, maxDt: 1 / 120, forces: true,
  recordHint: 'أسقط الكرة، الساعة بتشتغل لوحدها بين العلامتين. سجّل الزمن وغيّر نصف القطر.',
  controls: [
    { id: 'liq', type: 'select', label: 'السائل', value: 'gly', options: Object.entries(LIQ).map(([k, v]) => [k, `${v.name} (ρ = ${v.rho})`]) },
    { id: 'r', type: 'range', label: 'نصف قطر الكرة r', min: 0.05, max: 0.3, step: 0.025, value: 0.1, unit: 'cm', fmt: x => (+x).toFixed(3) },
    { id: 's', type: 'range', label: 'المسافة بين العلامتين s', min: 20, max: 60, step: 5, value: 40, unit: 'cm' },
    { id: 'wall', type: 'toggle', label: 'تأثير جدار الأنبوبة (واقعي)', value: false }
  ],
  actions: [
    { id: 'drop', label: 'أسقط الكرة', icon: '⤓', primary: true, enabled: s => !s.falling },
    { id: 'fish', label: 'طلّع الكرة بالمغناطيس', icon: '🧲', enabled: s => s.y > 0 && !s.falling }
  ],
  syncFields: P => ({ s: +P.s, rho1: LIQ[P.liq].rho, etaTh: LIQ[P.liq].eta }),
  init({ P }) { return { P, y: -3, v: 0, falling: false, t1: null, t2: null, tw: 0, timed: null, trail: [] }; },
  onParam(s, id) { if (['liq', 'r', 'wall'].includes(id) && !s.falling) { s.y = -3; s.v = 0; s.timed = null; s.t1 = s.t2 = null; } },
  onAction(s, id) {
    if (id === 'drop') { s.y = -3; s.v = 25; s.falling = true; s.t1 = s.t2 = null; s.timed = null; s.tw = 0; s.trail = []; }
    if (id === 'fish') { s.y = -3; s.v = 0; s.timed = null; }
  },
  clock(s) { return s.timed !== null ? s.timed : s.t1 !== null ? s.tw : 0; },
  step(s, dt, lab) {
    if (!s.falling) return;
    const r = +s.P.r, L = LIQ[s.P.liq];
    if (s.y < 0) { s.v += G * dt; s.y += s.v * dt; return; }
    const tau = 2 * RHO2 * r * r / (9 * L.eta), v0 = vt(s, r);
    s.v = v0 + (s.v - v0) * Math.exp(-dt / tau); s.y += s.v * dt;
    const m1 = TOPMARK, m2 = TOPMARK + +s.P.s;
    if (s.t1 === null && s.y >= m1) { s.t1 = 0; s.tw = 0; beep(880, .05); }
    if (s.t1 !== null && s.timed === null) { s.tw += dt; if (s.y >= m2) { s.timed = s.tw; beep(660, .08); } }
    if (s.y >= TUBE - 4) { s.y = TUBE - 4; s.v = 0; s.falling = false; }
    if (!s.trail.length || s.y - s.trail.at(-1) > 1) s.trail.push(s.y);
  },
  canRecord: s => s.timed !== null,
  record(s) {
    if (s.timed === null) return { error: 'استنى الكرة تعدّي العلامتين الأول' };
    return { row: [+s.P.r, Math.round((s.timed + gauss(.07)) * 100) / 100], msg: `t = ${fmt(s.timed, 2)} s` };
  },
  hud(s) {
    const r = +s.P.r, L = LIQ[s.P.liq];
    const o = [['r', fmt(r, 3) + ' cm'], ['v', fmt(Math.max(0, s.v), 2) + ' cm/s', s.falling ? 'live' : ''], ['v_t', fmt(vt(s, r), 2) + ' cm/s']];
    if (s.timed !== null) o.push(['t', fmt(s.timed, 2) + ' s', 'ok']);
    return o;
  },
  draw(ctx, s, v) {
    const { P } = v, L = LIQ[s.P.liq], r = +s.P.r;
    const tx = v.w * .36, tw = 70, top = 70, bot = v.h - 40, Y = cm => top + cm / TUBE * (bot - top);
    // liquid
    const [cr, cg, cb] = L.col;
    const g = ctx.createLinearGradient(tx - tw / 2, 0, tx + tw / 2, 0); g.addColorStop(0, `rgba(${cr},${cg},${cb},.28)`); g.addColorStop(.5, `rgba(${cr},${cg},${cb},.14)`); g.addColorStop(1, `rgba(${cr},${cg},${cb},.3)`);
    ctx.fillStyle = g; ctx.fillRect(tx - tw / 2 + 3, Y(0), tw - 6, bot - Y(0));
    glassTube(ctx, tx - tw / 2, top - 30, tw, bot - top + 34, P);
    // marks
    const m1 = TOPMARK, m2 = TOPMARK + +s.P.s;
    [[m1, 'A', s.t1 !== null], [m2, 'B', s.timed !== null]].forEach(([cm, n, hit]) => {
      ctx.strokeStyle = hit ? P.d2 : P.accent; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(tx - tw / 2 - 14, Y(cm)); ctx.lineTo(tx + tw / 2 + 14, Y(cm)); ctx.stroke(); ctx.setLineDash([]);
      text(ctx, n, tx - tw / 2 - 24, Y(cm), { size: 12, color: hit ? P.d2 : P.accent });
    });
    // s bracket
    ctx.strokeStyle = P.muted; ctx.lineWidth = 1; const bx = tx + tw / 2 + 22; ctx.beginPath(); ctx.moveTo(bx, Y(m1)); ctx.lineTo(bx + 6, Y(m1)); ctx.lineTo(bx + 6, Y(m2)); ctx.lineTo(bx, Y(m2)); ctx.stroke();
    text(ctx, `s = ${s.P.s} cm`, bx + 12, (Y(m1) + Y(m2)) / 2, { size: 11, color: P.text, align: 'left' });
    ruler(ctx, tx - tw / 2 - 8, Y(0), Y(TUBE - 4), 0, TUBE - 4, { side: -1, major: 10, minor: 2 });
    text(ctx, 'السطح', tx + tw / 2 + 10, Y(0) - 8, { size: 10, color: P.muted, align: 'left', font: 'IBM Plex Sans Arabic' });
    // trail + ball
    const br = 3 + r * 26, by = Y(Math.max(s.y, -6));
    s.trail.forEach((cm, i) => { ctx.fillStyle = `rgba(160,200,255,${(i / s.trail.length) * .25})`; ctx.beginPath(); ctx.arc(tx, Y(cm), 1.4, 0, 7); ctx.fill(); });
    const bg = ctx.createRadialGradient(tx - br * .35, by - br * .35, 1, tx, by, br); bg.addColorStop(0, '#f6f8fb'); bg.addColorStop(.5, '#9aa3ad'); bg.addColorStop(1, '#3a4048');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(tx, by, br, 0, 7); ctx.fill();
    // loupe with forces + streamlines
    const lx = v.w * .74, ly = v.h * .45, LR = Math.min(140, v.w * .17);
    if (v.w > 560) {
      ctx.save(); ctx.beginPath(); ctx.arc(lx, ly, LR, 0, 7); ctx.fillStyle = P.dark ? 'rgba(12,14,18,.85)' : 'rgba(255,255,255,.9)'; ctx.fill();
      ctx.strokeStyle = P.line; ctx.lineWidth = 2; ctx.stroke(); ctx.clip();
      ctx.fillStyle = `rgba(${cr},${cg},${cb},.12)`; ctx.fillRect(lx - LR, ly - LR, LR * 2, LR * 2);
      const R = LR * .22, vv = Math.max(0, s.y >= 0 ? s.v : 0), phase = (v.t * vv * 3) % 24;
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},.55)`; ctx.lineWidth = 1.2; ctx.setLineDash([10, 14]); ctx.lineDashOffset = phase;
      for (const d of [1.25, 1.7, 2.4, 3.3]) for (const sg of [-1, 1]) {
        ctx.beginPath();
        for (let yy = -LR; yy <= LR; yy += 4) { const q = yy / R, bump = R * 1.1 * Math.exp(-q * q / (2.2 * d)) / d; const xx = lx + sg * (d * R + bump); yy === -LR ? ctx.moveTo(xx, ly - yy) : ctx.lineTo(xx, ly - yy); }
        ctx.stroke();
      }
      ctx.setLineDash([]);
      const big = ctx.createRadialGradient(lx - R * .35, ly - R * .35, 2, lx, ly, R); big.addColorStop(0, '#f6f8fb'); big.addColorStop(.5, '#9aa3ad'); big.addColorStop(1, '#3a4048');
      ctx.fillStyle = big; ctx.beginPath(); ctx.arc(lx, ly, R, 0, 7); ctx.fill();
      ctx.restore();
      if (v.forces) {
        const W = 4 / 3 * Math.PI * r ** 3 * RHO2 * G, B = W * L.rho / RHO2, F = 6 * Math.PI * L.eta * r * vv * (s.P.wall ? 1 + 2.4 * r / RT : 1), k = (LR * .62) / W;
        arrow(ctx, lx, ly + R, lx, ly + R + W * k, P.d4, 'W = mg');
        arrow(ctx, lx - 10, ly - R, lx - 10, ly - R - B * k, P.d1, 'F_B');
        if (F * k > 3) arrow(ctx, lx + 10, ly - R, lx + 10, ly - R - Math.min(F, W * 1.5) * k, P.d2, '6πηrv');
      }
      text(ctx, 'تكبير حوالين الكرة', lx, ly + LR + 16, { size: 11, color: P.muted, font: 'IBM Plex Sans Arabic' });
      const reach = s.y > 0 ? Math.min(1, s.v / vt(s, r)) : 0;
      if (s.falling && s.y > 0) text(ctx, Math.abs(reach - 1) < .02 ? 'السرعة ثابتة: W = F_B + F_drag' : reach > 1 ? 'بتبطّأ…' : 'بتتسارع…', lx, ly - LR - 14, { size: 12, color: Math.abs(reach - 1) < .02 ? P.d2 : P.accent, font: 'IBM Plex Sans Arabic' });
    }
  },
  async demo(L) {
    await L.set('liq', 'gly'); await L.set('s', 40); await L.set('wall', false);
    await L.say('بنقيس قطر الكرة بالميكرومتر ونعرف نصف القطر <b>r</b>.', 0); await L.set('r', 0.1); await L.wait(1.5);
    await L.say('العلامة A تحت السطح بمسافة كفاية عشان الكرة توصل للسرعة الحدية قبلها.', 1); await L.wait(2);
    await L.say('بنسيب الكرة تقع في نص الأنبوبة — أول ما تعدي A الساعة بتشتغل.', 2); L.act('drop');
    await L.waitFor(s => s.timed !== null, 200); await L.say('عدّت B → $t$ اتسجل. السرعة $v = s/t$.', 3); L.record(); await L.wait(1.2);
    L.speed(4);
    for (const r of [0.125, 0.15, 0.175, 0.2, 0.25]) {
      await L.say(`بنكرر بكرة نصف قطرها <b>r = ${r} cm</b>.`, 4); L.act('fish'); await L.set('r', r, .4); L.act('drop');
      await L.waitFor(s => s.timed !== null, 200); L.record(); await L.wait(.6);
    }
    await L.say('نرسم $v$ مقابل $r^2$ — خط مستقيم ميله $\\dfrac{2(\\rho_2-\\rho_1)g}{9\\eta}$.', 6); await L.pause(2600);
  },
  analysis: {
    fields: [{ id: 's', label: 'المسافة s (cm)', value: 40, step: 1 }, { id: 'rho1', label: 'كثافة السائل ρ₁ (g/cm³)', value: 1.26, step: .01 }, { id: 'rho2', label: 'كثافة الكرة ρ₂ (g/cm³)', value: 7.8, step: .01 }, { id: 'g', label: 'g (cm/s²)', value: 980, step: 1 }, { id: 'etaTh', label: 'η المرجعي (Poise)', value: 9.5, step: .1 }],
    cols: ['r (cm)', 't (s)'], derived: ['r² (cm²)', 'v = s/t (cm/s)', 'η (Poise)'], minRows: 2,
    sample() { return [[0.1, 26.9], [0.125, 17.2], [0.15, 11.9], [0.175, 8.8], [0.2, 6.7], [0.25, 4.3]]; },
    compute(f, rows) {
      const derived = [], pts = [], etas = [], dr = f.rho2 - f.rho1;
      rows.forEach(([r, t]) => {
        const v = f.s / t, eta = 2 / 9 * r * r * dr * f.g / v;
        derived.push([fmt(r * r, 4), fmt(v, 3), fmt(eta, 2)]);
        if (isFinite(eta) && eta > 0) { etas.push(eta); pts.push({ x: r * r, y: v }); }
      });
      const out = { derived, summary: [], charts: [] };
      if (pts.length >= 2) {
        const fit = linreg(pts, true), eta = 2 / 9 * dr * f.g / fit.m;
        out.result = { label: 'معامل اللزوجة η (من الجراف)', value: eta, unit: 'Poise', theo: f.etaTh > 0 ? f.etaTh : undefined, dp: 2 };
        out.summary = [['الميل v/r²', sig(fit.m, 4) + ' cm⁻¹s⁻¹'], ['η بالـ SI', fmt(eta / 10, 3) + ' Pa·s', 'hl'], ['متوسط η من الجدول', fmt(mean(etas), 2) + ' P'], ['R²', fmt(fit.r2, 4)]];
        out.insight = 'اللزوجة بتقل جامد مع ارتفاع الحرارة (جلسرين عند ٢٠°C حوالي 14 P وعند ٢٥°C حوالي 9 P)، فسجّل حرارة الأوضة. ولو الكرة كبيرة بالنسبة للأنبوبة، الجدار بيبطّأها والـ η بتطلع أكبر.';
        out.charts.push({ title: 'v مقابل r² — خط مستقيم من الأصل', series: [{ pts, fit }], xlabel: 'r² (cm²)', ylabel: 'v (cm/s)', zero: true, note: 'η = 2(ρ₂−ρ₁)g / (9 × الميل)' });
      } else out.need = 'محتاج قراءتين على الأقل بأنصاف أقطار مختلفة';
      return out;
    }
  },
  thumb(ctx, w, hh, t, P) {
    const cx = w / 2, top = 14, bot = hh - 10;
    ctx.fillStyle = 'rgba(255,214,140,.18)'; ctx.fillRect(cx - 22, top + 10, 44, bot - top - 10);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.strokeRect(cx - 22, top, 44, bot - top);
    ctx.strokeStyle = P.accent; ctx.setLineDash([4, 3]); [.4, .8].forEach(f => { const y = top + (bot - top) * f; ctx.beginPath(); ctx.moveTo(cx - 30, y); ctx.lineTo(cx + 30, y); ctx.stroke(); }); ctx.setLineDash([]);
    const y = top + 10 + ((t * 18) % (bot - top - 16));
    ctx.fillStyle = '#c9d1db'; ctx.beginPath(); ctx.arc(cx, y, 5, 0, 7); ctx.fill();
  }
};
