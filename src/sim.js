// sim.js — タワーディフェンスの中身（60Hz 固定・DOM 非依存）
import { SHISHI_PUSH, SHISHI_R, SHISHI_T, ENDLESS, BUDDIES, T, COLS, ROWS, OX, OY, TOWERS, LV, ENEMIES, STAGES, makeWaves, waveHp, waveBonus, upCost } from './data.js';

export const LIVES = 20;

function fx(s, t, o = {}) { o.t = t; s.fx.push(o); }
function snd(s, n) { s.fx.push({ t: 'snd', n }); }
export const tileCenter = (c, r) => ({ x: OX + c * T + T / 2, y: OY + r * T + T / 2 });

// 折れ線を作る
function buildPath(pts) {
  const P = pts.map(([c, r]) => tileCenter(c, r));
  const seg = []; let total = 0;
  for (let i = 0; i < P.length - 1; i++) { const len = Math.hypot(P[i + 1].x - P[i].x, P[i + 1].y - P[i].y); seg.push({ a: P[i], b: P[i + 1], d0: total, len }); total += len; }
  return { pts: P, seg, total };
}
export function posAt(path, d) {
  d = Math.max(0, Math.min(path.total, d));
  for (const g of path.seg) if (d <= g.d0 + g.len) { const k = g.len ? (d - g.d0) / g.len : 0; return { x: g.a.x + (g.b.x - g.a.x) * k, y: g.a.y + (g.b.y - g.a.y) * k, ang: Math.atan2(g.b.y - g.a.y, g.b.x - g.a.x) }; }
  const g = path.seg[path.seg.length - 1]; return { x: g.b.x, y: g.b.y, ang: 0 };
}

export const SUN_N = 3, SUN_MUL = 1.2, SUN_FARM = 1.3;
export function newGame(stageIdx) {
  const st = stageIdx === -1 ? ENDLESS : STAGES[stageIdx];
  const s = {
    stage: stageIdx, st, f: 0, lives: LIVES, dew: st.dew, waves: makeWaves(st), wave: 0, cd: 60 * 30, firstWait: true,
    spawnQ: [], enemies: [], towers: [], stinks: [], shots: [], fx: [], over: null, kills: 0, leaks: 0, uid: 1, spent: 0, rainCd: RAIN_FIRST, rainT: 0, rains: 0, sunCd: SUN_FIRST, sunT: 0, suns: 0, peb: PEB_MAX, pebT: 0, pebs: [],
  };
  s.paths = st.paths.map(buildPath);
  // マスの状態: 0 空き 1 道 2 飾り 3 番人
  s.grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
  for (const pts of st.paths) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [c0, r0] = pts[i], [c1, r1] = pts[i + 1];
      const dc = Math.sign(c1 - c0), dr = Math.sign(r1 - r0);
      let c = c0, r = r0;
      for (;;) { if (c >= 0 && c < COLS && r >= 0 && r < ROWS) s.grid[r][c] = 1; if (c === c1 && r === r1) break; c += dc; r += dr; }
    }
  }
  s.goal = st.paths[0][st.paths[0].length - 1];
  for (const [c, r, kind] of st.deco) {
    const big = kind === 'pond' || kind === 'well';
    for (let y = r; y < r + (big ? 2 : 1); y++) for (let x = c; x < c + (big ? 2 : 1); x++) if (y < ROWS && x < COLS && s.grid[y][x] === 0) s.grid[y][x] = 2;
  }
  // ししおどし
  s.shishi = null;
  if (st.shishi) { const [c, r] = st.shishi; s.grid[r][c] = 2; s.shishi = Object.assign({ c, r, t: 0, knocks: 0 }, tileCenter(c, r)); }
  // 日だまり: 道のとなりの空きマスから、離れた3つ
  const hh = (c, r) => { let h = (c * 374761393 + r * 668265263 + (st.id || 99) * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const cand = [];
  for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) {
    if (s.grid[r][c] !== 0) continue;
    let n = 0; for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if (s.grid[y][x] === 1) n++;
    if (n >= 2) cand.push({ c, r, k: hh(c, r) });
  }
  cand.sort((a, b) => a.k - b.k);
  s.sun = [];
  for (const p of cand) { if (s.sun.length >= SUN_N) break; if (s.sun.every(q => Math.max(Math.abs(q.c - p.c), Math.abs(q.r - p.r)) >= 5)) s.sun.push({ c: p.c, r: p.r }); }
  return s;
}

// ---------- 操作 ----------
export function canPlace(s, c, r) { return c >= 0 && r >= 0 && c < COLS && r < ROWS && s.grid[r][c] === 0; }
export function place(s, id, c, r) {
  const d = TOWERS[id];
  if (!canPlace(s, c, r) || s.dew < d.cost || s.over) { snd(s, 'no'); return null; }
  s.dew -= d.cost; s.spent += d.cost;
  const p = tileCenter(c, r);
  const sun = (s.sun || []).some(q => q.c === c && q.r === r);
  if (sun) { fx(s, 'sun', { x: p.x, y: p.y }); }
  const t = { uid: s.uid++, id, c, r, x: p.x, y: p.y, sun, lv: 1, cd: 10, mode: 'first', invested: d.cost, ang: -Math.PI / 2, anim: 0, kills: 0, dmgDone: 0 };
  s.towers.push(t); s.grid[r][c] = 3;
  const before = new Set(s.towers.filter(o => (o.buddy || []).length).map(o => o.uid + ':' + o.buddy.length));
  relink(s);
  for (const o of s.towers) if ((o.buddy || []).length && !before.has(o.uid + ':' + o.buddy.length)) { fx(s, 'buddy', { x: o.x, y: o.y, name: o.buddy[o.buddy.length - 1].name }); snd(s, 'buddy'); }
  snd(s, 'place'); fx(s, 'place', { x: p.x, y: p.y, uid: t.uid });
  return t;
}
export function upgrade(s, t) {
  if (t.lv >= 3) return false;
  const c = upCost(t.id, t.lv);
  if (s.dew < c) { snd(s, 'no'); return false; }
  s.dew -= c; s.spent += c; t.invested += c; t.lv++;
  snd(s, 'upgrade'); fx(s, 'upgrade', { x: t.x, y: t.y, lv: t.lv, uid: t.uid });
  return true;
}
export function sellValue(t) { return Math.floor(t.invested * 0.7); }
export function sell(s, t) {
  s.dew += sellValue(t);
  s.towers = s.towers.filter(o => o !== t); s.grid[t.r][t.c] = 0; relink(s);
  snd(s, 'sell'); fx(s, 'sell', { x: t.x, y: t.y });
}
export function cycleMode(t) { const m = ['first', 'strong', 'last']; t.mode = m[(m.indexOf(t.mode) + 1) % m.length]; }
function rnd(s) { if (s.rs === undefined) s.rs = 9001 + (s.st.id === 'E' ? 77 : s.st.id * 131); s.rs = (s.rs * 1103515245 + 12345) & 0x7fffffff; return s.rs / 0x7fffffff; }
export function callWave(s) {
  if (s.over || s.wave >= s.waves.length) return 0;
  const bonus = s.firstWait ? 0 : Math.floor(s.cd / 60);
  s.dew += bonus;
  startWave(s);
  return bonus;
}
function startWave(s) {
  const w = s.wave, groups = s.waves[w], hm = waveHp(s.st, w);
  let last = 0;
  for (const g of groups) for (let i = 0; i < g.n; i++) {
    const t = g.delay + i * g.gap;
    s.spawnQ.push({ id: g.id, t, path: (g.path + (s.paths.length > 1 ? i % 2 : 0)) % s.paths.length, hm });
    last = Math.max(last, t);
  }
  // 金色のチョウ: 3波目から 30% で1匹（波の途中に）
  if (w >= 2 && rnd(s) < 0.3) { s.spawnQ.push({ id: 'gold', t: Math.round(last * (0.3 + rnd(s) * 0.4)), path: Math.floor(rnd(s) * s.paths.length), hm: Math.max(1, hm * 0.5) }); s.goldSeen = (s.goldSeen || 0) + 1; }
  s.dew += waveBonus(w);
  s.wave++; s.firstWait = false;
  s.cd = s.wave < s.waves.length ? last + 60 * 14 : 0;
  snd(s, w === s.waves.length - 1 && s.st.boss ? 'boss' : 'wave');
  fx(s, 'wave', { n: s.wave, boss: w === s.waves.length - 1 && !!s.st.boss, endlessBoss: !!s.st.endless && groups.some(g => ENEMIES[g.id].boss) });
}
// となり効果を結び直す（置く・売るたびに）
export function relink(s) {
  for (const t of s.towers) {
    t.buddy = [];
    for (const b of BUDDIES) if (b.who === t.id && s.towers.some(o => o !== t && o.id === b.need && Math.abs(o.c - t.c) <= 1 && Math.abs(o.r - t.r) <= 1)) t.buddy.push(b);
  }
}
export function buddyMul(t, k) { let m = 1; for (const b of t.buddy || []) if (b[k]) m *= b[k]; return m; }
// 名人: その番人が追い払った数で位が上がり、攻撃が上がる（VET の数で 名人・達人）
export const STINK_T = 240, STINK_R = 30; // カメムシの雲: STINK_T フレーム残り、半径 STINK_R の番人は2フレームに1度しか手が進まない
export const MUKADE_SEG = 7, MUKADE_RAGE = 1.6;
export const VET = [30, 100], VET_MUL = [1, 1.08, 1.15], VET_NAME = ['', '名人', '達人'];
export const vetRank = t => (t.kills || 0) >= VET[1] ? 2 : (t.kills || 0) >= VET[0] ? 1 : 0;
export function stats(t) {
  const d = TOWERS[t.id], i = t.lv - 1, vm = VET_MUL[vetRank(t)];
  return {
    range: d.range * LV.range[i] * buddyMul(t, 'range') * (t.sun ? SUN_MUL : 1), rate: d.rate ? Math.round(d.rate * LV.rate[i] * buddyMul(t, 'rate') * (t.chime || 1)) : 0, chime: d.chime ? d.chime[i] : 0,
    dmg: d.dmg ? d.dmg * LV.dmg[i] * buddyMul(t, 'dmg') * (t.sun ? SUN_MUL : 1) * vm : 0, yield: d.yield ? Math.round(d.yield[i] * (t.sun ? SUN_FARM : 1)) : 0, dps: d.dps ? d.dps * LV.dmg[i] * buddyMul(t, 'dps') * (t.sun ? SUN_MUL : 1) * vm : 0, slow: d.slow ? LV.slow[i] : 0,
    splash: d.splash ? d.splash * (1 + 0.1 * i) : 0,
    web: d.web ? d.web + 0.07 * i : 0, webT: d.webT ? Math.round(d.webT * (1 + 0.3 * i) * buddyMul(t, 'webT')) : 0,
  };
}

// ---------- 毎フレーム ----------
export const HEAL_T = 240, HEAL_R = 38, HEAL_K = 0.07;
export const HOP_P = 100, HOP_L = 18, HOP_K = 4;
export function step(s) {
  if (s.drops) for (let i = s.drops.length - 1; i >= 0; i--) if (++s.drops[i].t >= DROP_LIFE) s.drops.splice(i, 1);
  s.fx = [];
  if (s.over) return;
  s.f++;
  // 波
  if (s.wave < s.waves.length) { if (--s.cd <= 0) startWave(s); }
  for (const q of s.spawnQ) q.t--;
  const ready = s.spawnQ.filter(q => q.t <= 0);
  if (ready.length) { s.spawnQ = s.spawnQ.filter(q => q.t > 0); for (const q of ready) spawn(s, q.id, q.path, 0, q.hm); }
  // 虫
  if (s.rainCd > 0 && !s.firstWait) s.rainCd--;
  if (s.rainT > 0) s.rainT--;
  if (s.sunCd > 0 && !s.firstWait) s.sunCd--;
  if (s.sunT > 0) s.sunT--;
  updatePebs(s);
  for (const e of s.enemies) { e.slowNow = s.rainT > 0 ? (e.boss ? 0.2 : 0.4) : 0; if (e.web > 0) { e.web--; e.slowNow = Math.max(e.slowNow, e.boss ? e.webK * 0.5 : e.webK); } }
  for (const t of s.towers) if (TOWERS[t.id].kind === 'aura') {
    const S = stats(t);
    let any = false;
    for (const e of s.enemies) if (!e.fly && !e.dead && !e.under && Math.hypot(e.x - t.x, e.y - t.y) < S.range + e.r) { e.slowNow = Math.max(e.slowNow, e.boss ? S.slow * 0.5 : S.slow); any = true; }
    t.anim = any ? (t.anim + 1) % 120 : t.anim;
  }
  if (s.shishi && s.wave > 0) {
    const sh = s.shishi;
    if (++sh.t >= SHISHI_T) {
      sh.t = 0; sh.knocks++; let n = 0;
      for (const e of s.enemies) if (!e.dead && !e.fly && !e.boss && !e.under && Math.hypot(e.x - sh.x, e.y - sh.y) < SHISHI_R + e.r) { e.d = Math.max(0, e.d - SHISHI_PUSH); n++; }
      fx(s, 'shishi', { x: sh.x, y: sh.y, n }); snd(s, 'clack');
    }
  }
  for (const e of s.enemies) {
    if (e.dead) continue;
    if (e.poison > 0) { e.poison--; damage(s, e, e.pdps / 60, e.poisonBy, true, true); if (e.dead) continue; }
    if (e.curl > 0 && --e.curl === 0) { e.armor -= 5; e.curlCd = 150; }
    else if (e.curlCd > 0) e.curlCd--;
    if (ENEMIES[e.id].summon) { e.sumT = (e.sumT || 0) + 1; if (e.sumT % 240 === 0) { for (let i = 0; i < 2; i++) spawn(s, ENEMIES[e.id].summon, e.path, Math.max(0, e.d - 6 - i * 7), e.hm * 0.8); fx(s, 'summon', { x: e.x, y: e.y }); snd(s, 'wave'); } }
    if (ENEMIES[e.id].heal) { // テントウムシ: HEAL_T ごとに、まわり HEAL_R の虫（親分は除く）を最大体力の HEAL_K だけ治す
      e.hT = (e.hT || 0) + 1;
      if (e.hT % HEAL_T === 0) {
        let n = 0;
        for (const o of s.enemies) if (!o.dead && !o.boss && !o.under && o.hp < o.maxHp && Math.hypot(o.x - e.x, o.y - e.y) <= HEAL_R) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * HEAL_K); n++; }
        fx(s, 'heal', { x: e.x, y: e.y, n }); if (n) { s.healed = (s.healed || 0) + n; snd(s, 'heal'); }
      }
    }
    if (ENEMIES[e.id].burrow) { // ケラ: 地上 150 フレーム → 地中 60 フレーム（狙われず、速い）
      e.bT = (e.bT || 0) + 1;
      if (!e.under && e.bT >= 150) { e.under = true; e.bT = 0; e.slowNow = 0; e.web = 0; e.poison = 0; fx(s, 'dig', { x: e.x, y: e.y }); }
      else if (e.under && e.bT >= 60) { e.under = false; e.bT = 0; fx(s, 'dig', { x: e.x, y: e.y, up: true }); snd(s, 'dig'); }
    }
    if (ENEMIES[e.id].hop) { // バッタ: HOP_P フレームごとに HOP_L フレーム跳ぶ（宙＝飛ぶ虫あつかい、速い）。蜘蛛の糸にかかっている間は跳べない
      e.jT = (e.jT || 0) + 1;
      const k = e.jT % HOP_P, up = k >= HOP_P - HOP_L && !(e.web > 0);
      if (up && !e.fly) { e.fly = true; e.slowNow = 0; fx(s, 'hop', { x: e.x, y: e.y }); }
      else if (!up && e.fly) { e.fly = false; fx(s, 'land', { x: e.x, y: e.y }); }
    }
    e.d += e.spd * (e.curl > 0 ? 1.6 : 1) * (e.under ? 1.8 : e.fly && ENEMIES[e.id].hop ? HOP_K : 1 - e.slowNow);
    const p = posAt(s.paths[e.path], e.d); e.x = p.x; e.y = p.y; e.ang = p.ang;
    if (ENEMIES[e.id].centi) { // 大ムカデ: 体の節は道の少し後ろ。体力が半分を切ると一度だけ怒って MUKADE_RAGE 倍の速さ
      e.segs = []; for (let i = 1; i <= MUKADE_SEG; i++) { const q = posAt(s.paths[e.path], Math.max(0, e.d - i * 7)); e.segs.push({ x: q.x, y: q.y, ang: q.ang }); }
      if (!e.rage && e.hp < e.maxHp * 0.5) { e.rage = true; e.spd *= MUKADE_RAGE; fx(s, 'rage', { x: e.x, y: e.y }); snd(s, 'boss'); }
    }
    if (e.flash > 0) e.flash--;
    if (e.d >= s.paths[e.path].total) {
      e.dead = true; e.leaked = true;
      const L = ENEMIES[e.id].leak ?? 1;
      if (ENEMIES[e.id].bonusBug) { fx(s, 'goldAway', { x: e.x, y: e.y }); continue; }
      s.lives = Math.max(0, s.lives - L); s.leaks += L;
      snd(s, 'leak'); fx(s, 'leak', { x: e.x, y: e.y, n: L });
      if (s.lives <= 0) { s.over = 'lose'; snd(s, 'lose'); }
    }
  }
  // 番人
  const busy = s.enemies.length > 0 || s.spawnQ.length > 0;
  // 風鈴: 範囲の中の攻める番人の間隔を chime 倍に（いちばん強い1つだけ効く）
  for (const t of s.towers) t.chime = 1;
  // カメムシの雲
  for (const k of s.stinks || []) k.t--;
  if (s.stinks) s.stinks = s.stinks.filter(k => k.t > 0);
  for (const t of s.towers) { t.stunk = false; for (const k of s.stinks || []) if (Math.hypot(t.x - k.x, t.y - k.y) <= STINK_R + 6) { t.stunk = true; break; } }
  for (const b of s.towers) if (TOWERS[b.id].kind === 'buff') {
    const R = stats(b).range, k = TOWERS[b.id].chime[b.lv - 1];
    for (const t of s.towers) { const kd = TOWERS[t.id].kind; if (t !== b && kd !== 'buff' && kd !== 'farm' && kd !== 'aura' && Math.hypot(t.x - b.x, t.y - b.y) <= R + 2) t.chime = Math.min(t.chime, k); }
    if (busy && (s.f + b.uid * 37) % 120 === 0) fx(s, 'chime', { x: b.x, y: b.y, r: R });
  }
  for (const t of s.towers) {
    const d = TOWERS[t.id];
    if (d.kind === 'farm') { // 露草: 波のあいだだけ露を集める
      if (t.anim > 0) t.anim--;
      if (busy && !(t.stunk && s.f % 2) && --t.cd <= 0) { t.cd = d.rate; const y = Math.round(d.yield[t.lv - 1] * (t.sun ? SUN_FARM : 1)); s.dew += y; s.farmed = (s.farmed || 0) + y; t.anim = 24; fx(s, 'dew', { x: t.x, y: t.y, n: y }); snd(s, 'dew'); }
      continue;
    }
    if (d.kind === 'aura' || d.kind === 'buff') continue;
    if (t.anim > 0) t.anim--;
    if (t.cd > 0) { if (!(t.stunk && s.f % 2)) t.cd--; continue; }
    const S = stats(t);
    const tg = d.kind === 'web' ? webTarget(s, t, S.range) : target(s, t, S.range, d.air);
    if (!tg) continue;
    t.ang = Math.atan2(tg.y - t.y, tg.x - t.x);
    t.cd = s.sunT > 0 ? Math.round(S.rate / SUNNY_K) : S.rate; t.anim = 12;
    if (d.kind === 'single') { damage(s, tg, S.dmg, t); fx(s, 'tongue', { x: t.x, y: t.y, x2: tg.x, y2: tg.y }); snd(s, 'tongue'); }
    else if (d.kind === 'beam') { damage(s, tg, S.dmg, t, true); fx(s, 'hit', { x: tg.x, y: tg.y, n: Math.round(S.dmg), big: true }); fx(s, 'beam', { x: t.x, y: t.y - 4, x2: tg.x, y2: tg.y, lv: t.lv }); snd(s, 'beam'); }
    else if (d.kind === 'slash') {
      const near = s.enemies.filter(e => !e.dead && !e.fly && !e.under && Math.hypot(e.x - t.x, e.y - t.y) < S.range + e.r).sort((a, b) => b.d - a.d).slice(0, 2);
      for (const e of near) {
        if (!e.boss && e.hp <= e.maxHp * d.execute) { damage(s, e, e.hp + 999, t, true); fx(s, 'hit', { x: e.x, y: e.y, n: '斬', big: true }); }
        else damage(s, e, S.dmg, t);
      }
      fx(s, 'slash', { x: t.x, y: t.y, ang: t.ang, r: S.range }); snd(s, 'slash');
    }
    else if (d.kind === 'web') { damage(s, tg, S.dmg, t, true); tg.web = S.webT; tg.webK = Math.max(tg.web > 0 ? tg.webK || 0 : 0, S.web); fx(s, 'web', { x: t.x, y: t.y - 3, x2: tg.x, y2: tg.y }); snd(s, 'tongue'); }
    else if (d.kind === 'splash') { s.shots.push({ x: t.x, y: t.y - 4, tx: tg.x, ty: tg.y, tgt: tg, dmg: S.dmg, splash: S.splash, from: t, sp: 2.8 }); snd(s, 'buzz'); }
    else if (d.kind === 'poison') {
      let n = 0;
      for (const e of s.enemies) if (!e.dead && !e.fly && !e.under && Math.hypot(e.x - t.x, e.y - t.y) < S.range + e.r) { e.poison = d.dur; e.pdps = Math.max(e.pdps, S.dps); e.poisonBy = t; n++; }
      fx(s, 'spore', { x: t.x, y: t.y, r: S.range }); snd(s, 'spore');
    }
  }
  // ハチ
  for (const q of s.shots) {
    if (q.tgt && !q.tgt.dead) { q.tx = q.tgt.x; q.ty = q.tgt.y; }
    const dx = q.tx - q.x, dy = q.ty - q.y, dd = Math.hypot(dx, dy);
    if (dd <= q.sp) {
      q.dead = true;
      for (const e of s.enemies) if (!e.dead && Math.hypot(e.x - q.tx, e.y - q.ty) < q.splash + e.r) damage(s, e, q.dmg, q.from);
      fx(s, 'sting', { x: q.tx, y: q.ty, r: q.splash }); snd(s, 'sting');
    } else { q.x += dx / dd * q.sp; q.y += dy / dd * q.sp; }
  }
  s.shots = s.shots.filter(q => !q.dead);
  s.enemies = s.enemies.filter(e => !e.dead);
  // 勝ち
  if (!s.over && s.wave >= s.waves.length && !s.spawnQ.length && !s.enemies.length) { s.over = 'win'; snd(s, 'win'); }
}

// クモ: まだ糸のついていない虫から、いちばん先にいるものを狙う
function webTarget(s, t, range) {
  let best = null, bv = -Infinity;
  for (const e of s.enemies) {
    if (e.dead || e.under || Math.hypot(e.x - t.x, e.y - t.y) > range + e.r) continue;
    const v = e.d - (e.web > 20 ? 10000 : 0) + (e.fly ? 30 : 0);
    if (v > bv) { bv = v; best = e; }
  }
  return best;
}
function target(s, t, range, air) {
  let best = null, bv = -Infinity;
  for (const e of s.enemies) {
    if (e.dead || e.under || (e.fly && !air)) continue;
    if (Math.hypot(e.x - t.x, e.y - t.y) > range + e.r) continue;
    const v = t.mode === 'first' ? e.d : t.mode === 'last' ? -e.d : e.hp;
    if (v > bv) { bv = v; best = e; }
  }
  return best;
}

function spawn(s, id, path, d, hm) {
  const E = ENEMIES[id];
  const hp = Math.round(E.hp * hm);
  const p = posAt(s.paths[path], d);
  const e = { uid: s.uid++, id, path, d, x: p.x, y: p.y, ang: p.ang, hp, maxHp: hp, spd: E.spd, armor: E.armor || 0, fly: !!E.fly, boss: !!E.boss, r: E.r, poison: 0, pdps: 0, slowNow: 0, flash: 0, hm, wob: (s.uid * 37) % 100 };
  s.enemies.push(e);
  if (E.boss) fx(s, 'bossIn', { id });
  return e;
}

function damage(s, e, amt, by, pierce, quiet) {
  if (e.dead || e.under) return;
  if (!quiet && !e.curl && !e.curlCd && ENEMIES[e.id].curl) { e.curl = 60; e.armor += 5; fx(s, 'curl', { x: e.x, y: e.y }); }
  const d = pierce ? amt : Math.max(1, amt - e.armor);
  e.hp -= d;
  if (by) by.dmgDone += d;
  if (!quiet) e.flash = 4;
  if (e.hp <= 0) {
    e.dead = true; s.kills++; if (e.id === 'gold') s.goldKills = (s.goldKills || 0) + 1;
    if (by) { by.kills++; if (by.kills === VET[0] || by.kills === VET[1]) { fx(s, 'vet', { x: by.x, y: by.y, rank: vetRank(by) }); snd(s, 'buddy'); } }
    const E = ENEMIES[e.id];
    s.dew += E.dew;
    if (E.bonusBug) { s.goldGot = (s.goldGot || 0) + 1; fx(s, 'goldGot', { x: e.x, y: e.y, n: E.dew }); snd(s, 'buddy'); }
    fx(s, 'kill', { x: e.x, y: e.y, id: e.id, dew: E.dew }); snd(s, e.boss ? 'bossdie' : 'squish');
    // まとめて退治: 12フレームのうちに続けて倒すと数える。3・5・8・12匹目で露のおまけ（その数だけ）
    if (s.f - (s.lastKillF ?? -99) <= 12) s.multiN++; else s.multiN = 1;
    s.lastKillF = s.f;
    if ([3, 5, 8, 12].includes(s.multiN)) { s.dew += s.multiN; s.bestMulti = Math.max(s.bestMulti || 0, s.multiN); fx(s, 'multi', { x: e.x, y: e.y, n: s.multiN }); snd(s, 'buddy'); }
    if (E.stink) { s.stinks.push({ x: e.x, y: e.y, t: STINK_T }); fx(s, 'stink', { x: e.x, y: e.y }); snd(s, 'spore'); }
    if (E.split) for (let i = 0; i < 2; i++) spawn(s, E.split, e.path, Math.max(0, e.d - 6 - i * 8), e.hm);
    // 大きな露の玉が落ちることがある（7%・親分は必ず）。マウスでなぞると拾える
    const hh = ((s.kills * 2654435761) ^ (s.wave * 40503)) >>> 0;
    if (!E.bonusBug && (e.boss || hh % 1000 < 70)) {
      (s.drops || (s.drops = [])).push({ x: e.x, y: e.y, t: 0, v: e.boss ? 30 + s.wave * 2 : 4 + Math.floor(s.wave * 0.6) });
      fx(s, 'dropOut', { x: e.x, y: e.y });
    }
  }
}
// 落ちた露を拾う（マウスの位置）。拾えた数を返す
export const DROP_LIFE = 480;
export function collectDrops(s, x, y) {
  if (!s.drops || !s.drops.length || s.over) return 0;
  let n = 0;
  for (let i = s.drops.length - 1; i >= 0; i--) {
    const d = s.drops[i];
    if (Math.hypot(d.x - x, d.y - 4 - y) > 13) continue;
    s.drops.splice(i, 1); s.dew += d.v; s.dropsGot = (s.dropsGot || 0) + 1; n++;
    fx(s, 'dropGot', { x: d.x, y: d.y, v: d.v }); snd(s, 'drop');
  }
  return n;
}

// 夕立: 虫みんなに雨粒を当てて、しばらく遅くする
export const RAIN_CD = 60 * 50, RAIN_FIRST = 60 * 20, RAIN_TIME = 60 * 5;
export function rainDmg(s) { return 12 + s.wave * 3; }
export function castRain(s) {
  if (s.over || s.rainCd > 0 || s.firstWait) { snd(s, 'no'); return false; }
  s.rainCd = RAIN_CD; s.rainT = RAIN_TIME; s.rains++;
  const dmg = rainDmg(s);
  for (const e of [...s.enemies]) { if (!e.dead) { damage(s, e, e.fly ? dmg * 1.5 : dmg, null, true); if (!e.dead) fx(s, 'hit', { x: e.x, y: e.y, n: Math.round(e.fly ? dmg * 1.5 : dmg) }); } }
  snd(s, 'rain'); fx(s, 'rain', {});
  return true;
}

// 日だまり: しばらくのあいだ、番人みんなの手が速くなる（畑の露は変わらない）
export const SUN_CD = 60 * 60, SUN_FIRST = 60 * 30, SUN_TIME = 60 * 8, SUNNY_K = 1.6;
export function castSun(s) {
  if (s.over || s.sunCd > 0 || s.firstWait || !s.towers.length) { snd(s, 'no'); return false; }
  s.sunCd = SUN_CD; s.sunT = SUN_TIME; s.suns++;
  for (const t of s.towers) if (t.cd > 0 && TOWERS[t.id].kind !== 'farm' && TOWERS[t.id].kind !== 'aura') t.cd = Math.round(t.cd / SUNNY_K);
  snd(s, 'sunny'); fx(s, 'sunny', {});
  return true;
}

// つぶて: 虫をクリックすると小石を投げる。PEB_MAX 個まで持てて、PEB_CD フレームに1個もどる
export const PEB_MAX = 3, PEB_CD = 100, PEB_FLY = 11, PEB_R = 16, PEB_BACK = 9, PEB_BONUS = 2;
export function pebDmg(s) { return Math.round(7 + s.wave * 1.6); }
export function pebTarget(s, x, y) { // いちばん近い虫（地中の虫には当てられない）
  let best = null, bv = Infinity;
  for (const e of s.enemies) { if (e.dead || e.under) continue; const v = Math.hypot(e.x - x, e.y - y) - e.r; if (v < 8 && v < bv) { bv = v; best = e; } }
  return best;
}
export function throwPeb(s, x, y) {
  if (s.over) return false;
  const e = pebTarget(s, x, y); if (!e) return false;
  if (s.peb <= 0) { snd(s, 'no'); fx(s, 'pebNo', { x, y }); return false; }
  s.peb--; s.pebs.push({ tgt: e, x0: s.goal ? OX + s.goal[0] * T + 8 : x, y0: s.goal ? OY + s.goal[1] * T + 4 : y + 60, x: e.x, y: e.y, t: 0 });
  s.pebThrown = (s.pebThrown || 0) + 1; snd(s, 'throw');
  return true;
}
function updatePebs(s) {
  if (s.peb < PEB_MAX && ++s.pebT >= PEB_CD) { s.pebT = 0; s.peb++; }
  if (!s.pebs.length) return;
  for (const q of s.pebs) {
    if (!q.tgt.dead) { q.x = q.tgt.x; q.y = q.tgt.y; }
    if (++q.t < PEB_FLY) continue;
    q.dead = true;
    const dmg = pebDmg(s), k0 = s.kills;
    snd(s, 'peb'); fx(s, 'peb', { x: q.x, y: q.y });
    for (const e of [...s.enemies]) {
      if (e.dead || e.under || Math.hypot(e.x - q.x, e.y - q.y) > PEB_R + e.r) continue;
      const d = e === q.tgt ? dmg : Math.round(dmg / 2);
      damage(s, e, d, null, false); fx(s, 'hit', { x: e.x, y: e.y, n: Math.max(1, d - e.armor), big: e === q.tgt });
      if (!e.dead && !e.boss && e === q.tgt) e.d = Math.max(0, e.d - PEB_BACK); // 当たった虫は少しもどる
    }
    const n = s.kills - k0;
    if (n > 0) { s.dew += n * PEB_BONUS; s.pebKills = (s.pebKills || 0) + n; fx(s, 'pebKill', { x: q.x, y: q.y, n: n * PEB_BONUS }); }
  }
  s.pebs = s.pebs.filter(q => !q.dead);
}

export function stars(s) { return s.over !== 'win' ? 0 : s.lives >= 18 ? 3 : s.lives >= 10 ? 2 : 1; }
export { STAGES, spawn };
