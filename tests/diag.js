import { newGame, step } from '../src/sim.js';
import { makeBot } from './bot.js';
const si = +(process.argv[2] || 0);
const s = newGame(si); const bot = makeBot(['frog', 'frog', 'scare', 'hive', 'frog', 'mush', 'lens', 'hive', 'scare', 'lens', 'mush', 'frog']);
let lw = -1;
for (let f = 0; f < 60 * 60 * 25 && !s.over; f++) {
  bot(s); step(s);
  if (s.wave !== lw) { lw = s.wave; const hp = s.waves[s.wave - 1]?.reduce((a, g) => a + g.n, 0); console.log(`f${f} 波${s.wave} 命${s.lives} 露${s.dew} 番人 ${s.towers.map(t => t.id[0] + t.lv).join(' ')}  数${hp} ${JSON.stringify(s.waves[s.wave - 1]?.map(g => g.id + g.n))}`); }
}
console.log(s.over, s.lives, s.kills);
