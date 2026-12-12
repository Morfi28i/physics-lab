/* ============================================================
   extras.js — platform + quality-of-life features:
   PWA (service worker, update toast, install button, iOS hint), online/offline chip,
   settings panel, keyboard-shortcuts sheet, first-visit tour, "continue where you left off",
   experiment extras (viva, prep checklist, blank data sheet, notes, read-aloud).
   ============================================================ */
import { ic } from './icons.js';
import { $, $$, h, store, toast, renderMath, reduceMotion } from './lib.js';
import { sfx, haptic, speak, stopSpeak, canSpeak, confetti } from './sfx.js';
import { track, paintXpChip } from './progress.js';
import { VIVA } from './viva.js';

/* ---------------- modal helper ---------------- */
export function modal(html, { cls = '', onClose } = {}) {
  const ov = h(`<div class="modal-ov ${cls}" role="dialog" aria-modal="true"><div class="modal"><button class="ib modal-x" aria-label="إغلاق" data-sfx="close">✕</button>${html}</div></div>`);
  document.body.append(ov); sfx('open'); requestAnimationFrame(() => ov.classList.add('in'));
  let closed = false;
  const close = () => { if (closed) return; closed = true; ov.classList.remove('in'); setTimeout(() => ov.remove(), 260); removeEventListener('keydown', esc); prev && prev.focus && prev.focus(); onClose && onClose(); };
  const prev = document.activeElement;
  const esc = e => {
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    const f = [...ov.querySelectorAll('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('.modal-x')) close(); });
  addEventListener('keydown', esc);
  setTimeout(() => { if (!closed) $('.modal button, .modal input, .modal select', ov)?.focus(); }, 50); // skip if Esc already closed it
  return { el: ov, close };
}

/* ---------------- PWA ---------------- */
let deferredInstall = null;
/* last-resort net for errors nobody caught: log with context, tell the user once (no stack traces in the UI) */
export function initErrorNet() {
  let told = false;
  const tell = (what, err) => {
    console.error('[unhandled]', what, err);
    if (told || /ResizeObserver|Script error|AbortError|NotAllowedError/.test(String(err?.message || err))) return;
    told = true; toast('حصلت مشكلة صغيرة — لو حاجة مش شغالة حدّث الصفحة', 'warn');
  };
  addEventListener('error', e => { if (e.filename && !e.filename.startsWith(location.origin)) return; tell('error', e.error || e.message); });
  addEventListener('unhandledrejection', e => tell('promise', e.reason));
}
export function initPWA() {
  addEventListener('pl:storage-full', () => toast('مساحة التخزين في المتصفح مليانة — صدّر نسخة احتياطية من الأدوات وامسح الحاجات القديمة', 'warn'));
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      const ask = w => { $$('.update-bar').forEach(old => old.remove()); const t = h(`<div class="update-bar" role="status"><span>✨ في نسخة جديدة من المعمل</span><button class="btn sm primary">حدّث دلوقتي</button></div>`); document.body.append(t); $('button', t).onclick = () => { w.postMessage('skip'); t.remove(); }; };
      if (reg.waiting && navigator.serviceWorker.controller) ask(reg.waiting);
      reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ask(w); }); });
    }).catch(() => {});
    let reloaded = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded && store.get('swSeen', false)) { reloaded = true; location.reload(); } store.set('swSeen', true); });
    navigator.serviceWorker.addEventListener('message', e => { if (e.data?.type === 'pdfs-cached') { toast('✔ ملفات الـ PDF اتحفظت للاستخدام من غير نت', 'ok'); sfx('success'); } if (e.data?.type === 'pdfs-failed') toast(e.data.ok ? `اتحفظ ${e.data.ok} من ${e.data.total} ملف — الباقي جرّبه تاني وانت متصل` : 'معرفتش أنزّل الـ PDFs — جرّب وانت متصل', 'warn'); });
  }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; $('#installBtn')?.removeAttribute('hidden'); });
  addEventListener('appinstalled', () => { deferredInstall = null; $('#installBtn')?.setAttribute('hidden', ''); track('tool', { id: 'installed' }); toast('اتثبّت المعمل كتطبيق 🎉', 'ok'); });
  $('#installBtn')?.addEventListener('click', installApp);
  // online / offline chip
  const net = () => { const c = $('#netChip'); if (!c) return; c.hidden = navigator.onLine; if (!navigator.onLine) sfx('close'); };
  addEventListener('online', () => { net(); toast('رجع النت ✔'); }); addEventListener('offline', () => { net(); toast('أنت أوفلاين — المعمل شغال عادي', 'warn'); }); net();
}
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export async function installApp() {
  if (deferredInstall) { deferredInstall.prompt(); const r = await deferredInstall.userChoice; if (r.outcome === 'accepted') sfx('success'); deferredInstall = null; $('#installBtn')?.setAttribute('hidden', ''); return; }
  if (isStandalone()) return toast('المعمل متثبّت بالفعل ✔');
  modal(isIOS()
    ? `<h3>ثبّت المعمل على الآيفون/الآيباد</h3><ol class="howto"><li>دوس على زرار المشاركة <b>⎋</b> تحت في Safari</li><li>اختار <b>«Add to Home Screen» / «إضافة إلى الشاشة الرئيسية»</b></li><li>هيظهر كتطبيق ويشتغل من غير نت</li></ol>`
    : `<h3>ثبّت المعمل كتطبيق</h3><ol class="howto"><li><b>أندرويد (Chrome):</b> القايمة ⋮ ← «Install app / تثبيت التطبيق»</li><li><b>ديسكتوب (Chrome/Edge):</b> أيقونة التثبيت ⊕ في شريط العنوان</li><li>بعدها يفتح كتطبيق لوحده ويشتغل أوفلاين</li></ol>`);
}

/* ---------------- settings ---------------- */
export function applyPrefs() {
  const d = document.documentElement, fs = store.get('fs', 1), mo = store.get('motion', 'auto'), th = store.get('theme', null);
  d.style.setProperty('--fs', fs);
  d.classList.toggle('rm', mo === 'reduce'); d.classList.toggle('fm', mo === 'full');
  d.dataset.theme = th === 'light' || th === 'dark' ? th : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  const m = $('meta[name=theme-color]'); if (m) m.content = d.dataset.theme === 'light' ? '#f5f3ee' : '#0b0d10';
  paintSnd();
}
/* one place to mute/unmute: every toggle (header, M key, settings, lab) goes through here so all of them stay in sync */
export function setMute(m) { store.set('mute', !!m); paintSnd(); document.dispatchEvent(new CustomEvent('pl:mute', { detail: !!m })); }
export function paintSnd() { const b = $('#sndBtn'); if (!b) return; const m = store.get('mute', false); b.classList.toggle('off', m); b.title = m ? 'الصوت مقفول' : 'الصوت شغال'; }
export function openSettings(EXPS) {
  const s = k => store.get(k, null);
  const { el } = modal(`<h3>${ic('gear')} الإعدادات</h3>
    <div class="set-grid">
      <label class="ctl-tog"><span class="lbl">${ic('sound')} أصوات الواجهة</span><input type="checkbox" data-set="sound" ${s('mute') ? '' : 'checked'}><i></i></label>
      <label class="ctl-range"><span class="lbl">مستوى الصوت</span><output>${Math.round((s('vol') ?? .6) * 100)}%</output><input type="range" min="0" max="1" step=".05" value="${s('vol') ?? .6}" data-set="vol"></label>
      <label class="ctl-tog"><span class="lbl">${ic('vibrate')} اهتزاز (أندرويد)</span><input type="checkbox" data-set="haptics" ${s('haptics') === false ? '' : 'checked'}><i></i></label>
      <label class="ctl-tog" ${canSpeak() ? '' : 'hidden'}><span class="lbl">${ic('speak')} اقرا شرح «شاهد التجربة» بصوت عالي</span><input type="checkbox" data-set="narrate" ${s('narrate') ? 'checked' : ''}><i></i></label>
      <label class="ctl-range"><span class="lbl">حجم الخط</span><output>${Math.round((s('fs') ?? 1) * 100)}%</output><input type="range" min=".85" max="1.3" step=".05" value="${s('fs') ?? 1}" data-set="fs"></label>
      <label class="ctl-sel"><span class="lbl">الحركة والأنيميشن</span><select data-set="motion"><option value="auto">حسب الجهاز</option><option value="full">كاملة دايماً</option><option value="reduce">أقل حركة</option></select></label>
      <label class="ctl-sel"><span class="lbl">المظهر</span><select data-set="theme"><option value="auto">تلقائي (حسب الجهاز)</option><option value="dark">داكن</option><option value="light">فاتح</option></select></label>
    </div>
    <div class="set-actions">
      <button class="btn" data-do="install">${ic('install')} ثبّت كتطبيق</button>
      <button class="btn" data-do="pdfs">⬇ نزّل الـ PDFs للاستخدام أوفلاين</button>
      <button class="btn" data-do="keys">⌨ اختصارات الكيبورد</button>
      <button class="btn" data-do="tour">${ic('compass')} الجولة التعريفية</button>
      <button class="btn danger" data-do="wipe">${ic('trash')} امسح كل بياناتي</button>
    </div>`, { cls: 'settings' });
  $('[data-set=motion]', el).value = s('motion') || 'auto'; $('[data-set=theme]', el).value = s('theme') || 'auto';
  el.addEventListener('input', e => {
    const t = e.target, k = t.dataset.set; if (!k) return;
    if (k === 'sound') setMute(!t.checked);
    else if (k === 'haptics' || k === 'narrate') store.set(k, t.checked);
    else if (k === 'vol' || k === 'fs') { store.set(k, +t.value); t.previousElementSibling.textContent = Math.round(t.value * 100) + '%'; }
    else store.set(k, t.value);
    if (k === 'haptics' && t.checked) haptic('right');
    if (k === 'vol') sfx('pop');
    applyPrefs();
  });
  el.addEventListener('click', async e => {
    const d = e.target.closest('[data-do]')?.dataset.do; if (!d) return;
    if (d === 'install') installApp();
    if (d === 'keys') shortcutsSheet();
    if (d === 'tour') { el.querySelector('.modal-x').click(); location.hash = '#/'; setTimeout(() => tour(true), 700); }
    if (d === 'pdfs') { const reg = await navigator.serviceWorker?.getRegistration(); if (!reg?.active) return toast('الخاصية دي محتاجة تفتح الموقع من سيرفر (مش ملف)', 'warn'); reg.active.postMessage({ type: 'cache-pdfs', urls: EXPS.map(x => 'pdf/' + x.pdf) }); toast('بنزّل الـ PDFs… (حوالي 6 ميجا)'); }
    if (d === 'wipe') {
      const b = e.target.closest('button'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '⚠ دوس تاني للتأكيد — مش هينفع ترجعها'; sfx('error'); return; }
      store.all && Object.keys(store.all()).forEach(k => store.del ? store.del(k) : localStorage.removeItem('pl:' + k)); toast('اتمسحت كل البيانات'); setTimeout(() => location.reload(), 600);
    }
  });
}

/* ---------------- keyboard shortcuts ---------------- */
export function shortcutsSheet() {
  const K = [['/', 'بحث في كل حاجة'], ['?', 'الشاشة دي'], ['Space', 'تشغيل / إيقاف المحاكاة · قلب الفلاش كارت'], ['R', 'سجّل قراءة في المعمل'], ['S', 'صوّر المعمل (PNG)'], ['←  /  →', 'فلاش كاردز: عرفتها / لسه'], ['1 – 4', 'اختيار الإجابة في الامتحان'], ['M', 'كتم / تشغيل الأصوات'], ['T', 'تبديل المظهر'], ['Esc', 'قفل أي نافذة']];
  modal(`<h3>⌨ اختصارات الكيبورد</h3><div class="keys">${K.map(([k, d]) => `<div><kbd>${k}</kbd><span>${d}</span></div>`).join('')}</div>`);
}

/* ---------------- first-visit tour ---------------- */
export function tour(force) {
  if (!force && store.get('toured', false)) return;
  if ($('.tour-ov')) return; // already open (e.g. came back to the home page mid-tour)
  const steps = [
    ['.hero h1', 'أهلاً بيك في معمل الفيزياء 👋', 'التمان تجارب بتاعة المادة شغالين هنا بمحاكاة حقيقية — تتفرج عليهم أو تعملهم بإيدك.'],
    ['.exp-grid .exp-card', 'اختار تجربة', 'كل كارت بيوريك التجربة شغالة. جوه هتلاقي المعمل، الحسابات، النظرية، أسئلة الشفوي واختبار.'],
    ['[data-nav=learn]', 'ذاكر بطريقة أذكى', 'فلاش كاردز بتفتكر إنت ناسي إيه، وامتحان تجريبي بتايمر من كل التجارب.'],
    ['#xpChip', 'تقدّمك وإنجازاتك', 'كل حاجة بتعملها بتديك XP، وفيه 22 إنجاز تفتحهم وستريك أيام.'],
    ['#setBtn', 'الإعدادات', 'الأصوات، حجم الخط، المظهر، وتثبيت المعمل كتطبيق يشتغل من غير نت.']
  ].filter(([sel]) => { const el = $(sel); return el && el.offsetParent !== null; });
  if (!steps.length) return;
  let i = 0; const ov = h(`<div class="tour-ov"><div class="tour-spot"></div><div class="tour-tip" role="dialog"><small></small><b></b><p></p><div class="row-btns"><button class="btn sm ghost" data-t="skip" data-sfx="close">تخطي</button><button class="btn sm primary" data-t="next">التالي ←</button></div></div></div>`);
  document.body.append(ov);
  const place = () => {
    const [sel, t, p] = steps[i], el = $(sel); el.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
    setTimeout(() => {
      const r = el.getBoundingClientRect(), pad = 10, sp = $('.tour-spot', ov), tip = $('.tour-tip', ov);
      // moved with transform, not left/top: no layout shift (CLS) while the spotlight travels
      Object.assign(sp.style, { transform: `translate(${r.left - pad}px, ${r.top - pad}px)`, width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
      $('small', tip).textContent = `${i + 1} / ${steps.length}`; $('b', tip).textContent = t; $('p', tip).textContent = p;
      $('[data-t=next]', tip).textContent = i === steps.length - 1 ? 'يلا نبدأ ✓' : 'التالي ←';
      const below = r.bottom + 200 < innerHeight; tip.style.top = (below ? r.bottom + 18 : Math.max(12, r.top - tip.offsetHeight - 18)) + 'px';
      tip.style.left = Math.min(innerWidth - tip.offsetWidth - 12, Math.max(12, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
      tip.classList.remove('pop'); void tip.offsetWidth; tip.classList.add('pop');
    }, reduceMotion() ? 0 : 380);
  };
  const end = () => { store.set('toured', true); ov.classList.add('out'); setTimeout(() => ov.remove(), 300); };
  ov.addEventListener('click', e => { const t = e.target.closest('[data-t]')?.dataset.t; if (t === 'skip') end(); if (t === 'next') { if (++i >= steps.length) { end(); confetti({ n: 80 }); sfx('success'); } else place(); } });
  place();
}

/* ---------------- continue where you left off ---------------- */
export function continueCard(EXPS) {
  const last = store.get('last', null); if (!last) return '';
  const e = EXPS.find(x => x.id === last.id); if (!e) return '';
  return `<a class="continue" href="#/exp/${e.id}" style="--hue:${e.hue}"><span class="c-ico">↺</span><span><small>كمّل من مكان ما وقفت</small><b>${e.ar}</b></span><span class="go">←</span></a>`;
}

/* ---------------- experiment extras ---------------- */
export function vivaHTML(e) {
  const qs = VIVA[e.id] || [];
  return `<div class="viva">${qs.map(([q, a], i) => `<details class="viva-q" data-reveal style="--d:${i % 5}"><summary><span class="vn">${i + 1}</span><span>${q}</span><i>+</i></summary><div class="viva-a">${a}${canSpeak() ? `<button class="btn sm ghost say" data-say="${i}" data-sfx="none">${ic('sound')} اسمع</button>` : ''}</div></details>`).join('')}</div>
    <div class="row-btns"><a class="btn" href="#/learn">🃏 راجعهم كفلاش كاردز</a></div>`;
}
export function wireViva(e, root) {
  root.addEventListener('toggle', ev => { if (ev.target.matches('.viva-q')) sfx(ev.target.open ? 'open' : 'close'); }, true);
  root.addEventListener('click', ev => { const b = ev.target.closest('[data-say]'); if (!b) return; ev.preventDefault(); const [q, a] = VIVA[e.id][+b.dataset.say]; speak(q + '. ' + a); });
}
export function prepHTML(e) {
  const items = e.tools[0].replace(/\.$/, '').split(/[،,]\s*|\sو(?=\S)/).map(s => s.trim()).filter(s => s.length > 1);
  const st = store.get('prep:' + e.id, {});
  return `<div class="prep">
    <div class="card" data-reveal><h3><i>${ic('check')}</i>جاهز للمعمل؟ <small class="muted">— اتأكد إن كل الأدوات قدامك</small></h3>
      <div class="prep-list">${items.map((t, i) => `<label class="prep-i ${st[i] ? 'on' : ''}"><input type="checkbox" data-prep="${i}" ${st[i] ? 'checked' : ''}><i></i><span>${t}</span></label>`).join('')}</div>
      <div class="prep-meter"><i style="--p:${items.length ? Object.values(st).filter(Boolean).length / items.length * 100 : 0}%"></i></div></div>
    <div class="card" data-reveal style="--d:1"><h3><i>${ic('printer')}</i>ورقة قراءات فاضية</h3><p class="muted">اطبعها وخدها المعمل الحقيقي: فيها أعمدة الجدول والثوابت اللي هتحتاجها ومكان للجراف.</p>
      <button class="btn primary" data-sheet>اطبع ورقة القراءات</button></div></div>`;
}
export function wirePrep(e, root, loadSim) {
  const k = 'prep:' + e.id, st = store.get(k, {}), n = $$('[data-prep]', root).length;
  root.addEventListener('change', ev => { const c = ev.target.closest('[data-prep]'); if (!c) return; st[c.dataset.prep] = c.checked; store.set(k, st); c.parentElement.classList.toggle('on', c.checked); const done = Object.values(st).filter(Boolean).length; $('.prep-meter i', root).style.setProperty('--p', done / n * 100 + '%'); if (done === n) { sfx('success'); confetti({ n: 60 }); toast('كل الأدوات جاهزة — يلا على المعمل 🧪', 'ok'); } });
  root.addEventListener('click', async ev => { if (!ev.target.closest('[data-sheet]')) return; const sim = await loadSim(e.id); if (sim) blankSheet(e, sim); });
}
function blankSheet(e, sim) {
  const A = sim.analysis, rows = Math.max(8, A.minRows || 0), info = store.get('report', {});
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>ورقة قراءات — ${e.ar}</title><style>
    body{font-family:'IBM Plex Sans Arabic',system-ui,sans-serif;margin:24px;color:#111} h1{font-size:20px;margin:0} .en{color:#666;font:12px monospace}
    table{width:100%;border-collapse:collapse;margin:14px 0} th,td{border:1px solid #999;padding:8px;text-align:center;font-size:13px;height:26px} th{background:#f1f1f1}
    .meta{display:flex;gap:24px;font-size:13px;margin:10px 0} .meta span{flex:1;border-bottom:1px dotted #999;padding-bottom:4px}
    .graph{height:330px;border:1px solid #999;background-image:linear-gradient(#ddd 1px,transparent 1px),linear-gradient(90deg,#ddd 1px,transparent 1px);background-size:5mm 5mm}
    .f{font-size:13px} .foot{font-size:10px;color:#888;text-align:center;margin-top:14px}</style></head><body>
    <h1>${e.manual}: ${e.ar}</h1><div class="en">${e.en}</div>
    <div class="meta"><span>الاسم: ${info.name || ''}</span><span>الكود: ${info.code || ''}</span><span>المجموعة: ${info.group || ''}</span><span>التاريخ:</span></div>
    <p class="f"><b>الهدف:</b> ${e.aim[0]}</p>
    <p class="f">${A.fields.map(f => `${f.label} = ……………`).join(' &nbsp;·&nbsp; ')}</p>
    <table><thead><tr><th>#</th>${A.cols.map(c => `<th>${c}</th>`).join('')}${A.derived.map(c => `<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${Array.from({ length: rows }, (_, i) => `<tr><td>${i + 1}</td>${'<td></td>'.repeat(A.cols.length + A.derived.length)}</tr>`).join('')}</tbody></table>
    <div class="graph"></div><p class="f"><b>النتيجة:</b> ………………………………… &nbsp; <b>نسبة الخطأ:</b> ……………</p>
    <div class="foot">Physics Lab Studio — Designed &amp; developed by Morfi</div><script>onload=()=>setTimeout(()=>print(),300)<\/script></body></html>`;
  const w = window.open('', '_blank'); if (!w) return toast('افتح النوافذ المنبثقة (popups) عشان الطباعة', 'warn');
  w.document.write(html); w.document.close(); track('tool', { id: 'sheet' });
}
export function notesHTML(e) {
  return `<div class="card notes" data-reveal><textarea id="notesIn" rows="6" placeholder="اكتب ملاحظاتك: قراءاتك الحقيقية، أسئلة للمعيد، حاجات تفتكرها…">${(store.get('notes:' + e.id, '') || '').replace(/</g, '&lt;')}</textarea><div class="notes-foot"><span class="muted sm" id="notesState">بتتحفظ لوحدها على الجهاز ده</span><span class="mono sm" id="notesCount"></span></div></div>`;
}
export function wireNotes(e, root) {
  const t = $('#notesIn', root); if (!t) return; let tm;
  const cnt = () => $('#notesCount', root).textContent = t.value.trim() ? t.value.trim().split(/\s+/).length + ' كلمة' : '';
  cnt();
  t.addEventListener('input', () => { cnt(); clearTimeout(tm); $('#notesState', root).textContent = 'بيتحفظ…'; tm = setTimeout(() => { $('#notesState', root).textContent = store.set('notes:' + e.id, t.value) ? '✔ اتحفظ' : '⚠ مااتحفظتش — مساحة المتصفح مليانة'; if (t.value.trim().length > 20) track('note', { id: e.id }); }, 500); });
}
/* read-aloud buttons on long text cards */
export function sayButtons(root) {
  if (!canSpeak()) return;
  $$('.prose[data-say-src]', root).forEach(card => {
    const SAY = ic('sound') + ' اسمع'; const b = h(`<button class="btn sm ghost say-card" data-sfx="none" aria-label="اقرا بصوت عالي">${SAY}</button>`); card.prepend(b);
    b.onclick = () => { if (b.classList.toggle('on')) { speak(card.innerText.replace('اسمع', '')); b.textContent = '■ وقّف'; } else { stopSpeak(); b.innerHTML = SAY; } };
  });
}
