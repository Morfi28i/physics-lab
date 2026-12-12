/* Specific heat by mixtures — m_s·c·(T_s − T_m) = (m_w + m_cal·c_cal)(T_m − T_w) (same materials as js/sims/specific.js) */
export default function make({ k, helpers }) {
  const MAT = [["نحاس", 0.092], ["ألومنيوم", 0.215], ["حديد", 0.113], ["رصاص", 0.031]];
  const MS = 100, MW = 100, MCAL = 50, CCAL = 0.092, TS = 100, TW = 25;
  const PLATE = { x: -96, y: -54, w: 192, d: 108, r: 8 };
  const CAL = [-42, 8], BOIL = [46, -4], BR = 17, BH = 52, HP = 7;
  const TH = { len: 66, lo: 15, hi: 105 };
  const width = 410, height = 400;
  const P = k.fitProjection([...k.boxCorners(PLATE, -15, 0), [CAL[0], CAL[1], 56 + 74], [BOIL[0], BOIL[1], HP + BH + 60]], width, height, { pad: 30, azimuth: 36 });
  const H = helpers(P), { at, S, L, D, line3 } = H;
  const cal = H.calorimeter(CAL[0], CAL[1], "cal", (TW - TH.lo) / (TH.hi - TH.lo));
  const TX = [CAL[0] + 7, CAL[1] - 3], TZ = 56 + 3;                                  // thermometer bulb (matches calorimeter())
  const hot = { x: BOIL[0] - 24, y: BOIL[1] - 24, w: 48, d: 48, r: 4 };
  const sample = [
    S(k.cylinder(0, 0, 6, 0, 11, P, 32, 0.8), { tone: "hi", lit: true }),
    L(k.ring(0, 0, 3.4, 11, P, 24), { tone: "faint" }),
  ].join("");

  return {
    width, height, max: MAT.length,
    aria: "الحرارة النوعية بطريقة الخلط: الأسهم بتغيّر المادة",
    label: "مسعر فيه مية وترمومتر على اليمين، وكاس مية بيغلي على سخان على الشمال فيه جسم صلب متعلّق بخيط، الجسم بيتنقل للمسعر وحرارة المسعر بتعلى.",
    body: [
      H.plate(PLATE),
      S(k.slabOf(hot, 0, HP, P, 6, 0.8), { tone: "mid" }),
      `<path data-part="coil" class="iso-line" data-tone="lit" d="${k.ring(BOIL[0], BOIL[1], 14, HP, P, 40) + k.ring(BOIL[0], BOIL[1], 9, HP, P, 40)}"/>`,
      S(k.cylinder(hot.x + hot.w - 6, hot.y + hot.d + 2, 2.6, 2, 4, P, 16), { tone: "mid" }),
      S(k.cylinder(BOIL[0], BOIL[1], BR - 0.6, HP, BH - 14, P, 48), { tone: "lo", crease: "none" }),
      L(k.ring(BOIL[0], BOIL[1], BR - 0.6, HP + BH - 14, P, 48), { tone: "mid" }),
      `<path data-part="steam" class="iso-line" data-tone="faint" d="" style="stroke-width:.9"/>`,
      cal.svg,
      `<path data-part="thread" class="iso-line" data-tone="mid" d=""/>`,
      `<g data-part="sample">${sample}</g>`,
      H.glass(BOIL[0], BOIL[1], BR, HP, HP + BH),
    ],
    plate: {
      fig: "شكل 5", title: "الحرارة النوعية — الخلط", hint: "دوس عشان تغيّر المادة", readout: "",
      keys: [{ mark: "lit", label: "الجسم الساخن (100 جم عند 100°م)" }, { mark: "raised", label: "المسعر: 100 جم مية + كوب نحاس 50 جم" }],
      caption: "الحرارة اللي فقدها الجسم = اللي كسبتها المية والمسعر. المادة اللي حرارتها النوعية أكبر بترفع حرارة الخليط أكتر، فالألومنيوم بيسخّن المسعر أكتر من الرصاص بكتير.",
    },
    live: `
const P = ${JSON.stringify(P)};
const MAT = ${JSON.stringify(MAT)}, MS = ${MS}, MW = ${MW}, WCAL = ${MCAL * CCAL}, TS = ${TS}, TW = ${TW};
const CAL = ${JSON.stringify(CAL)}, BOIL = ${JSON.stringify(BOIL)}, HP = ${HP}, BH = ${BH}, TX = ${JSON.stringify(TX)}, TZ = ${TZ}, TH = ${JSON.stringify(TH)}, LID = ${cal.lidZ};
const smp = $p("sample"), thr = $p("thread"), col = $p("col-cal"), steam = $p("steam");
let i = 0, t = 0, T = TW, tour = !still.matches;
const Tm = (c) => (MS * c * TS + (MW + WCAL) * TW) / (MS * c + MW + WCAL);
const lerp = (a, b, s) => a + (b - a) * s, ease = (s) => s < 0 ? 0 : s > 1 ? 1 : s * s * (3 - 2 * s);
function draw() {
  // timeline: 0–2.5 s in the boiler, 2.5–4.5 lift and carry, 4.5–5.2 drop, 5.2–10 mixing, 10–12 hold
  const a = ease((t - 2.5) / 0.6), b = ease((t - 3.1) / 1.4), c = ease((t - 4.5) / 0.7);
  const x = lerp(BOIL[0], CAL[0] - 3, b), y = lerp(BOIL[1], CAL[1] + 3, b);
  const z = t < 4.5 ? lerp(HP + 6, HP + BH + 26, a) + Math.sin(b * Math.PI) * 10 : lerp(HP + BH + 26, LID - 14, c);
  smp.setAttribute("transform", translateAlong(P, [x, y, z])); smp.style.opacity = c >= 1 ? 0 : 1;
  thr.setAttribute("d", c >= 1 ? "" : L3([x, y, z + 11], [x, y, Math.max(z + 40, HP + BH + 50)]));
  const top = TZ + 3 + (TH.len - 6) * Math.max(0, Math.min(1, (T - TH.lo) / (TH.hi - TH.lo)));
  col.setAttribute("d", L3([TX[0], TX[1], TZ + 3], [TX[0], TX[1], top]));
  const s = []; for (let j = 0; j < 3; j++) { const ph = (t * 0.6 + j / 3) % 1, sx = BOIL[0] - 8 + j * 8, z0 = HP + BH + 2 + ph * 22;
    s.push(pathOf([0, 1, 2, 3].map((q) => iso([sx + Math.sin(ph * 9 + q) * 2.2, BOIL[1], z0 + q * 3], P)))); }
  steam.setAttribute("d", s.join("")); steam.style.opacity = 0.8;
  stage.setAttribute("aria-valuenow", String(i));
  say(MAT[i][0] + " · c = " + MAT[i][1].toFixed(3) + " · T = " + T.toFixed(1) + " °C");
}
const run = loop((dt, calm) => {
  if (calm) { t = 11; T = Tm(MAT[i][1]); draw(); return false; }
  t += dt;
  if (t > 5.2) T = Tm(MAT[i][1]) + (T - Tm(MAT[i][1])) * Math.exp(-dt / 1.2);
  if (t > 12) { t = 0; T = TW; if (tour) i = (i + 1) % MAT.length; }
  draw(); return true;
});
controls((d) => { tour = false; i = (i + (d > 0 ? 1 : MAT.length - 1)) % MAT.length; t = 0; T = TW; idleThen(() => tour = !still.matches, 15000); run(); });
draw();
`,
  };
}
