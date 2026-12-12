/* Hooke's law stand — x = m·g/k, k = 25000 dyne/cm (same constant as js/sims/hooke.js) */
export default function make({ k, helpers }) {
  const K = 25000, G = 980, M_SLOT = 50, M_HANGER = 50, N_MAX = 5, CM = 5;
  const PLATE = { x: -96, y: -52, w: 186, d: 104, r: 8 };
  const POST = [-66, 0], POST_TOP = 206, ARM_Z = 188, HOOK = [6, 0];
  const SPRING_TOP = 178, L0 = 38, SPRING_R = 6.2, TURNS = 11, ROD = 30;
  const RULER = { x: 40, y: -7, w: 3.2, d: 14, r: 0.6 }, RULER_H = 182;
  const width = 400, height = 460;
  const P = k.fitProjection([...k.boxCorners(PLATE, -15, 0), [POST[0], 0, POST_TOP + 4], [RULER.x + 4, 0, RULER_H + 2], [HOOK[0], 0, ARM_Z + 8]], width, height, { pad: 34, azimuth: 40 });
  const H = helpers(P), { at, S, L, D } = H;

  const ruler = [
    S(k.slabOf({ x: RULER.x - 6, y: RULER.y - 4, w: 15, d: 22, r: 2 }, 0, 6, P, 4, 0.6), { tone: "mid" }),
    D([at([RULER.x - 3, RULER.y - 1, 6]), at([RULER.x + 6, RULER.y + 15, 6])], { size: 0.45 }),
    S(k.slabOf(RULER, 6, RULER_H - 6, P, 3, 0.3), { tone: "hi", crease: "lo" }),
    H.vticks(RULER.x, RULER.y + 0.6, 10, RULER_H - 4, CM),
  ].join("");
  const hook = [
    S(k.cylinder(HOOK[0], 0, 2.4, SPRING_TOP + 2, ARM_Z - SPRING_TOP - 2, P, 18), { tone: "mid" }),
    S(k.cylinder(HOOK[0], 0, 3.6, SPRING_TOP, 2.4, P, 20), { tone: "mid" }),
  ].join("");
  const hanger = [
    S(k.cylinder(HOOK[0], 0, 1.3, -ROD, ROD, P, 16), { tone: "mid", crease: "none" }),
    S(k.cylinder(HOOK[0], 0, 2.2, -2.2, 2.2, P, 16), { tone: "mid" }),
    S(k.cylinder(HOOK[0], 0, 10, -ROD - 3, 3, P, 40, 0.5), { tone: "mid" }),
    L(k.ring(HOOK[0], 0, 7.4, -ROD, P, 40), { tone: "faint" }),
    ...Array.from({ length: N_MAX }, (_, i) => { const z = -ROD + i * 4.6; return `<g data-mass="${i}">${S(k.cylinder(HOOK[0], 0, 9, z, 4.2, P, 40, 0.5), { tone: "hi", crease: "lo" })}${L(k.ring(HOOK[0], 0, 6.5, z + 4.2, P, 40), { tone: "faint" })}</g>`; }),
    S(k.slabOf({ x: HOOK[0] + 1, y: -1.1, w: RULER.x - HOOK[0] - 1.6, d: 2.2, r: 0.4 }, -6, 1.2, P, 2), { tone: "hi", lit: true }),
    D([at([RULER.x - 0.8, 0, -4.8])], { size: 0.6, tone: "hi" }),
  ].join("");
  const c0 = H.vcoil(HOOK[0], 0, SPRING_R, SPRING_TOP, SPRING_TOP - L0, TURNS);

  return {
    width, height, max: N_MAX,
    aria: "حامل قانون هوك: الأسهم بتزوّد أو تشيل أثقال 50 جم",
    label: "حامل قانون هوك: زنبرك متعلّق في ذراع على عمود، وحامل أثقال بيشدّه لتحت، ومؤشر على الحامل بيقرا الاستطالة على مسطرة رأسية.",
    body: [H.plate(PLATE), ruler, H.post(POST[0], 0, POST_TOP), H.clampArm(POST[0], 0, ARM_Z, HOOK[0] + 6), hook,
      `<path data-part="coil-back" class="iso-line" data-tone="lo" d="${c0.back}" style="stroke-width:1.1"/>`,
      `<g data-part="hanger" transform="${k.translateAlong(P, [0, 0, SPRING_TOP - L0])}">${hanger}</g>`,
      `<path data-part="coil-front" class="iso-line" data-tone="hi" d="${c0.front}" style="stroke-width:1.2"/>`],
    plate: {
      fig: "شكل 2", title: "حامل قانون هوك", hint: "دوس عشان تزوّد ثقل", readout: "0 g · 0 dyne · 0.00 cm",
      keys: [{ mark: "lit", label: "المؤشر: بيقرا الاستطالة x على المسطرة" }, { mark: "raised", label: "أثقال مشقوقة، كل واحد 50 جم" }],
      caption: "كل ثقل 50 جم بيشدّ بقوة 49000 داين وبيمدّ الزنبرك 1.96 سم لأن k = 25000 داين/سم. ضاعف القوة تتضاعف الاستطالة: F = k·x.",
    },
    live: `
const P = ${JSON.stringify(P)};
const K = ${K}, G = ${G}, M_SLOT = ${M_SLOT}, M_HANGER = ${M_HANGER}, N_MAX = ${N_MAX}, CM = ${CM}, HX = ${HOOK[0]}, SPRING_TOP = ${SPRING_TOP}, L0 = ${L0}, SR = ${SPRING_R}, TURNS = ${TURNS};
const hangerEl = $p("hanger"), back = $p("coil-back"), front = $p("coil-front"), masses = [...svgEl.querySelectorAll("[data-mass]")];
let n = 0, y = 0, v = 0, tour = !still.matches, clock = 0;
const target = () => (n * M_SLOT * G) / K;
function draw() {
  const bot = SPRING_TOP - L0 - y * CM, c = vcoilB(HX, 0, SR, SPRING_TOP, bot, TURNS);
  back.setAttribute("d", c.back); front.setAttribute("d", c.front);
  hangerEl.setAttribute("transform", translateAlong(P, [0, 0, bot]));
  masses.forEach((m, i) => m.style.display = i < n ? "" : "none");
  stage.setAttribute("aria-valuenow", String(n));
  say(n * M_SLOT + " g · " + (n * M_SLOT * G).toLocaleString("en") + " dyne · " + y.toFixed(2) + " cm");
}
const run = loop((dt, calm) => {
  if (tour) { clock += dt; const w = Math.floor(clock / 2.4) % (2 * N_MAX); n = w <= N_MAX ? w : 2 * N_MAX - w; }
  const m = (M_HANGER + n * M_SLOT) / 1000, om = Math.sqrt(K / 1000 / m) * 0.6, z = 0.09;
  if (calm) { y = target(); v = 0; } else for (let i = 0; i < 4; i++) { v += (-om * om * (y - target()) - 2 * z * om * v) * dt / 4; y += v * dt / 4; }
  if (Math.abs(y - target()) < 1e-3 && Math.abs(v) < 1e-3) { y = target(); v = 0; }
  draw(); return tour || v !== 0;
});
controls((d) => { tour = false; n = d > 0 ? (n >= N_MAX ? 0 : n + 1) : Math.max(0, n - 1); idleThen(() => { tour = !still.matches; clock = n * 2.4; run(); }, 6000); run(); });
draw();
`,
  };
}
