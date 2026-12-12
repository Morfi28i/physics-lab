/* ============================================================
   sfx.js — UI sound design + haptics + visual micro-effects.
   All sounds are synthesised with WebAudio (no audio files → works offline, ~0 KB).
   Settings live in localStorage: pl:mute, pl:vol (0..1), pl:haptics.
   ============================================================ */
import { store, audio, reduceMotion, clamp } from './lib.js';

const vol = () => store.get('mute', false) ? 0 : clamp(store.get('vol', 0.6), 0, 1);

/* one synthesized note: type, freq (or [from,to] glide), dur, gain, delay */
function note(A, { type = 'sine', f = 440, d = .12, g = .1, at = 0, attack = .005, out }) {
  const t = A.currentTime + at, o = A.createOscillator(), e = A.createGain();
  o.type = type;
  if (Array.isArray(f)) { o.frequency.setValueAtTime(f[0], t); o.frequency.exponentialRampToValueAtTime(f[1], t + d); } else o.frequency.setValueAtTime(f, t);
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + attack); e.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(e).connect(out || A.destination); o.start(t); o.stop(t + d + .03);
}
function noise(A, { d = .25, g = .06, at = 0, f = [600, 3000], q = .8 }) {
  const t = A.currentTime + at, n = Math.floor(A.sampleRate * d), buf = A.createBuffer(1, n, A.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = A.createBufferSource(), bp = A.createBiquadFilter(), e = A.createGain();
  s.buffer = buf; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f[0], t); bp.frequency.exponentialRampToValueAtTime(f[1], t + d);
  e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(bp).connect(e).connect(A.destination); s.start(t); s.stop(t + d);
}

const SOUNDS = {
  click: (A, v) => note(A, { type: 'triangle', f: [1400, 900], d: .05, g: .05 * v }),
  tick: (A, v) => note(A, { type: 'sine', f: 2200, d: .025, g: .018 * v }),
  toggle: (A, v) => { note(A, { type: 'square', f: 660, d: .04, g: .02 * v }); note(A, { type: 'square', f: 990, d: .05, g: .02 * v, at: .045 }); },
  open: (A, v) => note(A, { type: 'sine', f: [420, 880], d: .14, g: .05 * v }),
  close: (A, v) => note(A, { type: 'sine', f: [880, 420], d: .12, g: .045 * v }),
  whoosh: (A, v) => noise(A, { d: .32, g: .05 * v, f: [400, 2600] }),
  record: (A, v) => { note(A, { type: 'sine', f: 1046, d: .09, g: .06 * v }); note(A, { type: 'sine', f: 1568, d: .14, g: .05 * v, at: .06 }); },
  success: (A, v) => [523, 659, 784, 1046].forEach((f, i) => note(A, { type: 'triangle', f, d: .22, g: .06 * v, at: i * .07 })),
  error: (A, v) => { note(A, { type: 'sawtooth', f: [220, 150], d: .18, g: .035 * v }); note(A, { type: 'sawtooth', f: [233, 160], d: .18, g: .03 * v, at: .02 }); },
  right: (A, v) => { note(A, { type: 'sine', f: 880, d: .1, g: .07 * v }); note(A, { type: 'sine', f: 1320, d: .18, g: .06 * v, at: .08 }); },
  wrong: (A, v) => note(A, { type: 'triangle', f: [300, 180], d: .22, g: .07 * v }),
  flip: (A, v) => noise(A, { d: .12, g: .05 * v, f: [1500, 5000], q: 1.5 }),
  achieve: (A, v) => { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => note(A, { type: 'triangle', f, d: .35, g: .05 * v, at: i * .06 })); noise(A, { d: .6, g: .02 * v, f: [3000, 9000], at: .3 }); },
  countdown: (A, v) => note(A, { type: 'sine', f: 1760, d: .06, g: .04 * v }),
  pop: (A, v) => note(A, { type: 'sine', f: [300, 900], d: .08, g: .06 * v })
};

export function sfx(name) {
  const v = vol(); if (!v) return;
  const A = audio(); if (!A || !SOUNDS[name]) return;
  try { SOUNDS[name](A, v); } catch (_) { /* audio not ready */ }
}

/* haptics (Android Chrome; silently ignored elsewhere) */
const PATTERNS = { tap: 8, record: [12, 40, 18], right: 20, wrong: [40, 60, 40], achieve: [20, 50, 20, 50, 60] };
export function haptic(kind = 'tap') { if (store.get('haptics', true) && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) try { navigator.vibrate(PATTERNS[kind] ?? kind); } catch (_) {} }

/* ---------- confetti ---------- */
let cfCv;
export function confetti({ x = innerWidth / 2, y = innerHeight / 3, n = 140, spread = 1 } = {}) {
  if (reduceMotion()) return;
  if (!cfCv) { cfCv = document.createElement('canvas'); cfCv.className = 'confetti-cv'; cfCv.setAttribute('aria-hidden', 'true'); document.body.append(cfCv); }
  const dpr = Math.min(2, devicePixelRatio || 1); cfCv.width = innerWidth * dpr; cfCv.height = innerHeight * dpr;
  const ctx = cfCv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cs = getComputedStyle(document.documentElement), cols = ['--accent', '--d1', '--d2', '--d3', '--d4'].map(k => cs.getPropertyValue(k).trim() || '#fb5');
  const ps = Array.from({ length: n }, () => { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2 * spread, s = 6 + Math.random() * 9; return { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: Math.random() * 6.28, vr: (Math.random() - .5) * .4, w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, c: cols[(Math.random() * cols.length) | 0], life: 1 }; });
  let last = performance.now();
  const loop = now => {
    const dt = Math.min(.04, (now - last) / 1000) * 60; last = now;
    ctx.clearRect(0, 0, innerWidth, innerHeight); let alive = 0;
    for (const p of ps) {
      p.vy += .32 * dt; p.vx *= .985; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.life -= .006 * dt;
      if (p.life <= 0 || p.y > innerHeight + 20) continue; alive++;
      ctx.save(); ctx.globalAlpha = Math.min(1, p.life * 2); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(1, Math.cos(p.r * 2)); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    if (alive) requestAnimationFrame(loop); else ctx.clearRect(0, 0, innerWidth, innerHeight);
  };
  requestAnimationFrame(loop);
}
export function confettiFrom(el, opts) { const r = el.getBoundingClientRect(); confetti({ x: r.left + r.width / 2, y: r.top + r.height / 2, ...opts }); }

/* ---------- global wiring: ripple + click/hover sounds on interactive elements ---------- */
export function wireUI() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.btn, .ib, .seg button, .opts button, .pill, .chip-btn, .fc-card, .exp-card, .top-nav a');
    if (!b || b.disabled) return;
    if (!reduceMotion() && !b.closest('.no-ripple')) {
      const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2.2, rp = document.createElement('span');
      rp.className = 'ripple'; rp.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
      if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
      b.classList.add('has-ripple'); b.append(rp); setTimeout(() => rp.remove(), 650);
    }
  }, { passive: true });
  document.addEventListener('click', e => {
    const b = e.target.closest('button, a, input[type=checkbox], select, summary'); if (!b || b.disabled) return;
    if (b.matches('[data-q], [data-sfx=none]')) return; // quiz buttons play right/wrong themselves
    if (b.matches('input[type=checkbox]')) { sfx('toggle'); haptic('tap'); return; }
    sfx(b.dataset.sfx || 'click'); if (coarse) haptic('tap');
  });
  if (!coarse) {
    let lastHover = 0;
    document.addEventListener('pointerover', e => {
      const c = e.target.closest('.exp-card, .tool, .badge, .fc-deck, .home-tile'); if (!c || c.contains(e.relatedTarget)) return;
      const now = performance.now(); if (now - lastHover > 90) { lastHover = now; sfx('tick'); }
    }, { passive: true });
  }
  document.addEventListener('input', e => { if (e.target.matches('input[type=range]')) { const now = performance.now(); if (!wireUI.lr || now - wireUI.lr > 70) { wireUI.lr = now; sfx('tick'); } } }, { passive: true });
}

/* ---------- text-to-speech (Arabic narration, English terms) ---------- */
const plain = s => String(s).replace(/<[^>]+>/g, ' ').replace(/\$\$?([^$]+)\$\$?/g, (_, m) => m.replace(/\\(dfrac|frac)\{([^}]*)\}\{([^}]*)\}/g, '$2 على $3').replace(/\\[a-zA-Z]+/g, ' ').replace(/[{}^_]/g, ' ')).replace(/\s+/g, ' ').trim();
export const canSpeak = () => 'speechSynthesis' in window;
export function speak(text, lang = 'ar') {
  if (!canSpeak()) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(plain(text)); u.lang = lang === 'ar' ? 'ar-EG' : 'en-US'; u.rate = store.get('ttsRate', 1);
  const vs = speechSynthesis.getVoices(), v = vs.find(x => x.lang === u.lang) || vs.find(x => x.lang.startsWith(lang)); if (v) u.voice = v;
  u.volume = Math.max(.2, vol() || .8); speechSynthesis.speak(u); return true;
}
export function stopSpeak() { if (canSpeak()) speechSynthesis.cancel(); }
