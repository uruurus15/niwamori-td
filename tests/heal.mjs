// heal.mjs — テントウムシ: HEAL_T ごとに近くの虫を治す、遠くと親分は治さない
import { newGame, step, callWave, HEAL_T, HEAL_K } from '../src/sim.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const s = newGame(4);
callWave(s);
for (let i = 0; i < 400 && s.enemies.filter(e => !e.dead).length < 3; i++) step(s);
const live = s.enemies.filter(e => !e.dead);
if (live.length < 3) { NG('虫が出てこない'); }
else {
  const [t, near, far] = live;
  t.id = 'tento'; t.hT = 0;
  // ならべ直す: near は同じ場所、far は道の遠く。どちらも体力を減らしておく
  near.d = t.d; far.d = t.d + 200; near.hp = near.maxHp * 0.5; far.hp = far.maxHp * 0.5;
  for (const e of live.slice(3)) e.dead = true;
  for (let i = 0; i < HEAL_T; i++) { step(s); near.d = t.d; far.d = t.d + 200; }
  if (!(near.hp > near.maxHp * 0.5)) NG('近くの虫が治らない');
  if (Math.abs(near.hp - near.maxHp * (0.5 + HEAL_K)) > 0.01 * near.maxHp) NG('治る量がちがう ' + (near.hp / near.maxHp).toFixed(3));
  if (far.hp > far.maxHp * 0.5 + 1e-9) NG('遠くの虫まで治った');
}
console.log(bad ? `heal ${bad} NG` : 'heal OK');
if (bad) process.exitCode = 1;
