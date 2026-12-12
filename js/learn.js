/* ============================================================
   learn.js — study mode: flashcards (Leitner boxes) + timed mock exam.
   Routes: #/learn  (flashcards)  ·  #/exam  (mock exam)
   ============================================================ */
import { ic } from './icons.js';
import { $, $$, h, store, renderMath, fmt } from './lib.js';
import { sfx, haptic, confetti, speak, canSpeak } from './sfx.js';
import { track } from './progress.js';
import { VIVA } from './viva.js';
import { GLOSS, FORMULAS } from './tools.js';

const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const DAY = 864e5, GAPS = [0, 0, 1, 3, 7, 14]; // days until a card in box n is due again

/* every card: {id, deck, front, back, lang} */
function allCards(EXPS) {
  const cards = [];
  EXPS.forEach(e => (VIVA[e.id] || []).forEach(([q, a], i) => cards.push({ id: `v:${e.id}:${i}`, deck: e.id, tag: e.ar, front: q, back: a })));
  EXPS.forEach(e => e.quiz.forEach(([q, opts, r], i) => cards.push({ id: `q:${e.id}:${i}`, deck: e.id, tag: e.ar + ' · اختبار', front: q, back: `<b>${opts[r]}</b>` })));
  GLOSS.forEach(([en, ar], i) => cards.push({ id: `g:${i}`, deck: 'gloss', tag: 'مصطلحات', front: `<span class="ltr fc-en">${en}</span>`, back: ar, en }));
  FORMULAS.forEach(([n, f], i) => cards.push({ id: `f:${i}`, deck: 'formulas', tag: 'قوانين', front: `اكتب قانون: <b>${n}</b>`, back: `$$${f}$$` }));
  return cards;
}

export function renderFlashcards(root, EXPS) {
  const cards = allCards(EXPS), state = store.get('cards', {});
  const decks = [['all', 'كله', ic('layers')], ...EXPS.map(e => [e.id, e.ar, ic('beaker')]), ['gloss', 'المصطلحات', ic('book')], ['formulas', 'القوانين', '∫']];
  const dueOf = c => { const s = state[c.id]; return !s || s.due <= Date.now(); };
  const count = d => { const cs = cards.filter(c => d === 'all' || c.deck === d); return { n: cs.length, due: cs.filter(dueOf).length, learned: cs.filter(c => (state[c.id]?.box || 0) >= 4).length }; };
  root.innerHTML = `<div class="fc-decks">${decks.map(([id, name, ic], i) => { const c = count(id); return `<button class="fc-deck" data-deck="${id}" style="--d:${i % 6}" data-reveal><span class="ic">${ic}</span><b>${name}</b><small>${c.due} مستحقة · ${c.n} كارت</small><i style="--p:${c.learned / c.n * 100}%"></i></button>`; }).join('')}</div>
    <div class="fc-stage" hidden>
      <div class="fc-bar"><button class="btn sm ghost" data-back>→ رجوع للمجموعات</button><span class="fc-count mono"></span><div class="fc-prog"><i></i></div></div>
      <div class="fc-card" tabindex="0" aria-live="polite"><div class="fc-in"><div class="fc-face fc-front"></div><div class="fc-face fc-back"></div></div></div>
      <p class="fc-hint">اضغط على الكارت (أو Space) عشان تقلبه · ← عرفتها · → لسه</p>
      <div class="fc-actions"><button class="btn" data-ans="0" data-sfx="none">لسه</button><button class="btn" data-say data-sfx="none" ${canSpeak() ? '' : 'hidden'}>${ic('sound')} اسمع</button><button class="btn primary" data-ans="1" data-sfx="none">✓ عرفتها</button></div>
    </div>`;
  let queue = [], cur = 0, flipped = false, deckId = 'all', done = 0, ok = 0;
  const stage = $('.fc-stage', root), card = $('.fc-card', root);
  const show = () => {
    if (cur >= queue.length) return finish();
    const c = queue[cur]; flipped = false; card.classList.remove('flip');
    card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter');
    $('.fc-front', root).innerHTML = `<small>${c.tag}</small><div>${c.front}</div>`;
    $('.fc-back', root).innerHTML = `<small>${c.tag} · الإجابة</small><div>${c.back}</div>`;
    renderMath(card);
    $('.fc-count', root).textContent = `${cur + 1} / ${queue.length}`; $('.fc-prog i', root).style.width = cur / queue.length * 100 + '%';
  };
  const flip = () => { flipped = !flipped; card.classList.toggle('flip', flipped); sfx('flip'); };
  let busy = false; // one answer per card: a double tap during the 280 ms exit animation must not count twice or skip a card
  const answer = good => {
    if (!queue[cur] || busy) return;
    if (!flipped) { flip(); return; }
    const c = queue[cur], s = state[c.id] || { box: 0 };
    s.box = good ? Math.min(5, s.box + 1) : 1; s.due = Date.now() + GAPS[s.box] * DAY; state[c.id] = s; store.set('cards', state);
    sfx(good ? 'right' : 'wrong'); haptic(good ? 'right' : 'wrong'); track('card');
    done++; if (good) ok++;
    card.classList.add(good ? 'out-l' : 'out-r'); busy = true;
    setTimeout(() => { busy = false; card.classList.remove('out-l', 'out-r'); if (!good) queue.push(c); cur++; show(); }, 280);
  };
  const finish = () => {
    $('.fc-prog i', root).style.width = '100%';
    $('.fc-front', root).innerHTML = `<div class="fc-done"><b>🎉 خلصت المجموعة!</b><span>${ok} صح من ${done} مراجعة</span></div>`; card.classList.remove('flip'); queue = []; cur = 0;
    sfx('success'); confetti({ n: 120 });
  };
  const start = d => {
    deckId = d; const pool = cards.filter(c => d === 'all' || c.deck === d);
    let due = pool.filter(dueOf); if (!due.length) due = pool; // nothing due → free review
    queue = shuffle(due).slice(0, 25); cur = 0; done = ok = 0;
    $('.fc-decks', root).hidden = true; stage.hidden = false; sfx('open'); show(); card.focus();
  };
  root.addEventListener('click', e => {
    const d = e.target.closest('[data-deck]'); if (d) return start(d.dataset.deck);
    if (e.target.closest('[data-back]')) { renderFlashcards(root, EXPS); root.querySelectorAll('[data-reveal]').forEach(x => x.classList.add('in')); return; }
    const a = e.target.closest('[data-ans]'); if (a) return answer(a.dataset.ans === '1');
    if (e.target.closest('[data-say]')) { const c = queue[cur]; if (c) c.en && !flipped ? speak(c.en, 'en') : speak(flipped ? c.back : c.front); return; }
    if (e.target.closest('.fc-card') && queue.length) flip();
  });
  const onKey = e => {
    if (!root.isConnected) return removeEventListener('keydown', onKey);
    if (stage.hidden || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); if (queue.length) flip(); }
    if (e.key === 'ArrowLeft') answer(true); if (e.key === 'ArrowRight') answer(false);
  };
  addEventListener('keydown', onKey);
  // swipe on touch: left = know it, right = not yet
  let sx = null; card.addEventListener('pointerdown', e => sx = e.clientX); card.addEventListener('pointerup', e => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 60 && flipped) answer(dx < 0); });
}

/* ---------------- mock exam ---------------- */
export function renderExam(root, EXPS) {
  const best = store.get('examBest', null);
  root.innerHTML = `<div class="exam-setup card" data-reveal>
    <h2>امتحان تجريبي من كل التجارب</h2><p class="muted">أسئلة عشوائية من اختبارات التمان تجارب، الاختيارات بتتلخبط كل مرة، ودقيقة لكل سؤال.</p>
    <div class="exam-opts"><label><span>عدد الأسئلة</span><select id="exN"><option>10</option><option selected>20</option><option value="999">كل الأسئلة</option></select></label>
    <label><span>التجارب</span><select id="exE"><option value="all">كلهم</option>${EXPS.map(e => `<option value="${e.id}">${e.ar}</option>`).join('')}</select></label>
    <label><span>الوقت</span><select id="exT"><option value="60">دقيقة للسؤال</option><option value="30">30 ثانية (صعب)</option><option value="0">من غير وقت</option></select></label></div>
    ${best ? `<p class="mono">${ic('trophy')} أعلى درجة: <b>${best}%</b></p>` : ''}
    <button class="btn primary big" id="exGo" data-sfx="open">ابدأ الامتحان ←</button></div>
    <div class="exam-run" hidden></div>`;
  $('#exGo', root).onclick = () => {
    const n = +$('#exN', root).value, ex = $('#exE', root).value, per = +$('#exT', root).value;
    const pool = EXPS.filter(e => ex === 'all' || e.id === ex).flatMap(e => e.quiz.map(([q, opts, r]) => ({ e, q, opts: shuffle(opts.map((o, j) => ({ o, ok: j === r }))) })));
    run(shuffle(pool).slice(0, n), per);
  };
  function run(qs, per) {
    $('.exam-setup', root).hidden = true; const R = $('.exam-run', root); R.hidden = false;
    const total = per * qs.length, ans = []; let i = 0, t0 = performance.now(), raf, lastSec = -1;
    R.innerHTML = `<div class="exam-top"><div class="timer" ${per ? '' : 'hidden'}><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/><circle class="arc" cx="20" cy="20" r="17" pathLength="100"/></svg><b></b></div><div class="exam-dots">${qs.map(() => '<i></i>').join('')}</div></div><div class="exam-q"></div>`;
    const showQ = () => {
      const q = qs[i], box = $('.exam-q', R);
      box.innerHTML = `<small>سؤال ${i + 1} من ${qs.length} · ${q.e.ar}</small><h2>${q.q}</h2><div class="opts">${q.opts.map((o, j) => `<button data-o="${j}" data-sfx="none"><kbd>${j + 1}</kbd>${o.o}</button>`).join('')}</div>`;
      renderMath(box); box.classList.remove('in'); void box.offsetWidth; box.classList.add('in');
    };
    const pick = j => {
      const q = qs[i]; if (!q || ans[i] !== undefined) return; ans[i] = j;
      const right = j >= 0 && q.opts[j].ok; $$('.exam-dots i', R)[i].className = right ? 'ok' : 'no';
      $$('.exam-q button', R).forEach((b, k) => { b.disabled = true; if (q.opts[k].ok) b.classList.add('right'); else if (k === j) b.classList.add('wrong'); });
      sfx(right ? 'right' : 'wrong'); haptic(right ? 'right' : 'wrong');
      setTimeout(() => { if (ended) return; i++; i < qs.length ? showQ() : end(); }, 850);
    };
    let ended = false; // the timer and the post-answer timeout can both reach end(); score it once
    const end = () => {
      if (ended) return; ended = true;
      cancelAnimationFrame(raf); removeEventListener('keydown', onKey);
      const score = qs.filter((q, k) => ans[k] >= 0 && q.opts[ans[k]]?.ok).length, pct = Math.round(score / qs.length * 100);
      const best = store.get('examBest', 0); if (pct > best) store.set('examBest', pct);
      track('exam', { pct }); sfx(pct >= 60 ? 'success' : 'error'); if (pct >= 80) confetti({ n: 200 });
      R.innerHTML = `<div class="exam-end card"><div class="big-score" style="--v:${pct}"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle class="arc" cx="60" cy="60" r="52" pathLength="100"/></svg><div><b data-count="${pct}">0</b><small>%</small></div></div>
        <h2>${pct >= 90 ? 'ممتاز! 🏆' : pct >= 75 ? 'جيد جداً 👏' : pct >= 60 ? 'كويس — راجع الغلطات' : 'محتاج مراجعة 📚'}</h2><p class="mono">${score} / ${qs.length}${pct > best ? ' · رقم قياسي جديد!' : ''}</p>
        <div class="row-btns"><button class="btn primary" id="exAgain">امتحان جديد</button><a class="btn" href="#/learn">راجع بالفلاش كاردز</a></div></div>
        <h2 class="blk-h">المراجعة</h2><div class="exam-review">${qs.map((q, k) => { const a = ans[k], right = a >= 0 && q.opts[a]?.ok; return `<div class="rv ${right ? 'ok' : 'no'}"><b>${k + 1}. ${q.q}</b><span>✓ ${q.opts.find(o => o.ok).o}</span>${!right ? `<span class="you">إجابتك: ${a >= 0 ? q.opts[a].o : 'الوقت خلص'}</span>` : ''}<small>${q.e.ar}</small></div>`; }).join('')}</div>`;
      renderMath(R); $$('[data-count]', R).forEach(el => import('./lib.js').then(m => m.countUp(el, +el.dataset.count, 1200)));
      $('#exAgain', R).onclick = () => renderExam(root, EXPS);
    };
    const tick = () => {
      if (!R.isConnected) return removeEventListener('keydown', onKey);
      if (per) {
        const left = Math.max(0, total - (performance.now() - t0) / 1000), sec = Math.ceil(left);
        $('.timer b', R).textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
        $('.timer', R).style.setProperty('--v', left / total * 100); $('.timer', R).classList.toggle('low', left < 15);
        if (sec !== lastSec && sec <= 10 && sec > 0) { lastSec = sec; sfx('countdown'); }
        if (left <= 0) { for (; i < qs.length; i++) ans[i] = -1; return end(); }
      }
      raf = requestAnimationFrame(tick);
    };
    const onKey = e => { const k = +e.key; if (k >= 1 && k <= 4) pick(k - 1); };
    addEventListener('keydown', onKey);
    R.addEventListener('click', e => { const b = e.target.closest('[data-o]'); if (b) pick(+b.dataset.o); });
    showQ(); tick(); sfx('whoosh');
  }
}
