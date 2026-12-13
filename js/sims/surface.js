/* Experiment 7 — Surface tension by capillary rise (Jurin's law). CGS.
   h_eq = 2γ cosθ / (ρ g r); the column approaches h_eq as a damped oscillator (slower in thinner tubes). */
import { text, gauss, fmt, sig, mean, linreg, clamp, lerp, arrow, ruler, roundRect } from '../lib.js';

const LIQ = {
  water: { name: 'مية', g: 72, rho: 1.0, th: 0, col: [110, 180, 255] },
  eth: { name: 'كحول إيثيلي', g: 22.3, rho: 0.789, th: 0, col: [190, 230, 255] },
  hg: { name: 'زئبق (θ ≈ 140°)', g: 485, rho: 13.53, th: 140, col: [190, 196, 205] }
};
const RADII = [0.025, 0.035, 0.05, 0.075, 0.1], G = 980;
// the demo slides P.ri between tubes, so it can be fractional for a moment: always use the nearest real tube
const tubeIx = s => Math.min(RADII.length - 1, Math.max(0, Math.round(+s.P.ri || 0)));
const heq = (P, r) => { const L = LIQ[P.liq]; return 2 * L.g * Math.cos(L.th * Math.PI / 180) / (L.rho * G * r); };

export default {
  speeds: [0.5, 1, 2, 4], defaultSpeed: 1, maxDt: 1 / 240, forces: true,
  recordHint: 'اغمس الأنابيب، استنى العمود يثبت، واقرا الارتفاع h للأنبوبة المختارة.',
  controls: [
    { id: 'liq', type: 'select', label: 'السائل', value: 'water', options: Object.entries(LIQ).map(([k, v]) => [k, `${v.name} (γ = ${v.g})`]) },
    { id: 'ri', type: 'range', label: 'الأنبوبة الشعرية المختارة', min: 0, max: 4, step: 1, value: 0, fmt: i => `r = ${RADII[+i]}`, unit: 'cm' }
  ],
  actions: [
    { id: 'dip', label: s => s.dip ? 'طلّع الأنابيب' : 'اغمس الأنابيب', icon: '⇣', primary: true }
  ],
  syncFields: P => ({ rho: LIQ[P.liq].rho, gTh: LIQ[P.liq].g, th: LIQ[P.liq].th }),
  init({ P }) { return { P, dip: false, d: 0, h: RADII.map(() => 0), hv: RADII.map(() => 0), tt: 0 }; },
  onParam(s, id) { if (id === 'liq') { s.h = RADII.map(() => 0); s.hv = RADII.map(() => 0); s.tt = 0; } },
  onAction(s, id) { if (id === 'dip') { s.dip = !s.dip; s.tt = 0; } },
  clock: s => s.tt,
  step(s, dt) {
    s.tt += dt; s.d = clamp(s.d + (s.dip ? 1 : -1) * dt / 1.2, 0, 1);
    RADII.forEach((r, i) => {
      const target = s.d >= 1 ? heq(s.P, r) : 0, w = 9 * Math.sqrt(r / .1), z = .55 + .02 / r * .5;
      const a = w * w * (target - s.h[i]) - 2 * z * w * s.hv[i];
      s.hv[i] += a * dt; s.h[i] += s.hv[i] * dt;
    });
  },
  settled(s) { const i = tubeIx(s); return s.d >= 1 && Math.abs(s.h[i] - heq(s.P, RADII[i])) < .02 && Math.abs(s.hv[i]) < .03; },
  canRecord(s) { return this.settled(s); },
  record(s) {
    if (!this.settled(s)) return { error: s.d < 1 ? 'اغمس الأنابيب الأول' : 'استنى العمود يثبت' };
    const i = tubeIx(s); return { row: [RADII[i], Math.round((s.h[i] + gauss(.03)) * 100) / 100], msg: `h = ${fmt(s.h[i], 2)} cm` };
  },
  hud(s) {
    const i = tubeIx(s), he = heq(s.P, RADII[i]);
    return [['r', RADII[i] + ' cm'], ['h', fmt(s.h[i], 2) + ' cm', this.settled(s) ? 'ok' : s.d >= 1 ? 'live' : ''], ['h (Jurin)', fmt(he, 2) + ' cm']];
  },
  draw(ctx, s, v) {
    const { P } = v, L = LIQ[s.P.liq], [cr, cg, cb] = L.col, sel = tubeIx(s);
    const base = v.h - 40, bw = Math.min(420, v.w * .5), bx = v.w * .36 - bw / 2, ys = base - 110;
    const sc = Math.min(42, (ys - 90) / 6.4);
    // beaker + liquid
    ctx.fillStyle = `rgba(${cr},${cg},${cb},${L.th > 90 ? .75 : .32})`; ctx.fillRect(bx + 3, ys, bw - 6, base - ys - 3);
    ctx.strokeStyle = P.dark ? 'rgba(220,235,255,.55)' : 'rgba(40,60,90,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx, ys - 70); ctx.lineTo(bx, base); ctx.lineTo(bx + bw, base); ctx.lineTo(bx + bw, ys - 70); ctx.stroke();
    // rack holding tubes
    const lift = (1 - s.d) * 90, tubeBot = ys + 50 - lift, tubeTop = ys - 6.6 * sc - 20 - lift;
    ctx.fillStyle = P.dark ? '#39414c' : '#b8c0ca'; roundRect(ctx, bx + 20, tubeTop - 14, bw - 40, 12, 4); ctx.fill();
    const gap = (bw - 80) / (RADII.length - 1);
    RADII.forEach((r, i) => {
      const x = bx + 40 + i * gap, iw = 4 + r * 110, on = i === sel;
      // liquid column inside
      if (tubeBot > ys) {
        const top = ys - s.h[i] * sc;
        ctx.fillStyle = `rgba(${cr},${cg},${cb},${L.th > 90 ? .9 : .55})`;
        if (tubeBot > top) ctx.fillRect(x - iw / 2, top, iw, tubeBot - top);
        // meniscus
        const conc = Math.cos(L.th * Math.PI / 180) * iw * .45;
        ctx.fillStyle = P.dark ? '#0e1116' : '#f3f5f8'; ctx.beginPath(); ctx.moveTo(x - iw / 2, top - Math.max(0, -conc)); ctx.quadraticCurveTo(x, top + conc * 1.4, x + iw / 2, top - Math.max(0, -conc)); ctx.lineTo(x + iw / 2, top - Math.abs(conc) - 2); ctx.lineTo(x - iw / 2, top - Math.abs(conc) - 2); ctx.closePath();
        if (L.th < 90) ctx.fill(); else { ctx.fillStyle = `rgba(${cr},${cg},${cb},.9)`; ctx.beginPath(); ctx.moveTo(x - iw / 2, top); ctx.quadraticCurveTo(x, top + conc * 1.4, x + iw / 2, top); ctx.fill(); }
      }
      ctx.strokeStyle = on ? P.accent : (P.dark ? 'rgba(220,235,255,.55)' : 'rgba(40,60,90,.5)'); ctx.lineWidth = on ? 2.4 : 1.4;
      ctx.strokeRect(x - iw / 2 - 2, tubeTop, iw + 4, tubeBot - tubeTop);
      text(ctx, r.toFixed(3), x, tubeTop - 24, { size: 9, color: on ? P.accent : P.muted });
    });
    // surface line + h bracket on selected
    ctx.setLineDash([5, 4]); ctx.strokeStyle = P.muted; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx - 30, ys); ctx.lineTo(bx + bw + 10, ys); ctx.stroke(); ctx.setLineDash([]);
    if (s.d >= 1) {
      const x = bx + 40 + sel * gap + 14 + RADII[sel] * 55, top = ys - s.h[sel] * sc;
      ctx.strokeStyle = P.accent; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, ys); ctx.lineTo(x + 6, ys); ctx.lineTo(x + 6, top); ctx.lineTo(x, top); ctx.stroke();
      text(ctx, `h = ${fmt(s.h[sel], 2)}`, x + 10, (ys + top) / 2, { size: 11, color: P.accent, align: 'left' });
    }
    ruler(ctx, bx - 16, ys - 6 * sc, ys + 1 * sc, 6, -1, { side: -1, major: 1, minor: .1 });
    // loupe: meniscus forces + molecules
    if (v.w > 620) {
      const lx = v.w * .8, ly = v.h * .36, R = Math.min(120, v.w * .14);
      ctx.save(); ctx.beginPath(); ctx.arc(lx, ly, R, 0, 7); ctx.fillStyle = P.dark ? 'rgba(12,14,18,.88)' : 'rgba(255,255,255,.92)'; ctx.fill(); ctx.strokeStyle = P.line; ctx.lineWidth = 2; ctx.stroke(); ctx.clip();
      const ww = R * 1.1, wy = ly + 6, conc = Math.cos(L.th * Math.PI / 180) * R * .45;
      ctx.fillStyle = `rgba(${cr},${cg},${cb},.5)`; ctx.beginPath(); ctx.moveTo(lx - ww / 2, wy - conc); ctx.quadraticCurveTo(lx, wy + conc, lx + ww / 2, wy - conc); ctx.lineTo(lx + ww / 2, ly + R); ctx.lineTo(lx - ww / 2, ly + R); ctx.fill();
      ctx.fillStyle = P.dark ? 'rgba(200,215,235,.3)' : 'rgba(60,80,110,.25)'; ctx.fillRect(lx - ww / 2 - 12, ly - R, 12, R * 2); ctx.fillRect(lx + ww / 2, ly - R, 12, R * 2);
      for (let k = 0; k < 14; k++) { const mx = lx - ww / 2 + 8 + (k % 7) * (ww - 16) / 6, my = wy + 18 + Math.floor(k / 7) * 18 + Math.sin(v.t * 3 + k) * 1.5; ctx.fillStyle = `rgba(${cr},${cg},${cb},.95)`; ctx.beginPath(); ctx.arc(mx, my, 4, 0, 7); ctx.fill(); }
      ctx.restore();
      if (v.forces) {
        const th = L.th * Math.PI / 180, ex = lx - ww / 2, ey = wy - conc, len = R * .45;
        arrow(ctx, ex, ey, ex + Math.sin(th) * len * .6, ey - Math.cos(th) * len, P.d2, 'γ');
        arrow(ctx, lx + ww / 2, ey, lx + ww / 2 - Math.sin(th) * len * .6, ey - Math.cos(th) * len, P.d2, '');
        arrow(ctx, lx, wy + 30, lx, wy + 30 + len * .8 * Math.sign(Math.cos(th) || 1), P.d4, 'mg');
      }
      text(ctx, L.th < 90 ? 'التلاصق أقوى من التماسك → السطح مقعّر والسائل يطلع' : 'التماسك أقوى → السطح محدّب والسائل ينزل', lx, ly + R + 16, { size: 11, color: P.muted, font: 'IBM Plex Sans Arabic' });
      text(ctx, `θ = ${L.th}°`, lx - R + 30, ly - R + 18, { size: 11, color: P.text });
    }
  },
  async demo(L) {
    await L.set('liq', 'water'); await L.set('ri', 0);
    await L.say('بنضّف الأنابيب الشعرية كويس — أي دهون بتغيّر زاوية التلامس.', 0); await L.wait(1.5);
    await L.say('بنغمس الأنابيب في المية: كل ما الأنبوبة أرفع المية بتطلع أعلى.', 1); L.act('dip');
    await L.waitFor(s => this.settled(s), 30); await L.say('بنقيس الارتفاع $h$ فوق سطح المية بالميكروسكوب المتحرك.', 2); L.record(); await L.wait(1);
    for (let i = 1; i < RADII.length; i++) {
      await L.say(`الأنبوبة اللي نصف قطرها <b>${RADII[i]} cm</b>.`, 3); await L.set('ri', i, .3);
      await L.waitFor(s => this.settled(s), 30); L.record(); await L.wait(.6);
    }
    await L.say('نرسم $h$ مقابل $1/r$ — الميل $= \\dfrac{2\\gamma}{\\rho g}$.', 4); await L.pause(2600);
  },
  analysis: {
    fields: [{ id: 'rho', label: 'كثافة السائل ρ (g/cm³)', value: 1, step: .001 }, { id: 'g', label: 'g (cm/s²)', value: 980, step: 1 }, { id: 'th', label: 'زاوية التلامس θ (°)', value: 0, step: 1 }, { id: 'gTh', label: 'γ المرجعي (dyne/cm)', value: 72, step: .1 }],
    cols: ['r (cm)', 'h (cm)'], derived: ['1/r (cm⁻¹)', 'γ = ρghr/2cosθ (dyne/cm)'], minRows: 1,
    sample() { return [[0.025, 5.85], [0.035, 4.22], [0.05, 2.92], [0.075, 1.98], [0.1, 1.46]]; },
    compute(f, rows) {
      const c = Math.cos(f.th * Math.PI / 180), derived = [], pts = [], gs = [];
      rows.forEach(([r, h]) => { const gm = f.rho * f.g * h * r / (2 * c); derived.push([fmt(1 / r, 2), fmt(gm, 2)]); if (isFinite(gm)) { gs.push(gm); pts.push({ x: 1 / r, y: h }); } });
      const out = { derived, summary: [], charts: [] };
      if (!gs.length) { out.need = 'سجّل قراءة واحدة على الأقل'; return out; }
      let val = mean(gs), label = 'التوتر السطحي γ (متوسط)';
      if (pts.length >= 2) {
        const fit = linreg(pts, true); val = fit.m * f.rho * f.g / (2 * c); label = 'التوتر السطحي γ (من الجراف)';
        out.summary.push(['الميل h·r', sig(fit.m, 4) + ' cm²'], ['متوسط γ من الجدول', fmt(mean(gs), 2)], ['R²', fmt(fit.r2, 4)]);
        out.charts.push({ title: 'h مقابل 1/r — خط مستقيم', series: [{ pts, fit }], xlabel: '1/r (cm⁻¹)', ylabel: 'h (cm)', zero: true, note: 'γ = ρg × الميل / (2cosθ)' });
      }
      out.summary.unshift(['γ بالـ SI', fmt(val / 1000, 4) + ' N/m', 'hl']);
      out.result = { label, value: val, unit: 'dyne/cm', theo: f.gTh > 0 ? f.gTh : undefined, dp: 2 };
      out.insight = 'القانون بيفترض θ = 0 (مية على زجاج نضيف). أي دهون على الزجاج بتكبّر θ وتقلّل h، فـ γ تطلع أقل. وγ بتقل كمان مع ارتفاع الحرارة.';
      return out;
    }
  },
  thumb(ctx, w, hh, t, P) {
    const ys = hh - 34; ctx.fillStyle = 'rgba(110,180,255,.3)'; ctx.fillRect(14, ys, w - 28, hh - ys - 8);
    [.025, .05, .1].forEach((r, i) => { const x = w / 2 + (i - 1) * 40, iw = 4 + r * 90, hgt = Math.min(1, t * .4 % 3) * 1.46 / r * 6; ctx.fillStyle = 'rgba(110,180,255,.7)'; ctx.fillRect(x - iw / 2, ys - hgt, iw, hgt + 14); ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.strokeRect(x - iw / 2 - 1, 10, iw + 2, ys + 14 - 10); });
  }
};
