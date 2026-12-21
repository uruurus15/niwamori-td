// mukade.mjs — 大ムカデ: 10面の最後の波の親分。体の節 MUKADE_SEG が道の後ろに並ぶ。体力が半分を切ると一度だけ MUKADE_RAGE 倍の速さ
import { newGame, step, spawn, callWave, MUKADE_SEG, MUKADE_RAGE } from '../src/sim.js';
import { STAGES, ENEMIES } from '../src/data.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const st = STAGES.findIndex(x => x.id === 10);
if (STAGES[st].boss !== 'mukade') NG('10面の親分 ' + STAGES[st].boss);
const s = newGame(st); s.spawnQ = []; s.enemies = [];
const e = spawn(s, 'mukade', 0, 40, 1);
for (let i = 0; i < 5; i++) step(s);
if (!e.segs || e.segs.length !== MUKADE_SEG) NG('節 ' + (e.segs && e.segs.length));
const v0 = e.spd;
if (e.rage) NG('はじめから怒っている');
e.hp = e.maxHp * 0.49; step(s);
if (!e.rage) NG('怒らない');
if (Math.abs(e.spd - v0 * MUKADE_RAGE) > 1e-9) NG('速さ ' + e.spd);
step(s); step(s);
if (Math.abs(e.spd - v0 * MUKADE_RAGE) > 1e-9) NG('二度怒った ' + e.spd);
console.log(bad ? `mukade ${bad} NG` : `mukade OK（節 ${MUKADE_SEG}・怒ると ${MUKADE_RAGE} 倍）`);
if (bad) process.exitCode = 1;
