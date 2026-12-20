// ach.js — 実績（save.ach に取った時刻）。c は一つの庭の結果（なければ記録だけで調べる）
import { STAGES } from './data.js';
const st = sv => sv.stars || {};
export const ACH = [
  { id: 'first', name: 'はじめての番', desc: '最初の庭を守りきる', test: sv => !!st(sv)[1] },
  { id: 'star3', name: '三つ星の庭', desc: 'どこかの庭で星 3 つをとる', test: sv => Object.values(st(sv)).some(n => n >= 3) },
  { id: 'all', name: '庭めぐり', desc: 'すべての庭を守りきる', test: sv => STAGES.every(x => st(sv)[x.id]) },
  { id: 'allStar3', name: '名庭師', desc: 'すべての庭で星 3 つをとる', test: sv => STAGES.every(x => st(sv)[x.id] >= 3) },
  { id: 'perfect', name: '葉っぱ一枚も', desc: '命を一つも減らさずに庭を守りきる', test: (sv, c) => !!(c.win && c.lives >= c.maxLives) },
  { id: 'kills', name: '虫よけ名人', desc: '一つの庭で虫を 300 匹追い払う', test: (sv, c) => (c.kills || 0) >= 300 },
  { id: 'gold', name: '金色の客', desc: '金色のチョウを追い払う', test: (sv, c) => (c.gold || 0) > 0 },
  { id: 'buddy', name: 'なかよし番人', desc: '番人の組み合わせを作る', ev: 'buddy' },
  { id: 'lv3', name: '育てあげた', desc: '番人を最後まで強くする', test: (sv, c) => !!c.lv3 },
  { id: 'spend', name: '露を惜しまず', desc: '一つの庭で露を 3000 使う', test: (sv, c) => (c.spent || 0) >= 3000 },
  { id: 'end20', name: '終わらない庭', desc: '終わりのない庭で 20 波しのぐ', test: sv => (sv.endless || 0) >= 20 },
  { id: 'end40', name: '庭の守り神', desc: '終わりのない庭で 40 波しのぐ', test: sv => (sv.endless || 0) >= 40 },
];
export function checkAch(sv, c = {}, ev = '') {
  sv.ach = sv.ach || {};
  const got = [];
  for (const a of ACH) if (!sv.ach[a.id] && ((a.test && a.test(sv, c)) || (a.ev && a.ev === ev))) { sv.ach[a.id] = Date.now(); got.push(a); }
  return got;
}
