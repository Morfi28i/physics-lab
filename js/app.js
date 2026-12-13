/* ============================================================
   app.js — router + pages (home, experiment, tools, report, about)
   Routes:  #/  ·  #/exp/<id>[/<section>]  ·  #/tools  ·  #/report  ·  #/about
   ============================================================ */
import { ic } from './icons.js';
import { $, $$, h, store, fitCanvas, palette, renderMath, countUp, toast, reduceMotion, clamp, latinDigits } from './lib.js';
import { EXPS } from './data.js';
import { SOLVED } from './solved.js';
import { renderSolve } from './solve.js';
import { createLab } from './lab.js';
import { renderTools, renderReport, GLOSS, FORMULAS } from './tools.js';
import { renderMoreTools } from './tools2.js';
import { sfx, haptic, confetti, confettiFrom, wireUI, stopSpeak } from './sfx.js';
import { track, renderProgress, paintXpChip } from './progress.js';
import { renderFlashcards, renderExam } from './learn.js';
import { initPWA, initErrorNet, applyPrefs, paintSnd, setMute, openSettings, shortcutsSheet, tour, continueCard, vivaHTML, wireViva, prepHTML, wirePrep, notesHTML, wireNotes, sayButtons } from './extras.js';

const app = $('#app');
const PORTFOLIO = 'https://morfi28i.github.io/portfolio/';
const simCache = {};
/* a failed import is not cached (offline blip / server restart) so the retry button can load it again */
async function loadSim(id) { if (!simCache[id]) simCache[id] = import(`./sims/${id}.js`).catch(() => new Promise(r => setTimeout(r, 1500)).then(() => import(`./sims/${id}.js?retry=${Date.now()}`))).then(m => m.default).catch(e => { console.error('[sim load]', id, e); delete simCache[id]; return null; }); return simCache[id]; }
const hueOf = e => e.hue || '#ffb547';
let cleanup = [];
const onCleanup = fn => cleanup.push(fn);

/* progress = experiment has ≥ 3 rows recorded / quiz done */
function progressOf(e) { const d = store.get('data:' + e.id, null); const n = d?.rows?.length || 0; const q = store.get('quiz:' + e.id, null); return { n, quiz: q?.score, done: n >= 3 }; }

/* ============================ HOME ============================ */
function home() {
  const totalRows = EXPS.reduce((a, e) => a + progressOf(e).n, 0), doneN = EXPS.filter(e => progressOf(e).done).length;
  const words = ['المعمل', 'اللي', 'بيتعمل', '<span class="acc">قدامك</span>'];
  app.innerHTML = `
  <section class="hero">
    <canvas id="heroCv" aria-hidden="true"></canvas>
    <div class="wrap hero-in">
      <h1>${words.map((w, i) => `<span class="w"><span style="--i:${i}">${w}</span></span>`).join(' ')}</h1>
      <p class="lead">كل تجربة من تجارب معمل الفيزياء بتتعمل قدامك بمحاكاة حقيقية بقوانين الفيزياء — تتفرج عليها وهي بتتعمل خطوة بخطوة، أو تعملها بإيدك وتسجّل قراءاتك، والجدول والجراف ونسبة الخطأ بيطلعوا لوحدهم. متطابق مع ملفات المعمل.</p>
      <div class="hero-cta"><a class="btn primary" href="#/exp/${EXPS[0].id}">ابدأ أول تجربة ←</a><a class="btn" href="#experiments">كل التجارب</a></div>
      ${continueCard(EXPS)}
      <div class="hero-stats">
        <div><b data-count="8">0</b><span>تجارب كاملة</span></div>
        <div><b data-count="${EXPS.reduce((a, e) => a + e.steps.length, 0)}">0</b><span>خطوة من المادة</span></div>
        <div><b data-count="${totalRows}">0</b><span>قراءة سجّلتها</span></div>
        <div><b data-count="${doneN}">0</b><span>تجربة خلصتها</span></div>
      </div>
    </div>
    <div class="scroll-cue" aria-hidden="true"></div>
  </section>
  <div class="marquee" aria-hidden="true"><div class="marquee-track">${[0, 1].map(() => EXPS.map(e => `<span><b>${e.key}</b> · ${e.en}</span>`).join('')).join('')}</div></div>
  <section class="sec" id="experiments"><div class="wrap">
    <div class="sec-h" data-reveal><div><h2>اختار تجربتك</h2></div><p>كل كارت بيوريك التجربة شغالة. ادخل على أي واحدة: هتلاقي المعمل الافتراضي، النظرية، الاشتقاق، الخطوات، الحسابات، واختبار سريع.</p></div>
    <div class="exp-grid">${EXPS.map((e, i) => { const p = progressOf(e); return `
      <a class="exp-card" href="#/exp/${e.id}" style="--hue:${hueOf(e)};--d:${i % 4}" data-reveal data-tilt>
        ${p.n ? `<span class="prog ${p.done ? 'done' : ''}">${p.done ? '✓ ' : ''}${p.n} قراءة</span>` : ''}
        <canvas data-thumb="${e.id}"></canvas>
        <div class="body"><div class="num"><span>${String(i + 1).padStart(2, '0')} / 08</span><em>${e.tag}</em></div>
        <h3>${e.ar}</h3><div class="en">${e.en}</div>
        <div class="key"><span>${e.key}</span><span class="go">←</span></div></div>
      </a>`; }).join('')}</div>
  </div></section>
  <section class="sec" style="padding-top:0"><div class="wrap">
    <div class="sec-h" data-reveal><div><h2>ذاكر وراجع</h2></div><p>مش بس معمل: فلاش كاردز بتفتكر إنت ناسي إيه، امتحان تجريبي بتايمر، أسئلة الشفوي لكل تجربة، وتقدّم وإنجازات.</p></div>
    <div class="home-tiles">
      <a class="home-tile" href="#/learn" data-reveal style="--d:0"><span class="ht-ico">${ic('cards')}</span><b>فلاش كاردز</b><small>${EXPS.length * 6 + EXPS.reduce((a, e) => a + e.quiz.length, 0) + GLOSS.length + FORMULAS.length} كارت بنظام التكرار المتباعد</small></a>
      <a class="home-tile" href="#/exam" data-reveal style="--d:1"><span class="ht-ico">${ic('timer')}</span><b>امتحان تجريبي</b><small>أسئلة عشوائية من كل التجارب بتايمر</small></a>
      <a class="home-tile" href="#/progress" data-reveal style="--d:2"><span class="ht-ico">${ic('award')}</span><b>تقدّمي</b><small>مستوى، ستريك، و22 إنجاز</small></a>
      <a class="home-tile" href="#/tools" data-reveal style="--d:3"><span class="ht-ico">${ic('tools')}</span><b>الأدوات</b><small>راسم جراف، انتشار الخطأ، ساعة إيقاف…</small></a>
    </div>
  </div></section>
  <section class="sec" style="padding-top:0"><div class="wrap">
    <div class="sec-h" data-reveal><div><h2>إزاي تستخدمه</h2></div></div>
    <div class="how">
      <div data-reveal style="--d:0"><span class="ico">${ic('play')}</span><h3>شاهد التجربة</h3><p>العرض بيعمل التجربة لوحده بنفس خطوات المادة، مع شرح لكل خطوة، والقراءات بتتسجل قدامك.</p></div>
      <div data-reveal style="--d:1"><span class="ico">${ic('hand')}</span><h3>اعملها بنفسك</h3><p>غيّر الأطوال والكتل والزوايا، شغّل السخان، أسقط الكرة، اطرق الشوكة… وسجّل قراءاتك بزرار واحد.</p></div>
      <div data-reveal style="--d:2"><span class="ico">${ic('chart')}</span><h3>طلّع النتيجة</h3><p>الجدول والجراف والميل ونسبة الخطأ بيتحسبوا لحظياً. تقدر تكتب قراءاتك الحقيقية من المعمل وتطبع تقرير.</p></div>
    </div>
  </div></section>
  ${aboutBlock()}`;
  heroCanvas($('#heroCv'));
  $$('[data-count]').forEach(el => countUp(el, +el.dataset.count, 1600));
  thumbs();
  tilt();
  setTimeout(() => tour(), 1400);
}

function aboutBlock() {
  return `<section class="sec" id="about"><div class="wrap">
    <div class="dev" data-reveal>
      <div class="dev-av">M</div>
      <div>
        <h2>Morfi</h2>
        <p class="role">Motion designer · Video editor · Web developer</p>
        <p>مورفي موشن ديزاينر ومونتير بخبرة 3 سنين، وويب ديزاينر وديفلوبر. المشروع ده اتعمل عشان يحوّل معمل الفيزياء من ورق وجداول لتجربة بتتحرك قدامك — كل حركة فيه محسوبة بالفيزياء الحقيقية.</p>
        <div class="chips"><span>Motion Design</span><span>Video Editing</span><span>Web Design</span><span>Front-end</span></div>
        <div class="links"><a class="btn primary" href="${PORTFOLIO}" target="_blank" rel="noopener">شوف البورتفوليو ↗</a></div>
      </div>
    </div>
  </div></section>`;
}

/* hero: oscilloscope traces + drifting formula glyphs */
function heroCanvas(cv) {
  const hero = cv.parentElement;
  const formulas = ['T = 2π√(L/g)', 'F = −kx', 'Q = mL', 'Q = mcΔT', 'dT/dt = −K(T−Tₐ)', 'F = 6πηrv', 'γ = hρgr/2', 'v = λF'];
  formulas.forEach((f, i) => { const el = h(`<span class="formula-float">${f}</span>`); el.style.cssText = `left:${8 + (i * 37) % 80}%;top:${12 + (i * 23) % 70}%;animation-delay:${.4 + i * .15}s`; el.dataset.depth = (i % 3) + 1; hero.append(el); });
  let mx = 0, my = 0;
  const mv = e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; };
  addEventListener('pointermove', mv); onCleanup(() => removeEventListener('pointermove', mv));
  let raf;
  const loop = t => {
    if (!cv.isConnected) return;
    const { ctx, w, h: hh } = fitCanvas(cv, 1.5), P = palette(); ctx.clearRect(0, 0, w, hh);
    const tt = reduceMotion() ? 0 : t / 1000;
    const lines = [{ c: P.accent, a: .55, f: 1.2, A: 46, y: .62 }, { c: P.d1, a: .3, f: 2.1, A: 28, y: .7 }, { c: P.d4, a: .22, f: .7, A: 64, y: .78 }];
    lines.forEach((L, k) => {
      ctx.strokeStyle = L.c; ctx.globalAlpha = L.a; ctx.lineWidth = k ? 1.4 : 2.2; ctx.beginPath();
      for (let x = 0; x <= w; x += 4) { const u = x / w; const env = Math.exp(-((u - .5 - mx * .3) ** 2) * 3); const y = hh * (L.y + my * .03) + Math.sin(u * 14 * L.f - tt * (1.2 + k * .5)) * L.A * env * (0.6 + .4 * Math.sin(tt * .7 + k)); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    // pendulum silhouette on the left side
    const px = w * .12, top = 0, L = hh * .55, th = .35 * Math.sin(tt * 1.3);
    ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px + L * Math.sin(th), top + L * Math.cos(th)); ctx.stroke();
    ctx.fillStyle = P.accent; ctx.globalAlpha = .9; ctx.shadowColor = P.accent; ctx.shadowBlur = 30; ctx.beginPath(); ctx.arc(px + L * Math.sin(th), top + L * Math.cos(th), 12, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    $$('.formula-float', hero).forEach(el => el.style.transform = `translate(${mx * -24 * el.dataset.depth}px, ${my * -18 * el.dataset.depth + Math.sin(tt + +el.dataset.depth) * 6}px)`);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop); onCleanup(() => cancelAnimationFrame(raf));
}

/* live thumbnails on cards (only those on screen) */
function thumbs() {
  const cvs = $$('[data-thumb]'), vis = new Set();
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? vis.add(e.target) : vis.delete(e.target))); cvs.forEach(c => io.observe(c));
  const mods = {}; EXPS.forEach(e => loadSim(e.id).then(m => mods[e.id] = m));
  let raf; const loop = t => {
    if (!cvs[0]?.isConnected) return io.disconnect();
    const P = palette();
    vis.forEach(cv => { const m = mods[cv.dataset.thumb]; if (!m?.thumb) return; const { ctx, w, h: hh } = fitCanvas(cv, 1.5); ctx.clearRect(0, 0, w, hh); P.hue = cv.closest('.exp-card').style.getPropertyValue('--hue'); m.thumb(ctx, w, hh, reduceMotion() ? 1 : t / 1000, P); });
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop); onCleanup(() => { cancelAnimationFrame(raf); io.disconnect(); });
}
function tilt() {
  $$('[data-tilt]').forEach(c => {
    c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%'); if (!reduceMotion()) c.style.transform = `perspective(900px) rotateX(${(.5 - y) * 6}deg) rotateY(${(x - .5) * 8}deg) translateY(-4px)`; });
    c.addEventListener('pointerleave', () => c.style.transform = '');
  });
}

/* ============================ EXPERIMENT ============================ */
const SECTIONS = [['lab', 'المعمل الافتراضي'], ['results', 'النتايج والحسابات'], ['theory', 'النظرية'], ['derivation', 'الاشتقاق'], ['steps', 'خطوات العمل'], ['prep', 'جاهز للمعمل؟'], ['tips', 'نصايح وأمان'], ['corrections', 'مطابقة المادة'], ['viva', 'أسئلة الشفوي'], ['quiz', 'اختبر نفسك'], ['notes', 'ملاحظاتي']];
const N = k => String(SECTIONS.findIndex(x => x[0] === k) + 1).padStart(2, '0');
async function expPage(id, section) {
  const i = EXPS.findIndex(e => e.id === id); if (i < 0) return notFound();
  const e = EXPS[i], prev = EXPS[(i + EXPS.length - 1) % EXPS.length], next = EXPS[(i + 1) % EXPS.length];
  document.title = `${e.ar} | معمل الفيزياء`;
  store.set('last', { id: e.id, at: Date.now() }); track('visit', { id: e.id });
  const words = e.ar.split(' ');
  app.innerHTML = `<div style="--hue:${hueOf(e)}">
  <section class="xhero"><div class="wrap">
    <div class="crumbs"><a href="#/">الرئيسية</a> / <a href="#/#experiments">التجارب</a> / <span>${e.manual}</span></div>
    <h1>${words.map((w, k) => `<span class="w"><span style="--i:${k}">${w}</span></span>`).join(' ')}</h1>
    <p class="en">${e.en}</p>
    <div class="xmeta"><span class="pill">${ic('book')} <b>${e.manual}</b> في ملف المحاضرات</span><span class="pill">${ic('clock')} ${e.time}</span><span class="pill">${ic('gauge')} ${e.level}</span><span class="pill">${ic('key')} <b>${e.key}</b></span><a class="pill" href="pdf/${e.pdf}" target="_blank" rel="noopener">${ic('file')} افتح الـ PDF الأصلي ↗</a></div>
    <div class="aim"><div data-reveal><h2>AIM · الهدف</h2><p>${e.aim[0]}</p><p class="en-t">${e.aim[1]}</p></div><div data-reveal style="--d:1"><h2>TOOLS · الأدوات</h2><p>${e.tools[0]}</p><p class="en-t">${e.tools[1]}</p></div></div>
  </div></section>
  <nav class="subnav" aria-label="أقسام التجربة"><div class="wrap">${SECTIONS.map(([k, l]) => `<a href="#/exp/${e.id}/${k}" data-sec="${k}">${l}</a>`).join('')}</div></nav>
  <section class="xsec" id="s-lab"><div class="wrap"><h2><span class="n">${N('lab')}</span>المعمل الافتراضي</h2><p class="sub">اختار «شاهد التجربة» عشان تتعمل قدامك، أو «اعملها بنفسك» وتحكّم في كل حاجة. اسحب الحاجات بإيدك أو بالماوس لما يكون ده متاح.</p><div id="labHost"></div></div></section>
  <section class="xsec" id="s-results"><div class="wrap"><h2><span class="n">${N('results')}</span>النتايج والحسابات</h2><p class="sub">القراءات اللي بتسجلها بتنزل هنا. تقدر تعدّلها أو تكتب قراءاتك الحقيقية من المعمل — كل حاجة بتتحسب لحظياً وبتتحفظ.</p><div id="resHost"></div></div></section>
  <section class="xsec" id="s-theory"><div class="wrap"><h2><span class="n">${N('theory')}</span>النظرية</h2><div class="card prose" data-reveal data-say-src>${e.theory}</div>${figHTML(e.id)}</div></section>
  <section class="xsec" id="s-derivation"><div class="wrap"><h2><span class="n">${N('derivation')}</span>الاشتقاق والقوانين</h2><div class="card prose deriv" data-reveal data-say-src>${e.derivation}<div class="why">${e.why}</div></div></div></section>
  ${SOLVED[e.id] ? `<div class="wrap"><a class="sx-cta card" data-reveal href="#/solve/${e.id}/solved"><span class="sx-cta-i">${ic('trophy')}</span><span class="sx-cta-t"><b>حل كأنك في الامتحان <small>Solve it like the exam</small></b><span>مسألتين محلولتين بالخطوات: الهدف ← النظرية ← الأدوات ← الخطوات ← النتايج، وأسئلة بأرقام جديدة تحلّها بنفسك وتتصحّح.</span></span><span class="sx-cta-go" aria-hidden="true">←</span></a></div>` : ''}
  <section class="xsec" id="s-steps"><div class="wrap"><h2><span class="n">${N('steps')}</span>خطوات العمل</h2><p class="sub">دوس على الخطوة لما تخلصها في المعمل الحقيقي — بتتحفظ.</p>
    ${e.caution ? `<div class="caution">${e.caution}</div>` : ''}
    <ol class="steps-big">${e.steps.map((s, k) => `<li data-step="${k}" data-reveal style="--d:${k % 5}"><span class="c">${k + 1}</span><span class="txt">${s}</span></li>`).join('')}</ol></div></section>
  <section class="xsec" id="s-prep"><div class="wrap"><h2><span class="n">${N('prep')}</span>جاهز للمعمل؟</h2>${prepHTML(e)}</div></section>
  <section class="xsec" id="s-tips"><div class="wrap"><h2><span class="n">${N('tips')}</span>نصايح وأمان</h2>
    <div class="cards2"><div class="card" data-reveal><h3><i>${ic('spark')}</i>نصايح عشان النتيجة تطلع مظبوطة</h3><ul class="side-list">${e.tips.map(t => `<li>${t}</li>`).join('')}</ul></div>
    <div class="card" data-reveal style="--d:1"><h3><i>${ic('alert')}</i>الأمان</h3><ul class="side-list safety">${e.safety.map(t => `<li>${t}</li>`).join('')}</ul></div></div></div></section>
  <section class="xsec" id="s-corrections"><div class="wrap"><h2><span class="n">${N('corrections')}</span>مطابقة المادة</h2><p class="sub">راجعت ملف الـ PDF سطر بسطر. دي الحاجات اللي محتاجة انتباه أو فيها غلط في المادة نفسها:</p>
    <div class="corr">${(e.corrections || []).map((c, k) => `<div class="corr-item" data-reveal style="--d:${k}"><div class="tag">${c[0]}</div><div class="was">${c[1]}</div><div class="fix">${c[2]}</div></div>`).join('')}</div>
    ${e.notes?.length ? `<div class="card prose" style="margin-top:14px" data-reveal><h3><i>ℹ</i>ملاحظات</h3><ul>${e.notes.map(n => `<li>${n}</li>`).join('')}</ul></div>` : ''}</div></section>
  <section class="xsec" id="s-viva"><div class="wrap"><h2><span class="n">${N('viva')}</span>أسئلة الشفوي</h2><p class="sub">الأسئلة اللي المعيد بيسألها غالباً في المناقشة — دوس على السؤال عشان تشوف الإجابة.</p>${vivaHTML(e)}</div></section>
  <section class="xsec" id="s-quiz"><div class="wrap"><h2><span class="n">${N('quiz')}</span>اختبر نفسك</h2><div class="quiz" id="quiz"></div></div></section>
  <section class="xsec" id="s-notes"><div class="wrap"><h2><span class="n">${N('notes')}</span>ملاحظاتي</h2>${notesHTML(e)}</div></section>
  <div class="wrap pager-big"><a href="#/exp/${prev.id}"><small>→ التجربة اللي قبلها</small><b>${prev.ar}</b></a><a href="#/exp/${next.id}"><small>التجربة اللي بعدها ←</small><b>${next.ar}</b></a></div>
  </div>`;
  renderMath(app);
  steps(e); quiz(e); subnavSpy();
  wireViva(e, $('#s-viva')); wirePrep(e, $('#s-prep'), loadSim); wireNotes(e, $('#s-notes')); sayButtons(app);
  const sim = await loadSim(e.id);
  if (!app.contains($('#labHost'))) return;
  if (!sim) { $('#labHost').innerHTML = `<div class="card err-card" role="alert"><b>${ic('alert')} المعمل الافتراضي مااتحمّلش</b><p class="muted">غالبًا النت فصل أو السيرفر مش شغال. باقي الصفحة شغال عادي.</p><button class="btn primary" data-retry-sim>جرّب تاني</button></div>`; $('[data-retry-sim]').onclick = () => route(); }
  else createLab({ exp: e, sim, stageHost: $('#labHost'), resultsHost: $('#resHost') });
  if (section) requestAnimationFrame(() => $('#s-' + section)?.scrollIntoView({ behavior: 'instant', block: 'start' }));
}
function steps(e) {
  const k = 'steps:' + e.id, st = store.get(k, {});
  $$('.steps-big li').forEach(li => { const i = li.dataset.step; if (st[i]) li.classList.add('done'); li.addEventListener('click', () => { st[i] = !st[i]; li.classList.toggle('done', st[i]); store.set(k, st); sfx(st[i] ? 'right' : 'toggle'); haptic('tap'); if (st[i]) track('step'); if (e.steps.every((_, j) => st[j])) { confettiFrom(li, { n: 70 }); sfx('success'); } }); });
}
function quiz(e) {
  const root = $('#quiz'), ans = {};
  root.innerHTML = e.quiz.map(([q, opts], i) => `<div class="q" data-reveal style="--d:${i}"><p>${i + 1}. ${q}</p><div class="opts">${opts.map((o, j) => `<button data-q="${i}" data-o="${j}">${o}</button>`).join('')}</div></div>`).join('') + `<div class="q-score" id="qScore"></div>`;
  root.addEventListener('click', ev => {
    const b = ev.target.closest('[data-q]'); if (!b || b.disabled) return;
    const i = +b.dataset.q, j = +b.dataset.o, right = e.quiz[i][2]; ans[i] = j === right;
    $$(`[data-q="${i}"]`, root).forEach(x => { x.disabled = true; if (+x.dataset.o === right) x.classList.add('right'); });
    if (j !== right) b.classList.add('wrong');
    sfx(j === right ? 'right' : 'wrong'); haptic(j === right ? 'right' : 'wrong');
    const n = Object.keys(ans).length;
    if (n === e.quiz.length) { const s = Object.values(ans).filter(Boolean).length; store.set('quiz:' + e.id, { score: s }); track('quiz', { id: e.id, score: s, total: n }); if (s === n) { confettiFrom($('#quiz'), { n: 160 }); sfx('success'); }
      $('#qScore').innerHTML = `النتيجة: <b>${s} / ${n}</b> ${s === n ? '🎉 ممتاز!' : ''} <button class="btn sm" id="qAgain">حاول تاني</button>`; $('#qAgain').onclick = () => quiz(e); }
  });
  reveal();
}
function subnavSpy() {
  const links = $$('.subnav a'); const secs = SECTIONS.map(([k]) => $('#s-' + k));
  links.forEach(a => a.addEventListener('click', ev => { ev.preventDefault(); $('#s-' + a.dataset.sec).scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' }); history.replaceState(null, '', a.getAttribute('href')); }));
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { const k = en.target.id.slice(2); links.forEach(a => a.classList.toggle('on', a.dataset.sec === k)); $(`.subnav a.on`)?.scrollIntoView({ block: 'nearest', inline: 'center' }); } }), { rootMargin: '-45% 0px -50% 0px' });
  secs.forEach(s => s && io.observe(s)); onCleanup(() => io.disconnect());
}

/* ============================ OTHER PAGES ============================ */
function toolsPage() { document.title = 'الأدوات | معمل الفيزياء'; app.innerHTML = `<section class="xhero" style="--hue:var(--accent)"><div class="wrap"><h1>الأدوات</h1><p class="sub" style="color:var(--muted)">كل اللي تحتاجه جنبك في المعمل.</p></div></section><div class="wrap" id="toolsHost"></div>`; renderTools($('#toolsHost'), EXPS); renderMoreTools($('#toolsHost')); }
const pageHero = (kicker, title, sub) => `<section class="xhero" style="--hue:var(--accent)"><div class="wrap"><h1>${title.split(' ').map((w, k) => `<span class="w"><span style="--i:${k}">${w}</span></span>`).join(' ')}</h1>${sub ? `<p class="sub" style="color:var(--muted)">${sub}</p>` : ''}</div></section>`;
function learnPage() { document.title = 'فلاش كاردز | معمل الفيزياء'; app.innerHTML = pageHero('FLASHCARDS', 'فلاش كاردز', 'اختار مجموعة. الكروت اللي بتغلط فيها بترجعلك أسرع، واللي عارفها بتبعد (تكرار متباعد).') + `<div class="wrap page-pad" id="lHost"></div>`; renderFlashcards($('#lHost'), EXPS); }
function solvePage(id, mode) {
  document.title = 'حل كأنك في الامتحان | معمل الفيزياء';
  app.innerHTML = pageHero('SOLVE LIKE THE EXAM', 'حل كأنك في الامتحان', 'كل تجربة ليها مسألتين محلولتين بخطوات الامتحان بالترتيب: الهدف ← النظرية ← الأدوات ← الخطوات ← النتايج. وفي «حلّها بنفسك» سؤال بأرقام جديدة كل مرة: حلّه في ورقة، اكتب الناتج، واتصحّحلك.') + `<div class="wrap page-pad" id="sxHost"></div>`;
  renderSolve($('#sxHost'), id, mode, { onCheck: ok => { sfx(ok ? 'success' : 'wrong'); haptic(ok ? 'right' : 'wrong'); } });
}
function examPage() { document.title = 'امتحان تجريبي | معمل الفيزياء'; app.innerHTML = pageHero('MOCK EXAM', 'امتحان تجريبي') + `<div class="wrap page-pad" id="eHost"></div>`; renderExam($('#eHost'), EXPS); }
function progressPage() { document.title = 'تقدّمي | معمل الفيزياء'; app.innerHTML = pageHero('MY PROGRESS', 'تقدّمي', 'كل حاجة محفوظة على جهازك. صدّرها من الأدوات ← نسخة احتياطية عشان تنقلها.') + `<div class="wrap page-pad" id="pHost"></div>`; renderProgress($('#pHost'), EXPS); $$('#pHost [data-count]').forEach(el => countUp(el, +el.dataset.count, 1300)); }
function reportPage() { document.title = 'تقرير المعمل | معمل الفيزياء'; track('tool', { id: 'report' }); app.innerHTML = `<section class="xhero" style="--hue:var(--accent)"><div class="wrap"><h1>تقرير المعمل</h1><p class="sub" style="color:var(--muted)">اختار التجارب واطبع تقرير فيه القراءات والجراف والنتايج — أو احفظه PDF.</p></div></section><div class="wrap" id="repHost"></div>`; renderReport($('#repHost'), EXPS, loadSim); }
function aboutPage() { document.title = 'عن المطوّر | معمل الفيزياء'; app.innerHTML = `<section class="xhero" style="--hue:var(--accent)"><div class="wrap"><h1>عن المشروع والمطوّر</h1></div></section>${aboutBlock()}
  <section class="sec" style="padding-top:0"><div class="wrap"><div class="card prose" data-reveal><h2><i>${ic('gear')}</i>إزاي اتبنى</h2><p>كل تجربة ليها محاكاة فيزيائية حقيقية بتتحسب كل frame: البندول بيتحل بمعادلته الكاملة (RK4)، الزنبرك بقانون هوك مع حد مرونة حقيقي، الشمع بتبريد نيوتن + حرارة كامنة، الكرة في الجلسرين بقوة ستوكس، والصوت بصوت حقيقي بيعلى عند الرنين. القراءات فيها خطأ قياس صغير زي المعمل الحقيقي.</p><p>المحتوى مترجم ومراجع على ملفات المعمل، وفي كل تجربة قسم «مطابقة المادة» فيه الأخطاء اللي لقيتها في الـ PDF نفسه وتصحيحها.</p></div></div></section>`; }
function notFound() { app.innerHTML = `<section class="sec"><div class="wrap" style="text-align:center"><h1 style="font:700 80px var(--f-mono)">404</h1><p>الصفحة دي مش موجودة.</p><a class="btn primary" href="#/">الرئيسية</a></div></section>`; }

/* ============================ ROUTER ============================ */
async function route() {
  cleanup.forEach(f => { try { f(); } catch (_) {} }); cleanup = [];
  stopSpeak(); $$('.dd.open').forEach(d => d.classList.remove('open'));
  const bar = $('#routeBar'); if (bar) { bar.classList.remove('go'); void bar.offsetWidth; bar.classList.add('go'); }
  if (route.booted) sfx('whoosh'); route.booted = true;
  $$('.formula-float').forEach(el => el.remove());
  const raw = location.hash.replace(/^#\/?/, '');
  if (raw && !raw.includes('/') && !['tools', 'report', 'about', 'learn', 'exam', 'solve', 'progress'].includes(raw)) { // in-page anchor like #experiments
    const t = document.getElementById(raw); if (t) { t.scrollIntoView({ behavior: 'smooth' }); return; }
  }
  const [page, id, sec] = raw.split('/');
  const go = async () => { try { await render(); } catch (err) { console.error('[route]', raw, err); app.innerHTML = `<section class="sec"><div class="wrap"><div class="card err-card" role="alert"><b>${ic('alert')} حصلت مشكلة وإحنا بنفتح الصفحة دي</b><p class="muted">جرّب تحدّث الصفحة. لو المشكلة فضلت، ارجع للرئيسية.</p><div class="row-btns"><button class="btn primary" data-reload>حدّث الصفحة</button><a class="btn" href="#/">الرئيسية</a></div></div></div></section>`; } };
  const render = async () => {
    document.title = 'معمل الفيزياء التفاعلي | Physics Lab Studio';
    if (!page || page.startsWith('#')) home();
    else if (page === 'exp') await expPage(id, sec);
    else if (page === 'tools') toolsPage();
    else if (page === 'report') reportPage();
    else if (page === 'about') aboutPage();
    else if (page === 'learn') learnPage();
    else if (page === 'exam') examPage();
    else if (page === 'solve') solvePage(id, sec);
    else if (page === 'progress') progressPage();
    else notFound();
    setDesc(page, id);
    const key = page === 'exam' || page === 'solve' ? 'learn' : (page || 'home');
    $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === key || (key === 'progress' && a.dataset.nav === 'learn' && !!a.closest('.top-nav'))));
    app.classList.remove('page-enter'); void app.offsetWidth; app.classList.add('page-enter');
    if (!sec && !(page === '' && raw.includes('#'))) scrollTo({ top: 0, behavior: 'instant' });
    if (raw.endsWith('#experiments')) $('#experiments')?.scrollIntoView();
    reveal(); $('.top-nav').classList.remove('open');
  };
  const same = route.last && route.last.split('/').slice(0, 3).join('/') === ['exp', id].join('/') && page === 'exp' && route.lastId === id;
  route.last = raw; route.lastId = id;
  if (same && sec) { $('#s-' + sec)?.scrollIntoView({ behavior: 'smooth' }); return; }
  if (document.startViewTransition && !reduceMotion() && !document.hidden) { try { const vt = document.startViewTransition(go); [vt.ready, vt.updateCallbackDone, vt.finished].forEach(p => p.catch(() => {})); } catch (_) { go(); } } else go();
}
function reveal() {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('[data-reveal]:not(.in)').forEach(el => io.observe(el));
}

/* ============================ CHROME ============================ */
function chrome() {
  $('#expMenu').innerHTML = EXPS.map((e, i) => `<a href="#/exp/${e.id}"><i>${i + 1}</i>${e.ar}</a>`).join('');
  $('#themeBtn').onclick = () => { const t = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; const sw = () => { document.documentElement.dataset.theme = t; store.set('theme', t); $('meta[name=theme-color]').content = t === 'light' ? '#f5f3ee' : '#0b0d10'; }; if (document.startViewTransition && !reduceMotion() && !document.hidden) { try { const vt = document.startViewTransition(sw); [vt.ready, vt.updateCallbackDone, vt.finished].forEach(p => p.catch(() => {})); } catch (_) { sw(); } } else sw(); };
  $('#menuBtn').onclick = () => $('.top-nav').classList.toggle('open');
  $$('.dd-btn').forEach(b => b.onclick = e => { const d = e.currentTarget.parentElement; $$('.dd.open').forEach(x => x !== d && x.classList.remove('open')); d.classList.toggle('open'); });
  document.addEventListener('click', e => { if (!e.target.closest('.dd')) $$('.dd.open').forEach(x => x.classList.remove('open')); });
  $('#sndBtn').onclick = () => { setMute(!store.get('mute', false)); if (!store.get('mute')) sfx('success'); };
  $('#setBtn').onclick = () => openSettings(EXPS);
  paintXpChip(); document.addEventListener('pl:progress', paintXpChip);
  addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '?') shortcutsSheet();
    if (e.key === 'm' || e.key === 'M') $('#sndBtn').click();
    if (e.key === 't' || e.key === 'T') $('#themeBtn').click();
  });
  const glow = $('.cursor-glow'); addEventListener('pointermove', e => { glow.style.left = e.clientX + 'px'; glow.style.top = e.clientY + 'px'; }, { passive: true });
  addEventListener('scroll', () => { const m = document.documentElement.scrollHeight - innerHeight; $('#scrollLine').style.width = (m > 0 ? scrollY / m * 100 : 0) + '%'; }, { passive: true });
  // search
  const ov = $('#searchOv'), inp = $('#searchIn'), res = $('#searchRes');
  const idx = [...EXPS.flatMap(e => [{ t: e.ar, s: e.en + ' · ' + e.key, href: `#/exp/${e.id}` }, ...e.steps.map((st, k) => ({ t: strip(st), s: `${e.ar} · خطوة ${k + 1}`, href: `#/exp/${e.id}/steps` })), { t: strip(e.theory).slice(0, 240), s: `${e.ar} · النظرية`, href: `#/exp/${e.id}/theory` }, ...e.quiz.map(q => ({ t: q[0], s: `${e.ar} · اختبار`, href: `#/exp/${e.id}/quiz` }))]),
    ...GLOSS.map(([en, ar]) => ({ t: `${ar} — ${en}`, s: 'قاموس المصطلحات', href: '#/tools' })), ...FORMULAS.map(([n, f]) => ({ t: `${n}: ${f}`, s: 'ورقة القوانين', href: '#/tools' }))];
  function strip(s) { return s.replace(/<[^>]+>/g, '').replace(/\$+/g, '').replace(/\\[a-z]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  let back = null; // element to give focus back to when search closes (keyboard users must not get lost)
  const open = () => { if (!ov.hidden) return; back = document.activeElement; ov.hidden = false; inp.value = ''; res.innerHTML = ''; inp.focus(); };
  const close = () => { if (ov.hidden) return; ov.hidden = true; if (back && back.isConnected && back !== document.body) back.focus(); else inp.blur(); back = null; };
  $('#searchBtn').onclick = open; ov.addEventListener('click', e => e.target === ov && close());
  inp.addEventListener('input', () => {
    const q = inp.value.trim().toLowerCase(); if (!q) { res.innerHTML = ''; return; }
    const hits = idx.filter(x => (x.t + ' ' + x.s).toLowerCase().includes(q)).slice(0, 12);
    const mark = s => s.replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), m => `<mark>${m}</mark>`);
    res.innerHTML = hits.length ? hits.map((x, i) => `<a href="${x.href}" class="${i ? '' : 'sel'}">${mark(x.t.slice(0, 140))}<small>${x.s}</small></a>`).join('') : '<p style="padding:14px;color:var(--muted)">مفيش نتايج</p>';
  });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = $('a.sel', res); if (a) { location.hash = a.getAttribute('href'); close(); } } if (e.key === 'Escape') close(); });
  res.addEventListener('click', e => { if (e.target.closest('a')) close(); });
  addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); open(); } if (e.key === 'Escape') close(); });
}


/* a11y: give every unlabelled form control a name (placeholder, table header or nearby title) */
function autoLabel(root = document) {
  root.querySelectorAll('input:not([type=hidden]):not([aria-label]),select:not([aria-label]),textarea:not([aria-label])').forEach(el => {
    if (el.labels && el.labels.length) return;
    let t = el.placeholder || el.closest('.ctl-range,.ctl-sel,.ctl-tog,.row2 label')?.querySelector('span')?.textContent.trim() || '';
    const td = el.closest('td');
    if (!t && td) { const th = td.closest('table')?.querySelectorAll('thead th')[td.cellIndex]; t = th ? th.textContent.trim() : ''; }
    if (!t) t = el.closest('.tool,.panel,section')?.querySelector('h3,h2')?.textContent.trim() || el.id || '';
    if (t) el.setAttribute('aria-label', t);
  });
}
new MutationObserver(() => { if (autoLabel.t) return; autoLabel.t = setTimeout(() => { autoLabel.t = 0; autoLabel(); }, 150); }).observe(document.body, { childList: true, subtree: true });

/* seo: per-route meta description (hash SPA, so update it on every navigation) */
const DESC = {
  '': 'معمل فيزياء تفاعلي فيه 8 تجارب عملية بتتعمل قدامك: محاكاة حية، جداول قراءات، جرافات، ونسبة الخطأ، مع فلاش كاردز وامتحان تجريبي.',
  tools: 'أدوات معمل الفيزياء: ساعة إيقاف، محوّل وحدات، راسم جراف بأفضل خط، حاسبة انتشار الخطأ، الأرقام المعنوية، وثوابت فيزيائية.',
  report: 'اعمل تقرير معمل فيزياء جاهز للطباعة من قراءاتك: جداول وجرافات ونتايج ونسبة الخطأ.',
  learn: 'فلاش كاردز لتجارب معمل الفيزياء بنظام التكرار المتباعد: أسئلة الشفوي والقوانين والمصطلحات.',
  solve: 'حل كأنك في الامتحان: مسائل محلولة لكل تجارب معمل الفيزياء بخطوات الهدف والنظرية والأدوات والخطوات والنتايج، بالعربي والإنجليزي، وأسئلة بأرقام جديدة تحلّها وتتصحّح.',
  exam: 'امتحان تجريبي بتايمر على تجارب معمل الفيزياء العملي، مع مراجعة الإجابات وأعلى درجة.',
  progress: 'تقدّمك في معمل الفيزياء: المستوى، أيام المذاكرة، الإنجازات، وحالة كل تجربة.',
  about: 'عن معمل الفيزياء التفاعلي ومطوّره Morfi — موشن ديزاينر وفيديو إديتور وويب ديفلوبر.',
};
function setDesc(page, id) {
  let d = DESC[page || ''] || DESC[''];
  if (page === 'exp') { const e = EXPS.find(x => x.id === id); if (e) d = `تجربة ${e.ar} (${e.en}) بمحاكاة حية: اعملها بنفسك أو اتفرج عليها خطوة بخطوة، واحسب النتيجة ونسبة الخطأ، مع أسئلة الشفوي.`; }
  const m = document.querySelector('meta[name=description]'); if (m) m.content = d;
  const o = document.querySelector('meta[property="og:description"]'); if (o) o.content = d;
}

/* anatomy-skill figures (figures/<name>/build.mjs → standalone dark/light pages, embedded lazily) */
const FIGS = {
  pendulum: { h: 640, cap: 'شكل تفاعلي: الكورة بتتمرجح بزمنها الحقيقي T = 2π√(L/g). دوس أو استخدم الأسهم عشان تغيّر طول الخيط.' },
  hooke: { h: 640, cap: 'شكل تفاعلي: دوس على الحامل أو استخدم ↑↓ عشان تزوّد الأثقال، والمؤشر بيقرا الاستطالة من نفس القانون F = kx.' },
  wax: { h: 600, cap: 'شكل تفاعلي: منحنى تبريد الشمع بيقف أفقي عند درجة التجمد. دوس عشان تبدّل بين شمع المادة والبرافين.' },
  specific: { h: 600, cap: 'شكل تفاعلي: الجسم السخن بيتنقل للمسعر والترمومتر بيوصل لحرارة الخليط. دوس عشان تغيّر المادة.' },
  cooling: { h: 580, cap: 'شكل تفاعلي: الحرارة بتنزل أُسّيًا ناحية حرارة الغرفة. دوس عشان تحط الغطا وتشوف التبريد أبطأ.' },
  viscosity: { h: 660, cap: 'شكل تفاعلي: الكرة بتوصل لسرعتها الحدّية وبيتحسب زمنها بين A و B. دوس عشان تغيّر نصف القطر.' },
  surface: { h: 620, cap: 'شكل تفاعلي: السائل بيطلع أعلى في الأنبوبة الأرفع (h·r ثابت). دوس عشان تغيّر السائل — جرّب الزئبق.' },
  sound: { h: 680, cap: 'شكل تفاعلي: الأنبوبة بتتحرك لحد أول رنين L = v/4F − e والموجة الموقوفة بتبان جواها. دوس عشان تغيّر الشوكة.' },
};
for (const [id, f] of Object.entries(FIGS)) f.src = 'figures/' + id;
function figHTML(id) {
  const f = FIGS[id]; if (!f) return '';
  const light = document.documentElement.dataset.theme === 'light';
  return `<div class="anat" data-reveal><iframe class="anat-fr" data-base="${f.src}" src="${f.src}${light ? '-light' : ''}.html" title="شكل تفاعلي للتجربة" loading="lazy" style="height:${f.h}px"></iframe><p class="muted sm">${f.cap}</p></div>`;
}
new MutationObserver(() => { const light = document.documentElement.dataset.theme === 'light'; document.querySelectorAll('.anat-fr').forEach(fr => { const want = fr.dataset.base + (light ? '-light' : '') + '.html'; if (!fr.src.endsWith(want)) fr.src = want; }); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
addEventListener('resize', () => { clearTimeout(figHTML.t); figHTML.t = setTimeout(() => document.querySelectorAll('.anat-fr').forEach(fr => { try { fr.style.height = fr.contentDocument.documentElement.scrollHeight + 'px'; } catch (_) {} }), 200); });

/* no inline handlers (CSP): figure iframes size to their content, error page reload button */
document.addEventListener('load', e => { const f = e.target; if (f.classList?.contains('anat-fr')) { try { f.style.height = f.contentDocument.documentElement.scrollHeight + 'px'; } catch (_) {} } }, true);
document.addEventListener('click', e => { if (e.target.closest?.('[data-reload]')) location.reload(); });

/* Arabic keyboards: «٢٫٥» becomes «2.5» in every numeric field as it is typed (capture: runs before the field's own listeners) */
document.addEventListener('input', e => { const t = e.target; if (t.matches?.('input[inputmode=decimal]')) { const v = latinDigits(t.value); if (v !== t.value) t.value = v; } }, true);

/* ============================ BOOT ============================
   Last in the file on purpose: the first route can render synchronously (reduced motion,
   or browsers without View Transitions), so every const above (DESC, FIGS…) must exist first. */
initErrorNet(); applyPrefs(); wireUI(); initPWA();
matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyPrefs);
chrome();
addEventListener('hashchange', route);
route();
