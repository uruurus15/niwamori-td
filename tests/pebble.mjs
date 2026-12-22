// pebble.mjs — つぶて: クリックした虫に当たる・小石は3個でもどる・地中と何もない所には投げない・とどめで露・親分は押しもどらない
import { newGame, step, spawn, throwPeb, pebDmg, PEB_MAX, PEB_CD, PEB_FLY, PEB_BONUS } from '../src/sim.js';
import { ENEMIES } from '../src/data.js';
let bad = 0; const NG = m => { bad++; console.log('NG ' + m); };
const setup = () => { const s = newGame(0); s.cd = 1e9; s.firstWait = false; return s; };
const one = (id, hm) => { const s = setup(), e = spawn(s, id, 0, 80, hm); step(s); const b = setup(), c = spawn(b, id, 0, 80, hm); step(b); // くらべる相手（投げない）
  if (!throwPeb(s, e.x, e.y)) NG(id + ' に投げられない'); for (let i = 0; i < PEB_FLY + 1; i++) { step(s); step(b); } return { s, e, back: c.d - e.d, lost: e.maxHp - e.hp }; };
const a = one('aphid', 50); if (a.lost !== pebDmg(a.s)) NG('傷 ' + a.lost); if (!(a.back > 5)) NG('もどらない ' + a.back);
const b = one('slug', 1); if (!(b.lost > 0) || b.back > 0.5) NG('親分 ' + b.lost + ' ' + b.back);
{ const s = setup(), e = spawn(s, 'aphid', 0, 80, 0.2); step(s); const d0 = s.dew; throwPeb(s, e.x, e.y); for (let i = 0; i < PEB_FLY + 1; i++) step(s); if (!e.dead || s.dew - d0 !== ENEMIES.aphid.dew + PEB_BONUS) NG('とどめの露 ' + (s.dew - d0)); }
{ const s = setup(), e = spawn(s, 'snail', 0, 80, 50); step(s); let n = 0; for (let i = 0; i < 6; i++) if (throwPeb(s, e.x, e.y)) n++; if (n !== PEB_MAX) NG('投げた数 ' + n);
  for (let i = 0; i < PEB_CD + 1; i++) step(s); if (s.peb !== 1) NG('もどった数 ' + s.peb);
  const p = s.peb; if (throwPeb(s, e.x + 60, e.y + 60) || s.peb !== p) NG('何もない所に投げた');
  e.under = true; if (throwPeb(s, e.x, e.y)) NG('地中の虫に投げた'); }
console.log(bad ? `pebble ${bad} NG` : `pebble OK（傷 ${a.lost}・押しもどし ${a.back.toFixed(1)}px・とどめ露 +${PEB_BONUS}）`);
if (bad) process.exitCode = 1;
