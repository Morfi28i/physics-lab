# SHORTCUTS — عايز تغيّر X؟ روح على Y على طول

## الشكل والألوان
| عايز تغيّر | روح على |
|---|---|
| ألوان الموقع (دارك) | `css/style.css` → أول بلوك `:root` |
| ألوان اللايت مود | `css/style.css` → `[data-theme="light"]` |
| اللون الأساسي (الكهرماني) | `--accent` في نفس البلوكين |
| ألوان الجرافات/البيانات | `--d1` `--d2` `--d3` `--d4` |
| لون كل تجربة (الكارت والهيرو) | `js/data.js` → `hue` في التجربة |
| الخطوط | `index.html` (لينك Google Fonts) + `--f-display` `--f-body` `--f-mono` في `style.css` |
| أنيميشن ظهور العناصر مع السكرول | `style.css` → `[data-reveal]` · الكود: `app.js` → `reveal()` |
| الهيرو المتحرك في الرئيسية | `app.js` → `heroCanvas()` · العنوان: `home()` → `words` |
| الموبايل | `style.css` → آخر الملف `@media (max-width: …)` |

## المحتوى
| عايز تغيّر | روح على |
|---|---|
| نظرية / اشتقاق / خطوات / هدف / أدوات تجربة | `js/data.js` → التجربة بالـ `id` → `theory` `derivation` `steps` `aim` `tools` |
| أسئلة الكويز | `js/data.js` → `quiz: [[سؤال, [اختيارات], رقم الصح]]` |
| النصايح والأمان | `js/data.js` → `tips` `safety` |
| تصحيحات المادة | `js/data.js` → `corrections: [[نوع, في المادة, الصح]]` |
| مدة/مستوى التجربة | `js/data.js` → `time` `level` |
| قاموس المصطلحات / ورقة القوانين | `js/tools.js` → `GLOSS` / `FORMULAS` |
| محوّل الوحدات | `js/tools.js` → `UNITS` |
| نص "عن المطوّر" + لينك البورتفوليو | `js/app.js` → `aboutBlock()` و `PORTFOLIO` |
| الـ credit في الفوتر | `index.html` → `.credit` |

## المعمل الافتراضي
| عايز تغيّر | روح على |
|---|---|
| فيزياء تجربة معينة | `js/sims/<id>.js` → `step()` |
| شكل/رسمة تجربة | `js/sims/<id>.js` → `draw()` |
| السلايدرز والاختيارات | `js/sims/<id>.js` → `controls` |
| الأزرار | `js/sims/<id>.js` → `actions` + `onAction()` |
| سكريبت «شاهد التجربة» | `js/sims/<id>.js` → `demo()` |
| أعمدة الجدول والحسابات والجراف | `js/sims/<id>.js` → `analysis` (`cols` `derived` `compute()`) |
| البيانات النموذجية | `js/sims/<id>.js` → `analysis.sample()` |
| الأنيميشن الصغير في الكارت | `js/sims/<id>.js` → `thumb()` |
| الثوابت المرجعية (k الزنبرك، η، γ، C المواد، الشوك) | أول الملف في `js/sims/<id>.js`: `SPRINGS` / `LIQ` / `MAT` / `FORKS` / `RADII` |
| حقول الحسابات اللي بتتظبط لوحدها | `js/sims/<id>.js` → `syncFields()` |
| صوت الشوكة الرنانة | `js/sims/sound.js` → `onAction('strike')` + `amp()` |
| تست كل المحاكيات | `tests/sims.test.mjs` |
| شريط الأدوات/الوضعين/زرار التسجيل (لكل التجارب) | `js/lab.js` → markup أول `createLab` |
| جدول النتايج ودايرة نسبة الخطأ (لكل التجارب) | `js/lab.js` → قسم `RESULTS` و `compute()` |
| تقييم نسبة الخطأ (ممتاز/كويس…) | `js/lab.js` → `grade` / `gradeTxt` |
| شكل الجراف | `js/lib.js` → `chartSVG()` + `.chart` في `style.css` |
| المسطرة / الترمومتر / الجراف الصغير جوه المحاكاة | `js/lib.js` → `ruler()` / `thermometer()` / `miniPlot()` |

## الصفحات والتنقل
| عايز تغيّر | روح على |
|---|---|
| إضافة صفحة / تعديل الراوتر | `js/app.js` → `route()` |
| أقسام صفحة التجربة وترتيبها | `js/app.js` → `SECTIONS` و `expPage()` |
| قايمة الهيدر | `index.html` → `.top-nav` |
| البحث | `js/app.js` → `chrome()` → `idx` |
| التقرير المطبوع | `js/tools.js` → `renderReport()` + `@media print` في `style.css` |

## ملفات الـ ids
`pendulum` البندول · `hooke` هوك · `wax` الشمع · `specific` الحرارة النوعية · `cooling` التبريد · `viscosity` اللزوجة · `surface` التوتر السطحي · `sound` الصوت

## المرحلة 2 (أصوات، تقدّم، مذاكرة، PWA)
| عايز تغيّر | روح على |
|---|---|
| صوت معيّن (كليك/نجاح/غلط…) | `js/sfx.js` → object الأصوات جوه `sfx()` |
| XP كل حدث أو إنجاز جديد | `js/progress.js` → `XP` و `BADGES` |
| أسئلة الشفوي | `js/viva.js` |
| فواصل الفلاش كاردز / إعدادات الامتحان | `js/learn.js` → `GAPS`، `renderExam` |
| قالب جديد لانتشار الخطأ | `js/tools2.js` → `PROP` |
| الثوابت الفيزيائية | `js/tools2.js` → `CONSTS` |
| الإعدادات / الجولة / الشورتكتس | `js/extras.js` → `openSettings`، `tour`، `shortcutsSheet` |
| شريط التابات تحت على الموبايل | `index.html` → `<nav class="tabbar">` + CSS `.tabbar` |
| الأوفلاين والكاش | `sw.js` (زوّد VERSION بعد أي تعديل) |
| أيقونات التطبيق | `icons/` + `manifest.webmanifest` |
| ستايل كل حاجة جديدة | آخر `css/style.css` بعد «PHASE 2» |
| تست الواجهة | `tests/ui-smoke.js` |
| أيقونة جديدة | `js/icons.js` → object `P` |
| شكل anatomy جديد/تعديل | `figures/figs/<exp>.mjs` → `node figures/build-all.mjs`، وسجّله في `FIGS` في `js/app.js` |
| ألوان/زوايا/خطوط | `DESIGN.md` + `:root` في `css/style.css` (معاينة: `/design-preview.html`) |
| كتم الصوت | `setMute()` في `js/extras.js` |
| وصف كل صفحة (SEO) | `DESC` آخر `js/app.js` + الـ OG في `index.html` |
| ألوان اللايت مود | `css/style.css` → `[data-theme="light"]` |

| عايز | روح على |
|---|---|
| اختبار جديد | `tests/e2e.mjs` (سلوك) أو `tests/unit.test.mjs` (حسابات) |
| فيديو العرض | `tests/demo.mjs` → `media/` |
| كتم الصوت / المودال / البحث | `setMute` و `modal()` في `js/extras.js` · البحث آخر `wireUI` في `js/app.js` |
