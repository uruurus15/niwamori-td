// sun.mjs — 日だまり: SUN_TIME のあいだ番人の手が SUNNY_K 倍速い。番人がいない・最初の待ちでは使えない
import { newGame, step, callWave, place, castSun, SUN_TIME, SUNNY_K, SUN_CD } from '../src/sim.js';
import { TOWERS } from '../src/data.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
function shots(sun) {
  const s = newGame(0);
  let spot = null; for (let r = 0; r < 12 && !spot; r++) for (let c = 0; c < 26 && !spot; c++) if (place(s, 'frog', c, r)) spot = [c, r];
  callWave(s); s.sunCd = 0;
  if (sun && !castSun(s)) NG('日だまりが使えない');
  let n = 0; const t = s.towers[0];
  for (let i = 0; i < SUN_TIME; i++) { const a = t.anim; step(s); if (t.anim === 12 && a !== 12) n++; s.lives = 20; for (const e of s.enemies) e.hp = Math.max(e.hp, 1e6); }
  return n;
}
const lo = shots(false), hi = shots(true);
if (!(lo > 3)) NG('番人が撃たない ' + lo);
if (!(hi >= lo * (SUNNY_K - 0.25))) NG(`日だまりで速くならない ${lo} → ${hi}`);
{ const s = newGame(0); if (castSun(s)) NG('最初の待ちで使えた'); callWave(s); s.sunCd = 0; if (castSun(s)) NG('番人がいないのに使えた'); }
{ const s = newGame(0); for (let r = 0; r < 12 && !s.towers.length; r++) for (let c = 0; c < 26 && !s.towers.length; c++) place(s, 'frog', c, r); callWave(s); s.sunCd = 0; castSun(s); if (s.sunCd !== SUN_CD) NG('待ち時間が入らない'); if (castSun(s)) NG('続けて使えた'); }
// 露草の収穫の待ちは縮まない
{ const s = newGame(0); s.dew = 999; let ok = false; for (let r = 0; r < 12 && !ok; r++) for (let c = 0; c < 26 && !ok; c++) ok = place(s, 'tsuyu', c, r); for (let r = 0; r < 12 && s.towers.length < 2; r++) for (let c = 0; c < 26 && s.towers.length < 2; c++) place(s, 'frog', c, r); callWave(s); for (let i = 0; i < 30; i++) step(s); const f = s.towers.find(t => t.id === 'tsuyu'); const cd0 = f.cd; s.sunCd = 0; castSun(s); if (f.cd !== cd0) NG('露草の待ちが縮んだ ' + cd0 + ' → ' + f.cd); }
console.log(bad ? `sun ${bad} NG` : `sun OK（8秒で ${lo} → ${hi} 回）`);
if (bad) process.exitCode = 1;
