// 描画の煙テスト: 偽の canvas で全部の庭を描いて、参照エラーなどで止まらないかを見る
// （data.js の定数の import 忘れで、ししおどしのある庭の描画が止まっていたことがあった）
const noop = () => {};
const grad = { addColorStop: noop };
function fakeCtx() {
  const store = {};
  return new Proxy(store, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => grad;
      if (k === 'measureText') return () => ({ width: 10 });
      if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      if (k === 'canvas') return { width: 480, height: 270 };
      return noop;
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
const fakeCanvas = () => ({ width: 0, height: 0, getContext: () => fakeCtx(), style: {} });
globalThis.document = { createElement: () => fakeCanvas() };
globalThis.performance = globalThis.performance || { now: () => Date.now() };
const { createRenderer } = await import('../src/render.js');
const { newGame, step, place, upgrade, callWave } = await import('../src/sim.js');
const { STAGES, TOWERS } = await import('../src/data.js');
let ng = 0;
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
console.log(ng ? `${ng} NG` : 'render OK');
if (ng) process.exitCode = 1;
