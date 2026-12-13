/* Physics Lab Studio — "حل كأنك في الامتحان" (#/solve/<exp>/<mode>)
   Two modes per experiment:
     solved   → the two worked problems (problem 1 + the lab sheet's problem), each in the five report steps
     practice → a fresh problem with new numbers every time: the student solves on paper, types the final answer,
                gets it marked, then sees the full five-step solution of *their* numbers.
   All text is [arabic, english], shown side by side. */
import { $, $$, store, renderMath, linreg, mean } from './lib.js';
import { ic } from './icons.js';
import { EXPS } from './data.js';
import { SOLVED, SHEET, SOLVED_STEPS } from './solved.js';

/* ---------------- shared rendering (used by both modes) ---------------- */
// Latin symbols, numbers and units inside Arabic text get their own LTR island, so "L = l + r = 40 cm" keeps its order
const ltrRuns = t => t.replace(/(<[^>]+>)|(\(?[A-Za-z0-9\u0370-\u03FF][A-Za-z0-9\u0370-\u03FF .,=+−\-\/²³¹⁻₀-₉ᵢ°·×′_]*[A-Za-z0-9\u0370-\u03FF²³¹₀-₉ᵢ°%′]\)?)/g, (m, tag, run) => {
  if (tag) return tag;
  // keep a bracket inside the LTR island only when it is balanced there, e.g. "(g = 980 cm/s²)"
  const open = (run.match(/\(/g) || []).length, close = (run.match(/\)/g) || []).length;
  let pre = '', post = '';
  if (open > close && run.startsWith('(')) { pre = '('; run = run.slice(1); }
  if (close > open && run.endsWith(')')) { post = ')'; run = run.slice(0, -1); }
  return `${pre}<bdi dir="ltr">${run}</bdi>${post}`;
});
// "T_r", "M_s", "C_c" → real subscripts
const subs = t => String(t).replace(/(<[^>]+>)|([A-Za-z])_([A-Za-z0-9]+)/g, (m, tag, a, b) => tag || `${a}<sub>${b}</sub>`);
export const bi = (ar, en, cls = '') => `<div class="sv-bi ${cls}"><div class="sv-ar" lang="ar" dir="rtl">${subs(ltrRuns(ar))}</div><div class="sv-en" lang="en" dir="ltr">${subs(en)}</div></div>`;
const svTable = t => `<div class="tbl-wrap sv-tbl" role="region" tabindex="0" aria-label="جدول القراءات"><table class="tbl"><thead><tr>${t.head.map(c => `<th>${subs(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map(c => `<td>${subs(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

export function solvedHTML(p, { noQ = false } = {}) {
  const list = (items, tag) => `<${tag}>${items.map(i => `<li>${i}</li>`).join('')}</${tag}>`;
  const body = {
    aim: bi(p.aim[0], p.aim[1]),
    theory: bi(p.theory[0], p.theory[1]) + `<div class="sv-law">$$${p.law}$$</div>`,
    tools: bi(list(p.tools[0], 'ul'), list(p.tools[1], 'ul'), 'sv-lists'),
    steps: bi(list(p.steps[0], 'ol'), list(p.steps[1], 'ol'), 'sv-lists'),
    results: svTable(p.table) + `<div class="sv-calc">${p.calc.map(c => `$$${c}$$`).join('')}</div>` + bi(p.answer[0], p.answer[1], 'sv-answer')
      + (p.img ? `<figure class="sv-fig"><img src="${p.img}" alt="${p.fig[1]}" loading="lazy" decoding="async" width="1600" height="655">${bi(p.fig[0], p.fig[1], 'sv-cap')}</figure>` : ''),
  };
  return `<div class="sv">
    ${noQ ? '' : `<div class="sv-q card" data-reveal><div class="sv-head"><span class="sv-k">؟</span><b>السؤال</b><span class="en">Problem</span></div>${bi(p.q[0], p.q[1])}${svTable(p.given)}</div>`}
    <ol class="sv-steps">${SOLVED_STEPS.map(([k, ar, en], i) => `<li class="sv-step card sv-s-${k}" data-reveal style="--d:${i}"><div class="sv-head"><span class="sv-k">${i + 1}</span><b>${ar}</b><span class="en">${en}</span></div>${body[k]}</li>`).join('')}</ol>
  </div>`;
}

/* ---------------- practice generators: new numbers every time ----------------
   Each returns a full problem (same shape as SOLVED) + `ask`: the final answer the student types.
   The expected answer is solved from the *rounded* numbers the student sees, exactly as they would. */
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const noise = (sd) => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const r = (x, d) => +x.toFixed(d);
const f = (x, d) => Number(x).toFixed(d);
const err = (theo, exp) => Math.abs(theo - exp) / theo * 100;
const base = id => ({ aim: SOLVED[id].aim, theory: SOLVED[id].theory, law: SOLVED[id].law, tools: SOLVED[id].tools, steps: SOLVED[id].steps });

export const GEN = {
  pendulum() {
    const g0 = 980, L = [40, 50, 60, 70, 80, 90];
    const t10 = L.map(l => r(10 * 2 * Math.PI * Math.sqrt(l / g0) * (1 + noise(.003)), 2));
    const T = t10.map(t => t / 10), T2 = T.map(t => t * t);
    const m = linreg(L.map((x, i) => ({ x, y: T2[i] }))).m, g = 4 * Math.PI ** 2 / m;
    return { ...base('pendulum'),
      q: ['في تجربة البندول البسيط قيس طالب زمن 10 اهتزازات t₁₀ لستة أطوال L (الطول = طول الخيط + نصف قطر الكرة). ارسم T² مقابل L، واحسب عجلة الجاذبية g من الميل، ونسبة الخطأ عن 980 cm/s².',
          'In a simple pendulum experiment a student timed 10 oscillations, t₁₀, for six lengths L (thread length + ball radius). Plot T² against L, find g from the slope, and the percentage error from 980 cm/s².'],
      given: { head: ['L (cm)', 't₁₀ (s)'], rows: L.map((l, i) => [l, f(t10[i], 2)]) },
      table: { head: ['L (cm)', 't₁₀ (s)', 'T (s)', 'T² (s²)'], rows: L.map((l, i) => [l, f(t10[i], 2), f(T[i], 3), f(T2[i], 3)]) },
      calc: [`\\text{slope} = \\frac{\\Delta T^2}{\\Delta L} = ${f(m, 5)}\\ \\text{s}^2/\\text{cm}`, `g = \\frac{4\\pi^2}{\\text{slope}} = \\frac{39.478}{${f(m, 5)}} = ${f(g, 1)}\\ \\text{cm/s}^2`, `\\%\\,\\text{error} = \\frac{|980 - ${f(g, 1)}|}{980}\\times 100 = ${f(err(980, g), 2)}\\,\\%`],
      answer: [`g = ${f(g, 1)} cm/s² بنسبة خطأ ${f(err(980, g), 2)}%.`, `g = ${f(g, 1)} cm/s² with a ${f(err(980, g), 2)}% error.`],
      ask: { ar: 'عجلة الجاذبية g', en: 'Acceleration due to gravity g', unit: 'cm/s²', val: g, tol: .02 } };
  },
  hooke() {
    const k0 = Math.round(rnd(15, 35)) * 1000, x0 = r(rnd(10, 20) * 2, 0) / 2, M = [50, 100, 150, 200, 250, 300];
    const x = M.map(m => r(x0 + m * 980 / k0 + noise(.04), 1)), dx = x.map(v => r(v - x0, 1)), F = M.map(m => m * 980);
    const k = linreg(dx.map((d, i) => ({ x: d, y: F[i] }))).m;
    return { ...base('hooke'),
      q: [`زنبرك قراءة مؤشره بدون حمل x₀ = ${f(x0, 1)} cm. عُلّقت فيه كتل من 50 إلى 300 g وسُجّلت القراءة x. ارسم F مقابل Δx واحسب ثابت الزنبرك k بوحدة dyne/cm (g = 980 cm/s²).`,
          `A spring's pointer reads x₀ = ${f(x0, 1)} cm with no load. Masses from 50 to 300 g were hung and the reading x recorded. Plot F against Δx and find the spring constant k in dyne/cm (g = 980 cm/s²).`],
      given: { head: ['m (g)', 'x (cm)'], rows: M.map((m, i) => [m, f(x[i], 1)]) },
      table: { head: ['m (g)', 'x (cm)', 'Δx (cm)', 'F = mg (dyne)'], rows: M.map((m, i) => [m, f(x[i], 1), f(dx[i], 1), F[i]]) },
      calc: [`k = \\text{slope} = \\frac{\\Delta F}{\\Delta(\\Delta x)} = ${Math.round(k)}\\ \\text{dyne/cm}`, `k = ${f(k / 1000, 1)}\\ \\text{N/m}`],
      answer: [`k ≈ ${Math.round(k)} dyne/cm = ${f(k / 1000, 1)} N/m.`, `k ≈ ${Math.round(k)} dyne/cm = ${f(k / 1000, 1)} N/m.`],
      ask: { ar: 'ثابت الزنبرك k', en: 'Spring constant k', unit: 'dyne/cm', val: k, tol: .03 } };
  },
  wax() {
    const Tf = r(rnd(50, 58), 0) + pick([0, .5]), T0 = r(rnd(86, 92), 0), t = [], T = [];
    let s = 0, temp = T0;
    while (temp > Tf + 1.2) { t.push(s); T.push(r(temp, 1)); temp = Tf + (temp - Tf) * .82; s += 30; }
    for (let i = 0; i < 6; i++) { t.push(s); T.push(r(Tf + noise(.08), 1)); s += 30; }
    temp = Tf - 2; for (let i = 0; i < 4; i++) { t.push(s); T.push(r(temp, 1)); temp -= 3.5; s += 30; }
    const plateau = T.slice(T.length - 10, T.length - 4), Tm = mean(plateau);
    return { ...base('wax'),
      q: ['أنبوبة بها شمع منصهر سِيبت تبرد، وسُجّلت حرارتها كل 30 ثانية. ارسم منحنى التبريد وعيّن درجة تجمد الشمع T_f.', 'A tube of molten wax was left to cool, with its temperature recorded every 30 seconds. Draw the cooling curve and find the freezing point of the wax, T_f.'],
      given: { head: ['t (s)', 'T (°C)'], rows: t.map((v, i) => [v, f(T[i], 1)]) },
      table: { head: ['t (s)', ...t.slice(t.length - 10, t.length - 4).map(String)], rows: [['T (°C)', ...plateau.map(v => f(v, 1))]] },
      calc: [`T_f = \\frac{${plateau.map(v => f(v, 1)).join(' + ')}}{6} = ${f(Tm, 2)}\\ ^\\circ\\text{C}`],
      answer: [`درجة تجمد الشمع T_f ≈ ${f(Tm, 1)} °C (متوسط قراءات الهضبة الأفقية).`, `The freezing point of the wax is T_f ≈ ${f(Tm, 1)} °C (the mean of the plateau readings).`],
      ask: { ar: 'درجة التجمد T_f', en: 'Freezing point T_f', unit: '°C', val: Tm, abs: .6 } };
  },
  specific() {
    const [metal, mAr, Cs0] = pick([['copper', 'النحاس', .093], ['aluminium', 'الألومنيوم', .215], ['iron', 'الحديد', .11], ['brass', 'النحاس الأصفر', .09]]);
    const Ms = Math.round(rnd(6, 15)) * 10, Ti = Math.round(rnd(95, 99)), Mw = 150, Mc = Math.round(rnd(10, 16)) * 5, Cc = .21, Tw = Math.round(rnd(18, 25));
    const H = Mw + Mc * Cc, Tf = r((Ms * Cs0 * Ti + H * Tw) / (Ms * Cs0 + H), 1), Cs = H * (Tf - Tw) / (Ms * (Ti - Tf));
    return { ...base('specific'),
      q: [`عينة معدن كتلتها ${Ms} g سُخّنت حتى ${Ti} °C ونُقلت لمسعر ألومنيوم كتلته ${Mc} g (C_c = 0.21 cal/g·°C) فيه ${Mw} g ماء عند ${Tw} °C، واستقرت حرارة الخليط عند ${f(Tf, 1)} °C. احسب الحرارة النوعية للعينة C_s، وحدّد المعدن.`,
          `A ${Ms} g metal sample was heated to ${Ti} °C and moved into a ${Mc} g aluminium calorimeter (C_c = 0.21 cal/g·°C) holding ${Mw} g of water at ${Tw} °C; the mixture settled at ${f(Tf, 1)} °C. Find the sample's specific heat C_s and identify the metal.`],
      given: { head: ['M_s (g)', 'T_i (°C)', 'M_w (g)', 'M_c (g)', 'T_w (°C)', 'T_f (°C)'], rows: [[Ms, Ti, Mw, Mc, Tw, f(Tf, 1)]] },
      table: { head: ['M_w C_w + M_c C_c', 'T_f − T_w', 'T_i − T_f'], rows: [[`${Mw} + ${Mc} × 0.21 = ${f(H, 1)} cal/°C`, `${f(Tf - Tw, 1)} °C`, `${f(Ti - Tf, 1)} °C`]] },
      calc: [`C_s = \\frac{${f(H, 1)} \\times ${f(Tf - Tw, 1)}}{${Ms} \\times ${f(Ti - Tf, 1)}} = ${f(Cs, 4)}\\ \\text{cal/g}\\cdot{}^\\circ\\text{C}`],
      answer: [`C_s ≈ ${f(Cs, 3)} cal/g·°C، وده أقرب لـ${mAr} (${Cs0}).`, `C_s ≈ ${f(Cs, 3)} cal/g·°C, closest to ${metal} (${Cs0}).`],
      ask: { ar: 'الحرارة النوعية C_s', en: 'Specific heat C_s', unit: 'cal/g·°C', val: Cs, tol: .03 } };
  },
  cooling() {
    const Tr = Math.round(rnd(20, 28)), tau = r(rnd(10, 25), 1), d0 = 85 - Tr, t = [0, 2, 4, 6, 8, 10, 12, 14, 16];
    const T = t.map(s => r(Tr + d0 * Math.exp(-s / tau) + (s ? noise(.12) : 0), 1)), lt = T.map(v => Math.log(v - Tr));
    const m = linreg(t.map((x, i) => ({ x, y: lt[i] }))).m, tc = -1 / m;
    return { ...base('cooling'),
      q: [`ماء ساخن بدأ عند 85 °C في غرفة حرارتها T_r = ${Tr} °C، وسُجّلت حرارته كل دقيقتين. ارسم ln T′ مقابل t (حيث T′ = T − T_r) واحسب ثابت الزمن τ.`, `Hot water started at 85 °C in a room at T_r = ${Tr} °C and its temperature was recorded every 2 minutes. Plot ln T′ against t (T′ = T − T_r) and find the time constant τ.`],
      given: { head: ['t (min)', 'T (°C)'], rows: t.map((s, i) => [s, f(T[i], 1)]) },
      table: { head: ['t (min)', 'T (°C)', `T′ = T − ${Tr}`, 'ln T′'], rows: t.map((s, i) => [s, f(T[i], 1), f(T[i] - Tr, 1), f(lt[i], 3)]) },
      calc: [`\\text{slope} = \\frac{\\Delta \\ln T'}{\\Delta t} = ${f(m, 4)}\\ \\text{min}^{-1}`, `\\tau = -\\frac{1}{\\text{slope}} = ${f(tc, 1)}\\ \\text{min}`],
      answer: [`ln T′ مقابل t خط مستقيم، فالقانون متحقق، و τ ≈ ${f(tc, 1)} دقيقة.`, `ln T′ against t is a straight line, so the law holds, and τ ≈ ${f(tc, 1)} min.`],
      ask: { ar: 'ثابت الزمن τ', en: 'Time constant τ', unit: 'min', val: tc, tol: .04 } };
  },
  viscosity() {
    const eta0 = r(rnd(8, 12), 1), d = 7.8 - 1.26, R = [.1, .125, .15, .2], s = 40;
    const t = R.map(x => r(s / (2 * x * x * d * 980 / (9 * eta0) * (1 + noise(.01))), 1)), v = t.map(x => s / x), r2 = R.map(x => x * x);
    const m = linreg(r2.map((x, i) => ({ x, y: v[i] }))).m, eta = 2 * d * 980 / (9 * m);
    return { ...base('viscosity'),
      q: ['أربع كرات صلب (ρ₂ = 7.80 g/cm³) أُسقطت في الجلسرين (ρ₁ = 1.26 g/cm³)، وقيس زمن قطعها 40 cm بعد السرعة الحدية. ارسم v مقابل r² واحسب معامل اللزوجة η (g = 980 cm/s²).', 'Four steel balls (ρ₂ = 7.80 g/cm³) were dropped into glycerine (ρ₁ = 1.26 g/cm³) and timed over 40 cm at terminal velocity. Plot v against r² and find the viscosity η (g = 980 cm/s²).'],
      given: { head: ['r (cm)', 't (s)'], rows: R.map((x, i) => [f(x, 3), f(t[i], 1)]) },
      table: { head: ['r (cm)', 't (s)', 'v = 40/t (cm/s)', 'r² (cm²)'], rows: R.map((x, i) => [f(x, 3), f(t[i], 1), f(v[i], 3), f(r2[i], 4)]) },
      calc: [`\\text{slope} = \\frac{\\Delta v}{\\Delta r^2} = ${f(m, 1)}\\ \\text{cm}^{-1}\\text{s}^{-1}`, `\\eta = \\frac{2 \\times 6.54 \\times 980}{9 \\times ${f(m, 1)}} = ${f(eta, 2)}\\ \\text{P}`],
      answer: [`η ≈ ${f(eta, 2)} poise = ${f(eta / 10, 3)} Pa·s.`, `η ≈ ${f(eta, 2)} poise = ${f(eta / 10, 3)} Pa·s.`],
      ask: { ar: 'معامل اللزوجة η', en: 'Viscosity η', unit: 'P (poise)', val: eta, tol: .04 } };
  },
  surface() {
    const g0 = r(rnd(70, 75), 1), R = [.025, .035, .05, .075];
    const hh = R.map(x => r(2 * g0 / (980 * x) * (1 + noise(.01)), 2)), gs = R.map((x, i) => hh[i] * 980 * x / 2), gm = mean(gs);
    return { ...base('surface'),
      q: ['أربع أنابيب شعرية معروفة أنصاف أقطارها اتغطست رأسيًا في ماء (ρ = 1 g/cm³) وقيس الارتفاع h في كل واحدة. احسب γ = hρgr/2 لكل أنبوبة والمتوسط (g = 980 cm/s²).', 'Four capillary tubes of known radius were dipped upright in water (ρ = 1 g/cm³) and the rise h measured in each. Work out γ = hρgr/2 for each tube and the mean (g = 980 cm/s²).'],
      given: { head: ['r (cm)', 'h (cm)'], rows: R.map((x, i) => [f(x, 3), f(hh[i], 2)]) },
      table: { head: ['r (cm)', 'h (cm)', 'γ (dyne/cm)'], rows: R.map((x, i) => [f(x, 3), f(hh[i], 2), f(gs[i], 2)]) },
      calc: [`\\gamma_1 = \\frac{${f(hh[0], 2)} \\times 1 \\times 980 \\times ${R[0]}}{2} = ${f(gs[0], 2)}\\ \\text{dyne/cm}`, `\\bar\\gamma = \\frac{${gs.map(x => f(x, 2)).join(' + ')}}{4} = ${f(gm, 2)}\\ \\text{dyne/cm}`],
      answer: [`متوسط التوتر السطحي γ ≈ ${f(gm, 2)} dyne/cm = ${f(gm / 1000, 4)} N/m.`, `The mean surface tension is γ ≈ ${f(gm, 2)} dyne/cm = ${f(gm / 1000, 4)} N/m.`],
      ask: { ar: 'متوسط التوتر السطحي γ', en: 'Mean surface tension γ', unit: 'dyne/cm', val: gm, tol: .02 } };
  },
  sound() {
    const Tc = Math.round(rnd(15, 30)), v0 = (331 + .6 * Tc) * 100, F = pick([[256, 320, 384, 512], [288, 341.3, 426.7, 512], [256, 288, 384, 480]]);
    const L = F.map(x => r(v0 / (4 * x) - 1.8 + noise(.1), 1)), lam = L.map(x => 4 * (x + 1.8)), v = lam.map((x, i) => x * F[i] / 100), vm = mean(v);
    return { ...base('sound'),
      q: [`أنبوبة رنين قطرها d = 3 cm مغلقة من طرف بالماء. لكل شوكة قيس طول عمود الهواء L عند أول رنين. احسب سرعة الصوت بتصحيح الطرف 0.6d، والمتوسط بالـ m/s.`, `A resonance tube of diameter d = 3 cm is closed at one end by water. For each fork the air column L at the first resonance was measured. Find the speed of sound with the 0.6d end correction, and the mean in m/s.`],
      given: { head: ['F (Hz)', 'L (cm)'], rows: F.map((x, i) => [x, f(L[i], 1)]) },
      table: { head: ['F (Hz)', 'L (cm)', 'λ = 4(L + 1.8) (cm)', 'v = λF (m/s)'], rows: F.map((x, i) => [x, f(L[i], 1), f(lam[i], 1), f(v[i], 1)]) },
      calc: [`\\bar v = \\frac{${v.map(x => f(x, 1)).join(' + ')}}{4} = ${f(vm, 1)}\\ \\text{m/s}`],
      answer: [`سرعة الصوت v ≈ ${f(vm, 1)} m/s.`, `The speed of sound is v ≈ ${f(vm, 1)} m/s.`],
      ask: { ar: 'متوسط سرعة الصوت v', en: 'Mean speed of sound v', unit: 'm/s', val: vm, tol: .02 } };
  },
};

/* is a typed answer right? relative tolerance, or absolute for temperatures */
export function mark(ask, typed) {
  const x = parseFloat(String(typed).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(',', '.'));
  if (!isFinite(x)) return null;
  const off = Math.abs(x - ask.val);
  return ask.abs != null ? off <= ask.abs : off <= Math.abs(ask.val) * ask.tol;
}

/* ---------------- the page ---------------- */
const MODES = [['solved', 'مسائل محلولة', 'Worked problems'], ['practice', 'حلّها بنفسك', 'Solve it yourself']];

export function renderSolve(host, id, mode, hooks = {}) {
  const ids = EXPS.map(e => e.id).filter(k => SOLVED[k]);
  if (!ids.includes(id)) id = ids[0];
  if (!MODES.some(m => m[0] === mode)) mode = 'solved';
  const e = EXPS.find(x => x.id === id);
  host.innerHTML = `
    <div class="sx-pick" role="navigation" aria-label="اختار التجربة">${ids.map(k => { const x = EXPS.find(y => y.id === k); return `<a class="pill sx-chip${k === id ? ' on' : ''}" href="#/solve/${k}/${mode}"${k === id ? ' aria-current="page"' : ''}>${x.ar}</a>`; }).join('')}</div>
    <div class="sx-top">
      <div class="seg sv-seg" role="tablist" aria-label="نوع الحل" data-p="${mode === 'solved' ? 0 : 1}">${MODES.map(([k, ar, en]) => `<a role="tab" aria-selected="${k === mode}" href="#/solve/${id}/${k}" class="${k === mode ? 'on' : ''}"><span class="dot"></span>${ar} <small>${en}</small></a>`).join('')}<i class="seg-ink"></i></div>
      <a class="btn sx-back" href="#/exp/${id}">${ic('beaker')}ارجع للتجربة <small>${e.en}</small></a>
    </div>
    <div id="sxBody"></div>`;
  const body = $('#sxBody', host);
  if (mode === 'solved') solvedMode(body, id); else practiceMode(body, id, hooks);
}

function solvedMode(body, id) {
  const probs = [SOLVED[id], SHEET[id]].filter(Boolean);
  const tabs = [['مسألة ١', 'Problem 1'], ['مسألة ٢ · شيت المعمل', 'Problem 2 · lab sheet']];
  body.innerHTML = `<div class="sv-bar">
      <div class="seg sv-seg sv-pp" role="tablist" aria-label="اختار المسألة" data-p="0">${probs.map((_, i) => `<button role="tab" id="sv-tab-${i}" aria-controls="sv-panel-${i}" aria-selected="${!i}" data-p="${i}" class="${i ? '' : 'on'}"><span class="dot"></span>${tabs[i][0]} <small>${tabs[i][1]}</small></button>`).join('')}<i class="seg-ink"></i></div>
      <div class="sv-dl"><a class="btn" href="pdf/Physics_Lab_Practice_Sheet.docx" download>${ic('file')}شيت التمارين <small>Practice sheet</small></a><a class="btn" href="pdf/Physics_Lab_Model_Answers_Sheet.docx" download>${ic('check')}شيت الإجابات <small>Model answers</small></a></div>
    </div>
    ${probs.map((p, i) => `<div class="sv-panel" role="tabpanel" id="sv-panel-${i}" aria-labelledby="sv-tab-${i}" data-p="${i}"${i ? ' hidden' : ''}>${solvedHTML(p)}</div>`).join('')}`;
  renderMath(body);
  const seg = $('.sv-pp', body);
  seg.addEventListener('click', ev => {
    const b = ev.target.closest('button[data-p]'); if (!b || b.classList.contains('on')) return;
    const p = b.dataset.p; seg.dataset.p = p;
    $$('button', seg).forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
    $$('.sv-panel', body).forEach(x => { x.hidden = x.dataset.p !== p; if (!x.hidden) { x.classList.remove('enter'); void x.offsetWidth; x.classList.add('enter'); } });
  });
}

function practiceMode(body, id, { onRight, onCheck } = {}) {
  const key = 'pl:solve:' + id;
  const score = store.get(key, { right: 0, tries: 0 });
  const p = GEN[id]();
  const t0 = Date.now();
  body.innerHTML = `
    <div class="card sx-exam" data-reveal>
      <div class="sx-exam-h">
        <div class="sv-head"><span class="sv-k">؟</span><b>سؤال الامتحان</b><span class="en">Exam question</span></div>
        <div class="sx-meta"><span class="sx-timer" aria-label="الوقت">${ic('timer')}<b>00:00</b></span><span class="sx-score" title="إجابات صح من كل محاولاتك في التجربة دي">${ic('award')}<b>${score.right}/${score.tries}</b></span></div>
      </div>
      ${bi(p.q[0], p.q[1])}
      <div class="tbl-wrap sv-tbl"><table class="tbl"><thead><tr>${p.given.head.map(c => `<th>${subs(c)}</th>`).join('')}</tr></thead><tbody>${p.given.rows.map(rw => `<tr>${rw.map(c => `<td>${subs(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      ${bi('حلّها في ورقة بنفس خطوات الامتحان بالترتيب: ١ الهدف ← ٢ النظرية ← ٣ الأدوات ← ٤ الخطوات ← ٥ النتايج. وبعدين اكتب الناتج النهائي هنا وصحّح.', 'Solve it on paper in the exam\'s order: 1 Aim → 2 Theory → 3 Tools → 4 Steps → 5 Results. Then type your final answer here and check it.', 'sx-howto')}
      <form class="sx-ans" novalidate>
        <label for="sxIn">${p.ask.ar} <small>${p.ask.en}</small></label>
        <div class="sx-row"><input id="sxIn" inputmode="decimal" autocomplete="off" placeholder="إجابتك" aria-describedby="sxFb"><span class="sx-unit" dir="ltr">${subs(p.ask.unit)}</span></div>
        <div class="sx-btns"><button class="btn primary" type="submit">${ic('check')}صحّح</button><button class="btn" type="button" data-a="show">${ic('book')}ورّيني الحل</button><button class="btn" type="button" data-a="new">${ic('spark')}سؤال جديد</button></div>
        <p class="sx-fb" id="sxFb" role="status" aria-live="polite"></p>
      </form>
    </div>
    <div class="sx-sol" hidden>
      <h3 class="sx-sol-h">الحل النموذجي <small>Model answer</small></h3>
      ${solvedHTML(p, { noQ: true })}
      <div class="sx-again"><button class="btn primary" type="button" data-a="new">${ic('spark')}سؤال جديد بأرقام تانية <small>New question</small></button></div>
    </div>`;
  renderMath(body);
  const timer = $('.sx-timer b', body);
  const tick = setInterval(() => { if (!timer.isConnected) return clearInterval(tick); const s = Math.floor((Date.now() - t0) / 1000); timer.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 1000);
  const fb = $('.sx-fb', body), input = $('#sxIn', body), sol = $('.sx-sol', body);
  let done = false;
  const show = () => { clearInterval(tick); if (sol.hidden) { sol.hidden = false; sol.classList.add('enter'); sol.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
  $('.sx-ans', body).addEventListener('submit', ev => {
    ev.preventDefault();
    const ok = mark(p.ask, input.value);
    if (ok === null) { fb.className = 'sx-fb warn'; fb.textContent = 'اكتب رقم الأول (Type a number first).'; input.focus(); return; }
    const exact = p.ask.val >= 100 ? p.ask.val.toFixed(1) : p.ask.val.toPrecision(3);
    if (!done) { done = true; score.tries++; if (ok) score.right++; store.set(key, score); $('.sx-score b', body).textContent = `${score.right}/${score.tries}`; }
    fb.className = 'sx-fb ' + (ok ? 'ok' : 'bad');
    fb.innerHTML = ok ? `صح! ${ic('check')} الإجابة النموذجية <bdi dir="ltr">${exact} ${p.ask.unit}</bdi>. Correct!`
                      : `مش مظبوطة. الإجابة النموذجية <bdi dir="ltr">${exact} ${p.ask.unit}</bdi>، شوف الحل خطوة بخطوة تحت. Not quite.`;
    input.setAttribute('aria-invalid', String(!ok));
    onCheck?.(ok, fb); if (ok) onRight?.(fb);
    show();
  });
  body.addEventListener('click', ev => {
    const a = ev.target.closest('[data-a]')?.dataset.a;
    if (a === 'show') show();
    if (a === 'new') { practiceMode(body, id, { onRight, onCheck }); body.closest('#sxBody')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }, { once: false });
}
