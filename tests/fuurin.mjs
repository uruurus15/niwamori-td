// fuurin.mjs — 風鈴: 範囲の中の番人の手が chime 倍の間隔に。2つ置いても重ならない。範囲の外には効かない
import { newGame, step, callWave, place } from '../src/sim.js';
import { TOWERS, T } from '../src/data.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
function frogSpot(s) { for (let r = 0; r < 12; r++) for (let c = 2; c < 24; c++) if (place(s, 'frog', c, r)) return [c, r]; return null; }
function near(s, id, c0, r0, maxD, minD = 1) { // (c0,r0) から maxD マス以内に置く
  for (let d = minD; d <= maxD; d++) for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) if (Math.max(Math.abs(dc), Math.abs(dr)) === d && place(s, id, c0 + dc, r0 + dr)) return true;
  return false;
}
function shots(nChime, far = false) {
  const s = newGame(0); s.dew = 9999;
  const [c, r] = frogSpot(s);
  for (let i = 0; i < nChime; i++) if (!near(s, 'fuurin', c, r, far ? 9 : 2, far ? 6 : 1)) NG('風鈴を置けない');
  callWave(s);
  let n = 0; const t = s.towers[0];
  for (let i = 0; i < 60 * 30 && !n; i++) { const a = t.anim; step(s); if (t.anim === 12 && a !== 12) n = t.cd; s.lives = 20; for (const e of s.enemies) e.hp = Math.max(e.hp, 1e6); }
  return { n, chime: t.chime }; // n = 撃ったあとの待ち
}
const a = shots(0), b = shots(1), c2 = shots(2), f = shots(1, true);
if (!(a.n > 5)) NG('カエルが撃たない ' + a.n);
const k = TOWERS.fuurin.chime[0];
if (Math.abs(b.n - Math.round(a.n * k)) > 1) NG(`風鈴で速くならない ${a.n} → ${b.n}`);
if (b.chime !== k) NG('chime ' + b.chime);
if (c2.chime !== k || Math.abs(c2.n - b.n) > 1) NG(`2つで重なった ${b.n} / ${c2.n}`);
if (f.chime !== 1 || Math.abs(f.n - a.n) > 1) NG(`遠い風鈴が効いた ${a.n} / ${f.n}`);
console.log(bad ? `fuurin ${bad} NG` : `fuurin OK（カエルの間隔 ${a.n} → ${b.n} フレーム・2つでも ${c2.n}）`);
if (bad) process.exitCode = 1;
