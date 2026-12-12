/* ============================================================
   tools2.js — extra toolbox cards:
   graph plotter · fit-the-line challenge · error propagation ·
   significant figures · physical constants
   ============================================================ */
import { ic } from './icons.js';
import { $, $$, h, store, fmt, sig, linreg, chartSVG, renderMath, download, toast, fitCanvas, palette, clamp } from './lib.js';
import { sfx, haptic, confetti } from './sfx.js';
import { track } from './progress.js';

const CONSTS = [
  ['g', 'عجلة الجاذبية (مصر تقريباً)', '9.79 m/s² = 979 cm/s²', '9.79'], ['g₀', 'عجلة الجاذبية القياسية', '9.80665 m/s²', '9.80665'],
  ['c', 'سرعة الضوء', '2.998 × 10⁸ m/s', '2.998e8'], ['v (هوا 20°C)', 'سرعة الصوت في الهوا', '343 m/s', '343'],
  ['ρ مية', 'كثافة المية (4°C)', '1.000 g/cm³', '1'], ['ρ جلسرين', 'كثافة الجلسرين', '1.26 g/cm³', '1.26'], ['ρ زئبق', 'كثافة الزئبق', '13.53 g/cm³', '13.53'], ['ρ حديد/صلب', 'كثافة الصلب', '7.8 g/cm³', '7.8'],
  ['C مية', 'الحرارة النوعية للمية', '1 cal/g·°C = 4186 J/kg·K', '1'], ['C نحاس', 'الحرارة النوعية للنحاس', '0.092 cal/g·°C', '0.092'], ['C ألومنيوم', 'الحرارة النوعية للألومنيوم', '0.215 cal/g·°C', '0.215'],
  ['γ مية', 'التوتر السطحي للمية (20°C)', '72.8 dyne/cm', '72.8'], ['η جلسرين', 'لزوجة الجلسرين (20°C)', '14.1 P (≈ 9.5 P عند 25°C تقريباً)', '14.1'],
  ['L انصهار جليد', 'الحرارة الكامنة لانصهار الجليد', '80 cal/g', '80'], ['1 cal', 'السعر', '4.186 J', '4.186'], ['1 N', 'نيوتن', '10⁵ dyne', '1e5'], ['1 Pa·s', 'باسكال ثانية', '10 poise', '10']
];

/* error-propagation templates: f(vars) and the list of variables with their power (for products) */
const PROP = {
  pendulum: { name: 'البندول: g = 4π²L/T²', vars: [['L', 'L (cm)', 100, .1, 1], ['T', 'T (s)', 2.006, .01, -2]], f: v => 4 * Math.PI ** 2 * v.L / v.T ** 2, unit: 'cm/s²' },
  hooke: { name: 'هوك: k = mg/Δx', vars: [['m', 'm (g)', 400, .5, 1], ['x', 'Δx (cm)', 15.7, .1, -1]], f: v => v.m * 980 / v.x, unit: 'dyne/cm' },
  viscosity: { name: 'اللزوجة: η = 2r²(ρ₂−ρ₁)g t / 9s', vars: [['r', 'r (cm)', .15, .001, 2], ['t', 't (s)', 11.9, .1, 1], ['s', 's (cm)', 40, .1, -1]], f: v => 2 * v.r ** 2 * (7.8 - 1.26) * 980 * v.t / (9 * v.s), unit: 'P' },
  surface: { name: 'التوتر السطحي: γ = ρghr/2', vars: [['h', 'h (cm)', 2.92, .02, 1], ['r', 'r (cm)', .05, .001, 1]], f: v => 980 * v.h * v.r / 2, unit: 'dyne/cm' },
  sound: { name: 'الصوت: v = 4F(L + 0.3d)', vars: [['F', 'F (Hz)', 512, 1, 1], ['L', 'L (cm)', 16, .2, 1]], f: v => 4 * v.F * (v.L + .9) / 100, unit: 'm/s', note: 'L هنا مع تصحيح الطرف (d = 3 cm)، فالأُس التقريبي لـ L = 1.' }
};

export function renderMoreTools(root) {
  const wrap = h(`<div class="tools-grid more-tools">
    <div class="tool wide" data-reveal id="tPlot"><h2>${ic('chart')} راسم الجراف + أفضل خط</h2>
      <p class="muted">الصق نقطك (x y في كل سطر، أو x,y). مناسب لأي تجربة أو لقراءاتك من الورق.</p>
      <div class="plot-grid"><div><textarea id="plIn" rows="8">20 0.83\n40 1.62\n60 2.43\n80 3.22\n100 4.03</textarea>
        <div class="row2"><input id="plX" placeholder="اسم محور x" value="L (cm)"><input id="plY" placeholder="اسم محور y" value="T² (s²)"></div>
        <label class="ctl-tog sm"><span class="lbl">الخط يعدّي بنقطة الأصل</span><input type="checkbox" id="pl0"><i></i></label>
        <div class="sw-btns"><button class="btn sm" id="plSvg">⬇ SVG</button><button class="btn sm" id="plPng">⬇ PNG</button></div></div>
        <div><div id="plChart"></div><div class="summary" id="plOut"></div></div></div></div>
    <div class="tool" data-reveal id="tFit"><h2>${ic('target')} تحدّي: ارسم أفضل خط بإيدك</h2>
      <p class="muted">اسحب طرفي الخط عشان يعدّي بين النقط بأحسن شكل، وبعدين قارن بالـ least squares.</p>
      <canvas id="fitCv" class="fit-cv"></canvas>
      <div class="sw-btns"><button class="btn primary" id="fitCheck">قارن ✓</button><button class="btn" id="fitNew">نقط جديدة</button></div><div class="fit-res" id="fitRes"></div></div>
    <div class="tool" data-reveal id="tProp"><h2>± حاسبة انتشار الخطأ</h2>
      <select id="ppT">${Object.entries(PROP).map(([k, p]) => `<option value="${k}">${p.name}</option>`).join('')}</select>
      <div id="ppVars"></div><div class="big-out" id="ppOut"></div><div id="ppBars"></div>
      <p class="muted sm">الخطأ النسبي للنتيجة = الجذر التربيعي لمجموع (الأُس × الخطأ النسبي لكل متغير)². الأعمدة بتوريك مين أكتر حاجة بتأثر — حسّن قياسها.</p></div>
    <div class="tool" data-reveal id="tSig"><h2>${ic('hash')} الأرقام المعنوية والتقريب</h2>
      <div class="row2"><input id="sgIn" value="0.0045060" inputmode="decimal"><input id="sgN" type="text" inputmode="decimal" autocomplete="off" min="1" max="10" value="3"></div>
      <div class="summary" id="sgOut"></div></div>
    <div class="tool wide" data-reveal id="tConst"><h2>${ic('ruler')} ثوابت فيزيائية <small class="muted">(اضغط للنسخ)</small></h2>
      <div class="consts">${CONSTS.map(([s, n, v, raw]) => `<button class="const" data-copy="${raw}" data-sfx="pop"><b>${s}</b><span>${n}</span><em class="ltr">${v}</em></button>`).join('')}</div></div>
  </div>`);
  root.append(wrap);
  plotter(wrap); fitGame(wrap); propagation(wrap); sigfigs(wrap);
  wrap.addEventListener('click', async e => { const c = e.target.closest('[data-copy]'); if (!c) return; try { await navigator.clipboard.writeText(c.dataset.copy); toast(`اتنسخ: ${c.dataset.copy}`, 'ok'); } catch (_) { toast(c.dataset.copy); } c.classList.remove('copied'); void c.offsetWidth; c.classList.add('copied'); track('tool', { id: 'const' }); });
  requestAnimationFrame(() => $$('[data-reveal]', wrap).forEach(x => x.classList.add('in')));
}

function parsePts(txt) { return txt.split(/\n+/).map(l => l.trim().split(/[\s,;،\t]+/).map(Number)).filter(a => a.length >= 2 && isFinite(a[0]) && isFinite(a[1])).map(([x, y]) => ({ x, y })); }

function plotter(w) {
  const draw = () => {
    const pts = parsePts($('#plIn', w).value), o = $('#plOut', w), c = $('#plChart', w);
    if (pts.length < 2) { c.innerHTML = '<p class="muted">محتاج نقطتين على الأقل.</p>'; o.innerHTML = ''; return; }
    const fit = linreg(pts, $('#pl0', w).checked);
    c.innerHTML = chartSVG({ series: [{ pts, fit }], xlabel: $('#plX', w).value, ylabel: $('#plY', w).value });
    o.innerHTML = [['المعادلة', `y = ${sig(fit.m, 5)} x ${fit.b >= 0 ? '+' : '−'} ${sig(Math.abs(fit.b), 4)}`, 'hl'], ['الميل', sig(fit.m, 5) + (fit.sm ? ` ± ${sig(fit.sm, 2)}` : '')], ['الجزء المقطوع', sig(fit.b, 4)], ['R²', fmt(fit.r2, 5)], ['عدد النقط', pts.length]].map(([k, v, cls]) => `<div class="kv ${cls || ''}"><span>${k}</span><b class="ltr">${v}</b></div>`).join('');
  };
  ['#plIn', '#plX', '#plY', '#pl0'].forEach(s => $(s, w).addEventListener('input', () => { draw(); track('tool', { id: 'plot' }); }));
  draw();
  $('#plSvg', w).onclick = () => { const s = $('#plChart svg', w); if (s) download('graph.svg', new XMLSerializer().serializeToString(inlineStyles(s)), 'image/svg+xml'); };
  $('#plPng', w).onclick = () => svgToPng($('#plChart svg', w));
}
function inlineStyles(svg) {
  const c = svg.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const cs = getComputedStyle(document.documentElement); let txt = new XMLSerializer().serializeToString(c);
  txt = txt.replace(/var\((--[a-z0-9-]+)\)/g, (_, v) => cs.getPropertyValue(v).trim() || '#888');
  const out = new DOMParser().parseFromString(txt, 'image/svg+xml').documentElement;
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); bg.setAttribute('width', '100%'); bg.setAttribute('height', '100%'); bg.setAttribute('fill', cs.getPropertyValue('--panel').trim()); out.prepend(bg);
  out.style.fontFamily = 'sans-serif'; return out;
}
function svgToPng(svg) {
  if (!svg) return; const s = inlineStyles(svg), vb = svg.viewBox.baseVal, W = (vb?.width || 600) * 2, H = (vb?.height || 360) * 2;
  s.setAttribute('width', W); s.setAttribute('height', H);
  const img = new Image(), url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)], { type: 'image/svg+xml' }));
  img.onload = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').drawImage(img, 0, 0); URL.revokeObjectURL(url); cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'graph.png'; a.click(); }); toast('اتنزل الجراف PNG'); };
  img.src = url;
}

function fitGame(w) {
  const cv = $('#fitCv', w); let pts = [], line, drag = null, revealed = false, best = null;
  const gen = () => { const m = .4 + Math.random() * 1.2, b = Math.random() * 2; pts = Array.from({ length: 9 }, (_, i) => { const x = .6 + i * 1.1; return { x, y: m * x + b + (Math.random() - .5) * 1.6 }; }); line = [{ x: 0, y: 5 }, { x: 10, y: 5 }]; revealed = false; best = linreg(pts); $('#fitRes', w).innerHTML = ''; };
  const X = (x, W) => 30 + x / 10 * (W - 44), Y = (y, H) => H - 24 - y / 15 * (H - 40), iX = (px, W) => (px - 30) / (W - 44) * 10, iY = (py, H) => (H - 24 - py) / (H - 40) * 15;
  const draw = () => {
    if (!cv.isConnected) return; const { ctx, w: W, h: H } = fitCanvas(cv), P = palette(); ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = P.line; ctx.lineWidth = 1; for (let i = 0; i <= 10; i++) { ctx.beginPath(); ctx.moveTo(X(i, W), 10); ctx.lineTo(X(i, W), H - 24); ctx.stroke(); }
    for (let j = 0; j <= 15; j += 3) { ctx.beginPath(); ctx.moveTo(30, Y(j, H)); ctx.lineTo(W - 14, Y(j, H)); ctx.stroke(); }
    if (revealed) { ctx.setLineDash([6, 5]); ctx.strokeStyle = P.d3; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(0, W), Y(best.b, H)); ctx.lineTo(X(10, W), Y(best.m * 10 + best.b, H)); ctx.stroke(); ctx.setLineDash([]); }
    ctx.strokeStyle = P.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(line[0].x, W), Y(line[0].y, H)); ctx.lineTo(X(line[1].x, W), Y(line[1].y, H)); ctx.stroke();
    line.forEach(p => { ctx.fillStyle = P.accent; ctx.beginPath(); ctx.arc(X(p.x, W), Y(p.y, H), 9, 0, 7); ctx.fill(); ctx.fillStyle = P.bg; ctx.beginPath(); ctx.arc(X(p.x, W), Y(p.y, H), 3.5, 0, 7); ctx.fill(); });
    pts.forEach(p => { ctx.fillStyle = P.d1; ctx.beginPath(); ctx.arc(X(p.x, W), Y(p.y, H), 5, 0, 7); ctx.fill(); });
    requestAnimationFrame(draw);
  };
  cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; drag = line.findIndex(p => Math.hypot(X(p.x, r.width) - mx, Y(p.y, r.height) - my) < 24); if (drag < 0) drag = null; else { cv.setPointerCapture(e.pointerId); sfx('pop'); } });
  cv.addEventListener('pointermove', e => { if (drag === null) return; const r = cv.getBoundingClientRect(); line[drag].y = clamp(iY(e.clientY - r.top, r.height), -2, 17); line[drag].x = drag ? 10 : 0; });
  cv.addEventListener('pointerup', () => drag = null);
  $('#fitCheck', w).onclick = () => {
    const m = (line[1].y - line[0].y) / 10, b = line[0].y, ssr = l => pts.reduce((a, p) => a + (p.y - (l.m * p.x + l.b)) ** 2, 0);
    const ratio = ssr(best) / ssr({ m, b }), score = Math.round(clamp(ratio, 0, 1) * 100); revealed = true;
    $('#fitRes', w).innerHTML = `<b>${score}%</b> دقة · ميلك ${sig(m, 3)} · الأفضل ${sig(best.m, 3)} <small>(الخط المتقطع الأخضر = least squares)</small>`;
    sfx(score >= 85 ? 'success' : score >= 60 ? 'right' : 'wrong'); haptic(score >= 85 ? 'achieve' : 'tap'); if (score >= 90) confetti({ n: 100 }); track('tool', { id: 'fit' });
  };
  $('#fitNew', w).onclick = () => gen();
  gen(); draw();
}

function propagation(w) {
  const sel = $('#ppT', w), box = $('#ppVars', w);
  const build = () => { const p = PROP[sel.value]; box.innerHTML = p.vars.map(([id, l, v, dv]) => `<div class="pp-row"><span>${l}</span><input type="text" inputmode="decimal" autocomplete="off" data-v="${id}" value="${v}"><b>±</b><input type="text" inputmode="decimal" autocomplete="off" data-d="${id}" value="${dv}"></div>`).join('') + (p.note ? `<p class="muted sm">${p.note}</p>` : ''); calc(); };
  const calc = (user) => {
    const p = PROP[sel.value], v = {}, d = {}; $$('[data-v]', box).forEach(i => v[i.dataset.v] = +i.value); $$('[data-d]', box).forEach(i => d[i.dataset.d] = +i.value);
    const val = p.f(v), parts = p.vars.map(([id, l, , , pw]) => [l, Math.abs(pw) * Math.abs(d[id] / v[id])]), rel = Math.sqrt(parts.reduce((a, [, x]) => a + x * x, 0)), mx = Math.max(...parts.map(x => x[1] ** 2)) || 1;
    $('#ppOut', w).innerHTML = `<span class="ltr">${sig(val, 5)} ± ${sig(val * rel, 2)} ${p.unit}</span><small>(${fmt(rel * 100, 2)}%)</small>`;
    $('#ppBars', w).innerHTML = parts.map(([l, x]) => `<div class="pp-bar"><span>${l}</span><i style="--w:${x * x / mx * 100}%"></i><b>${fmt(x * 100, 2)}%</b></div>`).join('');
    if (user === true) track('tool', { id: 'prop' });
  };
  sel.onchange = build; box.addEventListener('input', () => calc(true)); build();
}

function sigfigs(w) {
  const go = (user) => {
    const s = $('#sgIn', w).value.trim(), n = clamp(+$('#sgN', w).value || 1, 1, 12), x = +s;
    if (!s || !isFinite(x)) { $('#sgOut', w).innerHTML = ''; return; }
    const m = s.replace(/^[-+]/, '').toLowerCase().split('e')[0]; let digits;
    if (m.includes('.')) digits = m.replace('.', '').replace(/^0+/, '').length; else digits = m.replace(/^0+/, '').replace(/0+$/, '').length || 1;
    const r = x === 0 ? 0 : +x.toPrecision(n);
    $('#sgOut', w).innerHTML = [['عدد الأرقام المعنوية', digits, 'hl'], [`مقرّب لـ ${n} أرقام`, r.toPrecision(n)], ['الصيغة العلمية', x.toExponential(Math.max(0, n - 1))], ['مقرّب لعشريتين', x.toFixed(2)]].map(([k, v, c]) => `<div class="kv ${c || ''}"><span>${k}</span><b class="ltr">${v}</b></div>`).join('');
    if (user === true) track('tool', { id: 'sig' });
  };
  $('#sgIn', w).oninput = () => go(true); $('#sgN', w).oninput = () => go(true); go();
}
