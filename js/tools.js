/* ============================================================
   tools.js — toolbox (stopwatch, units, stats, glossary, formulas,
   backup) and the printable lab report.
   ============================================================ */
import { ic } from './icons.js';
import { $, $$, h, store, mean, std, fmt, sig, beep, toast, download, chartSVG, renderMath, esc, num } from './lib.js';
import { track } from './progress.js';
import { sfx } from './sfx.js';

export const GLOSS = [
  ['Aim', 'الهدف'], ['Theory', 'النظرية'], ['Procedure', 'خطوات العمل'], ['Apparatus / Tools', 'الأدوات'], ['Results', 'النتائج'],
  ['Simple Harmonic Motion (S.H.M)', 'الحركة التوافقية البسيطة'], ['Periodic time', 'الزمن الدوري'], ['Acceleration', 'العجلة'], ['Equilibrium point', 'نقطة الاتزان'],
  ['Restoring force', 'قوة الاسترجاع'], ['Slope', 'الميل'], ['Percentage error', 'نسبة الخطأ المئوية'], ['Deformation', 'التشوه'], ['Elastic limit', 'حد المرونة'],
  ['Spring constant', 'ثابت الزنبرك'], ['Freezing point', 'درجة التجمد'], ['Latent heat', 'الحرارة الكامنة'], ['Plateau', 'الجزء الأفقي (الهضبة)'],
  ['Specific heat', 'الحرارة النوعية'], ['Calorimeter', 'مسعر حراري'], ['Method of mixtures', 'طريقة الخلط'], ['Time constant', 'ثابت الزمن'],
  ['Viscosity', 'اللزوجة'], ['Terminal velocity', 'السرعة الحدية'], ['Buoyancy', 'قوة الطفو'], ['Density', 'الكثافة'], ['Poise', 'بواز (وحدة اللزوجة CGS)'],
  ['Surface tension', 'التوتر السطحي'], ['Cohesion', 'التماسك'], ['Adhesion', 'التلاصق'], ['Capillary action', 'الخاصية الشعرية'], ['Meniscus', 'الهلالة'],
  ['Resonance', 'الرنين'], ['Standing wave', 'موجة موقوفة'], ['Node', 'عقدة'], ['Antinode', 'بطن'], ['End correction', 'تصحيح الطرف'], ['Wavelength', 'الطول الموجي'],
  ['Frequency', 'التردد'], ['Longitudinal wave', 'موجة طولية'], ['Transverse wave', 'موجة مستعرضة'], ['Tuning fork', 'شوكة رنانة'], ['Vernier', 'فرنية'], ['Micrometer', 'ميكرومتر']
];
export const FORMULAS = [
  ['البندول', 'T = 2\\pi\\sqrt{L/g}\\;\\Rightarrow\\; g = 4\\pi^2/\\text{slope}'], ['هوك', 'F = -kx \\;\\Rightarrow\\; k = \\Delta F/\\Delta x'], ['الحرارة الكامنة', 'Q = mL'],
  ['الحرارة النوعية', 'C_s = \\dfrac{(M_wC_w + M_cC_c)(T_f - T_w)}{M_s(T_i - T_f)}'], ['نيوتن للتبريد', '\\ln(T-T_a) = -\\dfrac{t}{\\tau} + \\ln(T_0-T_a)'],
  ['ستوكس', 'F = 6\\pi\\eta r v'], ['اللزوجة', '\\eta = \\dfrac{2}{9}\\dfrac{r^2(\\rho_2-\\rho_1)g}{v}'], ['التوتر السطحي', '\\gamma = \\dfrac{h\\rho g r}{2}'],
  ['سرعة الصوت', 'v = \\lambda F,\\;\\lambda = 4(L + 0.6d)'], ['نسبة الخطأ', '\\dfrac{|x_{theo} - x_{exp}|}{x_{theo}}\\times 100']
];
const UNITS = {
  'القوة': { dyne: 1, N: 1e5, gf: 980.665, kgf: 980665 }, 'ثابت الزنبرك': { 'dyne/cm': 1, 'N/m': 1000 },
  'اللزوجة': { poise: 1, cP: 0.01, 'Pa·s': 10, 'mPa·s': 0.01 }, 'الطول': { cm: 1, m: 100, mm: 0.1, km: 1e5, inch: 2.54 },
  'الطاقة/الحرارة': { cal: 1, J: 0.239006, kJ: 239.006, kcal: 1000 }, 'التوتر السطحي': { 'dyne/cm': 1, 'N/m': 1000, 'mN/m': 1 },
  'السرعة': { 'm/s': 1, 'cm/s': 0.01, 'km/h': 1 / 3.6 }, 'العجلة': { 'cm/s²': 1, 'm/s²': 100 }
};

export function renderTools(root) {
  root.innerHTML = `<div class="tools-grid" style="padding-bottom:60px">
    <div class="tool" data-reveal><h2>⏱ ساعة إيقاف</h2><div class="sw-t" id="swT">00:00.00</div>
      <div class="sw-btns"><button class="btn primary" id="swGo">ابدأ</button><button class="btn" id="swLap">لفة</button><button class="btn" id="swRst">تصفير</button></div>
      <label style="display:flex;gap:8px;align-items:center;justify-content:center;margin-top:12px;font-size:14px">${ic('bell')} منبّه كل <input id="swInt" type="text" inputmode="decimal" autocomplete="off" value="30" style="width:70px;text-align:center"> ثانية</label>
      <ol class="sw-laps" id="swLaps"></ol></div>
    <div class="tool" data-reveal style="--d:1"><h2>⇄ محوّل الوحدات</h2><select id="uCat">${Object.keys(UNITS).map(k => `<option>${k}</option>`).join('')}</select>
      <div class="row2" style="margin-top:8px"><input id="uVal" type="text" inputmode="decimal" autocomplete="off" value="1"><select id="uFrom"></select></div><select id="uTo"></select><div class="big-out" id="uRes"></div></div>
    <div class="tool" data-reveal style="--d:2"><h2>∑ إحصاء وأخطاء</h2><p style="margin:0 0 8px;color:var(--muted);font-size:14px">الصق قراءات متكررة (مسافة/فاصلة/سطر):</p><textarea id="stIn">2.01 1.98 2.03 2.00 1.99</textarea>
      <div class="row2" id="stOut" style="margin-top:10px"></div></div>
    <div class="tool" data-reveal><h2>${ic('book')} قاموس المصطلحات</h2><input id="gQ" placeholder="ابحث…"><div class="gloss" id="gList" tabindex="0" role="region" aria-label="قائمة المصطلحات"></div></div>
    <div class="tool" data-reveal style="--d:1;grid-column:1/-1"><h2>∫ ورقة القوانين</h2><div class="formula-sheet">${FORMULAS.map(([n, f]) => `<div><b>${n}</b><div>$$${f}$$</div></div>`).join('')}</div></div>
    <div class="tool" data-reveal><h2>${ic('save')} نسخة احتياطية</h2><p style="margin:0 0 12px;color:var(--muted);font-size:14px">كل قراءاتك محفوظة في المتصفح ده. صدّرها عشان تنقلها لجهاز تاني.</p>
      <div class="sw-btns"><button class="btn primary" id="bkOut">تصدير JSON</button><label class="btn">استيراد<input type="file" id="bkIn" accept=".json" hidden></label></div></div>
  </div>`;
  renderMath(root);
  // stopwatch
  let t0 = 0, acc = 0, run = false, raf, lastBeep = 0;
  const el = $('#swT', root), fmtT = ms => { const s = ms / 1000; return `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}`; };
  const tick = () => { if (!el.isConnected) return; const ms = acc + (run ? performance.now() - t0 : 0); el.textContent = fmtT(ms); const iv = +$('#swInt', root).value * 1000; if (run && iv > 0 && Math.floor(ms / iv) > lastBeep) { lastBeep = Math.floor(ms / iv); beep(880, .25, .15); el.animate([{ color: 'var(--accent)' }, { color: 'inherit' }], 600); } raf = requestAnimationFrame(tick); };
  tick();
  $('#swGo', root).onclick = e => { if (run) { acc += performance.now() - t0; run = false; e.target.textContent = 'كمّل'; } else { t0 = performance.now(); run = true; e.target.textContent = 'إيقاف'; track('tool', { id: 'stopwatch' }); } };
  $('#swLap', root).onclick = () => { sfx('pop'); const ms = acc + (run ? performance.now() - t0 : 0); $('#swLaps', root).insertAdjacentHTML('beforeend', `<li>${fmtT(ms)}</li>`); };
  $('#swRst', root).onclick = () => { acc = 0; run = false; lastBeep = 0; $('#swGo', root).textContent = 'ابدأ'; $('#swLaps', root).innerHTML = ''; };
  // units
  const cat = $('#uCat', root), from = $('#uFrom', root), to = $('#uTo', root), val = $('#uVal', root), out = $('#uRes', root);
  const fill = () => { const u = Object.keys(UNITS[cat.value]); from.innerHTML = to.innerHTML = u.map(x => `<option>${x}</option>`).join(''); to.selectedIndex = 1; conv(); };
  const conv = () => { const U = UNITS[cat.value]; const r = +val.value * U[from.value] / U[to.value]; out.textContent = `${sig(r, 6)} ${to.value}`; };
  cat.onchange = fill; [from, to, val].forEach(x => x.oninput = () => { conv(); track('tool', { id: 'units' }); }); fill();
  // stats
  const st = () => { const a = $('#stIn', root).value.split(/[\s,،;]+/).map(Number).filter(isFinite); const m = mean(a), s = std(a); $('#stOut', root).innerHTML = [['n', a.length], ['المتوسط', sig(m, 5)], ['الانحراف المعياري', sig(s, 3)], ['الخطأ القياسي', sig(s / Math.sqrt(a.length), 3)], ['المدى', a.length ? sig(Math.max(...a) - Math.min(...a), 3) : '—'], ['عدم اليقين %', sig(s / Math.sqrt(a.length) / m * 100, 3)]].map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join(''); };
  $('#stIn', root).oninput = () => { st(); track('tool', { id: 'stats' }); }; st();
  // glossary
  const gl = q => $('#gList', root).innerHTML = GLOSS.filter(([e, a]) => !q || (e + a).toLowerCase().includes(q.toLowerCase())).map(([e, a]) => `<div><span>${e}</span><span>${a}</span></div>`).join('');
  $('#gQ', root).oninput = e => gl(e.target.value); gl('');
  // backup
  $('#bkOut', root).onclick = () => { download('physics-lab-backup.json', JSON.stringify(store.all(), null, 1), 'application/json'); toast('اتصدّرت النسخة الاحتياطية'); };
  $('#bkIn', root).onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let o; try { o = JSON.parse((await f.text()).replace(/^\ufeff/, '')); } catch (_) { return toast('الملف مش JSON صالح', 'warn'); }
    if (!o || typeof o !== 'object' || Array.isArray(o)) return toast('ده مش ملف نسخة احتياطية من المعمل', 'warn');
    const keys = Object.keys(o).filter(k => /^[\w:.-]{1,60}$/.test(k));
    if (!keys.length) return toast('الملف فاضي', 'warn');
    if (!confirm(`هتستورد ${keys.length} عنصر وهيكتبوا فوق بياناتك الحالية بنفس الأسماء. تكمّل؟`)) return;
    keys.forEach(k => store.set(k, o[k])); toast('اتاستوردت البيانات ✔ — هعيد تحميل الصفحة', 'ok'); setTimeout(() => location.reload(), 1200);
  };
  revealNow(root);
}

export function renderReport(root, EXPS, loadSim) {
  const info = store.get('report', { name: '', code: '', group: '', date: new Date().toISOString().slice(0, 10) });
  root.innerHTML = `<div class="tool report-form no-print" style="margin-bottom:24px">
    <div class="row2"><input id="rName" placeholder="اسم الطالب" value="${esc(info.name)}"><input id="rCode" placeholder="الكود / الرقم" value="${esc(info.code)}"></div>
    <div class="row2"><input id="rGroup" placeholder="السكشن / المجموعة" value="${esc(info.group)}"><input id="rDate" type="date" value="${esc(info.date)}"></div>
    <div class="checks">${EXPS.map((e, i) => { const n = store.get('data:' + e.id, null)?.rows?.length || 0; return `<label><input type="checkbox" value="${i}" ${n ? 'checked' : ''}>${e.ar} <small style="color:var(--muted)">(${n})</small></label>`; }).join('')}</div>
    <div class="sw-btns"><button class="btn" id="rBuild">عرض التقرير</button><button class="btn primary" id="rPrint">${ic('printer')} طباعة / PDF</button></div>
  </div><div id="rOut"></div>`;
  const save = () => store.set('report', { name: $('#rName').value, code: $('#rCode').value, group: $('#rGroup').value, date: $('#rDate').value });
  $$('input', root).forEach(i => i.addEventListener('input', save));
  const build = async () => {
    const sel = $$('.checks input:checked', root).map(c => EXPS[+c.value]); const o = $('#rOut');
    let html = `<div class="card" style="margin-bottom:16px"><h2 style="margin:0">تقرير معمل الفيزياء</h2><p style="margin:6px 0 0;color:var(--muted)">الاسم: <b>${esc($('#rName').value) || '—'}</b> · الكود: <b>${esc($('#rCode').value) || '—'}</b> · المجموعة: <b>${esc($('#rGroup').value) || '—'}</b> · التاريخ: <b>${esc($('#rDate').value)}</b></p></div>`;
    for (const e of sel) {
      const sim = await loadSim(e.id); if (!sim) continue; const A = sim.analysis;
      const d = store.get('data:' + e.id, null) || { fields: {}, rows: [] };
      const f = Object.fromEntries(A.fields.map(x => [x.id, d.fields?.[x.id] ?? x.value]));
      const out = A.compute(f, d.rows);
      html += `<div class="card" style="margin-bottom:16px;break-inside:avoid"><h2>${e.manual} — ${e.ar} <small style="color:var(--muted);font-family:var(--f-mono)">${e.en}</small></h2>
        <p><b>الهدف:</b> ${e.aim[0]}</p>
        <p style="font-size:14px;color:var(--muted)">${A.fields.map(x => `${x.label} = <b>${f[x.id]}</b>`).join(' · ')}</p>
        <div class="tbl-wrap" style="max-height:none" tabindex="0" role="region" aria-label="جدول القراءات"><table class="tbl"><thead><tr><th>#</th>${A.cols.map(c => `<th class="in">${c}</th>`).join('')}${A.derived.map(c => `<th class="dv">${c}</th>`).join('')}</tr></thead><tbody>${d.rows.map((r, i) => `<tr><td>${i + 1}</td>${r.map(v => `<td>${esc(v)}</td>`).join('')}${(out.derived?.[i] || []).map(v => `<td class="dv">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        ${out.result && isFinite(out.result.value) ? `<p style="font-size:18px;margin:14px 0 6px"><b>${out.result.label}: ${fmt(out.result.value, out.result.dp ?? 2)} ${out.result.unit}</b>${out.result.theo !== undefined ? ` — نسبة الخطأ: <b>${fmt(Math.abs(out.result.theo - out.result.value) / Math.abs(out.result.theo) * 100, 2)}%</b>` : ''}</p>` : ''}
        <div class="summary">${(out.summary || []).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
        <div class="charts">${(out.charts || []).map(c => `<figure class="chart-card"><figcaption>${c.title}</figcaption>${chartSVG(c)}</figure>`).join('')}</div></div>`;
    }
    if (!sel.length) html += '<p style="color:var(--muted)">اختار تجربة واحدة على الأقل.</p>';
    html += `<p class="credit" style="text-align:center;color:var(--muted)">Generated by Physics Lab Studio — Designed &amp; developed by Morfi</p>`;
    o.innerHTML = html; renderMath(o);
  };
  $('#rBuild').onclick = build; $('#rPrint').onclick = async () => { await build(); setTimeout(() => print(), 300); };
  build();
}
function revealNow(root) { requestAnimationFrame(() => $$('[data-reveal]', root).forEach(e => e.classList.add('in'))); }
