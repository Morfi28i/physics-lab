<p align="center"><img src=".github/readme/banner.jpg" alt="Physics Lab Studio — 8 physics experiments as live simulations: watch them run step by step or do them yourself, then get the table, graph and error." width="100%"></p>

<p align="center">
  <a href="https://morfi28i.github.io/physics-lab"><img src="https://img.shields.io/badge/Live-morfi28i.github.io/physics--lab-a65a00?style=for-the-badge" alt="Live: morfi28i.github.io/physics-lab"></a>
  <img src="https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?style=for-the-badge&logo=javascript&logoColor=white" alt="JavaScript: vanilla">
  <img src="https://img.shields.io/badge/PWA-offline-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA: offline">
  <img src="https://img.shields.io/badge/Arabic-RTL-444444?style=for-the-badge" alt="Arabic: RTL">
  <a href="https://morfi28i.github.io/portfolio/"><img src="https://img.shields.io/badge/Designed_by-Morfi-111111?style=for-the-badge" alt="Designed by: Morfi"></a>
</p>

## Overview

An Arabic web app for eight practical physics experiments. Each experiment runs in front of you as a real
simulation driven by the physics laws and checked against the lab manual. Watch it done step by step, or run it
yourself, record readings, and get the results table, the graph and the percentage error.

<div dir="rtl">

ويب آب عربي لتمن تجارب فيزياء عملية: كل تجربة بتتعمل قدامك بمحاكاة حقيقية. شاهد التجربة خطوة بخطوة أو اعملها بنفسك، وسجّل قراءاتك،
والجدول والجراف ونسبة الخطأ بيتحسبوا لوحدهم. بيشتغل من غير نت وبيتثبّت على الموبايل كتطبيق.

</div>

## Features

- **8 experiments**: simple pendulum, Hooke's law, wax freezing point, specific heat, Newton's law of cooling, viscosity (Stokes), surface tension, speed of sound.
- **Virtual lab**: "watch" mode runs the full procedure with captions; "do it yourself" lets you drag, measure and record.
- **Results**: tables, graphs, slope, error and a printable lab report, calculated as you record.
- **Study tools**: spaced-repetition flashcards, a timed mock exam, oral questions and notes.
- **Lab tools**: stopwatch, unit converter, graph plotter, error propagation and significant figures.
- **Works offline**: a PWA you can install; dark and light themes, sound, haptics, XP and badges.

## Screenshots

<table>
  <tr><th>Desktop</th><th>Phone</th></tr>
  <tr>
    <td><img src=".github/readme/desktop.jpg" alt="Desktop view" width="620"></td>
    <td><img src=".github/readme/mobile.jpg" alt="Phone view" width="220"></td>
  </tr>
</table>

## Built with

- Vanilla JavaScript modules and Canvas 2D for the simulations
- KaTeX (self-hosted) for the equations
- A service worker for offline use
- Node test runner + Playwright for the tests

---

## بالعربي: التفاصيل والتشغيل

ويب آب عربي (RTL) لتمن تجارب فيزياء عملية، كل تجربة بتتعمل قدامك بمحاكاة حقيقية مبنية على قوانين الفيزياء ومراجَعة على ملفات المعمل.

**▶ جرّبه:** https://morfi28i.github.io/physics-lab/

https://github.com/Morfi28i/physics-lab/raw/main/media/demo-physics-lab.mp4

### فيه إيه
- **8 تجارب:** البندول البسيط، قانون هوك، تجمد الشمع، الحرارة النوعية، قانون نيوتن للتبريد، اللزوجة (ستوكس)، التوتر السطحي، سرعة الصوت.
- **معمل افتراضي:** «شاهد التجربة» بيعملها خطوة بخطوة، أو «اعملها بنفسك» وسجّل قراءاتك — الجدول والجراف ونسبة الخطأ بيتحسبوا لوحدهم.
- **شكل تفاعلي isometric** لكل تجربة.
- **مذاكرة:** فلاش كاردز بتكرار متباعد، امتحان تجريبي بتايمر، أسئلة الشفوي، ملاحظات.
- **أدوات:** ساعة إيقاف، تحويل وحدات، راسم جراف، انتشار الخطأ، الأرقام المعنوية، تقرير المعمل للطباعة.
- **PWA:** بيتثبّت كتطبيق وبيشتغل من غير نت. غامق/فاتح، أصوات واهتزاز، XP وشارات.

### تشغيل محلي
مفيش build — ملفات ثابتة. أي سيرفر ثابت:
```bash
npx serve .            # أو: python3 -m http.server 5317
```

### اختبارات
```bash
node --test tests/unit.test.mjs          # الحسابات ضد قيم الكتاب
node tests/sims.test.mjs "$PWD"          # المحاكيات بتطلّع النتيجة النظرية
node tests/e2e.mjs                       # Playwright: كل الصفحات، موبايل، أوفلاين، الامتحان…
```
تفاصيل المشروع للمطورين: [HANDOFF.md](HANDOFF.md) · نظام التصميم: [DESIGN.md](DESIGN.md) · الاختصارات: [SHORTCUTS.md](SHORTCUTS.md)

---

## About the developer

**Morfi** is a motion designer and video editor (3 years) and a web developer (1 year) from Egypt,
bringing an editor's sense of rhythm to the web: every Morfi site moves, with scroll reveals,
micro-interactions and a hero that feels alive.

[Portfolio](https://morfi28i.github.io/portfolio/) · [Instagram](https://instagram.com/morfi.28i) · [YouTube](https://youtube.com/@Morfi.28) · [GitHub](https://github.com/Morfi28i)

<p align="center"><sub>Designed &amp; developed by <a href="https://morfi28i.github.io/portfolio/">Morfi</a></sub></p>
