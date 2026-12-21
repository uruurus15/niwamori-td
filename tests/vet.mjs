// vet.mjs — 名人: 番人が VET[0] 匹追い払うと名人（攻撃 VET_MUL[1] 倍）、VET[1] 匹で達人
import { newGame, place, stats, vetRank, VET, VET_MUL } from '../src/sim.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const s = newGame(0); s.dew = 999;
for (let r = 0; r < 12 && !s.towers.length; r++) for (let c = 0; c < 26 && !s.towers.length; c++) place(s, 'frog', c, r);
const t = s.towers[0];
const d0 = stats(t).dmg;
t.kills = VET[0] - 1; if (vetRank(t) !== 0) NG('早すぎる');
t.kills = VET[0]; if (vetRank(t) !== 1) NG('名人にならない');
if (Math.abs(stats(t).dmg / d0 - VET_MUL[1]) > 1e-9) NG('名人の攻撃がちがう');
t.kills = VET[1]; if (vetRank(t) !== 2) NG('達人にならない');
if (Math.abs(stats(t).dmg / d0 - VET_MUL[2]) > 1e-9) NG('達人の攻撃がちがう');
console.log(bad ? `vet ${bad} NG` : `vet OK（${VET[0]}で名人 ×${VET_MUL[1]}・${VET[1]}で達人 ×${VET_MUL[2]}）`);
if (bad) process.exitCode = 1;
