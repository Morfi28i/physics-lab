/* Jurin's law — capillary rise h = 2γcosθ / (rρg) (same liquids as js/sims/surface.js) */
export default function make({ k, helpers }) {
  const G = 980, RS = [0.025, 0.035, 0.05, 0.075];            // cm
  const LIQ = [["ماء", 72, 1.0, 0], ["كحول إيثيلي", 22.3, 0.79, 0], ["زئبق", 465, 13.6, 140]];
  const U = 13, ZW = 12;                                      // 1 cm of rise = 13 units, liquid surface height
  const PLATE = { x: -84, y: -58, w: 168, d: 116, r: 8 };
  const XS = [-33, -11, 11, 33], RW = [3.2, 2.6, 2.0, 1.5];   // tubes (drawn radii exaggerated)
  const ZT0 = 4, ZT1 = 116, BAR_Z = 104;
  const width = 400, height = 430;
  const P = k.fitProjection([...k.boxCorners(PLATE, -15, 0), [-70, 0, ZT1 + 6], [70, 0, ZT1 + 6]], width, height, { pad: 28, azimuth: 36 });
  const H = helpers(P), { at, S, L, D, line3 } = H;

  const tubes = XS.map((x, i) => [
    `<path data-part="col-${i}" class="iso-line" data-tone="lit" d="${line3([x, 0, ZW], [x, 0, ZW])}" style="stroke-width:${(RW[i] * 1.5).toFixed(1)}"/>`,
    H.glass(x, 0, RW[i], ZT0, ZT1, { lip: false }),
  ].join(""));
  // scale plate behind the tubes, in cm from the liquid surface
  const SC = { x: -46, y: -12, w: 92, d: 2, r: 0.4 };
  const sMinor = [], sMajor = [];
  for (let c = 0, j = 0; ZW + c * U <= ZT1 - 6; c += 0.5, j++) (j % 2 === 0 ? sMajor : sMinor).push(line3([SC.x + 2, SC.y + 2, ZW + c * U], [SC.x + (j % 2 === 0 ? 9 : 5), SC.y + 2, ZW + c * U]));

  return {
    width, height, max: LIQ.length,
    aria: "الخاصية الشعرية: الأسهم بتغيّر السائل",
    label: "حوض فيه سائل وأربع أنابيب شعرية بأقطار مختلفة ماسكهم مشبك، والسائل بيطلع في الأرفع أعلى، ومسطرة ورا الأنابيب.",
    body: [
      H.plate(PLATE),
      ...[-62, 62].map((x) => H.post(x, 0, ZT1 + 2, 3.4)),
      S(k.slabOf(SC, ZW, ZT1 - 8 - ZW, P, 3, 0.2), { tone: "hi", crease: "lo" }),
      L(sMinor.join(""), { tone: "lo" }), L(sMajor.join(""), { tone: "mid" }),
      S(k.cylinder(0, 0, 50, 0, ZW + 2, P, 64, 1), { tone: "mid" }),
      `<g data-part="pool">${S(k.cylinder(0, 0, 47, 2, ZW - 2, P, 64), { tone: "lo", crease: "none" })}</g>`,
      L(k.ring(0, 0, 47, ZW, P, 64), { tone: "mid" }),
      ...tubes,
      S(k.slabOf({ x: -66, y: -3, w: 132, d: 6, r: 1.5 }, BAR_Z, 5, P, 4, 0.5), { tone: "mid" }),
      D(XS.map((x) => at([x, 3, BAR_Z + 5])), { size: 0.5 }),
      D([-62, 62].map((x) => at([x, 0, BAR_Z + 5])), { size: 0.55, tone: "hi" }),
    ],
    plate: {
      fig: "شكل 7", title: "الخاصية الشعرية", hint: "دوس عشان تغيّر السائل", readout: "",
      keys: [{ mark: "lit", label: "عمود السائل جوه كل أنبوبة" }, { mark: "raised", label: "أنابيب بأنصاف أقطار 0.25 / 0.35 / 0.5 / 0.75 مم" }],
      caption: "قانون جورين: h = 2γ cosθ / (r ρ g). الأنبوبة الأرفع بيطلع فيها السائل أعلى، و h × r ثابت لنفس السائل. الزئبق زاوية تلامسه أكبر من 90° فبينزل تحت السطح.",
    },
    live: `
const P = ${JSON.stringify(P)};
const G = ${G}, RS = ${JSON.stringify(RS)}, LIQ = ${JSON.stringify(LIQ)}, U = ${U}, ZW = ${ZW}, XS = ${JSON.stringify(XS)}, ZT0 = ${ZT0};
const cols = XS.map((_, i) => $p("col-" + i));
let li = 0, hs = XS.map(() => 0), vs = XS.map(() => 0), tour = !still.matches, clock = 0;
const hOf = (r, [, g, rho, th]) => 2 * g * Math.cos(th * Math.PI / 180) / (r * rho * G);
function draw() {
  cols.forEach((c, i) => { const top = Math.max(ZT0 + 1, ZW + hs[i] * U); c.setAttribute("d", L3([XS[i], 0, Math.min(ZW, top)], [XS[i], 0, top])); });
  const L = LIQ[li], h = hOf(RS[0], L); stage.setAttribute("aria-valuenow", String(li));
  say("h = " + h.toFixed(2) + " cm · h·r = " + (h * RS[0]).toFixed(3)); const tc = document.querySelector('[data-corner="title"]'); const tt = "الخاصية الشعرية — " + L[0]; if (tc && tc.textContent !== tt) tc.textContent = tt;
}
const run = loop((dt, calm) => {
  if (tour) { clock += dt; const w = Math.floor(clock / 5) % LIQ.length; if (w !== li) { li = w; } }
  let moving = false;
  hs.forEach((h, i) => { const target = hOf(RS[i], LIQ[li]);
    if (calm) { hs[i] = target; vs[i] = 0; return; }
    const w = 6, z = 0.22; vs[i] += (-w * w * (h - target) - 2 * z * w * vs[i]) * dt; hs[i] += vs[i] * dt;
    if (Math.abs(hs[i] - target) > 1e-3 || Math.abs(vs[i]) > 1e-3) moving = true; else { hs[i] = target; vs[i] = 0; } });
  draw(); return tour || moving;
});
controls((d) => { tour = false; li = (li + (d > 0 ? 1 : LIQ.length - 1)) % LIQ.length; idleThen(() => { tour = !still.matches; clock = li * 5; run(); }, 9000); run(); });
draw();
`,
  };
}
