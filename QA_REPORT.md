# QA Report: معمل الفيزياء التفاعلي

- **اتعمل:** 2026-12-12، على commit `4da3775` (فيه تصليحات impeccable، ومترفعش على GitHub لسه).
- **اتختبر على:** localhost:5317 + الموقع اللايف https://morfi28i.github.io/physics-lab/
- **الأدوات:** Playwright (Chromium) و axe-core 4 و Lighthouse 12، بالإضافة لفحص يدوي.
- **إعادة التشغيل:** شوف آخر قسم.

---

## ✅ بعد التصليح (2026-12-12)

كل الـ 20 مشكلة اتعاملت. **QA: ‏54 ✓ / 0 ✗ / 1 تحذير / 1 مش متختبر**، بعد ما كانت 44 / 5 / 6 / 1. والـ e2e ‏13/13، والـ unit ‏15/15، و impeccable ‏0.

| | قبل | بعد |
|---|---|---|
| Lighthouse Perf (mobile، لوكال) | 51 | **85** |
| LCP (mobile) | 6.3s | **3.8s** |
| CLS | 0.41 | **0.05** |
| أول فتحة على 4G بطيء + معالج أبطأ 4 مرات | 7.3s | **4.2s** |
| axe serious | 5 قواعد | **0** |

- **P‑01/02/03 (XSS):** فيه دالة `esc()` في `lib.js` بتتستخدم في التقرير والراسم والجدول. وزيادة على كده، CSP بقى بيمنع أي سكريبت متزرّع إنه يشتغل.
- **P‑12:** أرقام عربي: الخانات بقت `type=text inputmode=decimal`. وأي حد يكتب ٢٫٥ بتتحوّل 2.5 وهو بيكتب. و `num()` بقت بتفهم ٠-٩ و ٫ و ، كمان.
- **P‑04/06/17:** KaTeX بقى جوه المشروع في `vendor/katex/` (حوالي 600KB، معاه الخطوط والرخصة). بيتحمّل بس في الصفحات اللي فيها معادلات، وبيشتغل أوفلاين. وملف الخطوط بقى مش بيوقف الرسم.
- **P‑05:** الـ spotlight بتاع الجولة بيتحرك بـ `transform` ومتثبّت من الشمال، و `#app` بقى `min-height`.
- **P‑07→P‑11:** `.brand` و xpChip بقوا من غير aria-label (الاسم هو النص الظاهر + نص مخفي للـ screen reader)، والقفل بقى نص مخفي. القاموس والجداول بقوا `tabindex=0` + `role=region`، والرسم ليه اسم.
  - **ولقيت باج حقيقي:** `·` جوه `\text{}` كان بيطلع أحمر في 7 معادلات (cal/g·°C و Pa·s). اتصلّح.
- **P‑13:** كل checkbox مخفي بقى مغطي الصف بتاعه كله، وكل السويتشات بقت 44px.
- **P‑14:** الـ BOM بقى للـ CSV بس، والاستيراد لسه بيقرا الملفات القديمة.
- **P‑15:** PDF مش متحمّل وانت أوفلاين بقى يظهر له صفحة عربي بتشرح إزاي تحمّله.
- **P‑16:** `Content-Security-Policy` و `referrer` بقوا meta. شلت كل الـ inline handlers، والـ inline script الوحيد ليه hash.
- **P‑19:** التست الـ flaky طلع إن الجولة بتغطي الهيدر عند 1.4 ثانية. التست بقى يبدأ والجولة متشافة خلاص.
- **P‑20 (طلع حقيقي وأخطر من اللي كنت فاكره):** GitHub Pages بيشغّل Jekyll، و Jekyll بيشيل أي ملف اسمه بيبدأ بـ `_`. فـ `js/sims/_kit.js` ماكانش موجود على الموقع خالص، و**معمل 4 تجارب (التبريد، الحرارة النوعية، اللزوجة، الشمع) كان واقع على الموقع اللايف من أول نشر**. التصليح: ملف `.nojekyll`، واتأكدت إن الـ 8 شغالين لايف، وفيه unit test بيمنع إن ده يرجع. والمحاكاة اللي بتفشل في التحميل كمان بتتعاد مرة لوحدها بعد 1.5 ثانية.
- **P‑18:** متغيرش، Info بس (الريبو public أصلًا).
- **اللي فاضل:** تحذير 44px (best practice، والحد الأدنى 24px عدّى)، و Firefox/WebKit.

---

## 1) الخلاصة (التقرير الأصلي قبل التصليح)

**التقييم: 7.5 / 10. Go بشرط** إن P‑01 يتصلّح قبل ما حد ينشر ملف backup في جروب.

التطبيق ثابت جدًا:
- الـ 15 صفحة شغالة من غير أي JavaScript error.
- مفيش scroll بالعرض على 10 مقاسات شاشة ولا على zoom 200%.
- بيشتغل أوفلاين.
- بيستحمل localStorage مقفول أو بيانات بايظة.
- بيعرض 1000 صف عادي ومفيش memory leak.

المشاكل الحقيقية في أربع حتت: كام input بيترسم كـ HTML (XSS)، وأول تحميل على الموبايل تقيل، وشوية accessibility، والأرقام العربي (٢٫٥).

**أخطر 5:**
1. **P‑01:** ملف backup متعدّل ممكن يشغّل كود في متصفح أي حد يستورده.
2. **P‑12:** لو الطالب كتب الأرقام بالكيبورد العربي (٢٫٥) الخانة بتتمسح من غير أي رسالة.
3. **P‑04:** لو الـ CDN بتاع KaTeX مقفول (شبكة الجامعة مثلًا)، القوانين بتظهر كود خام (`\frac`).
4. **P‑05 / P‑06:** أول زيارة على موبايل بطيء: LCP ‏7.1s و CLS ‏0.24.
5. **P‑07 / P‑09 / P‑11:** أخطاء axe من النوع "serious": الأسماء المسموعة مش زي النص الظاهر، وفيه أماكن بتعمل scroll ومش بتتوصل بالكيبورد، وفيه contrast ضعيف.

## 2) Scorecard

| Phase | الحالة | Score | مشاكل |
|---|---|---|---|
| 0 Recon | ✅ | — | static PWA, vanilla JS, من غير build ولا backend |
| 1 Build & static | ⚠️ | 8 | 1 (CDN من غير SRI) |
| 2 Functional | ✅ | 9 | 0 (15 route + 3 routes مش موجودة + back/forward) |
| 3 Forms & validation | ⚠️ | 7 | 1 (أرقام عربي) |
| 4 Auth | N/A | — | مفيش حسابات ولا login |
| 5 Security | ❌ | 5 | 3 (XSS ×2، مفيش CSP) |
| 6 API / Backend | N/A | — | مفيش backend، كله ملفات static |
| 7 UI / UX | ✅ | 9 | 0 (impeccable نضيف على كل الصفحات) |
| 8 Responsive | ⚠️ | 8 | 1 (tap targets صغيرة) + Firefox/WebKit متختبروش |
| 9 Accessibility | ⚠️ | 7 | 5 (axe serious) |
| 10 i18n / RTL | ⚠️ | 8 | 1 (أرقام عربي) |
| 11 Performance | ⚠️ | 6 | 2 (LCP / CLS) |
| 12 Resilience / PWA | ⚠️ | 8 | 2 (KaTeX من غير نت، PDF أوفلاين) |
| 13 SEO & sharing | ✅ | 10 | 0 (Lighthouse SEO 100) |
| 14 Data integrity | ✅ | 9 | 1 (BOM في JSON) |
| 15 Personas | ⚠️ | — | شوف تحت |
| 16 Regression suite | ✅ | — | `tests/qa-audit/` |

## 3) Findings

| ID | المشكلة | Phase | Severity | المكان | إزاي تتكرر | المتوقع / اللي حصل | الدليل | التصليح | Effort |
|---|---|---|---|---|---|---|---|---|---|
| **P‑01** | ملف backup متعدّل بيشغّل كود (stored XSS عن طريق الاستيراد) | 5 | **High** | `js/tools.js:71-77` (الاستيراد بيقبل أي قيمة) → `js/tools.js:86,95` (الاسم بيترسم HTML) | الأدوات ← استيراد ملف فيه `report.name = "><img onerror=…>` ← صفحة التقرير | المتوقع: يظهر نص عادي. اللي حصل: الكود اشتغل 3 مرات | `tests/qa-audit/results-physics/run.log`، `evil-backup.json` | escape لكل قيمة قبل ما تدخل HTML (اعمل `esc()` في lib.js، أو اكتب `.value` / `textContent` من JS)، واتأكد من شكل البيانات وقت الاستيراد | S |
| **P‑02** | اسم الطالب/الكود/السكشن في التقرير من غير escape | 5 / 3 | Medium | `js/tools.js:86-87,95` | اكتب `أحمد "الأول"` في الاسم ← reload | المتوقع: الاسم كامل. اللي حصل: الاسم بيتقص عند `"`، و `<b>` بتترسم كـ HTML | run.log: «report: student name… executed» | نفس تصليح P‑01 | S |
| **P‑03** | أسماء محاور الراسم البياني بتترسم HTML (DOM XSS) | 5 | Low | `js/tools2.js:65` → `chartSVG` | الأدوات ← الراسم ← اسم محور x = `<img onerror…>` | المتوقع: نص. اللي حصل: الكود اشتغل، وأي `<` بيبوّظ الـ SVG | run.log | escape لـ `xlabel` و `ylabel` جوه `chartSVG` | S |
| **P‑04** | القوانين بتظهر كود خام لو jsDelivr مقفول أو أول زيارة من غير نت | 12 | Medium | `index.html:36-38` | اقفل `cdn.jsdelivr.net` ← افتح النظرية | المتوقع: معادلات. اللي حصل: `$T$` و `\frac` و `\pi` | `results-physics/screenshots/theory-no-katex.png` | استضيف KaTeX جوه المشروع (`vendor/katex/`) وحطّه في كاش الـ SW | M |
| **P‑05** | Layout shift ‏(CLS 0.24 لايف / 0.41 لوكال) | 11 | Medium | `.tour-spot` (بيتحرك بـ left/top) + `footer.foot` (بينط لتحت لما `#app` يتملي) | Lighthouse mobile على الرئيسية، أول زيارة | المتوقع: CLS < 0.1. اللي حصل: 0.24 | `lh-live-mobile.json` ← `layout-shifts` | `#app { min-height: 100vh }`، وحرّك الـ spotlight بـ `transform` | S |
| **P‑06** | أول تحميل بطيء على الموبايل: Perf 52، LCP 7.1s | 11 | Medium | KaTeX CSS + Google Fonts CSS بيوقفوا الرسم (تقدير ~1.2s)؛ KaTeX JS ‏63KB بيتحمّل في كل الصفحات | Lighthouse mobile لايف | المتوقع: LCP < 2.5s. اللي حصل: 7.1s | `lh-live-*.json` | حمّل KaTeX في صفحات القوانين بس (lazy)، و preload للخط الأساسي، أو استضيف الخطوط | M |
| **P‑07** | الاسم المسموع مش زي النص الظاهر (`label-content-name-mismatch`) | 9 | Medium | `.brand` وأزرار في الهيدر (30 عنصر × 15 صفحة) | axe | اللي بيستخدم التحكم بالصوت مش هيعرف يدوس عليهم بكلامه | `results-physics/results.json` (9-a11y) | خلّي الـ `aria-label` يبدأ بنفس النص الظاهر، أو شيله | S |
| **P‑08** | `aria-label` على `<em>` (ممنوع) في شارات التقدّم | 9 | Low | `js/progress.js:136` (اتضاف النهارده مع أيقونة القفل) | axe على `#/progress` | — | results.json | حط `role="img"` + `aria-label` على الـ svg، أو نص مخفي | S |
| **P‑09** | أماكن بتعمل scroll ومش بتتوصل بالكيبورد | 9 | Medium | `#gList` (القاموس)، وجدول في `#/exp/specific` | axe | مستخدم الكيبورد مش هيقدر يعمل scroll فيهم | results.json | `tabindex="0"` + `aria-label` | S |
| **P‑10** | رسم الراسم البياني ملوش اسم للـ screen reader | 9 | Low | `.chart` في `#/tools` | axe `svg-img-alt` | — | results.json | `role="img"` + `aria-label` فيه ملخص للبيانات | S |
| **P‑11** | contrast ضعيف | 9 | Medium | داكن: نص KaTeX في اشتقاق specific و viscosity. فاتح: `.corr-item .tag` في 8 تجارب | axe | المتوقع: 4.5:1. اللي حصل: أقل | results.json | غمّق `.corr-item .tag` في الفاتح، وحدّد لون `.katex` | S |
| **P‑12** | الأرقام العربي (٢٫٥) بتتمسح من غير رسالة | 3 / 10 | **Medium‑High** | كل الخانات اللي `type=number` (جدول القراءات، محوّل الوحدات، …) | كيبورد عربي ← اكتب ٢٫٥ | المتوقع: 2.5. اللي حصل: الخانة بتفضى | run.log: «Arabic-Indic digits» | `type="text" inputmode="decimal"` + تحويل `٠-٩` و `٫` و `،` لأرقام إنجليزي جوه `num()` | M |
| **P‑13** | أهداف لمس صغيرة على الموبايل | 8 | Low | checkboxes التقرير 16×16، سويتش الراسم ارتفاعه 13px، السلايدرز 22px | 375px | المطلوب 24×24 كحد أدنى (WCAG 2.5.8)، والأحسن 44 | run.log | كبّر الـ label المحيط أو `min-height: 44px` | S |
| **P‑14** | ملف الـ backup فيه BOM فبرامج تانية مش بتقراه | 14 | Low | `download()` بتضيف `﻿` لكل الملفات | صدّر ← `JSON.parse` في node أو python | التطبيق نفسه بيقراه عادي | `results-physics/export-backup.json` | الـ BOM للـ CSV بس | S |
| **P‑15** | ملفات PDF المعمل مش موجودة أوفلاين لو متفتحتش قبل كده | 12 | Low | `sw.js` (PDF = runtime cache) | أوفلاين ← افتح PDF أول مرة | محتاجة رسالة واضحة أو زرار «حمّل للأوفلاين» | run.log | رسالة من الـ SW + زرار تحميل | S |
| **P‑16** | مفيش Content‑Security‑Policy | 5 | Low | `index.html` (GitHub Pages مش بيسمح بـ headers) | Lighthouse `csp-xss` | كانت هتقلّل خطر P‑01 لـ P‑03 | lh json | `<meta http-equiv="Content-Security-Policy">` بـ script-src محدد | M |
| **P‑17** | سكريبتات الـ CDN من غير SRI | 1 / 5 | Low | `index.html:36-38` | — | لو الـ CDN اتخترق، الكود بيشتغل عندنا | — | `integrity=` + `crossorigin`، أو استضافة محلية (زي P‑04) | S |
| **P‑18** | الملفات الداخلية متاحة على الموقع اللايف | 5 | Info | `tests/` و `HANDOFF.md` و `PLAN.md` و `media/*.mp4` (6MB) → 200 | curl | مفيهاش أسرار، والريبو public أصلًا | curl | اختياري: انقلهم برا اللي Pages بينشره | S |
| **P‑19** | تست e2e «Light in Settings» فشل مرة واحدة (timeout) | 16 | Low | `tests/e2e.mjs:64` | أول run بعد تعديلات كتير | عدّى في المرات اللي بعدها | — | `waitForSelector('#setBtn:enabled')` قبل الـ click | S |
| **P‑20** | Lighthouse بس: 4 محاكيات «Failed to fetch dynamically imported module» | 12 | Low (**UNVERIFIED**) | `js/app.js:135` (الرئيسية بتحمّل التمانية مرة واحدة) | ظهرت في run واحد للايف | متكررتش في 3 runs (سريع، بطيء، بـ SW) | `lh-live-mobile.json` ← errors-in-console | محاولة تانية تلقائية بعد ثانيتين، أو تحميل المحاكيات واحدة ورا التانية | S |

## 4) Quick wins (كل واحدة أقل من 15 دقيقة)

P‑01/P‑02/P‑03 (دالة `esc()` واحدة)، P‑05، P‑07، P‑08، P‑09، P‑10، P‑11، P‑14، P‑17، P‑19.

## 5) ترتيب التصليح

1. **P‑01 + P‑02 + P‑03:** دالة `esc()` في `lib.js` وتتستخدم في التقرير والراسم والاستيراد. ده الأمان، والطلبة بيتبادلوا الملفات.
2. **P‑12:** الأرقام العربي. أغلب الطلبة في مصر بيكتبوا بالكيبورد العربي، فده بيضيّع قراءات بجد.
3. **P‑04 + P‑17 + P‑06:** استضافة KaTeX محليًا وتحميلها بس في الصفحات اللي فيها قوانين. بتحل الأوفلاين والسرعة والـ SRI مرة واحدة.
4. **P‑05:** الـ CLS.
5. **P‑07 → P‑11:** accessibility.
6. الباقي: P‑13، P‑14، P‑15، P‑16، P‑19.

## 6) اللي ماتختبرش ومين السبب

- **Firefox و Safari/WebKit:** مش متسطبين على الجهاز. محتاجين `npx playwright install firefox webkit` (حوالي 200MB) ومستني موافقتك. ده مهم بالذات لأن Safari على الآيفون هو الوحيد هناك.
- **Screen reader حقيقي** (VoiceOver/TalkBack): غطّيته بـ axe وفحص التركيز بالكيبورد بس.
- **موبايل حقيقي:** اتختبر بمحاكاة 4G بطيء + معالج أبطأ 4 مرات، مش على جهاز فعلي.
- **Phase 4 و 6:** N/A، مفيش حسابات ولا backend.
- **Load test:** N/A، ملفات static على GitHub Pages.
- **Security headers:** GitHub Pages مش بيسمح بيها. الموجود: HSTS ‏(ok)، و Cache‑Control 10 دقايق (مش بإيدنا).

## 7) الشخصيات (Phase 15)

1. **طالب بموبايل أندرويد بطيء:** أول فتحة بطيئة (P‑06)، والأرقام العربي بتتمسح (P‑12)، وبعد كده التطبيق كله أوفلاين ✓.
2. **مستخدم سريع بالكيبورد:** `/` للبحث و `M` للصوت و Esc وفلاش كاردز بالأسهم كلهم شغالين ✓، و Tab بيظهر ring في كل مكان ✓.
3. **مستخدم متلخبط** (back و refresh وبيسيب في النص): الجدول والملاحظات بيتحفظوا، والصفحات اللي مش موجودة بيظهر لها صفحة فيها رجوع ✓.
4. **مستخدم عايز يأذي:** P‑01 (ملف backup متعدّل) هو المدخل الوحيد اللي اشتغل.
5. **Admin:** N/A.
6. **Screen reader:** P‑07 و P‑09 و P‑10.
7. **راجع بعد أسابيع:** الـ SW بيحدّث النسخة، والبيانات القديمة أو البايظة مش بتوقع التطبيق ✓.

## 8) إعادة التشغيل

```bash
node tests/qa-audit/physics.mjs                 # 56 check, النتايج في tests/qa-audit/results-physics/
node tests/e2e.mjs                              # 13 e2e
node --test tests/unit.test.mjs                 # 15 unit
```

التفاصيل في [tests/qa-audit/README.md](tests/qa-audit/README.md).
