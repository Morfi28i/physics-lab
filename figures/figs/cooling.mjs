/* Newton's law of cooling — T = Ta + (T0 − Ta)·e^(−t/τ), τ = (m + mC)/K (js/sims/cooling.js) */
export default function make({ k, helpers }) {
  const TA = 25, T0 = 90, M = 150, MC = 50 * 0.092, K0 = 0.2147, LID = 0.7, SPEED = 90;   // 90× real time
  const PLATE = { x: -96, y: -52, w: 192, d: 104, r: 8 };
  const CAL = [-46, 6], TH = { len: 66, lo: 15, hi: 105 };
  const BD = { bx: -8, by: -30, z0: 8, w: 96, hgt: 82 };
  const width = 410, height = 380;
  const P = k.fitProjection([...k.boxCorners(PLATE, -15, 0), [CAL[0], CAL[1], 56 + 74], [BD.bx + BD.w, BD.by, BD.z0 + BD.hgt]], width, height, { pad: 30, azimuth: 34 });
  const H = helpers(P), { at, S, L, D } = H;
  const cal = H.calorimeter(CAL[0], CAL[1], "cal", (T0 - TH.lo) / (TH.hi - TH.lo));
  return {
    width, height, max: 1,
    aria: "قانون نيوتن للتبريد: الأسهم بتحط أو تشيل الغطا",
    label: "مسعر فيه مية سخنة وترمومتر، وجنبه لوحة رسم بيترسم عليها منحنى الحرارة مع الزمن وهو بينزل أُسّيًا لحرارة الغرفة.",
    body: [H.plate(PLATE), cal.svg, H.board(BD.bx, BD.by, BD.z0, BD.w, BD.hgt),
      `<path data-part="ta" class="iso-line" data-tone="lo" data-free="both" d="" style="stroke-dasharray:2 2"/>`,
      `<g data-part="lid">${S(k.cylinder(CAL[0], CAL[1], 27.5, 58, 3, P, 56, 0.6), { tone: "hi", crease: "lo" })}${S(k.cylinder(CAL[0], CAL[1], 3, 61, 3, P, 20), { tone: "mid" })}</g>`,
      `<path data-part="vapor" class="iso-line" data-tone="faint" d="" style="stroke-width:.9"/>`],
    plate: {
      fig: "شكل 10", title: "قانون نيوتن للتبريد", hint: "دوس عشان تحط الغطا", readout: "",
      keys: [{ mark: "lit", label: "منحنى T مع الزمن وعمود الترمومتر" }, { mark: "raised", label: "150 جم مية في مسعر نحاس" }],
      caption: "معدل فقد الحرارة بيتناسب مع الفرق عن حرارة الغرفة، فالمنحنى بينزل بسرعة في الأول وبيهدى. ln(T − Tₐ) مع الزمن خط مستقيم ميله −1/τ. الغطا بيقلّل K فالتبريد أبطأ. الوقت هنا أسرع 90 مرة.",
    },
    live: `
const P = ${JSON.stringify(P)};
const TA = ${TA}, T0 = ${T0}, M = ${M}, MC = ${MC}, K0 = ${K0}, LIDF = ${LID}, SPEED = ${SPEED}, TH = ${JSON.stringify(TH)}, CAL = ${JSON.stringify(CAL)};
const BD = ${JSON.stringify(BD)}, TX = [CAL[0] + 7, CAL[1] - 3], TZ = 59, TMAX = 30 * 60;
const col = $p("col-cal"), curve = $p("curve"), lidEl = $p("lid"), vap = $p("vapor"), taEl = $p("ta");
let lid = false, t = 0, T = T0, pts = [], wait = 0, tour = !still.matches;
const tau = () => (M + MC) / (K0 * (lid ? LIDF : 1));
const v = (T) => (T - TA + 5) / (T0 - TA + 10);
function draw() {
  const top = TZ + 3 + (TH.len - 6) * Math.max(0, Math.min(1, (T - TH.lo) / (TH.hi - TH.lo)));
  col.setAttribute("d", L3([TX[0], TX[1], TZ + 3], [TX[0], TX[1], top]));
  plotOn(curve, BD, pts); plotOn(taEl, BD, [[0, v(TA)], [1, v(TA)]]);
  lidEl.style.display = lid ? "" : "none";
  const s = []; if (!lid) for (let j = 0; j < 3; j++) { const ph = (performance.now() / 1600 + j / 3) % 1, x0 = CAL[0] - 10 + j * 7, z0 = 64 + ph * 20;
    s.push(pathOf([0, 1, 2, 3].map((q) => iso([x0 + Math.sin(ph * 8 + q) * 2, CAL[1], z0 + q * 3], P)))); }
  vap.setAttribute("d", s.join("")); vap.style.opacity = Math.max(0, (T - 40) / 50).toFixed(2);
  stage.setAttribute("aria-valuenow", lid ? "1" : "0");
  say("t = " + (t / 60).toFixed(1) + " min · T = " + T.toFixed(1) + " °C · τ = " + (tau() / 60).toFixed(1) + " min");
}
function reset() { t = 0; T = T0; pts = [[0, v(T0)]]; wait = 0; }
const run = loop((dt, calm) => {
  if (calm) { pts = []; for (let s = 0; s <= TMAX; s += 30) pts.push([s / TMAX, v(TA + (T0 - TA) * Math.exp(-s / tau()))]); t = TMAX; T = TA + (T0 - TA) * Math.exp(-t / tau()); draw(); return false; }
  if (t < TMAX) { const h = dt * SPEED; t += h; T = TA + (T - TA) * Math.exp(-h / tau()); pts.push([t / TMAX, v(T)]); }
  else if ((wait += dt) > 2.5) { if (tour) lid = !lid; reset(); }
  draw(); return true;
});
controls(() => { tour = false; lid = !lid; reset(); idleThen(() => tour = !still.matches, 20000); run(); });
reset(); draw();
`,
  };
}
