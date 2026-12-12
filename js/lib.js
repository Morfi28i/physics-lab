/* ============================================================
   lib.js — shared helpers: dom, storage, math, fitting, charts,
   animation utils, audio, toast.
   ============================================================ */

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = { out: t => 1 - Math.pow(1 - t, 3), inOut: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, back: t => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2) };
export const reduceMotion = () => { let m = 'auto'; try { m = JSON.parse(localStorage.getItem('pl:motion')) || 'auto'; } catch (_) {} return m === 'reduce' ? true : m === 'full' ? false : matchMedia('(prefers-reduced-motion: reduce)').matches; };

/* ---------- storage (never throws) ---------- */
export const store = {
  get(k, d) { try { const v = localStorage.getItem('pl:' + k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem('pl:' + k, JSON.stringify(v)); return true; } catch (_) { if (!store.warned) { store.warned = true; window.dispatchEvent(new CustomEvent('pl:storage-full')); } return false; } },
  del(k) { try { localStorage.removeItem('pl:' + k); } catch (_) {} },
  all() { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('pl:')) o[k.slice(3)] = JSON.parse(localStorage.getItem(k)); } } catch (_) {} return o; }
};

/* ---------- numbers ---------- */
/** Arabic-Indic / Persian digits and separators → ASCII, so «٢٫٥» and «2,5» both read as 2.5 */
export const latinDigits = v => String(v ?? '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0)
  .replace(/[٫,]/g, '.').replace(/[٬\s]/g, '').replace(/[−–]/g, '-');
export const num = v => { const n = parseFloat(latinDigits(v)); return isNaN(n) ? NaN : n; };
/** escape text before it goes into an HTML/SVG template */
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const fmt = (x, d = 3) => (x === null || x === undefined || !isFinite(x)) ? '—' : Number(x).toFixed(d);
export const sig = (x, s = 4) => { if (!isFinite(x)) return '—'; if (x === 0) return '0'; const d = Math.max(0, s - 1 - Math.floor(Math.log10(Math.abs(x)))); return Number(x).toFixed(Math.min(d, 12)); };
export const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
export const std = a => { if (a.length < 2) return NaN; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
export const pctErr = (theo, exp) => Math.abs(theo - exp) / Math.abs(theo) * 100;

/* gaussian noise — measurement realism */
export function gauss(sd = 1) { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
export const roundTo = (x, step) => Math.round(x / step) * step;

/* least squares; through0 forces the line through origin */
export function linreg(pts, through0 = false) {
  const p = pts.filter(q => isFinite(q.x) && isFinite(q.y));
  const n = p.length; if (n < 2) return null;
  if (through0) {
    const sxx = p.reduce((a, q) => a + q.x * q.x, 0), sxy = p.reduce((a, q) => a + q.x * q.y, 0);
    if (!sxx) return null; const m = sxy / sxx; return withR2(p, m, 0);
  }
  const sx = p.reduce((a, q) => a + q.x, 0), sy = p.reduce((a, q) => a + q.y, 0);
  const sxx = p.reduce((a, q) => a + q.x * q.x, 0), sxy = p.reduce((a, q) => a + q.x * q.y, 0);
  const den = n * sxx - sx * sx; if (Math.abs(den) < 1e-12) return null;
  const m = (n * sxy - sx * sy) / den, b = (sy - m * sx) / n;
  const fit = withR2(p, m, b);
  // standard error of slope
  if (n > 2) { const ssr = p.reduce((a, q) => a + (q.y - (m * q.x + b)) ** 2, 0); fit.sm = Math.sqrt(ssr / (n - 2) / (sxx - sx * sx / n)); }
  return fit;
}
function withR2(p, m, b) {
  const ym = mean(p.map(q => q.y));
  const sst = p.reduce((a, q) => a + (q.y - ym) ** 2, 0), ssr = p.reduce((a, q) => a + (q.y - (m * q.x + b)) ** 2, 0);
  return { m, b, r2: sst === 0 ? 1 : 1 - ssr / sst, n: p.length };
}

/* ---------- ticks ---------- */
export function niceTicks(min, max, count = 5) {
  if (!isFinite(min) || !isFinite(max)) return [0, 1];
  if (min === max) { const d = Math.abs(min) * .1 || 1; min -= d; max += d; }
  const raw = (max - min) / count, mag = Math.pow(10, Math.floor(Math.log10(raw))), nrm = raw / mag;
  const step = (nrm < 1.5 ? 1 : nrm < 3 ? 2 : nrm < 7 ? 5 : 10) * mag;
  const s = Math.floor(min / step) * step, e = Math.ceil(max / step) * step, t = [];
  for (let v = s; v <= e + step / 2; v += step) t.push(+v.toFixed(10));
  return t;
}
const tickFmt = v => Math.abs(v) >= 1e5 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(1) : String(+v.toFixed(4));

/* ---------- SVG chart (animated) ----------
   cfg: { series:[{pts:[{x,y,bad}], color, line, fit:{m,b}, label}], xlabel, ylabel, zero, hlines:[{y,label}], vlines:[{x,label}] } */
export function chartSVG(cfg) {
  const W = 520, H = 330, L = 62, R = 18, T = 20, B = 48;
  const all = cfg.series.flatMap(s => s.pts).filter(p => isFinite(p.x) && isFinite(p.y));
  if (all.length < 1) return `<div class="chart-empty"><span>📈</span>سجّل قراءتين على الأقل عشان يظهر الجراف</div>`;
  let xs = all.map(p => p.x), ys = all.map(p => p.y);
  if (cfg.zero) { xs.push(0); ys.push(0); }
  (cfg.hlines || []).forEach(l => isFinite(l.y) && ys.push(l.y));
  (cfg.vlines || []).forEach(l => isFinite(l.x) && xs.push(l.x));
  if (cfg.xmin !== undefined) xs.push(cfg.xmin); if (cfg.ymin !== undefined) ys.push(cfg.ymin);
  const xt = niceTicks(Math.min(...xs), Math.max(...xs)), yt = niceTicks(Math.min(...ys), Math.max(...ys));
  const x0 = xt[0], x1 = xt.at(-1), y0 = yt[0], y1 = yt.at(-1);
  const X = v => L + (v - x0) / (x1 - x0) * (W - L - R), Y = v => H - B - (v - y0) / (y1 - y0) * (H - T - B);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(cfg.title || (cfg.ylabel && cfg.xlabel ? `رسم ${cfg.ylabel} مقابل ${cfg.xlabel}` : 'رسم بياني'))}">`;
  s += `<defs><linearGradient id="gArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".18"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>`;
  yt.forEach(v => s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="tick" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${tickFmt(v)}</text>`);
  xt.forEach(v => s += `<line class="grid" y1="${T}" y2="${H - B}" x1="${X(v)}" x2="${X(v)}"/><text class="tick" x="${X(v)}" y="${H - B + 17}" text-anchor="middle">${tickFmt(v)}</text>`);
  s += `<line class="axis" x1="${L}" y1="${T}" x2="${L}" y2="${H - B}"/><line class="axis" x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}"/>`;
  (cfg.hlines || []).forEach(l => { if (isFinite(l.y)) s += `<line class="ref" x1="${L}" x2="${W - R}" y1="${Y(l.y)}" y2="${Y(l.y)}"/><text class="ref-t" x="${W - R - 4}" y="${Y(l.y) - 6}" text-anchor="end">${esc(l.label || '')}</text>`; });
  (cfg.vlines || []).forEach(l => { if (isFinite(l.x)) s += `<line class="ref" y1="${T}" y2="${H - B}" x1="${X(l.x)}" x2="${X(l.x)}"/><text class="ref-t" x="${X(l.x) + 4}" y="${T + 12}">${esc(l.label || '')}</text>`; });
  cfg.series.forEach((se, si) => {
    const pts = se.pts.filter(p => isFinite(p.x) && isFinite(p.y));
    const col = se.color || `var(--d${si + 1})`;
    if (se.fit) {
      const a = cfg.zero ? Math.max(x0, 0) : x0;
      const p1 = [X(a), Y(se.fit.m * a + se.fit.b)], p2 = [X(x1), Y(se.fit.m * x1 + se.fit.b)];
      s += `<line class="fit draw" x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" style="stroke:${se.fitColor || 'var(--accent)'}" pathLength="1"/>`;
    }
    if (se.line && pts.length > 1) {
      const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ');
      if (se.area) s += `<path d="${d} L${X(pts.at(-1).x)} ${H - B} L${X(pts[0].x)} ${H - B} Z" fill="url(#gArea)"/>`;
      s += `<path class="trace draw" d="${d}" style="stroke:${col}" pathLength="1"/>`;
    }
    pts.forEach((p, i) => s += `<circle class="pt${p.bad ? ' bad' : ''}" style="--i:${i};fill:${p.bad ? 'var(--muted)' : col}" cx="${X(p.x)}" cy="${Y(p.y)}" r="${se.line ? 3.4 : 5}"><title>(${sig(p.x)}, ${sig(p.y)})</title></circle>`);
  });
  s += `<text class="lab" x="${(L + W - R) / 2}" y="${H - 8}" text-anchor="middle">${esc(cfg.xlabel)}</text>`;
  s += `<text class="lab" transform="translate(16 ${(T + H - B) / 2}) rotate(-90)" text-anchor="middle">${esc(cfg.ylabel)}</text>`;
  return s + '</svg>';
}

/* ---------- canvas helpers ---------- */
export function fitCanvas(cv, maxDpr = 2) {
  const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, maxDpr);
  const w = Math.max(1, Math.round(r.width * dpr)), hh = Math.max(1, Math.round(r.height * dpr));
  if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: r.width, h: r.height, dpr };
}
export function cssVar(name, el = document.documentElement) { return getComputedStyle(el).getPropertyValue(name).trim(); }
export function palette() {
  const g = n => cssVar(n);
  return { bg: g('--bg'), panel: g('--panel'), text: g('--text'), muted: g('--muted'), line: g('--line'), accent: g('--accent'), d1: g('--d1'), d2: g('--d2'), d3: g('--d3'), d4: g('--d4'), glass: g('--glass'), metal: g('--metal'), dark: document.documentElement.dataset.theme !== 'light' };
}
export function roundRect(ctx, x, y, w, hh, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, hh, r) : ctx.rect(x, y, w, hh); }
export function arrow(ctx, x1, y1, x2, y2, color, label, lw = 2.2) {
  const a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1); if (len < 3) return;
  const hd = Math.min(10, len * .4);
  ctx.save(); ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * hd * .6, y2 - Math.sin(a) * hd * .6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - hd * Math.cos(a - .42), y2 - hd * Math.sin(a - .42)); ctx.lineTo(x2 - hd * Math.cos(a + .42), y2 - hd * Math.sin(a + .42)); ctx.closePath(); ctx.fill();
  if (label) { ctx.font = '600 12px "JetBrains Mono", monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(label, x2 + 8 * Math.sign(Math.cos(a) || 1) * (Math.abs(Math.cos(a)) > .3 ? 1 : 0) + (Math.abs(Math.cos(a)) <= .3 ? 8 : 0), y2 + (Math.abs(Math.cos(a)) > .3 ? -10 : 0)); }
  ctx.restore();
}
export function text(ctx, s, x, y, { size = 12, color, align = 'center', base = 'middle', weight = 600, font = 'JetBrains Mono' } = {}) {
  ctx.save(); ctx.font = `${weight} ${size}px "${font}", "IBM Plex Sans Arabic", monospace`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y); ctx.restore();
}
/* vertical ruler. y(v) maps value→px */
export function ruler(ctx, x, yTop, yBot, vTop, vBot, { major = 10, minor = 1, color, label = 'cm', side = 1, width = 26, bg } = {}) {
  ctx.save();
  ctx.fillStyle = bg || 'rgba(255,214,140,.92)'; roundRect(ctx, x - (side > 0 ? 0 : width), yTop - 6, width, yBot - yTop + 12, 3); ctx.fill();
  const Y = v => yTop + (v - vTop) / (vBot - vTop) * (yBot - yTop);
  const lo = Math.min(vTop, vBot), hi = Math.max(vTop, vBot);
  ctx.strokeStyle = color || '#3b2a10'; ctx.fillStyle = color || '#3b2a10'; ctx.lineWidth = 1;
  const pxPer = Math.abs((yBot - yTop) / (vBot - vTop));
  const mstep = pxPer * minor < 3 ? (pxPer * minor * 5 < 3 ? major : minor * 5) : minor;
  for (let v = Math.ceil(lo / mstep) * mstep; v <= hi + 1e-9; v += mstep) {
    const isM = Math.abs(v / major - Math.round(v / major)) < 1e-6, isH = Math.abs(v / (major / 2) - Math.round(v / (major / 2))) < 1e-6;
    const len = isM ? 12 : isH ? 8 : 4, y = Y(v);
    const xx = side > 0 ? x : x;
    ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx + side * len, y); ctx.stroke();
    if (isM) { ctx.font = '600 9px "JetBrains Mono"'; ctx.textAlign = side > 0 ? 'left' : 'right'; ctx.textBaseline = 'middle'; ctx.fillText(Math.round(v), xx + side * 14, y); }
  }
  ctx.restore();
  return Y;
}
/* thermometer: returns nothing; value in °C, range [lo,hi] */
export function thermometer(ctx, x, y, hgt, val, lo = 0, hi = 100, { color = '#ff4d5e', label = true, w = 12, P } = {}) {
  ctx.save();
  const bulbR = w * .9, top = y, bot = y + hgt;
  ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2;
  roundRect(ctx, x - w / 2, top, w, hgt, w / 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, bot + bulbR * .6, bulbR, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); ctx.stroke();
  const f = clamp((val - lo) / (hi - lo), 0, 1), colTop = bot - f * (hgt - w * .6);
  ctx.fillStyle = color; roundRect(ctx, x - w * .2, colTop, w * .4, bot - colTop + 4, 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '500 8px "JetBrains Mono"'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let v = lo; v <= hi; v += (hi - lo) / 10) { const yy = bot - (v - lo) / (hi - lo) * (hgt - w * .6); ctx.fillRect(x + w / 2 - 4, yy, 4, 1); }
  if (label) { const yy = colTop; ctx.fillStyle = P ? P.text : '#fff'; text(ctx, val.toFixed(1) + '°C', x + w + 6, yy, { size: 11, color: P ? P.text : '#fff', align: 'left' }); }
  ctx.restore();
}
/* little live plot inside a canvas */
export function miniPlot(ctx, x, y, w, hh, pts, { xmax, ymin, ymax, color = '#4cc9f0', P, xl = 't', yl = 'T', marks = [], hline } = {}) {
  ctx.save();
  ctx.fillStyle = P && !P.dark ? 'rgba(255,255,255,.85)' : 'rgba(8,10,14,.72)'; roundRect(ctx, x, y, w, hh, 10); ctx.fill();
  ctx.strokeStyle = P ? P.line : 'rgba(255,255,255,.1)'; ctx.stroke();
  const px = x + 30, py = y + 10, pw = w - 40, ph = hh - 30;
  const X = v => px + v / xmax * pw, Y = v => py + ph - (v - ymin) / (ymax - ymin) * ph;
  ctx.strokeStyle = P ? P.muted : '#888'; ctx.globalAlpha = .5; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke(); ctx.globalAlpha = 1;
  text(ctx, ymax.toFixed(0), px - 4, py + 4, { size: 9, color: P ? P.muted : '#999', align: 'right' });
  text(ctx, ymin.toFixed(0), px - 4, py + ph, { size: 9, color: P ? P.muted : '#999', align: 'right' });
  text(ctx, xl, px + pw, py + ph + 12, { size: 9, color: P ? P.muted : '#999', align: 'right' });
  text(ctx, yl, px + 2, py - 1, { size: 9, color: P ? P.muted : '#999', align: 'left', base: 'top' });
  if (hline !== undefined) { ctx.setLineDash([4, 4]); ctx.strokeStyle = P ? P.accent : '#fb5'; ctx.beginPath(); ctx.moveTo(px, Y(hline)); ctx.lineTo(px + pw, Y(hline)); ctx.stroke(); ctx.setLineDash([]); }
  if (pts.length > 1) {
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath();
    pts.forEach((p, i) => { const xx = X(Math.min(p.x, xmax)), yy = Y(clamp(p.y, ymin, ymax)); i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }); ctx.stroke();
    const l = pts.at(-1); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(X(Math.min(l.x, xmax)), Y(clamp(l.y, ymin, ymax)), 3.5, 0, 7); ctx.fill();
  }
  marks.forEach(m => { ctx.fillStyle = m.color || '#ff5d73'; ctx.beginPath(); ctx.arc(X(m.x), Y(m.y), 3, 0, 7); ctx.fill(); });
  ctx.restore();
}
/* particles (steam, splash, bubbles) */
export class Particles {
  constructor(max = 200) { this.p = []; this.max = max; }
  emit(o) { if (this.p.length < this.max) this.p.push({ life: 1, ...o }); }
  step(dt) { this.p = this.p.filter(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.g || 0) * dt; q.vx *= (1 - (q.drag || 0) * dt); q.life -= dt / (q.ttl || 1); return q.life > 0; }); }
  draw(ctx, fn) { this.p.forEach(q => fn(ctx, q)); }
}

/* ---------- UI micro helpers ---------- */
export function toast(msg, kind = '') {
  let t = $('#toast'); if (!t) { t = h('<div id="toast" role="status" aria-live="polite"></div>'); document.body.append(t); }
  const el = h(`<div class="toast ${kind}">${msg}</div>`); t.append(el);
  setTimeout(() => el.classList.add('out'), 2400); setTimeout(() => el.remove(), 2900);
}
export function countUp(el, to, dur = 1200, dec = 0) {
  if (reduceMotion()) { el.textContent = to.toFixed(dec); return; }
  const t0 = performance.now(), from = parseFloat(el.textContent) || 0;
  const tick = now => { const k = clamp((now - t0) / dur, 0, 1); el.textContent = lerp(from, to, ease.out(k)).toFixed(dec); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
export function download(name, content, type = 'text/plain') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([(/csv/.test(type) || /\.csv$/i.test(name) ? '﻿' : '') + content], { type: type + ';charset=utf-8' }));
  a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 800);
}
/* KaTeX lives in vendor/katex (no CDN: works offline and on networks that block jsDelivr)
   and is only fetched the first time a page actually contains maths. */
let katexP = null;
function loadKatex() {
  if (katexP) return katexP;
  const base = new URL('../vendor/katex/', import.meta.url).href;
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = base + 'katex.min.css'; document.head.append(css);
  const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = base + src; s.onload = ok; s.onerror = no; document.head.append(s); });
  return (katexP = add('katex.min.js').then(() => add('auto-render.min.js')).catch(e => { katexP = null; css.remove(); throw e; }));
}
export function renderMath(el) {
  if (!el || !el.textContent.includes('$')) return;
  const run = () => { try { window.renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false }); } catch (_) {} };
  if (window.renderMathInElement) run(); else loadKatex().then(run, () => {});
}

/* ---------- audio ---------- */
let AC = null;
export function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return null; } } if (AC.state === 'suspended') AC.resume(); return AC; }
export function beep(freq = 880, dur = .12, vol = .08) {
  const A = audio(); if (!A || store.get('mute', false)) return;
  const o = A.createOscillator(), g = A.createGain(); o.frequency.value = freq; o.type = 'sine';
  g.gain.setValueAtTime(vol, A.currentTime); g.gain.exponentialRampToValueAtTime(.0001, A.currentTime + dur);
  o.connect(g).connect(A.destination); o.start(); o.stop(A.currentTime + dur + .02);
}
