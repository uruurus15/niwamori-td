// audio.js — 効果音（WebAudio で前もって合成。音程が滑る音は使わない）
const SR = 44100;
let ctx = null, master = null, bufs = {}, on = true, vol = 0.55;
const last = {};

try { const sv = JSON.parse(localStorage.getItem('niwamori.audio') || 'null'); if (sv) { on = sv.on; vol = sv.vol ?? vol; } } catch (e) { /* 無視 */ }

function save() { try { localStorage.setItem('niwamori.audio', JSON.stringify({ on, vol })); } catch (e) { /* 無視 */ } }

// ---- 合成の道具 ----
function rng(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1; }; }
function mk(sec) { return new Float32Array(Math.floor(sec * SR)); }
function noise(d, seed = 1, amp = 1) { const r = rng(seed); for (let i = 0; i < d.length; i++) d[i] += r() * amp; return d; }
function env(d, a, dcy, curve = 3) { // a/dcy は秒
  const A = a * SR, n = d.length;
  for (let i = 0; i < n; i++) { const e = i < A ? i / A : Math.pow(Math.max(0, 1 - (i - A) / (dcy * SR)), curve); d[i] *= e; }
  return d;
}
function lp(d, fc) { const k = 1 - Math.exp(-2 * Math.PI * fc / SR); let y = 0; for (let i = 0; i < d.length; i++) { y += (d[i] - y) * k; d[i] = y; } return d; }
function hp(d, fc) { const k = Math.exp(-2 * Math.PI * fc / SR); let y = 0, x0 = 0; for (let i = 0; i < d.length; i++) { const x = d[i]; y = k * (y + x - x0); x0 = x; d[i] = y; } return d; }
function bp(d, f, q) { // 双二次の帯域通過
  const w = 2 * Math.PI * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al;
  const b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) { const x = d[i], y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y; }
  return d;
}
function sine(d, f, amp, start = 0, decay = 0.2, ph = 0) { // 減衰するサイン（音程は一定）
  const s0 = Math.floor(start * SR);
  for (let i = s0; i < d.length; i++) { const t = (i - s0) / SR; d[i] += Math.sin(2 * Math.PI * f * t + ph) * amp * Math.exp(-t / decay) * Math.min(1, t * 2000); }
  return d;
}
function ring(d, f, parts, amp, start = 0, decay = 0.3) { // 金属・木の響き（倍音は非整数）
  for (const [m, a, dk] of parts) sine(d, f * m, amp * a, start, decay * dk);
  return d;
}
function norm(d, peak) { let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= peak / m; return taper(d); }
function taper(d) { const n = Math.min(400, d.length >> 2); for (let i = 0; i < n; i++) { d[d.length - 1 - i] *= i / n; } return d; }
function mix(...arrs) { const n = Math.max(...arrs.map(a => a.length)); const o = new Float32Array(n); for (const a of arrs) for (let i = 0; i < a.length; i++) o[i] += a[i]; return o; }

const BELL = [[1, 1, 1], [2.76, 0.45, 0.55], [5.4, 0.25, 0.3], [8.93, 0.12, 0.18]];
const METAL = [[1, 1, 1], [2.32, 0.7, 0.6], [4.25, 0.5, 0.4], [6.63, 0.3, 0.25]];
const WOOD = [[1, 1, 1], [2.57, 0.4, 0.4], [4.9, 0.15, 0.2]];
const GLASS = [[1, 1, 1], [2.1, 0.6, 0.6], [3.6, 0.4, 0.4], [5.3, 0.2, 0.3]];

const MAKE = {
  place: () => norm(mix(sine(mk(0.2), 110, 1, 0, 0.06), env(lp(noise(mk(0.16), 3), 1200), 0.002, 0.1), ring(mk(0.2), 520, WOOD, 0.3, 0, 0.06)), 0.45),
  upgrade: () => norm(mix(ring(mk(0.8), 784, BELL, 0.5, 0, 0.3), ring(mk(0.8), 988, BELL, 0.45, 0.07, 0.3), ring(mk(0.8), 1175, BELL, 0.4, 0.14, 0.35)), 0.34),
  sell: () => norm(mix(ring(mk(0.3), 2637, METAL, 0.5, 0, 0.07), ring(mk(0.3), 2093, METAL, 0.4, 0.05, 0.07)), 0.2),
  dig: () => norm(env(lp(noise(mk(0.22), 61), 700), 0.01, 0.16), 0.22),
  clack: () => norm(mix(ring(mk(0.5), 640, WOOD, 1, 0, 0.09), ring(mk(0.5), 410, WOOD, 0.5, 0.004, 0.12), env(bp(noise(mk(0.2), 9), 1800, 2), 0.001, 0.05)), 0.5),
  no: () => norm(ring(mk(0.15), 300, WOOD, 1, 0, 0.05), 0.28),
  click: () => norm(ring(mk(0.08), 1400, WOOD, 1, 0, 0.03), 0.2),
  slash: () => norm(env(bp(noise(mk(0.09), 6), 3200, 1.6), 0.001, 0.07), 0.16),
  tongue: () => norm(mix(env(bp(noise(mk(0.07), 4), 1800, 1.2), 0.002, 0.05), sine(mk(0.07), 380, 0.5, 0, 0.02)), 0.18),
  beam: () => norm(mix(env(hp(noise(mk(0.3), 5), 2500), 0.01, 0.25, 1.6), ring(mk(0.3), 1320, GLASS, 0.25, 0, 0.12)), 0.26),
  buzz: () => { const d = bp(noise(mk(0.25), 6), 260, 2.5); for (let i = 0; i < d.length; i++) d[i] *= (0.5 + 0.5 * Math.sin(i / SR * 2 * Math.PI * 180)) * Math.sin(Math.PI * i / d.length); return norm(d, 0.12); },
  sting: () => norm(env(bp(noise(mk(0.08), 7), 2400, 1), 0.001, 0.06), 0.16),
  spore: () => norm(env(lp(noise(mk(0.4), 8), 600), 0.06, 0.3, 1.5), 0.2),
  squish: () => norm(mix(env(lp(noise(mk(0.1), 9), 900), 0.002, 0.07), sine(mk(0.1), 140, 0.4, 0, 0.03)), 0.22),
  bossdie: () => norm(mix(env(lp(noise(mk(1.2), 10), 700), 0.005, 1, 1.3), sine(mk(1.2), 60, 1, 0, 0.3), ring(mk(1.2), 262, BELL, 0.3, 0.1, 0.6)), 0.6),
  leak: () => norm(mix(sine(mk(0.35), 70, 1, 0, 0.12), env(lp(noise(mk(0.3), 11), 500), 0.002, 0.2)), 0.55),
  wave: () => norm(mix(ring(mk(0.5), 660, WOOD, 0.8, 0, 0.12), ring(mk(0.5), 660, WOOD, 0.8, 0.16, 0.12)), 0.34),
  boss: () => { const a = bp(noise(mk(1.2), 12), 900, 1.5); for (let i = 0; i < a.length; i++) { const t = i / SR; a[i] *= (t % 0.4 < 0.22 ? 1 : 0) * Math.exp(-t * 1.2); } return norm(lp(a, 2200), 0.45); },
  win: () => norm(mix(ring(mk(2.4), 523, BELL, 0.5, 0, 0.9), ring(mk(2.4), 659, BELL, 0.5, 0.15, 0.9), ring(mk(2.4), 784, BELL, 0.5, 0.3, 0.9), ring(mk(2.4), 1047, BELL, 0.5, 0.45, 1)), 0.42),
  lose: () => norm(mix(ring(mk(1.6), 196, BELL, 0.7, 0, 0.7), ring(mk(1.6), 147, BELL, 0.6, 0.3, 0.8)), 0.45),
  throw: () => norm(env(bp(noise(mk(0.12), 21), 900, 1.1), 0.02, 0.09, 1.4), 0.12), // 小石を投げる: 短い風切り
  peb: () => norm(mix(ring(mk(0.12), 430, WOOD, 0.8, 0, 0.03), env(lp(noise(mk(0.1), 22), 1500), 0.001, 0.05)), 0.3), // 小石が当たる: こつん
  sunny: () => norm(mix(ring(mk(1.2), 784, GLASS, 0.6, 0, 0.5), ring(mk(1.2), 988, GLASS, 0.5, 0.1, 0.5), ring(mk(1.2), 1175, GLASS, 0.45, 0.2, 0.6)), 0.2), // 日だまり: やわらかい鈴
  rain: () => { const d = mk(2.6); noise(d, 61, 1); lp(d, 3200); hp(d, 400); env(d, 0.25, 2.2, 1.3); const r = rng(62); for (let k = 0; k < 40; k++) { const t0 = Math.abs(r()) * 2.2, f = 1800 + Math.abs(r()) * 2400; sine(d, f, 0.25, t0, 0.012); } return norm(d, 0.3); },
  buddy: () => norm(mix(ring(mk(0.7), 1047, GLASS, 0.5, 0, 0.2), ring(mk(0.7), 1568, GLASS, 0.45, 0.09, 0.2)), 0.2),
  heal: () => norm(mix(ring(mk(0.5), 880, GLASS, 0.35, 0, 0.15), ring(mk(0.5), 1320, GLASS, 0.25, 0.06, 0.15)), 0.1), // テントウムシが治す
  drop: () => norm(mix(ring(mk(0.4), 1319, GLASS, 0.5, 0, 0.1), ring(mk(0.4), 1760, GLASS, 0.3, 0.04, 0.09)), 0.17), // 露を拾う
  dew: () => norm(mix(ring(mk(0.5), 1980, GLASS, 0.5, 0, 0.16), ring(mk(0.5), 2640, GLASS, 0.35, 0.05, 0.14)), 0.16),
  ok: () => norm(mix(ring(mk(0.5), 784, BELL, 0.6, 0, 0.2), ring(mk(0.5), 1175, BELL, 0.5, 0.06, 0.25)), 0.3),
};

function build() {
  for (const k in MAKE) {
    const d = MAKE[k]();
    const b = ctx.createBuffer(1, d.length, SR);
    b.getChannelData(0).set(d);
    bufs[k] = b;
  }
}

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = on ? vol : 0; master.connect(ctx.destination);
    build();
  } catch (e) { ctx = null; }
}

export function play(n, v = 1) {
  if (!ctx || !on || !bufs[n]) return;
  const now = ctx.currentTime;
  if (last[n] && now - last[n] < 0.035) return; // 同じ音の連打は間引く
  last[n] = now;
  const src = ctx.createBufferSource(); src.buffer = bufs[n];
  src.playbackRate.value = 0.96 + Math.random() * 0.08;
  const g = ctx.createGain(); g.gain.value = v;
  src.connect(g); g.connect(master); src.start();
}

export function isOn() { return on; }
export function setOn(v) { on = v; if (master) master.gain.value = on ? vol : 0; save(); }
export function getVol() { return vol; }
export function setVol(v) { vol = v; if (master) master.gain.value = on ? vol : 0; save(); }
export const _make = MAKE; export const _SR = SR;
