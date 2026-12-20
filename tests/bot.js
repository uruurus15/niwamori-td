// 検証用ボット: 道をよく見張れるマスに番人を置き、余ったら強化する
import { TOWERS, COLS, ROWS } from '../src/data.js';
import { place, upgrade, canPlace, tileCenter, posAt, stats, callWave } from '../src/sim.js';

export function makeBot(plan, opts = {}) {
  let i = 0, a = 0, samples = null;
  const upEvery = opts.upEvery ?? 3;
  return function bot(s) {
    if (!samples) { samples = []; for (const P of s.paths) for (let d = 0; d < P.total; d += 6) samples.push(posAt(P, d)); }
    if (s.firstWait && s.f > 60) callWave(s);
    if (opts.lazy && s.f % 120) return;
    const id = plan[i % plan.length], cost = TOWERS[id].cost;
    // 強化の順番（数回に1回）
    if (a % upEvery === upEvery - 1 && !opts.noUp) {
      const cand = s.towers.filter(t => t.lv < 3).sort((x, y) => y.dmgDone - x.dmgDone)[0];
      if (cand) { if (upgrade(s, cand)) a++; return; }
    }
    if (s.dew < cost) return;
    let best = null, bv = 0;
    const R = TOWERS[id].range;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (!canPlace(s, c, r)) continue;
      const p = tileCenter(c, r);
      let v = 0;
      for (const q of samples) if (Math.hypot(q.x - p.x, q.y - p.y) < R) v++;
      if (v > bv) { bv = v; best = [c, r]; }
    }
    if (best) place(s, id, best[0], best[1]);
    i++; a++;
  };
}
