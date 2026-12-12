/* Freezing point of wax — cooling curve with a latent-heat plateau at T_f (js/sims/wax.js) */
export default function make({ k, helpers }) {
  const WAX = [["شمع المادة", 80, 0.067, 0.035, 29.5], ["برافين", 56, 0.09, 0.05, 22]];
  const TA = 25, T0 = 95, SPEED = 60, TMAX = 30 * 60;
  const PLATE = { x: -96, y: -52, w: 192, d: 104, r: 8 };
  const POST = [-72, 0], TB = [-38, 4], TR = 5, TZ0 = 40, TZ1 = 118;   // boiling tube held in the air (taken out of the bath)
  const BD = { bx: 0, by: -30, z0: 8, w: 92, hgt: 82 }, TH = { lo: 15, hi: 105 };
  const width = 410, height = 400;
  const P = k.fitProjection([...k.boxCorners(PLATE, -15, 0), [POST[0], 0, 150], [TB[0], TB[1], TZ1 + 30], [BD.bx + BD.w, BD.by, BD.z0 + BD.hgt]], width, height, { pad: 30, azimuth: 34 });
  const H = helpers(P), { at, S, L, D, line3 } = H;
  const ZW = TZ0 + 30;   // wax column top
  return {
    width, height, max: WAX.length,
    aria: "درجة تجمد الشمع: الأسهم بتغيّر نوع الشمع",
    label: "أنبوبة اختبار فيها شمع منصهر وترمومتر، ماسكها مشبك على حامل، وجنبها لوحة رسم بيظهر عليها منحنى التبريد بخط أفقي عند درجة التجمد.",
    body: [H.plate(PLATE), H.post(POST[0], 0, 150), H.clampArm(POST[0], 0, TZ1 - 20, TB[0] - 4),
      S(k.cylinder(TB[0], TB[1], TR + 2.6, TZ1 - 23, 9, P, 32, 0.5), { tone: "mid" }),
      `<g data-part="wax">${S(k.cylinder(TB[0], TB[1], TR - 0.6, TZ0 + 1, ZW - TZ0 - 1, P, 32, 2), { tone: "hi", crease: "none" })}</g>`,
      `<path data-part="melt" class="iso-line" data-tone="lit" d="" style="stroke-width:2.2"/>`,
      H.glass(TB[0], TB[1], TR, TZ0, TZ1),
      S(k.cylinder(TB[0] + 1.5, TB[1], 1.1, TZ0 + 6, TZ1 + 26 - TZ0 - 6, P, 14), { tone: "mid", crease: "none" }),
      `<path data-part="col-w" class="iso-line" data-tone="lit" d="" style="stroke-width:1.4"/>`,
      H.board(BD.bx, BD.by, BD.z0, BD.w, BD.hgt),
      `<path data-part="tf" class="iso-line" data-tone="lo" data-free="both" d="" style="stroke-dasharray:2 2"/>`],
    plate: {
      fig: "شكل 4", title: "درجة تجمد الشمع", hint: "دوس عشان تغيّر الشمع", readout: "",
      keys: [{ mark: "lit", label: "الجزء السايل من الشمع ومنحنى التبريد" }, { mark: "raised", label: "الشمع الجامد" }],
      caption: "وهو بيبرد، الشمع بيقف عند درجة ثابتة لحد ما يجمد كله لأنه بيطلّع حرارته الكامنة. الخط الأفقي في المنحنى هو درجة التجمد. الوقت هنا أسرع 60 مرة.",
    },
    live: `
const P = ${JSON.stringify(P)};
const WAX = ${JSON.stringify(WAX)}, TA = ${TA}, T0 = ${T0}, SPEED = ${SPEED}, TMAX = ${TMAX}, TB = ${JSON.stringify(TB)}, TZ0 = ${TZ0}, ZW = ${ZW}, TH = ${JSON.stringify(TH)};
const BD = ${JSON.stringify(BD)}, TX = [TB[0] + 1.5, TB[1]], TC0 = TZ0 + 9, TLEN = ${TZ1 + 26} - TC0;
const col = $p("col-w"), curve = $p("curve"), melt = $p("melt"), tfEl = $p("tf");
let w = 0, t = 0, T = T0, f = 1, pts = [], wait = 0, tour = !still.matches;
const v = (T) => (T - 20) / 80;
function step(h) { const [, Tf, kl, ks, Lp] = WAX[w];
  if (f >= 1 && T > Tf) { T += -kl / 60 * (T - TA) * h; if (T < Tf) T = Tf; }
  else if (f > 0) { f = Math.max(0, f - kl / 60 * (Tf - TA) / Lp * h); T = Tf; }
  else T += -ks / 60 * (T - TA) * h; }
function draw() {
  const top = TC0 + TLEN * Math.max(0, Math.min(1, (T - TH.lo) / (TH.hi - TH.lo)));
  col.setAttribute("d", L3([TX[0], TX[1], TC0], [TX[0], TX[1], top]));
  melt.setAttribute("d", f > 0 ? L3([TB[0] - 2, TB[1], TZ0 + 2 + (ZW - TZ0 - 3) * (1 - f)], [TB[0] - 2, TB[1], ZW - 1]) : "");
  plotOn(curve, BD, pts); plotOn(tfEl, BD, [[0, v(WAX[w][1])], [1, v(WAX[w][1])]]);
  stage.setAttribute("aria-valuenow", String(w));
  say("T = " + T.toFixed(1) + " °C · Tf = " + WAX[w][1] + " °C · " + Math.round(f * 100) + "%");
}
function reset() { t = 0; T = T0; f = 1; pts = [[0, v(T0)]]; wait = 0; }
const run = loop((dt, calm) => {
  if (calm) { reset(); for (let s = 0; s < TMAX; s += 5) { step(5); if (s % 30 === 0) pts.push([s / TMAX, v(T)]); } draw(); return false; }
  if (t < TMAX) { const h = dt * SPEED; t += h; step(h); pts.push([t / TMAX, v(T)]); }
  else if ((wait += dt) > 2.5) { if (tour) w = (w + 1) % WAX.length; reset(); }
  draw(); return true;
});
controls((d) => { tour = false; w = (w + 1) % WAX.length; reset(); idleThen(() => tour = !still.matches, 20000); run(); });
reset(); draw();
`,
  };
}
