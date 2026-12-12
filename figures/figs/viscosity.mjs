/* Stokes' law — falling ball in glycerin: v_t = 2r²(ρ₂−ρ₁)g / 9η (same constants as js/sims/viscosity.js) */
export default function make({ k, helpers }) {
  const G = 980, RHO1 = 1.26, RHO2 = 7.8, ETA = 9.5, RS = [0.10, 0.15, 0.20, 0.25], U = 1.5, SPEED = 6;
  const DEPTH = 100, A = 20, B = 70;                            // cm below the liquid surface
  const PLATE = { x: -70, y: -56, w: 150, d: 112, r: 8 };
  const TX = 0, Z0 = 10, ZL = Z0 + DEPTH * U, ZG = ZL + 14, RT = 12;
  const RUL = { x: 24, y: -6, w: 3, d: 12, r: 0.5 };
  const width = 380, height = 480;
  const P = k.fitProjection([...k.boxCorners(PLATE, -15, 0), [TX, 0, ZG + 6], [RUL.x + 4, 0, ZL + 4]], width, height, { pad: 30, azimuth: 40 });
  const H = helpers(P), { at, S, L, D } = H;
  const zA = ZL - A * U, zB = ZL - B * U;
  const band = (z) => L(k.sideArc(TX, 0, RT + 0.6, z, P, 32) + k.sideArc(TX, 0, RT + 0.6, z + 1.4, P, 32), { tone: "lit" });
  const dish = [40, 30];

  return {
    width, height, max: RS.length,
    aria: "قانون ستوكس: الأسهم بتغيّر نصف قطر الكرة",
    label: "أنبوبة زجاج طويلة فيها جلسرين على قاعدة، عليها علامتين A و B، ومسطرة جنبها، وكرة صلب بتنزل فيها بسرعتها الحدّية.",
    body: [
      H.plate(PLATE),
      S(k.cylinder(dish[0], dish[1], 10, 0, 3, P, 36, 0.5), { tone: "mid" }), L(k.ring(dish[0], dish[1], 8, 3, P, 36), { tone: "lo" }),
      D([[-3, -2], [2, 1], [-1, 3], [3, -3], [0, 0]].map(([dx, dy]) => at([dish[0] + dx, dish[1] + dy, 2.4])), { size: 0.9, tone: "hi" }),
      S(k.slabOf({ x: RUL.x - 5, y: RUL.y - 4, w: 13, d: 20, r: 2 }, 0, 5, P, 4, 0.6), { tone: "mid" }),
      S(k.slabOf(RUL, 5, ZL - 1, P, 3, 0.3), { tone: "hi", crease: "lo" }),
      H.vticks(RUL.x, RUL.y + 0.6, Z0 + 2, ZL, 2 * U),
      S(k.cylinder(TX, 0, 24, 0, 8, P, 48, 1), { tone: "mid" }),
      L(k.ring(TX, 0, 19, 8, P, 48), { tone: "lo" }),
      D([0, 1, 2, 3].map((i) => { const a = i * Math.PI / 2 + 0.6; return at([TX + 21.5 * Math.cos(a), 21.5 * Math.sin(a), 8]); }), { size: 0.45 }),
      S(k.cylinder(TX, 0, RT - 0.6, Z0, ZL - Z0, P, 48), { tone: "lo", crease: "none" }),
      L(k.ring(TX, 0, RT - 0.6, ZL, P, 48), { tone: "mid" }),
      `<g data-part="ball" transform="${k.translateAlong(P, [TX, 0, ZG])}">${S(k.cylinder(0, 0, 2.2, -2.2, 4.4, P, 20, 1), { tone: "hi", lit: true })}</g>`,
      H.glass(TX, 0, RT, Z0, ZG),
      band(zA), band(zB),
    ],
    plate: {
      fig: "شكل 6", title: "قانون ستوكس", hint: "دوس عشان تسقط كرة", readout: "",
      keys: [{ mark: "lit", label: "الكرة والعلامتين A و B" }, { mark: "raised", label: "عمود الجلسرين (ρ = 1.26، η = 9.5 بواز)" }],
      caption: "الكرة بتوصل لسرعة ثابتة بعد مسافة صغيرة: الوزن = الدفع + 6πηrv. السرعة الحدّية بتتناسب مع r²، فكرة نصف قطرها الضعف بتنزل أسرع 4 مرات. الوقت هنا أسرع 6 مرات.",
    },
    live: `
const P = ${JSON.stringify(P)};
const G = ${G}, RHO1 = ${RHO1}, RHO2 = ${RHO2}, ETA = ${ETA}, RS = ${JSON.stringify(RS)}, U = ${U}, SPEED = ${SPEED}, TX = ${TX}, Z0 = ${Z0}, ZL = ${ZL}, ZG = ${ZG}, A = ${A}, B = ${B};
const ball = $p("ball");
let i = 0, depth = -${(ZG - ZL) / U}, v = 0, tAB = null, tA = null, t = 0, wait = 0, tour = !still.matches;
const vt = (r) => 2 / 9 * r * r * (RHO2 - RHO1) * G / ETA;
function drop() { depth = -(ZG - ZL) / U; v = 0; t = 0; tA = null; tAB = null; wait = 0; }
function draw() {
  ball.setAttribute("transform", translateAlong(P, [TX, 0, ZL - depth * U]));
  const r = RS[i]; stage.setAttribute("aria-valuenow", String(i));
  say("r = " + r.toFixed(2) + " cm · v = " + Math.max(0, v).toFixed(2) + " cm/s · t(AB) = " + (tAB != null ? tAB.toFixed(1) + " s" : (tA != null ? (t - tA).toFixed(1) + " s…" : "—")));
}
const run = loop((dt, calm) => {
  const r = RS[i], step = dt * SPEED, v0 = vt(r), tau = 2 * RHO2 * r * r / (9 * ETA);
  if (depth < 0) { v = Math.min(v + G * step * 0.15, 40); depth += v * step; if (depth >= 0) v = Math.min(v, v0 * 3); }
  else if (depth < ${DEPTH} - 2) { v = v0 + (v - v0) * Math.exp(-step / tau); depth += v * step; t += step;
    if (tA == null && depth >= A) tA = t; if (tAB == null && depth >= B) tAB = t - tA; }
  else { v = 0; wait += dt; if (wait > 1.6) { if (tour) i = (i + 1) % RS.length; drop(); } }
  if (calm) { /* reduced motion: show the ball resting past B with the measured time */ depth = B + 4; v = v0; tA = 0; tAB = (B - A) / v0; }
  draw(); return !calm;
});
controls((d) => { tour = false; i = (i + (d > 0 ? 1 : RS.length - 1)) % RS.length; drop(); idleThen(() => { tour = !still.matches; run(); }, 9000); run(); });
draw();
`,
  };
}
