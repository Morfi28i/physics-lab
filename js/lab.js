/* ============================================================
   lab.js — the Virtual Lab engine shared by all 8 experiments.
   - runs a simulation module (physics step + canvas draw)
   - two modes: "watch" (scripted demo following the manual's
     procedure) and "diy" (the student operates it)
   - recording readings into the results table, live analysis,
     charts, persistence.
   ============================================================ */
import { $, $$, h, clamp, store, fitCanvas, palette, toast, chartSVG, renderMath, countUp, download, num, fmt, reduceMotion, esc } from './lib.js';
import { sfx, haptic, speak, stopSpeak, confettiFrom } from './sfx.js';
import { track } from './progress.js';
import { setMute } from './extras.js';

const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 5v14l12-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  reset: '<svg viewBox="0 0 24 24"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z"/></svg>',
  full: '<svg viewBox="0 0 24 24"><path d="M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z"/></svg>',
  vec: '<svg viewBox="0 0 24 24"><path d="M4 20 18 6m0 0h-7m7 0v7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  rec: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/></svg>',
  snd: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zm12.5-1.5a6 6 0 0 1 0 9l-1.4-1.4a4 4 0 0 0 0-6.2z"/></svg>',
  cam: '<svg viewBox="0 0 24 24"><path d="M9 4 7.5 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.5L15 4zm3 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  vid: '<svg viewBox="0 0 24 24"><path d="M4 6h11a2 2 0 0 1 2 2v1.5l4-2.5v10l-4-2.5V16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/></svg>',
  mute: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zm12 .4 1.4-1.4 2.1 2.1 2.1-2.1 1.4 1.4-2.1 2.1 2.1 2.1-1.4 1.4-2.1-2.1-2.1 2.1-1.4-1.4 2.1-2.1z"/></svg>'
};

const MIN_W = 450; // css px the experiment drawings need; narrower stages are scaled down
class Cancel extends Error {}

export function createLab({ exp, sim, stageHost, resultsHost }) {
  const key = 'data:' + exp.id;
  const A = sim.analysis;
  const saved = store.get(key, null);
  const data = {
    fields: Object.fromEntries(A.fields.map(f => [f.id, saved?.fields?.[f.id] ?? f.value])),
    rows: saved?.rows ? saved.rows : []
  };
  const P = Object.fromEntries((sim.controls || []).map(c => [c.id, store.get(`p:${exp.id}:${c.id}`, c.value)]));
  const lab = { exp, sim, P, data, t: 0, speed: sim.defaultSpeed || 1, running: true, mode: 'diy', showForces: true, token: 0, waits: [], s: null };

  /* ---------------- markup ---------------- */
  const speeds = sim.speeds || [0.25, 0.5, 1, 2, 4];
  const root = h(`<div class="lab" data-mode="diy">
    <div class="lab-bar">
      <div class="seg" role="tablist" aria-label="طريقة التجربة">
        <button role="tab" data-mode="watch"><span class="dot"></span>شاهد التجربة</button>
        <button role="tab" data-mode="diy" class="on"><span class="dot"></span>اعملها بنفسك</button>
        <i class="seg-ink"></i>
      </div>
      <div class="lab-tools">
        <button class="ib" data-t="play" title="تشغيل / إيقاف (Space)">${ICON.pause}</button>
        <button class="ib" data-t="reset" title="إعادة التجربة">${ICON.reset}</button>
        <label class="speed" title="سرعة الزمن">⏱<select data-t="speed">${speeds.map(s => `<option value="${s}" ${s === lab.speed ? 'selected' : ''}>×${s}</option>`).join('')}</select></label>
        ${sim.forces ? `<button class="ib on" data-t="vec" title="إظهار القوى/المتجهات">${ICON.vec}</button>` : ''}
        ${sim.sound ? `<button class="ib" data-t="snd" title="الصوت">${store.get('mute', false) ? ICON.mute : ICON.snd}</button>` : ''}
        <button class="ib tools-more" data-t="more" title="أدوات تانية" aria-label="أدوات تانية: صورة، فيديو، ملء الشاشة" aria-expanded="false">${ICON.more}</button>
        <span class="tools-extra">
          <button class="ib" data-t="snap" title="صوّر المعمل PNG (S)" aria-label="صورة">${ICON.cam}</button>
          <button class="ib" data-t="vid" title="سجّل فيديو للمحاكاة" aria-label="فيديو">${ICON.vid}<span class="rec-t"></span></button>
          <button class="ib" data-t="full" title="ملء الشاشة" aria-label="ملء الشاشة">${ICON.full}</button>
        </span>
      </div>
    </div>
    <div class="lab-main">
      <div class="stage-wrap">
        <canvas class="stage" aria-label="محاكاة ${exp.ar}"></canvas>
        <div class="hud"></div>
        <div class="clock"><b>t</b><span>0.0 s</span></div>
        <div class="rotate-hint" aria-hidden="true">📱↻ لف الموبايل بالعرض عشان تشوف أوضح</div>
        <div class="caption"><span class="cap-step"></span><span class="cap-text">جاهز — غيّر الإعدادات من اللوحة وابدأ.</span></div>
        <div class="start-ov" hidden>
          <div class="start-card">
            <div class="start-ico">${ICON.play}</div>
            <h3>شاهد التجربة وهي بتتعمل</h3>
            <p>هتتعمل خطوة بخطوة زي خطوات المادة بالظبط، والقراءات هتتسجل في جدول النتايج والجراف هيترسم لوحده.</p>
            <p class="warn-rows" hidden></p>
            <div class="row"><button class="btn primary" data-go>ابدأ العرض</button><button class="btn ghost" data-cancel>رجوع</button></div>
          </div>
        </div>
      </div>
      <aside class="lab-side">
        <section class="panel ctl"><h3>الإعدادات</h3><div class="controls"></div></section>
        <section class="panel act"><h3>التحكم</h3><div class="actions"></div>
          <button class="btn rec" data-rec>${ICON.rec}<span>سجّل القراءة</span><kbd>R</kbd></button>
          <p class="rec-hint">${sim.recordHint || ''}</p>
        </section>
        <section class="panel stp"><h3>خطوات المادة <small>(PDF)</small></h3><ol class="mini-steps">${exp.steps.map((s, i) => `<li data-i="${i}"><span>${i + 1}</span><div>${s}</div></li>`).join('')}</ol></section>
      </aside>
    </div>
  </div>`);
  stageHost.append(root);
  renderMath($('.mini-steps', root));
  const cv = $('.stage', root), wrap = $('.stage-wrap', root), hudEl = $('.hud', root), capEl = $('.caption', root), clockEl = $('.clock span', root);

  /* ---------------- controls ---------------- */
  function buildControls() {
    const box = $('.controls', root); box.innerHTML = '';
    (sim.controls || []).forEach(c => {
      let el;
      if (c.type === 'range') {
        el = h(`<label class="ctl-range"><span class="lbl">${c.label}</span><output>${(c.fmt || (v => v))(P[c.id])} <small>${c.unit || ''}</small></output>
          <input type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${P[c.id]}" data-c="${c.id}"></label>`);
      } else if (c.type === 'select') {
        el = h(`<label class="ctl-sel"><span class="lbl">${c.label}</span><select data-c="${c.id}">${c.options.map(([v, l]) => `<option value="${v}" ${String(v) === String(P[c.id]) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`);
      } else if (c.type === 'toggle') {
        el = h(`<label class="ctl-tog"><span class="lbl">${c.label}</span><input type="checkbox" data-c="${c.id}" ${P[c.id] ? 'checked' : ''}><i></i></label>`);
      }
      if (c.hint) el.title = c.hint;
      box.append(el);
    });
    paintRanges();
  }
  function paintRanges() { $$('input[type=range]', root).forEach(r => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%')); }
  function setParam(id, v, fromUser) {
    const c = sim.controls.find(c => c.id === id); if (!c) return;
    if (c.type === 'range') v = clamp(+v, c.min, c.max); else if (c.type === 'toggle') v = !!v; else if (typeof c.value === 'number') v = +v;
    P[id] = v; store.set(`p:${exp.id}:${id}`, v);
    const inp = $(`[data-c="${id}"]`, root);
    if (inp) { if (c.type === 'toggle') inp.checked = v; else inp.value = v; const o = inp.closest('label').querySelector('output'); if (o) o.innerHTML = `${(c.fmt || (x => x))(v)} <small>${c.unit || ''}</small>`; }
    paintRanges();
    sim.onParam && sim.onParam(lab.s, id, v, lab);
    syncFields();
    if (fromUser) refreshActions();
  }
  /* sim settings that are also inputs of the calculation (room temp, densities…) flow into the results fields */
  function syncFields() {
    if (!sim.syncFields || !lab.compute) return;
    const o = sim.syncFields(P); let ch = false;
    Object.entries(o).forEach(([k, v]) => { if (data.fields[k] !== v) { data.fields[k] = v; const i = $(`[data-f="${k}"]`, resultsHost); if (i) { i.value = v; i.classList.remove('synced'); void i.offsetWidth; i.classList.add('synced'); } ch = true; } });
    if (ch) { save(); lab.compute(); }
  }
  root.addEventListener('input', e => { const id = e.target.dataset.c; if (id && lab.mode === 'diy') setParam(id, e.target.type === 'checkbox' ? e.target.checked : e.target.value, true); });

  function buildActions() {
    const box = $('.actions', root); box.innerHTML = '';
    (sim.actions || []).forEach(a => box.append(h(`<button class="btn ${a.primary ? 'primary' : ''}" data-a="${a.id}">${a.icon ? `<i>${a.icon}</i>` : ''}<span>${a.label}</span></button>`)));
    refreshActions();
  }
  function refreshActions() {
    if (!lab.s) return;
    (sim.actions || []).forEach(a => { const b = $(`[data-a="${a.id}"]`, root); if (!b) return; const lb = typeof a.label === 'function' ? a.label(lab.s) : a.label; b.querySelector('span').textContent = lb; b.disabled = lab.mode === 'watch' || (a.enabled ? !a.enabled(lab.s) : false); });
    const rb = $('[data-rec]', root); rb.disabled = lab.mode === 'watch' || (sim.canRecord ? !sim.canRecord(lab.s) : false);
  }
  lab.refresh = refreshActions;
  lab.setParam = (id, v) => setParam(id, v);
  root.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (a && lab.mode === 'diy') { sim.onAction(lab.s, a.dataset.a, lab); refreshActions(); }
    if (e.target.closest('[data-rec]')) doRecord();
  });

  /* ---------------- toolbar ---------------- */
  function setRunning(r) { lab.running = r; $('[data-t="play"]', root).innerHTML = r ? ICON.pause : ICON.play; root.classList.toggle('paused', !r); }
  const onMute = ev => { if (!root.isConnected) return document.removeEventListener('pl:mute', onMute); const b = $('[data-t=snd]', root); if (b) b.innerHTML = ev.detail ? ICON.mute : ICON.snd; sim.onMute && sim.onMute(lab.s, ev.detail); };
  document.addEventListener('pl:mute', onMute);
  root.addEventListener('click', e => {
    const t = e.target.closest('[data-t]')?.dataset.t;
    if (t !== 'more' && root.classList.contains('more-open')) { root.classList.remove('more-open'); $('[data-t=more]', root).setAttribute('aria-expanded', 'false'); } // the ⋯ menu closes after a pick or a tap elsewhere
    if (!t) return;
    if (t === 'play') setRunning(!lab.running);
    if (t === 'reset') { stopDemo(); reset(); if (lab.mode === 'watch') showStart(); }
    if (t === 'vec') { lab.showForces = !lab.showForces; e.target.closest('button').classList.toggle('on', lab.showForces); }
    if (t === 'snd') setMute(!store.get('mute', false));
    if (t === 'more') { const open = root.classList.toggle('more-open'); e.target.closest('button').setAttribute('aria-expanded', open); }
    if (t === 'full') toggleFull();
    if (t === 'snap') snapshot();
    if (t === 'vid') toggleVideo(e.target.closest('button'));
  });
  $('[data-t="speed"]', root).addEventListener('change', e => { lab.speed = +e.target.value; });
  /* fullscreen: real API where it exists, CSS "pseudo fullscreen" on iPhone (no element fullscreen there) */
  function toggleFull() {
    const fs = document.fullscreenElement || document.webkitFullscreenElement;
    if (fs) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    if (root.classList.contains('pseudo-full')) { root.classList.remove('pseudo-full'); document.documentElement.classList.remove('no-scroll'); return; }
    const req = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
    if (req) Promise.resolve(req.call(wrap)).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => pseudo());
    else pseudo();
    function pseudo() { root.classList.add('pseudo-full'); document.documentElement.classList.add('no-scroll'); }
  }
  /* snapshot + video recording of the canvas */
  function snapshot() {
    cv.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${exp.id}-lab-${Date.now()}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
    wrap.classList.remove('flashshot'); void wrap.offsetWidth; wrap.classList.add('flashshot'); sfx('pop'); haptic('tap'); toast('📸 اتحفظت صورة المعمل'); track('tool', { id: 'snap' });
  }
  let rec = null;
  function toggleVideo(btn) {
    if (rec) { rec.stop(); return; }
    if (!cv.captureStream || !window.MediaRecorder) return toast('المتصفح ده مبيدعمش تسجيل الفيديو', 'warn');
    const type = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find(t => MediaRecorder.isTypeSupported?.(t)); if (!type) return toast('المتصفح ده مبيدعمش تسجيل الفيديو', 'warn');
    const chunks = [], mr = new MediaRecorder(cv.captureStream(30), { mimeType: type, videoBitsPerSecond: 4e6 }), t0 = performance.now();
    mr.ondataavailable = e => e.data.size && chunks.push(e.data);
    mr.onstop = () => { clearInterval(iv); btn.classList.remove('recording'); $('.rec-t', btn).textContent = ''; rec = null; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type })); a.download = `${exp.id}-lab.${type.includes('mp4') ? 'mp4' : 'webm'}`; a.click(); toast('🎬 اتحفظ الفيديو'); sfx('success'); track('tool', { id: 'video' }); };
    const iv = setInterval(() => { const s = (performance.now() - t0) / 1000; $('.rec-t', btn).textContent = Math.floor(s) + 's'; if (s > 60 || !root.isConnected) mr.stop(); }, 250);
    mr.start(250); rec = mr; btn.classList.add('recording'); sfx('record'); toast('⏺ بيسجّل… دوس تاني عشان توقف (أقصى حاجة دقيقة)');
  }
  function setSpeed(v) { lab.speed = v; const s = $('[data-t="speed"]', root); if (![...s.options].some(o => +o.value === v)) s.append(new Option('×' + v, v)); s.value = v; }

  /* ---------------- mode switch ---------------- */
  const seg = $('.seg', root);
  function setMode(m) {
    lab.mode = m; root.dataset.mode = m;
    $$('[data-mode]', seg).forEach(b => b.classList.toggle('on', b.dataset.mode === m));
    stopDemo(); reset();
    if (m === 'watch') showStart(); else { hideStart(); say('دورك! استخدم الإعدادات والأزرار على الجنب، وسجّل كل قراءة بزرار «سجّل القراءة».'); }
    refreshActions();
  }
  seg.addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b && b.dataset.mode !== lab.mode) setMode(b.dataset.mode); });
  const ov = $('.start-ov', root);
  function showStart() {
    ov.hidden = false; const w = $('.warn-rows', ov);
    w.hidden = !data.rows.length; w.textContent = `⚠️ جدول النتايج فيه ${data.rows.length} قراءة — العرض هيبدأ بجدول جديد (القديم هيتمسح).`;
  }
  function hideStart() { ov.hidden = true; }
  $('[data-go]', ov).addEventListener('click', () => { hideStart(); data.rows = []; save(); renderResults(); runDemo(); });
  $('[data-cancel]', ov).addEventListener('click', () => setMode('diy'));

  /* ---------------- narration ---------------- */
  function say(txt, stepIdx) {
    const tEl = $('.cap-text', capEl), sEl = $('.cap-step', capEl);
    sEl.textContent = stepIdx !== undefined ? `خطوة ${stepIdx + 1}` : ''; sEl.hidden = stepIdx === undefined;
    tEl.innerHTML = txt; renderMath(tEl);
    if (lab.mode === 'watch' && store.get('narrate', false)) speak(txt);
    capEl.classList.remove('pop'); void capEl.offsetWidth; capEl.classList.add('pop');
    if (stepIdx !== undefined) {
      $$('.mini-steps li', root).forEach((li, i) => { li.classList.toggle('cur', i === stepIdx); if (i < stepIdx) li.classList.add('done'); });
      const cur = $(`.mini-steps li[data-i="${stepIdx}"]`, root); cur && scrollInside(cur);
    }
  }
  /* keep the current step visible inside its own scrolling panel only — never move the page
     (scrollIntoView used to yank a reader back to the lab on every demo step) */
  function scrollInside(el) {
    let box = el.parentElement;
    while (box && box !== document.body) { const o = getComputedStyle(box).overflowY; if ((o === 'auto' || o === 'scroll') && box.scrollHeight > box.clientHeight) break; box = box.parentElement; }
    if (!box || box === document.body) return;
    const r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (r.top < b.top || r.bottom > b.bottom) box.scrollTo({ top: box.scrollTop + (r.top - b.top) - b.height / 2 + r.height / 2, behavior: reduceMotion() ? 'auto' : 'smooth' });
  }
  lab.say = say;

  /* ---------------- demo engine ---------------- */
  function guard(tok) { if (tok !== lab.token) throw new Cancel(); }
  const api = tok => ({
    say: (t, i) => { guard(tok); say(t, i); },
    wait: sec => new Promise((res, rej) => { guard(tok); lab.waits.push({ until: lab.t + sec, res, rej, tok }); }),
    waitFor: (pred, maxSec = 600) => new Promise((res, rej) => { guard(tok); lab.waits.push({ pred, until: lab.t + maxSec, res, rej, tok }); }),
    pause: ms => new Promise((res, rej) => setTimeout(() => tok === lab.token ? res() : rej(new Cancel()), ms)),
    set: async (id, v, sec = .8) => {
      guard(tok); const c = sim.controls.find(c => c.id === id);
      if (c?.type === 'range' && !reduceMotion()) { const a = +P[id], n = 24; for (let i = 1; i <= n; i++) { await new Promise(r => setTimeout(r, sec * 1000 / n)); guard(tok); setParam(id, a + (v - a) * i / n); } }
      setParam(id, v);
    },
    act: id => { guard(tok); sim.onAction(lab.s, id, lab); refreshActions(); },
    record: () => { guard(tok); return doRecord(true); },
    speed: v => { guard(tok); setSpeed(v); },
    get s() { return lab.s; }
  });
  async function runDemo() {
    const tok = ++lab.token; reset(); setRunning(true);
    root.classList.add('demo-on');
    try {
      await sim.demo(api(tok), lab.s);
      say('✅ خلصت التجربة! انزل لقسم <b>النتايج</b> تشوف الجدول والجراف والحسابات.');
      sfx('success'); track('demo', { id: exp.id });
      root.dispatchEvent(new CustomEvent('demo-done', { bubbles: true }));
    } catch (e) { if (!(e instanceof Cancel)) { console.error(e); say('حصل خطأ في العرض — جرّب تاني.'); } }
    finally { if (tok === lab.token) root.classList.remove('demo-on'); }
  }
  function stopDemo() { stopSpeak(); lab.token++; lab.waits.forEach(w => w.rej(new Cancel())); lab.waits = []; root.classList.remove('demo-on'); $$('.mini-steps li', root).forEach(li => li.classList.remove('cur', 'done')); }

  /* ---------------- record ---------------- */
  function doRecord(fromDemo, quiet) {
    const r = sim.record(lab.s, lab);
    if (!r || r.error) { if (!fromDemo) { toast(r?.error || 'مفيش قراءة دلوقتي', 'warn'); sfx('error'); haptic('wrong'); } return null; }
    if (!fromDemo) { data.sample = false; track('record'); }
    data.rows.push(r.row.map(v => +(+v).toFixed(r.dp ?? 4))); save(); renderResults(true);
    if (!quiet) toast(`✔ اتسجلت القراءة رقم ${data.rows.length}${r.msg ? ' — ' + r.msg : ''}`, 'ok');
    if (quiet) sfx('tick'); else { sfx('record'); haptic('record'); }
    const rb = $('[data-rec]', root); rb.classList.remove('flash'); void rb.offsetWidth; rb.classList.add('flash');
    sim.afterRecord && sim.afterRecord(lab.s, lab);
    return r.row;
  }
  lab.record = doRecord;

  /* ---------------- loop ---------------- */
  function reset() { if (lab.s && sim.dispose) sim.dispose(lab.s); lab.t = 0; lab.s = sim.init({ P, lab }); refreshActions(); }
  let last = performance.now(), hudT = 0, visible = true;
  const io = new IntersectionObserver(es => es.forEach(e => visible = e.isIntersecting), { rootMargin: '100px' }); io.observe(wrap);
  function frame(now) {
    if (!root.isConnected) { stopDemo(); sim.dispose && sim.dispose(lab.s); io.disconnect(); return; }
    let dt = Math.min(.05, (now - last) / 1000); last = now;
    if (document.hidden) dt = 0;
    if (lab.running && dt > 0) {
      let simDt = dt * lab.speed; const maxDt = sim.maxDt || 1 / 240; let n = Math.min(4000, Math.ceil(simDt / maxDt)); const sd = simDt / n;
      for (let i = 0; i < n; i++) { sim.step(lab.s, sd, lab); lab.t += sd; }
      for (const w of [...lab.waits]) {
        if (w.tok !== lab.token) continue;
        if ((w.pred && w.pred(lab.s)) || lab.t >= w.until) { lab.waits.splice(lab.waits.indexOf(w), 1); w.res(); }
      }
    }
    if (visible) {
      const { ctx, w: cw, h: ch } = fitCanvas(cv);
      ctx.clearRect(0, 0, cw, ch);
      // narrow phones: the sims are laid out for ≥ MIN_W px, so draw at that width and scale down (nothing gets cut off)
      const k = stageScale(cw), w = cw / k, hh = ch / k; if (k !== 1) ctx.scale(k, k);
      sim.draw(ctx, lab.s, { w, h: hh, P: lab.pal || (lab.pal = palette()), t: now / 1000, forces: lab.showForces, lab });
      if (now - hudT > 120) {
        hudT = now; const items = sim.hud ? sim.hud(lab.s, lab) : [];
        hudEl.innerHTML = items.map(([k, v, cls]) => `<span class="chip ${cls || ''}"><b>${k}</b>${v}</span>`).join('');
        clockEl.textContent = fmtTime(sim.clock ? sim.clock(lab.s) : lab.t);
        refreshActions();
      }
    }
    requestAnimationFrame(frame);
  }
  function stageScale(cssW) { return cssW < MIN_W ? cssW / MIN_W : 1; }
  const fmtTime = t => t < 120 ? t.toFixed(1) + ' s' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')} min`;
  new MutationObserver(() => lab.pal = null).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /* pointer → sim */
  if (sim.pointer) {
    const pos = e => { const r = cv.getBoundingClientRect(), k = stageScale(r.width); return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k, w: r.width / k, h: r.height / k }; };
    cv.addEventListener('pointerdown', e => { if (lab.mode !== 'diy') return; const p = pos(e); if (sim.pointer.down(lab.s, p, lab)) { cv.setPointerCapture(e.pointerId); cv.classList.add('grab'); } });
    cv.addEventListener('pointermove', e => { const p = pos(e); if (cv.hasPointerCapture(e.pointerId)) sim.pointer.move(lab.s, p, lab); else cv.style.cursor = (lab.mode === 'diy' && sim.pointer.hover && sim.pointer.hover(lab.s, p)) ? 'grab' : ''; });
    cv.addEventListener('pointerup', e => { if (cv.hasPointerCapture(e.pointerId)) { cv.releasePointerCapture(e.pointerId); cv.classList.remove('grab'); sim.pointer.up(lab.s, pos(e), lab); refreshActions(); } });
  }
  /* keyboard when the lab is on screen */
  const onKey = e => {
    if (!root.isConnected) return document.removeEventListener('keydown', onKey);
    if (!visible || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); setRunning(!lab.running); }
    if (e.key === 'r' || e.key === 'R' || e.key === 'ق') { if (lab.mode === 'diy') doRecord(); }
    if (e.key === 's' || e.key === 'S' || e.key === 'س') snapshot();
  };
  document.addEventListener('keydown', onKey);

  /* ================= RESULTS ================= */
  const res = h(`<div class="results">
    <div class="res-grid">
      <div class="panel res-data">
        <div class="res-head"><h3>جدول القراءات</h3>
          <div class="res-btns">
            <button class="btn sm" data-r="sample">بيانات نموذجية</button>
            <button class="btn sm" data-r="add">+ صف</button>
            <button class="btn sm" data-r="csv">CSV ⬇</button>
            <button class="btn sm danger" data-r="clear">مسح</button>
          </div></div>
        <div class="fields">${A.fields.map(f => `<label><span>${f.label}</span><input type="text" inputmode="decimal" autocomplete="off" step="${f.step || 'any'}" data-f="${f.id}" value="${esc(data.fields[f.id])}"></label>`).join('')}</div>
        <div class="tbl-wrap" tabindex="0" role="region" aria-label="جدول القراءات"><table class="tbl"><thead><tr><th>#</th>${A.cols.map(c => `<th class="in">${c}</th>`).join('')}${A.derived.map(c => `<th class="dv">${c}</th>`).join('')}<th></th></tr></thead><tbody></tbody></table></div>
        <p class="empty-tbl">لسه مفيش قراءات. سجّل من المعمل فوق ↑، أو اكتب قراءاتك الحقيقية من المعمل، أو حمّل «بيانات نموذجية».</p>
      </div>
      <div class="panel res-out">
        <div class="result-hero"></div>
        <div class="summary"></div>
      </div>
    </div>
    <div class="charts"></div>
  </div>`);
  resultsHost.append(res);
  renderMath(res);
  const tbody = $('tbody', res);
  function save() { store.set(key, data); document.dispatchEvent(new CustomEvent('lab-data', { detail: exp.id })); }
  function readFields() { const f = {}; $$('[data-f]', res).forEach(i => f[i.dataset.f] = num(i.value)); return f; }
  function renderRows(flashLast) {
    tbody.innerHTML = data.rows.map((r, i) => `<tr class="${flashLast && i === data.rows.length - 1 ? 'new' : ''}"><td class="n">${i + 1}</td>${r.map((v, j) => `<td><input type="text" inputmode="decimal" autocomplete="off" value="${isFinite(v) ? v : ''}" data-r="${i}" data-c="${j}"></td>`).join('')}${A.derived.map(() => '<td class="dv"></td>').join('')}<td><button class="x" data-del="${i}" title="حذف الصف">✕</button></td></tr>`).join('');
    $('.empty-tbl', res).hidden = data.rows.length > 0;
  }
  let lastResult = null, lastErr = null;
  function compute() {
    const f = readFields(); data.fields = f;
    const rows = data.rows.map(r => r.map(v => isFinite(v) ? +v : NaN));
    const out = A.compute(f, rows);
    $$('tr', tbody).forEach((tr, i) => { const d = out.derived?.[i] || []; $$('td.dv', tr).forEach((td, j) => td.textContent = d[j] ?? ''); tr.classList.toggle('bad', !!out.bad?.[i]); });
    const R = out.result, hero = $('.result-hero', res);
    if (R && isFinite(R.value)) {
      const err = R.theo !== undefined && isFinite(R.theo) ? Math.abs(R.theo - R.value) / Math.abs(R.theo) * 100 : null;
      const grade = err === null ? '' : err < 2 ? 'g1' : err < 5 ? 'g2' : err < 10 ? 'g3' : 'g4';
      const gradeTxt = err === null ? '' : err < 2 ? 'ممتاز' : err < 5 ? 'كويس جداً' : err < 10 ? 'مقبول' : 'راجع قراءاتك';
      const changed = !lastResult || lastResult !== R.value;
      if (changed && err !== null && !data.sample && data.rows.length >= (A.minRows || 2)) {
        track('result', { id: exp.id, err });
        if (err < 2 && !(lastErr < 2) && lastErr !== undefined) setTimeout(() => { const ring = $('.ring', res); if (ring) { confettiFrom(ring, { n: 110 }); sfx('success'); haptic('achieve'); } }, 300);
      }
      lastErr = err ?? undefined;
      hero.innerHTML = `<div class="rh-l"><span class="rh-k">${R.label}</span><span class="rh-v"><b class="cnt">${changed && lastResult !== null ? fmt(lastResult, R.dp ?? 2) : fmt(R.value, R.dp ?? 2)}</b> <small>${R.unit}</small></span>
        ${R.theo !== undefined ? `<span class="rh-t">النظري / المرجعي: <b>${fmt(R.theo, R.dp ?? 2)}</b> ${R.unit}</span>` : ''}<button class="btn sm ghost share" data-r="share">📤 شارك النتيجة</button></div>
        ${err !== null ? `<div class="ring ${grade}" style="--v:${clamp(100 - err * 5, 4, 100)}"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16"/><circle class="arc" cx="20" cy="20" r="16" pathLength="100"/></svg><div><b>${fmt(err, 2)}%</b><small>نسبة الخطأ</small><em>${gradeTxt}</em></div></div>` : ''}`;
      const cnt = $('.cnt', hero); if (changed && lastResult !== null) countUp(cnt, R.value, 700, R.dp ?? 2);
      lastResult = R.value; hero.classList.add('has');
    } else { if (lab.booted) lastErr = Infinity; hero.classList.remove('has'); hero.innerHTML = `<div class="rh-empty">${out.need || `النتيجة هتظهر هنا بعد ${A.minRows || 2} قراءات على الأقل`}</div>`; lastResult = null; }
    $('.summary', res).innerHTML = (out.summary || []).map(([k, v, cls]) => `<div class="kv ${cls || ''}"><span>${k}</span><b>${v}</b></div>`).join('') + (out.insight ? `<p class="insight">💡 ${out.insight}</p>` : '');
    renderMath($('.summary', res));
    const ch = $('.charts', res);
    ch.innerHTML = (out.charts || []).map(c => `<figure class="panel chart-card"><figcaption>${c.title}</figcaption>${chartSVG(c)}${c.note ? `<p class="chart-note">${c.note}</p>` : ''}</figure>`).join('');
    renderMath(ch);
    lab.out = out;
  }
  function renderResults(flash) { renderRows(flash); compute(); }
  lab.compute = compute;
  lab.renderResults = renderResults;
  res.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.r !== undefined && t.dataset.c !== undefined) { data.rows[+t.dataset.r][+t.dataset.c] = num(t.value); data.sample = false; }
    save(); compute();
  });
  res.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.del !== undefined) { data.rows.splice(+b.dataset.del, 1); save(); renderResults(); }
    const r = b.dataset.r;
    if (r === 'sample') { data.sample = true; data.rows = A.sample().map(x => x.slice()); if (A.sampleFields) { Object.assign(data.fields, A.sampleFields); $$('[data-f]', res).forEach(i => i.value = data.fields[i.dataset.f]); } save(); renderResults(); toast('اتحملت بيانات نموذجية — استبدلها بقراءاتك'); }
    if (r === 'add') { data.rows.push(A.cols.map((_, j) => data.rows.at(-1)?.[j] ?? 0)); save(); renderResults(true); }
    if (r === 'clear') { if (!data.rows.length) return; if (b.dataset.sure) { data.rows = []; save(); renderResults(); delete b.dataset.sure; b.textContent = 'مسح'; } else { b.dataset.sure = 1; b.textContent = 'متأكد؟'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'مسح'; }, 2500); } }
    if (r === 'csv') exportCSV();
    if (r === 'share') shareResult();
  });
  async function shareResult() {
    const R = lab.out?.result; if (!R || !isFinite(R.value)) return toast('مفيش نتيجة لسه');
    const err = R.theo ? Math.abs(R.theo - R.value) / Math.abs(R.theo) * 100 : null;
    const text = `🧪 ${exp.ar}\n${R.label.replace(/<[^>]+>/g, '')} = ${fmt(R.value, R.dp ?? 2)} ${R.unit}${err !== null ? `\nنسبة الخطأ: ${fmt(err, 2)}%` : ''}\n(${data.rows.length} قراءة) — معمل الفيزياء التفاعلي`;
    try { if (navigator.share) { await navigator.share({ title: exp.ar, text, url: location.href.split('#')[0] + '#/exp/' + exp.id }); } else { await navigator.clipboard.writeText(text); toast('اتنسخت النتيجة — الصقها في أي حتة', 'ok'); } track('tool', { id: 'share' }); } catch (_) {}
  }
  function exportCSV() {
    const out = lab.out || {}; const head = ['#', ...A.cols, ...A.derived];
    const lines = [head.join(','), ...data.rows.map((r, i) => [i + 1, ...r, ...(out.derived?.[i] || [])].join(','))];
    lines.push(''); Object.entries(data.fields).forEach(([k, v]) => lines.push(`${k},${v}`));
    (out.summary || []).forEach(([k, v]) => lines.push(`"${String(k).replace(/<[^>]+>|\$/g, '')}","${String(v).replace(/<[^>]+>/g, '')}"`));
    download(`${exp.id}-results.csv`, lines.join('\n'), 'text/csv'); toast('اتنزل ملف CSV');
  }

  /* ---------------- boot ---------------- */
  buildControls(); reset(); buildActions(); renderResults(); syncFields(); setRunning(true);
  lab.booted = true;
  requestAnimationFrame(t => { last = t; frame(t); });
  lab.setMode = setMode;
  return lab;
}
