/* Shared drawing kit for the thermal / fluid experiments: hot plate, beaker, stand, flame of steam, glass tube. */
import { roundRect, text, clamp } from '../lib.js';

export function hotplate(ctx, x, y, w, power, P) {
  ctx.fillStyle = P.dark ? '#262c34' : '#bfc5cc'; roundRect(ctx, x, y, w, 30, 6); ctx.fill();
  ctx.fillStyle = P.dark ? '#1a1f25' : '#9aa1aa'; roundRect(ctx, x + 8, y - 6, w - 16, 8, 3); ctx.fill();
  const g = clamp(power, 0, 1);
  if (g > 0) { ctx.save(); ctx.shadowColor = '#ff5a1f'; ctx.shadowBlur = 24 * g; ctx.fillStyle = `rgba(255,${90 - 40 * g},31,${.35 + .6 * g})`; roundRect(ctx, x + 12, y - 5, w - 24, 5, 2); ctx.fill(); ctx.restore(); }
  ctx.fillStyle = g > 0 ? '#ff5a1f' : P.muted; ctx.beginPath(); ctx.arc(x + w - 18, y + 15, 5, 0, 7); ctx.fill();
  ctx.strokeStyle = P.muted; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 22, y + 15, 7, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 22, y + 15); ctx.lineTo(x + 22 + 6 * Math.cos(-2.4 + g * 3.6), y + 15 + 6 * Math.sin(-2.4 + g * 3.6)); ctx.stroke();
}
/* beaker: returns inner rect; water colour warms with temperature */
export function beaker(ctx, x, y, w, h, level, temp, P, { label } = {}) {
  const wl = y + h * (1 - level), warm = clamp((temp - 20) / 80, 0, 1);
  ctx.fillStyle = `rgba(${80 + 120 * warm},${170 - 40 * warm},${255 - 130 * warm},.28)`; ctx.fillRect(x + 3, wl, w - 6, y + h - wl - 3);
  ctx.strokeStyle = `rgba(${120 + 120 * warm},${200 - 40 * warm},255,.55)`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 3, wl); ctx.lineTo(x + w - 3, wl); ctx.stroke();
  ctx.strokeStyle = P.dark ? 'rgba(220,235,255,.55)' : 'rgba(40,60,90,.45)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 6, y - 4); ctx.lineTo(x, y); ctx.lineTo(x, y + h - 6); ctx.quadraticCurveTo(x, y + h, x + 6, y + h); ctx.lineTo(x + w - 6, y + h); ctx.quadraticCurveTo(x + w, y + h, x + w, y + h - 6); ctx.lineTo(x + w, y); ctx.stroke();
  ctx.globalAlpha = .25; ctx.fillStyle = '#fff'; ctx.fillRect(x + 6, y + 8, 4, h - 20); ctx.globalAlpha = 1;
  for (let i = 1; i < 5; i++) { ctx.fillStyle = P.muted; ctx.fillRect(x + w - 14, y + h * i / 5, 8, 1); }
  if (label) text(ctx, label, x + w / 2, y + h + 14, { size: 11, color: P.muted, font: 'IBM Plex Sans Arabic' });
  return wl;
}
export function stand(ctx, x, yTop, yBase, armTo, armY, P) {
  ctx.fillStyle = P.dark ? '#2a3038' : '#c3c8cf';
  roundRect(ctx, x - 50, yBase - 10, 100, 10, 3); ctx.fill();
  ctx.fillRect(x - 3, yTop, 6, yBase - yTop);
  ctx.fillRect(Math.min(x, armTo), armY - 3, Math.abs(armTo - x), 6);
  ctx.fillStyle = P.dark ? '#46505c' : '#8d959f'; roundRect(ctx, x - 8, armY - 8, 16, 16, 3); ctx.fill();
  roundRect(ctx, armTo - 12, armY - 7, 24, 14, 4); ctx.fill();
}
/* bubbles & steam */
export function bubbles(ps, x, w, yBottom, yTop, rate, dt) {
  if (Math.random() < rate * dt * 60) ps.emit({ kind: 'b', x: x + Math.random() * w, y: yBottom, vx: 0, vy: -(30 + Math.random() * 40), r: 1 + Math.random() * 2.5, ttl: (yBottom - yTop) / 50, yTop });
}
export function steam(ps, x, y, rate, dt) {
  if (Math.random() < rate * dt * 60) ps.emit({ kind: 's', x: x + (Math.random() - .5) * 20, y, vx: (Math.random() - .5) * 10, vy: -(14 + Math.random() * 16), r: 6 + Math.random() * 8, ttl: 2.4 });
}
export function drawParticles(ctx, ps, P) {
  ps.draw(ctx, (c, q) => {
    if (q.kind === 'b') { if (q.y < q.yTop) return; c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1; c.beginPath(); c.arc(q.x + Math.sin(q.y * .2) * 1.5, q.y, q.r, 0, 7); c.stroke(); }
    else if (q.kind === 's') { c.fillStyle = P.dark ? `rgba(220,230,240,${q.life * .13})` : `rgba(120,130,150,${q.life * .16})`; c.beginPath(); c.arc(q.x, q.y, q.r * (2 - q.life), 0, 7); c.fill(); }
    else if (q.kind === 'd') { c.fillStyle = q.c || 'rgba(140,200,255,.8)'; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 7); c.fill(); }
  });
}
export function glassTube(ctx, x, y, w, h, P, round = true) {
  ctx.strokeStyle = P.dark ? 'rgba(220,235,255,.6)' : 'rgba(40,60,90,.5)'; ctx.lineWidth = 1.6; ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x, y + h - (round ? w / 2 : 0));
  if (round) ctx.arc(x + w / 2, y + h - w / 2, w / 2, Math.PI, 0, true); else ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y); ctx.stroke();
  ctx.globalAlpha = .18; ctx.fillStyle = '#fff'; ctx.fillRect(x + 3, y + 4, 3, h - w); ctx.globalAlpha = 1;
}
