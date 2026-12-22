// render.js — 菜園の手続き描画
import { SHISHI_T, SHISHI_R, T, COLS, ROWS, OX, OY, VW, VH, TOWERS, ENEMIES } from './data.js';
import { SS, mk, snap, css, glow, puff, oval, rr, poly, body, stroke, shadow, dark, lite, h2 } from './art.js';
import { bakeGarden, TH, maple, flower } from './garden.js';
import { drawBug } from './bugs.js';
import { drawTower, drawVeg, bee, star } from './guards.js';
import { drawBed, drawSign, drawShishi, drawSunSpot, drawDew, drawPebble } from './props.js';
import { drawTitle } from './title.js';
export { drawTower };
import { stats, tileCenter, HOP_P, HOP_L, pebTarget, PEB_FLY, PEB_MAX, PEB_CD } from './sim.js';

function hash(x, y, k = 0) { let h = (x * 374761393 + y * 668265263 + k * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

const LS = 0.5, FONT = '"Hiragino Maru Gothic ProN","BIZ UDPGothic","Yu Gothic UI","Meiryo",sans-serif';
export function createRenderer(canvas) {
  canvas.width = VW * SS; canvas.height = VH * SS;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const light = document.createElement('canvas'); light.width = VW * LS; light.height = VH * LS;
  const lctx = light.getContext('2d');
  let bg = null, bgFor = null, frame = 0, th = TH.day;
  const parts = [], lines = [], texts = [];
  let winT = 0, blooms = [], tufts = [];
  const pops = new Map(); // uid → { t, kind }: 置いたとき・強くしたときの弾み // 守りきったあとのお祝い（花が咲く・番人が跳ねる・文字）
  let goalShake = 0, shake = 0, rainFlash = 0, sunFlash = 0;
  const clouds = Array.from({ length: 4 }, (_, i) => ({ x: i * 140 - 60, y: 30 + (i * 67) % 200, w: 70 + (i * 31) % 50, v: 0.12 + i * 0.03 }));

  const rayM = mk(170, 30, 1), cloudM = mk(160, 75, 1);
  { const g = rayM.g, q = g.createLinearGradient(12, 0, 168, 0); q.addColorStop(0, 'rgba(255,248,206,0)'); q.addColorStop(0.2, 'rgba(255,248,206,1)'); q.addColorStop(1, 'rgba(255,248,206,0)'); for (let i = 0; i < 6; i++) { const k = 1 - i / 6; poly(g, [12, 15 - 4 * k, 168, 15 - 13 * k, 168, 15 + 13 * k, 12, 15 + 4 * k]); g.globalAlpha = 0.26; g.fillStyle = q; g.fill(); } for (const [a, b, r] of [[75, 35, 50], [105, 40, 36], [50, 38, 32], [88, 30, 30]]) glow(cloudM.g, a, b, r, '#0c2c30', 0.34, r * 0.6); }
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
    if (bgFor !== s) { th = TH[s.st.theme]; bg = bakeGarden(s.st).c; tufts = makeTufts(s); bgFor = s; parts.length = 0; lines.length = 0; texts.length = 0; winT = 0; blooms = []; }
    if (s.over === 'win' && !winT) startWin(s);
    ctx.setTransform(SS, 0, 0, SS, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = 1;
    ctx.save();
    if (shake > 0) ctx.translate(snap((Math.random() - 0.5) * shake * 0.5), snap((Math.random() - 0.5) * shake * 0.5));
    ctx.drawImage(bg, 0, 0, VW, VH);
    if (ui.build) drawGrid(s);
    drawGrass(s);
    // 日だまり
    for (const q of s.sun || []) {
      const x = OX + q.c * T + T / 2, y = OY + q.r * T + T / 2, k = 0.5 + 0.5 * Math.sin(frame * 0.05 + q.c);
      drawSunSpot(ctx, x, y, T, k, frame, s.grid[q.r][q.c] === 0);
    }
    drawGoal(s);
    // 毒の霧（キノコのまわり）
    for (const t of s.towers) if (t.id === 'mush' && t.cd > TOWERS.mush.rate * 0.5) { const R = stats(t).range, a = t.cd / TOWERS.mush.rate; for (let i = 0; i < 9; i++) { const q = i * 0.698 + frame * 0.008 * (i % 2 ? 1 : -1), d = R * (0.3 + (i % 3) * 0.24); puff(ctx, t.x + Math.cos(q) * d, t.y + Math.sin(q) * d, R * 0.42, '#c070f0', 0.34 * a, i % 4); } glow(ctx, t.x, t.y, R, '#a050e0', 0.2 * a); }
    // 選んでいる番人の届く範囲
    const sel = ui.selected;
    if (sel) ring(sel.x, sel.y, stats(sel).range, 'rgba(255,255,255,0.18)', 'rgba(255,255,255,0.7)');
    if (ui.hover && ui.build) {
      const { c, r, ok } = ui.hover, p = tileCenter(c, r);
      ring(p.x, p.y, TOWERS[ui.build].range, ok ? 'rgba(160,255,160,0.16)' : 'rgba(255,120,120,0.14)', ok ? 'rgba(200,255,200,0.7)' : 'rgba(255,140,140,0.6)');
      rr(ctx, OX + c * T + 0.6, OY + r * T + 0.6, T - 1.2, T - 1.2, 3); ctx.fillStyle = ok ? 'rgba(220,255,200,0.42)' : 'rgba(255,80,70,0.4)'; ctx.fill(); stroke(ctx, ok ? '#f0ffd8' : '#ff9a8a', 0.9);
      if (ok) { ctx.globalAlpha = 0.6; drawTower(ctx, { id: ui.build, x: p.x, y: p.y, lv: 1, ang: -1.57, anim: 0 }, frame); ctx.globalAlpha = 1; }
    } else if (ui.hover) { rr(ctx, OX + ui.hover.c * T + 0.8, OY + ui.hover.r * T + 0.8, T - 1.6, T - 1.6, 3); stroke(ctx, 'rgba(255,255,235,0.55)', 0.8); }
    // 地面の虫 → 番人 → 飛ぶ虫
    const ground = s.enemies.filter(e => !e.fly), air = s.enemies.filter(e => e.fly);
    for (const e of ground) drawEnemy(e);
    // となり効果の結び目
    for (const t of s.towers) for (const b of t.buddy || []) for (const o of s.towers) if (o.id === b.need && Math.abs(o.c - t.c) <= 1 && Math.abs(o.r - t.r) <= 1) {
      const k = 0.55 + 0.25 * Math.sin(frame * 0.08 + t.uid), mx = (t.x + o.x) / 2, my = (t.y + o.y) / 2 + 7;
      for (const [w, c] of [[2.2, `rgba(120,70,10,${k * 0.6})`], [1.1, `rgba(255,240,150,${k + 0.2})`]]) { ctx.beginPath(); ctx.moveTo(t.x, t.y + 5); ctx.quadraticCurveTo(mx, my + 3, o.x, o.y + 5); stroke(ctx, c, w); }
      flower(ctx, mx, my, 1.1, '#fff6c0');
    }
    // お祝いの花（菜園に近い所から順に咲く）
    for (const b of blooms) {
      if (b.t < 0) continue;
      const k = Math.min(1, b.t / 12), pop = k < 1 ? k * 1.25 : 1 + Math.max(0, 0.25 - (b.t - 12) * 0.03); flower(ctx, b.x, b.y, 1.9 * pop, b.col);
    }
    // カメムシの雲: 黄緑のもやが渦を巻き、消えかけると薄くなる
    for (const k of s.stinks || []) {
      const a = Math.min(1, k.t / 40) * Math.min(1, (240 - k.t) / 10 + 0.2);
      for (let i = 0; i < 10; i++) { const q = i / 10 * 6.28 + frame * 0.015 * (i % 2 ? 1 : -1), rr = 8 + (i % 3) * 7 + Math.sin(frame * 0.05 + i) * 3; puff(ctx, k.x + Math.cos(q) * rr, k.y + Math.sin(q) * rr * 0.75, 15 + (i % 3) * 3, i % 2 ? '#d8e070' : '#a8c848', 0.6 * a, i % 4); }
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
        if (t.stunk) for (let i = 0; i < 2; i++) { const x = t.x - 3 + i * 6 + Math.sin(frame * 0.1 + i) * 1.4; for (const [w, c] of [[2, 'rgba(60,70,10,0.7)'], [1.1, '#dcf078']]) { ctx.beginPath(); ctx.moveTo(x, t.y - 13); ctx.bezierCurveTo(x + 3, t.y - 15, x - 3, t.y - 18, x, t.y - 20); stroke(ctx, c, w); } }
      }
    }
    if (s.shishi) { // ししおどし: 水がたまると傾いて、カコン
      const sh = s.shishi, x = Math.round(sh.x), y = Math.round(sh.y), fill = sh.t / SHISHI_T;
      const tilt = fill > 0.9 ? (fill - 0.9) / 0.1 * 0.55 : sh.t < 18 ? 0.55 * (1 - sh.t / 18) : 0;
      drawShishi(ctx, x, y, fill, tilt, frame, s.wave > 0, SHISHI_R);
    }
    for (const e of air) if (!e.hop && e.id !== 'batta') shadow(ctx, e.x, e.y + 10, e.r * 1.4, e.r * 0.55, 0.4);
    for (const e of air) drawEnemy(e);
    for (const q of s.shots) { glow(ctx, q.x, q.y, 7, '#ffe070', 0.5); bee(ctx, q.x, q.y, frame, 1, 0.95); }
    // 落ちた露の玉: 弾んで落ちて、ゆらゆら光る。消える前は点滅
    for (const d of s.drops || []) {
      if (d.t > 400 && (d.t >> 3) % 2) continue;
      const hop = d.t < 20 ? Math.abs(Math.sin(d.t / 20 * Math.PI)) * 10 : Math.sin(frame * 0.08 + d.x) * 1.2, big = d.v >= 20, r = big ? 7 : 5.5;
      const x = d.x, y = d.y - 4 - hop;
      shadow(ctx, x, d.y + 3, r * 1.1, r * 0.45, 0.4); glow(ctx, x, y, r + 8 + Math.sin(frame * 0.15) * 1.5, '#9ae4ff', 0.75); drawDew(ctx, x, y, r, big);
    }
    // つぶて: 菜園から山なりに飛ぶ小石と、照準
    for (const q of s.pebs || []) {
      const k = q.t / PEB_FLY, x = q.x0 + (q.x - q.x0) * k, y = q.y0 + (q.y - q.y0) * k, h = Math.sin(k * Math.PI) * 26;
      shadow(ctx, x, y + 3, 4, 2, 0.45);
      for (let i = 1; i <= 3; i++) { const j = Math.max(0, k - i * 0.07); ctx.fillStyle = `rgba(255,250,220,${0.35 - i * 0.09})`; oval(ctx, q.x0 + (q.x - q.x0) * j, q.y0 + (q.y - q.y0) * j - Math.sin(j * Math.PI) * 26, 2.2 - i * 0.4); ctx.fill(); }
      drawPebble(ctx, x, y - h, 3.2);
    }
    if (ui.mouse && !s.over && !(ui.build && ui.hover && ui.hover.ok) && !(ui.hover && s.grid[ui.hover.r][ui.hover.c] === 3)) {
      const e = pebTarget(s, ui.mouse.x, ui.mouse.y);
      if (e) {
        const on = s.peb > 0, r = e.r + 5 + Math.sin(frame * 0.2) * 0.8; ctx.strokeStyle = on ? 'rgba(255,240,170,0.95)' : 'rgba(200,190,180,0.5)'; ctx.lineCap = 'round'; const cc = ctx.strokeStyle;
        for (const [w, c] of [[2.6, 'rgba(60,30,8,0.6)'], [1.3, cc]]) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + frame * 0.02; ctx.beginPath(); ctx.arc(e.x, e.y, r, a + 0.3, a + 1.2); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); }
      }
    }
    if (!s.over && !s.firstWait) for (let i = 0; i < PEB_MAX; i++) { // 手もちの小石（左下）
      const x = OX + 9 + i * 10, y = OY + ROWS * T - 7, have = i < s.peb;
      oval(ctx, x, y, 4.7); ctx.fillStyle = 'rgba(24,18,8,0.62)'; ctx.fill(); stroke(ctx, 'rgba(255,236,180,0.45)', 0.5);
      if (have) drawPebble(ctx, x, y, 3.3); else if (i === s.peb) { ctx.beginPath(); ctx.arc(x, y, 3.4, -1.57, -1.57 + 6.28 * s.pebT / PEB_CD); stroke(ctx, '#ffe9b0', 1.4, 'butt'); }
    }
    for (const l of lines) drawLine(l);
    for (const q of parts) if (!q.glow) drawPart(q);
    // 雲の影
    if (!th.dark) for (const c of clouds) { ctx.fillStyle = 'rgba(20,40,30,0.09)'; ctx.beginPath(); ctx.globalAlpha = 1; ctx.drawImage(cloudM.c, c.x - c.w * 1.5, c.y - c.w * 0.7, c.w * 3.2, c.w * 1.5); }
    if (s.sunT > 0 || sunFlash > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,200,90,${Math.min(0.16, (s.sunT > 0 ? 0.08 : 0) + sunFlash / 300)})`; ctx.fillRect(0, OY, 416, 256); ctx.restore(); }
    if (s.rainT > 0 || rainFlash > 0) { ctx.fillStyle = `rgba(40,60,100,${Math.min(0.22, (s.rainT > 0 ? 0.18 : 0) + rainFlash / 200)})`; ctx.fillRect(0, OY, 416, 256); }
    if (th.tint) { ctx.fillStyle = th.tint; ctx.fillRect(0, OY, 416, 256); }
    drawLight(s);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (!th.dark || s.sunT > 0) for (let i = 0; i < 4; i++) { const a = 0.55 + i * 0.13 + Math.sin(frame * 0.003 + i * 2) * 0.02, k = 0.1 + 0.05 * Math.sin(frame * 0.008 + i * 1.7) + (s.sunT > 0 ? 0.1 : 0); ctx.save(); ctx.translate(-20 + i * 36, -30); ctx.rotate(a); ctx.globalAlpha = Math.max(0, k); ctx.drawImage(rayM.c, 0, -30, 340, 60); ctx.restore(); }
    for (const q of parts) if (q.glow) { const a = Math.sin(Math.min(1, q.t / q.life) * 3.14) * (0.6 + 0.4 * Math.sin(q.t * 0.1)); glow(ctx, q.x, q.y, 7, '#d8ff70', a); oval(ctx, q.x, q.y, 0.8); ctx.fillStyle = `rgba(250,255,210,${Math.max(0, a)})`; ctx.fill(); }
    ctx.restore();
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (const x of texts) { const k = x.t / x.life, sc = x.t < 5 ? 0.6 + x.t * 0.12 : x.t < 9 ? 1.2 - (x.t - 5) * 0.05 : 1, y = x.y - 12 * (1 - (1 - k) ** 2) * (x.life / 50); ctx.globalAlpha = Math.min(1, (1 - k) * 2.4); ctx.save(); ctx.translate(x.x, y); ctx.scale(sc, sc); ctx.font = `bold ${x.big ? 10.5 : 8}px ${FONT}`; ctx.strokeStyle = 'rgba(42,24,10,0.92)'; ctx.lineWidth = x.big ? 3 : 2.4; ctx.strokeText(x.s, 0, 0); ctx.fillStyle = x.c; ctx.fillText(x.s, 0, 0); ctx.restore(); }
    ctx.globalAlpha = 1;
    if (winT > 20) {
      const k = Math.min(1, (winT - 20) / 10), cx = OX + 208, cy = OY + 112;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i++) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(i * 0.4488 + winT * 0.004); poly(ctx, [0, 0, 260, -16, 260, 16]); const q = ctx.createRadialGradient(0, 0, 10, 0, 0, 250); q.addColorStop(0, `rgba(255,240,150,${0.32 * k})`); q.addColorStop(1, 'rgba(255,240,150,0)'); ctx.fillStyle = q; ctx.fill(); ctx.restore(); } ctx.restore();
      ctx.save(); ctx.translate(cx, cy); ctx.scale(k, 1); for (const s2 of [-1, 1]) { poly(ctx, [s2 * 112, -9, s2 * 158, -9, s2 * 146, 5, s2 * 158, 19, s2 * 112, 19]); body(ctx, '#b8402c', -9, 19, { lo: 0.45, lw: 1 }); } rr(ctx, -126, -20, 252, 38, 3); body(ctx, '#ec5e3e', -20, 18, { hi: 0.32, lo: 0.3, lw: 1.2 }); rr(ctx, -122, -16.6, 244, 31, 2); stroke(ctx, 'rgba(255,236,170,0.9)', 0.9); for (const x of [-104, 104]) star(ctx, x, -1, 7); ctx.restore();
      if (k >= 1) { const z = 1 + Math.max(0, 8 - (winT - 30)) * 0.08; ctx.save(); ctx.translate(cx, cy + 7.6); ctx.scale(z, z); ctx.font = `bold 23px ${FONT}`; ctx.lineJoin = 'round'; ctx.strokeStyle = '#6a1c0c'; ctx.lineWidth = 5; ctx.strokeText('守りきった！', 0, 0); const q = ctx.createLinearGradient(0, -20, 0, 3); q.addColorStop(0, '#ffffff'); q.addColorStop(1, '#ffe070'); ctx.fillStyle = q; ctx.fillText('守りきった！', 0, 0); ctx.restore(); }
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
  function makeTufts(s) { const q = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { if (s.grid[r][c] !== 0 || hash(c, r, 501) > 0.5) continue; q.push([OX + c * T + 3 + hash(c, r, 502) * 10, OY + r * T + 7 + hash(c, r, 503) * 8, hash(c, r, 504)]); } return q; }
  function drawGrass(s) {
    const t = frame * 0.05; ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) { ctx.beginPath(); for (const [x, y, h] of tufts) { if (s.grid[Math.floor((y - OY) / T)][Math.floor((x - OX) / T)] !== 0) continue; const sw = Math.sin(t + x * 0.05 + y * 0.03) * 1.5, L = 3.6 + h * 2.4; for (let i = k; i < 6; i += 3) { const a = (i - 2.5) * 0.9; ctx.moveTo(x + a * 0.5, y); ctx.quadraticCurveTo(x + a * 0.8, y - L * 0.5, x + a * 1.5 + sw, y - L * (1 - Math.abs(i - 2.5) * 0.12)); } } ctx.strokeStyle = [dark(th.g[1], 0.38), css(th.g[1]), css(th.g[2])][k]; ctx.lineWidth = 0.75; ctx.stroke(); } ctx.lineCap = 'butt';
  }
  function drawGrid(s) { // 置くときだけ、置けるマスをうっすら見せる
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (s.grid[r][c] === 0) { rr(ctx, OX + c * T + 0.8, OY + r * T + 0.8, T - 1.6, T - 1.6, 3); ctx.fillStyle = 'rgba(255,255,220,0.09)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,226,0.2)'; ctx.lineWidth = 0.5; ctx.stroke(); }
  }
  function ring(x, y, r, fill, line) { oval(ctx, x, y, r); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = 'rgba(20,40,10,0.35)'; ctx.lineWidth = 2; ctx.stroke(); ctx.save(); ctx.setLineDash([5, 3]); ctx.lineDashOffset = -frame * 0.12; ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); }

  // 取られた野菜: 命が減って野菜がひとつ減ったら、その野菜が跳ね上がって回りながら飛んでいく
  const stolen = []; let keepSeen = { s: null, k: 0 };
  function drawStolen() {
    for (let i = stolen.length - 1; i >= 0; i--) {
      const q = stolen[i]; q.t++; q.x += q.vx; q.y += q.vy; q.vy += 0.09; q.a += q.va;
      if (q.t > 60) { stolen.splice(i, 1); continue; }
      ctx.save(); ctx.globalAlpha = Math.min(1, (60 - q.t) / 20); ctx.translate(q.x, q.y); ctx.rotate(q.a); drawVeg(ctx, q.k, 0, 0, 0, 1.15); ctx.restore();
      if (q.t % 4 === 0) P({ x: q.x, y: q.y, vx: 0, vy: 0.2, life: 14, color: 'rgba(120,200,90,0.8)', size: 1.5 });
    }
    ctx.globalAlpha = 1;
  }
  function drawGoal(s) {
    const [c, r] = s.goal, p = tileCenter(Math.min(COLS - 1, c), Math.min(ROWS - 1, r));
    const sx = goalShake ? (Math.random() - 0.5) * 3 : 0;
    ctx.save(); ctx.translate(p.x + sx, p.y);
    drawBed(ctx);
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
      if (!alive) { oval(ctx, x, y + 1.4, 2.6, 1.3); ctx.fillStyle = 'rgba(30,14,4,0.6)'; ctx.fill(); for (const q of [-1, 0.2, 1.2]) { ctx.beginPath(); ctx.moveTo(x + q, y + 1.4); ctx.lineTo(x + q * 1.5, y - 1); stroke(ctx, '#6a9a48', 0.7); } return; }
      drawVeg(ctx, k, x, y, sway);
    });
    // 立て札
    drawSign(ctx);
    ctx.restore();
    // 命が減ったら赤く
    if (goalShake) glow(ctx, p.x, p.y, 34, '#ff3c2c', goalShake / 20);
    drawStolen();
  }

  function drawEnemy(e) {
    const X = snap(e.x), Y = snap(e.y); drawBug(ctx, e, frame, P);
    if (e.under) return;
    if (e.web > 0) { // 糸がからまっている
      const R = (e.r || 5) + 3.4; oval(ctx, X, Y, R); ctx.fillStyle = 'rgba(244,246,255,0.26)'; ctx.fill(); ctx.beginPath(); for (let i = 0; i < 6; i++) { const q = i * 0.5236 + 0.2; ctx.moveTo(X - Math.cos(q) * R, Y - Math.sin(q) * R); ctx.quadraticCurveTo(X + Math.sin(q) * 2, Y - Math.cos(q) * 2, X + Math.cos(q) * R, Y + Math.sin(q) * R); } for (const k of [0.55, 1]) { ctx.moveTo(X + R * k, Y); ctx.arc(X, Y, R * k, 0, 6.2832); } stroke(ctx, 'rgba(250,250,255,0.9)', 0.6);
    }
    if (e.poison > 0 && frame % 10 === 0) P({ x: X + (Math.random() - 0.5) * 6, y: Y - 2, vy: -0.4, life: 16, color: 'rgba(200,120,240,0.8)', size: 1 });
    if (e.slowNow > 0 && frame % 14 === 0) P({ x: X + (Math.random() - 0.5) * 6, y: Y + 2, vy: 0.1, life: 14, color: '#e8d090', size: 1 });
    if (e.hp < e.maxHp) {
      const w = e.boss ? 30 : 13, h = e.boss ? 3.4 : 2.1, y = Y - e.r - (e.fly ? 11 : 7) - (e.boss ? 6 : 0), k = Math.max(0, e.hp / e.maxHp), c = e.boss ? '#ff5a3a' : k > 0.5 ? '#7ee04a' : k > 0.25 ? '#ffc83a' : '#ff6a3a'; rr(ctx, X - w / 2 - 0.8, y - 0.8, w + 1.6, h + 1.6, 1.6); ctx.fillStyle = 'rgba(30,18,8,0.88)'; ctx.fill(); if (k > 0) { rr(ctx, X - w / 2, y, Math.max(0.8, w * k), h, 1); const q = ctx.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, lite(c, 0.45)); q.addColorStop(1, dark(c, 0.12)); ctx.fillStyle = q; ctx.fill(); }
    }
  }

  function drawLine(l) {
    const k = 1 - l.t / l.life, add = f => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; f(); ctx.restore(); };
    if (l.kind === 'slash') { const r = l.r * (0.72 + 0.28 * (1 - k)); ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.ang); ctx.beginPath(); ctx.arc(0, 0, r, -1.15, 1.15); ctx.quadraticCurveTo(r * 0.72, 0, r * Math.cos(-1.15), r * Math.sin(-1.15)); ctx.closePath(); const q = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r); q.addColorStop(0, 'rgba(190,255,130,0)'); q.addColorStop(1, `rgba(246,255,214,${0.95 * k})`); ctx.fillStyle = q; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, r, -1.1, 1.1); stroke(ctx, `rgba(255,255,255,${k})`, 1.4 * k + 0.3); ctx.restore(); return; }
    if (l.kind === 'web') {
      const ext = Math.min(1, l.t / 4), x2 = l.x + (l.x2 - l.x) * ext, y2 = l.y + (l.y2 - l.y) * ext; for (const [w, a] of [[2.6, 0.3], [0.9, 1]]) { ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.quadraticCurveTo((l.x + x2) / 2, (l.y + y2) / 2 + 3 * k, x2, y2); stroke(ctx, `rgba(248,250,255,${a * k})`, w); }
      if (ext >= 1) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const q = i * 0.7854; ctx.moveTo(x2, y2); ctx.lineTo(x2 + Math.cos(q) * 8, y2 + Math.sin(q) * 8); } for (const r of [3.4, 6.6]) for (let i = 0; i <= 8; i++) { const q = i * 0.7854; ctx[i ? 'lineTo' : 'moveTo'](x2 + Math.cos(q) * r, y2 + Math.sin(q) * r); } stroke(ctx, `rgba(255,255,255,${k})`, 0.6); }
    } else if (l.kind === 'tongue') {
      const ext = l.t < 3 ? l.t / 3 : 1 - (l.t - 3) / (l.life - 3), x2 = l.x + (l.x2 - l.x) * ext, y2 = l.y + (l.y2 - l.y) * ext;
      for (const [w, c] of [[3.4, '#7a1c34'], [2.3, '#ff6a8c'], [0.8, '#ffc0cc']]) { ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(x2, y2); stroke(ctx, c, w); } oval(ctx, x2, y2, 2.6); body(ctx, '#ff7a98', y2 - 2.6, y2 + 2.6, { hi: 0.5, lw: 0.6 });
    } else add(() => { for (const [w, c, a] of [[l.w * 2 + 8, '#ff9a20', 0.28], [l.w * 1.3 + 3, '#ffd84a', 0.6], [l.w * 0.6 + 0.8, '#ffffff', 1]]) { ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(l.x2, l.y2); stroke(ctx, css(c, a * k), w * (0.5 + 0.5 * k)); } glow(ctx, l.x2, l.y2, 16 + l.w * 2, '#fff0a0', k); glow(ctx, l.x, l.y, 12, '#fff0a0', k * 0.8); });
  }
  function drawPart(q) {
    const a = 1 - q.t / q.life;
    if (q.ring) { ctx.globalAlpha = a; oval(ctx, q.x, q.y, q.size + q.t * (q.grow || 1)); ctx.strokeStyle = q.color; ctx.lineWidth = 0.5 + 2 * a; ctx.stroke(); ctx.globalAlpha = 1; return; }
    if (q.rain) { ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 1.5, q.y - q.vy * 1.6 - 2); ctx.strokeStyle = q.color; ctx.lineWidth = 0.6; ctx.stroke(); return; }
    if (q.leaf) { ctx.save(); ctx.globalAlpha = Math.min(1, a * 4) * 0.95; ctx.translate(q.x + Math.sin(q.t * 0.05 + q.x * 0.01) * 4, q.y); ctx.rotate(q.t * 0.04); ctx.scale(0.9, 0.35 + 0.55 * Math.abs(Math.sin(q.t * 0.06))); if (th.fallen) maple(ctx, q.color); else { oval(ctx, 0, 0, 2.6, 1.2); ctx.fillStyle = q.color; ctx.fill(); } ctx.restore(); return; }
    ctx.globalAlpha = Math.min(1, a * 1.8); if (q.add) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, q.x, q.y, q.size * 3, '#ffe28a', a); ctx.restore(); }
    oval(ctx, q.x, q.y, q.size * (0.42 + 0.34 * a)); ctx.fillStyle = q.color; ctx.fill(); ctx.globalAlpha = 1;
  }
  function drawLight(s) {
    if (!th.dark) return;
    lctx.setTransform(LS, 0, 0, LS, 0, 0); lctx.globalCompositeOperation = 'source-over'; lctx.clearRect(0, 0, VW, VH);
    lctx.fillStyle = `rgba(8,14,46,${th.dark})`; lctx.fillRect(0, OY, 416, 256); lctx.globalCompositeOperation = 'destination-out';
    const L = (x, y, r, a) => glow(lctx, x, y, r, '#000000', a), [gc, gr] = s.goal, gp = tileCenter(Math.min(COLS - 1, gc), Math.min(ROWS - 1, gr));
    for (const t of s.towers) L(t.x, t.y, t.id === 'lens' ? 58 : 42, 0.8); L(gp.x, gp.y, 48, 0.9); for (const l of lines) if (l.kind === 'beam') L(l.x2, l.y2, 32, 0.8); for (const q of s.sun || []) L(OX + (q.c + 0.5) * T, OY + (q.r + 0.5) * T, 30, 0.6);
    ctx.drawImage(light, 0, 0, VW, VH);
    if (s.st.theme === 'night') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const t of s.towers) glow(ctx, t.x, t.y + 2, 26, t.id === 'lens' ? '#ffc850' : '#7ab0ff', 0.2); glow(ctx, gp.x, gp.y, 44, '#ffb050', 0.32); ctx.restore(); }
  }
  function title() { frame++; ctx.setTransform(SS, 0, 0, SS, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = 1; drawTitle(ctx, frame); }

  return { draw, tick, onFx, title, resetBg: () => { bgFor = null; } };
}
