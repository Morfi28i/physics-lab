/* Builds every anatomy figure in figures/figs/*.mjs → figures/<name>.html + figures/<name>-light.html
   node figures/build-all.mjs            (all)
   node figures/build-all.mjs pendulum   (one) */
import { writeFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { k, kitScript, helpers, RUNTIME } from "./_lib.mjs";
const HERE = dirname(fileURLToPath(import.meta.url));
const only = process.argv.slice(2);
const names = readdirSync(join(HERE, "figs")).filter((f) => f.endsWith(".mjs")).map((f) => f.slice(0, -4)).filter((n) => !only.length || only.includes(n));

/* Arabic text inside the plate: no letter-spacing (it breaks joined letters), an Arabic face, numbers stay LTR */
const AR_CSS = `
.iso-plate-corner,.iso-key,.iso-caption{letter-spacing:0!important;text-transform:none!important;font-family:"IBM Plex Sans Arabic",system-ui,sans-serif!important}
.iso-plate-corner[data-corner="readout"]{direction:ltr;unicode-bidi:plaintext;font-family:var(--anatomy-mono)!important}
.iso-plate-corner[data-corner="fig"]{font-family:var(--anatomy-mono)!important}
.iso-legend{direction:rtl;text-align:right}
.iso-stage{cursor:pointer;outline:none}.iso-stage:focus-visible{outline:2px solid var(--anatomy-hi);outline-offset:2px;border-radius:6px}
/* text contrast >= 4.5:1 on both plates (kit muted was 3-3.9:1) */
body.iso[data-theme="dark"]{--anatomy-muted:#9a9a9a}body.iso[data-theme="light"]{--anatomy-muted:#66666b}
`;
const FONT = `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600&display=swap" rel="stylesheet">`;

for (const name of names) {
  const make = (await import(join(HERE, "figs", name + ".mjs"))).default;
  for (const theme of ["dark", "light"]) {
    const f = make({ k, helpers });
    const svg = k.figureSvg({ width: f.width, height: f.height, label: f.label, body: f.body });
    const body = k.plateHtml({ ...f.plate, body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="${f.aria}" aria-valuemin="0" aria-valuemax="${f.max ?? 10}" aria-valuenow="0">${svg}</div>` });
    let html = k.pageHtml({ title: f.plate.title, theme, body, script: kitScript() + RUNTIME + f.live, width: 520 });
    html = html.replace('<html lang="en">', '<html lang="ar">').replace("margin:64px auto 96px", "margin:16px auto 12px").replace("</style>", AR_CSS + "</style>").replace("<title>", FONT + "<title>");
    const out = join(HERE, theme === "light" ? `${name}-light.html` : `${name}.html`);
    writeFileSync(out, html);
  }
  console.log("built", name);
}
