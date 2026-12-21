// batta.mjs — バッタ: HOP_P ごとに跳ぶ。跳んでいる間は宙（地上だけの番人は当たらない）で、歩くより速く進む
import { newGame, step, spawn, HOP_P, HOP_L, HOP_K } from '../src/sim.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const s = newGame(5); s.waveIdx = 0; s.enemies = []; s.towers = [];
const e = spawn(s, 'batta', 0, 0, 1);
let air = 0, walkD = 0, airD = 0, hops = 0, was = false;
for (let f = 0; f < HOP_P * 3; f++) {
  const d0 = e.d; step(s);
  if (e.dead) break;
  if (e.fly) { air++; airD += e.d - d0; } else walkD += e.d - d0;
  if (e.fly && !was) hops++; was = e.fly;
}
if (hops < 2) NG('跳ばない ' + hops);
if (Math.abs(air - hops * HOP_L) > HOP_L) NG('跳んでいる長さがちがう ' + air);
if (!(airD / air > (walkD / (HOP_P * 3 - air)) * (HOP_K - 0.5))) NG('跳ぶと速くならない');
console.log(bad ? `batta ${bad} NG` : `batta OK（${hops}回跳んで 宙 ${air} フレーム・1回 ${(airD / hops).toFixed(1)}px）`);
if (bad) process.exitCode = 1;
