// kame.mjs — カメムシ: 倒すとくさい雲が STINK_T 残る。雲の中（STINK_R）の番人は2フレームに1度しか手が進まない。雲の外の番人はふつう。雲は時間で消える
import { newGame, step, place, STINK_T, STINK_R } from '../src/sim.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const s = newGame(5); s.dew = 9999;
let a = null, b = null;
for (let r = 0; r < 12 && !b; r++) for (let c = 1; c < 25 && !b; c++) if (place(s, 'frog', c, r)) { const t = s.towers[s.towers.length - 1]; if (!a) a = t; else if (Math.hypot(t.x - a.x, t.y - a.y) > STINK_R + 40) b = t; else { s.towers.pop(); } }
if (!a || !b) NG('番人を置けない');
// 番人 a の上でカメムシが倒れたことにする（雲を直に置く）
s.enemies = []; s.spawnQ = [];
s.stinks.push({ x: a.x, y: a.y, t: STINK_T });
a.cd = 40; b.cd = 40;
for (let i = 0; i < 20; i++) step(s);
if (!a.stunk) NG('雲の中の番人が鈍らない');
if (b.stunk) NG('雲の外の番人が鈍った');
if (!(a.cd >= 28 && a.cd <= 31)) NG('雲の中の待ち ' + a.cd);
if (b.cd !== 20) NG('雲の外の待ち ' + b.cd);
const ac = a.cd, bc = b.cd;
for (let i = 0; i < STINK_T; i++) step(s);
if (s.stinks.length) NG('雲が消えない');
if (a.stunk) NG('雲が消えても鈍いまま');
// 本当に倒すと雲が出る
{ const g = newGame(5); g.stinks = []; const before = g.kills; g.enemies = []; g.spawnQ = [];
  const { spawnBug } = await import('../src/sim.js').then(m => ({ spawnBug: m.spawn }));
  if (spawnBug) { const e = spawnBug(g, 'kame', 0, 20, 1); e.hp = 1; g.dew = 9999; for (let r = 0; r < 12; r++) for (let c = 1; c < 25; c++) place(g, 'frog', c, r); for (let i = 0; i < 600 && !g.stinks.length; i++) step(g); if (!g.stinks.length) NG('倒しても雲が出ない'); }
}
console.log(bad ? `kame ${bad} NG` : `kame OK（雲の中の待ち 40→${ac}・外 40→${bc} / 20フレーム）`);
if (bad) process.exitCode = 1;
