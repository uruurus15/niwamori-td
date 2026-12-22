// main.js — 画面・操作・ループ・保存
import { ENDLESS, BUDDIES, T, COLS, ROWS, OX, OY, VW, VH, TOWERS, TOWER_KEYS, ENEMIES, STAGES, upCost } from './data.js';
import { ACH, checkAch } from './ach.js';
import { newGame, step, place, upgrade, sell, sellValue, cycleMode, callWave, collectDrops, canPlace, stats, stars, LIVES, castRain, RAIN_CD, castSun, SUN_CD, throwPeb, pebTarget, vetRank, VET, VET_NAME } from './sim.js';
import { createRenderer, drawTower } from './render.js';
import { bakeGarden } from './garden.js';
import { woodTex } from './props.js';
import * as audio from './audio.js';
import { VERSION } from './version.js';

const $ = id => document.getElementById(id);
const wrap = $('wrap'), canvas = $('game');
const R = createRenderer(canvas);

let s = null, mode = 'title', acc = 0, lastT = 0, speed = 1, shownAt = 0;
let build = null, selected = null, hover = null, finished = false, winWait = 0;
let save = loadSave();
const MODE_NAME = { first: '先頭', strong: '体力の多い虫', last: '最後尾' };

function loadSave() { try { return Object.assign({ stars: {} }, JSON.parse(localStorage.getItem('niwamori.save') || '{}')); } catch (e) { return { stars: {} }; } }
function writeSave() { try { localStorage.setItem('niwamori.save', JSON.stringify(save)); } catch (e) { /* 無視 */ } }

// ---------- 画面の大きさ ----------
function fit() {
  const sc = Math.min(window.innerWidth / VW, window.innerHeight / VH);
  const k = sc >= 2 ? Math.floor(sc * 4) / 4 : sc;
  wrap.style.width = Math.floor(VW * k) + 'px'; wrap.style.height = Math.floor(VH * k) + 'px';
  wrap.style.setProperty('--k', k);
}
window.addEventListener('resize', fit); fit();

// ---------- 画面の切り替え ----------
const screens = ['title', 'howto', 'pause', 'result', 'ach'];
// 実績
let achQ = [], achBusy = false;
function achieve(c, ev) {
  const got = checkAch(save, c, ev);
  if (!got.length) return;
  writeSave();
  achQ.push(...got); if (!achBusy) popAch();
}
function stageCtx() { return { win: s.over === 'win', lives: s.lives, maxLives: LIVES, kills: s.kills, gold: s.goldKills || 0, lv3: s.towers.some(t => t.lv >= 3), spent: s.spent || 0 }; }
function popAch() {
  const a = achQ.shift(); if (!a) { achBusy = false; return; }
  achBusy = true;
  const el = $('achpop'); el.innerHTML = `<small>実績</small><b>${a.name}</b><i>${a.desc}</i>`;
  el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  audio.play('ok');
  setTimeout(popAch, 2600);
}
function buildAch() {
  const box = $('ach-list'); box.innerHTML = '';
  const have = save.ach || {};
  for (const a of ACH) {
    const d = document.createElement('div'); d.className = 'achrow' + (have[a.id] ? ' got' : '');
    d.innerHTML = `<b>${have[a.id] ? '★' : '☆'} ${a.name}</b><span>${a.desc}</span>`;
    box.appendChild(d);
  }
  $('ach-count').textContent = `${ACH.filter(a => have[a.id]).length} / ${ACH.length}`;
}
function show(name) {
  if (name !== mode) shownAt = performance.now();
  mode = name;
  for (const n of screens) $('scr-' + n).classList.toggle('on', n === name);
  $('ui').classList.toggle('on', name === 'play' || name === 'pause'); if (name !== 'play') $('banner').classList.remove('go');
  const first = document.querySelector('#scr-' + name + ' button:not([disabled])');
  if (first) first.focus({ preventScroll: true });
}
function click(id, fn) { $(id).addEventListener('click', () => { if (performance.now() - shownAt < 400) return; audio.unlock(); audio.play('click'); fn(); }); }

click('b-howto', () => show('howto'));
click('b-ach', () => { buildAch(); show('ach'); });
click('b-ach-back', () => show('title'));
if (checkAch(save).length) writeSave();
click('b-how-back', () => show('title'));
click('b-resume', () => show('play'));
click('b-retry', () => startStage(s.stage));
click('b-quit', () => { renderStages(); show('title'); });
click('b-pause', () => { if (mode === 'play') show('pause'); });
click('b-res-next', () => { if (s.stage + 1 < STAGES.length) startStage(s.stage + 1); });
click('b-res-retry', () => startStage(s.stage));
click('b-res-title', () => { renderStages(); show('title'); });
for (const id of ['b-sound', 'b-sound2']) click(id, () => { audio.setOn(!audio.isOn()); soundLabel(); });
function soundLabel() { for (const id of ['b-sound', 'b-sound2']) $(id).textContent = '音：' + (audio.isOn() ? 'あり' : 'なし'); }
soundLabel();
$('ver').textContent = 'v' + VERSION;

function unlocked(i) { return i === 0 || (save.stars[STAGES[i - 1].id] || 0) > 0; }
function starStr(n) { return '★'.repeat(n) + '<span class="off">' + '★'.repeat(3 - n) + '</span>'; }
// 庭の小さな絵（カードの地）
const thumbs = new Map();
function thumb(st) { if (!thumbs.has(st.id)) { const src = bakeGarden(st, 1).c, c = document.createElement('canvas'); c.width = 416; c.height = 208; c.getContext('2d').drawImage(src, 0, 30, 416, 208, 0, 0, 416, 208); thumbs.set(st.id, `url(${c.toDataURL('image/jpeg', 0.86)})`); } return thumbs.get(st.id); }
for (const [k, tone, p, sd, v] of [['--wood', [[52, 30, 16], [112, 70, 38], [160, 108, 62]], 5, 3, true], ['--plank', [[84, 50, 26], [156, 102, 58], [204, 150, 92]], 1, 8, false], ['--bar', [[46, 27, 15], [100, 62, 34], [146, 96, 54]], 2, 5, false]]) wrap.style.setProperty(k, `url(${woodTex(v ? 200 : 480, v ? 480 : 64, tone, p, sd, v)})`);
function renderStages() {
  const box = $('stages'); box.innerHTML = '';
  STAGES.forEach((st, i) => {
    const b = document.createElement('button'); b.className = 'stage ' + st.theme; b.style.setProperty('--th', thumb(st));
    const ok = unlocked(i), n = save.stars[st.id] || 0;
    b.innerHTML = `<span class="no">${st.id}</span><span class="nm">${st.name}</span><span class="sb">${ok ? st.sub + '・' + st.waves + '波' : 'ひとつ前をクリアすると開く'}</span><span class="st">${starStr(n)}</span>`;
    if (!ok) { b.classList.add('locked'); b.disabled = true; }
    b.addEventListener('click', () => { if (performance.now() - shownAt < 400) return; audio.unlock(); audio.play('click'); startStage(i); });
    box.appendChild(b);
  });
  { // 終わりのない庭
    const ok = (save.stars[ENDLESS.unlockAfter] || 0) > 0;
    const b = document.createElement('button'); b.className = 'stage endless'; b.style.setProperty('--th', thumb(ENDLESS));
    b.innerHTML = `<span class="no">∞</span><span class="nm">${ENDLESS.name}</span><span class="sb">${ok ? ENDLESS.sub + '・10波ごとに親分' : ENDLESS.unlockAfter + '面をクリアすると開く'}</span><span class="st">${save.endless ? '記録 ' + save.endless + ' 波' : ''}</span>`;
    if (!ok) { b.classList.add('locked'); b.disabled = true; }
    b.addEventListener('click', () => { if (performance.now() - shownAt < 400) return; audio.unlock(); audio.play('click'); startStage(-1); });
    box.appendChild(b);
  }
  const tot = Object.values(save.stars).reduce((a, b) => a + b, 0);
  const ti = document.createElement('div'); ti.id = 'title-info'; ti.innerHTML = `<small>集めた星</small><b>★ ${tot}</b><small>/ ${STAGES.length * 3}</small>`; box.appendChild(ti);
}

// ---------- 番人のボタン ----------
const towerBtns = {};
function buildSide() {
  const box = $('tbtns'); box.innerHTML = '';
  TOWER_KEYS.forEach((id, i) => {
    const d = TOWERS[id];
    const b = document.createElement('button'); b.className = 'tb';
    const cv = document.createElement('canvas'); cv.width = cv.height = 112;
    const g = cv.getContext('2d'); g.scale(4, 4);
    drawTower(g, { id, x: 14, y: id === 'scare' ? 19 : 17.5, lv: 1, ang: -1.2, anim: 0 }, 0);
    b.appendChild(cv);
    b.insertAdjacentHTML('beforeend', `<span class="nm">${d.name}</span><span class="cost"><i class="drop"></i>${d.cost}</span><span class="key">${i + 1}</span>`);
    b.addEventListener('click', () => { audio.unlock(); toggleBuild(id); });
    b.addEventListener('mouseenter', () => { infoHover = id; });
    b.addEventListener('mouseleave', () => { infoHover = null; });
    box.appendChild(b); towerBtns[id] = b;
  });
}
let infoHover = null;
buildSide();

function toggleBuild(id) {
  if (!s || s.over) return;
  if (build === id) { build = null; audio.play('click'); return; }
  if (s.dew < TOWERS[id].cost) { audio.play('no'); toast('露が足りない'); return; }
  build = id; selected = null; audio.play('click');
}

// ---------- ステージ ----------
function startStage(i) {
  audio.unlock();
  s = newGame(i);
  build = null; selected = null; finished = false; acc = 0; speed = 1; winWait = 0;
  R.resetBg();
  $('stage-name').textContent = i === -1 ? `∞ ${ENDLESS.name}` : `${STAGES[i].id}. ${STAGES[i].name}`;
  show('play');
  banner(i === -1 ? `∞ ${ENDLESS.name}` : `${STAGES[i].id}. ${STAGES[i].name}`, i === -1 ? `何波しのげるか。10波ごとに親分が来る${save.endless ? `（記録 ${save.endless}波）` : ''}` : '番人を置いて、「はじめる」で虫がやって来ます');
}

function endStage() {
  finished = true;
  const win = s.over === 'win', n = stars(s), st = s.st;
  let rec = false;
  if (st.endless) {
    const got = win ? s.waves.length : Math.max(0, s.wave - 1);
    const best = save.endless || 0;
    if (got > best) { save.endless = got; writeSave(); }
    achieve(stageCtx());
    $('res-body').innerHTML = `
    <div class="rtitle">${win ? '終わりのない庭を守りきった！' : '庭が食べられてしまった…'}</div>
    <div class="bigstars endless">${got} 波</div>
    <table>
      <tr><th>しのいだ波</th><td>${got}</td></tr>
      <tr><th>これまでの記録</th><td>${Math.max(best, got)} 波</td></tr>
      <tr><th>追い払った虫</th><td>${s.kills}</td></tr>
      <tr><th>置いた番人</th><td>${s.towers.length}</td></tr>
    </table>
    ${got > best ? '<div class="newrec">記録を更新！</div>' : ''}`;
    $('b-res-next').style.display = 'none';
    setTimeout(() => { if (finished && mode === 'play') show('result'); }, 1200);
    return;
  }
  if (win && n > (save.stars[st.id] || 0)) { save.stars[st.id] = n; rec = true; writeSave(); }
  achieve(stageCtx());
  const next = s.stage + 1 < STAGES.length;
  $('res-body').innerHTML = `
    <div class="rtitle">${win ? '菜園を守りきった！' : '菜園が食べられてしまった…'}</div>
    ${win ? `<div class="bigstars">${starStr(n)}</div>` : `<div class="sub">波 ${s.wave} / ${s.waves.length} まで</div>`}
    <table>
      <tr><th>残った命</th><td>${s.lives} / ${LIVES}</td></tr>
      <tr><th>追い払った虫</th><td>${s.kills}</td></tr>
      <tr><th>置いた番人</th><td>${s.towers.length}</td></tr>
    </table>
    ${win ? `<div class="hint2">星3つ：命を18以上のこす　星2つ：10以上</div>` : '<div class="hint2">道の曲がり角のそばに置くと、長く狙えます</div>'}
    ${rec ? '<div class="newrec">星の記録を更新！</div>' : ''}`;
  $('b-res-next').style.display = win && next ? '' : 'none';
  setTimeout(() => { if (finished && mode === 'play') show('result'); }, win ? 1500 : 1000);
}

// ---------- マウス ----------
let mpos = null; // マウスの位置（つぶての照準）
function toInternal(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VW, y: (e.clientY - r.top) / r.height * VH }; }
function tileAt(p) {
  const c = Math.floor((p.x - OX) / T), r = Math.floor((p.y - OY) / T);
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return null;
  return { c, r };
}
canvas.addEventListener('mousemove', e => {
  if (!s) return;
  const pi = toInternal(e); mpos = pi;
  if (mode === 'play' && collectDrops(s, pi.x, pi.y)) flushFx();
  const t = tileAt(pi);
  hover = t ? { ...t, ok: canPlace(s, t.c, t.r) && (!build || s.dew >= TOWERS[build].cost) } : null;
});
canvas.addEventListener('mouseleave', () => { hover = null; mpos = null; });
canvas.addEventListener('contextmenu', e => { e.preventDefault(); build = null; selected = null; });
canvas.addEventListener('mousedown', e => {
  if (mode !== 'play' || !s || e.button !== 0) return;
  audio.unlock();
  const pi = toInternal(e);
  if (collectDrops(s, pi.x, pi.y)) { flushFx(); return; }
  const t = tileAt(pi); if (!t) return;
  const tw = s.towers.find(o => o.c === t.c && o.r === t.r);
  if (!tw && !(build && canPlace(s, t.c, t.r)) && pebTarget(s, pi.x, pi.y)) { throwPeb(s, pi.x, pi.y); flushFx(); return; } // 虫をクリック: つぶて
  if (build) {
    if (tw) { selected = tw; build = null; return; }
    const ok = place(s, build, t.c, t.r);
    flushFx();
    if (ok && (s.dew < TOWERS[build].cost) && !e.shiftKey) build = null;
    return;
  }
  selected = tw || null;
});

// ---------- キー ----------
window.addEventListener('keydown', e => {
  audio.unlock();
  if (mode === 'play' && s) {
    const k = e.code;
    if (/^Digit[1-9]$/.test(k)) { toggleBuild(TOWER_KEYS[+k.slice(5) - 1]); e.preventDefault(); return; }
    if (k === 'Escape') { if (build || selected) { build = null; selected = null; } else show('pause'); e.preventDefault(); return; }
    if (k === 'Space' || k === 'KeyN') { doCall(); e.preventDefault(); return; }
    if (k === 'KeyF') { cycleSpeed(); return; }
    if (k === 'KeyR') { doRain(); return; }
    if (k === 'KeyE') { doSun(); return; }
    if (k === 'KeyP') { show('pause'); return; }
    if (selected) {
      if (k === 'KeyU') { upgrade(s, selected); flushFx(); }
      if (k === 'KeyS' || k === 'Delete') { sell(s, selected); flushFx(); selected = null; }
      if (k === 'KeyT') { cycleMode(selected); audio.play('click'); }
    }
    return;
  }
  if (e.code === 'Escape') { if (mode === 'pause') show('play'); else if (mode === 'howto' || mode === 'ach') show('title'); }
});

$('b-wave').addEventListener('click', () => { audio.unlock(); doCall(); });
$('b-speed').addEventListener('click', () => { audio.unlock(); cycleSpeed(); });
$('b-up').addEventListener('click', () => { if (selected) { upgrade(s, selected); flushFx(); } });
$('b-sell').addEventListener('click', () => { if (selected) { sell(s, selected); flushFx(); selected = null; } });
$('b-mode').addEventListener('click', () => { if (selected) { cycleMode(selected); audio.play('click'); } });
function doCall() {
  if (!s || s.over || s.wave >= s.waves.length) return;
  const b = callWave(s); flushFx();
  if (b > 0) toast(`早めに呼んだので 露 +${b}`);
}
function doRain() { if (mode !== 'play' || !s) return; audio.unlock(); if (castRain(s)) { flushFx(); toast('夕立！ 虫がびしょぬれになった'); } else { flushFx(); if (s.firstWait) toast('夕立は波がはじまってから使える'); } }
$('b-rain').addEventListener('click', () => doRain());
function doSun() { if (mode !== 'play' || !s) return; audio.unlock(); if (castSun(s)) { flushFx(); toast('ひざし！ 番人たちの手が速くなった'); } else if (s && !s.towers.length && !s.firstWait) toast('番人がいないと、ひざしは使えない'); }
$('b-sun').addEventListener('click', () => doSun());
function cycleSpeed() { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; audio.play('click'); }

// ---------- 演出 ----------
let msgT = 0;
function toast(t) { const m = $('msg'); m.textContent = t; m.classList.add('on'); msgT = 120; }
function banner(big, small) {
  const b = $('banner'); b.innerHTML = `<b>${big}</b><small>${small}</small>`;
  b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
}
function flushFx() { for (const e of s.fx) handleFx(e); s.fx = []; }
function handleFx(e) {
  if (e.t === 'snd') { audio.play(e.n); return; }
  if (e.t === 'wave') { if (e.endlessBoss) { banner('親分がやって来た！', `${e.n} 波目`); return; } if (s.st.endless) return; if (e.boss) banner('親分がやって来た！', `最後の波`); else if (e.n === s.waves.length) banner(`最後の波`, 'これをしのげば守りきれる'); return; }
  if (e.t === 'buddy') achieve({}, 'buddy');
  if (e.t === 'bossIn') { toast(`${ENEMIES[e.id].name}が来た！`); return; }
  R.onFx(s, e);
}

let lastHud = '';
// 次の波の中身（変わったときだけ書き直す）
let nextKey = '';
function nextWaveInfo() {
  const el = $('nextw');
  const g = s.wave < s.waves.length ? s.waves[s.wave] : null;
  const key = g ? s.wave + ':' + s.st.id : 'none';
  if (key === nextKey) return; nextKey = key;
  if (!g) { el.innerHTML = ''; return; }
  const cnt = {};
  for (const x of g) cnt[x.id] = (cnt[x.id] || 0) + x.n;
  el.innerHTML = '<small>次</small>' + Object.entries(cnt).map(([id, n]) => { const e = ENEMIES[id]; const tag = e.boss ? 'boss' : e.fly ? 'fly' : e.armor >= 3 ? 'hard' : ''; return `<span class="nw ${tag}" title="${e.name}${e.fly ? '（飛ぶ）' : ''}${e.armor ? '（かたい ' + e.armor + '）' : ''}">${e.name}<b>×${n}</b></span>`; }).join('');
}
function hudUpdate() {
  nextWaveInfo();
  $('dew').textContent = s.dew;
  $('lives').textContent = s.lives;
  $('wavec').textContent = s.st.endless ? `${s.wave}` : `${Math.min(s.wave, s.waves.length)} / ${s.waves.length}`;
  const wb = $('b-wave');
  if (s.wave >= s.waves.length) { wb.disabled = true; wb.textContent = '最後の波'; }
  else if (s.firstWait) { wb.disabled = false; wb.innerHTML = 'はじめる <small>Space</small>'; wb.classList.add('pulse'); }
  else { wb.disabled = false; wb.classList.remove('pulse'); wb.innerHTML = `次の波 ${Math.ceil(s.cd / 60)}秒 <small>+${Math.floor(s.cd / 60)}</small>`; }
  $('b-speed').textContent = '×' + speed;
  const rb = $('b-rain'), rk = s.rainCd > 0 ? 1 - s.rainCd / RAIN_CD : 1;
  rb.disabled = s.rainCd > 0 || s.firstWait; rb.classList.toggle('ready', !rb.disabled);
  rb.style.setProperty('--k', (s.firstWait ? 0 : rk).toFixed(3));
  const sb = $('b-sun'), sk = s.sunCd > 0 ? 1 - s.sunCd / SUN_CD : 1;
  sb.disabled = s.sunCd > 0 || s.firstWait; sb.classList.toggle('ready', !sb.disabled);
  sb.style.setProperty('--k', (s.firstWait ? 0 : sk).toFixed(3));
  sb.innerHTML = s.sunT > 0 ? 'ぽかぽか' : sb.disabled ? 'ひざし <small>' + (s.firstWait ? '' : Math.ceil(s.sunCd / 60) + '秒') + '</small>' : 'ひざし <small>E</small>';
  rb.innerHTML = s.rainT > 0 ? '雨ふり中' : rb.disabled ? `夕立 <small>${s.firstWait ? '' : Math.ceil(s.rainCd / 60) + '秒'}</small>` : '夕立 <small>R</small>';
  for (const id of TOWER_KEYS) { towerBtns[id].classList.toggle('poor', s.dew < TOWERS[id].cost); towerBtns[id].classList.toggle('on', build === id); }
  // 説明・選んだ番人
  const box = $('info');
  let html = '';
  if (selected && s.towers.includes(selected)) {
    const d = TOWERS[selected.id], S = stats(selected), lv = selected.lv;
    const lines = [];
    if (S.dmg) lines.push(`威力 ${Math.round(S.dmg)}${d.splash ? '（まわりも）' : ''}`);
    if (S.dps) lines.push(`毒 毎秒${Math.round(S.dps)}`);
    if (S.slow) lines.push(`遅くする ${Math.round(S.slow * 100)}%`);
    if (S.web) lines.push(`糸で ${Math.round(S.web * 100)}% 遅く・${(S.webT / 60).toFixed(1)}秒`);
    if (S.chime) lines.push(`まわり ${Math.round(S.range / T * 10) / 10}マスの番人の手が ${Math.round((1 - S.chime) * 100)}% 早く`);
    if (selected.chime < 1) lines.push(`<span class="buddy">♪ 風鈴の音: 手が ${Math.round((1 - selected.chime) * 100)}% 早い</span>`);
    if (S.yield) lines.push(`露 +${S.yield}（虫が来ているあいだ8秒ごと）`);
    if (S.rate) lines.push(`${(S.rate / 60).toFixed(1)}秒ごと`);
    lines.push(`範囲 ${Math.round(S.range / T * 10) / 10}マス`);
    for (const b of selected.buddy || []) lines.push(`<span class="buddy">♪ ${b.name}: ${b.text}</span>`);
    const can = BUDDIES.filter(b => b.who === selected.id && !(selected.buddy || []).includes(b));
    for (const b of can) lines.push(`<span class="dim">となりに${TOWERS[b.need].name}で ${b.text}</span>`);
    html = `<div class="ttl">${d.name} <span class="lv">${'★'.repeat(lv)}</span></div><div class="st">${lines.join('<br>')}</div><div class="st dim">追い払った ${selected.kills}${vetRank(selected) ? '　<b style="color:' + (vetRank(selected) === 2 ? '#ffd040' : '#e8eef8') + '">' + VET_NAME[vetRank(selected)] + '</b>（攻撃 +' + (vetRank(selected) === 2 ? 15 : 8) + '%）' : '　<span class="dim">' + VET[0] + 'で名人</span>'}</div>`;
    $('sel-btns').classList.add('on');
    const uc = lv < 3 ? upCost(selected.id, lv) : 0;
    $('b-up').innerHTML = lv < 3 ? `強化 <i class="drop"></i>${uc} <small>U</small>` : '最大';
    $('b-up').disabled = lv >= 3 || s.dew < uc;
    $('b-sell').innerHTML = `売る +${sellValue(selected)} <small>S</small>`;
    $('b-mode').style.display = d.kind === 'aura' || d.kind === 'buff' || d.kind === 'poison' || d.kind === 'web' ? 'none' : '';
    $('b-mode').innerHTML = `狙い：${MODE_NAME[selected.mode]} <small>T</small>`;
  } else {
    selected = null;
    $('sel-btns').classList.remove('on');
    const id = infoHover || build;
    if (id) { const d = TOWERS[id]; html = `<div class="ttl">${d.name} <span class="cost"><i class="drop"></i>${d.cost}</span></div><div class="st">${d.desc}</div><div class="st dim">範囲 ${Math.round(d.range / T * 10) / 10}マス${d.air ? '・飛ぶ虫も' : ''}</div>`; }
    else html = `<div class="st dim">番人をえらんで、道のわきの草地に置こう。<br>置いた番人をクリックすると強化できます。</div>`;
  }
  if (html !== lastHud) { box.innerHTML = html; lastHud = html; }
}

// ---------- ループ ----------
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - lastT) / 1000 || 0); lastT = t;
  if (mode === 'play' && s) {
    acc += dt;
    while (acc >= 1 / 60) {
      acc -= 1 / 60;
      for (let i = 0; i < speed && !s.over; i++) { step(s); flushFx(); }
      R.tick(s);
    }
    // 勝ったときは少しお祝いを見せてから結果へ（負けはすぐ）
    if (s.over && !finished) { if (s.over === 'win' && (winWait = (winWait || 0) + dt) < 2) { /* お祝い中 */ } else { winWait = 0; endStage(); } }
    if (hover) hover.ok = canPlace(s, hover.c, hover.r) && (!build || s.dew >= TOWERS[build].cost);
    R.draw(s, { build, hover, selected, mouse: mpos });
    hudUpdate();
  } else if (s && (mode === 'pause' || mode === 'result')) {
    R.draw(s, {});
  } else {
    R.title();
  }
  if (msgT > 0 && --msgT === 0) $('msg').classList.remove('on');
}
renderStages();
show('title');
window.__nw = { get s() { return s; }, startStage, show, save: () => save, version: VERSION, step, place, upgrade, callWave, flushFx: () => flushFx(), R };
requestAnimationFrame(frame);
