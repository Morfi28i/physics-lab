/* Simple pendulum — T = 2π√(L/g), g = 980 cm/s² (js/sims/pendulum.js) */
export default function make({ k, helpers }) {
  const G = 980, LS = [40, 60, 80, 100], U = 1.55;                  // 1 cm of string = 1.55 world units
  const PLATE = { x: -92, y: -54, w: 184, d: 108, r: 8 };
  const POST = [-68, 0], POST_TOP = 214, ARM_Z = 196, PIV = [14, 0, 190];
  const width = 400, height = 470;
  const P = k.fitProjection([...k.boxCorners(PLATE, -15, 0), [POST[0], 0, POST_TOP + 4], [PIV[0] + 30, 0, ARM_Z + 6], [PIV[0] - 30, 0, 20]], width, height, { pad: 30, azimuth: 38 });
  const H = helpers(P), { at, S, L, D, line3 } = H;

  // split cork chuck at the pivot: two jaws and a wing nut
  const chuck = [
    S(k.slabOf({ x: PIV[0] - 5, y: -4.5, w: 10, d: 4, r: 0.8 }, PIV[2], 8, P, 3, 0.4), { tone: "mid" }),
    S(k.slabOf({ x: PIV[0] - 5, y: 0.5, w: 10, d: 4, r: 0.8 }, PIV[2], 8, P, 3, 0.4), { tone: "hi", crease: "lo" }),
    S(k.cylinder(PIV[0], 6.5, 1.6, PIV[2] + 2.5, 3, P, 14), { tone: "mid" }),
    D([at([PIV[0] - 3, 4.5, PIV[2] + 8]), at([PIV[0] + 3, 4.5, PIV[2] + 8])], { size: 0.4 }),
  ].join("");
  // protractor: a thin plate in the x–z plane behind the pivot with an arc of degree ticks
  const R1 = 44, minor = [], major = [], arc = [];
  for (let d = -40; d <= 40; d += 2) {
    const a = (d * Math.PI) / 180, big = d % 10 === 0, r0 = big ? R1 - 6 : R1 - 3;
    (big ? major : minor).push(line3([PIV[0] + r0 * Math.sin(a), -5, PIV[2] - r0 * Math.cos(a)], [PIV[0] + R1 * Math.sin(a), -5, PIV[2] - R1 * Math.cos(a)]));
    arc.push(at([PIV[0] + R1 * Math.sin(a), -5, PIV[2] - R1 * Math.cos(a)]));
  }
  const prot = [L(k.pathOf(arc), { tone: "mid" }), L(minor.join(""), { tone: "lo" }), L(major.join(""), { tone: "mid" }),
    L(line3([PIV[0], -5, PIV[2] - R1], [PIV[0], -5, PIV[2] - R1 + 8]), { tone: "hi" })].join("");
  // stopwatch on the plate
  const SW = [52, 26];
  const watch = [
    S(k.cylinder(SW[0], SW[1], 11, 0, 5, P, 40, 0.6), { tone: "mid" }),
    L(k.ring(SW[0], SW[1], 8.6, 5, P, 40), { tone: "lo" }),
    (() => { const t = k.radialTicks(SW[0], SW[1], 8, 30, 5, 5, [0.9, 2], P); return L(t.minor, { tone: "lo" }) + L(t.major, { tone: "mid" }); })(),
    S(k.cylinder(SW[0] - 9, SW[1] - 9, 1.8, 0, 7, P, 14), { tone: "mid" }),
    `<path data-part="hand" class="iso-line" data-tone="lit" data-free="start" d="${k.lineOnTop([SW[0], SW[1]], [SW[0], SW[1] - 7], 5.2, P)}" style="stroke-width:1.1"/>`,
  ].join("");
  const bob = [
    S(k.cylinder(0, 0, 1, -3, 3, P, 12), { tone: "mid" }),
    S(k.cylinder(0, 0, 7.5, -15, 12, P, 40, 1.2), { tone: "hi", lit: true }),
    L(k.ring(0, 0, 4.6, -3, P, 30), { tone: "faint" }),
  ].join("");
  const L0 = LS[1] * U;

  return {
    width, height, max: LS.length,
    aria: "البندول البسيط: الأسهم بتغيّر طول الخيط",
    label: "بندول بسيط: كرة معلّقة بخيط من فلّينة مشقوقة في ذراع على حامل، ومنقلة خلف نقطة التعليق، وساعة إيقاف على القاعدة.",
    body: [H.plate(PLATE), watch, H.post(POST[0], 0, POST_TOP), H.clampArm(POST[0], 0, ARM_Z, PIV[0] + 8), chuck, prot,
      `<path data-part="string" class="iso-line" data-tone="hi" d="${line3(PIV, [PIV[0], 0, PIV[2] - L0])}"/>`,
      `<g data-part="bob" transform="${k.translateAlong(P, [PIV[0], 0, PIV[2] - L0])}">${bob}</g>`],
    plate: {
      fig: "شكل 1", title: "البندول البسيط", hint: "دوس عشان تغيّر الطول", readout: "",
      keys: [{ mark: "lit", label: "الثقل: زمن ذبذبته بيعتمد على الطول بس" }, { mark: "raised", label: "المنقلة: السعة أقل من 10°" }],
      caption: "الزمن الدوري T = 2π√(L/g) — الكتلة ملهاش دعوة. ضاعف الطول أربع مرات يتضاعف الزمن مرتين. الحركة هنا بزمنها الحقيقي.",
    },
    live: `
const P = ${JSON.stringify(P)};
const G = ${G}, LS = ${JSON.stringify(LS)}, U = ${U}, PIV = ${JSON.stringify(PIV)}, SW = ${JSON.stringify(SW)};
const str = $p("string"), bob = $p("bob"), hand = $p("hand");
let i = 1, len = LS[1], t = 0, th0 = 8 * Math.PI / 180, tour = !still.matches, clock = 0, swT = 0;
const Tof = (l) => 2 * Math.PI * Math.sqrt(l / G);
function draw() {
  const T = Tof(len), th = th0 * Math.cos(2 * Math.PI * t / T), l = len * U;
  const end = [PIV[0] + l * Math.sin(th), 0, PIV[2] - l * Math.cos(th)];
  str.setAttribute("d", L3(PIV, end)); bob.setAttribute("transform", translateAlong(P, end));
  const a = (swT % 60) / 60 * Math.PI * 2; hand.setAttribute("d", lineOnTop([SW[0], SW[1]], [SW[0] + 7 * Math.sin(a), SW[1] - 7 * Math.cos(a)], 5.2, P));
  stage.setAttribute("aria-valuenow", String(i));
  say("L = " + LS[i] + " cm · T = " + Tof(LS[i]).toFixed(3) + " s");
}
const run = loop((dt, calm) => {
  if (tour) { clock += dt; const want = Math.floor(clock / 6) % LS.length; if (want !== i) i = want; }
  len += (LS[i] - len) * (calm ? 1 : 1 - Math.exp(-dt / 0.35));
  if (!calm) { t += dt; swT += dt * 6; }
  draw(); return !calm;
});
controls((d) => { tour = false; i = (i + (d > 0 ? 1 : LS.length - 1)) % LS.length; idleThen(() => { tour = !still.matches; clock = i * 6; run(); }, 8000); run(); });
draw();
`,
  };
}
