// render.js — 菜園の手続き描画
import { SHISHI_T, SHISHI_R, T, COLS, ROWS, OX, OY, VW, VH, TOWERS, ENEMIES } from './data.js';
import { stats, tileCenter, HOP_P, HOP_L, pebTarget, PEB_FLY, PEB_MAX, PEB_CD } from './sim.js';

const TH = {
  day:   { g1: '#6fae4a', g2: '#79b851', g3: '#5f9a3e', dirt: '#b48a5a', dirt2: '#a27a4c', edge: '#8a6a40', dark: 0 },
  rain:  { g1: '#5a8f44', g2: '#63984a', g3: '#4e7e3a', dirt: '#8c6a48', dirt2: '#7c5e40', edge: '#6a5034', dark: 0.18 },
  night: { g1: '#3f6a46', g2: '#457250', g3: '#365c3c', dirt: '#7a6450', dirt2: '#6c5846', edge: '#56463a', dark: 0.5 },
  dusk:  { g1: '#7a9a4a', g2: '#84a452', g3: '#6c8a40', dirt: '#b07a50', dirt2: '#9c6a44', edge: '#7a5634', dark: 0.12, tint: 'rgba(255,140,60,0.10)' },
  autumn: { g1: '#98a04c', g2: '#a2aa54', g3: '#888f42', dirt: '#b47c4a', dirt2: '#a06c42', edge: '#7c5636', dark: 0.04, tint: 'rgba(255,140,50,0.09)' },
  frost: { g1: '#8fae9c', g2: '#99b8a6', g3: '#7f9e8e', dirt: '#a89a86', dirt2: '#988a78', edge: '#786c5c', dark: 0.06, tint: 'rgba(200,225,255,0.12)' },
  ajisai: { g1: '#5c9866', g2: '#64a26e', g3: '#528a5c', dirt: '#8c7a64', dirt2: '#7e6c58', edge: '#5e5244', dark: 0.12, tint: 'rgba(140,160,255,0.09)' },
  storm: { g1: '#5c7a4a', g2: '#648252', g3: '#506c40', dirt: '#8a7458', dirt2: '#7c684e', edge: '#62523e', dark: 0.25 },
};
function hash(x, y, k = 0) { let h = (x * 374761393 + y * 668265263 + k * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const light = document.createElement('canvas'); light.width = VW; light.height = VH;
  const lctx = light.getContext('2d');
  let bg = null, bgFor = null, frame = 0, th = TH.day;
  const parts = [], lines = [], texts = [];
  let winT = 0, blooms = [];
  const pops = new Map(); // uid → { t, kind }: 置いたとき・強くしたときの弾み // 守りきったあとのお祝い（花が咲く・番人が跳ねる・文字）
  let goalShake = 0, shake = 0, rainFlash = 0, sunFlash = 0;
  const clouds = Array.from({ length: 4 }, (_, i) => ({ x: i * 140 - 60, y: 30 + (i * 67) % 200, w: 70 + (i * 31) % 50, v: 0.12 + i * 0.03 }));

  function makeBg(s) {
    const c = document.createElement('canvas'); c.width = VW; c.height = VH;
    const g = c.getContext('2d');
    th = TH[s.st.theme];
    g.fillStyle = '#2a2418'; g.fillRect(0, 0, VW, VH);
    for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
      const x = OX + col * T, y = OY + r * T;
      const h = hash(col, r, s.stage);
      g.fillStyle = h < 0.33 ? th.g1 : h < 0.66 ? th.g2 : th.g3; g.fillRect(x, y, T, T);
      for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + Math.floor(hash(col, r, i) * 15), y + Math.floor(hash(r, col, i + 9) * 14), 1, 2); }
      if (hash(col, r, 77) > 0.86) { g.fillStyle = ['#f4e4ff', '#ffe070', '#ff9aa8'][Math.floor(hash(col, r, 78) * 3)]; g.fillRect(x + 6, y + 7, 2, 2); }
    }
    // 道
    const isP = (cc, rr) => cc >= 0 && rr >= 0 && cc < COLS && rr < ROWS && s.grid[rr][cc] === 1;
    for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
      if (!isP(col, r)) continue;
      const x = OX + col * T, y = OY + r * T;
      g.fillStyle = th.edge; g.fillRect(x, y, T, T);
      const l = isP(col - 1, r) || col === 0, rr = isP(col + 1, r) || col === COLS - 1, u = isP(col, r - 1) || r === 0, d = isP(col, r + 1) || r === ROWS - 1;
      g.fillStyle = th.dirt; g.fillRect(x + (l ? 0 : 2), y + (u ? 0 : 2), T - (l ? 0 : 2) - (rr ? 0 : 2), T - (u ? 0 : 2) - (d ? 0 : 2));
      for (let i = 0; i < 5; i++) { g.fillStyle = hash(col, r, i + 30) > 0.5 ? th.dirt2 : 'rgba(255,240,210,0.15)'; g.fillRect(x + 2 + Math.floor(hash(col, r, i) * 12), y + 2 + Math.floor(hash(r, col, i) * 12), 2, 1); }
    }
    // 飾り
    for (const [col, r, kind] of s.st.deco) drawDeco(g, OX + col * T, OY + r * T, kind, col + r);
    // 入口の矢印
    for (const pts of s.st.paths) {
      const [c0, r0] = pts[0], [c1, r1] = pts[1];
      const cc = Math.max(0, Math.min(COLS - 1, c0)), rr = Math.max(0, Math.min(ROWS - 1, r0));
      const p = tileCenter(cc, rr), a = Math.atan2(r1 - r0, c1 - c0);
      g.save(); g.translate(p.x, p.y); g.rotate(a); g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath(); g.moveTo(5, 0); g.lineTo(-3, -4); g.lineTo(-3, 4); g.fill(); g.restore();
    }
    return c;
  }
  function drawDeco(g, x, y, kind, k) {
    if (kind === 'rock') { g.fillStyle = '#7a7a72'; g.beginPath(); g.ellipse(x + 8, y + 9, 7, 5, 0, 0, 6.28); g.fill(); g.fillStyle = '#9a9a90'; g.beginPath(); g.ellipse(x + 7, y + 7, 4, 2.5, 0, 0, 6.28); g.fill(); }
    else if (kind === 'pond') { g.fillStyle = '#3c6a8a'; g.beginPath(); g.ellipse(x + 16, y + 16, 15, 12, 0, 0, 6.28); g.fill(); g.fillStyle = '#5a8aaa'; g.beginPath(); g.ellipse(x + 13, y + 13, 8, 5, 0, 0, 6.28); g.fill(); g.fillStyle = '#4f9a4a'; g.beginPath(); g.ellipse(x + 22, y + 20, 3, 2, 0, 0, 6.28); g.fill(); g.fillStyle = '#ff9ac0'; g.fillRect(x + 21, y + 19, 2, 1); }
    else if (kind === 'tree') { g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(x + 9, y + 13, 8, 3, 0, 0, 6.28); g.fill(); g.fillStyle = '#6a4a2a'; g.fillRect(x + 7, y + 8, 3, 6); g.fillStyle = '#3f7a32'; g.beginPath(); g.arc(x + 8, y + 5, 7, 0, 6.28); g.fill(); g.fillStyle = '#5a9a44'; g.beginPath(); g.arc(x + 6, y + 3, 4, 0, 6.28); g.fill(); }
    else if (kind === 'flower') { for (let i = 0; i < 3; i++) { const fx = x + 3 + i * 5, fy = y + 5 + (i % 2) * 4; g.fillStyle = ['#ff8aa0', '#ffe070', '#c8a0ff'][(i + k) % 3]; g.fillRect(fx - 1, fy, 3, 3); g.fillStyle = '#fff4c0'; g.fillRect(fx, fy + 1, 1, 1); } }
    else if (kind === 'well') { g.fillStyle = '#6a6a66'; g.beginPath(); g.arc(x + 16, y + 17, 12, 0, 6.28); g.fill(); g.fillStyle = '#2a3a4a'; g.beginPath(); g.arc(x + 16, y + 17, 8, 0, 6.28); g.fill(); g.fillStyle = '#7a5a3a'; g.fillRect(x + 4, y + 2, 2, 14); g.fillRect(x + 26, y + 2, 2, 14); g.fillRect(x + 3, y + 1, 26, 3); }
    else if (kind === 'ajisai') { // 紫陽花: 葉の上に青・紫・桃の小さな花の毬
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(x + 8, y + 13, 8, 3, 0, 0, 6.28); g.fill();
      g.fillStyle = '#3e7a44'; g.beginPath(); g.ellipse(x + 4, y + 10, 4, 3, -0.4, 0, 6.28); g.ellipse(x + 12, y + 10, 4, 3, 0.4, 0, 6.28); g.fill();
      const cols = [['#6a8ae8', '#8aa8ff'], ['#a87ae0', '#c8a0ff'], ['#e888b8', '#ffb0d0']], pal = cols[k % 3], pal2 = cols[(k + 1) % 3];
      for (const [bx, by, pp] of [[5, 6, pal], [11, 5, pal2], [8, 3, pal]]) { g.fillStyle = pp[0]; g.beginPath(); g.arc(x + bx, y + by, 3.6, 0, 6.28); g.fill(); g.fillStyle = pp[1]; for (let i = 0; i < 4; i++) g.fillRect(x + bx - 2 + (i % 2) * 2, y + by - 2 + (i >> 1) * 2, 1, 1); }
    }
    else if (kind === 'pot') { g.fillStyle = '#b0603a'; g.fillRect(x + 4, y + 8, 9, 7); g.fillStyle = '#c87048'; g.fillRect(x + 3, y + 7, 11, 2); g.fillStyle = '#4f9a4a'; g.beginPath(); g.arc(x + 8, y + 5, 4, 0, 6.28); g.fill(); }
  }

  // ---------- 演出 ----------
  function P(o) { parts.push(Object.assign({ vx: 0, vy: 0, life: 24, t: 0, size: 2, color: '#fff', g: 0 }, o)); }
  function onFx(s, e) {
    switch (e.t) {
      case 'slash': lines.push({ kind: 'slash', x: e.x, y: e.y, ang: e.ang, r: e.r, life: 9, t: 0 }); break;
      case 'chime': P({ ring: true, x: e.x, y: e.y - 6, size: 3, grow: e.r / 24, life: 24, color: 'rgba(170,225,245,0.55)' }); for (let i = 0; i < 2; i++) texts.push({ x: e.x - 5 + i * 10, y: e.y - 14 - i * 3, s: '♪', t: 0, life: 34, c: '#bfe8f8' }); break;
      case 'web': lines.push({ kind: 'web', x: e.x, y: e.y, x2: e.x2, y2: e.y2, life: 10, t: 0 }); break;
      case 'tongue': lines.push({ kind: 'tongue', x: e.x, y: e.y - 2, x2: e.x2, y2: e.y2, life: 7, t: 0 }); break;
      case 'beam': lines.push({ kind: 'beam', x: e.x, y: e.y, x2: e.x2, y2: e.y2, life: 10, t: 0, w: 1 + e.lv }); for (let i = 0; i < 5; i++) P({ x: e.x2, y: e.y2, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, life: 14, color: '#fff2a0' }); break;
      case 'sting': P({ ring: true, x: e.x, y: e.y, size: e.r * 0.5, grow: 1.2, life: 10, color: '#ffd040' }); for (let i = 0; i < 6; i++) P({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 2.4, vy: (Math.random() - 0.5) * 2.4, life: 12, color: '#ffe080' }); break;
      case 'spore': for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, d = Math.random() * e.r; P({ x: e.x + Math.cos(a) * d * 0.3, y: e.y + Math.sin(a) * d * 0.3, vx: Math.cos(a) * d / 30, vy: Math.sin(a) * d / 30 - 0.1, life: 40, color: 'rgba(190,120,230,0.7)', size: 2 }); } break;
      case 'kill': {
        const col = { aphid: '#9ad050', ant: '#3a2a2a', snail: '#c8a070', cater: '#8ac040', moth: '#d8c8a0', beetle: '#4a3020', slug: '#a08060', crow: '#2a2a34', pill: '#62626e', hachi: '#e8b830', queen: '#d89a20', kera: '#8a5a32', batta: '#6aa83a', gold: '#ffe070' }[e.id] || '#fff';
        if (ENEMIES[e.id].boss) { shake = 14; P({ ring: true, x: e.x, y: e.y, size: 6, grow: 2.2, life: 22, color: '#fff4c0' }); }
        else P({ ring: true, x: e.x, y: e.y, size: 2, grow: 0.9, life: 10, color: 'rgba(255,255,255,0.8)' });
        for (let i = 0; i < (ENEMIES[e.id].boss ? 40 : 8); i++) P({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 2.2, vy: (Math.random() - 0.5) * 2.2 - 0.6, g: 0.06, life: 26, color: col });
        texts.push({ x: e.x, y: e.y - 6, s: '+' + e.dew, t: 0, life: 40, c: '#9fe0ff' });
        break;
      }
      case 'hit': texts.push({ x: e.x + (Math.random() - 0.5) * 6, y: e.y - 8, s: String(e.n), t: 0, life: e.big ? 34 : 28, c: e.big ? '#fff2a0' : '#d8ecff', big: e.big }); break;
      case 'sunny': sunFlash = 40; for (let i = 0; i < 60; i++) P({ x: Math.random() * 416, y: OY + Math.random() * 256, vx: 0, vy: -0.3 - Math.random() * 0.4, life: 60 + Math.random() * 40, color: 'rgba(255,230,140,0.9)', size: 1.5, add: true }); break;
      case 'rain': rainFlash = 40; for (let i = 0; i < 160; i++) P({ x: Math.random() * 416, y: OY - Math.random() * 120, vx: -0.6, vy: 5 + Math.random() * 2, life: 70, color: 'rgba(190,215,255,0.7)', size: 1, rain: true }); for (let i = 0; i < 30; i++) P({ ring: true, x: Math.random() * 416, y: OY + Math.random() * 256, size: 1, grow: 0.35, life: 30 + Math.random() * 30, color: 'rgba(220,235,255,0.7)' }); break;
      case 'goldGot': texts.push({ x: e.x, y: e.y - 14, s: '金のチョウ！ +' + e.n, t: 0, life: 90, c: '#ffe070', big: true }); for (let i = 0; i < 14; i++) P({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 2.4, vy: (Math.random() - 0.5) * 2.4, life: 34, color: '#ffd040', size: 1.5 }); break;
      case 'dropOut': for (let i = 0; i < 6; i++) P({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 1.6, vy: -Math.random() * 1.6, life: 18, color: '#c8f0ff', size: 1.5, g: 0.08 }); break;
      case 'peb': P({ ring: true, x: e.x, y: e.y, size: 3, grow: 1.5, life: 10, color: 'rgba(255,250,220,0.9)' }); for (let i = 0; i < 9; i++) P({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 2 - 1, g: 0.12, life: 20, color: i % 3 ? '#b8b4a4' : '#8a6a42', size: 1.5 }); break;
      case 'pebKill': texts.push({ x: e.x, y: e.y - 18, s: 'つぶて！ 露 +' + e.n, t: 0, life: 50, c: '#ffe9a0' }); break;
      case 'pebNo': texts.push({ x: e.x, y: e.y - 10, s: '小石がない', t: 0, life: 26, c: '#d8c8b0' }); break;
      case 'dropGot': {
        texts.push({ x: e.x, y: e.y - 12, s: '露 +' + e.v, t: 0, life: 60, c: '#a8e8ff', big: e.v >= 20 });
        P({ ring: true, x: e.x, y: e.y - 4, size: 3, grow: 1.6, life: 16, color: '#c8f0ff' });
        for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; P({ x: e.x, y: e.y - 4, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6 - 0.5, life: 22, color: i % 2 ? '#a8e8ff' : '#fff', size: 1.5 }); }
        break;
      }
      case 'rage': {
        texts.push({ x: e.x, y: e.y - 18, s: '大ムカデが怒った！', t: 0, life: 90, c: '#ff8060', big: true });
        P({ ring: true, x: e.x, y: e.y, size: 6, grow: 2.6, life: 26, color: '#ff6040' });
        for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; P({ x: e.x, y: e.y, vx: Math.cos(a) * 1.8, vy: Math.sin(a) * 1.8, life: 24, color: i % 2 ? '#ff6040' : '#ffd040', size: 2 }); }
        break;
      }
      case 'stink': {
        texts.push({ x: e.x, y: e.y - 12, s: 'くさい！', t: 0, life: 50, c: '#c8e070' });
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; P({ x: e.x, y: e.y, vx: Math.cos(a) * 1.1, vy: Math.sin(a) * 0.8 - 0.2, life: 30, color: i % 2 ? '#a8c860' : '#d8e890', size: 2 }); }
        break;
      }
      case 'heal': {
        P({ ring: true, x: e.x, y: e.y, size: 6, grow: 2.2, life: 22, color: '#9affa8' });
        if (e.n) for (let i = 0; i < 6; i++) P({ x: e.x + (Math.random() - 0.5) * 30, y: e.y + (Math.random() - 0.5) * 20, vy: -0.6, life: 26, color: i % 2 ? '#9affa8' : '#e8fff0', size: 1.5 });
        break;
      }
      case 'multi': {
        const big = e.n >= 8;
        texts.push({ x: e.x, y: e.y - 18, s: `まとめて ×${e.n}  +${e.n}`, t: 0, life: big ? 80 : 60, c: big ? '#ffb040' : '#ffe070', big: true });
        P({ ring: true, x: e.x, y: e.y, size: 4, grow: big ? 2.6 : 1.8, life: 18, color: big ? '#ffb040' : '#fff4a0' });
        for (let i = 0; i < (big ? 24 : 12); i++) { const a = i / (big ? 24 : 12) * 6.28; P({ x: e.x, y: e.y, vx: Math.cos(a) * 1.8, vy: Math.sin(a) * 1.8, life: 24, color: i % 2 ? '#ffe070' : '#fff', size: 1.5 }); }
        if (big) shake = Math.max(shake, 5);
        break;
      }
      case 'goldAway': texts.push({ x: e.x - 20, y: e.y - 10, s: 'チョウが逃げた', t: 0, life: 60, c: '#e8d8a0' }); break;
      case 'hop': for (let i = 0; i < 4; i++) P({ x: e.x + (Math.random() - 0.5) * 6, y: e.y + 3, vx: (Math.random() - 0.5) * 1.2, vy: -0.4 - Math.random() * 0.5, g: 0.06, life: 14, color: '#a8c878', size: 1.5 }); break;
      case 'land': P({ ring: true, x: e.x, y: e.y + 3, size: 2, grow: 0.6, life: 10, color: 'rgba(200,230,150,0.7)' }); break;
      case 'dig': for (let i = 0; i < 9; i++) P({ x: e.x + (Math.random() - 0.5) * 6, y: e.y, vx: (Math.random() - 0.5) * 1.6, vy: -0.6 - Math.random() * (e.up ? 1.4 : 0.8), g: 0.08, life: 22, color: i % 2 ? '#8a6440' : '#5a4028', size: 1.5 }); break;
      case 'curl': P({ ring: true, x: e.x, y: e.y, size: 3, grow: 0.6, life: 14, color: 'rgba(200,200,220,0.8)' }); break;
      case 'shishi': P({ ring: true, x: e.x, y: e.y, size: 8, grow: 2.6, life: 22, color: 'rgba(200,230,255,0.85)' }); texts.push({ x: e.x - 10, y: e.y - 16, s: 'カコン', t: 0, life: 40, c: '#e8f4ff' }); break;
      case 'summon': P({ ring: true, x: e.x, y: e.y, size: 6, grow: 1.2, life: 26, color: 'rgba(255,210,80,0.85)' }); break;
      case 'sun': texts.push({ x: e.x, y: e.y - 14, s: '☀ 日だまり', t: 0, life: 80, c: '#fff0a0' }); P({ ring: true, x: e.x, y: e.y, size: 5, grow: 1, life: 26, color: 'rgba(255,240,160,0.95)' }); break;
      case 'buddy': texts.push({ x: e.x, y: e.y - 14, s: '♪ ' + e.name, t: 0, life: 80, c: '#fff0a0' }); P({ ring: true, x: e.x, y: e.y, size: 4, grow: 0.8, life: 22, color: 'rgba(255,240,150,0.9)' }); break;
      case 'dew': texts.push({ x: e.x, y: e.y - 10, s: '+' + e.n, t: 0, life: 44, c: '#9fe0ff' }); for (let i = 0; i < 6; i++) P({ x: e.x + (Math.random() - 0.5) * 8, y: e.y - 4, vx: (Math.random() - 0.5) * 0.6, vy: -0.6 - Math.random() * 0.6, life: 26, color: '#bfe8ff', size: 1 }); P({ ring: true, x: e.x, y: e.y - 2, size: 3, grow: 0.6, life: 16, color: 'rgba(160,210,255,0.9)' }); break;
      case 'leak': goalShake = 20; { const g = tileCenter(Math.min(COLS - 1, s.goal[0]), Math.min(ROWS - 1, s.goal[1])); for (let i = 0; i < 6; i++) P({ x: g.x + (Math.random() - 0.5) * 18, y: g.y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 1.4, vy: -0.8 - Math.random(), g: 0.06, life: 22, color: i % 2 ? '#6ab048' : '#a8d070', size: 1.5 }); } texts.push({ x: e.x, y: e.y - 8, s: '-' + e.n, t: 0, life: 50, c: '#ff7070' }); break;
      case 'place': pops.set(e.uid, { t: 0, kind: 'place' }); P({ ring: true, x: e.x, y: e.y + 4, size: 3, grow: 1.2, life: 14, color: 'rgba(255,255,255,0.7)' }); for (let i = 0; i < 10; i++) P({ x: e.x + (Math.random() - 0.5) * 12, y: e.y + 6, vx: (Math.random() - 0.5) * 1.2, vy: -Math.random() * 0.8, life: 20, color: '#c8b088' }); break;
      case 'vet': for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; P({ x: e.x, y: e.y, vx: Math.cos(a) * 1.4, vy: Math.sin(a) * 1.4 - 0.4, life: 34, color: e.rank === 2 ? '#ffd040' : '#e8eef8', size: 1.5, add: true }); } texts.push({ x: e.x, y: e.y - 14, s: e.rank === 2 ? '達人！' : '名人！', t: 0, life: 80, c: e.rank === 2 ? '#ffd040' : '#ffffff', big: true }); break;
      case 'upgrade': pops.set(e.uid, { t: 0, kind: 'up' }); for (let i = 0; i < 14; i++) P({ x: e.x + (Math.random() - 0.5) * 12, y: e.y + 6, vx: 0, vy: -0.6 - Math.random(), life: 30, color: '#fff4a0', size: 1 }); if (e.lv >= 3) for (let i = 0; i < 18; i++) { const a = i / 18 * 6.28; P({ x: e.x, y: e.y + 2, vx: Math.cos(a) * 1.4, vy: Math.sin(a) * 0.7 - 0.3, life: 34, color: i % 2 ? '#ffd040' : '#fff8d0', size: 1.5 }); } break;
      case 'sell': for (let i = 0; i < 10; i++) P({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, life: 20, color: '#9fe0ff' }); break;
    }
  }
  function tick(s) {
    frame++;
    for (const q of parts) { q.t++; q.x += q.vx; q.y += q.vy; q.vy += q.g; q.vx *= 0.94; q.vy *= q.g ? 1 : 0.94; }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t >= parts[i].life) parts.splice(i, 1);
    for (const l of lines) l.t++;
    for (let i = lines.length - 1; i >= 0; i--) if (lines[i].t >= lines[i].life) lines.splice(i, 1);
    for (const x of texts) x.t++;
    if (winT) { winT++; for (const b of blooms) b.t++; }
    for (const [k, v] of pops) if (++v.t > 24) pops.delete(k);
    for (let i = texts.length - 1; i >= 0; i--) if (texts[i].t >= texts[i].life) texts.splice(i, 1);
    if (goalShake > 0) goalShake--;
    if (shake > 0) shake--;
    if (rainFlash > 0) rainFlash--;
    if (sunFlash > 0) sunFlash--;
    if (s && s.sunT > 0 && frame % 3 === 0 && s.towers.length) { const t = s.towers[(frame / 3 | 0) % s.towers.length]; P({ x: t.x + (Math.random() - 0.5) * 14, y: t.y - 4, vx: 0, vy: -0.5, life: 30, color: 'rgba(255,220,120,0.9)', size: 1.5, add: true }); }
    for (const c of clouds) { c.x += c.v; if (c.x > 480) { c.x = -c.w * 2; c.y = 20 + Math.random() * 220; } }
    if (s && s.rainT > 0 && parts.length < 400) for (let i = 0; i < 3; i++) P({ x: Math.random() * 416, y: OY, vx: -0.6, vy: 5.5, life: 50, color: 'rgba(190,215,255,0.55)', size: 1, rain: true });
    // 天気
    if (s && parts.length < 260) {
      const theme = s.st.theme;
      if (theme === 'ajisai' && frame % 3 === 0) P({ x: Math.random() * 416, y: OY, vx: -0.25, vy: 3.2, life: 75, color: 'rgba(200,215,255,0.35)', size: 1, rain: true });
      if (theme === 'ajisai' && frame % 20 === 0) { const rx = Math.random() * 416, ry = OY + Math.random() * 256; P({ ring: true, x: rx, y: ry, size: 1, grow: 0.25, life: 26, color: 'rgba(210,225,255,0.4)' }); }
      if (theme === 'rain' && frame % 2 === 0) P({ x: Math.random() * 416, y: OY, vx: -0.4, vy: 4, life: 60, color: 'rgba(200,220,255,0.45)', size: 1, rain: true });
      if (theme === 'storm' && frame % 3 === 0) P({ x: Math.random() * 300 + 140, y: OY + Math.random() * 256, vx: -2.2, vy: 0.4, life: 80, color: 'rgba(120,150,80,0.7)', size: 2, leaf: true });
      if (theme === 'autumn' && frame % 5 === 0) P({ x: Math.random() * 440, y: OY, vx: -0.5 + Math.random() * 0.3, vy: 0.45 + Math.random() * 0.3, life: 460, color: ['#e0502a', '#f08a30', '#d83a28', '#f0b040'][Math.floor(Math.random() * 4)], size: 2, leaf: true });
      if (theme === 'frost' && frame % 4 === 0) P({ x: Math.random() * 440, y: OY, vx: -0.3 + Math.random() * 0.2, vy: 0.5 + Math.random() * 0.3, life: 420, color: 'rgba(250,252,255,0.9)', size: Math.random() < 0.3 ? 2 : 1 });
      if (theme === 'night' && frame % 18 === 0) P({ x: Math.random() * 416, y: OY + Math.random() * 256, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3, life: 200, color: '#e8ff90', size: 1, glow: true });
    }
  }

  // ---------- 描画 ----------
  function draw(s, ui = {}) {
    if (bgFor !== s) { bg = makeBg(s); bgFor = s; parts.length = 0; lines.length = 0; texts.length = 0; winT = 0; blooms = []; }
    if (s.over === 'win' && !winT) startWin(s);
    ctx.save();
    if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * shake * 0.5), Math.round((Math.random() - 0.5) * shake * 0.5));
    ctx.drawImage(bg, 0, 0);
    drawGrass(s);
    // 日だまり
    for (const q of s.sun || []) {
      const x = OX + q.c * T + T / 2, y = OY + q.r * T + T / 2, k = 0.5 + 0.5 * Math.sin(frame * 0.05 + q.c);
      const gr = ctx.createRadialGradient(x, y, 1, x, y, T * 0.9); gr.addColorStop(0, `rgba(255,240,160,${0.42 + 0.15 * k})`); gr.addColorStop(1, 'rgba(255,230,140,0)');
      ctx.fillStyle = gr; ctx.fillRect(x - T, y - T, T * 2, T * 2);
      // 光の柱と、マスのふち
      const bm = ctx.createLinearGradient(0, y - 34, 0, y + T / 2); bm.addColorStop(0, 'rgba(255,245,190,0)'); bm.addColorStop(1, `rgba(255,245,190,${0.22 + 0.1 * k})`);
      ctx.fillStyle = bm; ctx.beginPath(); ctx.moveTo(x - 4, y - 34); ctx.lineTo(x + 6, y - 34); ctx.lineTo(x + T / 2, y + T / 2); ctx.lineTo(x - T / 2, y + T / 2); ctx.fill();
      ctx.fillStyle = `rgba(255,235,130,${0.22 + 0.12 * k})`; ctx.fillRect(x - T / 2, y - T / 2, T, T);
      ctx.strokeStyle = 'rgba(255,240,150,0.9)'; ctx.setLineDash([3, 2]); ctx.strokeRect(x - T / 2 + 0.5, y - T / 2 + 0.5, T - 1, T - 1); ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(255,245,190,${0.35 + 0.3 * k})`; ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) { const a = frame * 0.01 + i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); ctx.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); ctx.stroke(); }
      if (s.grid[q.r][q.c] === 0) { ctx.fillStyle = 'rgba(255,250,210,0.8)'; ctx.fillRect(x - 1, y - 1, 2, 2); }
    }
    drawGoal(s);
    // 毒の霧（キノコのまわり）
    for (const t of s.towers) if (t.id === 'mush' && t.cd > TOWERS.mush.rate * 0.5) { const S = stats(t); ctx.fillStyle = `rgba(170,100,220,${0.12 * (t.cd / TOWERS.mush.rate)})`; ctx.beginPath(); ctx.arc(t.x, t.y, S.range, 0, 6.28); ctx.fill(); }
    // 選んでいる番人の届く範囲
    const sel = ui.selected;
    if (sel) ring(sel.x, sel.y, stats(sel).range, 'rgba(255,255,255,0.18)', 'rgba(255,255,255,0.7)');
    if (ui.hover && ui.build) {
      const { c, r, ok } = ui.hover, p = tileCenter(c, r);
      ring(p.x, p.y, TOWERS[ui.build].range, ok ? 'rgba(160,255,160,0.16)' : 'rgba(255,120,120,0.14)', ok ? 'rgba(200,255,200,0.7)' : 'rgba(255,140,140,0.6)');
      ctx.fillStyle = ok ? 'rgba(200,255,200,0.35)' : 'rgba(255,90,90,0.35)'; ctx.fillRect(OX + c * T, OY + r * T, T, T);
      if (ok) { ctx.globalAlpha = 0.6; drawTower(ctx, { id: ui.build, x: p.x, y: p.y, lv: 1, ang: -1.57, anim: 0 }, frame); ctx.globalAlpha = 1; }
    } else if (ui.hover) { ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.strokeRect(OX + ui.hover.c * T + 0.5, OY + ui.hover.r * T + 0.5, T - 1, T - 1); }
    // 地面の虫 → 番人 → 飛ぶ虫
    const ground = s.enemies.filter(e => !e.fly), air = s.enemies.filter(e => e.fly);
    for (const e of ground) drawEnemy(e);
    // となり効果の結び目
    for (const t of s.towers) for (const b of t.buddy || []) for (const o of s.towers) if (o.id === b.need && Math.abs(o.c - t.c) <= 1 && Math.abs(o.r - t.r) <= 1) {
      const k = 0.55 + 0.25 * Math.sin(frame * 0.08 + t.uid);
      ctx.strokeStyle = `rgba(255,240,150,${k})`; ctx.lineWidth = 1; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(t.x, t.y + 3); ctx.lineTo(o.x, o.y + 3); ctx.stroke(); ctx.setLineDash([]);
      const mx = (t.x + o.x) / 2, my = (t.y + o.y) / 2 + 3; ctx.fillStyle = `rgba(255,240,150,${Math.min(1, k + 0.3)})`; ctx.fillRect(mx - 1.5, my - 1.5, 3, 3);
    }
    // お祝いの花（菜園に近い所から順に咲く）
    for (const b of blooms) {
      if (b.t < 0) continue;
      const k = Math.min(1, b.t / 12), sz = 1 + k * 2.2;
      ctx.fillStyle = '#3c7a2a'; ctx.fillRect(b.x, b.y, 1, 3);
      ctx.fillStyle = b.col; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + b.rot; ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * sz, b.y + Math.sin(a) * sz, sz * 0.75, 0, 6.28); ctx.fill(); }
      ctx.fillStyle = '#ffe070'; ctx.fillRect(b.x - 0.5, b.y - 0.5, 1.5, 1.5);
    }
    // カメムシの雲: 黄緑のもやが渦を巻き、消えかけると薄くなる
    for (const k of s.stinks || []) {
      const a = Math.min(1, k.t / 40) * Math.min(1, (240 - k.t) / 10 + 0.2);
      for (let i = 0; i < 7; i++) { const q = i / 7 * 6.28 + frame * 0.02 * (i % 2 ? 1 : -1), rr = 10 + (i % 3) * 7 + Math.sin(frame * 0.05 + i) * 3; ctx.fillStyle = `rgba(${200 + i * 6},${200 + i * 4},110,${0.24 * a})`; ctx.beginPath(); ctx.arc(k.x + Math.cos(q) * rr, k.y + Math.sin(q) * rr * 0.7, 9 + (i % 3) * 2, 0, 6.28); ctx.fill(); }
      ctx.strokeStyle = `rgba(240,230,120,${0.55 * a})`; ctx.setLineDash([3, 3]); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(k.x, k.y, 30, 0, 6.28); ctx.stroke(); ctx.setLineDash([]);
    }
    const tw = [...s.towers].sort((a, b) => a.y - b.y);
    for (const t of tw) {
      if (winT) { const ph = winT - (t.uid % 7) * 4, jump = ph > 0 && ph < 90 ? Math.abs(Math.sin(ph * 0.16)) * 4 * (1 - ph / 90) : 0; ctx.save(); ctx.translate(0, -jump); drawTower(ctx, t, frame, t === sel); ctx.restore(); }
      else {
        const pp = pops.get(t.uid);
        if (pp) {
          // 置いたとき: 上から落ちてきて、つぶれて、伸びて、落ち着く。強くしたとき: 少し伸び上がる
          const k = pp.t / 24;
          let sx = 1, sy = 1, dy = 0;
          if (pp.kind === 'place') {
            if (pp.t < 6) { dy = -(1 - pp.t / 6) * 14; sy = 1.15; sx = 0.88; }
            else { const q = (pp.t - 6) / 18, w = Math.sin(q * Math.PI * 2.2) * (1 - q); sx = 1 + w * 0.28; sy = 1 - w * 0.28; }
          } else { const w = Math.sin(k * Math.PI * 2) * (1 - k); sx = 1 - w * 0.18; sy = 1 + w * 0.22; }
          ctx.save(); ctx.translate(t.x, t.y + 8 + dy); ctx.scale(sx, sy); ctx.translate(-t.x, -(t.y + 8)); drawTower(ctx, t, frame, t === sel); ctx.restore();
        } else drawTower(ctx, t, frame, t === sel);
        if (t.stunk) { ctx.fillStyle = 'rgba(190,220,100,0.8)'; ctx.font = '7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('〰', t.x + Math.sin(frame * 0.1) * 2, t.y - 12); }
      }
    }
    if (s.shishi) { // ししおどし: 水がたまると傾いて、カコン
      const sh = s.shishi, x = Math.round(sh.x), y = Math.round(sh.y), fill = sh.t / SHISHI_T;
      const tilt = fill > 0.9 ? (fill - 0.9) / 0.1 * 0.55 : sh.t < 18 ? 0.55 * (1 - sh.t / 18) : 0;
      ctx.strokeStyle = `rgba(200,230,255,${0.12 + fill * 0.18})`; ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, SHISHI_R, 0, 6.28); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(x, y + 6, 9, 3, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#7a8a8a'; ctx.beginPath(); ctx.ellipse(x + 4, y + 4, 6, 3.5, 0, 0, 6.28); ctx.fill(); // 受け石
      ctx.fillStyle = '#4a6a8a'; ctx.beginPath(); ctx.ellipse(x + 4, y + 3.5, 4, 2, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#6a5a3a'; ctx.fillRect(x - 3, y - 2, 2, 8); ctx.fillRect(x + 1, y - 2, 2, 8); // 支え
      ctx.save(); ctx.translate(x, y - 1); ctx.rotate(-0.35 + tilt);
      ctx.fillStyle = '#8ab04a'; ctx.fillRect(-9, -2, 16, 4); ctx.fillStyle = '#6a9038'; ctx.fillRect(-9, -2, 16, 1); ctx.fillRect(-2, -2, 1, 4);
      ctx.fillStyle = '#b8d880'; ctx.fillRect(6, -2, 1, 4);
      ctx.restore();
      if (s.wave > 0 && frame % 6 < 3 && fill < 0.9) { ctx.fillStyle = 'rgba(160,210,255,0.8)'; ctx.fillRect(x - 11, y - 8 + (frame % 6), 1, 2); }
      ctx.fillStyle = '#6a9038'; ctx.fillRect(x - 13, y - 11, 5, 2); // かけい（水の出口）
    }
    for (const e of air) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 9, e.r, e.r * 0.4, 0, 0, 6.28); ctx.fill(); }
    for (const e of air) drawEnemy(e);
    for (const q of s.shots) drawBee(q.x, q.y);
    // 落ちた露の玉: 弾んで落ちて、ゆらゆら光る。消える前は点滅
    for (const d of s.drops || []) {
      if (d.t > 400 && (d.t >> 3) % 2) continue;
      const hop = d.t < 20 ? Math.abs(Math.sin(d.t / 20 * Math.PI)) * 10 : Math.sin(frame * 0.08 + d.x) * 1.2, big = d.v >= 20, r = big ? 7 : 5.5;
      const x = d.x, y = d.y - 4 - hop;
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(x, d.y + 3, r * 0.9, r * 0.35, 0, 0, 6.28); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(120,200,255,0.25)'; ctx.beginPath(); ctx.arc(x, y, r + 4 + Math.sin(frame * 0.15) * 1.5, 0, 6.28); ctx.fill(); ctx.restore();
      ctx.fillStyle = big ? '#7ad0ff' : '#9adcff'; ctx.beginPath(); ctx.moveTo(x, y - r * 1.7); ctx.quadraticCurveTo(x + r * 1.1, y - r * 0.2, x, y + r); ctx.quadraticCurveTo(x - r * 1.1, y - r * 0.2, x, y - r * 1.7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(Math.round(x - r * 0.45), Math.round(y - r * 0.5), 2, 2);
    }
    // つぶて: 菜園から山なりに飛ぶ小石と、照準
    for (const q of s.pebs || []) {
      const k = q.t / PEB_FLY, x = q.x0 + (q.x - q.x0) * k, y = q.y0 + (q.y - q.y0) * k, h = Math.sin(k * Math.PI) * 26;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x, y + 3, 3, 1.5, 0, 0, 6.28); ctx.fill();
      for (let i = 1; i <= 3; i++) { const j = Math.max(0, k - i * 0.07); ctx.fillStyle = `rgba(255,250,220,${0.35 - i * 0.09})`; ctx.fillRect(q.x0 + (q.x - q.x0) * j - 1, q.y0 + (q.y - q.y0) * j - Math.sin(j * Math.PI) * 26 - 1, 2, 2); }
      ctx.fillStyle = '#6a675c'; ctx.beginPath(); ctx.arc(x, y - h, 3, 0, 6.28); ctx.fill(); ctx.fillStyle = '#c8c4b4'; ctx.fillRect(x - 2, y - h - 2, 2, 2);
    }
    if (ui.mouse && !s.over && !(ui.build && ui.hover && ui.hover.ok) && !(ui.hover && s.grid[ui.hover.r][ui.hover.c] === 3)) {
      const e = pebTarget(s, ui.mouse.x, ui.mouse.y);
      if (e) {
        const on = s.peb > 0, r = e.r + 5 + Math.sin(frame * 0.2) * 0.8; ctx.strokeStyle = on ? 'rgba(255,240,170,0.95)' : 'rgba(200,190,180,0.5)'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + frame * 0.02; ctx.beginPath(); ctx.arc(e.x, e.y, r, a + 0.3, a + 1.2); ctx.stroke(); }
      }
    }
    if (!s.over && !s.firstWait) for (let i = 0; i < PEB_MAX; i++) { // 手もちの小石（左下）
      const x = OX + 9 + i * 10, y = OY + ROWS * T - 7, have = i < s.peb;
      ctx.fillStyle = 'rgba(20,30,16,0.45)'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 6.28); ctx.fill();
      if (have) { ctx.fillStyle = '#8a8678'; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 6.28); ctx.fill(); ctx.fillStyle = '#d0ccbc'; ctx.fillRect(x - 2, y - 2, 2, 2); }
      else if (i === s.peb) { ctx.strokeStyle = '#d0ccbc'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 3.5, -1.57, -1.57 + 6.28 * s.pebT / PEB_CD); ctx.stroke(); }
    }
    for (const l of lines) drawLine(l);
    for (const q of parts) if (!q.glow) drawPart(q);
    // 雲の影
    if (!th.dark) for (const c of clouds) { ctx.fillStyle = 'rgba(20,40,30,0.09)'; ctx.beginPath(); ctx.ellipse(c.x, c.y, c.w, c.w * 0.4, 0, 0, 6.28); ctx.ellipse(c.x + c.w * 0.6, c.y + 6, c.w * 0.6, c.w * 0.3, 0, 0, 6.28); ctx.fill(); }
    if (s.sunT > 0 || sunFlash > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,200,90,${Math.min(0.16, (s.sunT > 0 ? 0.08 : 0) + sunFlash / 300)})`; ctx.fillRect(0, OY, 416, 256); ctx.restore(); }
    if (s.rainT > 0 || rainFlash > 0) { ctx.fillStyle = `rgba(40,60,100,${Math.min(0.22, (s.rainT > 0 ? 0.18 : 0) + rainFlash / 200)})`; ctx.fillRect(0, OY, 416, 256); }
    if (th.tint) { ctx.fillStyle = th.tint; ctx.fillRect(0, OY, 416, 256); }
    drawLight(s);
    for (const q of parts) if (q.glow) { ctx.fillStyle = `rgba(232,255,144,${0.5 + 0.5 * Math.sin(q.t * 0.1)})`; ctx.fillRect(q.x, q.y, 1, 1); }
    ctx.textAlign = 'center';
    for (const x of texts) { const a = 1 - x.t / x.life; ctx.globalAlpha = a; ctx.font = x.big ? 'bold 10px sans-serif' : 'bold 8px sans-serif'; ctx.fillStyle = '#000'; ctx.fillText(x.s, x.x + 1, x.y - x.t * 0.4 + 1); ctx.fillStyle = x.c; ctx.fillText(x.s, x.x, x.y - x.t * 0.4); }
    ctx.globalAlpha = 1;
    if (winT > 20) {
      const k = Math.min(1, (winT - 20) / 10), cx = OX + 208, cy = OY + 112;
      ctx.fillStyle = `rgba(20,40,16,${0.5 * k})`; ctx.fillRect(OX, cy - 18 * k, 416, 36 * k);
      ctx.fillStyle = `rgba(255,240,170,${0.8 * k})`; ctx.fillRect(OX, cy - 18 * k, 416, 1); ctx.fillRect(OX, cy + 18 * k - 1, 416, 1);
      if (k >= 1) {
        ctx.font = `bold ${Math.round(22 + Math.max(0, 6 - (winT - 30)) * 2)}px serif`;
        ctx.fillStyle = '#1a2a10'; ctx.fillText('守りきった！', cx + 2, cy + 9);
        ctx.fillStyle = '#fff0a0'; ctx.fillText('守りきった！', cx, cy + 7);
      }
    }
    ctx.restore();
  }
  function startWin(s) {
    winT = 1; blooms = [];
    const [gc, gr] = s.goal, gp = tileCenter(Math.min(COLS - 1, gc), Math.min(ROWS - 1, gr));
    const cols = ['#ff8aa8', '#ffffff', '#ffd860', '#c8a0ff', '#ff9a60', '#8ad0ff'];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (s.grid[r][c] !== 0 || hash(c, r, 777) > 0.42) continue;
      const p = tileCenter(c, r), x = p.x + (hash(c, r, 778) - 0.5) * 10, y = p.y + (hash(c, r, 779) - 0.5) * 10;
      blooms.push({ x: Math.round(x), y: Math.round(y), t: -Math.round(Math.hypot(x - gp.x, y - gp.y) * 0.22) - 10, col: cols[Math.floor(hash(c, r, 780) * cols.length)], rot: hash(c, r, 781) * 6 });
    }
    for (let i = 0; i < 30; i++) { const a = i / 30 * 6.28; P({ x: gp.x, y: gp.y, vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2, life: 40, color: i % 2 ? '#ffe070' : '#fff', size: 1.5 }); }
    P({ ring: true, x: gp.x, y: gp.y, size: 6, grow: 3, life: 30, color: '#fff4a0' });
  }
  // 草むら（風で揺れる）
  function drawGrass(s) {
    const t = frame * 0.05;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (s.grid[r][c] !== 0 || hash(c, r, 501) > 0.45) continue;
      const x = OX + c * T + 3 + Math.floor(hash(c, r, 502) * 10), y = OY + r * T + 6 + Math.floor(hash(c, r, 503) * 8);
      const sw = Math.round(Math.sin(t + x * 0.05 + y * 0.03) * 1.2);
      ctx.fillStyle = th.g3 === undefined ? '#5a9a40' : 'rgba(40,90,30,0.55)';
      ctx.fillRect(x, y, 1, 3); ctx.fillRect(x + 2 + sw, y - 1, 1, 4); ctx.fillRect(x + 4, y + 1, 1, 2);
      ctx.fillStyle = 'rgba(200,255,160,0.35)'; ctx.fillRect(x + 2 + sw, y - 1, 1, 1);
    }
  }
  function ring(x, y, r, fill, stroke) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28); ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }

  function drawVeg(k, x, y, sway) {
    if (k === 'c') { ctx.fillStyle = '#6ab048'; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 6.28); ctx.fill(); ctx.fillStyle = '#8ad060'; ctx.beginPath(); ctx.arc(x, y - 0.5, 2.6, 0, 6.28); ctx.fill(); ctx.fillStyle = '#c8f0a0'; ctx.fillRect(x - 1, y - 2, 2, 2); }
    else if (k === 't') { ctx.fillStyle = '#4a9a3a'; ctx.fillRect(x - 0.5 + sway, y - 6, 1, 4); ctx.fillStyle = '#e8402a'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.28); ctx.fill(); ctx.fillStyle = '#4a9a3a'; ctx.fillRect(x - 2, y - 3, 4, 1); ctx.fillStyle = '#ffa090'; ctx.fillRect(x - 1.5, y - 1.5, 1, 1); }
    else if (k === 'n') { ctx.fillStyle = '#5ab040'; for (let j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + j * 3 + sway, y - 6); ctx.lineTo(x + j * 3 + 1 + sway, y - 6); ctx.closePath(); ctx.fill(); } ctx.fillStyle = '#f08a30'; ctx.fillRect(x - 1.5, y - 1, 3, 3); }
    else { ctx.fillStyle = '#3a8a3a'; ctx.fillRect(x - 1, y - 4, 2, 2); ctx.fillStyle = '#6a3a8a'; ctx.beginPath(); ctx.ellipse(x, y, 2.3, 3.2, 0.3, 0, 6.28); ctx.fill(); ctx.fillStyle = '#a080c8'; ctx.fillRect(x - 1, y - 1, 1, 2); }
  }
  // 取られた野菜: 命が減って野菜がひとつ減ったら、その野菜が跳ね上がって回りながら飛んでいく
  const stolen = []; let keepSeen = { s: null, k: 0 };
  function drawStolen() {
    for (let i = stolen.length - 1; i >= 0; i--) {
      const q = stolen[i]; q.t++; q.x += q.vx; q.y += q.vy; q.vy += 0.09; q.a += q.va;
      if (q.t > 60) { stolen.splice(i, 1); continue; }
      ctx.save(); ctx.globalAlpha = Math.min(1, (60 - q.t) / 20); ctx.translate(q.x, q.y); ctx.rotate(q.a); drawVeg(q.k, 0, 0, 0); ctx.restore();
      if (q.t % 4 === 0) P({ x: q.x, y: q.y, vx: 0, vy: 0.2, life: 14, color: 'rgba(120,200,90,0.8)', size: 1.5 });
    }
    ctx.globalAlpha = 1;
  }
  function drawGoal(s) {
    const [c, r] = s.goal, p = tileCenter(Math.min(COLS - 1, c), Math.min(ROWS - 1, r));
    const sx = goalShake ? (Math.random() - 0.5) * 3 : 0;
    ctx.save(); ctx.translate(p.x + sx, p.y);
    // 木の枠と畝
    ctx.fillStyle = '#4a3018'; ctx.fillRect(-13, -11, 26, 23);
    ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-11, -9, 22, 19);
    ctx.fillStyle = '#7e5a34'; for (let i = 0; i < 3; i++) ctx.fillRect(-11, -7 + i * 6, 22, 2);
    ctx.fillStyle = '#8a6a40'; ctx.fillRect(-13, -11, 26, 2); ctx.fillRect(-13, 10, 26, 2);
    // 野菜8つ。命が減るほど食べられて、根元だけ残る（20 の命で8つ）
    const v = [[-7, -5, 'c'], [0, -6, 't'], [7, -5, 'n'], [-4, 0, 'e'], [4, 0, 'c'], [-7, 5, 't'], [0, 5, 'n'], [7, 5, 'e']];
    const keep = Math.ceil(Math.max(0, s.lives) / 20 * v.length), order = [3, 6, 1, 4, 7, 0, 5, 2];
    if (keepSeen.s !== s) keepSeen = { s, k: keep };
    else if (keep < keepSeen.k) {
      for (let j = keepSeen.k; j > keep; j--) { const i = order[v.length - j], [x, y, k] = v[i], side = x < 0 ? -1 : 1; stolen.push({ k, x: p.x + x, y: p.y + y, vx: side * (0.8 + Math.random() * 0.6), vy: -2.6 - Math.random() * 0.8, a: 0, va: side * (0.12 + Math.random() * 0.1), t: 0 }); }
      keepSeen.k = keep;
    } else if (keep > keepSeen.k) keepSeen.k = keep;
    const sway = Math.sin(frame * 0.05) * 0.6;
    v.forEach(([x, y, k], i) => {
      const alive = order.indexOf(i) >= v.length - keep;
      if (!alive) { ctx.fillStyle = '#5a8a3a'; ctx.fillRect(x - 1, y, 2, 2); ctx.fillStyle = '#4a3018'; ctx.fillRect(x - 2, y + 2, 4, 1); return; }
      drawVeg(k, x, y, sway);
    });
    // 立て札
    ctx.fillStyle = '#8a6a40'; ctx.fillRect(10, -18, 2, 8); ctx.fillStyle = '#e8d8b0'; ctx.fillRect(5, -21, 12, 5); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(7, -19, 8, 1);
    ctx.restore();
    // 命が減ったら赤く
    if (goalShake) { ctx.fillStyle = `rgba(255,60,60,${goalShake / 40})`; ctx.fillRect(p.x - 14, p.y - 12, 28, 25); }
    drawStolen();
  }

  function drawEnemy(e) {
    const X = e.x, Y = e.y, a = e.ang, f = frame + e.wob;
    if (e.segs) { // 大ムカデの体: 後ろの節から描く。足が波打つ。怒ると赤く
      for (let i = e.segs.length - 1; i >= 0; i--) {
        const q = e.segs[i], rr = 6.5 - i * 0.35, leg = Math.sin(f * (e.rage ? 0.5 : 0.3) + i * 1.1) * 2;
        ctx.save(); ctx.translate(Math.round(q.x), Math.round(q.y)); ctx.rotate(q.ang);
        ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(0, 3, rr, rr * 0.5, 0, 0, 6.28); ctx.fill();
        ctx.strokeStyle = e.flash > 0 ? '#fff' : '#e8a030'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(leg, -rr + 1); ctx.lineTo(leg - 1, -rr - 3); ctx.moveTo(-leg, rr - 1); ctx.lineTo(-leg - 1, rr + 3); ctx.stroke();
        ctx.fillStyle = e.flash > 0 ? '#fff' : e.rage ? (i % 2 ? '#a02018' : '#c03020') : (i % 2 ? '#4a2a1a' : '#5e3622'); ctx.beginPath(); ctx.ellipse(0, 0, 4.5, rr, 0, 0, 6.28); ctx.fill();
        ctx.fillStyle = 'rgba(255,220,160,0.25)'; ctx.fillRect(-1, -rr + 1.5, 2, rr * 2 - 3);
        ctx.restore();
      }
    }
    ctx.save(); ctx.translate(Math.round(X), Math.round(Y));
    const white = e.flash > 0;
    const C = c => (white ? '#fff' : c);
    if (!e.fly) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(0, e.r * 0.6, e.r, e.r * 0.45, 0, 0, 6.28); ctx.fill(); }
    ctx.rotate(a);
    if (e.under) { // 地中: 盛り上がった土が道を進む
      ctx.rotate(-a);
      ctx.fillStyle = '#7a5a3a'; ctx.beginPath(); ctx.ellipse(0, 1, 6, 3.5, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#9a7650'; ctx.fillRect(-3, -1, 2, 1); ctx.fillRect(1, -2, 2, 1);
      ctx.fillStyle = '#5a4028'; const k = Math.sin(f * 0.5) > 0 ? 1 : 0; ctx.fillRect(-6, 1 - k, 1, 1); ctx.fillRect(5, k, 1, 1);
      ctx.restore(); return;
    }
    switch (e.id) {
      case 'kame': { // カメムシ: 緑の盾形の背に黄色い点、細い触角
        ctx.fillStyle = C('#4a8a3a'); ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(1, -4.5); ctx.lineTo(-4, -3.5); ctx.lineTo(-5, 0); ctx.lineTo(-4, 3.5); ctx.lineTo(1, 4.5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = C('#6ab04a'); ctx.beginPath(); ctx.moveTo(2.5, 0); ctx.lineTo(0, -3); ctx.lineTo(-2.5, 0); ctx.lineTo(0, 3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e8d060'; ctx.fillRect(-3.5, -0.5, 1.2, 1.2); ctx.fillRect(0.5, -0.5, 1.2, 1.2);
        ctx.fillStyle = '#2a4a22'; ctx.beginPath(); ctx.arc(4.2, 0, 1.6, 0, 6.28); ctx.fill();
        ctx.strokeStyle = '#2a4a22'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(5, -1); ctx.lineTo(7.5, -3); ctx.moveTo(5, 1); ctx.lineTo(7.5, 3); ctx.stroke();
        if (frame % 50 < 20) { ctx.fillStyle = 'rgba(170,200,90,0.35)'; ctx.beginPath(); ctx.arc(-6, Math.sin(frame * 0.2), 1.6, 0, 6.28); ctx.fill(); }
        break;
      }
      case 'tento': { // テントウムシ: 赤い丸い背に黒い点。治す前は背中が緑に光る
        const glow = ((e.hT || 0) % 240) > 210;
        if (glow) { ctx.fillStyle = 'rgba(140,255,150,0.35)'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 6.28); ctx.fill(); }
        ctx.fillStyle = C('#d8302a'); ctx.beginPath(); ctx.arc(-0.5, 0, 4.6, 0, 6.28); ctx.fill();
        ctx.fillStyle = C('#ff6a50'); ctx.beginPath(); ctx.arc(-1.5, -1.2, 2, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#1a1a1a'; ctx.fillRect(-5, -0.5, 9, 1); // 背の筋
        ctx.fillRect(-3, -3, 1.5, 1.5); ctx.fillRect(-3, 2, 1.5, 1.5); ctx.fillRect(0, -3.5, 1.5, 1.5); ctx.fillRect(0, 2.5, 1.5, 1.5);
        ctx.beginPath(); ctx.arc(4, 0, 2.2, -1.6, 1.6); ctx.fill(); // 頭
        ctx.fillStyle = '#fff'; ctx.fillRect(4, -1.5, 1, 1); ctx.fillRect(4, 0.5, 1, 1);
        break;
      }
      case 'batta': { // バッタ: 細長い緑の体と大きな後ろあし。跳んでいる間は上に浮き、影だけ道に残る
        const air = e.fly, k = air ? ((e.jT % HOP_P) - (HOP_P - HOP_L)) / HOP_L : 0, h = air ? Math.sin(k * Math.PI) * 9 : 0;
        if (air) { ctx.rotate(-a); ctx.fillStyle = 'rgba(0,0,0,' + (0.22 - h * 0.012).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(0, 3, 5 - h * 0.2, 2.2, 0, 0, 6.28); ctx.fill(); ctx.translate(0, -h); ctx.rotate(a); }
        ctx.fillStyle = C('#6aa83a'); ctx.beginPath(); ctx.ellipse(0, 0, 6, 2.4, 0, 0, 6.28); ctx.fill();
        ctx.fillStyle = C('#88c450'); ctx.beginPath(); ctx.ellipse(4.5, 0, 2.4, 2.2, 0, 0, 6.28); ctx.fill();
        ctx.strokeStyle = C('#4a7a28'); ctx.lineWidth = 1.2; const sp = air ? 3 : 0;
        ctx.beginPath(); ctx.moveTo(-1, -2); ctx.lineTo(-4 - sp, -5); ctx.lineTo(-7 - sp, -2 - sp * 0.3); ctx.moveTo(-1, 2); ctx.lineTo(-4 - sp, 5); ctx.lineTo(-7 - sp, 2 + sp * 0.3); ctx.stroke();
        if (air) { ctx.fillStyle = 'rgba(200,240,170,0.55)'; ctx.beginPath(); ctx.ellipse(-1, -3, 4, 1.6, -0.3, 0, 6.28); ctx.ellipse(-1, 3, 4, 1.6, 0.3, 0, 6.28); ctx.fill(); }
        ctx.fillStyle = '#000'; ctx.fillRect(5, -1, 1, 1); ctx.strokeStyle = '#4a7a28'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(6, -1); ctx.lineTo(9, -3); ctx.moveTo(6, 1); ctx.lineTo(9, 3); ctx.stroke(); ctx.lineWidth = 1;
        break;
      }
      case 'kera': { // ケラ: 茶色い体と大きな前あし
        ctx.fillStyle = C('#8a5a32'); ctx.beginPath(); ctx.ellipse(-1, 0, 5.5, 3.2, 0, 0, 6.28); ctx.fill();
        ctx.fillStyle = C('#6a4024'); ctx.beginPath(); ctx.ellipse(3.5, 0, 2.6, 2.6, 0, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#4a2c18'; const l = Math.sin(f * 0.7) > 0 ? 1 : 0; ctx.fillRect(4, -4 + l, 3, 1.5); ctx.fillRect(4, 3 - l, 3, 1.5);
        ctx.fillRect(-3, -4 - l + 1, 1, 1); ctx.fillRect(-3, 3 + l - 1, 1, 1);
        ctx.fillStyle = '#000'; ctx.fillRect(5, -1, 1, 1); break;
      }
      case 'aphid': {
        ctx.fillStyle = C('#9ad050'); ctx.beginPath(); ctx.ellipse(0, 0, 4, 3, 0, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#5a8a2a'; const l = Math.sin(f * 0.6) > 0 ? 1 : 0; ctx.fillRect(-2, -4 + l, 1, 1); ctx.fillRect(1, -4 - l + 1, 1, 1); ctx.fillRect(-2, 3 - l, 1, 1); ctx.fillRect(1, 3 + l - 1, 1, 1);
        ctx.fillStyle = '#000'; ctx.fillRect(3, -1, 1, 1); break;
      }
      case 'ant': {
        ctx.fillStyle = C('#3a2626'); ctx.beginPath(); ctx.arc(-3, 0, 2.6, 0, 6.28); ctx.arc(0.5, 0, 1.6, 0, 6.28); ctx.arc(3.5, 0, 2, 0, 6.28); ctx.fill();
        ctx.strokeStyle = '#3a2626'; ctx.lineWidth = 0.8; const l = Math.sin(f * 0.8) * 1.5;
        ctx.beginPath(); for (const lx of [-1, 1, 2.5]) { ctx.moveTo(lx, 0); ctx.lineTo(lx + l, -3.5); ctx.moveTo(lx, 0); ctx.lineTo(lx - l, 3.5); } ctx.stroke(); break;
      }
      case 'snail': {
        const st = Math.sin(f * 0.1) * 0.6;
        ctx.fillStyle = C('#d8c090'); ctx.beginPath(); ctx.ellipse(1 + st, 1, 7, 2.5, 0, 0, 6.28); ctx.fill();
        ctx.fillRect(6, -3, 1, 3); ctx.fillRect(4, -3, 1, 3);
        ctx.fillStyle = C('#b06a3a'); ctx.beginPath(); ctx.arc(-1, -1, 5, 0, 6.28); ctx.fill();
        ctx.strokeStyle = '#e8b080'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(-1, -1, 3, 0, 4.5); ctx.stroke(); ctx.beginPath(); ctx.arc(-1, -1, 1.3, 0, 4); ctx.stroke(); break;
      }
      case 'cater': {
        for (let i = 0; i < 5; i++) { const y = Math.sin(f * 0.25 - i * 0.9) * 1.2; ctx.fillStyle = C(i % 2 ? '#7ab838' : '#8ac848'); ctx.beginPath(); ctx.arc(-6 + i * 3, y, 2.8, 0, 6.28); ctx.fill(); }
        ctx.fillStyle = '#000'; ctx.fillRect(7, -1, 1, 1); ctx.fillStyle = '#ffd040'; ctx.fillRect(-3, -1, 1, 1); ctx.fillRect(3, -1, 1, 1); break;
      }
      case 'moth': {
        const w = Math.abs(Math.sin(f * 0.4)) * 5 + 1;
        ctx.fillStyle = C('#d8c8a0'); ctx.beginPath(); ctx.ellipse(-1, -w * 0.5 - 1, 3, w * 0.7, -0.3, 0, 6.28); ctx.ellipse(-1, w * 0.5 + 1, 3, w * 0.7, 0.3, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#8a7050'; ctx.beginPath(); ctx.arc(-1, -w * 0.5 - 1, 1, 0, 6.28); ctx.arc(-1, w * 0.5 + 1, 1, 0, 6.28); ctx.fill();
        ctx.fillStyle = C('#6a5038'); ctx.fillRect(-4, -1, 8, 2); break;
      }
      case 'hachi': {
        const w = Math.abs(Math.sin(f * 0.7)) * 4 + 1;
        ctx.fillStyle = 'rgba(230,240,255,0.7)'; ctx.beginPath(); ctx.ellipse(-1, -w * 0.5 - 1, 2.5, w * 0.6, -0.4, 0, 6.28); ctx.ellipse(-1, w * 0.5 + 1, 2.5, w * 0.6, 0.4, 0, 6.28); ctx.fill();
        ctx.fillStyle = C('#f0c030'); ctx.beginPath(); ctx.ellipse(0, 0, 4.5, 2.6, 0, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#2a2010'; ctx.fillRect(-2, -2.5, 1.2, 5); ctx.fillRect(0.5, -2.5, 1.2, 5); ctx.fillRect(3, -1, 2, 2); ctx.fillRect(-6, -0.5, 1.5, 1); break;
      }
      case 'queen': {
        const w = Math.abs(Math.sin(f * 0.45)) * 7 + 2;
        ctx.fillStyle = 'rgba(230,240,255,0.65)'; ctx.beginPath(); ctx.ellipse(-2, -w * 0.6 - 3, 5, w, -0.4, 0, 6.28); ctx.ellipse(-2, w * 0.6 + 3, 5, w, 0.4, 0, 6.28); ctx.fill();
        ctx.fillStyle = C('#e8a828'); ctx.beginPath(); ctx.ellipse(-3, 0, 9, 5.5, 0, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#2a1a08'; for (const x of [-8, -4, 0]) ctx.fillRect(x, -5, 2, 10);
        ctx.fillStyle = C('#f0c040'); ctx.beginPath(); ctx.arc(7, 0, 4, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#2a1a08'; ctx.fillRect(8, -2, 2, 1.5); ctx.fillRect(8, 0.5, 2, 1.5); ctx.fillRect(-14, -0.7, 3, 1.4);
        ctx.fillStyle = '#ffe070'; ctx.fillRect(4, -8, 6, 2); ctx.fillRect(4, -10, 1, 2); ctx.fillRect(6.5, -11, 1, 3); ctx.fillRect(9, -10, 1, 2); break;
      }
      case 'gold': {
        const w = Math.abs(Math.sin(f * 0.5)) * 6 + 1.5;
        ctx.fillStyle = 'rgba(255,220,90,0.35)'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.28); ctx.fill();
        ctx.fillStyle = C('#ffd040'); ctx.beginPath(); ctx.ellipse(-1, -w * 0.55 - 1, 3.6, w * 0.75, -0.3, 0, 6.28); ctx.ellipse(-1, w * 0.55 + 1, 3.6, w * 0.75, 0.3, 0, 6.28); ctx.fill();
        ctx.fillStyle = C('#ff9a20'); ctx.beginPath(); ctx.arc(-1, -w * 0.55 - 1, 1.3, 0, 6.28); ctx.arc(-1, w * 0.55 + 1, 1.3, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#5a3a10'; ctx.fillRect(-4, -0.8, 8, 1.6);
        if (frame % 4 === 0) P({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 0.4, vy: 0.3, life: 26, color: '#ffe070', size: 1 });
        break;
      }
      case 'pill': {
        if (e.curl > 0) {
          const rr = 5.5, rot = f * 0.35;
          ctx.fillStyle = C('#5a5a66'); ctx.beginPath(); ctx.arc(0, 0, rr, 0, 6.28); ctx.fill();
          ctx.strokeStyle = '#34343c'; ctx.lineWidth = 1;
          for (let i = 0; i < 4; i++) { const a = rot + i * 0.785; ctx.beginPath(); ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); ctx.lineTo(-Math.cos(a) * rr, -Math.sin(a) * rr); ctx.stroke(); }
          ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(-3, -4, 3, 1.5);
        } else {
          ctx.fillStyle = C('#62626e'); ctx.beginPath(); ctx.ellipse(0, 0, 7, 4.5, 0, 0, 6.28); ctx.fill();
          ctx.fillStyle = '#3a3a44'; for (let i = -2; i <= 2; i++) ctx.fillRect(i * 2.6 - 0.4, -4.2, 0.8, 8.4);
          ctx.fillStyle = '#2a2a30'; ctx.fillRect(6, -2, 3, 0.8); ctx.fillRect(6, 1.2, 3, 0.8);
          const lg = Math.sin(f * 0.4) > 0 ? 1 : -1; ctx.fillRect(-4, -5.5 + lg * 0.4, 8, 0.7); ctx.fillRect(-4, 4.8 - lg * 0.4, 8, 0.7);
          ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(-3, -3, 5, 1);
        }
        break;
      }
      case 'beetle': {
        ctx.fillStyle = C('#3a2414'); ctx.beginPath(); ctx.ellipse(-1, 0, 7, 5.5, 0, 0, 6.28); ctx.fill();
        ctx.fillStyle = C('#5a3820'); ctx.beginPath(); ctx.ellipse(4, 0, 3, 3.5, 0, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#2a1a10'; ctx.fillRect(6, -0.5, 5, 1); ctx.fillRect(10, -2, 1, 2);
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-4, -3, 4, 1);
        ctx.fillStyle = '#2a1a10'; ctx.fillRect(-1, -5.5, 0.6, 11); break;
      }
      case 'mukade': { // 大ムカデの頭: 赤い頭に大きな顎と長い触角
        const jaw = Math.sin(f * (e.rage ? 0.4 : 0.15)) * 0.35;
        ctx.strokeStyle = C('#e8a030'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(5, -3); ctx.quadraticCurveTo(12, -9, 16, -6 + Math.sin(f * 0.2)); ctx.moveTo(5, 3); ctx.quadraticCurveTo(12, 9, 16, 6 - Math.sin(f * 0.2)); ctx.stroke();
        ctx.fillStyle = C(e.rage ? '#e03020' : '#c04020'); ctx.beginPath(); ctx.ellipse(1, 0, 8, 7.5, 0, 0, 6.28); ctx.fill();
        ctx.fillStyle = C('#ffd040'); ctx.save(); ctx.translate(7, -2.5); ctx.rotate(-jaw); ctx.fillRect(0, -1, 6, 2); ctx.restore(); ctx.save(); ctx.translate(7, 2.5); ctx.rotate(jaw); ctx.fillRect(0, -1, 6, 2); ctx.restore();
        ctx.fillStyle = '#1a0a08'; ctx.fillRect(3, -4, 2, 2); ctx.fillRect(3, 2, 2, 2);
        if (e.rage) { ctx.fillStyle = '#ffe070'; ctx.fillRect(3, -4, 1, 1); ctx.fillRect(3, 2, 1, 1); }
        ctx.fillStyle = '#ffd040'; ctx.fillRect(-4, -10, 6, 2); ctx.fillRect(-4, -12, 1, 2); ctx.fillRect(-2, -13, 1, 3); ctx.fillRect(1, -12, 1, 2); break;
      }
      case 'slug': {
        const st = Math.sin(f * 0.08) * 1.5;
        ctx.fillStyle = C('#a88a64'); ctx.beginPath(); ctx.ellipse(st, 0, 13, 7, 0, 0, 6.28); ctx.fill();
        ctx.fillStyle = C('#c0a47c'); ctx.beginPath(); ctx.ellipse(st + 2, -2, 8, 3, 0, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#6a5030'; ctx.fillRect(11, -6, 1, 5); ctx.fillRect(9, -7, 1, 6);
        ctx.fillStyle = '#000'; ctx.fillRect(11, -7, 2, 2); ctx.fillRect(9, -8, 2, 2);
        ctx.fillStyle = '#ffd040'; ctx.fillRect(-4, -9, 6, 2); ctx.fillRect(-4, -11, 1, 2); ctx.fillRect(-2, -12, 1, 3); ctx.fillRect(1, -11, 1, 2); break;
      }
      case 'crow': {
        const w = Math.sin(f * 0.2) * 9;
        ctx.fillStyle = C('#22222a'); ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(-4, -4 - Math.abs(w) - 4); ctx.lineTo(-8, -2); ctx.fill(); ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(-4, 4 + Math.abs(w) + 4); ctx.lineTo(-8, 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, 0, 9, 4.5, 0, 0, 6.28); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-14, -4); ctx.lineTo(-14, 4); ctx.fill();
        ctx.fillStyle = C('#2c2c36'); ctx.beginPath(); ctx.arc(8, 0, 3.5, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#d8b040'; ctx.beginPath(); ctx.moveTo(11, -1); ctx.lineTo(15, 0); ctx.lineTo(11, 1); ctx.fill();
        ctx.fillStyle = '#ff5050'; ctx.fillRect(9, -2, 1, 1); ctx.fillRect(9, 1, 1, 1); break;
      }
    }
    ctx.restore();
    if (e.web > 0) { // 糸がからまっている
      ctx.strokeStyle = 'rgba(235,235,250,0.75)'; ctx.lineWidth = 1; const rr = (e.r || 5) + 2;
      ctx.beginPath(); ctx.arc(X, Y - 1, rr, 0, 6.28); ctx.moveTo(X - rr, Y - 1); ctx.lineTo(X + rr, Y - 1); ctx.moveTo(X, Y - 1 - rr); ctx.lineTo(X, Y - 1 + rr); ctx.moveTo(X - rr * 0.7, Y - 1 - rr * 0.7); ctx.lineTo(X + rr * 0.7, Y - 1 + rr * 0.7); ctx.stroke();
    }
    if (e.poison > 0 && frame % 10 === 0) P({ x: X + (Math.random() - 0.5) * 6, y: Y - 2, vy: -0.4, life: 16, color: 'rgba(200,120,240,0.8)', size: 1 });
    if (e.slowNow > 0 && frame % 14 === 0) P({ x: X + (Math.random() - 0.5) * 6, y: Y + 2, vy: 0.1, life: 14, color: '#e8d090', size: 1 });
    if (e.hp < e.maxHp) {
      const w = e.boss ? 24 : 10, y = Y - e.r - (e.fly ? 10 : 5);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(X - w / 2, y, w, 2);
      ctx.fillStyle = e.boss ? '#ff6040' : '#7ae050'; ctx.fillRect(X - w / 2, y, Math.max(0, w * e.hp / e.maxHp), 2);
    }
  }

  function drawBee(x, y) {
    const w = frame % 4 < 2 ? 2 : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x - 2, y - 2 - w, 2, w); ctx.fillRect(x, y - 2 - w, 2, w);
    ctx.fillStyle = '#ffcc30'; ctx.fillRect(x - 2, y - 1, 4, 3); ctx.fillStyle = '#2a2010'; ctx.fillRect(x - 1, y - 1, 1, 3);
  }
  function drawLine(l) {
    const k = 1 - l.t / l.life;
    if (l.kind === 'slash') { const k = 1 - l.t / l.life; ctx.strokeStyle = `rgba(230,255,200,${0.85 * k})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(l.x, l.y, l.r * (0.7 + 0.3 * (1 - k)), l.ang - 1.1, l.ang + 1.1); ctx.stroke(); ctx.lineWidth = 1; return; }
    if (l.kind === 'web') {
      const ext = Math.min(1, l.t / 4), x2 = l.x + (l.x2 - l.x) * ext, y2 = l.y + (l.y2 - l.y) * ext, a = 1 - l.t / l.life;
      ctx.strokeStyle = `rgba(240,240,255,${0.9 * a})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(x2, y2); ctx.stroke();
      if (ext >= 1) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const q = i * 1.047; ctx.moveTo(x2, y2); ctx.lineTo(x2 + Math.cos(q) * 6, y2 + Math.sin(q) * 6); } ctx.stroke(); }
    }
    if (l.kind === 'tongue') {
      const ext = l.t < 3 ? l.t / 3 : 1 - (l.t - 3) / (l.life - 3);
      const x2 = l.x + (l.x2 - l.x) * ext, y2 = l.y + (l.y2 - l.y) * ext;
      ctx.strokeStyle = '#ff7a9a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.fillStyle = '#ff9ab0'; ctx.beginPath(); ctx.arc(x2, y2, 1.8, 0, 6.28); ctx.fill();
    } else {
      ctx.globalAlpha = k; ctx.strokeStyle = '#ffe860'; ctx.lineWidth = l.w + 1; ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(l.x2, l.y2); ctx.stroke();
      ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = Math.max(1, l.w - 1); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  function drawPart(q) {
    const a = 1 - q.t / q.life;
    if (q.ring) { ctx.globalAlpha = a; ctx.strokeStyle = q.color; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(q.x, q.y, q.size + q.t * (q.grow || 1), 0, 6.28); ctx.stroke(); ctx.globalAlpha = 1; return; }
    if (q.rain) { ctx.fillStyle = q.color; ctx.fillRect(q.x, q.y, 1, 3); return; }
    ctx.globalAlpha = q.leaf ? 0.9 : a; ctx.fillStyle = q.color; ctx.fillRect(Math.round(q.x), Math.round(q.y), q.size, q.leaf ? 1 : q.size); ctx.globalAlpha = 1;
  }
  function drawLight(s) {
    if (!th.dark) return;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, VW, VH);
    lctx.fillStyle = `rgba(10,14,40,${th.dark})`; lctx.fillRect(0, OY, 416, 256);
    lctx.globalCompositeOperation = 'destination-out';
    const L = (x, y, r, a) => { const g = lctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = g; lctx.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const t of s.towers) L(t.x, t.y, t.id === 'lens' ? 44 : 30, 0.8);
    const [gc, gr] = s.goal, gp = tileCenter(Math.min(COLS - 1, gc), Math.min(ROWS - 1, gr)); L(gp.x, gp.y, 36, 0.9);
    for (const l of lines) if (l.kind === 'beam') L(l.x2, l.y2, 24, 0.8);
    ctx.drawImage(light, 0, 0);
  }

  return { draw, tick, onFx, resetBg: () => { bgFor = null; } };
}

// 番人の絵（ボタンの絵にも使う）
export function drawTower(ctx, t, frame, sel) {
  const X = Math.round(t.x), Y = Math.round(t.y), an = t.anim || 0;
  if (t.lv >= 3) { // いちばん上まで育てた番人: 足もとに金の輪、まわりに光の粒
    const pu = 0.5 + Math.sin(frame * 0.06 + t.uid) * 0.5;
    const gr = ctx.createRadialGradient(X, Y + 2, 2, X, Y + 2, 14); gr.addColorStop(0, 'rgba(255,220,110,' + (0.28 + pu * 0.14) + ')'); gr.addColorStop(1, 'rgba(255,220,110,0)');
    ctx.fillStyle = gr; ctx.fillRect(X - 14, Y - 12, 28, 28);
    ctx.strokeStyle = 'rgba(255,214,90,' + (0.55 + pu * 0.3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(X, Y + 5, 9, 3.2, 0, 0, 6.28); ctx.stroke();
    for (let i = 0; i < 3; i++) { const a = frame * 0.03 + i * 2.09 + t.uid, k = (frame * 0.5 + i * 13 + t.uid * 7) % 40; ctx.fillStyle = 'rgba(255,240,170,' + (1 - k / 40) + ')'; ctx.fillRect(Math.round(X + Math.cos(a) * 8), Math.round(Y + 3 - k * 0.45), 1, 1); }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(X, Y + 5, 7, 2.5, 0, 0, 6.28); ctx.fill();
  switch (t.id) {
    case 'kama': {
      const sw = an > 6 ? 1 : 0, a = t.ang || 0, fx = Math.cos(a), fy = Math.sin(a);
      ctx.fillStyle = '#5a9a2a'; ctx.beginPath(); ctx.ellipse(X, Y + 2, 3, 5, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#7ac040'; ctx.beginPath(); ctx.ellipse(X, Y - 2, 2.2, 3, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#8ad04a'; ctx.beginPath(); ctx.moveTo(X - 3.5, Y - 6); ctx.lineTo(X + 3.5, Y - 6); ctx.lineTo(X, Y - 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#203010'; ctx.fillRect(X - 3, Y - 6, 1.4, 1.4); ctx.fillRect(X + 1.6, Y - 6, 1.4, 1.4);
      ctx.strokeStyle = '#a8e060'; ctx.lineWidth = 1.3;
      for (const side of [-1, 1]) {
        const bx = X + side * 2, by = Y - 2, ex = bx + fx * (5 + sw * 3) + side * fy * 2, ey = by + fy * (5 + sw * 3) - side * fx * 2;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.lineTo(ex - fx * 3 + side * fy, ey - fy * 3 - side * fx); ctx.stroke();
      }
      if (t.lv >= 2) { ctx.fillStyle = '#e8402a'; ctx.fillRect(X - 2, Y + 1, 4, 1); }
      if (t.lv >= 3) { ctx.fillStyle = '#ffd040'; ctx.fillRect(X - 2, Y - 9, 4, 1.5); }
      break;
    }
    case 'frog': {
      const sq = an > 6 ? 1 : 0;
      ctx.fillStyle = '#4e9a3a'; ctx.beginPath(); ctx.ellipse(X, Y + 2 + sq, 6, 4.5 - sq, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#6ab04c'; ctx.beginPath(); ctx.ellipse(X, Y, 5, 4, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#e8f0c0'; ctx.beginPath(); ctx.ellipse(X, Y + 2, 3, 1.8, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#6ab04c'; ctx.beginPath(); ctx.arc(X - 3, Y - 4, 2.2, 0, 6.28); ctx.arc(X + 3, Y - 4, 2.2, 0, 6.28); ctx.fill();
      const ex = Math.cos(t.ang) * 0.8, ey = Math.sin(t.ang) * 0.8;
      ctx.fillStyle = '#fff'; ctx.fillRect(X - 4, Y - 5, 2, 2); ctx.fillRect(X + 2, Y - 5, 2, 2);
      ctx.fillStyle = '#000'; ctx.fillRect(Math.round(X - 3.5 + ex), Math.round(Y - 4.5 + ey), 1, 1); ctx.fillRect(Math.round(X + 2.5 + ex), Math.round(Y - 4.5 + ey), 1, 1);
      if (t.lv >= 2) { ctx.fillStyle = '#e8402a'; ctx.fillRect(X - 4, Y - 1, 8, 1); }
      if (t.lv >= 3) { ctx.fillStyle = '#ffd040'; ctx.fillRect(X - 2, Y - 8, 4, 2); ctx.fillRect(X - 2, Y - 9, 1, 1); ctx.fillRect(X + 1, Y - 9, 1, 1); }
      break;
    }
    case 'hive': {
      ctx.fillStyle = '#7a5a3a'; ctx.fillRect(X - 1, Y - 2, 2, 8); ctx.fillRect(X - 5, Y - 7, 10, 2);
      ctx.fillStyle = t.lv >= 3 ? '#ffb820' : '#e8a830'; ctx.beginPath(); ctx.ellipse(X, Y - 1, 5, 6, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#b87a20'; for (let i = -1; i <= 1; i++) ctx.fillRect(X - 5, Y - 1 + i * 3, 10, 1);
      ctx.fillStyle = '#3a2a10'; ctx.fillRect(X - 1, Y + 1, 2, 2);
      if (t.lv >= 2) { ctx.fillStyle = '#ffd040'; const a = frame * 0.1; ctx.fillRect(X + Math.cos(a) * 7, Y - 2 + Math.sin(a) * 4, 2, 2); }
      break;
    }
    case 'scare': {
      const sw = Math.sin(frame * 0.05) * (an ? 1 : 0.4);
      ctx.fillStyle = '#7a5a3a'; ctx.fillRect(X - 0.5, Y - 4, 2, 10);
      ctx.save(); ctx.translate(X, Y - 3); ctx.rotate(sw * 0.1);
      ctx.fillStyle = '#c89a5a'; ctx.fillRect(-7, 0, 14, 2);
      ctx.fillStyle = t.lv >= 2 ? '#5a7ac8' : '#c84a3a'; ctx.fillRect(-3, 0, 6, 6);
      ctx.fillStyle = '#e8d8a0'; ctx.beginPath(); ctx.arc(0, -3, 3, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#d8b050'; ctx.fillRect(-5, -6, 10, 2); ctx.fillRect(-3, -8, 6, 2);
      ctx.fillStyle = '#000'; ctx.fillRect(-2, -3, 1, 1); ctx.fillRect(1, -3, 1, 1);
      if (t.lv >= 3) { ctx.fillStyle = '#e8402a'; ctx.fillRect(-3, -7, 6, 1); }
      ctx.restore();
      break;
    }
    case 'mush': {
      const pf = an > 0 && (t.cd || 0) > TOWERS.mush.rate - 8 ? 1 : 0;
      ctx.fillStyle = '#f0e8d8'; ctx.fillRect(X - 2, Y - 1, 4, 6);
      ctx.fillStyle = t.lv >= 3 ? '#c050e0' : '#a050c0'; ctx.beginPath(); ctx.ellipse(X, Y - 2 - pf, 6 + pf, 4, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(X - 6 - pf, Y - 2 - pf, 12 + pf * 2, 1);
      ctx.fillStyle = '#fff'; ctx.fillRect(X - 3, Y - 4 - pf, 2, 1); ctx.fillRect(X + 1, Y - 5 - pf, 2, 1); ctx.fillRect(X + 3, Y - 3 - pf, 1, 1);
      if (t.lv >= 2) { ctx.fillStyle = '#b868d8'; ctx.beginPath(); ctx.ellipse(X + 5, Y + 3, 2.5, 1.6, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#f0e8d8'; ctx.fillRect(X + 4, Y + 3, 2, 2); }
      break;
    }
    case 'tsuyu': {
      const pulse = an > 0 ? an / 24 : 0;
      ctx.fillStyle = '#4a8a3a'; ctx.fillRect(X - 0.5, Y - 3, 1.5, 9); ctx.fillRect(X - 4, Y + 1, 4, 1.5); ctx.fillRect(X + 1, Y + 3, 4, 1.5);
      ctx.fillStyle = '#5a8ae8'; ctx.beginPath(); ctx.ellipse(X - 2.5, Y - 5, 3, 2.4, -0.4, 0, 6.28); ctx.ellipse(X + 2.5, Y - 5, 3, 2.4, 0.4, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#ffe070'; ctx.fillRect(X - 1, Y - 3, 2, 2);
      if (t.lv >= 3) { ctx.fillStyle = '#8ab0ff'; ctx.beginPath(); ctx.ellipse(X, Y - 8, 2, 1.6, 0, 0, 6.28); ctx.fill(); }
      // しずく
      const dy = Math.sin(frame * 0.08 + X) * 0.8;
      ctx.fillStyle = `rgba(190,230,255,${0.7 + 0.3 * pulse})`; ctx.beginPath(); ctx.arc(X + 5, Y - 1 + dy, 1.6 + pulse, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(X + 4, Y - 2 + Math.round(dy), 1, 1);
      break;
    }
    case 'kumo': { // 小さな巣の上のクモ
      ctx.strokeStyle = 'rgba(230,230,245,0.8)'; ctx.lineWidth = 0.6; ctx.beginPath();
      for (let i = 0; i < 6; i++) { const q = i * 1.047; ctx.moveTo(X, Y - 2); ctx.lineTo(X + Math.cos(q) * 8, Y - 2 + Math.sin(q) * 7); }
      for (const rr of [3.5, 6.5]) { for (let i = 0; i <= 6; i++) { const q = i * 1.047, px = X + Math.cos(q) * rr, py = Y - 2 + Math.sin(q) * rr * 0.88; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } }
      ctx.stroke();
      const bob = an > 6 ? -1 : 0;
      ctx.fillStyle = t.lv >= 3 ? '#4a2a5a' : '#2a2a34';
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1; ctx.beginPath();
      for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) { const ly = Y - 3 + k * 1.3 + bob; ctx.moveTo(X + sx * 1.5, ly); ctx.lineTo(X + sx * 4, ly - 1.5 + k); ctx.lineTo(X + sx * 5, ly + 1 + k * 0.5); }
      ctx.stroke();
      ctx.beginPath(); ctx.ellipse(X, Y - 1 + bob, 2.4, 3, 0, 0, 6.28); ctx.fill(); ctx.beginPath(); ctx.arc(X, Y - 4.5 + bob, 1.7, 0, 6.28); ctx.fill();
      ctx.fillStyle = t.lv >= 2 ? '#ffd040' : '#e04040'; ctx.fillRect(X - 1, Y - 1 + bob, 2, 2);
      ctx.fillStyle = '#fff'; ctx.fillRect(X - 1, Y - 5 + bob, 1, 1); ctx.fillRect(X + 0.5, Y - 5 + bob, 1, 1);
      break;
    }
    case 'fuurin': { // 木の枠につるした硝子の風鈴と短冊
      const sw = Math.sin(frame * 0.06 + X * 0.3) * (an > 0 ? 1.6 : 0.8);
      ctx.fillStyle = '#7a5a3a'; ctx.fillRect(X - 5, Y - 8, 1.5, 14); ctx.fillRect(X - 5, Y - 8, 10, 1.5);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(X - 6, Y + 5, 5, 1);
      ctx.strokeStyle = '#ddd'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(X + 2, Y - 6.5); ctx.lineTo(X + 2 + sw * 0.3, Y - 5); ctx.stroke();
      const bx = X + 2 + sw * 0.4;
      ctx.fillStyle = t.lv >= 3 ? 'rgba(150,215,255,0.95)' : 'rgba(170,225,245,0.9)'; ctx.beginPath(); ctx.ellipse(bx, Y - 2.5, 3.4, 3, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(bx - 3.4, Y - 2.5, 6.8, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(bx - 2, Y - 4, 1, 1);
      if (t.lv >= 2) { ctx.fillStyle = '#e04a4a'; ctx.fillRect(bx - 1.5, Y - 3.5, 1, 1); ctx.fillRect(bx + 1, Y - 3, 1, 1); }
      ctx.strokeStyle = '#ccc'; ctx.beginPath(); ctx.moveTo(bx, Y - 1.5); ctx.lineTo(bx + sw, Y + 1.5); ctx.stroke();
      ctx.fillStyle = t.lv >= 3 ? '#ffd040' : '#f4e4b0'; ctx.save(); ctx.translate(bx + sw, Y + 1.5); ctx.rotate(sw * 0.15); ctx.fillRect(-1.2, 0, 2.4, 5); ctx.restore();
      break;
    }
    case 'lens': {
      ctx.fillStyle = '#4a8a3a'; ctx.fillRect(X - 0.5, Y - 2, 2, 8); ctx.fillRect(X - 4, Y + 2, 4, 2); ctx.fillRect(X + 1, Y, 4, 2);
      const fx = X + Math.cos(t.ang) * 1.5, fy = Y - 5 + Math.sin(t.ang) * 1;
      ctx.fillStyle = t.lv >= 3 ? '#ffb020' : '#ffd84a';
      for (let i = 0; i < 10; i++) { const a = i * 0.628 + frame * 0.005; ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * 4.5, fy + Math.sin(a) * 4.5, 2.2, 1.2, a, 0, 6.28); ctx.fill(); }
      ctx.fillStyle = '#7a4a1a'; ctx.beginPath(); ctx.arc(fx, fy, 3, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#5a3410'; ctx.fillRect(fx - 1, fy - 1, 1, 1); ctx.fillRect(fx + 1, fy, 1, 1);
      if (an > 6) { ctx.fillStyle = 'rgba(255,250,200,0.8)'; ctx.beginPath(); ctx.arc(fx, fy, 2, 0, 6.28); ctx.fill(); }
      break;
    }
  }
  // 段階の星
  for (let i = 0; i < (t.lv || 1) - 1; i++) { ctx.fillStyle = '#fff2a0'; ctx.fillRect(X - 3 + i * 5, Y + 6, 2, 2); }
  // 名人・達人の印（右上の小さな花の徽章。名人は銀、達人は金）
  const vk = t.kills >= 100 ? 2 : t.kills >= 30 ? 1 : 0;
  if (vk) { const bx = X + 7, by = Y - 8, col = vk === 2 ? '#ffd040' : '#dfe6f0';
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(bx, by + 0.5, 3.4, 0, 6.28); ctx.fill();
    ctx.fillStyle = col; for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.5708; ctx.beginPath(); ctx.arc(bx + Math.cos(a) * 1.6, by + Math.sin(a) * 1.6, 1.2, 0, 6.28); ctx.fill(); }
    ctx.fillStyle = vk === 2 ? '#c05020' : '#8090a8'; ctx.fillRect(bx - 0.5, by - 0.5, 1, 1); }
  if (sel) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(X - 8.5, Y - 9.5, 17, 18); }
}
