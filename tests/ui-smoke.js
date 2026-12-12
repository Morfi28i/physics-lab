/* UI smoke test — paste into the browser console on http://localhost:5317 (any page).
   Visits every route, reports JS errors, horizontal overflow, unnamed form controls.
   Run it at each size: mobile 375, tablet 768, desktop. */
(async () => {
  const errs = []; addEventListener('error', e => errs.push(e.message)); addEventListener('unhandledrejection', e => errs.push(String(e.reason)));
  const ids = ['pendulum','hooke','wax','specific','cooling','viscosity','surface','sound'];
  const routes = ['#/','#/learn','#/exam','#/progress','#/tools','#/report','#/about', ...ids.map(i => '#/exp/' + i)];
  const nm = e => (e.getAttribute('aria-label') || e.title || '').trim() || (e.labels && [...e.labels].some(l => l.textContent.trim()));
  const out = {};
  for (const r of routes) {
    location.hash = r; await new Promise(x => setTimeout(x, 1500));
    out[r] = { overflow: document.documentElement.scrollWidth > innerWidth, unnamed: [...document.querySelectorAll('input,select,textarea')].filter(e => e.offsetParent && !nm(e)).length, errors: errs.splice(0) };
  }
  const bad = Object.entries(out).filter(([, v]) => v.overflow || v.unnamed || v.errors.length);
  console.table(out); console.log(bad.length ? '❌ ' + bad.length + ' route(s) with problems' : '✅ all routes clean at ' + innerWidth + 'px');
})();
