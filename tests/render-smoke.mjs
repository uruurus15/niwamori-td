// 描画の煙テスト: 偽の canvas で全部の庭を描いて、参照エラーなどで止まらないかを見る
// （data.js の定数の import 忘れで、ししおどしのある庭の描画が止まっていたことがあった）
import { installDom, fakeCanvas } from './fakecanvas.mjs';
installDom();
const { createRenderer } = await import('../src/render.js');
const { newGame, step, place, upgrade, callWave } = await import('../src/sim.js');
const { STAGES, TOWERS } = await import('../src/data.js');
let ng = 0;
const { drawTower } = await import('../src/guards.js');
for (const id of Object.keys(TOWERS)) for (const lv of [1, 2, 3]) drawTower(fakeCanvas().getContext('2d'), { id, x: 9, y: 9, lv, ang: 1, anim: 9, kills: 200 }, 5);
const R = createRenderer(fakeCanvas());
for (let i = 0; i < STAGES.length + 1; i++) {
  let s;
  try { s = newGame(i); } catch (e) { continue; }
  s.dew = 99999;
  const ids = Object.keys(TOWERS); let k = 0;
  for (let r = 0; r < 18 && k < ids.length * 2; r++) for (let c = 0; c < 26 && k < ids.length * 2; c++) { const t = place(s, ids[k % ids.length], c, r); if (t) { if (k % 2) { upgrade(s, t); upgrade(s, t); } k++; } }
  callWave(s);
  try {
    for (let f = 0; f < 900; f++) { step(s); if (f % 15 === 0) { if (R.tick) R.tick(s); R.draw(s, {}); } if (s.over) break; }
    R.draw(s, { selected: s.towers[0] });
    s.over = 'win'; for (let f = 0; f < 140; f++) { R.tick(s); if (f % 10 === 0) R.draw(s, {}); } // 勝ったときのお祝い
  } catch (e) { ng++; console.log('NG render stage', i + 1, e.message); }
}
R.title();
console.log(ng ? `${ng} NG` : 'render OK');
if (ng) process.exitCode = 1;
