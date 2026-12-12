/* Shared helpers for the anatomy-skill figures (one per experiment).
   Each figure module exports default make(H) → { width, height, label, body, live, plate }.
   node figures/build-all.mjs builds every figure in dark and light. */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url));
const KIT = join(HERE, "../.claude/skills/anatomy");
export const k = await import(join(KIT, "kit/iso-kit.mjs"));
export const { kitScript } = await import(join(KIT, "scripts/inline-kit.mjs"));

/* helpers bound to one projection */
export function helpers(P) {
  const at = (p) => k.iso(p, P);
  const S = (paths, style) => k.solidSvg(paths, style);
  const L = (d, style) => k.lineSvg(d, style);
  const D = (pts, style) => k.dotsSvg(pts, style);
  const line3 = (a, b) => k.pathOf([at(a), at(b)]);
  const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));

  /* base plate on four feet with inset groove, corner screws and a label plate (three rule lines) */
  function plate(PL, H = 10, FOOT = 5, label = true) {
    const out = [`<path class="iso-halo" d="${k.haloOf(PL, -H - FOOT, H, P)}"/>`];
    for (const [x, y] of byDepth(k.corners(PL, 18))) {
      out.push(S(k.cylinder(x, y, 6.6, -H - FOOT, 1.6, P, 28), { tone: "lo" }));
      out.push(S(k.cylinder(x, y, 5, -H - FOOT + 1.6, FOOT - 1.6, P, 28), { tone: "mid" }));
    }
    out.push(S(k.slabOf(PL, -H, H, P, 8, 1.6), { tone: "mid" }));
    out.push(L(k.planOutline(k.insetPlan(PL, 5), 0, P), { tone: "lo" }));
    const screws = k.corners(PL, 10);
    out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
    out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
    if (label) {
      const lab = { x: PL.x + PL.w / 2 - 26, y: PL.y + PL.d - 15, w: 52, d: 8.5, r: 1 };
      out.push(S(k.slabOf(lab, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
      [36, 26, 30].forEach((w, i) => out.push(`<path class="iso-line" data-tone="faint" data-free="both" d="${k.lineOnTop([lab.x + 6, lab.y + 2.2 + i * 2.1], [lab.x + 6 + w, lab.y + 2.2 + i * 2.1], 0.6, P)}"/>`));
      out.push(D([at([lab.x + 2.5, lab.y + 4.2, 0.6]), at([lab.x + lab.w - 2.5, lab.y + 4.2, 0.6])], { size: 0.4 }));
    }
    return out.join("");
  }

  /* retort stand: boss, post, cap; returns svg */
  function post(x, y, top, r = 4.2) {
    const boss = { x: x - 10, y: y - 12, w: 20, d: 24, r: 3 };
    return [
      S(k.slabOf(boss, 0, 7, P, 5, 0.8), { tone: "mid" }),
      D([at([boss.x + 3, boss.y + 3, 7]), at([boss.x + 17, boss.y + 21, 7])], { size: 0.45 }),
      S(k.cylinder(x, y, r, 7, top - 7, P, 28), { tone: "mid", crease: "none" }),
      L([top * 0.35, top * 0.65].map((z) => k.sideArc(x, y, r, z, P, 16)).join(""), { tone: "faint" }),
      S(k.cylinder(x, y, r + 0.8, top, 2, P, 28), { tone: "mid" }),
    ].join("");
  }

  /* clamp on a post with a knurled thumb screw, and an arm along +x to `toX` */
  function clampArm(x, y, z, toX, armD = 7) {
    const c = { x: x - 8, y: y - 8, w: 16, d: 16, r: 2.5 };
    const th = [x, c.y + c.d + 4];
    const arm = { x: x + 8, y: y - armD / 2, w: toX - x - 8, d: armD, r: 2 };
    return [
      S(k.slabOf(c, z - 6, 16, P, 4, 0.6), { tone: "mid" }),
      S(k.slabOf({ x: th[0] - 1.4, y: c.y + c.d, w: 2.8, d: 3, r: 0.8 }, z, 4, P, 2), { tone: "mid", crease: "none" }),
      S(k.cylinder(th[0], th[1] + 1.2, 3, z - 1, 6, P, 20), { tone: "mid" }),
      L(k.knurl(th[0], th[1] + 1.2, 3, z - 1, z + 5, 18, P), { tone: "lo" }),
      S(k.slabOf(arm, z, 5, P, 4, 0.5), { tone: "mid" }),
      D([at([arm.x + 4, y, z + 5]), at([arm.x + arm.w - 4, y, z + 5])], { size: 0.45 }),
    ].join("");
  }

  /* glass tube seen through: back rim, two silhouette walls, front rim and a bottom arc (lines only) */
  function silhouette(cx, cy, r) {
    const [vx, vy] = k.towardViewer(P), a = Math.atan2(vy, vx) + Math.PI / 2;
    return [[cx + r * Math.cos(a), cy + r * Math.sin(a)], [cx - r * Math.cos(a), cy - r * Math.sin(a)]];
  }
  function glass(cx, cy, r, z0, z1, { lip = true } = {}) {
    const [a, b] = silhouette(cx, cy, r);
    const walls = line3([a[0], a[1], z0], [a[0], a[1], z1]) + line3([b[0], b[1], z0], [b[0], b[1], z1]);
    return [
      L(walls, { tone: "mid" }),
      L(k.ring(cx, cy, r, z1, P, 48), { tone: "hi" }),
      lip ? L(k.ring(cx, cy, r + 1.1, z1, P, 48), { tone: "lo" }) : "",
      L(k.sideArc(cx, cy, r, z0, P, 24), { tone: "mid" }),
      `<path class="iso-line" data-tone="faint" data-free="both" d="${line3([a[0] * 0.6 + cx * 0.4, a[1] * 0.6 + cy * 0.4, z0 + (z1 - z0) * 0.12], [a[0] * 0.6 + cx * 0.4, a[1] * 0.6 + cy * 0.4, z0 + (z1 - z0) * 0.8])}"/>`, // highlight streak
    ].join("");
  }

  /* thermometer: stem, bulb, a liquid column (lit) that the live script resizes via [data-part=col-<id>] */
  function thermometer(id, x, y, zBulb, len, frac) {
    const col = zBulb + 3 + (len - 6) * frac;
    return [
      S(k.cylinder(x, y, 1.9, zBulb, 4, P, 18), { tone: "hi" }),
      S(k.cylinder(x, y, 1.1, zBulb + 3, len - 3, P, 14), { tone: "mid", crease: "none" }),
      `<path data-part="col-${id}" class="iso-line" data-tone="lit" d="${line3([x, y, zBulb + 3], [x, y, col])}" style="stroke-width:1.6"/>`,
      S(k.cylinder(x, y, 1.5, zBulb + len, 2, P, 14), { tone: "mid" }),
    ].join("");
  }

  /* vertical coil split into back/front runs */
  function vcoil(cx, cy, r, zTop, zBot, turns, perTurn = 18) {
    const n = Math.round(turns * perTurn), back = [], front = [];
    let run = [], near = null;
    for (let i = 0; i <= n; i++) {
      const s = i / n, a = s * turns * Math.PI * 2, pt = [cx + r * Math.cos(a), cy + r * Math.sin(a), zTop + (zBot - zTop) * s];
      const facing = k.depthOf([Math.cos(a), Math.sin(a), 0], P) > 0, flat = k.iso(pt, P);
      if (near === null) near = facing;
      if (facing !== near) { run.push(flat); (near ? front : back).push(k.pathOf(run)); run = [flat]; near = facing; continue; }
      run.push(flat);
    }
    if (run.length > 1) (near ? front : back).push(k.pathOf(run));
    return { back: back.join(""), front: front.join("") };
  }

  /* vertical tick scale on a face at x=fx, from z0 to z1 every `step`, major every 5th, ticks run along +y */
  function vticks(fx, fy, z0, z1, step, lens = [3.4, 6.5]) {
    const minor = [], major = [];
    for (let z = z0, i = 0; z <= z1 + 1e-6; z += step, i++) (i % 5 === 0 ? major : minor).push(line3([fx, fy, z], [fx, fy + (i % 5 === 0 ? lens[1] : lens[0]), z]));
    return L(minor.join(""), { tone: "lo" }) + L(major.join(""), { tone: "mid" });
  }

  /* calorimeter: insulating outer jacket on cork feet, inner copper cup with water, lid with two holes,
     stirrer (ring + rod) and a thermometer whose column is [data-part=col-<id>]. Returns { svg, waterZ, lidZ } */
  function calorimeter(cx, cy, id, frac, { r = 26, h = 56 } = {}) {
    const ri = r - 7, lidZ = h + 1, waterZ = h - 14, out = [];
    for (const a of [0.4, 2.5, 4.6]) out.push(S(k.cylinder(cx + (r - 6) * Math.cos(a), cy + (r - 6) * Math.sin(a), 3.4, 0, 3, P, 16), { tone: "lo" }));
    out.push(S(k.cylinder(cx, cy, r, 3, h - 3, P, 56, 1), { tone: "mid" }));
    out.push(L([h * 0.35, h * 0.7].map((z) => k.sideArc(cx, cy, r, z, P, 40)).join(""), { tone: "faint" }));
    out.push(S(k.cylinder(cx, cy, r + 1, h, 1.6, P, 56, 0.4), { tone: "mid" }));
    out.push(S(k.cylinder(cx, cy, ri + 1.4, h + 1.6, 2.4, P, 48, 0.4), { tone: "hi", crease: "lo" }));          // lid
    out.push(L(k.ring(cx, cy, ri - 2, h + 4, P, 48), { tone: "faint" }));
    out.push(D(k.corners({ x: cx - ri + 3, y: cy - ri + 3, w: 2 * ri - 6, d: 2 * ri - 6, r: 2 }, 0).map(([x, y]) => at([x, y, h + 4])), { size: 0.4 }));
    // stirrer: rod with a ring handle on top
    out.push(S(k.cylinder(cx - 8, cy + 4, 1, h + 4, 26, P, 12), { tone: "mid", crease: "none" }));
    out.push(L(k.ring(cx - 8, cy + 4, 4, h + 30, P, 24), { tone: "hi" }));
    // thermometer through the lid
    out.push(thermometer(id, cx + 7, cy - 3, h + 3, 66, frac));
    return { svg: out.join(""), waterZ, lidZ: h + 4 };
  }

  /* plotting board standing in the x–z plane (front face at y = by) with axes and grid; the live curve path is [data-part=curve] */
  function board(bx, by, z0, w, hgt) {
    const B = { x: bx, y: by - 3, w, d: 3, r: 0.6 }, g = [], m = 8;
    for (let j = 1; j < 5; j++) g.push(line3([bx + m, by, z0 + m + (hgt - 2 * m) * j / 5], [bx + w - m, by, z0 + m + (hgt - 2 * m) * j / 5]));
    for (let j = 1; j < 6; j++) g.push(line3([bx + m + (w - 2 * m) * j / 6, by, z0 + m], [bx + m + (w - 2 * m) * j / 6, by, z0 + hgt - m]));
    return [
      S(k.slabOf({ x: bx + 6, y: by - 8, w: w - 12, d: 10, r: 1.5 }, 0, 5, P, 4, 0.5), { tone: "mid" }),
      S(k.slabOf(B, z0, hgt, P, 3, 0.3), { tone: "hi", crease: "lo" }),
      L(g.join(""), { tone: "faint" }),
      L(line3([bx + m, by, z0 + hgt - m], [bx + m, by, z0 + m]) + line3([bx + m, by, z0 + m], [bx + w - m, by, z0 + m]), { tone: "mid" }),
      D([at([bx + 3, by, z0 + hgt - 3]), at([bx + w - 3, by, z0 + hgt - 3])], { size: 0.45 }),
      `<path data-part="curve" class="iso-line" data-tone="lit" d="" style="stroke-width:1.2"/>`,
    ].join("");
  }

  return { at, S, L, D, line3, byDepth, plate, post, clampArm, glass, thermometer, vcoil, vticks, silhouette, calorimeter, board };
}

/* the browser side gets the kit plus this small runtime: stage wiring, visibility, reduced motion, idle tour */
export const RUNTIME = `
const stage = document.querySelector(".iso-stage"), svgEl = stage.querySelector("svg"), readout = document.querySelector("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const $p = (n) => svgEl.querySelector('[data-part="' + n + '"]');
const say = (t) => { if (readout.textContent !== t) readout.textContent = t; stage.setAttribute("aria-valuetext", t); };
function loop(step) {
  let frame = 0, last = 0, visible = false;
  const tick = (now) => { const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60; last = now; const more = step(dt, still.matches); frame = visible && more ? requestAnimationFrame(tick) : 0; };
  const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
  new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
  return run;
}
const L3 = (a, b) => pathOf([iso(a, P), iso(b, P)]);
function vcoilB(cx, cy, r, zTop, zBot, turns, perTurn = 18) {
  const n = Math.round(turns * perTurn), back = [], front = []; let run = [], near = null;
  for (let i = 0; i <= n; i++) { const s = i / n, a = s * turns * Math.PI * 2, pt = [cx + r * Math.cos(a), cy + r * Math.sin(a), zTop + (zBot - zTop) * s];
    const facing = depthOf([Math.cos(a), Math.sin(a), 0], P) > 0, flat = iso(pt, P); if (near === null) near = facing;
    if (facing !== near) { run.push(flat); (near ? front : back).push(pathOf(run)); run = [flat]; near = facing; continue; } run.push(flat); }
  if (run.length > 1) (near ? front : back).push(pathOf(run)); return { back: back.join(""), front: front.join("") };
}
function plotOn(path, B, pts) { const m = 8; path.setAttribute("d", pathOf(pts.map(([u, v]) => iso([B.bx + m + (B.w - 2 * m) * u, B.by + 0.2, B.z0 + m + (B.hgt - 2 * m) * v], P)))); }
/* after a click/key the auto-tour pauses; only the latest interaction's timer survives */
let idleTimer = 0;
function idleThen(fn, ms) { clearTimeout(idleTimer); idleTimer = setTimeout(fn, ms); }
function controls(onStep, n) {
  stage.addEventListener("click", () => onStep(1));
  stage.addEventListener("keydown", (e) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, " ": 1, Enter: 1 }[e.key]; if (d) { e.preventDefault(); onStep(d); } });
}
`;
