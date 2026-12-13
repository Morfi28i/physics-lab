# HANDOFF — اللي هيشتغل على المشروع بعدي يقرا ده الأول

## المشروع ده إيه
ويب أب عربي (RTL) لـ 8 تجارب معمل فيزياء. كل تجربة ليها **محاكاة فيزيائية حقيقية** على Canvas بتتعمل قدامك:
- **«شاهد التجربة»**: سكريبت بيعمل التجربة لوحده بنفس خطوات الـ PDF، بيشرح كل خطوة، وبيسجّل القراءات.
- **«اعملها بنفسك»**: الطالب بيتحكم (سلايدرز/أزرار/سحب بالماوس) وبيسجّل القراءات بزرار (أو حرف R).
- القراءات بتنزل في جدول قابل للتعديل → حسابات + جراف + نتيجة + نسبة خطأ، وكله بيتحفظ في localStorage.

المصدر العلمي: `pdf/*.pdf` (ملفات المعمل). الموقع القديم `physics_lab_guide.html` لسه موجود كمرجع (مش مستخدم).
صاحب المشروع: **Morfi** — بيتكلم عامية مصرية. ممنوع أي push/deploy قبل ما يراجع على localhost ويقول OK.

## التشغيل
- سيرفر ستاتيك على `http://localhost:5317` — معرّف في `.claude/launch.json` باسم `physics-lab` (node one-liner).
- ⚠️ macOS بيمنع python من قراءة الـ Desktop، عشان كده السيرفر بـ node.
- مفيش build ولا npm. ES modules عادية. أي سيرفر ستاتيك يشغّله (GitHub Pages جاهز).
- خارجي من CDN: خطوط Google (Readex Pro / IBM Plex Sans Arabic / JetBrains Mono) و KaTeX للمعادلات.

## الهيكل
```
index.html          الشِل: هيدر، فوتر (فيه credit مورفي)، أوفرلاي البحث
css/style.css       كل الستايل + توكنز الألوان (:root دارك / [data-theme=light])
js/app.js           الراوتر (hash) والصفحات: home / exp / tools / report / about + البحث + الثيم
js/lab.js           محرك المعمل: createLab({exp, sim, stageHost, resultsHost})
js/lib.js           أدوات مشتركة: linreg، chartSVG، fitCanvas، ruler، thermometer، miniPlot، Particles، toast، audio
js/data.js          محتوى التجارب (نظرية/اشتقاق/خطوات/كويز/أمان/تصحيحات المادة) — EXPS[]
js/tools.js         صفحة الأدوات + التقرير + GLOSS + FORMULAS
js/sims/<id>.js     محاكاة لكل تجربة (id = نفس id في data.js)
pdf/                ملفات المعمل الأصلية
PLAN.md · TASKS.md · SHORTCUTS.md · HANDOFF.md
```

## عقد المحاكاة (كل ملف في js/sims لازم يصدّر object بالشكل ده)
| المفتاح | الوظيفة |
|---|---|
| `controls[]` | `{id,type:'range'|'select'|'toggle',label,min,max,step,value,unit,fmt,options}` — بتتحفظ تلقائي |
| `actions[]` | أزرار `{id,label,icon,primary,enabled(s)}` → بتنادي `onAction(s,id,lab)` |
| `init({P,lab})` | بترجع state جديد. `P` = قيم الكنترولز الحية |
| `step(s,dt,lab)` | الفيزياء. `dt` بزمن المحاكاة (الثواني × السرعة)، المحرك بيقسمه لـ `maxDt` |
| `draw(ctx,s,v)` | الرسم. `v={w,h,P:palette,t,forces,lab}` |
| `hud(s)` | `[[label,value,cls]]` الشيبس اللي فوق الستيدج |
| `record(s)` | `{row:[...]}` أو `{error:'...'}` |
| `canRecord(s)` | يفعّل/يعطّل زرار التسجيل |
| `demo(L,s)` | async سكريبت العرض: `L.say(text, stepIdx)`, `L.wait(simSec)`, `L.waitFor(pred)`, `L.set(id,v)`, `L.act(id)`, `L.record()`, `L.speed(x)`, `L.pause(ms)` |
| `analysis` | `{fields, cols, derived, sample(), compute(f, rows) → {derived, summary, charts, result:{label,value,unit,theo,dp}, insight, need}}` |
| `thumb(ctx,w,h,t,P)` | الأنيميشن الصغير في كارت الصفحة الرئيسية |
| `syncFields(P)` | اختياري: بيرجع `{fieldId: value}` عشان حقول الحسابات تتظبط لوحدها لما الكنترول يتغير (مثلاً C المرجعي للمادة المختارة) |
| اختياري | `pointer{down,move,up,hover}`, `speeds`, `defaultSpeed`, `maxDt`, `forces`, `sound`, `clock(s)`, `onParam`, `onMute`, `dispose` |

## قرارات مهمة
- **وحدات CGS** زي المادة (cm, g, dyne, poise, cal). النتايج بتتعرض بالـ SI كمان.
- **التصحيحات العلمية** (τ = mC/K مش K/mC، تصحيح الطرف 0.3d مقابل 0.6d، …) متوثقة في `data.js → corrections` وبتظهر في قسم «مطابقة المادة». في الصوت: حقل `k` في الحسابات افتراضيه 0.3 (العلمي) والـ label بيقول إن المذكرة بتستخدم 0.6 — الطالب يغيّره ويشوف الفرق.
- الألوان: أساس محايد + لون UI واحد (`--accent` كهرماني). الألوان الزاهية (`--d1..d4`, `hue` لكل تجربة) للبيانات والرسومات بس.
- القراءات المسجّلة فيها خطأ قياس صغير (gauss) عشان تبقى واقعية.
- localStorage keys بتبدأ بـ `pl:` — `data:<id>`, `p:<id>:<control>`, `steps:<id>`, `quiz:<id>`, `theme`, `mute`, `report`.

## موديولات المرحلة 2 (js/)
| ملف | فيه إيه |
|---|---|
| sfx.js | أصوات UI بـ WebAudio (`sfx(name)`)، `haptic()`، `confetti()`، ripple، `wireUI()` للأصوات العامة، `speak()` للقراءة بصوت |
| progress.js | XP/مستوى/ستريك/22 إنجاز. أي حدث: `track(type, data)` (visit, record, demo, result, quiz, card, exam, tool, note, step). صفحة #/progress |
| learn.js | فلاش كاردز Leitner (`pl:cards`) + امتحان تجريبي (`pl:examBest`) |
| viva.js | أسئلة الشفوي (6 لكل تجربة) |
| tools2.js | راسم جراف، تحدي الخط، انتشار الخطأ (قوالب PROP)، أرقام معنوية، ثوابت |
| extras.js | `modal()` (فيها focus trap)، PWA/تحديث/تثبيت، الإعدادات، الشورتكتس، الجولة، كمّل من مكانك، الشفوي/checklist/ملاحظات في صفحة التجربة |

- **sw.js**: أي تعديل في ملفات js/css → زوّد `VERSION` (شوف آخر قيمة تحت) عشان المستخدمين يجيلهم «في نسخة جديدة».
- كل التخزين في localStorage بـ prefix `pl:` والقيم JSON (`store.get/set` في lib.js).
- `autoLabel()` آخر app.js بيدي aria-label تلقائي لأي input من غير label.
- السكيلز في `.claude/skills/` للبروجكت ده بس (مورفي طلب كده). impeccable بيحتاج يحمّل binary — اسأل مورفي الأول.

## أشكال anatomy (figures/)
- كل شكل له `figures/<name>/build.mjs` بيستخدم kit السكيل من `.claude/skills/anatomy/kit` ويطلّع صفحتين: `<name>.html` و `<name>-light.html`.
- الأشكال التمانية في `figures/figs/<exp>.mjs` + helpers مشتركة في `figures/_lib.mjs`. بعد أي تعديل: `node figures/build-all.mjs` (أو `node figures/build-all.mjs pendulum`) → `figures/<exp>.html` و `-light.html`.
- بتتعرض في صفحة التجربة عن طريق `FIGS` آخر `js/app.js` (iframe lazy، بيكبر على قد المحتوى، وبيبدّل dark/light مع الثيم).
- الأيقونات كلها من `js/icons.js` (`ic('name')`) — ممنوع إيموجي مكان أيقونة (قاعدة impeccable).

## التست
- واجهة: الصق `tests/ui-smoke.js` في الكونسول على كل مقاس.
- `node tests/sims.test.mjs "$PWD"` — بيشغّل عرض «شاهد التجربة» لكل محاكاة في node من غير متصفح (ctx وهمي)، ويطبع الصفوف المسجلة والنتيجة ونسبة الخطأ وأي error في الرسم/العرض. ممكن تديله ids: `node tests/sims.test.mjs "$PWD" sound,surface`.
- شغّله بعد أي تعديل في أي ملف في `js/sims/`.

## الأمان والـ QA (2026-12-12)
- **أي نص من اليوزر أو من ملف مستورد** يدخل HTML لازم يعدّي على `esc()` (في `lib.js`). القيم داخل `value="…"` كمان.
- **CSP في `index.html`:** ممنوع `onclick=` / `onload=` جوه HTML (استخدم listeners في JS). لو غيّرت الـ inline script بتاع الثيم في `<head>` لازم تحسب الـ sha256 بتاعه من جديد وتحطه في الـ CSP، وإلا الثيم مش هيشتغل:
  `python3 -c "import re,hashlib,base64;s=open('index.html').read();b=re.search(r'<script>(\(function.*?)</script>',s,re.S).group(1);print(base64.b64encode(hashlib.sha256(b.encode()).digest()).decode())"`
- **KaTeX محلي** في `vendor/katex/` (0.16.11). `renderMath()` بيحمّله أول مرة صفحة فيها `$`. ماترجعش للـ CDN.
- **الأرقام:** الخانات العددية `type="text" inputmode="decimal"`. `latinDigits()` بتحوّل ٠-٩ و ٫ و ،، و `num()` بتستخدمها.
- **`·` جوه `\text{}` بيبوّظ KaTeX** (بيطلع أحمر). اكتب `\text{Pa}\cdot\text{s}`.
- **`.nojekyll` لازم يفضل موجود:** من غيره GitHub Pages بيشيل أي ملف بيبدأ بـ `_` (زي `js/sims/_kit.js`)، و 4 تجارب بتقع على الموقع بس (localhost شغال عادي). فيه unit test بيتأكد من ده.
- تست الـ QA: `node tests/qa-audit/physics.mjs` (التفاصيل في `tests/qa-audit/README.md`)، والتقرير في `QA_REPORT.md`.

## المعمل على الموبايل (2026-12-12، pl-v2.7.6)
- تحت 600px: الكانفس لوحده، وتحته شريط الوقت + القراءات، وتحته نص الخطوة (مفيش حاجة فوق التجربة). الـ CSS في آخر style.css.
- شريط الأدوات صف واحد؛ صورة/فيديو/ملء الشاشة جوه زرار ⋯ (`data-t="more"`، class `more-open` على `.lab`).
- لو الكانفس أضيق من `MIN_W = 450` (js/lab.js) الرسمة بتترسم على 450 وتتصغر، واللمس بيتحوّل بنفس النسبة — عشان مفيش جهاز يتقص.
- surface.js: `tubeIx()` بيقرّب رقم الأنبوبة (الديمو بيحرّكه كسر فكان بيطلع r undefined).

## مشاكل معروفة / ملاحظات
- لو الـ Browser pane في Claude مستخبي، الـ rAF بيتبطّأ والساعة بتمشي ببطء — ماتعتمدش على التوقيت هناك، استخدم التست.
- الصوت (WebAudio) بيقف لوحده بعد 6 ثواني من الخبطة أو لما الصوت يخفت.
- فيه hook من plugin اسمه `design-drift` بيضرب error بعد كل Write (مسار فيه مسافة) — مش من المشروع، تجاهله.

## تحديث (الجولة دي)
- **8 أشكال anatomy** (واحد لكل تجربة) بنص عربي، كل قراءة من نفس قوانين المحاكاة. اتسجلوا في `FIGS` في `js/app.js`.
- **click-path-audit** — اتصلحوا: (1) اختيار الثيم من الإعدادات مكانش بيغيّر حاجة، (2) كتم الصوت دلوقتي من مكان واحد `setMute()` في `extras.js` وكل الأزرار بتتزامن (حدث `pl:mute`)، (3) دوسة مزدوجة في الفلاش كاردز كانت بتعدّ مرتين وتنطّ كارت (`busy`)، (4) الامتحان ممكن يخلص مرتين لو الوقت خلص بعد إجابة (`ended`)، (5) نغمة الشوكة الرنانة كانت بتفضل شغالة بعد reset/الخروج (`sim.dispose`).
- **error-handling** — `loadSim` مبيخزّنش الفشل + كارت خطأ فيه «جرّب تاني»، و route فيه try/catch بصفحة خطأ، و `initErrorNet()` بيلقط أي خطأ مش متلقّط ويطلع toast مرة واحدة.
- **design-system** — `DESIGN.md` + `design-tokens.json` + `design-preview.html`. توكنز جديدة: `--r-xs/s/m/l/pill`, `--ink-on`. اتوحّد 92 radius و 21 font-size.

## الاختبارات (شغّل السيرفر الأول: launch.json «physics-lab» على 5317)
| الأمر | بيختبر إيه |
|---|---|
| `node --test tests/unit.test.mjs` | 15 اختبار: دوال الإحصاء في `lib.js` + فيزياء الأشكال ضد قيم الكتاب |
| `node tests/sims.test.mjs "$PWD"` | المحاكيات التمانية بتطلّع النتيجة النظرية (لازم المسار) |
| `node tests/e2e.mjs` | 12 اختبار Chromium حقيقي: كل الصفحات، موبايل، أوفلاين، الامتحان، الكروت، فشل تحميل محاكاة، الكيبورد + الباجز اللي اتصلحت |
| `node tests/demo.mjs --rehearse` ثم `node tests/demo.mjs` | بيسجّل فيديو العرض في `media/demo-physics-lab.mp4` |
| `tests/ui-smoke.js` | الصقه في الكونسول عند أي مقاس |
- Playwright بيتاخد من النسخة الموجودة على الجهاز (`~/.cache/khaam-motion/toolkit/node_modules/playwright`)؛ غيّرها بـ `PW=...`.

## الجولة الأخيرة
- make-interfaces-feel-better: hit area 44px لأزرار `.ib`، cross-fade للأيقونات، ضغطة `scale(.96)`، font smoothing، tabular-nums للأرقام، outline للأشكال.
- باجز اتصلحت من الاختبارات: (1) الديمو كان بيشد الصفحة لفوق في كل خطوة (`scrollInside` في `lab.js`)، (2) Esc بسرعة في الـ modal كان بيضيّع الفوكس (`closed` في `modal()`)، (3) البحث مكانش بيرجّع الفوكس، (4) `sig()` كان بيقص الأرقام الصغيرة، (5) تايمرات الجولة في أشكال التبريد/الشمع بتتراكم (`idleThen` في `figures/_lib.mjs`)، (6) شكل الصوت كان بيعرض v غلط وهو بيتحرك.
- SW VERSION دلوقتي `pl-v2.5.1`.

## النشر (GitHub Pages)
- اللايف: https://morfi28i.github.io/physics-lab/ — الريبو `Morfi28i/physics-lab`، فرع `main` من الروت.
- `.gitignore` بيستبعد `.claude/` (السكيلز ولوكال سيرفر)، `media/*.webm`، والموقع القديم `physics_lab_guide.html`.
- ملفات الـPDF بتاعة المعمل منشورة (التطبيق بيفتحها). لو مش عايزها public: شيلها من git واستبدل الروابط.
- النشر = `git push` (Pages بيبني لوحده في دقيقة). قبل أي push: زوّد VERSION في sw.js وشغّل `node tests/e2e.mjs`.
- صورة المشاركة `icons/og.png` (لقطة الهيرو 1200×630). لو الهيرو اتغيّر صوّرها تاني.
- **قاعدة البوت:** `route()` الأولاني في آخر app.js عمدًا — لو اتحرّك فوق تعريفات const هيضرب TDZ مع reduced motion.

## صفحة «حل كأنك في الامتحان» (#/solve/<تجربة>/<solved|practice>) — 2026-12-13
- **مسائل محلولة**: مسألتين لكل تجربة بخطوات الامتحان بالترتيب: الهدف ← النظرية ← الأدوات ← الخطوات ← النتايج، عربي وإنجليزي جنب بعض.
  - مسألة ١ = `SOLVED` في `js/solved.js` (حسبناها إحنا). مسألة ٢ = `SHEET` (من شيتات المعمل اللي بعتها Morfi، مترجمة، وصورها في `media/sheets/`).
  - الشيتين الأصليين (docx) للتحميل في `pdf/`.
- **حلّها بنفسك**: `GEN` في `js/solve.js` بيعمل سؤال بأرقام جديدة كل مرة، الطالب يكتب الناتج، `mark()` يصحّح (سماحية ٢–٤٪، أو ±0.6 °C للشمع)، وبعدها الحل الكامل بأرقامه. فيه تايمر وسكور محفوظ (`pl:solve:<id>`).
- صفحة التجربة نفسها فيها كارت بيودّي للصفحة دي بدل ما الحل يبقى جواها.
- الاختبارات: `tests/unit.test.mjs` بيحل كل مسائل ١ و٢ من جداولها، و٣٠ سؤال عشوائي لكل تجربة. SW = `pl-v2.8.1`.
