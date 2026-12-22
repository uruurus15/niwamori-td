// node tests/test.js … 全ステージをボットで遊ばせて、勝てるか・置かないと負けるか・数値が壊れないかを見る
import { newGame, step, stars } from '../src/sim.js';
import { STAGES, makeWaves, COLS, ROWS } from '../src/data.js';
import { makeBot } from './bot.js';

let bad = 0; const NG = (...a) => { bad++; console.log('NG', ...a); };
const PLANS = {
  ふつう: ['frog', 'frog', 'scare', 'hive', 'frog', 'mush', 'lens', 'hive', 'scare', 'lens', 'mush', 'frog'],
  カエルだけ: ['frog'],
  カマキリ入り: ['frog', 'frog', 'scare', 'kama', 'hive', 'mush', 'lens', 'kama', 'scare', 'lens', 'hive', 'frog'],
  クモ入り: ['frog', 'frog', 'kumo', 'hive', 'frog', 'mush', 'lens', 'hive', 'kumo', 'lens', 'mush', 'frog'],
};
function run(si, bot) {
  const s = newGame(si);
  for (let f = 0; f < 60 * 60 * 25 && !s.over; f++) {
    if (bot) bot(s);
    step(s);
    for (const e of s.enemies) if (!Number.isFinite(e.x) || !Number.isFinite(e.hp)) { NG('NaN', si, e.id); return s; }
  }
  if (!s.over) NG('終わらない', si);
  return s;
}
for (let si = 0; si < STAGES.length; si++) {
  const st = STAGES[si];
  // 道がつながっているか
  const s0 = newGame(si);
  for (const P of s0.paths) for (const g of P.seg) if (g.a.x !== g.b.x && g.a.y !== g.b.y) NG('斜めの道', si);
  const none = run(si, null);
  if (none.over !== 'lose') NG('置かなくても勝てた', si);
  const row = [];
  for (const [nm, plan] of Object.entries(PLANS)) {
    const s = run(si, makeBot(plan));
    row.push(`${nm}: ${s.over === 'win' ? '勝ち★' + stars(s) : '負け 波' + s.wave + '/' + s.waves.length} 命${s.lives} 番人${s.towers.length}`);
  }
  const lazy = run(si, makeBot(PLANS.ふつう, { noUp: true, lazy: true }));
  row.push(`強化なし・のんびり: ${lazy.over === 'win' ? '勝ち★' + stars(lazy) : '負け 波' + lazy.wave} 命${lazy.lives}`);
  console.log(`${st.id} ${st.name}  ` + row.join(' / '));
}
console.log(bad ? `${bad} NG` : 'all OK');
await import('./drops.mjs'); // 落ちる露の玉
await import('./heal.mjs'); // テントウムシ
await import('./sun.mjs'); // 日だまり
await import('./vet.mjs'); // 名人
await import('./batta.mjs'); // バッタ
await import('./fuurin.mjs'); // 風鈴
await import('./kame.mjs'); // カメムシ
await import('./mukade.mjs'); // 大ムカデ
await import('./pebble.mjs'); // つぶて
await import('./render-smoke.mjs'); // 描画が止まらないか（偽の canvas）
