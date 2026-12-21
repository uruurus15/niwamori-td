// data.js — 番人（塔）・虫（敵）・ステージの数値

export const T = 16, COLS = 26, ROWS = 16, OX = 0, OY = 14;
export const VW = 480, VH = 270;

// 番人
export const TOWERS = {
  frog:  { name: 'カエル', desc: '舌でひとつずつ狙う。飛ぶ虫にも届く', cost: 50, range: 50, rate: 34, dmg: 8, air: true, kind: 'single', color: '#6ab04c' },
  hive:  { name: 'ハチの巣', desc: 'ハチを飛ばし、まわりごと刺す', cost: 85, range: 58, rate: 64, dmg: 11, splash: 22, air: true, kind: 'splash', color: '#f0b030' },
  scare: { name: 'かかし', desc: 'まわりの虫を遅くする（飛ぶ虫には効かない）', cost: 55, range: 40, slow: 0.42, air: false, kind: 'aura', color: '#c89a5a' },
  mush:  { name: '毒キノコ', desc: '胞子でまわりを毒にする。殻を通す', cost: 90, range: 42, rate: 70, dps: 13, dur: 150, air: false, kind: 'poison', color: '#b060d0' },
  tsuyu: { name: '露草', desc: '虫が来ているあいだ、露を少しずつ集める。攻撃はしない', cost: 70, range: 0, rate: 480, yield: [7, 11, 16], air: false, kind: 'farm', color: '#5a8ae8' },
  kama:  { name: 'カマキリ', desc: '近くの地の虫を2匹まとめて斬る。弱った虫（体力2割以下）はひと太刀', cost: 85, range: 38, rate: 44, dmg: 22, air: false, kind: 'slash', execute: 0.2, color: '#8ac840' },
  kumo:  { name: 'クモ', desc: '糸を飛ばして虫をしばらく遅くする。飛ぶ虫にも届く', cost: 75, range: 52, rate: 56, dmg: 4, web: 0.36, webT: 95, air: true, kind: 'web', color: '#d8d8e8' },
  fuurin: { name: '風鈴', desc: '音でまわりの番人の手を早める（攻撃はしない・いくつ置いても重ならない）', cost: 95, range: 40, chime: [0.85, 0.8, 0.75], air: false, kind: 'buff', color: '#8ad0e8' },
  lens:  { name: 'ひまわり', desc: '日の光を集めて遠くを焼く。殻を通す', cost: 150, range: 104, rate: 90, dmg: 70, air: true, kind: 'beam', pierce: true, color: '#ffd84a' },
};
// となり効果: [強くなる番人, となりに要る番人, 名前, 効き目]
export const BUDDIES = [
  { who: 'frog', need: 'tsuyu', name: '水辺のカエル', text: '威力 +25%', dmg: 1.25 },
  { who: 'mush', need: 'tsuyu', name: '湿ったキノコ', text: '毒 +30%', dps: 1.3 },
  { who: 'hive', need: 'lens', name: '花のそばのハチ', text: '20%早く飛ぶ', rate: 0.8 },
  { who: 'scare', need: 'mush', name: 'くさいかかし', text: '範囲 +25%', range: 1.25 },
  { who: 'kumo', need: 'scare', name: 'かかしの巣', text: '糸が 40% 長くもつ', webT: 1.4 },
  { who: 'lens', need: 'frog', name: 'カエルの見張り', text: '範囲 +12%', range: 1.12 },
  { who: 'kama', need: 'scare', name: 'かかしの陰のカマキリ', text: '威力 +30%', dmg: 1.3 },
];
export const TOWER_KEYS = ['frog', 'hive', 'scare', 'mush', 'lens', 'tsuyu', 'kama', 'kumo', 'fuurin'];
export const LV = { dmg: [1, 1.65, 2.6], range: [1, 1.12, 1.25], rate: [1, 0.88, 0.76], slow: [0.42, 0.52, 0.62] };
export function upCost(id, lv) { const c = TOWERS[id].cost; return lv === 1 ? Math.round(c * 0.8) : lv === 2 ? Math.round(c * 1.45) : 0; }

// 虫
export const ENEMIES = {
  aphid:  { name: 'アブラムシ', hp: 14, spd: 0.55, dew: 3, r: 4 },
  ant:    { name: 'アリ', hp: 17, spd: 0.92, dew: 3, r: 4 },
  snail:  { name: 'カタツムリ', hp: 48, spd: 0.32, armor: 3, dew: 6, r: 6 },
  cater:  { name: 'イモムシ', hp: 52, spd: 0.42, dew: 5, r: 6, split: 'aphid' },
  moth:   { name: 'ガ', hp: 24, spd: 0.72, fly: true, dew: 5, r: 5 },
  pill:   { name: 'ダンゴムシ', hp: 54, spd: 0.48, armor: 1, dew: 7, r: 5, curl: true },
  beetle: { name: 'カブトムシ', hp: 190, spd: 0.3, armor: 7, dew: 14, r: 7 },
  kera:   { name: 'ケラ', hp: 26, spd: 0.58, dew: 5, r: 5, burrow: true },
  batta:  { name: 'バッタ', hp: 42, spd: 0.4, dew: 5, r: 5, hop: true }, // ときどき大きく跳ぶ。跳んでいる間は宙＝空に届く番人しか当たらない
  kame:   { name: 'カメムシ', hp: 34, spd: 0.52, dew: 6, r: 5, stink: true }, // 倒すとくさい雲を残す。雲の中の番人は手が遅くなる
  tento:  { name: 'テントウムシ', hp: 36, spd: 0.5, dew: 5, r: 5, heal: true }, // まわりの虫をときどき治す
  hachi:  { name: 'ハチ', hp: 20, spd: 1.05, fly: true, dew: 4, r: 4 },
  gold:   { name: '金色のチョウ', hp: 40, spd: 1.25, fly: true, dew: 45, r: 5, leak: 0, bonusBug: true },
  slug:   { name: 'なめくじ親分', hp: 1150, spd: 0.21, armor: 4, dew: 120, r: 10, boss: true, leak: 10 },
  queen:  { name: '女王バチ', hp: 900, spd: 0.19, fly: true, dew: 130, r: 10, boss: true, leak: 10, summon: 'hachi' },
  mukade: { name: '大ムカデ', hp: 1300, spd: 0.22, armor: 3, dew: 130, r: 10, boss: true, leak: 10, centi: true }, // 体力が半分を切ると怒って速くなる
  crow:   { name: 'カラス', hp: 1250, spd: 0.31, fly: true, dew: 120, r: 10, boss: true, leak: 10 },
};

// ステージ。path はマス座標の折れ線（-1 や 26 は画面の外）。最後の点が菜園
export const STAGES = [
  {
    id: 1, name: 'はじまりの畝', sub: '一本道', dew: 170, waves: 12, hpMul: 0.8, theme: 'day',
    paths: [[[-1, 3], [6, 3], [6, 11], [13, 11], [13, 4], [20, 4], [20, 12], [24, 12]]],
    pool: [[0, 'aphid'], [2, 'ant'], [4, 'snail'], [7, 'cater']],
    deco: [[2, 8, 'rock'], [10, 7, 'pond'], [17, 1, 'tree'], [23, 6, 'tree'], [3, 14, 'flower'], [16, 14, 'flower']],
  },
  {
    id: 2, name: '井戸のまわり', sub: 'うずまき', dew: 180, waves: 14, hpMul: 1.1, theme: 'day',
    paths: [[[3, -1], [3, 13], [22, 13], [22, 2], [7, 2], [7, 10], [18, 10], [18, 5], [11, 5], [11, 7]]],
    pool: [[0, 'aphid'], [1, 'ant'], [3, 'moth'], [5, 'snail'], [8, 'cater'], [11, 'beetle']],
    deco: [[14, 7, 'well'], [0, 2, 'tree'], [25, 8, 'tree'], [9, 15, 'flower'], [24, 14, 'rock']],
  },
  {
    id: 3, name: '二手の小道', sub: '入口がふたつ', dew: 200, waves: 15, hpMul: 1.2, theme: 'day',
    paths: [
      [[-1, 3], [8, 3], [8, 8], [14, 8], [14, 3], [20, 3], [20, 12], [24, 12]],
      [[-1, 13], [8, 13], [8, 8], [14, 8], [14, 3], [20, 3], [20, 12], [24, 12]],
    ],
    pool: [[0, 'aphid'], [1, 'ant'], [3, 'snail'], [5, 'moth'], [6, 'pill'], [7, 'cater'], [10, 'beetle']],
    deco: [[3, 8, 'pond'], [11, 13, 'rock'], [17, 7, 'tree'], [24, 2, 'tree'], [12, 0, 'flower']],
  },
  {
    id: 4, name: 'ぬかるみ畑', shishi: [12, 2], sub: 'つづら折り・親分が来る', dew: 220, waves: 16, hpMul: 1.2, theme: 'rain', boss: 'slug',
    paths: [[[-1, 1], [23, 1], [23, 4], [2, 4], [2, 7], [23, 7], [23, 10], [2, 10], [2, 13], [24, 13]]],
    pool: [[0, 'aphid'], [1, 'snail'], [2, 'ant'], [4, 'cater'], [6, 'moth'], [9, 'beetle'], [10, 'pill'], [6, 'kera']],
    deco: [[25, 6, 'rock'], [0, 9, 'pond'], [25, 15, 'flower']],
  },
  {
    id: 5, name: '夜の温室', sub: '飛ぶ虫が多い', dew: 230, waves: 16, hpMul: 1.45, theme: 'night', flyBias: true,
    paths: [[[13, -1], [13, 4], [4, 4], [4, 12], [22, 12], [22, 4], [17, 4], [17, 8], [9, 8]]],
    pool: [[0, 'moth'], [1, 'aphid'], [3, 'ant'], [5, 'snail'], [6, 'pill'], [7, 'cater'], [10, 'beetle'], [6, 'kera'], [9, 'tento']],
    deco: [[1, 1, 'pot'], [24, 1, 'pot'], [1, 14, 'pot'], [24, 14, 'pot'], [11, 1, 'pot']],
  },
  {
    id: 6, name: '嵐の前', sub: '左右から・最後にカラス', dew: 260, waves: 18, hpMul: 1.5, theme: 'storm', boss: 'crow',
    paths: [
      [[-1, 2], [10, 2], [10, 7], [12, 7], [12, 11], [20, 11], [20, 14], [3, 14]],
      [[26, 2], [15, 2], [15, 7], [12, 7], [12, 11], [20, 11], [20, 14], [3, 14]],
    ],
    pool: [[0, 'aphid'], [1, 'ant'], [2, 'moth'], [3, 'snail'], [5, 'cater'], [6, 'pill'], [8, 'beetle'], [6, 'kera'], [9, 'tento'], [8, 'kame'], [7, 'batta']],
    deco: [[5, 7, 'tree'], [20, 6, 'tree'], [24, 11, 'rock'], [1, 10, 'pond']],
  },
  {
    id: 7, name: '夕暮れの収穫祭', shishi: [9, 5], sub: '三方から・最後になめくじ親分', dew: 280, waves: 20, hpMul: 1.35, theme: 'dusk', boss: 'slug',
    paths: [
      [[-1, 2], [7, 2], [7, 8], [13, 8], [13, 13], [18, 13], [18, 3], [23, 3], [23, 13], [26, 13]],
      [[-1, 13], [7, 13], [7, 8], [13, 8], [13, 13], [18, 13], [18, 3], [23, 3], [23, 13], [26, 13]],
      [[11, -1], [11, 4], [7, 4], [7, 8], [13, 8], [13, 13], [18, 13], [18, 3], [23, 3], [23, 13], [26, 13]],
    ],
    pool: [[0, 'aphid'], [1, 'ant'], [2, 'moth'], [3, 'snail'], [5, 'cater'], [6, 'pill'], [7, 'beetle'], [6, 'kera'], [10, 'tento'], [9, 'kame'], [7, 'batta']],
    deco: [[2, 6, 'pond'], [15, 15, 'rock'], [25, 1, 'tree'], [24, 14, 'flower'], [3, 10, 'flower'], [10, 11, 'tree']],
  },
  {
    id: 8, name: '霜の朝の庭', sub: '左と下から・最後にカラス', dew: 300, waves: 20, hpMul: 1.3, theme: 'frost', boss: 'crow',
    paths: [
      [[-1, 7], [5, 7], [5, 2], [12, 2], [12, 12], [19, 12], [19, 4], [26, 4]],
      [[23, 16], [23, 14], [9, 14], [9, 12], [12, 12], [19, 12], [19, 4], [26, 4]],
    ],
    pool: [[0, 'aphid'], [1, 'ant'], [2, 'moth'], [3, 'snail'], [5, 'cater'], [7, 'pill'], [10, 'beetle'], [6, 'kera'], [10, 'tento'], [9, 'kame'], [7, 'batta']],
    deco: [[1, 12, 'tree'], [15, 7, 'pond'], [23, 9, 'rock'], [22, 13, 'tree'], [2, 2, 'flower'], [16, 0, 'tree']],
  },
  {
    id: 9, name: '紅葉の山あい', shishi: [13, 10], sub: '上と左から・最後に女王バチ', dew: 340, waves: 20, hpMul: 1.15, theme: 'autumn', boss: 'queen',
    paths: [
      [[4, -1], [4, 6], [10, 6], [10, 11], [17, 11], [17, 4], [22, 4], [22, 13], [26, 13]],
      [[-1, 13], [7, 13], [7, 11], [10, 11], [17, 11], [17, 4], [22, 4], [22, 13], [26, 13]],
    ],
    pool: [[0, 'aphid'], [1, 'ant'], [2, 'hachi'], [3, 'snail'], [5, 'cater'], [7, 'pill'], [9, 'moth'], [11, 'beetle'], [6, 'kera'], [10, 'tento'], [9, 'kame'], [7, 'batta']],
    deco: [[1, 2, 'tree'], [13, 7, 'pond'], [24, 8, 'rock'], [1, 9, 'tree'], [19, 1, 'flower'], [13, 14, 'tree']],
  },
  {
    id: 10, name: '梅雨の紫陽花の小径', sub: '三方から・最後に大ムカデ', dew: 360, waves: 22, hpMul: 1.25, theme: 'ajisai', boss: 'mukade',
    paths: [
      [[6, -1], [6, 4], [2, 4], [2, 9], [8, 9], [8, 13], [15, 13], [15, 7], [21, 7], [21, 11], [26, 11]],
      [[12, 16], [12, 13], [15, 13], [15, 7], [21, 7], [21, 11], [26, 11]],
      [[18, -1], [18, 3], [11, 3], [11, 7], [15, 7], [21, 7], [21, 11], [26, 11]],
    ],
    pool: [[0, 'aphid'], [1, 'snail'], [2, 'ant'], [3, 'moth'], [4, 'cater'], [6, 'pill'], [8, 'tento'], [8, 'kame'], [9, 'kera'], [10, 'batta'], [12, 'beetle']],
    deco: [[23, 3, 'ajisai'], [3, 13, 'ajisai'], [12, 9, 'pond'], [24, 14, 'ajisai'], [9, 6, 'rock'], [17, 10, 'ajisai'], [0, 0, 'tree'], [4, 6, 'ajisai'], [24, 0, 'tree']],
  },
];

// 終わりのない庭: 4面をクリアすると開く。10波ごとに親分
export const ENDLESS = {
  id: 'E', name: '終わりのない庭', sub: '何波しのげるか', dew: 320, waves: 90, hpMul: 1.3, theme: 'day', endless: true, unlockAfter: 4,
  paths: [[[-1, 2], [22, 2], [22, 6], [3, 6], [3, 10], [22, 10], [22, 14], [26, 14]]],
  pool: [[0, 'aphid'], [1, 'ant'], [2, 'moth'], [4, 'snail'], [6, 'cater'], [6, 'pill'], [9, 'beetle'], [6, 'kera'], [10, 'tento'], [9, 'kame'], [7, 'batta']],
  deco: [[24, 4, 'tree'], [0, 8, 'pond'], [24, 8, 'rock'], [1, 13, 'flower'], [12, 15, 'flower'], [12, 0, 'tree']],
};
// 波を組み立てる（決まった手順なので毎回同じ）。H は波全体の体力の目安
// ししおどし: shishi: [c, r] の庭に置く（そのマスには番人を置けない）。SHISHI_T ごとにカンと鳴り、近くの地上の虫を押しもどす
export const SHISHI_T = 360, SHISHI_R = 52, SHISHI_PUSH = 28;
export function makeWaves(st) {
  const waves = [];
  for (let w = 0; w < st.waves; w++) {
    const avail = st.pool.filter(([from]) => from <= w).map(([, id]) => id);
    const H = 70 * (1 + 0.42 * w + 0.045 * w * w) * st.hpMul;
    const hs = 1 + 0.05 * w; // 数を決めるとき用（実際の体力は waveHp）
    const kinds = [avail[avail.length - 1], avail[(w * 3 + 1) % avail.length], avail[(w * 5 + 2) % avail.length]];
    if (st.flyBias && w % 2 === 1) kinds[1] = 'moth';
    const share = [0.45, 0.33, 0.22];
    const groups = [];
    kinds.forEach((id, k) => {
      const E = ENEMIES[id];
      const n = Math.max(2, Math.min(28, Math.round(share[k] * H / (E.hp * hs))));
      const gap = Math.round(Math.max(14, Math.min(46, 13 / E.spd)));
      groups.push({ id, n, gap, delay: k * 150, path: k % st.paths.length });
    });
    if (st.boss && w === st.waves - 1) groups.push({ id: st.boss, n: 1, gap: 0, delay: 300, path: 0 });
    if (st.endless && (w + 1) % 10 === 0) groups.push({ id: (w + 1) % 20 === 0 ? 'crow' : 'slug', n: 1 + Math.floor(w / 30), gap: 240, delay: 300, path: 0 });
    waves.push(groups);
  }
  return waves;
}
export function waveHp(st, w) { return (1 + 0.05 * w) * (1 + 0.035 * w) * (globalThis.__DIFF || 3); }
export function waveBonus(w) { return 12 + 3 * w; }
