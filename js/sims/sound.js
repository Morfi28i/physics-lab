/* Experiment 8 — Speed of sound with a closed resonance tube.
   Resonance when L + e = nλ/4 (n odd), true end correction e ≈ 0.3d (0.6r). v = 331.3 + 0.606·T m/s.
   A WebAudio tone at the fork frequency gets louder near resonance (Lorentzian response). */
import { text, gauss, fmt, sig, mean, linreg, clamp, lerp, roundRect, audio, store } from '../lib.js';

const FORKS = [256, 288, 320, 341.3, 384, 426.7, 480, 512], TUBE = 100, WID = 0.55;
const vAir = T => 331.3 + 0.606 * T;
const amp = (P, L) => { const lam = vAir(+P.T) * 100 / +P.F, Le = +L + 0.3 * +P.d; let a = 0; for (const n of [1, 3, 5]) a = Math.max(a, 1 / (1 + ((Le - n * lam / 4) / WID) ** 2)); return a; };

export default {
  speeds: [1], defaultSpeed: 1, maxDt: 1 / 60, sound: true,
  recordHint: 'اخبط الشوكة، وحرّك مستوى المية (أو اسحبه بإيدك) لحد ما الصوت يبقى أعلى ما يمكن، وسجّل L.',
  controls: [
    { id: 'F', type: 'select', label: 'الشوكة الرنانة F', value: 512, options: FORKS.map(f => [f, `${f} Hz`]) },
    { id: 'L', type: 'range', label: 'طول عمود الهوا L', min: 3, max: 90, step: 0.1, value: 10, unit: 'cm', fmt: x => (+x).toFixed(1) },
    { id: 'd', type: 'range', label: 'قطر الأنبوبة d', min: 2, max: 5, step: 0.1, value: 3, unit: 'cm', fmt: x => (+x).toFixed(1) },
    { id: 'T', type: 'range', label: 'حرارة الأوضة', min: 10, max: 40, step: 1, value: 25, unit: '°C' }
  ],
  actions: [
    { id: 'strike', label: 'اخبط الشوكة', icon: '🔔', primary: true },
    { id: 'clearscan', label: 'امسح منحنى الصوت', icon: '↺' }
  ],
  syncFields: P => ({ d: +P.d, T: +P.T }),
  init({ P }) { return { P, env: 0, tt: 0, scan: new Map(), node: null, lastA: 0, ph: 0 }; },
  stopTone(s) { if (s.node) { try { const A = audio(); s.node.g.gain.setTargetAtTime(0, A.currentTime, .05); s.node.o.stop(A.currentTime + .3); } catch (_) {} s.node = null; } },
  onMute(s, m) { if (m) this.stopTone(s); },
  dispose(s) { this.stopTone(s); },  // called by lab.js on reset / mode switch / leaving the page
  onParam(s, id) { if (id === 'F' || id === 'd' || id === 'T') { s.scan.clear(); if (id === 'F') this.stopTone(s), s.env = 0; } },
  onAction(s, id) {
    if (id === 'clearscan') { s.scan.clear(); return; }
    if (id !== 'strike') return;
    s.env = 1; this.stopTone(s);
    const A = audio(); if (!A || store.get('mute', false)) return;
    const o = A.createOscillator(), o2 = A.createOscillator(), g = A.createGain(), g2 = A.createGain();
    o.type = 'sine'; o.frequency.value = +s.P.F; o2.type = 'sine'; o2.frequency.value = +s.P.F * 2; g2.gain.value = .06;
    g.gain.value = 0; o.connect(g); o2.connect(g2).connect(g); g.connect(A.destination); o.start(); o2.start(); o.stop(A.currentTime + 6); o2.stop(A.currentTime + 6);
    s.node = { o, g };
  },
  clock: s => s.tt,
  step(s, dt) {
    s.tt += dt; s.env *= Math.exp(-dt / 1.6); s.ph += dt;
    const a = amp(s.P, s.P.L); s.lastA = a;
    if (s.env > .05) s.scan.set(Math.round(+s.P.L * 2) / 2, Math.max(s.scan.get(Math.round(+s.P.L * 2) / 2) || 0, a));
    if (s.node) { const A = audio(); if (A) s.node.g.gain.setTargetAtTime(s.env * (.012 + .22 * a), A.currentTime, .04); if (s.env < .01) this.stopTone(s); }
  },
  pointer: {
    geo: null,
    hover(s, p) { const g = this.geo; return g && Math.abs(p.x - g.x) < 60 && Math.abs(p.y - g.wy) < 22; },
    down(s, p) { return this.hover(s, p); },
    move(s, p, lab) { const g = this.geo; if (!g) return; lab.setParam('L', clamp(Math.round((p.y - g.top) / g.sc * 10) / 10, 3, 90)); },
    up() {}
  },
  canRecord: s => s.lastA > .02,
  record(s) {
    if (s.lastA < .5) return { error: 'مفيش رنين واضح هنا — دوّر على أعلى صوت الأول' };
    return { row: [+s.P.F, Math.round((+s.P.L + gauss(.12)) * 10) / 10], msg: `L = ${(+s.P.L).toFixed(1)} cm` };
  },
  hud(s) {
    const lam = vAir(+s.P.T) * 100 / +s.P.F;
    return [['F', s.P.F + ' Hz'], ['L', (+s.P.L).toFixed(1) + ' cm'], ['الصوت', Math.round(s.lastA * 100) + '%', s.lastA > .85 ? 'ok' : s.lastA > .3 ? 'live' : ''], ['λ/4', fmt(lam / 4, 1) + ' cm']];
  },
  draw(ctx, s, v) {
    const { P } = v, F = +s.P.F, L = +s.P.L, d = +s.P.d;
    const top = 80, bot = v.h - 30, sc = (bot - top) / TUBE, tx = v.w * .34, tw = 30 + d * 10, wy = top + L * sc;
    this.pointer.geo = { x: tx, wy, top, sc };
    // water column
    const wg = ctx.createLinearGradient(0, wy, 0, bot); wg.addColorStop(0, 'rgba(110,180,255,.75)'); wg.addColorStop(1, 'rgba(40,110,210,.75)');
    ctx.fillStyle = wg; ctx.fillRect(tx - tw / 2 + 2, wy, tw - 4, bot - wy);
    ctx.strokeStyle = 'rgba(200,230,255,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tx - tw / 2 + 2, wy); ctx.lineTo(tx + tw / 2 - 2, wy); ctx.stroke();
    // standing wave envelope + air "particles"
    const lam = vAir(+s.P.T) * 100 / F, k = 2 * Math.PI / lam, e = 0.3 * d, a = s.lastA * s.env;
    ctx.save(); ctx.beginPath(); ctx.rect(tx - tw / 2, top, tw, wy - top); ctx.clip();
    for (let row = 0; row * 7 < wy - top; row++) for (let col = 0; col < 4; col++) {
      const y0 = top + row * 7 + 3, dist = (wy - y0) / sc, u = Math.sin(k * dist) * a * 5 * Math.sin(s.ph * 12);
      ctx.fillStyle = P.dark ? 'rgba(220,230,255,.55)' : 'rgba(40,60,100,.45)'; ctx.fillRect(tx - tw / 2 + 5 + col * (tw - 10) / 3, y0 + u, 2, 2);
    }
    ctx.strokeStyle = P.accent; ctx.lineWidth = 2; ctx.globalAlpha = .35 + .65 * a;
    for (const sg of [1, -1]) { ctx.beginPath(); for (let y = top; y <= wy; y += 2) { const dist = (wy - y) / sc, xx = tx + sg * (Math.abs(Math.sin(k * dist)) * (tw / 2 - 4) * Math.max(.15, a)); y === top ? ctx.moveTo(xx, y) : ctx.lineTo(xx, y); } ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = 1;
    // glass tube
    ctx.strokeStyle = P.dark ? 'rgba(220,235,255,.6)' : 'rgba(40,60,90,.5)'; ctx.lineWidth = 1.8; ctx.strokeRect(tx - tw / 2, top, tw, bot - top);
    ctx.globalAlpha = .15; ctx.fillStyle = '#fff'; ctx.fillRect(tx - tw / 2 + 4, top + 4, 3, bot - top - 8); ctx.globalAlpha = 1;
    // node / antinode labels
    text(ctx, 'N (عقدة)', tx + tw / 2 + 10, wy, { size: 10, color: P.d1, align: 'left', font: 'IBM Plex Sans Arabic' });
    ctx.setLineDash([3, 3]); ctx.strokeStyle = P.d2; ctx.beginPath(); ctx.moveTo(tx - tw / 2 - 10, top - e * sc); ctx.lineTo(tx + tw / 2 + 10, top - e * sc); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, v.w < 560 ? 'A (بطن) · e ≈ 0.3d' : 'A (بطن) فوق الفتحة بـ e ≈ 0.3d', tx - tw / 2 - 14, top - e * sc - 10, { size: 10, color: P.d2, align: 'right', font: 'IBM Plex Sans Arabic' });
    // L bracket
    const bx = tx - tw / 2 - 30; ctx.strokeStyle = P.text; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx + 6, top); ctx.lineTo(bx, top); ctx.lineTo(bx, wy); ctx.lineTo(bx + 6, wy); ctx.stroke();
    text(ctx, `L = ${L.toFixed(1)}`, bx - 6, (top + wy) / 2, { size: 11, color: P.text, align: 'right' });
    // drag handle
    roundRect(ctx, tx - 26, wy - 7, 52, 14, 7); ctx.fillStyle = P.dark ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.08)'; ctx.fill(); text(ctx, '⇅', tx, wy, { size: 11, color: P.text });
    // tuning fork over the mouth
    const fx = tx, fy = top - 22, vib = s.env * 4 * Math.sin(s.ph * 40);
    ctx.strokeStyle = P.dark ? '#c9d1db' : '#5b6672'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(fx - 9 - vib, fy - 50); ctx.lineTo(fx - 9 - vib * .6, fy - 6); ctx.quadraticCurveTo(fx, fy + 6, fx + 9 + vib * .6, fy - 6); ctx.lineTo(fx + 9 + vib, fy - 50); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx, fy + 2); ctx.lineTo(fx, fy + 6); ctx.stroke(); ctx.lineCap = 'butt';
    text(ctx, F + ' Hz', fx + 34, fy - 34, { size: 11, color: P.muted, align: 'left' });
    for (let i = 1; i <= 3; i++) { const r = ((s.ph * 1.5 + i / 3) % 1) * 40; ctx.strokeStyle = `rgba(255,200,120,${s.env * (1 - r / 40) * .6})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(fx, fy - 26, r + 12, -0.6, 0.6); ctx.stroke(); ctx.beginPath(); ctx.arc(fx, fy - 26, r + 12, Math.PI - .6, Math.PI + .6); ctx.stroke(); }
    // loudness meter + scan plot
    const mx = v.w * .6, my = 70, mw = Math.min(320, v.w * .34), mh = 150;
    if (v.w > 560) {
      ctx.fillStyle = P.dark ? 'rgba(8,10,14,.72)' : 'rgba(255,255,255,.85)'; roundRect(ctx, mx, my, mw, mh, 10); ctx.fill(); ctx.strokeStyle = P.line; ctx.stroke();
      const px = mx + 30, pw = mw - 44, py = my + 14, ph = mh - 40, X = l => px + (l - 3) / 87 * pw, Yp = q => py + ph - q * ph;
      ctx.fillStyle = P.accent;
      [...s.scan.entries()].forEach(([l, q]) => ctx.fillRect(X(l) - 1, Yp(q), 2.5, q * ph));
      ctx.strokeStyle = P.d1; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(L), py); ctx.lineTo(X(L), py + ph); ctx.stroke();
      text(ctx, 'شدة الصوت مقابل L (اللي جربته)', mx + mw / 2, my + mh - 10, { size: 10, color: P.muted, font: 'IBM Plex Sans Arabic' });
      text(ctx, '3', px, py + ph + 10, { size: 9, color: P.muted }); text(ctx, '90 cm', px + pw, py + ph + 10, { size: 9, color: P.muted, align: 'right' });
      // vertical meter
      const vx = mx + mw + 18, lv = a; ctx.fillStyle = P.line; roundRect(ctx, vx, my, 14, mh, 7); ctx.fill();
      const gm = ctx.createLinearGradient(0, my + mh, 0, my); gm.addColorStop(0, P.d2); gm.addColorStop(.7, P.accent); gm.addColorStop(1, P.d4);
      ctx.fillStyle = gm; roundRect(ctx, vx, my + mh * (1 - lv), 14, mh * lv, 7); ctx.fill();
      if (s.lastA > .9 && s.env > .1) text(ctx, 'رنين! 🔊', mx + mw / 2, my + mh + 22, { size: 14, color: P.d2, font: 'IBM Plex Sans Arabic' });
    }
  },
  async demo(L) {
    await L.set('d', 3); await L.set('T', 25); await L.set('F', 512); await L.set('L', 5);
    await L.say('بنملا الأنبوبة مية لحد قرب الفتحة (عمود الهوا قصير).', 0); await L.wait(1.2);
    await L.say('بنخبط الشوكة <b>512 Hz</b> برفق ونقربها من فتحة الأنبوبة.', 1); L.act('strike'); await L.wait(.6);
    await L.say('بننزّل مستوى المية بالراحة لحد ما نسمع <b>أعلى صوت</b> — ده أول رنين.', 2);
    const res = F => vAir(25) * 100 / F / 4 - 0.9;
    await L.set('L', res(512) + 4, 3.2); L.act('strike'); await L.set('L', res(512) - 1.5, 1.4); await L.set('L', +res(512).toFixed(1), .8); await L.wait(.6);
    await L.say('ده طول عمود الهوا $L$ عند الرنين: $L + e = \\lambda/4$.', 3); L.record(); await L.wait(1);
    for (const F of [480, 426.7, 384, 341.3, 320, 288, 256]) {
      await L.say(`نكرر بالشوكة <b>${F} Hz</b>.`, 4); await L.set('F', F); await L.set('L', res(F) - 3, .6); L.act('strike');
      await L.set('L', +res(F).toFixed(1), 1.3); await L.wait(.4); L.record(); await L.wait(.4);
    }
    await L.say('نرسم $L$ مقابل $1/F$: الميل $= v/4$، والجزء المقطوع $= -e$.', 5); await L.pause(2600);
  },
  analysis: {
    fields: [{ id: 'd', label: 'قطر الأنبوبة d (cm)', value: 3, step: .1 }, { id: 'k', label: 'تصحيح الطرف e = k·d (المذكرة 0.6، العلمي ≈ 0.3)', value: 0.3, step: .05 }, { id: 'T', label: 'حرارة الأوضة (°C)', value: 25, step: 1 }],
    cols: ['F (Hz)', 'L (cm)'], derived: ['1/F (ms)', 'λ = 4(L + kd) (cm)', 'v = λF (m/s)'], minRows: 1,
    sample() { return [[512, 16.0], [480, 17.1], [426.7, 19.4], [384, 21.6], [341.3, 24.5], [320, 26.2], [288, 29.2], [256, 32.9]]; },
    compute(f, rows) {
      const derived = [], vs = [], pts = [];
      rows.forEach(([F, L]) => { const lam = 4 * (L + f.k * f.d), v = lam * F / 100; derived.push([fmt(1000 / F, 3), fmt(lam, 2), fmt(v, 1)]); if (isFinite(v) && F > 0) { vs.push(v); pts.push({ x: 1 / F, y: L }); } });
      const out = { derived, summary: [], charts: [] };
      if (!vs.length) { out.need = 'سجّل قراءة واحدة على الأقل'; return out; }
      const theo = vAir(f.T);
      out.result = { label: 'سرعة الصوت v (متوسط)', value: mean(vs), unit: 'm/s', theo, dp: 1 };
      out.summary.push(['v النظرية عند ' + f.T + '°C', fmt(theo, 1) + ' m/s', 'hl']);
      if (pts.length >= 2) {
        const fit = linreg(pts), vg = fit.m * 4 / 100, e = -fit.b;
        out.summary.push(['v من ميل الجراف', fmt(vg, 1) + ' m/s'], ['تصحيح الطرف المقاس e', fmt(e, 2) + ' cm = ' + fmt(e / f.d, 2) + ' d'], ['R²', fmt(fit.r2, 4)]);
        out.charts.push({ title: 'L مقابل 1/F — خط مستقيم', series: [{ pts, fit }], xlabel: '1/F (s)', ylabel: 'L (cm)', note: 'الميل = v/4 والجزء المقطوع = −e' });
      }
      out.insight = 'المذكرة بتستخدم e = 0.6d، لكن القيمة العلمية حوالي 0.6r = 0.3d. جرب تغيّر k من 0.3 لـ 0.6 وشوف الفرق في v. والسرعة بتزيد حوالي 0.6 m/s لكل درجة حرارة.';
      return out;
    }
  },
  thumb(ctx, w, hh, t, P) {
    const cx = w / 2, top = 26, bot = hh - 8, wy = top + (bot - top) * .55;
    ctx.fillStyle = 'rgba(110,180,255,.6)'; ctx.fillRect(cx - 14, wy, 28, bot - wy);
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.strokeRect(cx - 15, top, 30, bot - top);
    ctx.strokeStyle = P.accent; ctx.lineWidth = 2; for (const sg of [1, -1]) { ctx.beginPath(); for (let y = top; y <= wy; y += 2) { const xx = cx + sg * Math.abs(Math.sin((wy - y) / (wy - top) * Math.PI / 2)) * 12 * (.6 + .4 * Math.sin(t * 6)); y === top ? ctx.moveTo(xx, y) : ctx.lineTo(xx, y); } ctx.stroke(); }
    const vib = 2 * Math.sin(t * 40); ctx.strokeStyle = '#c9d1db'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 6 - vib, 2); ctx.lineTo(cx - 6, 18); ctx.quadraticCurveTo(cx, 24, cx + 6, 18); ctx.lineTo(cx + 6 + vib, 2); ctx.stroke();
  }
};
