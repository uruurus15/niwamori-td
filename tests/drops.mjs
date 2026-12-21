// drops.mjs — 落ちる露の玉: 出る・拾える・時間で消える・乱数の流れを変えない
import { newGame, step, collectDrops, DROP_LIFE } from '../src/sim.js';
import { makeBot } from './bot.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const PLAN = ['frog', 'frog', 'scare', 'hive', 'frog', 'mush', 'lens', 'hive', 'scare', 'lens', 'mush', 'frog'];
const s = newGame(0), bot = makeBot(PLAN);
let seen = 0, got = 0, maxAge = 0, picked = 0;
for (let f = 0; f < 60 * 60 * 25 && !s.over; f++) {
  bot(s); step(s);
  for (const d of s.drops || []) { maxAge = Math.max(maxAge, d.t); if (d.t === 1) seen++; }
  // 3つに1つだけ拾う（残りは時間で消えるのを見る）
  if (s.drops && s.drops.length && f % 3 === 0) {
    const d = s.drops[0], before = s.dew;
    if (d.t === 30 && seen % 3 === 0) { if (collectDrops(s, d.x, d.y - 4) !== 1 || s.dew !== before + d.v) NG('拾っても露が増えない'); else picked++; }
  }
  got = s.dropsGot || 0;
}
if (seen < 3) NG('露の玉がほとんど出ない ' + seen);
if (maxAge >= DROP_LIFE) NG('露の玉が消えない');
if (got !== picked) NG('拾った数が合わない');
// 遠くでは拾えない
const s2 = newGame(0); s2.drops = [{ x: 100, y: 100, t: 0, v: 5 }];
if (collectDrops(s2, 140, 100) !== 0) NG('遠くで拾えた');
console.log(bad ? `drops ${bad} NG` : `drops OK（出た ${seen}・拾った ${picked}）`);
if (bad) process.exitCode = 1;
