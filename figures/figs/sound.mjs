/* Resonance tube (closed at the water) — first resonance at L = v/4F − e, v = 331.3 + 0.606·T, e = 0.3·d (js/sims/sound.js) */
export default function make({ k, helpers }) {
  const T = 25, V = (331.3 + 0.606 * T) * 100, D = 3, E = 0.3 * D, FS = [256, 320, 384, 426.7, 512], U = 2.4;
  const PLATE = { x: -84, y: -56, w: 168, d: 112, r: 8 };
  const JX = 10, JR = 22, JH = 120, ZWAT = 100, TR = 8, TLEN = 110;   // jar, water level, inner tube
  const POST = [-62, 0], POST_TOP = 230;
  const width = 390, height = 490;
  const top0 = ZWAT + (V / (4 * FS[0]) - E) * U;
  const P = k.fitProjection([...k.boxCorners(PLATE, -15, 0), [POST[0], 0, POST_TOP + 4], [JX, 0, top0 + 46], [JX + 30, 0, JH]], width, height, { pad: 28, azimuth: 38 });
  const H = helpers(P), { at, S, L, D: Dt, line3 } = H;

  const tube = [
    S(k.cylinder(JX, 0, TR - 0.5, -TLEN + 4, TLEN - 4, P, 40), { tone: "mid", crease: "none" }),
    H.glass(JX, 0, TR, -TLEN, 0),
    // clamp collar on the tube + arm back to the post (slides with the tube)
    S(k.cylinder(JX, 0, TR + 2.2, -22, 6, P, 40, 0.5), { tone: "mid" }),
    S(k.slabOf({ x: POST[0] + 6, y: -3, w: JX - TR - 2 - POST[0] - 6, d: 6, r: 1.5 }, -21, 4, P, 4, 0.4), { tone: "mid" }),
    S(k.slabOf({ x: POST[0] - 7, y: -7, w: 14, d: 14, r: 2 }, -25, 12, P, 4, 0.5), { tone: "mid" }),
    S(k.cylinder(POST[0], 9, 2.6, -22, 5, P, 18), { tone: "mid" }), L(k.knurl(POST[0], 9, 2.6, -22, -17, 16, P), { tone: "lo" }),
  ].join("");
  // tuning fork: stem, U, two prongs (prongs vibrate along x)
  const FZ = 14;  // fork base above the tube top
  const prong = (side) => `<g data-part="prong-${side}">${S(k.slabOf({ x: side * 3.2 - 1.3, y: -2.2, w: 2.6, d: 4.4, r: 0.6 }, FZ + 6, 34, P, 2), { tone: "hi", lit: true })}</g>`;
  const fork = [
    S(k.cylinder(0, 0, 1.6, FZ - 10, 10, P, 16), { tone: "mid" }),
    S(k.cylinder(0, 0, 3, FZ - 13, 3, P, 20), { tone: "mid" }),
    S(k.slabOf({ x: -4.5, y: -2.2, w: 9, d: 4.4, r: 1.5 }, FZ, 6, P, 3), { tone: "hi", lit: true }),
    prong(-1), prong(1),
  ].join("");

  return {
    width, height, max: FS.length,
    aria: "أنبوبة الرنين: الأسهم بتغيّر الشوكة الرنانة",
    label: "أنبوبة رنين زجاج متثبتة في حامل وغاطسة في مخبار ماء، وشوكة رنانة فوقها، والأنبوبة بتتحرك لحد ما عمود الهوا يرن.",
    body: [
      H.plate(PLATE),
      H.post(POST[0], 0, POST_TOP),
      S(k.cylinder(JX, 0, JR + 6, 0, 6, P, 48, 0.8), { tone: "mid" }),
      S(k.cylinder(JX, 0, JR - 0.6, 6, ZWAT - 6, P, 48), { tone: "lo", crease: "none" }),
      L(k.ring(JX, 0, JR - 0.6, ZWAT, P, 48), { tone: "mid" }),
      H.vticks(JX + JR + 1, -4, 10, JH - 6, 6),
      `<g data-part="tube" transform="${k.translateAlong(P, [0, 0, top0])}">${tube}</g>`,
      `<path data-part="wave-a" class="iso-line" data-tone="lit" d="" style="stroke-width:1"/>`,
      `<path data-part="wave-b" class="iso-line" data-tone="lit" d="" style="stroke-width:1"/>`,
      H.glass(JX, 0, JR, 6, JH),
      `<g data-part="fork" transform="${k.translateAlong(P, [JX, 0, top0])}">${fork}</g>`,
    ],
    plate: {
      fig: "شكل 8", title: "أنبوبة الرنين", hint: "دوس عشان تغيّر الشوكة", readout: "",
      keys: [{ mark: "lit", label: "الشوكة الرنانة والموجة الموقوفة" }, { mark: "raised", label: "الماء بيقفل الأنبوبة من تحت" }],
      caption: "أول رنين لما طول عمود الهوا + تصحيح الطرف = ربع طول موجة: 4F(L + e) = v. عُقدة عند سطح الماء وبطن عند فتحة الأنبوبة. الشوكة الأعلى ترددًا محتاجة عمود أقصر.",
    },
    live: `
const P = ${JSON.stringify(P)};
const V = ${V}, E = ${E}, FS = ${JSON.stringify(FS)}, U = ${U}, JX = ${JX}, ZWAT = ${ZWAT}, TR = ${TR};
const tube = $p("tube"), fork = $p("fork"), pa = $p("prong--1"), pb = $p("prong-1"), wa = $p("wave-a"), wb = $p("wave-b");
let i = 0, top = ZWAT + (V / (4 * FS[0]) - E) * U, t = 0, tour = !still.matches, clock = 0;
const Lres = (f) => V / (4 * f) - E;                       // cm
function draw(loud) {
  tube.setAttribute("transform", translateAlong(P, [0, 0, top])); fork.setAttribute("transform", translateAlong(P, [JX, 0, top]));
  const amp = 0.9 * loud * Math.sin(t * 40);
  pa.setAttribute("transform", translateAlong(P, [-amp, 0, 0])); pb.setAttribute("transform", translateAlong(P, [amp, 0, 0]));
  const L = (top - ZWAT) / U, lam4 = L + E, a = [], b = [], n = 28;
  for (let j = 0; j <= n; j++) { const s = j / n, z = ZWAT + (top - ZWAT) * s, x = (s * L + E) / lam4 * Math.PI / 2, w = (TR - 1.5) * loud * Math.abs(Math.sin(x)) * Math.cos(t * 6);
    a.push(iso([JX + w, 0, z], P)); b.push(iso([JX - w, 0, z], P)); }
  wa.setAttribute("d", pathOf(a)); wb.setAttribute("d", pathOf(b));
  stage.setAttribute("aria-valuenow", String(i));
  // v is only meaningful at resonance: while the tube is still sliding, say so instead of a wrong number
  const settled = Math.abs(L - Lres(FS[i])) < 0.15;
  say("F = " + FS[i] + " Hz · L = " + L.toFixed(1) + " cm · v = " + (settled ? (4 * FS[i] * (L + E) / 100).toFixed(1) + " m/s" : "… بيدوّر على الرنين"));
}
const run = loop((dt, calm) => {
  if (tour) { clock += dt; const w = Math.floor(clock / 5) % FS.length; if (w !== i) i = w; }
  const want = ZWAT + Lres(FS[i]) * U; top += (want - top) * (calm ? 1 : 1 - Math.exp(-dt / 0.6)); t += dt;
  const L = (top - ZWAT) / U, d = (L - Lres(FS[i])) / 0.55, loud = 1 / (1 + d * d);
  draw(calm ? 0 : loud); return !calm;
});
controls((d) => { tour = false; i = (i + (d > 0 ? 1 : FS.length - 1)) % FS.length; idleThen(() => { tour = !still.matches; clock = i * 5; run(); }, 9000); run(); });
draw(0);
`,
  };
}
