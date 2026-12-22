// props.js — 菜園・ししおどし・日だまり・露の玉などの置き物と、板や紙の地（画面の飾り用）
import { mk, noise, h2, clamp01, css, mix, lite, dark, glow, shadow, blob, poly, rr, oval, body, ball, stroke } from './art.js';

let bedM = null;
export function drawBed(g) { // 菜園の木枠と畝。中心が原点
  if (!bedM) {
    bedM = mk(40, 40); const b = bedM.g; b.translate(20, 20);
    shadow(b, 1, 11, 19, 6, 0.5); rr(b, -14.5, -12, 29, 26, 1.4); body(b, '#9a6a3c', -12, 14, { hi: 0.3, lo: 0.5, lw: 0.9 });
    rr(b, -12, -9.6, 24, 19, 0.8); const q = b.createLinearGradient(0, -10, 0, 10); q.addColorStop(0, '#38200f'); q.addColorStop(1, '#7a4c2a'); b.fillStyle = q; b.fill(); b.save(); b.clip();
    for (let i = 0; i < 3; i++) { const y = -5 + i * 6; rr(b, -11.4, y - 1, 22.8, 4.4, 2); const w = b.createLinearGradient(0, y - 1, 0, y + 3.4); w.addColorStop(0, '#a8744a'); w.addColorStop(1, '#5a351c'); b.fillStyle = w; b.fill(); }
    for (let i = 0; i < 90; i++) { b.fillStyle = i % 3 ? 'rgba(40,20,8,0.5)' : 'rgba(255,220,170,0.35)'; oval(b, h2(i, 1) * 24 - 12, h2(i, 2) * 19 - 9.5, 0.35 + h2(i, 3) * 0.35); b.fill(); } b.restore();
    for (const y of [-12, 9.6]) { rr(b, -15, y, 30, y < 0 ? 2.8 : 4.4, 0.8); body(b, '#bc8650', y, y + 4.4, { hi: 0.42, lo: 0.42, lw: 0.7 }); b.beginPath(); b.moveTo(-13, y + 1.4); b.quadraticCurveTo(-4, y + 0.8, 4, y + 1.6); b.moveTo(2, y + 2.1); b.lineTo(12.6, y + 1.7); stroke(b, 'rgba(80,40,14,0.45)', 0.4); for (const x of [-13, 13]) { oval(b, x, y + 1.7, 0.6); b.fillStyle = '#4a2a12'; b.fill(); } }
  }
  g.drawImage(bedM.c, -20, -20, 40, 40);
}
export function drawSign(g) { // 立て札（葉の印）
  rr(g, 13.2, -20, 2, 11, 0.4); body(g, '#8a5a34', -20, -9, { lw: 0.5 }); g.save(); g.translate(14.2, -19.6); g.rotate(-0.06); poly(g, [-8, -3.6, 6.4, -3.6, 8.8, 0, 6.4, 3.6, -8, 3.6]); body(g, '#efd49a', -3.6, 3.6, { hi: 0.4, lo: 0.24, lw: 0.6 }); g.font = 'bold 5px "BIZ UDPGothic","Yu Gothic UI",sans-serif'; g.textAlign = 'center'; g.fillStyle = '#5a3416'; g.fillText('菜園', -0.6, 1.8); g.restore();
}
export function drawShishi(g, x, y, fill, tilt, frame, run, R) {
  g.setLineDash([3, 4]); oval(g, x, y, R); g.lineCap = 'butt'; g.strokeStyle = `rgba(224,244,255,${0.22 + fill * 0.3})`; g.lineWidth = 0.9; g.stroke(); g.setLineDash([]);
  shadow(g, x + 1, y + 7, 14, 4.6, 0.45); for (const [a, b, r] of [[-7, 6.4, 3], [11, 5, 2.8], [8.4, 8, 2.2], [-3, 8.4, 2.4]]) { oval(g, x + a, y + b, r * 1.2, r * 0.84); body(g, '#94968e', y + b - r, y + b + r, { lw: 0.5 }); }
  oval(g, x + 5, y + 4.4, 7, 4.2); body(g, '#a4a69e', y, y + 9, { hi: 0.3, lo: 0.5, lw: 0.7 }); oval(g, x + 5, y + 3.7, 5, 2.7); const q = g.createLinearGradient(0, y + 1, 0, y + 6.4); q.addColorStop(0, '#1c4a64'); q.addColorStop(1, '#8cd4e8'); g.fillStyle = q; g.fill(); const k = (frame % 50) / 50; oval(g, x + 6, y + 3.8, 0.6 + k * 3.4, 0.3 + k * 1.8); g.strokeStyle = `rgba(255,255,255,${0.7 * (1 - k)})`; g.lineWidth = 0.4; g.stroke();
  for (const s of [-3.4, 1.8]) { rr(g, x + s, y - 4, 1.7, 11, 0.4); body(g, '#8a6238', y - 4, y + 7, { lw: 0.5 }); }
  const bam = (x0, y0, L, w, n) => { rr(g, x0, y0 - w / 2, L, w, w * 0.3); body(g, '#90bc4c', y0 - w / 2, y0 + w / 2, { hi: 0.5, lo: 0.4, lw: 0.65 }); for (let i = 1; i < n; i++) { const xx = x0 + L * i / n; g.beginPath(); g.moveTo(xx, y0 - w / 2); g.lineTo(xx, y0 + w / 2); stroke(g, 'rgba(50,84,20,0.8)', 0.7, 'butt'); g.beginPath(); g.moveTo(xx + 0.7, y0 - w / 2 + 0.3); g.lineTo(xx + 0.7, y0 + w / 2 - 0.3); stroke(g, 'rgba(236,255,180,0.6)', 0.4, 'butt'); } };
  bam(x - 17, y - 11.4, 8, 2.6, 2); g.save(); g.translate(x, y - 1.6); g.rotate(-0.35 + tilt); bam(-11, 0, 20, 4.8, 3); oval(g, 9, 0, 1, 2.4); body(g, '#e4f0b0', -2, 2, { lw: 0.5 }); g.restore();
  if (run && fill < 0.9) { g.beginPath(); g.moveTo(x - 9.4, y - 11); g.quadraticCurveTo(x - 7.6, y - 9, x - 7.8, y - 1); stroke(g, 'rgba(190,232,255,0.85)', 0.9); g.fillStyle = '#fff'; oval(g, x - 7.9, y - 9 + (frame % 14) * 0.6, 0.5, 0.9); g.fill(); }
}
export function drawSunSpot(g, x, y, T, k, frame, free) { // 日だまり: やわらかい光の柱とひだまりの輪
  g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, T * 1.25, '#ffd860', 0.55 + 0.15 * k, T); const b = g.createLinearGradient(0, y - 40, 0, y + 8); b.addColorStop(0, 'rgba(255,240,180,0)'); b.addColorStop(1, `rgba(255,236,160,${0.3 + 0.1 * k})`); poly(g, [x + 5, y - 40, x + 15, y - 40, x + T / 2, y + 5, x - T / 2, y + 5]); g.fillStyle = b; g.fill();
  for (let i = 0; i < 4; i++) { const p = ((frame * 0.4 + i * 17) % 60) / 60; g.fillStyle = `rgba(255,248,200,${0.9 * Math.sin(p * 3.14)})`; oval(g, x - 6 + i * 4 + Math.sin(frame * 0.03 + i) * 2, y + 5 - p * 24, 0.7); g.fill(); } g.restore();
  rr(g, x - T / 2 + 0.8, y - T / 2 + 0.8, T - 1.6, T - 1.6, 3.4); g.fillStyle = `rgba(255,236,130,${0.2 + 0.1 * k})`; g.fill(); g.setLineDash([3, 2]); g.lineCap = 'butt'; g.strokeStyle = 'rgba(255,244,170,0.95)'; g.lineWidth = 0.9; g.stroke(); g.setLineDash([]);
  if (free) for (let i = 0; i < 8; i++) { const a = frame * 0.01 + i * 0.785; g.beginPath(); g.moveTo(x + Math.cos(a) * 3.4, y + Math.sin(a) * 3.4); g.lineTo(x + Math.cos(a) * 5.4, y + Math.sin(a) * 5.4); stroke(g, 'rgba(255,255,226,0.9)', 0.7); }
  if (free) { oval(g, x, y, 2); g.fillStyle = '#fffbe0'; g.fill(); }
}
export function drawDew(g, x, y, r, big) { g.beginPath(); g.moveTo(x, y - r * 1.7); g.bezierCurveTo(x + r * 0.5, y - r * 0.8, x + r, y - r * 0.4, x + r, y + r * 0.1); g.bezierCurveTo(x + r, y + r * 1.25, x - r, y + r * 1.25, x - r, y + r * 0.1); g.bezierCurveTo(x - r, y - r * 0.4, x - r * 0.5, y - r * 0.8, x, y - r * 1.7); g.closePath(); const q = g.createLinearGradient(0, y - r * 1.6, 0, y + r); q.addColorStop(0, '#e8faff'); q.addColorStop(0.5, big ? '#58bcff' : '#86d4ff'); q.addColorStop(1, big ? '#1c70d8' : '#3a9ae8'); g.fillStyle = q; g.fill(); stroke(g, '#1c4c88', 0.7); g.fillStyle = 'rgba(255,255,255,0.95)'; oval(g, x - r * 0.38, y - r * 0.28, r * 0.2, r * 0.36, 0.4); g.fill(); g.beginPath(); g.arc(x, y + r * 0.1, r * 0.68, 0.4, 1.5); stroke(g, 'rgba(210,246,255,0.8)', r * 0.13); }
export function drawPebble(g, x, y, r) { blob(g, [x - r, y + r * 0.2, x - r * 0.6, y - r * 0.8, x + r * 0.5, y - r * 0.9, x + r * 1.05, y, x + r * 0.5, y + r * 0.85, x - r * 0.6, y + r * 0.8]); body(g, '#a8a498', y - r, y + r, { hi: 0.5, lo: 0.45, lw: 0.6 }); }
// 画面の飾りに使う地: 木の板・和紙
export function woodTex(w, h, tone, planks, seed = 1, vert = false) {
  const m = mk(w, h, 1), im = m.g.createImageData(w, h), D = im.data, n = noise(256, 4, seed, 5), c0 = tone; const L = vert ? w : h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = vert ? y : x, v = vert ? x : y, p = Math.floor(v / (L / planks)), q = (v % (L / planks)) / (L / planks), warp = n[((v * 3) % 256) * 256 + ((u + p * 71) >> 2) % 256] * 9, gr = n[((Math.floor(v * 7 + warp * 6 + p * 37)) % 256) * 256 + ((u >> 3) + p * 90) % 256], ed = Math.min(q, 1 - q) * (L / planks), k = clamp01(0.28 + gr * 0.62 + (h2(p, seed) - 0.5) * 0.14 - (ed < 1.2 ? 0.45 : ed < 2.6 && q < 0.5 ? -0.16 : 0)), c = k < 0.5 ? mix(c0[0], c0[1], k * 2) : mix(c0[1], c0[2], k * 2 - 1), o = (y * w + x) * 4; D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255; }
  m.g.putImageData(im, 0, 0); return m.c.toDataURL();
}
void css; void lite; void dark; void ball;
