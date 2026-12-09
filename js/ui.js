// HUD, build dock, info panels and dialogs.
import { G, on, emit, toast, afford, raiseElite, canRaise, setShieldWall, upkeep, costText, payStage, stageCost, greatProgress, STAGES, feasting, startUpgrade, hireMaster, crewOf, delivered, working, demolish, recruit, setRation, setTax, trade, payDanegeld, geltCost, peasants, troops, housing, orderStop, SMITH, isDefense, lvOf, upgradeLadder, claimLand, canClaim, hireOfficial, fireOfficial, promoteLeader, rethinkLeader, bCost, claimPrice, accuse, lrank, fameParts } from './game.js';
import { GENERAL, LEADERS, lead, rankName, nextCost, points, canLearn, learn as learnSkill, rethinkCost, TOP } from './leaders.js';
import { K, save, accrue, tributeRate, takeTreasury, TECHS, OFFICIALS, has as techHas, buyTech, buyGreat, greatCost } from './kingdom.js';
import { B, U, RES, CATS, CREW, MASTERS, RATIONS, TAXES, MONTHS, MONTH_SECS, MARKET, FACTS, fmt, LADDERS, ladderOf, ladderMult, ladderCost, stepName, claimCost, LAND, FAME, HOUSE_LV, RANKS, rankOf, RAISE } from './data.js';
import { thumb, has } from './assets.js';
import { view, cam, centerOn, clampCam, drawMinimap, minimapToWorld, toScreen } from './render.js';
import { setTool, tool, place, cancelPlan } from './input.js';
import { sfx, S, setMusic, setSfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v != null) e.setAttribute(k, v); } for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
export { h, $ };
const ICON_FALLBACK = { wood: '🪵', stone: '🪨', food: '🍞', barley: '🌾', ale: '🍺', spears: '🔱', bows: '🏹', swords: '🗡', silver: '🪙' };
export function resIcon(id, size = 22) { return has('i_' + id) ? thumb('i_' + id, size, 1) : h('span', { style: `font-size:${size * 0.75}px` }, ICON_FALLBACK[id]); }

let curCat = 'industry'; const chips = {};
export const hooks = { menu: null, help: null, save: null }; // set by main.js

export function initUI() {
  // panels under the top bar follow its real height (it wraps to more rows on phones)
  const topH = () => document.documentElement.style.setProperty('--top-h', $('top').offsetHeight + 'px');
  if (window.ResizeObserver) new ResizeObserver(topH).observe($('top')); topH();
  // resource chips
  const rb = $('resbar'); rb.innerHTML = '';
  for (const r of RES) { const c = h('span', { class: 'chip', title: r.name }, resIcon(r.id), h('b', {}, '0')); chips[r.id] = c; rb.append(c); }
  // tabs
  const tabs = $('tabs'); tabs.innerHTML = '';
  for (const c of CATS) tabs.append(h('button', { class: 'tab' + (c.id === curCat ? ' on' : ''), 'data-cat': c.id, onclick: () => { curCat = c.id; sfx('click'); buildCards(); } }, thumb(c.icon, 22, 0), c.name));
  buildCards();
  // speed
  $('speed').querySelectorAll('button').forEach(b => b.onclick = () => { setSpeed(+b.dataset.s); sfx('click'); });
  on('speed', (s) => setSpeed(s));
  on('togglePause', () => setSpeed(G.paused ? (G.speedPrev || 1) : 0));
  $('menuBtn').onclick = () => hooks.menu && hooks.menu();
  $('helpBtn').onclick = () => hooks.help && hooks.help();
  $('popBtn').onclick = () => openReeve();
  $('fameBtn').onclick = () => openFame();
  $('reeveBtn').onclick = () => openReeve();
  $('improveBtn').onclick = () => openImprove();
  $('troopsBtn').onclick = () => {
    const ts = troops(); G.sel.clear(); ts.forEach(t => G.sel.add(t.id)); view.selB = null; setTool(null); emit('select'); sfx('click');
    if (!ts.length) toast('You have no troops. Build a Muster Ground (Army tab) to call up the fyrd.', 'warn');
  };
  $('demoBtn').onclick = () => { setTool(tool.kind === 'demolish' ? null : 'demolish'); sfx('click'); };
  $('geltBtn').onclick = () => { const r = payDanegeld(); if (!r.ok) { toast(r.why, 'warn'); sfx('deny'); } else sfx('coins'); };
  $('modalX').onclick = () => { if (!modalLocked) closeModal(); };
  $('modal').addEventListener('pointerdown', (e) => { if (e.target.id === 'modal' && !modalLocked) closeModal(); });
  // ✓ / ✕ act on press, not on a full click: Safari sometimes loses the click right after a drag on the map
  const pressBtn = (id, act) => { let downT = -1e9; const el = $(id);
    el.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); e.stopPropagation(); downT = performance.now(); act(); });
    el.onclick = () => { if (performance.now() - downT > 700) act(); }; }; // keyboard / anything that skipped pointerdown
  pressBtn('placeOk', () => { const g = view.ghost; if (!g) { $('confirmPlace').hidden = true; return; } if (!g.ok) { sfx('deny'); toast(g.why || "Can't build there", 'warn', 4); return; } place(); });
  pressBtn('placeCancel', () => { if (view.ghost && view.ghost.line) { cancelPlan(); sfx('click'); } else setTool(null); });
  // minimap
  const mini = $('mini');
  const miniGo = (e) => { const r = mini.getBoundingClientRect(); const [x, y] = minimapToWorld(mini, e.clientX - r.left, e.clientY - r.top); centerOn(x, y); clampCam(); };
  mini.addEventListener('pointerdown', (e) => { mini.setPointerCapture(e.pointerId); miniGo(e); mini._drag = true; });
  mini.addEventListener('pointermove', (e) => { if (mini._drag) miniGo(e); });
  mini.addEventListener('pointerup', () => { mini._drag = false; });
  // events
  on('toast', showToast);
  on('select', refreshInfo);
  on('inspect', (u) => showUnitInfo(u));
  on('tool', () => { refreshTool(); });
  on('ghost', (g) => { $('confirmPlace').hidden = !g; positionConfirm(); });
  on('placed', (r) => {
    if (r.n) { sfx('build'); if (B[r.type].drag) toast(`Built ${r.n} × ${B[r.type].name}`, 'info', 2); }
    else if (r.why) { sfx('deny'); toast(r.why, 'warn', 3); }
    $('confirmPlace').hidden = true; buildCards();
  });
  on('removedLine', (n) => { if (n) { sfx('smash'); toast(`Knocked down ${n} wall piece${n > 1 ? 's' : ''} (half the cost back).`, 'info', 3); } buildCards(); });
  on('askDemolish', (b) => {
    if (B[b.type].fixed) { toast("You can't knock that down.", 'warn'); return; }
    if ((!isDefense(b) || B[b.type].great) && pendingDemo !== b.id) { pendingDemo = b.id; view.selB = b.id; toast(`Tap the ${B[b.type].name} again to knock it down.`, 'warn', 3); return; }
    pendingDemo = null; demolish(b); sfx('smash'); toast(`${B[b.type].name} knocked down (half the cost back).`, 'info', 3); refreshInfo();
  });
  on('recruit', () => sfx('recruit'));
  on('raid', (k) => { if (k === 'warned') sfx('horn'); if (k === 'won') sfx('victory'); updateRaid(); });
  on('month', () => { sfx('month'); });
}

function setSpeed(s) {
  if (s === 0) { if (!G.paused) G.speedPrev = G.speed || 1; G.paused = true; }
  else { G.paused = false; G.speed = s; }
  $('speed').querySelectorAll('button').forEach(b => b.classList.toggle('on', G.paused ? b.dataset.s === '0' : +b.dataset.s === G.speed));
}
export { setSpeed };

function buildCards() {
  if ((curCat === 'great' || curCat === 'decor') && G.mode !== 'endless') curCat = 'industry';
  document.querySelectorAll('.tab').forEach(t => { t.classList.toggle('on', t.dataset.cat === curCat); if (t.dataset.cat === 'great' || t.dataset.cat === 'decor') t.hidden = G.mode !== 'endless'; });
  const cards = $('cards'); cards.innerHTML = '';
  for (const [id, d] of Object.entries(B)) {
    if (d.cat !== curCat) continue;
    const spr = d.wall ? (d.wall === 'pal' ? 'w_pal_10' : 'w_stone_10') : d.gate ? `g_${d.gate}_x` : d.sprite;
    const c = h('button', { class: 'card' + (tool.kind === 'build' && tool.type === id ? ' on' : '') + (afford(bCost(id)) ? '' : ' cant'), 'data-b': id,
      onclick: () => { sfx('click'); if (tool.kind === 'build' && tool.type === id) setTool(null); else { setTool('build', id); showBuildInfo(id); } } },
      d.ground ? groundThumb(d.ground, 54) : thumb(spr, 54, 2), h('b', {}, d.name), h('small', {}, d.great && G.buildings.some(x => x.type === id) ? (G.buildings.some(x => x.type === id && x.done) ? '✓ Built' : '🔨 Being built') : (d.great ? 'Stage 1: ' : '') + costText(bCost(id))));
    cards.append(c);
  }
  if (curCat === 'army') {
    for (const k of ['spearman', 'archer', 'thegn']) {
      const d = U[k];
      cards.append(h('button', { class: 'card' + (afford(d.cost) ? '' : ' cant'), 'data-u': k, onclick: () => doRecruit(k) },
        thumb(`u_${d.sprite}_se_idle0`, 54, 2), h('b', {}, 'Call ' + d.name.replace('Fyrd ', '')), h('small', {}, costText(d.cost) + ' + 1 idle')));
    }
  }
}
export { buildCards };
function doRecruit(k) {
  const r = recruit(k); if (!r.ok) { toast(r.why, 'warn', 3); sfx('deny'); } else { toast(`A ${U[k].name} joins the fyrd!`, 'good', 2); }
  buildCards(); refreshInfo();
}
function refreshTool() {
  buildCards();
  $('demoBtn').classList.toggle('on', tool.kind === 'demolish');
  if (tool.kind !== 'build') $('confirmPlace').hidden = true;
  if (tool.kind === 'demolish') { toast('Tap a building to knock it down, or drag along a wall to remove a stretch. Tap ⛏ again to stop.', 'info', 4); $('info').hidden = true; }
  if (!tool.kind) refreshInfo();
}
function positionConfirm() {
  const g = view.ghost; const el = $('confirmPlace'); if (!g || el.hidden) return;
  const d = B[g.type]; const end = g.line ? g.line[g.line.length - 1] : null;
  const [sx, sy] = end ? toScreen(end[0] + 0.5, end[1] + 1) : toScreen(g.x + d.w / 2, g.y + d.h);
  $('placeOk').textContent = g.line ? (g.remove ? `✓ Remove ${g.spent}` : `✓ Build ${g.spent}`) : '✓ Build here';
  $('placeCancel').title = g.line ? 'Throw away this plan' : 'Stop building';
  el.style.left = Math.max(8, Math.min(cam.vw - Math.max(200, el.offsetWidth + 72), sx - 90)) + 'px'; const rb = $('raidBanner'), minTop = rb.hidden ? 90 : rb.getBoundingClientRect().bottom - $('app').getBoundingClientRect().top + 6; // stay clear of the raid banner
  el.style.top = Math.max(minTop, Math.min(cam.vh - 220, sy + 14)) + 'px';
  el.style.position = 'absolute'; el.style.display = 'flex'; el.style.gap = '6px'; el.style.zIndex = 8;
  $('placeOk').classList.toggle('off', !g.ok); $('placeOk').title = g.why || ''; // never truly disabled: a tap explains why
  const note = g.line && !g.remove && g.blocked ? (g.ok ? `${g.blocked} piece${g.blocked > 1 ? 's' : ''} can't go there: ${g.why}` : g.why) : (!g.ok ? g.why : '');
  $('placeWhy').hidden = !note; $('placeWhy').textContent = note || '';
  if ($('info').classList.contains('hint')) $('info').hidden = true; // keep the plan in view on small screens
}

// ---------------------------------------------------------------- toasts
function showToast({ text, kind, ttl }) {
  const box = $('toasts'); const t = h('div', { class: 'toast ' + kind }, text); box.prepend(t);
  while (box.children.length > 4) box.lastChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 600); }, ttl * 1000);
}

// ---------------------------------------------------------------- per-frame HUD update
let uiT = 0, lastRes = {};
export function updateUI(dt) {
  positionConfirm();
  uiT -= dt; if (uiT > 0) return; uiT = 0.25;
  if (!G.ready) return;
  for (const r of RES) {
    const v = Math.floor(G.res[r.id] || 0); const c = chips[r.id];
    c.querySelector('b').textContent = fmt(v); c.classList.toggle('zero', v === 0);
    if (lastRes[r.id] != null && v > lastRes[r.id]) { c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
    lastRes[r.id] = v;
  }
  $('popVal').textContent = Math.round(G.popularity);
  $('fameBtn').hidden = G.mode !== 'endless'; $('fameVal').textContent = Math.round(G.fame || 0);
  $('improveBtn').hidden = G.mode !== 'endless';
  const war = G.mode === 'conquest'; // attacking a Danish camp: no town to run
  for (const id of ['dock', 'reeveBtn', 'demoBtn', 'popBtn', 'peopleChip', 'resbar']) $(id).hidden = war;
  const pd = $('popDelta'); pd.textContent = G.popDelta ? (G.popDelta > 0 ? '+' : '') + G.popDelta : ''; pd.className = G.popDelta > 0 ? 'up' : G.popDelta < 0 ? 'down' : '';
  $('heart').style.color = G.popularity >= 50 ? '#c33' : '#777';
  $('people').textContent = `${peasants().length}/${housing()}`;
  const mn = MONTHS[G.month % 12]; $('month').textContent = `${mn[0]} ${G.year + Math.floor(G.month / 12)}`; $('month').title = mn[1];
  $('monthBar').style.width = (G.monthT / MONTH_SECS * 100) + '%';
  updateRaid();
  drawMinimap($('mini'));
  if (!$('info').hidden && (infoT -= 0.25) <= 0) { infoT = 1; refreshInfo(true); }
  // card affordability
  document.querySelectorAll('.card[data-b]').forEach(c => c.classList.toggle('cant', !afford(bCost(c.dataset.b))));
  document.querySelectorAll('.card[data-u]').forEach(c => c.classList.toggle('cant', !afford(U[c.dataset.u].cost)));
}
let infoT = 0; let pendingDemo = null;

function updateRaid() {
  const r = G.raid, el = $('raidBanner');
  const showWarn = r.state === 'warned', showActive = r.state === 'active' && G.units.some(u => u.side === 1 && !u.dead || false);
  el.hidden = !(showWarn || showActive || G.scen?.banner);
  el.classList.toggle('active', !!showActive);
  $('guide').classList.toggle('raidpush', !el.hidden);
  const scenTxt = G.scen?.banner ? G.scen.banner(G) : '';
  if (scenTxt && !showWarn) { $('raidText').innerHTML = scenTxt; $('geltBtn').hidden = true; return; }
  if (showWarn) {
    const left = Math.max(0, (r.nextMonth - G.month - 1) * MONTH_SECS + (MONTH_SECS - G.monthT));
    $('raidText').innerHTML = (scenTxt ? scenTxt + '<br>' : '') + `${r.plan.src === 'river' ? '⛵ Longships on the river!' : '🪓 Danes on the road!'} <b>${r.plan.list.length}</b> raiders in <b>${Math.ceil(left / G.speed)}s</b>`;
    $('geltBtn').hidden = false; $('geltBtn').textContent = `Pay Danegeld: ${geltCost()} 🪙`; $('geltBtn').disabled = G.res.silver < geltCost();
  } else if (showActive) {
    $('raidText').innerHTML = `⚔ Raid ${r.wave + 1}: <b>${G.units.filter(u => u.side === 1 && !u.dead).length}</b> Danes left`; $('geltBtn').hidden = true;
  }
}

// ---------------------------------------------------------------- info panel
function panel(...kids) {
  const el = $('info'); el.innerHTML = ''; el.hidden = false; el.classList.remove('hint');
  el.append(h('button', { class: 'close', onclick: () => { G.sel.clear(); view.selB = null; el.hidden = true; emit('select'); } }, '✕'), ...kids.filter(k => k != null && k !== false));
}
function groundThumb(kind, size) { // a little patch of path or paving for the Decor cards
  const c = document.createElement('canvas'); const dpr = Math.min(2, window.devicePixelRatio || 1); c.width = c.height = size * dpr; c.style.width = c.style.height = size + 'px';
  const x = c.getContext('2d'); x.scale(dpr, dpr); const col = kind === 'pave' ? ['#a7a194', '#928c80'] : ['#a3855b', '#917550'];
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const cx = size / 2 + (i - j) * 12, cy = size / 2 - 6 + (i + j) * 6;
    x.fillStyle = col[(i + j) % 2]; x.beginPath(); x.moveTo(cx, cy - 6); x.lineTo(cx + 12, cy); x.lineTo(cx, cy + 6); x.lineTo(cx - 12, cy); x.closePath(); x.fill();
    if (kind === 'pave') { x.strokeStyle = 'rgba(70,66,58,.5)'; x.lineWidth = 0.7; x.stroke(); } }
  return c;
}
function showBuildInfo(id) {
  const d = B[id];
  panel(h('h3', {}, d.name), h('p', {}, d.desc), h('p', {}, h('b', {}, 'Cost: '), costText(bCost(id))),
    h('p', {}, h('i', {}, d.drag ? (d.ground ? 'Drag to draw where it goes. Then ✓ Build, or ✕ to throw it away.' : 'Drag to draw a wall plan. Drag again from its end to add a corner. Then ✓ Build, or ✕ to throw it away.' + (d.wall === 'stone' ? ' Drawing over a palisade upgrades it to stone.' : '')) : (matchMedia('(pointer: coarse)').matches ? 'Tap the map to place it, then tap again (or ✓) to build.' : 'Click the map to build. Esc to stop.'))));
  $('info').classList.add('hint'); // build hints never block clicks on the map
}
function refreshInfo(soft) {
  if (tool.kind === 'build') { if (!soft) showBuildInfo(tool.type); return; }
  if (G.sel.size) return showSelInfo();
  const b = view.selB && G.bmap.get(view.selB);
  if (b) return showBInfo(b);
  if (!soft) $('info').hidden = true;
}
function showSelInfo() {
  const us = [...G.sel].map(i => G.umap.get(i)).filter(u => u && !u.dead);
  if (!us.length) { $('info').hidden = true; return; }
  const counts = {}; us.forEach(u => counts[u.kind] = (counts[u.kind] || 0) + 1);
  const hp = us.reduce((s, u) => s + u.hp, 0) / us.reduce((s, u) => s + u.maxhp, 0);
  // pick part of the army: every archer, every thegn...
  const army = {}; troops().forEach(u => army[u.kind] = (army[u.kind] || 0) + 1);
  const only = Object.keys(counts).length === 1 ? Object.keys(counts)[0] : null;
  const chip = (kind, label, n) => h('button', { class: 'chip' + ((kind ? only === kind && counts[kind] === n : us.length === troops().length) ? ' on' : ''),
    title: kind ? `Select every ${U[kind].name}` : 'Select the whole army', onclick: () => { selectKind(kind); sfx('click'); } },
    kind ? thumb(`u_${kind}_se_idle0`, 22, 0) : null, `${label} ${n}`);
  const kinds = ['spearman', 'archer', 'thegn', 'hearth', 'rider', 'alfred', 'odda', 'aethelred', 'aethelflaed'].filter(k => army[k]);
  const one = us.length === 1 ? us[0] : null, r = one ? rankOf(one) : 0, nextR = RANKS[r + 1];
  const rankLine = one && one.role === 'troop' && !U[one.kind].hero && !U[one.kind].ram ? (one.levy ? h('p', {}, h('i', {}, "A peasant Æthelred called up for this raid. He goes back to work when it's over.")) :
    h('p', {}, h('b', {}, `${RANKS[r].icon} ${RANKS[r].name}`), ` · ${one.xp || 0} experience` + (nextR ? ` (${nextR.name} at ${nextR.xp})` : '') + (r ? ` · +${Math.round(r * 8)}% damage and health` : ''),
      h('br'), h('small', {}, 'Soldiers learn by fighting: +3 for each Dane they fell, +2 for each raid they live through.'))) : null;
  const raiseBtns = one ? Object.entries(RAISE).filter(([to, x]) => x.from.includes(one.kind) && G.mode === 'endless').map(([to, x]) =>
    h('button', { class: 'btn small gold', disabled: canRaise(one, to) && afford(x.cost) ? null : '', title: U[to].desc, onclick: () => { const res = raiseElite(one, to); if (!res.ok) { toast(res.why, 'warn', 4); sfx('deny'); } else { sfx('victory'); toast(`${U[to].name}! ${U[to].desc}`, 'gold', 8); } showSelInfo(); } },
      `${to === 'rider' ? '🐎' : '🪓'} Raise to ${U[to].name} (${costText(x.cost)})`)) : [];
  const walls = us.filter(u => U[u.kind].wall), wallOn = walls.length && walls.every(u => u.wall);
  const wallBtn = walls.length ? h('button', { class: 'btn small' + (wallOn ? ' gold' : ''), title: 'Shields locked together: slower, hit a little softer, but take far less damage (half with two shield-mates close by).',
    onclick: () => { setShieldWall(walls.map(u => u.id), !wallOn); sfx('click'); showSelInfo(); } }, wallOn ? '🛡 Break the shield wall' : '🛡 Shield wall') : null;
  const up = G.mode === 'endless' ? upkeep() : 0;
  panel(h('h3', {}, us.length === 1 ? U[us[0].kind].name : `${us.length} troops`),
    h('div', { class: 'hp' }, h('i', { style: `width:${hp * 100}%` })),
    h('p', {}, Object.entries(counts).map(([k, n]) => `${n} × ${U[k].name}`).join(', ')),
    kinds.length > 1 ? h('div', { class: 'chips' }, chip(null, 'All', troops().length), ...kinds.map(k => chip(k, U[k].plural, army[k]))) : null,
    us.length === 1 && U[us[0].kind].desc ? h('p', {}, h('i', {}, U[us[0].kind].desc)) : null, rankLine,
    raiseBtns.length ? h('div', { class: 'row' }, ...raiseBtns) : null,
    raiseBtns.length && r < RANKS.length - 1 ? h('p', {}, h('small', {}, `Once he is ${RANKS[RANKS.length - 1].name} (${RANKS[RANKS.length - 1].xp} experience) you can raise him to an elite.`)) : null,
    up ? h('p', {}, h('small', {}, `💰 Your elites cost ${up} silver a month.` + (G.upkeepLate ? ' ⚠ They were not paid last month! One leaves if they are not paid again.' : ''))) : null,
    h('p', {}, h('b', {}, 'Tap the ground '), 'to march there. ', h('b', {}, 'Tap a Dane '), 'to attack. ', ...(G.mode === 'conquest' ? [h('b', {}, 'Tap a Danish gate, wall or tent '), 'to break it (archers shoot fire arrows).'] : [h('b', {}, 'Tap a wall, gate or tower '), 'to man it (they climb up at a gate or tower).'])),
    h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => { orderStop(G.sel); sfx('click'); } }, 'Hold here'), wallBtn,
      h('button', { class: 'btn small ghost', onclick: () => { G.sel.clear(); emit('select'); } }, 'Deselect')));
}
export function selectKind(kind) {
  G.sel.clear(); troops().filter(t => !kind || t.kind === kind).forEach(t => G.sel.add(t.id)); view.selB = null; emit('select');
}
function showUnitInfo(u) {
  const d = U[u.kind];
  if (u.role === 'amb') return panel(h('h3', {}, u.amb?.how === 'pace' ? 'Keep guard' : d.name), h('p', {}, u.amb?.how === 'pace' ? 'A spearman keeping watch from the top of the Stone Keep.' : d.desc));
  panel(h('h3', {}, d.name), h('div', { class: 'hp' }, h('i', { style: `width:${u.hp / u.maxhp * 100}%` })),
    h('p', {}, u.side ? 'A Dane! Select your troops (⚔ Troops) and tap this raider to attack.' :
      u.role === 'worker' ? `Working at the ${B[G.bmap.get(u.home)?.type]?.name || 'job'}.` : 'An idle peasant waiting at the campfire for work, or to be called up to the fyrd.'),
    !u.side && u.role !== 'troop' && G.mode === 'endless' ? h('p', {}, h('small', {}, '🕵 Danish spies pretend to be villagers. They never take a job, slip off alone, and you may catch the glint of a hidden axe.'),
      h('button', { class: 'btn small', style: 'margin-top:6px', onclick: () => { const r = accuse(u); sfx(r.spy ? 'victory' : 'deny'); $('info').hidden = true; } }, '🕵 Accuse of spying')) : null);
}
function showBInfo(b) {
  const d = B[b.type]; const kids = [h('h3', {}, b.dane && !/^(Danish|Jarl)/.test(d.name) ? 'Danish ' + d.name : d.name)];
  if (b.dane) { // part of a Danish camp: you break it, you don't run it
    kids.push(h('div', { class: 'hp' }, h('i', { style: `width:${b.hp / b.maxhp * 100}%` })),
      h('p', {}, B[b.type].gate ? 'Their gate. A battering ram smashes it fast; spearmen and thegns can hack it down too.' : isDefense(b) ? 'Part of the Danish palisade. Break a hole and your men can get inside.' : d.desc),
      h('p', {}, h('i', {}, 'Select your troops (⚔ Troops), then tap this to attack it. Archers shoot fire arrows at it from range.')));
    return panel(...kids);
  }
  kids.push(h('div', { class: 'hp' }, h('i', { style: `width:${b.hp / b.maxhp * 100}%` })));
  kids.push(h('p', {}, b.type === 'house' ? `Room for ${HOUSE_LV[(b.lv || 1) - 1].room} people.` : d.desc));
  if (b.type === 'house') { const lv = b.lv || 1;
    kids.push(h('p', {}, h('b', {}, HOUSE_LV[lv - 1].name), lv > 1 ? ` · +${HOUSE_LV[lv - 1].fame} ⭐ fame` : ''),
      h('p', {}, h('small', {}, lv === 1 ? 'Happy folk (60+) do up their homes, sooner beside a path or a decoration, or once the burh is known in the shire (⭐ 40).'
        : lv === 2 ? "To become a Thegn's House: 70+ happiness, ⭐ 120 fame, paving right outside and a decoration within 5 tiles." : 'The finest house in the burh! If folk get miserable (under 35) houses fall into disrepair.'))); }
  if (d.great) { // built in stages by a crew: progress, materials, crew, master, next stage, upgrades
    const crew = crewOf(b), haul = crew.filter(u => u.job && (u.job.s === 'toPile' || u.job.s === 'haul')).length, bld = crew.filter(u => u.job?.s === 'work').length;
    const crewLine = () => h('p', {}, h('b', {}, 'Crew: '), `${crew.length} of ${CREW}` + (crew.length ? ` (${haul} hauling, ${bld} building)` : ' (waiting for idle peasants at the campfire)') + (b.master ? ` + ${MASTERS[b.master].icon} ${MASTERS[b.master].name}` : ''));
    const matLine = () => b.tot ? [h('p', {}, h('b', {}, 'Materials at the site: '), `${Math.floor(delivered(b) * 100)}%`), h('div', { class: 'hp build mat' }, h('i', { style: `width:${delivered(b) * 100}%` }))] : [];
    const m = Object.entries(MASTERS).find(([, v]) => v.for.includes(b.type));
    const mc = m && bCost(b.type, m[1].cost);
    const masterBtn = () => m && !b.master && !b.done ? h('div', { class: 'row' }, h('button', { class: 'btn small', disabled: afford(mc) ? null : '', onclick: () => { const r = hireMaster(b); if (!r.ok) { toast(r.why, 'warn', 3); sfx('deny'); } else { sfx('coins'); toast(`${m[1].icon} A ${r.name} joins the crew! He works like three men, and the building will be master-built.`, 'good', 6); } showBInfo(b); } },
      `${m[1].icon} Hire a ${m[1].name} (${costText(mc)})`)) : null;
    if (b.done) {
      kids.push(h('p', {}, h('b', {}, '🏛 Finished' + (b.mb ? ' and master-built! ' : '! ')), b.type === 'meadhall' && G.meadSold ? `Last month it sold spare goods for ${fmt(G.meadSold)} silver${G.mintMonth && b.up?.mint ? ` and the mint struck ${fmt(G.mintMonth)}` : ''}.` : b.type === 'royalhall' && feasting() ? 'King Alfred is feasting here now!' : 'Its powers are working for this burh.'),
        h('p', {}, h('small', {}, '📜 ' + d.fact)));
      if (b.ugId) { const u = d.ups.find(x => x.id === b.ugId);
        kids.push(h('p', {}, h('b', {}, `Building the ${u.icon} ${u.name}: `), `${Math.floor(b.gp * 100)}%`), h('div', { class: 'hp build' }, h('i', { style: `width:${b.gp * 100}%` })), ...matLine(), crewLine(), masterBtn()); }
      kids.push(h('p', {}, h('b', {}, 'Upgrades:')), ...d.ups.map(u => h('div', { class: 'upg' + (b.up?.[u.id] ? ' got' : '') },
        h('span', {}, h('b', {}, `${u.icon} ${u.name}`), h('small', {}, ' ' + u.desc)),
        b.up?.[u.id] ? h('b', {}, '✓') : b.ugId === u.id ? h('small', {}, '🔨 building') : b.ugId ? null :
          h('button', { class: 'btn small gold', disabled: afford(bCost(b.type, u.cost)) ? null : '', onclick: () => { const r = startUpgrade(b, u.id); if (!r.ok) { toast(r.why, 'warn', 3); sfx('deny'); } else { sfx('build'); toast(`The crew starts on the ${u.name}.`, 'good', 3); } showBInfo(b); } }, costText(bCost(b.type, u.cost))))));
    } else {
      const waiting = b.gp >= 1;
      kids.push(h('p', {}, h('b', {}, `Stage ${b.gs} of ${STAGES}`), waiting ? ' done, waiting for materials to be paid for.' : ` · ${Math.floor(b.gp * 100)}% built`),
        h('div', { class: 'hp build' }, h('i', { style: `width:${greatProgress(b) * 100}%` })), ...matLine(), crewLine(),
        b.status ? h('p', {}, h('b', {}, '⚠ '), b.status) : null, masterBtn());
      if (b.gs < STAGES) { const c = stageCost(b.type, b.gs + 1);
        kids.push(h('p', {}, h('b', {}, `Stage ${b.gs + 1} needs: `), costText(c)),
          h('div', { class: 'row' }, waiting ? h('button', { class: 'btn small gold', disabled: afford(c) ? null : '', onclick: () => { const r = payStage(b); if (!r.ok) { toast(r.why, 'warn', 3); sfx('deny'); } else { sfx('build'); toast(`Stage ${b.gs} of the ${d.name} begins! The haulers fetch the materials.`, 'good', 3); } showBInfo(b); } }, `Pay for stage ${b.gs + 1}`) : null),
          h('label', { class: 'pick' }, h('input', { type: 'checkbox', checked: b.auto ? '' : null, onchange: (e) => { b.auto = e.target.checked; sfx('click'); } }), ' Pay for each stage by itself when we can afford it')); }
    }
  }
  if (d.job && !d.great) {
    const w = b.worker && G.umap.get(b.worker);
    kids.push(h('p', {}, h('b', {}, 'Worker: '), w ? 'on the job' : 'waiting for an idle peasant (needs more people)'));
    if (b.status) kids.push(h('p', {}, h('b', {}, '⚠ '), b.status));
  }
  if (b.type === 'smithy') {
    kids.push(h('p', {}, h('b', {}, 'Make:')));
    kids.push(h('div', { class: 'opts' }, ...['spears', 'bows', 'swords'].map(p => h('button', { class: 'opt' + (b.prod === p ? ' on' : ''), onclick: () => { b.prod = p; G.smithDefault = p; sfx('click'); showBInfo(b); } },
      p[0].toUpperCase() + p.slice(1), h('small', {}, costText(SMITH[p]))))));
  }
  if (b.type === 'muster') {
    const idle = G.units.filter(u => !u.dead && u.role === 'idle').length;
    kids.push(h('p', {}, `Idle peasants at the campfire: `, h('b', {}, idle)));
    kids.push(h('div', { class: 'row' }, ...['spearman', 'archer', 'thegn'].map(k => h('button', { class: 'btn small rbtn', onclick: () => doRecruit(k), disabled: !afford(U[k].cost) || !idle ? '' : null },
      thumb(`u_${U[k].sprite}_se_idle0`, 30, 0), h('span', {}, U[k].name, h('small', {}, costText(U[k].cost)))))));
  }
  if (b.type === 'market') kids.push(h('div', { class: 'row' }, h('button', { class: 'btn small gold', onclick: openMarket }, 'Open the market')));
  if (b.type === 'stockpile') kids.push(h('p', {}, ['wood', 'stone', 'barley', 'ale', 'spears', 'bows', 'swords'].map(k => `${k} ${Math.floor(G.res[k])}`).join(' · ')));
  if (b.type === 'granary') { const pop = peasants().length; const eat = pop * RATIONS[G.ration].eat; kids.push(h('p', {}, `Bread: ${Math.floor(G.res.food)}. Your ${pop} people eat ${eat} a month${eat ? ` (lasts about ${Math.floor(G.res.food / eat)} months)` : ''}.`)); }
  if (b.type === 'hall') kids.push(h('p', {}, `${peasants().length} people, room for ${housing()}. ${troops().length} troops.`), h('div', { class: 'row' }, h('button', { class: 'btn small gold', onclick: openReeve }, "Reeve's table")));
  if (b.type === 'campfire') kids.push(h('p', {}, `Idle here: ${G.units.filter(u => !u.dead && u.role === 'idle').length}. New folk only come when popularity is 50 or more and there is room in houses.`));
  if (!d.fixed) kids.push(h('div', { class: 'row' }, h('button', { class: 'btn small red', onclick: () => { demolish(b); sfx('smash'); view.selB = null; $('info').hidden = true; } }, 'Knock down (½ refund)')));
  panel(...kids);
}

// ---------------------------------------------------------------- dialogs
// openModalWith({ onClose, locked }, ...kids): onClose runs however the dialog is closed; locked hides the ✕ and ignores taps outside.
let modalOnClose = null, modalLocked = false;
export function openModalWith(o, ...kids) {
  $('modalBody').innerHTML = ''; $('modalBody').append(...kids.filter(k => k != null && k !== false)); $('modal').hidden = false;
  modalOnClose = o.onClose || null; modalLocked = !!o.locked; $('modalX').hidden = modalLocked; emit('modal', true);
}
export function openModal(...kids) { openModalWith({}, ...kids); }
export function closeModal() {
  $('modal').hidden = true; modalLocked = false; $('modalX').hidden = false;
  const f = modalOnClose; modalOnClose = null; emit('modal', false); if (f) f();
}

export function openFame() { // ⭐ Town fame: what it's made of, the levels and their rewards
  sfx('click'); const p = fameParts(), f = Math.round(G.fame || 0), lv = G.fameLv || 0, next = FAME[lv + 1];
  const row = (k, v) => h('div', { class: 'row fame' }, h('span', {}, k), h('b', {}, '+' + v));
  openModal(h('h2', {}, `⭐ Town fame: ${f}`), h('p', {}, h('b', {}, `"${FAME[lv].name}"`), next ? ` · ${next.at - f} more for "${next.name}"` : ' · the highest there is!'),
    next ? h('div', { class: 'fameBar' }, h('i', { style: `width:${Math.min(100, (f - FAME[lv].at) / (next.at - FAME[lv].at) * 100)}%` })) : null,
    h('h3', {}, 'Where it comes from'),
    row('🗿 Decorations (more of the same count less)', p.decor), row('🧱 Paved streets (1 a tile, then 1 per 4 after 60)', p.streets), row('🏠 Done-up houses', p.houses), row('🏛 Finished great buildings and upgrades', p.great), row('♥ Happy folk (65+ / 80+)', p.happy),
    h('h3', {}, 'Rewards'),
    ...FAME.slice(1).map((x, i) => h('div', { class: 'upg' + (lv >= i + 1 ? ' got' : '') }, h('span', {}, h('b', {}, `${x.at}: ${x.name}`), h('small', {}, ' ' + x.reward)), h('b', {}, lv >= i + 1 ? '✓' : '🔒'))),
    G.pilgrims ? h('p', {}, h('small', {}, `Last month pilgrims and visitors paid ${fmt(G.pilgrims)} silver.`)) : null,
    h('p', {}, h('small', {}, 'Houses grow finer by themselves when folk are happy (60+), and faster beside paths, paving and decorations. Thegns\' houses need fame 120, paving right outside, a decoration nearby and 70+ happiness.')));
}
export function openReeve() {
  sfx('click'); G._reeveOpened = true;
  const pop = peasants().length;
  const body = () => {
    const ration = h('div', { class: 'opts' }, ...RATIONS.map((r, i) => h('button', { class: 'opt' + (G.ration === i ? ' on' : ''), onclick: () => { setRation(i); sfx('click'); openReeve(); } },
      r.name, h('small', {}, `eats ${Math.ceil(pop * r.eat)}/mo · ${r.pop > 0 ? '+' : ''}${r.pop} ♥`))));
    const tax = h('div', { class: 'opts' }, ...TAXES.map((t, i) => h('button', { class: 'opt' + (G.tax === i ? ' on' : ''), onclick: () => { setTax(i); sfx('click'); openReeve(); } },
      t.name, h('small', {}, `${t.rate < 0 ? 'pay ' : ''}${Math.abs(Math.round(pop * t.rate))} 🪙/mo · ${t.pop > 0 ? '+' : ''}${t.pop} ♥`))));
    const rows = (G.popLog.length ? G.popLog : [['(next month)', 0]]).map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', { class: v > 0 ? 'pos' : v < 0 ? 'neg' : '' }, (v > 0 ? '+' : '') + v)));
    return [h('h2', {}, "The Reeve's Table"),
      h('p', {}, 'Popularity is ', h('b', {}, Math.round(G.popularity)), '. At 50 or more new folk arrive (if there are houses). Below 50, people pack up and leave!'),
      h('h3', {}, `🍞 Bread rations (granary: ${Math.floor(G.res.food)})`), ration,
      h('h3', {}, `🪙 Taxes (silver: ${Math.floor(G.res.silver)})`), tax,
      h('h3', {}, 'Last month'), h('table', { class: 'factors' }, rows),
      h('p', {}, h('small', {}, 'Ale from an alehouse adds up to +4, and churches up to +3 a month.'))];
  };
  openModal(...body());
}

export function openMarket() {
  sfx('click');
  const row = (k) => [h('span', {}, resIcon(k, 20)), h('b', {}, k), h('span', {}, fmt(G.res[k])),
    h('button', { class: 'btn small', onclick: () => { const r = trade(k, 5, true); if (!r.ok) { toast(r.why, 'warn'); sfx('deny'); } else sfx('coins'); openMarket(); } }, `Buy 5 (${MARKET[k][0] * 5})`),
    h('button', { class: 'btn small ghost', onclick: () => { const r = trade(k, 5, false); if (!r.ok) { toast(r.why, 'warn'); sfx('deny'); } else sfx('coins'); openMarket(); } }, `Sell 5 (+${MARKET[k][1] * 5})`),
    h('button', { class: 'btn small ghost', onclick: () => { const n = Math.floor(G.res[k] / 2); const r = n > 0 ? trade(k, n, false) : { ok: false, why: 'Nothing to sell' }; if (!r.ok) { toast(r.why, 'warn'); sfx('deny'); } else sfx('coins'); openMarket(); } }, `Sell half (+${fmt(MARKET[k][1] * Math.floor(G.res[k] / 2))})`)];
  openModal(h('h2', {}, 'Market'), h('p', {}, `Silver: ${fmt(G.res.silver)} 🪙`), h('div', { class: 'trade' }, ...Object.keys(MARKET).flatMap(row)));
}

// ---------------------------------------------------------------- 📈 Improve: where the surplus goes
const mx = (v) => v < 100 ? String(Math.round(v * 100) / 100) : fmt(v);
let impTab = 'tools';
export function openImprove(tab) {
  if (tab) impTab = tab; else sfx('click');
  const kn = K.n; accrue(G.burh);
  const buy = (fn, msg) => () => { const r = fn(); if (!r.ok) { toast(r.why, 'warn'); sfx('deny'); } else { sfx('build'); const t = msg && msg(r); if (t) toast(t, 'good', 4); save(); } openImprove(impTab); };
  const costBtn = (label, cost, ok, onclick) => h('button', { class: 'btn small' + (ok ? ' gold' : ''), disabled: ok ? null : '', onclick }, label, h('small', {}, cost));
  const tabs = h('div', { class: 'tabs2' }, ...[['tools', '⚒ Tools & land'], ['officials', '🛡 Leaders'], ['learning', '📚 Learning']].map(([id, l]) =>
    h('button', { class: 'opt' + (impTab === id ? ' on' : ''), 'data-tab': id, onclick: () => { sfx('click'); openImprove(id); } }, l)));
  G._impTab = impTab; emit('improve', impTab);
  const rate = tributeRate(G.burh);
  const treasury = h('div', { class: 'treasury' }, h('span', {}, '👑 Kingdom treasury: ', h('b', {}, fmt(kn.treasury)), ` silver (+${fmt(rate)}/min from your other burhs)`),
    h('button', { class: 'btn small', disabled: kn.treasury >= 1 ? null : '', onclick: () => { const v = takeTreasury(1); G.res.silver += v; hooks.save && hooks.save(); sfx('coins'); toast(`${fmt(v)} silver brought from the treasury.`, 'good', 3); openImprove(impTab); } }, 'Take it all'));
  let body = [];
  if (impTab === 'tools') {
    const rows = Object.entries(LADDERS).map(([id, L]) => {
      const lv = lvOf(id), c = ladderCost(id, lv), has = G.buildings.filter(b => L.for.includes(b.type)).length;
      return h('div', { class: 'ladder' + (has ? '' : ' none') }, thumb(L.icon, 40, 2),
        h('div', { class: 'lad-txt' }, h('b', {}, L.name), h('small', {}, `Now: ${stepName(id, lv)} · ×${mx(ladderMult(lv, id))} ${L.what}`),
          h('small', { class: 'next' }, `Next: ${stepName(id, lv + 1)} (×${mx(ladderMult(lv + 1, id))})`)),
        costBtn('Upgrade', costText(c), afford(c), buy(() => upgradeLadder(id), (r) => `New tools: ${r.name}!`)));
    });
    const cl = G.claim; const land = cl ? (() => {
      const c = claimPrice(), w = cl.x1 - cl.x0 + 1, hh = cl.y1 - cl.y0 + 1;
      return h('div', { class: 'ladder' }, h('span', { class: 'big' }, '🗺'),
        h('div', { class: 'lad-txt' }, h('b', {}, 'Claim more hides'), h('small', {}, `Your land: ${w} × ${hh}. Pushes the border out ${LAND.step} tiles each way: new woods, stone and room to build.`)),
        canClaim() ? costBtn('Claim', costText(c), afford(c), buy(claimLand)) : h('small', {}, 'All land claimed!'));
    })() : null;
    body = [h('p', {}, 'Better tools make every worker of that trade bring back more. Each step doubles the output, and the steps never run out.'), land, h('div', { class: 'ladders' }, ...rows)];
  } else if (impTab === 'officials') {
    const cfg = G.offCfg;
    const setting = (label, key, vals) => h('div', { class: 'opts small' }, h('small', {}, label), ...vals.map(v => h('button', { class: 'opt' + (cfg[key] === v ? ' on' : ''), onclick: () => { cfg[key] = v; sfx('click'); openImprove(impTab); } }, fmt(v))));
    body = [h('p', {}, 'Leaders do parts of the job for you. Hire one, then promote him: every rank adds something new, and at the top his skill tree opens. They serve every burh, and stay when the crown passes.'),
      ...LEADERS.map(L => leaderCard(L, setting, buy, costBtn))];
  } else {
    const churches = G.buildings.filter(b => b.type === 'church').length;
    const gl = kn.great, gc = greatCost(gl);
    body = [h('p', {}, h('b', {}, `📚 Learning: ${fmt(kn.learn)}`), ` (this burh: +${fmt(G.learnMonth || 0)} last month from ${churches} church${churches === 1 ? '' : 'es'})`),
      G.learnShort ? h('p', { class: 'warn' }, '⚠ Not enough silver for the monks last month, so they copied fewer books. Keep more silver, or sell some goods.') : null,
      h('p', {}, h('small', {}, 'Monks at each Minster Church turn 20 silver a month into Learning. Learning belongs to the whole kingdom: what you learn here helps every burh, and you keep it when the crown passes.')),
      h('div', { class: 'ladders' }, ...TECHS.map(t => h('div', { class: 'ladder' + (techHas(t.id) ? ' got' : '') }, h('span', { class: 'big' }, techHas(t.id) ? '✅' : '📜'),
        h('div', { class: 'lad-txt' }, h('b', {}, t.name), h('small', {}, t.desc), h('small', { class: 'next' }, t.fact)),
        techHas(t.id) ? h('small', {}, 'Known') : costBtn('Learn', `${fmt(t.cost)} learning`, kn.learn >= t.cost, buy(() => buyTech(t.id), (r) => `Learned: ${r.t.name}!`)))),
        h('div', { class: 'ladder' }, h('span', { class: 'big' }, '🌟'),
          h('div', { class: 'lad-txt' }, h('b', {}, `Great learning ${gl ? romanN(gl) : ''}`), h('small', {}, `Every trade in every burh makes 50% more, for ever. Now ×${mx(Math.pow(1.5, gl))}.`)),
          costBtn('Study', `${fmt(gc)} learning`, kn.learn >= gc, buy(buyGreat, () => 'Great learning! Everything grows.'))))];
  }
  openModal(h('h2', {}, '📈 Improve the burh'), tabs, treasury, ...body,
    h('p', {}, h('small', {}, 'A hide was the land needed to feed one family. Alfred counted his burhs in hides!')));
}
// a leader: his rank ladder (each rank a new power), promote button, then the skill tree at the top rank
function leaderCard(L, setting, buy, costBtn) {
  const s = lead(L.id), r = s.rank, c = nextCost(L), top = r >= TOP;
  const head = h('div', { class: 'ladder lead-head' }, h('span', { class: 'big' }, L.icon),
    h('div', { class: 'lad-txt' }, h('b', {}, `${L.name}: ${rankName(L, r)}${s.vet ? ' ★' + s.vet : ''}`),
      h('small', {}, r ? (L.id === 'general' ? `Serves every burh in the kingdom. His drilling makes soldiers ${Math.round(5 * (r + s.vet))}% stronger.` : 'Serves every burh in the kingdom.') : L.blurb),
      r && G.offLog?.[L.id] ? h('small', { class: 'next' }, 'Last month: ' + G.offLog[L.id]) : null,
      r ? h('div', { class: 'opts small' }, h('small', {}, 'Let him work in this burh:'), ...[[true, 'Yes'], [false, 'No']].map(([v, l]) => h('button', { class: 'opt' + ((G.offCfg[onKey(L)] ?? true) === v ? ' on' : ''), onclick: () => { G.offCfg[onKey(L)] = v; sfx('click'); openImprove('officials'); } }, l))) : null,
      L.id === 'general' && r >= 2 ? setting('Army size:', 'army', [10, 20, 40, 80, 160]) : null,
      L.id === 'steward' && r >= 3 ? setting('Keep (sells the rest):', 'keep', [100, 500, 2000, 10000, 100000]) : null,
      L.id === 'spymaster' && r >= 3 ? h('small', { class: 'next' }, G.spyCount ? `👁 ${G.spyCount} ${G.spyCount > 1 ? 'spies are' : 'spy is'} hiding in this burh (as of last month).` : '👁 No spies found last month.') : null,
      L.id === 'spymaster' && G.stats.spies ? h('small', {}, `Spies caught here: ${G.stats.spies}`) : null),
    costBtn(r ? (top ? 'Veteran ★' + (s.vet + 1) : 'Promote') : 'Hire', costText(c), afford(c), buy(() => promoteLeader(L), (x) => x.s.rank === 1 && !x.s.vet ? `${L.name} hired as a ${x.name}!` : top ? `Veteran ★${x.s.vet}: +1 skill point${L.id === 'general' ? ', soldiers 5% stronger' : ''}.` : `Promoted to ${x.name}!`)));
  const ranks = h('div', { class: 'ranks' }, ...L.ranks.map((k, i) => h('div', { class: 'rank' + (i < r ? ' got' : i === r ? ' next' : '') },
    h('b', {}, `${i < r ? '✅' : i === r ? '⬆' : '🔒'} ${i + 1}. ${k.name}`), h('small', {}, k.power), i === r ? h('small', { class: 'next' }, '📜 ' + k.fact) : null)));
  let tree = null;
  if (top) {
    const pts = points(L);
    tree = h('div', { class: 'tree' }, h('p', {}, h('b', {}, `Skill tree: ${pts} point${pts === 1 ? '' : 's'} to spend.`), ' Each veteran level gives one more. Pick a side, or save up for both.'),
      h('div', { class: 'branches' }, ...L.tree.map(br => h('div', { class: 'branch' }, h('b', {}, (br.icon || (br.id === 'atk' ? '⚔' : '🛡')) + ' ' + br.name), h('small', {}, br.desc),
        ...br.nodes.map((nd, i) => { const got = s.tree[nd.id], ck = canLearn(L, br.id, i);
          return h('div', { class: 'node' + (got ? ' got' : '') }, h('b', {}, (got ? '✅ ' : '') + nd.name), h('small', {}, nd.desc),
            got ? null : h('button', { class: 'btn small' + (ck.ok ? ' gold' : ''), disabled: ck.ok ? null : '', title: ck.why || '', onclick: buy(() => learnSkill(L, br.id, i), () => `Learned: ${nd.name}!`) }, ck.ok ? 'Learn (1 point)' : ck.why)); })))),
      s.spent ? costBtn('Rethink tactics (all points back)', costText(rethinkCost(L)), afford(rethinkCost(L)), buy(() => rethinkLeader(L), () => 'Points back. Choose again!')) : null);
  }
  const open = openLeaders.get(L.id) ?? (L === LEADERS.find(o => !lead(o.id).rank) || L === LEADERS.find(o => lead(o.id).rank && afford(nextCost(o))));
  const more = h('button', { class: 'btn small ghost more', onclick: () => { openLeaders.set(L.id, !open); sfx('click'); openImprove('officials'); } }, open ? '▲ Hide ranks' : '▼ Ranks and skills');
  return h('div', { class: 'leader', 'data-leader': L.id }, head, more, open ? ranks : null, open ? tree : null);
}
const openLeaders = new Map();
const onKey = (L) => L.id === 'general' ? 'gen' : 'on_' + L.id;
const romanN = (n) => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] || String(n);

export function factCard() { return h('div', { class: 'fact' }, '📜 ', FACTS[(Math.random() * FACTS.length) | 0]); }
export function soundToggles() {
  return h('div', { class: 'opts' },
    h('button', { class: 'opt' + (S.music ? ' on' : ''), onclick: (e) => { setMusic(!S.music); e.currentTarget.classList.toggle('on', S.music); } }, '🎵 Music'),
    h('button', { class: 'opt' + (S.sfx ? ' on' : ''), onclick: (e) => { setSfx(!S.sfx); e.currentTarget.classList.toggle('on', S.sfx); } }, '🔔 Sounds'));
}
