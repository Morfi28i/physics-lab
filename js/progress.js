/* ============================================================
   progress.js — XP, levels, daily streak and achievements.
   Anything in the app reports activity with track(type, data);
   this module updates pl:prog, unlocks badges (toast + sound + confetti).
   ============================================================ */
import { store, h, $, $$, fmt } from './lib.js';
import { ic } from './icons.js';
import { sfx, haptic, confetti } from './sfx.js';

const KEY = 'prog';
const blank = () => ({ xp: 0, visited: {}, demos: {}, best: {}, quizFull: {}, records: 0, cards: 0, exams: [], badges: {}, days: [], tools: {}, notes: {} });
export const getProg = () => { const v = store.get(KEY, {}); return Object.assign(blank(), v && typeof v === 'object' && !Array.isArray(v) ? v : {}); };
const save = p => store.set(KEY, p);
const today = () => new Date().toISOString().slice(0, 10);

export const LEVELS = ['مبتدئ', 'متدرّب', 'باحث صغير', 'معيد', 'فيزيائي', 'عالِم', 'أينشتاين المعمل'];
export function levelOf(xp) { const lv = Math.floor(Math.sqrt(xp / 25)); const cur = 25 * lv * lv, next = 25 * (lv + 1) ** 2; return { lv: lv + 1, name: LEVELS[Math.min(lv, LEVELS.length - 1)], pct: (xp - cur) / (next - cur) * 100, next, xp }; }

export function streakOf(p = getProg()) {
  const set = new Set(p.days); let n = 0; const d = new Date();
  if (!set.has(today())) d.setDate(d.getDate() - 1); // streak still alive if you studied yesterday
  while (set.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* id, icon, title, description, test(progress) */
export const BADGES = [
  ['first-visit', '🧪', 'أول خطوة', 'فتحت أول تجربة', p => Object.keys(p.visited).length >= 1],
  ['explorer', '🧭', 'المستكشف', 'فتحت التمان تجارب كلهم', p => Object.keys(p.visited).length >= 8],
  ['first-record', '📝', 'أول قراءة', 'سجّلت أول قراءة في المعمل', p => p.records >= 1],
  ['recorder', '📊', 'جامع البيانات', 'سجّلت 50 قراءة', p => p.records >= 50],
  ['watcher', '🎬', 'المتفرّج الذكي', 'اتفرجت على عرض تجربة كاملة', p => Object.keys(p.demos).length >= 1],
  ['cinema', '🍿', 'سينما المعمل', 'اتفرجت على عروض التمان تجارب', p => Object.keys(p.demos).length >= 8],
  ['precise', '🎯', 'دقة ممتازة', 'طلّعت نتيجة بنسبة خطأ أقل من 2%', p => Object.values(p.best).some(e => e < 2)],
  ['sniper', '🏹', 'القنّاص', 'نسبة خطأ أقل من 2% في 5 تجارب', p => Object.values(p.best).filter(e => e < 2).length >= 5],
  ['quiz-full', '💯', 'العلامة الكاملة', 'قفلت اختبار تجربة', p => Object.keys(p.quizFull).length >= 1],
  ['quiz-master', '🧠', 'أستاذ الاختبارات', 'قفلت اختبارات التمان تجارب', p => Object.keys(p.quizFull).length >= 8],
  ['cards-20', '🃏', 'المراجِع', 'راجعت 20 فلاش كارد', p => p.cards >= 20],
  ['cards-100', '🗂️', 'ماكينة مراجعة', 'راجعت 100 فلاش كارد', p => p.cards >= 100],
  ['exam', '⏱️', 'تحت الضغط', 'خلّصت امتحان تجريبي', p => p.exams.length >= 1],
  ['exam-90', '🏆', 'الأوائل', 'جبت 90% أو أكتر في الامتحان التجريبي', p => p.exams.some(e => e >= 90)],
  ['streak-3', '🔥', 'على النار', 'ذاكرت 3 أيام ورا بعض', p => streakOf(p) >= 3],
  ['streak-7', '⚡', 'أسبوع كامل', 'ذاكرت 7 أيام ورا بعض', p => streakOf(p) >= 7],
  ['toolbox', '🧰', 'صاحب العدة', 'استخدمت 4 أدوات مختلفة', p => Object.keys(p.tools).length >= 4],
  ['notes', '✍️', 'كشكول المعمل', 'كتبت ملاحظات في 3 تجارب', p => Object.keys(p.notes).length >= 3],
  ['report', '🖨️', 'التقرير جاهز', 'طلّعت تقرير المعمل', p => !!p.tools.report],
  ['night', '🌙', 'سهران', 'ذاكرت بعد نص الليل', p => !!p.tools.night],
  ['installed', '📲', 'على الموبايل', 'ثبّت المعمل كتطبيق', p => !!p.tools.installed],
  ['level-5', '👑', 'فيزيائي', 'وصلت للمستوى 5', p => levelOf(p.xp).lv >= 5]
];

const XP = { visit: 2, record: 2, demo: 15, result: 10, quiz: 3, card: 1, exam: 20, tool: 3, note: 5, step: 1 };

export function track(type, data = {}) {
  const p = getProg(), before = levelOf(p.xp).lv;
  if (!p.days.includes(today())) { p.days.push(today()); p.days = p.days.slice(-120); }
  if (new Date().getHours() < 4) p.tools.night = 1;
  let xp = 0;
  switch (type) {
    case 'visit': if (!p.visited[data.id]) xp = XP.visit * 5; p.visited[data.id] = Date.now(); break;
    case 'record': p.records++; xp = XP.record; break;
    case 'demo': if (!p.demos[data.id]) xp = XP.demo; p.demos[data.id] = 1; break;
    case 'result': { const prev = p.best[data.id]; if (isFinite(data.err) && (prev === undefined || data.err < prev)) { p.best[data.id] = +data.err.toFixed(3); if (prev === undefined || (data.err < 2 && !(prev < 2))) xp = XP.result; } break; }
    case 'quiz': xp = data.score * XP.quiz; if (data.score === data.total) p.quizFull[data.id] = 1; break;
    case 'card': p.cards++; xp = XP.card; break;
    case 'exam': p.exams.push(data.pct); p.exams = p.exams.slice(-30); xp = XP.exam + Math.round(data.pct / 10); break;
    case 'tool': if (!p.tools[data.id]) xp = XP.tool; p.tools[data.id] = 1; break;
    case 'note': if (!p.notes[data.id]) xp = XP.note; p.notes[data.id] = 1; break;
    case 'step': xp = XP.step; break;
  }
  p.xp += xp;
  const unlocked = BADGES.filter(([id, , , , test]) => !p.badges[id] && test(p));
  unlocked.forEach(([id]) => p.badges[id] = today());
  save(p);
  if (xp) xpFloat(xp);
  unlocked.forEach((b, i) => setTimeout(() => badgeToast(b), 600 + i * 1700));
  const after = levelOf(p.xp);
  if (after.lv > before) setTimeout(() => levelUp(after), 400 + unlocked.length * 1700);
  document.dispatchEvent(new CustomEvent('pl:progress'));
  return p;
}

/* floating "+XP" near the header badge */
function xpFloat(n) {
  const anchor = $('#xpChip'); if (!anchor) return;
  const r = anchor.getBoundingClientRect(), el = h(`<span class="xp-float">+${n} XP</span>`);
  el.style.left = r.left + r.width / 2 + 'px'; el.style.top = r.bottom + 'px'; document.body.append(el); setTimeout(() => el.remove(), 1300);
  anchor.classList.remove('bump'); void anchor.offsetWidth; anchor.classList.add('bump'); paintXpChip();
}
export function paintXpChip() { const c = $('#xpChip'); if (!c) return; const L = levelOf(getProg().xp), s = streakOf(); c.innerHTML = `<b>Lv ${L.lv}</b><span class="sr-only"> تقدّمي: ${L.name}، ${L.xp} XP</span><i style="--p:${L.pct}%" aria-hidden="true"></i>${s ? `<span class="fire">🔥${s}<span class="sr-only"> أيام ستريك</span></span>` : ''}`; c.title = `${L.name} — ${L.xp} XP`; }

let toastQ = Promise.resolve();
function badgeToast([id, icon, title, desc]) {
  toastQ = toastQ.then(() => new Promise(res => {
    const el = h(`<div class="badge-toast" role="status"><span class="bt-ico">${icon}</span><div><small>إنجاز جديد اتفتح!</small><b>${title}</b><span>${desc}</span></div></div>`);
    document.body.append(el); sfx('achieve'); haptic('achieve'); confetti({ y: 90, n: 90 });
    setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); res(); }, 450); }, 3200);
  }));
}
function levelUp(L) {
  const el = h(`<div class="levelup" role="status"><div><small>LEVEL UP</small><b>${L.lv}</b><span>${L.name}</span></div></div>`);
  document.body.append(el); sfx('success'); confetti({ n: 180 }); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 2400);
}

/* ---------------- progress page ---------------- */
export function renderProgress(root, EXPS) {
  const p = getProg(), L = levelOf(p.xp), s = streakOf(p);
  const expStat = e => {
    const d = store.get('data:' + e.id, null), q = store.get('quiz:' + e.id, null), st = store.get('steps:' + e.id, {});
    const parts = [!!p.visited[e.id], (d?.rows?.length || 0) >= 3, Object.values(st).filter(Boolean).length >= Math.ceil(e.steps.length / 2), q?.score === e.quiz.length, p.best[e.id] !== undefined && p.best[e.id] < 5];
    return { pct: parts.filter(Boolean).length / parts.length * 100, parts, rows: d?.rows?.length || 0, err: p.best[e.id] };
  };
  const days = []; for (let i = 27; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d.toISOString().slice(0, 10)); }
  root.innerHTML = `
  <div class="prog-top">
    <div class="lvl-card" data-reveal>
      <div class="lvl-ring" style="--p:${L.pct}"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle class="arc" cx="60" cy="60" r="52" pathLength="100"/></svg><div><small>المستوى</small><b>${L.lv}</b></div></div>
      <div><h2>${L.name}</h2><p class="mono"><b data-count="${L.xp}">0</b> XP · فاضل ${L.next - L.xp} XP للمستوى الجاي</p>
      <div class="xp-bar"><i style="width:${L.pct}%"></i></div></div>
    </div>
    <div class="stat-tiles">
      <div class="tile" data-reveal style="--d:1"><span>🔥</span><b data-count="${s}">0</b><small>أيام ورا بعض</small></div>
      <div class="tile" data-reveal style="--d:2"><span>📝</span><b data-count="${p.records}">0</b><small>قراءة سجّلتها</small></div>
      <div class="tile" data-reveal style="--d:3"><span>🃏</span><b data-count="${p.cards}">0</b><small>كارت راجعته</small></div>
      <div class="tile" data-reveal style="--d:4"><span>🏅</span><b data-count="${Object.keys(p.badges).length}">0</b><small>من ${BADGES.length} إنجاز</small></div>
    </div>
  </div>
  <h2 class="blk-h">أيام المذاكرة (آخر 4 أسابيع)</h2>
  <div class="heat" data-reveal>${days.map((d, i) => `<i class="${p.days.includes(d) ? 'on' : ''}" style="--i:${i}" title="${d}"></i>`).join('')}</div>
  <h2 class="blk-h">التجارب</h2>
  <div class="exp-prog">${EXPS.map((e, i) => { const x = expStat(e); return `<a class="ep" href="#/exp/${e.id}" style="--hue:${e.hue};--d:${i % 4}" data-reveal>
      <div class="ep-ring" style="--p:${x.pct}"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20"/><circle class="arc" cx="24" cy="24" r="20" pathLength="100"/></svg><b>${Math.round(x.pct)}%</b></div>
      <div><b>${e.ar}</b><div class="ep-parts">${['زرتها', '3 قراءات', 'نص الخطوات', 'الاختبار كامل', 'خطأ < 5%'].map((t, k) => `<span class="${x.parts[k] ? 'ok' : ''}">${x.parts[k] ? '✓' : '○'} ${t}</span>`).join('')}</div>
      ${x.err !== undefined ? `<small class="mono">أحسن نسبة خطأ: ${fmt(x.err, 2)}%</small>` : ''}</div></a>`; }).join('')}</div>
  <h2 class="blk-h">الإنجازات</h2>
  <div class="badges">${BADGES.map(([id, icon, t, d], i) => `<div class="badge ${p.badges[id] ? 'got' : ''}" style="--d:${i % 6}" data-reveal><span class="b-ico">${icon}</span><b>${t}</b><small>${d}</small>${p.badges[id] ? `<em>${p.badges[id]}</em>` : `<em>${ic('lock')}<span class="sr-only">لسه مقفولة</span></em>`}</div>`).join('')}</div>
  ${p.exams.length ? `<h2 class="blk-h">نتايج الامتحانات التجريبية</h2><div class="exam-hist" data-reveal>${p.exams.map(v => `<i style="--v:${v}" title="${v}%"><span>${v}</span></i>`).join('')}</div>` : ''}`;
}
