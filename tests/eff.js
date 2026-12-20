import { newGame, step } from '../src/sim.js';
import { makeBot } from './bot.js';
globalThis.__DIFF = +(process.argv[3] || 2.4);
const si = +(process.argv[2] || 2);
const s = newGame(si); const bot = makeBot(['frog', 'frog', 'scare', 'hive', 'frog', 'mush', 'lens', 'hive', 'scare', 'lens', 'mush', 'frog']);
for (let f = 0; f < 60 * 60 * 25 && !s.over; f++) { bot(s); step(s); }
const by = {};
for (const t of s.towers) { const b = by[t.id] ||= { n: 0, inv: 0, dmg: 0, kills: 0 }; b.n++; b.inv += t.invested; b.dmg += t.dmgDone; b.kills += t.kills; }
for (const [k, b] of Object.entries(by)) console.log(k, 'n', b.n, 'inv', b.inv, 'dmg', Math.round(b.dmg), 'dmg/露', (b.dmg / b.inv).toFixed(1), 'kills', b.kills);
console.log(s.over, s.lives);
