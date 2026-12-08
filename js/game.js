// Hold the Borough: simulation (economy, peasants, troops, Danes, raids).
import { B, U, RANKS, RANK_BONUS, rankOf, RAISE, HEROES, HERO_BACK, LEVY_MAX, RATIONS, TAXES, MONTH_SECS, GREAT_MONTHS, CREW, MASTERS, FAME, HOUSE_LV, SILLY, MARKET, fmt, LADDERS, ladderOf, ladderMult, ladderCost, stepName, LAND, claimCost } from './data.js';
import { genMap, T, astar, flowField, DIRS, rng } from './map.js';
import { has as tech, renownMult, greatMult, reignGreed, addLearning, OFFICIALS } from './kingdom.js';
import { lead, skill as gskill, drill, foldShireReeve, foldOfficial, nextCost, promote, rankName, rethinkCost, rethink } from './leaders.js';
import { takeTreasury } from './kingdom.js';

export const G = { ready: false };
const listeners = {};
export const on = (ev, fn) => ((listeners[ev] ||= []).push(fn));
export const emit = (ev, ...a) => (listeners[ev] || []).forEach(f => f(...a));
export const toast = (text, kind = 'info', ttl = 5) => emit('toast', { text, kind, ttl });
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// ---------------------------------------------------------------- setup
export function newGame(opt) {
  for (const k of Object.keys(G)) delete G[k];
  const W = opt.W || 56, H = opt.H || 56;
  const center = opt.center || [W / 2, H / 2 + 4];
  const map = opt.map || genMap({ W, H, seed: opt.seed ?? 7, river: opt.river ?? 0.22, forest: opt.forest ?? 0.5,
    stone: opt.stone ?? 0.5, marsh: opt.marsh ?? 0.25, center, clear: opt.clear ?? 7, entries: opt.entries ?? 3, off: opt.off || 0, baseH: opt.baseH });
  Object.assign(G, {
    ready: true, alarm: null, mode: opt.mode || 'endless', scen: opt.scen || null, burh: opt.burh || null, opt,
    map, W: map.W, H: map.H, time: 0, month: opt.month ?? 2, monthT: 0, year: opt.year ?? 878, speed: 1, paused: false,
    res: Object.assign({ wood: 60, stone: 15, food: 60, barley: 0, ale: 0, spears: 4, bows: 3, swords: 0, silver: 80 }, opt.res || {}),
    popularity: opt.popularity ?? 62, ration: 2, tax: 1, popLog: [], popDelta: 0,
    buildings: [], bmap: new Map(), units: [], umap: new Map(), ships: [], shots: [], fx: [], nextId: 1,
    raid: { wave: 0, nextMonth: (opt.month ?? 2) + (opt.firstRaid ?? 4), state: 'calm', greed: 1, plan: null, survived: 0, gelt: 0 },
    sel: new Set(), flowDirty: true, flow: null, arriveT: 0, leaveT: 0, scanT: 0, alfredBack: 0,
    ruins: [], ring: null, ringOld: null, feastUntil: 0, nextFeast: 0, meadSold: 0, fame: 0, fameLv: 0, fameBest: 0, nextGift: 0, pilgrims: 0, fameT: 0, turned: 0, lt: null, gen: null, spyCount: 0, oldEald: false, heroes: {}, heroT: 0, upkeepLate: 0, upkeepMonth: 0, levyRaid: false,
    stats: { kills: 0, lost: 0, raids: 0, built: 0 }, over: null, eventLog: [], smithDefault: 'spears',
    lv: { ...(opt.lv || {}) }, off: {}, offCfg: { keep: 500, army: 20 }, claim: opt.off ? { x0: opt.off, y0: opt.off, x1: opt.off + 55, y1: opt.off + 55, n: 0 } : null,
  });
  G.center = center;
  const hx = Math.round(center[0] - 2), hy = Math.round(center[1] - 1.5);
  if (!opt.noHall) {
    placeBuilding('hall', hx, hy, true);
    placeBuilding('campfire', hx + 1, hy + 5, true);
    if (!opt.bare) {
      placeBuilding('stockpile', hx + 5, hy + 1, true);
      placeBuilding('granary', hx - 3, hy + 1, true);
    }
  }
  const startPeasants = opt.peasants ?? 8;
  const cf = G.buildings.find(b => b.type === 'campfire');
  for (let i = 0; i < startPeasants; i++) if (cf) spawnUnit(i % 3 ? 'peasant' : 'peasant2', cf.x + 0.5 + (Math.random() - 0.5) * 2, cf.y + 0.5 + (Math.random() - 0.5) * 2);
  if (!opt.noAlfred && G.buildings.length) { const h = G.buildings[0]; spawnUnit('alfred', h.x + 1.5, h.y + h.h + 1.2); }
  for (const [k, n] of Object.entries(opt.troops || { spearman: 3 })) for (let i = 0; i < n; i++) {
    const h = G.buildings[0] || { x: center[0], y: center[1], w: 1, h: 1 };
    spawnUnit(k, h.x + 0.5 + i % 4, h.y + h.h + 2 + Math.floor(i / 4));
  }
  if (opt.setup) opt.setup(G);
  recomputeWalls(); G.flowDirty = true;
  emit('new');
  return G;
}

// ---------------------------------------------------------------- buildings
const idx = (x, y) => y * G.W + x;
export const bAt = (x, y) => (x < 0 || y < 0 || x >= G.W || y >= G.H) ? null : G.bmap.get(G.map.struct[idx(x, y)]) || null;
export const isDefense = (b) => !!(B[b.type].wall || B[b.type].gate || B[b.type].tower);
// a great building (the Stone Keep) only works as a tower once it's finished
const towerUp = (b) => !!B[b.type].tower && (!B[b.type].great || !!b.done);

export function canPlace(type, x, y) {
  const d = B[type], m = G.map;
  if (d.great) { if (G.mode !== 'endless') return { ok: false, why: 'Great buildings are for your endless burhs' };
    if (G.buildings.some(b => b.type === type)) return { ok: false, why: `This burh already has a ${d.name} (one of each per burh)` }; }
  if (d.cat === 'decor' && G.mode !== 'endless') return { ok: false, why: 'Decorations are for your endless burhs' };
  if (x < 0 || y < 0 || x + d.w > G.W || y + d.h > G.H) return { ok: false, why: 'Off the map' };
  if (d.ground) { const k = idx(x, y), t = m.ter[k]; // a path or street changes the ground itself
    if (!inClaim(x, y)) return { ok: false, why: 'Not your land yet: claim more hides in 📈 Improve' };
    if (m.struct[k] >= 0) return { ok: false, why: 'Something is already built here' };
    if (t === T.WATER || t === T.MARSH) return { ok: false, why: "Can't lay a path there" };
    if (t === T.STONE) return { ok: false, why: 'Save the stony ground for quarries' };
    if (m.tree[k] || m.rock[k]) return { ok: false, why: 'Trees or rocks in the way' };
    if (t === T.PAVE || (d.ground === 'road' && t === T.ROAD)) return { ok: false, why: d.ground === 'road' ? 'Already a path' : 'Already paved' };
    return { ok: true }; }
  let stone = 0;
  for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) {
    const k = idx(x + i, y + j), t = m.ter[k];
    if (!inClaim(x + i, y + j)) return { ok: false, why: 'Not your land yet: claim more hides in 📈 Improve' };
    if (m.struct[k] >= 0) { const o = G.bmap.get(m.struct[k]); // a gate or tower can go straight into a wall line
      if ((d.gate || d.tower) && o && !o.dane && B[o.type].wall) continue;
      if (d.wall === 'stone' && o && o.type === 'palisade') continue; // upgrade wood to stone
      if (d.gate === 'stone' && o && o.type === 'woodgate') continue;
      return { ok: false, why: 'Something is already built here' }; }
    if (t === T.WATER) return { ok: false, why: "Can't build on water" };
    if (t === T.MARSH && !d.wall) return { ok: false, why: 'Too boggy to build here' };
    if (m.tree[k]) return { ok: false, why: 'Trees in the way (woodcutters will clear them)' };
    if (m.rock[k] && !d.needStone) return { ok: false, why: 'Rocks in the way' };
    if (t === T.STONE) stone++;
    if (G.units.some(u => u.side === 1 && !u.dead && (u.x | 0) === x + i && (u.y | 0) === y + j)) return { ok: false, why: 'Danes standing there!' };
  }
  if (d.needStone && stone < 2) return { ok: false, why: 'A quarry must be on grey stony ground' };
  return { ok: true };
}
export function afford(cost, n = 1) { if (!G.res) return false; for (const [k, v] of Object.entries(cost || {})) if ((G.res[k] || 0) < v * n) return false; return true; }
function pay(cost, n = 1) { for (const [k, v] of Object.entries(cost || {})) G.res[k] -= v * n; }
export function costText(cost) { return Object.entries(cost || {}).map(([k, v]) => `${fmt(v)} ${k}`).join(', ') || 'free'; }

// ---------------------------------------------------------------- growth: tool ladders and land claims
export const lvOf = (id) => (G.lv && G.lv[id]) || 0;
export const outMult = (type) => {
  const l = ladderOf(type); let k = l && l !== 'arms' ? ladderMult(lvOf(l)) : 1;
  if (G.mode === 'endless') { k *= renownMult() * greatMult(); if ((type === 'wheatfarm' || type === 'barleyfarm') && tech('fyrd')) k *= 1.5; if ((type === 'quarry' || type === 'woodcutter') && sk('goodstone')) k *= 1.5; }
  return k;
};
const kingdomOn = () => G.mode === 'endless' || G.mode === 'conquest'; // the kingdom's techs and leaders apply in endless burhs and your attacks, not the campaign
const techOn = (id) => kingdomOn() && tech(id);
// the war general (leaders.js): his rank, skills and whether this burh lets him command
export const genRank = () => kingdomOn() ? lead('general').rank : 0;
const genOn = () => genRank() > 0 && (G.offCfg?.gen ?? true);
const sk = (id) => kingdomOn() && gskill(id);
// a leader's rank in this burh (0 if not hired, or told not to work here)
export const lrank = (id) => kingdomOn() && (G.offCfg?.['on_' + id] ?? true) ? lead(id).rank : 0;
// what a building costs after the leaders' discounts
const TIMBER_DEF = ['palisade', 'woodgate', 'watchtower'], STONE_DEF = ['stonewall', 'stonegate', 'stonetower'];
export function bCost(type, base = B[type].cost || {}) {
  if (!kingdomOn()) return base;
  let k = 1; if (lead('builder').rank >= 5) k *= 0.8; if (sk('thrift')) k *= 0.75;
  if (sk('cheaptimber') && TIMBER_DEF.includes(type)) k *= 0.5; if (sk('masons') && STONE_DEF.includes(type)) k *= 0.5;
  if (k === 1) return base; const o = {}; for (const [r, v] of Object.entries(base)) o[r] = Math.max(1, Math.ceil(v * k)); return o;
}
export const claimPrice = () => { const c = claimCost(G.claim.n); if (!sk('royalworks')) return c; const o = {}; for (const [r, v] of Object.entries(c)) o[r] = Math.ceil(v / 2); return o; };
const rangeOf = (u) => { const r = U[u.kind].range; return r > 1 ? r + (sk('eyes') ? 2 : 0) + (sk('watchfires') && u.z > 1.8 ? 2 : 0) : r; };
export const armsMult = () => ladderMult(lvOf('arms'), 'arms');
export function upgradeLadder(id) {
  const lv = lvOf(id), c = ladderCost(id, lv);
  if (!afford(c)) return { ok: false, why: 'You need ' + costText(c) };
  pay(c); G.lv[id] = lv + 1; G.stats.upgrades = (G.stats.upgrades || 0) + 1;
  emit('upgraded', id);
  return { ok: true, name: stepName(id, lv + 1) };
}
// ---------------------------------------------------------------- officials: they play parts of the game for you
export function hireOfficial(id) {
  const o = OFFICIALS.find(x => x.id === id); if (!o || G.off[id]) return { ok: false, why: 'Already hired' };
  if (!afford(o.cost)) return { ok: false, why: 'You need ' + costText(o.cost) };
  pay(o.cost); G.off[id] = true; emit('hired', id); return { ok: true, o };
}
export function fireOfficial(id) { delete G.off[id]; }
// leaders (leaders.js): paid for from this burh, they serve the whole kingdom
export function promoteLeader(L) {
  const c = nextCost(L); if (!afford(c)) return { ok: false, why: 'You need ' + costText(c) };
  pay(c); const s = promote(L); emit('promoted', L.id); return { ok: true, s, name: rankName(L, s.rank) };
}
export function rethinkLeader(L) { const c = rethinkCost(L); if (!afford(c)) return { ok: false, why: 'You need ' + costText(c) }; pay(c); rethink(L); return { ok: true }; }
// put a building on the nearest free spot around the Hall (used by the Hayward)
const onRing = (x, y) => { const R = G.ring; return !!R && ((x === R.x0 || x === R.x1) && y >= R.y0 && y <= R.y1 || (y === R.y0 || y === R.y1) && x >= R.x0 && x <= R.x1); };
export function autoPlace(type) {
  const hall = G.buildings.find(b => b.type === 'hall'); if (!hall || !afford(bCost(type))) return false;
  for (let r = 3; r < 30; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = hall.x + dx, y = hall.y + dy;
    // leave a 1-tile lane round each new building so nobody gets boxed in
    let clear = true; for (let j = -1; j <= B[type].h && clear; j++) for (let i = -1; i <= B[type].w; i++) { const o = bAt(x + i, y + j); if ((o && !B[o.type].walk) || onRing(x + i, y + j)) { clear = false; break; } }
    if (clear && canPlace(type, x, y).ok) return placeBuilding(type, x, y).ok;
  }
  return false;
}
function runOfficials() { leadersMonth(); }

export const inClaim = (x, y) => !G.claim || (x >= G.claim.x0 && x <= G.claim.x1 && y >= G.claim.y0 && y <= G.claim.y1);
export function canClaim() { const c = G.claim; return !!c && (c.x0 > 0 || c.y0 > 0 || c.x1 < G.W - 1 || c.y1 < G.H - 1); }
export function claimLand() {
  if (!canClaim()) return { ok: false, why: 'You already hold all the land here' };
  const c = claimPrice(); if (!afford(c)) return { ok: false, why: 'You need ' + costText(c) };
  pay(c); const k = LAND.step, cl = G.claim;
  cl.x0 = Math.max(0, cl.x0 - k); cl.y0 = Math.max(0, cl.y0 - k); cl.x1 = Math.min(G.W - 1, cl.x1 + k); cl.y1 = Math.min(G.H - 1, cl.y1 + k); cl.n++;
  emit('terrain'); emit('claimed');
  return { ok: true };
}

export function placeBuilding(type, x, y, free = false) {
  const d = B[type];
  if (!free) {
    const c = canPlace(type, x, y); if (!c.ok) return c;
    const cost = bCost(type);
    if (!afford(cost)) return { ok: false, why: 'Not enough ' + Object.keys(cost).filter(k => G.res[k] < cost[k]).join(' and ') };
    pay(cost); var paid = cost;
  }
  if (d.ground) { G.map.ter[idx(x, y)] = d.ground === 'pave' ? T.PAVE : T.ROAD; G.flowDirty = true; if (!free) G.stats.built++; emit('terrain'); return { ok: true }; }
  if (d.gate || d.tower || d.wall === 'stone') for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) { const o = bAt(x + i, y + j); if (o && (B[o.type].wall || (d.gate === 'stone' && o.type === 'woodgate')) && o.type !== type) demolish(o); }
  const b = { id: G.nextId++, type, x, y, w: d.w, h: d.h, hp: d.hp, maxhp: d.hp, worker: null, timer: 0, fire: 0, mask: 0,
    prod: type === 'smithy' ? G.smithDefault : null, built: G.time, dane: !!d.dane, paid: paid || undefined };
  for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) {
    const k = idx(x + i, y + j); G.map.struct[k] = b.id; G.map.tree[k] = 0; if (d.needStone) G.map.rock[k] = 0;
    if (G.map.ter[k] === T.FOREST) G.map.ter[k] = T.GRASS;
  }
  if (d.great) { b.gs = 1; b.gp = 0; b.auto = true; b.crew = []; b.up = {}; b.hp = b.maxhp = greatHp(b); setLoad(b, paid || bCost(type)); }
  G.buildings.push(b); G.bmap.set(b.id, b);
  if (isDefense(b)) recomputeWalls(x - 1, y - 1, x + d.w, y + d.h);
  G.flowDirty = true; if (!free) G.stats.built++;
  emit('built', b); emit('terrain');
  return { ok: true, b };
}

// ---------------------------------------------------------------- great buildings (Phase H): built in stages by a crew
// A crew of up to CREW peasants: haulers carry each stage's materials from the stockpile to the site (b.del of b.tot loads),
// builders turn delivered materials into progress (b.gp, 0..1). A hired master craftsman works like three men.
// Finished buildings can take two upgrades (b.up), built the same way (b.ugId while it's going up).
export const STAGES = 3;
export const stageCost = (type, n) => bCost(type, B[type].stages[n - 1]);
const HAULED = ['wood', 'stone', 'ale'];
function setLoad(b, cost) { // materials for the next stage/upgrade: paid now, but they still have to be carried to the site
  let tot = 0, mat = 'stone', top = 0; for (const k of HAULED) { const v = cost[k] || 0; tot += v; if (v > top) { top = v; mat = k; } }
  b.tot = tot; b.del = 0; b.mat = mat;
}
const greatHp = (b) => Math.round(B[b.type].hp * (b.done ? 1 : 0.15 + 0.2 * b.gs) * (b.mb ? 1.25 : 1) * (b.up?.curtain ? 1.5 : 1)); // stronger as it rises
const greatSpeed = () => (lrank('builder') >= 3 ? 1.5 : 1) * (sk('quick') ? 1.25 : 1); // the Master Builder (Wright and up) hurries it along
export const greatDone = (type) => G.buildings.some(b => b.type === type && b.done);
export const greatUp = (type, id) => G.buildings.some(b => b.type === type && b.done && b.up?.[id]);
export const greatQ = (type) => (G.buildings.some(b => b.type === type && b.done && b.mb) ? 1.1 : 1); // master-built: +10% to its powers
export const greatProgress = (b) => b.done ? 1 : (b.gs - 1 + b.gp) / STAGES;
export const working = (b) => !b.done || !!b.ugId;          // the crew has something to do
export const delivered = (b) => (b.tot > 0 ? Math.min(1, b.del / b.tot) : 1);
export const crewOf = (b) => (b.crew || []).map(id => G.umap.get(id)).filter(u => u && !u.dead && u.home === b.id);
export function payStage(b) { // start the next stage: the builders need the materials first
  if (!b || b.done || b.gp < 1 || b.gs >= STAGES) return { ok: false, why: 'Nothing to pay for yet' };
  const c = stageCost(b.type, b.gs + 1); if (!afford(c)) return { ok: false, why: 'Not enough ' + Object.keys(c).filter(k => G.res[k] < c[k]).join(' and ') };
  pay(c); b.paid = { ...(b.paid || {}) }; for (const [k, v] of Object.entries(c)) b.paid[k] = (b.paid[k] || 0) + v;
  b.gs++; b.gp = 0; b.status = null; setLoad(b, c); const f = b.hp / b.maxhp; b.maxhp = greatHp(b); b.hp = Math.round(b.maxhp * f);
  return { ok: true };
}
export function startUpgrade(b, id) {
  const u = B[b.type].ups?.find(x => x.id === id);
  if (!u || !b.done) return { ok: false, why: 'Finish the building first' };
  if (b.up?.[id]) return { ok: false, why: 'Already built' }; if (b.ugId) return { ok: false, why: 'The crew is busy with another upgrade' };
  const c = bCost(b.type, u.cost); if (!afford(c)) return { ok: false, why: 'Not enough ' + Object.keys(c).filter(k => G.res[k] < c[k]).join(' and ') };
  pay(c); b.paid = { ...(b.paid || {}) }; for (const [k, v] of Object.entries(c)) b.paid[k] = (b.paid[k] || 0) + v;
  b.ugId = id; b.gp = 0; b.crew = b.crew || []; setLoad(b, c); b.status = null; return { ok: true };
}
export function hireMaster(b) {
  const m = Object.entries(MASTERS).find(([, v]) => v.for.includes(b.type)); if (!m || b.done) return { ok: false, why: 'Masters only help raise the building itself' };
  if (b.master) return { ok: false, why: 'He is already here' };
  const c = bCost(b.type, m[1].cost); if (!afford(c)) return { ok: false, why: 'Not enough silver' };
  pay(c); b.master = m[0]; return { ok: true, name: m[1].name };
}
function crewDone(b) { for (const u of crewOf(b)) jobless(u); b.crew = []; }
function stageDone(b) { // the builders just finished the current stage or upgrade
  if (b.ugId) { const u = B[b.type].ups.find(x => x.id === b.ugId); b.up = { ...(b.up || {}), [b.ugId]: true }; b.ugId = null; b.gp = 1; b.master = null;
    b.maxhp = greatHp(b); b.hp = b.maxhp; crewDone(b); toast(`${u.icon} The ${u.name} at the ${B[b.type].name} is finished! ${u.desc}`, 'gold', 8); emit('greatDone', b); return; }
  if (b.gs >= STAGES) return finishGreat(b);
  toast(`Stage ${b.gs} of the ${B[b.type].name} is done!` + (b.auto ? '' : ' Tap it to pay for the next stage.'), 'good', 5);
}
function finishGreat(b) {
  b.done = true; b.gp = 1; b.status = null; if (b.master) { b.mb = true; b.master = null; }
  b.maxhp = greatHp(b); b.hp = b.maxhp; crewDone(b);
  G.stats.great = (G.stats.great || 0) + 1;
  toast(`🏛 The ${B[b.type].name} is finished${b.mb ? ' (master-built: tougher and 10% stronger powers)' : ''}! ${B[b.type].fact}`, 'gold', 10); emit('greatDone', b);
}
// fill each great building's crew from the idle peasants (after the ordinary jobs, and always leaving two at the campfire)
function assignCrews() {
  for (const b of G.buildings) {
    if (!B[b.type].great || !working(b)) continue;
    b.crew = crewOf(b).map(u => u.id);
    while (b.crew.length < CREW) {
      const idle = G.units.filter(u => !u.dead && u.role === 'idle' && !u.leaving && !u.spy); if (idle.length <= 2) return;
      const u = idle.reduce((a, c) => (Math.hypot(a.x - b.x, a.y - b.y) < Math.hypot(c.x - b.x, c.y - b.y) ? a : c));
      u.role = 'worker'; u.home = b.id; u.job = { s: 'toWork', t: 0 }; b.crew.push(u.id);
      const [ax, ay] = approach(b, u); goTo(u, ax, ay);
    }
  }
}
// one crew member's turn (peasantStep hands over when his home is a great building)
function crewStep(u, b, j, dt) {
  if (!working(b)) { b.crew = (b.crew || []).filter(id => id !== u.id); return jobless(u); }
  const atSite = () => { const [ax, ay] = approach(b, u); goTo(u, ax, ay); };
  switch (j.s) {
    case 'toWork': { // at the site: haul, build, or wait
      u.hidden = false; j.t = 0;
      if (!b.done && b.gp >= 1) { // stage finished: the next one has to be paid for
        if (b.auto && payStage(b).ok) { b.status = null; } else { b.status = `Stage ${b.gs + 1}: needs ${costText(stageCost(b.type, b.gs + 1))}`; setAnim(u, 'idle'); return; } }
      const crew = crewOf(b), haulers = crew.filter(o => o.job && (o.job.s === 'toPile' || o.job.s === 'haul')).length;
      const short = b.del < b.tot, starved = b.gp >= delivered(b) - 0.02;
      if (short && (starved || haulers < Math.ceil(crew.length / 3))) {
        const s = nearestB(u, x => x.type === 'stockpile');
        if (!s) { b.status = 'The haulers need a Stockpile!'; setAnim(u, 'idle'); return; }
        j.s = 'toPile'; j.store = s.id; const [ax, ay] = approach(s, u); goTo(u, ax, ay); return; }
      if (starved) { b.status = 'Waiting for materials'; setAnim(u, 'idle'); return; }
      b.status = null; j.s = 'work'; return;
    }
    case 'toPile': { // at the stockpile: pick up a load
      if (!j.store || !G.bmap.has(j.store)) { j.s = 'toWork'; return; }
      const n = Math.max(1, Math.min(b.tot - b.del, Math.ceil(b.tot / 12)));
      u.carry = { res: b.mat, n }; j.s = 'haul'; atSite(); return;
    }
    case 'haul': { // back at the site with it
      if (u.carry) { b.del = Math.min(b.tot, b.del + u.carry.n); G.fx.push({ k: 'float', text: `+${fmt(u.carry.n)}`, res: u.carry.res, x: u.x, y: u.y, t: 0, ttl: 1.4 }); u.carry = null; emit('deliver'); }
      j.s = 'toWork'; return;
    }
    case 'work': { // hammering away
      if (b.gp >= 1 || (!b.done && b.gp >= 1)) { j.s = 'toWork'; return; }
      const cap = delivered(b); if (b.gp >= cap) { j.s = 'toWork'; return; }
      u.hidden = false; u.anim = 'attack'; if (u.at > 0.9) u.at = 0; face(u, b.x + b.w / 2 - u.x, b.y + b.h / 2 - u.y);
      const per = 1 / (GREAT_MONTHS * MONTH_SECS * 7); // a full crew (about 7 building) finishes a stage in GREAT_MONTHS
      const master = b.master && crewOf(b).filter(o => o.job?.s === 'work').length ? 3 / Math.max(1, crewOf(b).filter(o => o.job?.s === 'work').length) : 0; // he works alongside them
      b.gp = Math.min(cap, 1, b.gp + dt * per * (1 + master) * greatSpeed());
      if (b.gp >= 1) stageDone(b);
      return;
    }
    default: j.s = 'toWork'; atSite();
  }
}
// living details: monks, traders, guards on the keep and the hired master, plus smoke, bells and cheers
const AMB = { minster: [['monk', 'walk'], ['monk', 'walk']], meadhall: [['trader', 'stall', -1.3], ['trader', 'stall', -0.2]], keep: [['spearman', 'pace', 0], ['spearman', 'pace', 1]] };
function ambSync() {
  const want = new Map();
  for (const b of G.buildings) { if (!B[b.type].great) continue;
    const list = b.done ? (AMB[b.type] || []) : []; list.forEach((a, i) => want.set(`${b.id}:${i}`, [b, ...a]));
    if (b.master && working(b)) want.set(`${b.id}:m`, [b, 'mason', 'work']); }
  for (const u of G.units) if (u.role === 'amb' && !u.dead && !want.has(u.amb.key)) { u.dead = true; u.deadT = 99; } // gone: tidy away
  for (const [key, [b, kind, how, arg]] of want) { if (G.units.some(u => u.role === 'amb' && !u.dead && u.amb.key === key)) continue;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const at = how === 'stall' ? [cx + arg, b.y + b.h + 0.35] : how === 'pace' ? [b.x + 0.5 + arg * (b.w - 1), b.y + 0.5] : how === 'work' ? [b.x + b.w + 0.4, cy] : [cx, b.y + b.h + 0.6];
    const u = spawnUnit(kind, at[0], at[1]); u.role = 'amb'; u.amb = { key, b: b.id, how, arg, t: Math.random() * 3 }; u.guard = [...at];
    if (how === 'stall') { u.face = 'sw'; } }
}
function ambStep(u, dt) {
  const b = G.bmap.get(u.amb.b); if (!b) { u.dead = true; u.deadT = 99; return; }
  const a = u.amb; a.t -= dt;
  if (a.how === 'work') { if (moveAlong(u, dt)) return; u.anim = 'attack'; if (u.at > 0.9) u.at = 0; face(u, b.x + b.w / 2 - u.x, b.y + b.h / 2 - u.y);
    if (a.t <= 0) { a.t = 4 + Math.random() * 4; const [ax, ay] = approach(b, u); goTo(u, ax, ay); } return; }
  if (a.how === 'stall') { setAnim(u, a.t > 0 ? 'idle' : 'attack'); if (a.t < -1) a.t = 3 + Math.random() * 5; return; }
  if (a.how === 'pace') { // walk to and fro along the top of the keep
    const y0 = b.y + 0.5, y1 = b.y + b.h - 0.5, tx = u.guard[0], ty = a.dir ? y1 : y0, d = Math.hypot(tx - u.x, ty - u.y);
    if (a.t > 0) { setAnim(u, 'idle'); return; }
    if (d < 0.1) { a.dir = !a.dir; a.t = 2 + Math.random() * 3; return; }
    const st = Math.min(d, 0.6 * dt); u.x += (tx - u.x) / d * st; u.y += (ty - u.y) / d * st; face(u, tx - u.x, ty - u.y); u.anim = 'walk'; return; }
  // walk: wander round the town and back to the building
  if (moveAlong(u, dt)) return;
  setAnim(u, 'idle');
  if (a.t <= 0) { a.t = 3 + Math.random() * 6;
    const back = Math.random() < 0.4, r = 9, gx = back ? b.x + b.w / 2 : b.x + b.w / 2 + (Math.random() - 0.5) * 2 * r, gy = back ? b.y + b.h + 0.6 : b.y + b.h / 2 + (Math.random() - 0.5) * 2 * r;
    goTo(u, Math.max(0, Math.min(G.W - 1, gx | 0)), Math.max(0, Math.min(G.H - 1, gy | 0))); }
}
// every second: the keep's archers shoot, the minster and keep heal soldiers nearby, living details
// ---------------------------------------------------------------- town looks (v2.6): fame, its rewards, houses that grow finer
export function digUp(x, y) { // Remove mode on a path or paved tile: back to grass (no refund)
  if (x < 0 || y < 0 || x >= G.W || y >= G.H || !inClaim(x, y)) return false; const k = idx(x, y), t = G.map.ter[k];
  if (G.map.struct[k] >= 0 || (t !== T.ROAD && t !== T.PAVE)) return false;
  G.map.ter[k] = T.GRASS; G.flowDirty = true; emit('terrain'); return true;
}
export const fameSell = () => (G.mode === 'endless' && (G.fameLv || 0) >= 3 ? 1.2 : 1); // travelling merchants
export function fameParts() { // what Town fame is made of (for the score and the Fame panel)
  const p = { decor: 0, streets: 0, houses: 0, great: 0, happy: 0 }, seen = {};
  for (const b of G.buildings) { const d = B[b.type];
    if (d.deco) { const n = seen[b.type] = (seen[b.type] || 0) + 1; p.decor += (d.fame || 0) * (n <= 5 ? 1 : n <= 15 ? 0.5 : 0.25); } // the same thing over and over impresses folk less
    else if (b.type === 'house') p.houses += HOUSE_LV[(b.lv || 1) - 1].fame;
    else if (d.great && b.done) p.great += 40 + 10 * Object.values(b.up || {}).filter(Boolean).length; }
  const t = G.map.ter; let pv = 0; for (let i = 0; i < t.length; i++) if (t[i] === T.PAVE) pv++;
  p.streets = Math.min(pv, 60) + Math.max(0, pv - 60) * 0.25; p.decor = Math.round(p.decor); p.streets = Math.round(p.streets);
  p.happy = G.popularity >= 80 ? 20 : G.popularity >= 65 ? 10 : 0;
  return p;
}
export const fameLevel = (f) => { let lv = 0; FAME.forEach((x, i) => { if (f >= x.at) lv = i; }); return lv; };
function townTick(dt) {
  if (G.mode !== 'endless' || (G.fameT = (G.fameT || 0) - dt) > 0) return; G.fameT = 2;
  const p = fameParts(); G.fame = Object.values(p).reduce((a, b) => a + b, 0);
  const lv = fameLevel(G.fame); G.fameLv = lv;
  if (lv > (G.fameBest || 0)) { G.fameBest = lv; const f = FAME[lv];
    toast(`⭐ Your burh is now "${f.name}"! ${f.reward}`, 'gold', 9); emit('fame', lv);
    if (lv >= 4 && !G.nextGift) G.nextGift = G.month + 1; }
}
function near(b, r, test) { for (let j = -r; j < b.h + r; j++) for (let i = -r; i < b.w + r; i++) { const x = b.x + i, y = b.y + j; if (x >= 0 && y >= 0 && x < G.W && y < G.H && test(x, y)) return true; } return false; }
function housesMonth() { // folk do up their houses when the burh is happy and fine; and let them slip when it's miserable
  let up = 0;
  for (const b of G.buildings) { if (b.type !== 'house' || b.fire) continue; const lv = b.lv || 1;
    if (G.popularity < 35 && lv > 1) { b.lv = lv - 1; toast(`Hard times: a ${HOUSE_LV[lv - 1].name} has fallen into disrepair.`, 'warn', 4); break; }
    if (up >= 2 || G.popularity < 60) continue;
    const paved = near(b, 1, (x, y) => G.map.ter[idx(x, y)] === T.PAVE), road = paved || near(b, 1, (x, y) => G.map.ter[idx(x, y)] === T.ROAD);
    const deco = near(b, 5, (x, y) => { const o = bAt(x, y); return !!(o && B[o.type].deco); });
    const ok2 = lv === 1 && ((G.fameLv || 0) >= 1 || road || deco);
    const ok3 = lv === 2 && G.popularity >= 70 && (G.fameLv || 0) >= 2 && paved && deco;
    if ((ok2 || ok3) && Math.random() < 0.5) { b.lv = lv + 1; up++;
      if (!G.stats.houseUp) toast(`🏠 A family has done up their home: it's now a ${HOUSE_LV[lv].name} (more room, more fame). Happy folk, paths, paving and decorations nearby make houses grow finer.`, 'good', 9);
      G.stats.houseUp = (G.stats.houseUp || 0) + 1; emit('houseUp', b); }
  }
}
function fameMonth() {
  if (G.mode !== 'endless') return;
  housesMonth();
  const lv = G.fameLv || 0;
  if (lv >= 2) { const v = Math.floor((G.fame || 0) / 10); G.res.silver += v; G.pilgrims = v; } else G.pilgrims = 0;
  if (lv >= 4 && G.month >= (G.nextGift || 0)) { G.nextGift = G.month + 3 + ((Math.random() * 3) | 0);
    const g = { wood: 300 + G.fame, stone: 200 + (G.fame >> 1), silver: 500 + G.fame * 2 }; for (const [k, v] of Object.entries(g)) G.res[k] += Math.round(v);
    toast(`🎁 A gift from King Alfred for the finest burh in Wessex: ${costText(g)}!`, 'gold', 8); emit('gift', g); }
}
function greatTick(dt) {
  if (G.mode !== 'endless') return;
  if ((G.ambT = (G.ambT || 0) - dt) <= 0) { G.ambT = 2; assignCrews(); ambSync(); }
  for (const b of G.buildings) { if (!b.done || !B[b.type].great) continue;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    if (b.type === 'keep' && (b.shotT = (b.shotT || 0) - dt) <= 0) { b.shotT = b.up?.loft ? 0.6 : 1.2;
      let best = null, bd = b.up?.curtain ? 12 : 9; for (const o of G.units) { if (o.dead || o.side !== 1 || o.fleeing) continue; const d = Math.hypot(o.x - cx, o.y - cy); if (d < bd) { bd = d; best = o; } }
      if (best) { G.shots.push({ x: cx, y: cy, z: 3.6, tx: best.x, ty: best.y, tz: best.z + 0.4, t: 0, dur: 0.25 + bd * 0.09, target: best.id, att: null, dmg: 14 * (b.mb ? 1.1 : 1), side: 0 }); emit('swing', { kind: 'archer' }); } }
    if (b.type === 'keep' && b.up?.curtain && (b.fireT = (b.fireT || 0) - dt) <= 0) { b.fireT = b.up?.loft ? 0.8 : 1.5; // fire arrows at longships
      let sh = null, sd = 12; for (const s of G.ships) { if (s.state === 'leave' || s.hp <= 0) continue; const d = Math.hypot(s.x - cx, s.y - cy); if (d < sd) { sd = d; sh = s; } }
      if (sh) { G.shots.push({ x: cx, y: cy, z: 3.6, tx: sh.x, ty: sh.y, tz: 0.6, t: 0, dur: 0.3 + sd * 0.09, ship: sh.id, fire: true, side: 0 }); emit('swing', { kind: 'archer' }); } }
    if (b.type === 'keep' || b.type === 'minster') { const r = b.type === 'keep' ? 3 : 6;
      for (const u of G.units) if (!u.dead && u.side === 0 && u.role === 'troop' && u.hp < u.maxhp && u.state !== 'fight' && Math.hypot(u.x - cx, u.y - cy) < r) u.hp = Math.min(u.maxhp, u.hp + u.maxhp * 0.03 * dt * (b.mb ? 1.1 : 1)); }
    if (b.type === 'royalhall' && Math.random() < dt * (feasting() ? 3 : 0.8)) G.fx.push({ k: 'smoke', x: cx + 0.6, y: cy, z: 3.9, t: 0, ttl: 4 });
    if (b.type === 'minster' && (b.bellT = (b.bellT ?? 20) - dt) <= 0) { b.bellT = 50 + Math.random() * 60; emit('bell', b); }
  }
  if (G.feastUntil && G.time > G.feastUntil) { G.feastUntil = 0; toast('The feast is over and King Alfred rides on. "Lovely mead!"', 'event', 5); }
}
export const feasting = () => G.mode === 'endless' && G.feastUntil > G.time;

export function removeBuilding(b, ruin = true) {
  if (!G.bmap.has(b.id)) return;
  for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) G.map.struct[idx(b.x + i, b.y + j)] = -1;
  G.buildings.splice(G.buildings.indexOf(b), 1); G.bmap.delete(b.id);
  if (b.worker) { const u = G.umap.get(b.worker); if (u) jobless(u); }
  for (const u of G.units) if (u.home === b.id) jobless(u);
  if (ruin && (!isDefense(b) || B[b.type].great) && !b.dane && !B[b.type].fixed) { (G.ruins ||= []).push({ type: b.type, x: b.x, y: b.y }); if (G.ruins.length > 30) G.ruins.shift(); }
  if (ruin && (!isDefense(b) || B[b.type].great) && b.type !== 'campfire') G.fx.push({ k: 'ruin', x: b.x + b.w / 2, y: b.y + b.h / 2, t: 0, ttl: 40, w: b.w, h: b.h });
  if (isDefense(b)) recomputeWalls(b.x - 1, b.y - 1, b.x + b.w, b.y + b.h);
  // units standing on a destroyed wall drop to the ground
  for (const u of G.units) if ((u.x | 0) >= b.x && (u.x | 0) < b.x + b.w && (u.y | 0) >= b.y && (u.y | 0) < b.y + b.h) u.zT = 0;
  G.flowDirty = true; emit('terrain'); emit('removed', b);
  if (b.type === 'hall' && !G.over) gameOver(false, 'The Danes burned Alfred\'s Hall!');
}

export function demolish(b) {
  const d = B[b.type]; if (d.fixed) return false;
  for (const [k, v] of Object.entries(b.paid || d.cost || {})) G.res[k] += Math.floor(v / 2); // half of what you actually paid
  removeBuilding(b, false); return true;
}

function wallFamily(b, of) { return b && isDefense(b) && !!b.dane === !!of.dane; } // Danish camp walls join each other, not yours
export function recomputeWalls(x0 = 0, y0 = 0, x1 = G.W - 1, y1 = G.H - 1) {
  for (const b of G.buildings) {
    if (!isDefense(b)) continue;
    if (b.x < x0 - 1 || b.x > x1 + 1 || b.y < y0 - 1 || b.y > y1 + 1) continue;
    const n = wallFamily(bAt(b.x, b.y - 1), b) && bAt(b.x, b.y - 1) !== b, e = wallFamily(bAt(b.x + 1, b.y), b) && bAt(b.x + 1, b.y) !== b,
      s = wallFamily(bAt(b.x, b.y + 1), b) && bAt(b.x, b.y + 1) !== b, w = wallFamily(bAt(b.x - 1, b.y), b) && bAt(b.x - 1, b.y) !== b;
    b.mask = (n ? 1 : 0) | (e ? 2 : 0) | (s ? 4 : 0) | (w ? 8 : 0);
    b.axis = (e || w) && !(n || s) ? 'x' : (n || s) && !(e || w) ? 'y' : (e || w) ? 'x' : 'y';
  }
}

// ---------------------------------------------------------------- units
export function spawnUnit(kind, x, y, extra = {}) {
  const d = U[kind];
  const u = { id: G.nextId++, kind, side: d.side, x, y, z: 0, zT: 0, hp: d.hp, maxhp: d.hp, path: [], target: null, tb: null,
    cd: Math.random() * 0.5, anim: 'idle', at: Math.random(), face: 'se', flip: false, dead: false, deadT: 0,
    role: d.side === 1 ? 'dane' : (kind.startsWith('peasant') ? 'idle' : 'troop'), guard: [x, y], job: null, carry: null, home: null,
    state: 'idle', thinkT: Math.random() * 0.4, ordered: false, xp: 0, rank: 0, ...extra };
  if (u.xp) applyRank(u);
  G.units.push(u); G.umap.set(u.id, u);
  return u;
}
// ---------------------------------------------------------------- veterans, elites, heroes
const ranked = (u) => u.side === 0 && u.role === 'troop' && !U[u.kind].ram && !U[u.kind].hero && !u.levy;
export function applyRank(u) { // health grows with each rank (damage is applied in hitUnit)
  const r = ranked(u) ? rankOf(u) : 0; const mh = Math.round(U[u.kind].hp * (1 + RANK_BONUS * r));
  if (mh !== u.maxhp) { u.hp = Math.max(1, u.hp + (mh - u.maxhp)); u.maxhp = mh; } u.rank = r;
}
function gainXp(u, n) {
  if (!ranked(u) || u.dead) return; const r0 = rankOf(u); u.xp = (u.xp || 0) + n; applyRank(u);
  if (u.rank > r0) { emit('rank', u);
    if (u.rank === RANKS.length - 1 && G.mode === 'endless' && Object.values(RAISE).some(r => r.from.includes(u.kind)))
      toast(`▲▲▲ A ${U[u.kind].name.toLowerCase()} is now Hardened! Select him to raise him to an elite.`, 'gold', 7); }
}
export const canRaise = (u, to) => G.mode === 'endless' && !u.dead && RAISE[to].from.includes(u.kind) && rankOf(u) >= RANKS.length - 1;
export function raiseElite(u, to) {
  if (G.mode !== 'endless') return { ok: false, why: 'Elites are only raised in your own burhs (endless).' };
  if (!RAISE[to].from.includes(u.kind)) return { ok: false, why: `A ${U[u.kind].name} can't become a ${U[to].name}.` };
  if (rankOf(u) < RANKS.length - 1) return { ok: false, why: `He needs to be Hardened first (${RANKS[RANKS.length - 1].xp} experience).` };
  if (!afford(RAISE[to].cost)) return { ok: false, why: 'You need ' + costText(RAISE[to].cost) };
  pay(RAISE[to].cost); u.kind = to; u.maxhp = 0; u.hp = 0; applyRank(u); u.hp = u.maxhp; if (!U[to].wall) u.wall = false;
  emit('raise', u); return { ok: true };
}
export function setShieldWall(ids, on) { let n = 0; for (const id of ids) { const u = G.umap.get(id); if (u && !u.dead && U[u.kind].wall) { u.wall = on; n++; } } return n; }
export const upkeep = () => troops().reduce((s, u) => s + (U[u.kind].upkeep || 0), 0);
function upkeepMonth() { // elites get paid every month; if not, one goes home
  const cost = upkeep(); G.upkeepMonth = cost; if (!cost) { G.upkeepLate = 0; return; }
  if (G.res.silver >= cost) { G.res.silver -= cost; G.upkeepLate = 0; return; }
  G.upkeepLate = (G.upkeepLate || 0) + 1;
  if (G.upkeepLate === 1) { toast(`Your elite warriors weren't paid (${cost} silver)! If they aren't paid next month, one will go home.`, 'warn', 8); return; }
  const el = troops().filter(u => U[u.kind].upkeep); const u = el[(Math.random() * el.length) | 0];
  if (u) { killQuiet(u); toast(`Unpaid, a ${U[u.kind].name} packs up and goes home to his own lands. Keep enough silver for your elites!`, 'danger', 8); emit('elitegone', u); }
}
const heroUnit = (id) => G.units.find(u => u.kind === id && !u.dead);
function heroAt(id) {
  const h = G.buildings.find(b => b.type === 'hall'); if (!h) return null;
  const u = spawnUnit(id, h.x + 0.5 + Math.random() * 2, h.y + h.h + 1 + Math.random()); u.guard = [u.x, u.y]; return u;
}
function heroesTick(dt) {
  if ((G.heroT -= dt) > 0) return; G.heroT = 1;
  const calm = G.raid.state !== 'active';
  for (const hd of HEROES) {
    const st = G.heroes[hd.id];
    if (!st) { if (calm && G.raid.survived >= hd.raids && heroAt(hd.id)) { G.heroes[hd.id] = { back: 0 }; emit('hero', hd.id);
      toast(`★ ${U[hd.id].name} has heard of your burh and comes to fight beside you! ${U[hd.id].power}`, 'gold', 10); } continue; }
    if (st.back) { if (G.time > st.back && heroAt(hd.id)) { st.back = 0; toast(`★ ${U[hd.id].name} is back on their feet!`, 'good', 5); } continue; }
    if (!heroUnit(hd.id)) st.back = G.time + HERO_BACK; // lost somehow (an old save): back soon
  }
  const odda = G.oddaU = heroUnit('odda') || null;
  if (odda) for (const u of troops()) if (u !== odda && u.hp < u.maxhp && D(u, odda) < 3.2) u.hp = Math.min(u.maxhp, u.hp + 2);
  const ae = heroUnit('aethelflaed');
  if (ae) for (const b of G.buildings) if (!b.dane && isDefense(b) && b.hp < b.maxhp && D(ae, { x: b.x + b.w / 2, y: b.y + b.h / 2 }) < 5) b.hp = Math.min(b.maxhp, b.hp + b.maxhp * 0.015);
  const ar = heroUnit('aethelred');
  if (ar && !calm && G.units.filter(u => u.levy && !u.dead).length < LEVY_MAX) {
    const p = G.units.filter(u => !u.dead && u.side === 0 && u.role === 'idle' && !u.spy && D(u, ar) < 10).sort((a, b) => D(a, ar) - D(b, ar))[0];
    if (p) { killQuiet(p); const l = spawnUnit('spearman', ar.x + (Math.random() - 0.5) * 1.5, ar.y + (Math.random() - 0.5) * 1.5, { levy: true }); l.guard = [l.x, l.y];
      if (!G.levyRaid) { G.levyRaid = true; toast('Æthelred calls out: "Grab a spear, lads!" Idle peasants join the fight.', 'good', 6); } emit('levy', l); }
  }
}
function leviesHome() { // after the raid the levy goes back to the fields
  G.levyRaid = false;
  for (const u of G.units) if (u.levy && !u.dead) { killQuiet(u); spawnUnit(Math.random() < 0.5 ? 'peasant' : 'peasant2', u.x, u.y); }
}
function jobless(u) { u.home = null; u.job = null; u.role = 'idle'; u.carry = null; u.path = []; u.state = 'idle'; u.hidden = false; }
export const peasants = () => G.units.filter(u => !u.dead && u.side === 0 && (u.role === 'idle' || u.role === 'worker'));
export const troops = () => G.units.filter(u => !u.dead && u.side === 0 && u.role === 'troop');
export const danes = () => G.units.filter(u => !u.dead && u.side === 1);
export const housing = () => G.buildings.reduce((s, b) => s + (B[b.type].house ? (b.type === 'house' ? HOUSE_LV[(b.lv || 1) - 1].room : B[b.type].house) + (sk('bighouse') ? 4 : 0) : 0), 0);

// passability. How walls work:
//  - Walls block everyone on the ground: Danes, peasants and troops alike.
//  - Gates: your people walk through, Danes have to smash them (rams are best at it).
//  - Troops climb up onto the wall-walk only at a gate or a tower (the stairs), then walk along the top.
//  - Danes never climb. They hack through the cheapest bit of wall or gate between them and the Hall.
function groundCost(i) { const m = G.map, t = m.ter[i]; return m.tree[i] ? 1.4 : t === T.MARSH ? 1.8 : t === T.ROAD ? 0.85 : t === T.PAVE ? 0.75 : 1; }
function costFolk(i) { // peasants: the ground and gates only
  const m = G.map; if (m.ter[i] === T.WATER || m.rock[i]) return Infinity;
  const s = m.struct[i]; if (s >= 0) { const b = G.bmap.get(s); const d = B[b.type]; if (b.dane) return Infinity;
    if ((d.walk && !d.wall) || d.gate) return 1; return Infinity; }
  return groundCost(i);
}
function costSaxon(i) { // troops: also the wall-walk and towers (see edgeTroop for how they get up there)
  const m = G.map; if (m.ter[i] === T.WATER || m.rock[i]) return Infinity;
  const s = m.struct[i]; if (s >= 0) { const b = G.bmap.get(s); const d = B[b.type]; if (b.dane) return Infinity;
    if (d.walk || d.wall || d.gate || towerUp(b)) return 1; return Infinity; }
  return groundCost(i);
}
// 0 = ground, 1 = wall-walk, 2 = gate or tower (stairs between the two)
function lvl(i) { const s = G.map.struct[i]; if (s < 0) return 0; const b = G.bmap.get(s); if (!b || b.dane) return 0; const d = B[b.type];
  return d.wall ? 1 : (d.gate || towerUp(b)) ? 2 : 0; }
const lvlOk = (a, b) => a === b || a === 2 || b === 2;
function edgeTroop(a, b, first) {
  const la = lvl(a); if (first && la === 1) return true; // already up on a wall: can hop down either side
  const lb = lvl(b); if (!lvlOk(la, lb)) return false;
  const W = G.W, ax = a % W, ay = (a / W) | 0, bx = b % W, by = (b / W) | 0;
  if (ax !== bx && ay !== by) { // diagonal: both corners must allow it too
    for (const c of [ay * W + bx, by * W + ax]) { const lc = lvl(c); if (!lvlOk(la, lc) || !lvlOk(lc, lb)) return false; }
  }
  return true;
}
function costDane(i) {
  const m = G.map, t = m.ter[i]; if (t === T.WATER || m.rock[i]) return Infinity;
  const s = m.struct[i]; if (s >= 0) { const b = G.bmap.get(s); const d = B[b.type]; if (b.dane) return (d.wall || d.tower) ? Infinity : 1.2; // their own camp wall: out through the gate
    if (d.walk && !d.wall) return 1.3; return 1 + b.hp / 22; }
  return m.tree[i] ? 1.4 : t === T.MARSH ? 1.8 : t === T.ROAD || t === T.PAVE ? 0.85 : 1;
}
export function pathFor(u, tx, ty) {
  if (u.side === 1) return astar(G.map, u.x, u.y, tx, ty, costDane);
  if (u.role === 'troop') return astar(G.map, u.x, u.y, tx, ty, costSaxon, 6000, edgeTroop);
  return astar(G.map, u.x, u.y, tx, ty, costFolk);
}
function approach(b, u) { // nearest walkable tile next to a building
  let best = null, bd = Infinity;
  for (let j = -1; j <= b.h; j++) for (let i = -1; i <= b.w; i++) {
    if (i >= 0 && i < b.w && j >= 0 && j < b.h) continue;
    const x = b.x + i, y = b.y + j; if (x < 0 || y < 0 || x >= G.W || y >= G.H) continue;
    if (costFolk(idx(x, y)) === Infinity || lvl(idx(x, y))) continue;
    const d = Math.hypot(x + 0.5 - u.x, y + 0.5 - u.y); if (d < bd) { bd = d; best = [x, y]; }
  }
  if (B[b.type].walk) return [b.x + (b.w >> 1), b.y + (b.h >> 1)];
  return best || [b.x, b.y + b.h];
}
function goTo(u, x, y) {
  u.path = pathFor(u, x, y); u.dest = [x + 0.5, y + 0.5];
  // can't get there? (usually: walled in with no gate)
  const end = u.path.length ? u.path[u.path.length - 1] : [u.x, u.y];
  u.blocked = Math.hypot(end[0] - x - 0.5, end[1] - y - 0.5) > 1.6;
  if (u.blocked && u.side === 0 && u.role === 'worker' && G.time - (G._walledT ?? -99) > 45) {
    G._walledT = G.time; toast('Some workers are walled in! Put a Wooden Gate in your wall so they can get out.', 'warn', 7);
  }
}
function nearestB(u, pred) {
  let best = null, bd = Infinity; for (const b of G.buildings) if (pred(b)) { const d = Math.hypot(b.x + b.w / 2 - u.x, b.y + b.h / 2 - u.y); if (d < bd) { bd = d; best = b; } }
  return best;
}

// ---------------------------------------------------------------- orders (player)
export function orderMove(ids, tx, ty) {
  const us = [...ids].map(i => G.umap.get(i)).filter(u => u && !u.dead && u.role === 'troop');
  for (const u of us) u.tb = null;
  const n = us.length; if (!n) return 0;
  const spots = formationSpots(Math.max(0, Math.min(G.W - 1, tx | 0)), Math.max(0, Math.min(G.H - 1, ty | 0)), n);
  // nearest soldier takes the nearest free spot
  const left = [...us]; let stuck = 0;
  for (const [gx, gy] of spots) {
    if (!left.length) break;
    let bi = 0; for (let k = 1; k < left.length; k++) if (Math.hypot(left[k].x - gx, left[k].y - gy) < Math.hypot(left[bi].x - gx, left[bi].y - gy)) bi = k;
    const u = left.splice(bi, 1)[0];
    goTo(u, gx, gy); if (u.blocked) stuck++;
    u.guard = [gx + 0.5, gy + 0.5]; u.target = null; u.rally = false; u.state = 'move'; u.ordered = true; u.genSent = false;
  }
  if (stuck && lvl(idx(tx | 0, ty | 0))) toast("Troops can't get up there: walls are climbed from a gate or tower joined to them.", 'warn', 6);
  else if (stuck) toast("Some troops can't find a way there.", 'warn', 4);
  return n;
}
// Tiles for a group to stand on: if you tapped a wall or tower they line up along the wall-walk, else a block on the ground.
function formationSpots(x, y, n) {
  const start = idx(x, y); const up = lvl(start) > 0;
  const want = (i) => costSaxon(i) !== Infinity && (lvl(i) > 0) === up;
  const out = [], seen = new Set([start]), q = [start];
  while (q.length && out.length < n) {
    const c = q.shift(); if (want(c)) out.push([c % G.W, (c / G.W) | 0]);
    const cx = c % G.W, cy = (c / G.W) | 0;
    for (const [dx, dy] of DIRS) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= G.W || ny >= G.H) continue;
      const ni = idx(nx, ny); if (seen.has(ni)) continue; seen.add(ni);
      if (up ? lvl(ni) > 0 : (lvl(ni) === 0 && costSaxon(ni) !== Infinity && Math.hypot(nx - x, ny - y) < 6)) q.push(ni); }
  }
  while (out.length < n) out.push(out[out.length % Math.max(1, out.length)] || [x, y]); // more soldiers than spots: double up
  return out;
}
export function orderAttack(ids, enemy) {
  for (const i of ids) { const u = G.umap.get(i); if (!u || u.dead || u.role !== 'troop' || U[u.kind].ram) continue;
    u.target = enemy.id; u.state = 'fight'; u.ordered = true; u.genSent = false; u.rally = false; u.path = []; }
}
// attack a Danish wall, gate, tent or longhouse (conquest)
export function orderAttackB(ids, b) {
  let n = 0;
  for (const i of ids) { const u = G.umap.get(i); if (!u || u.dead || u.role !== 'troop') continue;
    u.tb = b.id; u.target = null; u.state = 'fight'; u.ordered = true; u.genSent = false; u.rally = false; u.path = []; u.guard = [b.x + b.w / 2, b.y + b.h / 2]; n++; }
  return n;
}
export function orderStop(ids) {
  for (const i of ids) { const u = G.umap.get(i); if (!u) continue; u.path = []; u.target = null; u.tb = null; u.state = 'idle'; u.ordered = false; u.rally = false; u.guard = [u.x, u.y]; }
}

export function recruit(kind) {
  const d = U[kind];
  const ms = G.buildings.find(b => b.type === 'muster'); if (!ms) return { ok: false, why: 'Build a Muster Ground first' };
  const idle = G.units.filter(u => !u.dead && u.role === 'idle' && !u.spy);
  if (!idle.length) return { ok: false, why: 'No idle peasants at the campfire' };
  if (!afford(d.cost)) return { ok: false, why: 'You need ' + costText(d.cost) };
  pay(d.cost);
  const p = idle.reduce((a, b) => (D(a, ms) < D(b, ms) ? a : b));
  killQuiet(p);
  const u = spawnUnit(kind, ms.x + 0.6 + Math.random() * (ms.w - 1.2), ms.y + 0.6 + Math.random() * (ms.h - 1.2));
  u.guard = [u.x, u.y];
  emit('recruit', u);
  return { ok: true, u };
}
function killQuiet(u) { u.dead = true; u.deadT = 99; G.sel.delete(u.id); }

export function setRation(i) { G.ration = i; }
export function setTax(i) { G.tax = i; }
export function trade(res, n, buy) {
  if (!G.buildings.some(b => b.type === 'market')) return { ok: false, why: 'Build a Market first' };
  const [bp, sp] = MARKET[res];
  if (buy) { if (G.res.silver < bp * n) return { ok: false, why: 'Not enough silver' }; G.res.silver -= bp * n; G.res[res] += n; }
  else { if (G.res[res] < n) return { ok: false, why: 'Not enough ' + res }; G.res[res] -= n; G.res.silver += Math.floor(sp * n * (sk('prices') ? 1.25 : 1) * fameSell()); }
  return { ok: true };
}

// ---------------------------------------------------------------- raids
export function geltCost() { return Math.round((30 + G.raid.wave * 22) * Math.pow(1.45, G.raid.gelt)); }
export function payDanegeld() {
  const r = G.raid; if (r.state !== 'warned') return { ok: false, why: 'No raid coming' };
  const c = geltCost(); if (G.res.silver < c) return { ok: false, why: `You need ${c} silver` };
  G.res.silver -= c; r.gelt++; r.greed *= 1.3; r.state = 'calm'; r.plan = null; r.nextMonth = G.month + raidGap();
  toast(pick(SILLY.danegeld), 'gold', 7); emit('raid', 'paid');
  return { ok: true };
}
function raidGap() { return G.raid.wave < 3 ? 4 : G.raid.wave < 8 ? 3 : 2; }
export function planRaid(wave = G.raid.wave, greed = G.raid.greed) {
  // the richer the burh grows (tool upgrades, land claimed), the hungrier the Danes get (my pick)
  const growth = Object.values(G.lv || {}).reduce((t, v) => t + v, 0) + (G.claim ? G.claim.n * 2 : 0);
  let P = (3 + 2.3 * Math.pow(wave, 1.15)) * greed * (1 + 0.05 * growth) * (kingdomOn() ? reignGreed() : 1);
  if (G.turned) { P *= Math.max(0.25, 1 - 0.25 * G.turned); G.turned = 0; } // double agents fed the Danes lies
  const list = [];
  if (wave > 0 && (wave + 1) % 5 === 0) { list.push('guthrum'); P -= 6; }
  const hasStone = G.buildings.some(b => b.type === 'stonewall' || b.type === 'stonegate' || b.type === 'woodgate');
  if (wave >= 4 && hasStone) { const n = 1 + Math.floor((wave - 4) / 4); for (let i = 0; i < n; i++) { list.push('ram'); P -= 3; } }
  while (P > 0.5) {
    const roll = Math.random(); let k = 'raider';
    if (wave >= 2 && roll < 0.25) k = 'danearcher'; else if (wave >= 4 && roll < 0.42) k = 'berserker';
    list.push(k); P -= U[k].power;
  }
  const useRiver = G.map.landing.length && wave > 0 && Math.random() < 0.5;
  return { list, src: useRiver ? 'river' : 'land', entry: Math.floor(Math.random() * Math.max(1, G.map.entries.length)) };
}
function warnRaid() {
  const r = G.raid; r.plan = planRaid(); r.state = 'warned';
  const n = r.plan.list.length;
  const where = r.plan.src === 'river' ? 'Longships sighted on the river!' : 'Danes marching on the road!';
  const gb = G.mode === 'endless' ? G.buildings.filter(b => B[b.type].great && !b.dane) : [];
  if (gb.length) { const aim = gb[(Math.random() * gb.length) | 0]; r.plan.aim = aim.id; G.flowDirty = true; } // they've heard about your riches
  const aimB = r.plan.aim && G.bmap.get(r.plan.aim);
  toast(`${where} About ${n} Danes arrive ${r.nextMonth - G.month > 1 ? 'in ' + (r.nextMonth - G.month) + ' months' : 'next month'}.${aimB ? ` They're coming for the ${B[aimB.type].name}!` : ''} Get ready, or pay ${geltCost()} silver of Danegeld.`, 'warn', 10);
  emit('raid', 'warned');
}
export function launchRaid(plan = G.raid.plan) {
  const r = G.raid; r.state = 'active'; r.startT = G.time;
  if (plan.src === 'river' && G.map.landing.length && techOn('ships') && !plan.sunk) {
    plan.sunk = true; const lost = Math.floor(plan.list.length * 0.4); plan.list = plan.list.filter((k, i) => k === 'guthrum' || i >= lost);
    toast(`Alfred's longships caught them on the river! ${lost} Danes went for an unplanned swim.`, 'good', 6);
  }
  if (plan.src === 'river' && G.map.landing.length) {
    const land = G.map.landing[(Math.random() * G.map.landing.length) | 0];
    const per = 8; for (let i = 0; i < plan.list.length; i += per) spawnShip(plan.list.slice(i, i + per), land, i / per);
  } else {
    const e = G.map.entries[plan.entry % G.map.entries.length] || [0, 0];
    plan.list.forEach((k, i) => G.fx.push({ k: 'spawn', unit: k, x: e[0] + 0.5, y: e[1] + 0.5, t: -i * 0.6, ttl: 0 }));
  }
  if (!plan.quiet) toast(plan.src === 'river' ? 'The longships are rowing up the river!' : 'The Danes are here!', 'danger', 6);
  emit('raid', 'launched');
}
function spawnShip(cargo, land, k) {
  const rv = G.map.river; if (!rv.length) return;
  // nearest river point to the landing spot
  let ni = 0, nd = Infinity; rv.forEach((p, i) => { const d = Math.hypot(p[0] - land[0], p[1] - land[1]); if (d < nd) { nd = d; ni = i; } });
  const fromStart = Math.random() < 0.5;
  const path = fromStart ? rv.slice(0, ni + 1) : rv.slice(ni).reverse();
  G.ships.push({ id: G.nextId++, x: path[0][0] - (fromStart ? 3 + k * 2 : -3 - k * 2), y: path[0][1], path, pi: 0, cargo: [...cargo], land, state: 'row', t: 0, hp: 400, face: 'se', flip: false });
}
function endRaid() {
  const r = G.raid; r.state = 'calm'; r.wave++; r.survived++; G.stats.raids++;
  for (const u of troops()) gainXp(u, 2); leviesHome();
  const loot = (10 + r.wave * 8) * (sk('plunder') ? 3 : 1); G.res.silver += loot;
  G.popularity = Math.min(100, G.popularity + 4);
  r.nextMonth = G.month + raidGap();
  toast(`${pick(SILLY.victory)} +${loot} silver of plunder recovered, +4 popularity.`, 'good', 8);
  emit('raid', 'won');
}

// ---------------------------------------------------------------- monthly economy
function monthTick() {
  G.month++; fameMonth();
  const pop = peasants().length;
  let rIdx = G.ration; const need = pop * RATIONS[rIdx].eat;
  if (G.res.food < need) { // not enough bread: drop to the ration we can afford
    while (rIdx > 0 && G.res.food < pop * RATIONS[rIdx].eat) rIdx--;
  }
  G.res.food = Math.max(0, G.res.food - pop * RATIONS[rIdx].eat);
  const tx = TAXES[G.tax]; let taxPop = tx.pop < 0 && sk('fairtax') ? Math.round(tx.pop / 2) : tx.pop;
  const taxAmt = Math.round(pop * tx.rate * (tx.rate > 0 ? (greatDone('royalhall') ? 1.5 * greatQ('royalhall') : 1) * ladderMult(lvOf('homes')) * (techOn('penny') ? 2 : 1) * (kingdomOn() ? renownMult() : 1) : 1));
  if (taxAmt < 0 && G.res.silver < -taxAmt) { G.tax = 1; taxPop = TAXES[1].pop; toast("Out of silver for gifts! Taxes set to none.", 'warn'); }
  else G.res.silver += taxAmt;
  const ales = G.buildings.filter(b => b.type === 'alehouse').length;
  let aleBonus = 0;
  if (ales && pop) {
    const served = Math.min(pop, ales * 15), needAle = Math.ceil(served / ((sk('mead') ? 12 : 6) * (greatDone('meadhall') ? 2 : 1)));
    const got = Math.min(G.res.ale, needAle); G.res.ale -= got;
    aleBonus = Math.round(4 * (served / pop) * (needAle ? got / needAle : 0));
  }
  const churches = G.buildings.filter(b => b.type === 'church').length;
  const churchBonus = pop ? Math.round(3 * Math.min(1, churches * (techOn('pastoral') ? 50 : 25) / pop)) : 0;
  // monks at each Minster Church copy books: silver in, Learning out (for the whole kingdom)
  G.learnMonth = 0;
  if (kingdomOn() && churches) {
    const m = ladderMult(lvOf('learn')) * (techOn('school') ? 2 : 1) * greatMult();
    const fee = Math.ceil(20 * ladderMult(lvOf('learn'))); G.learnShort = false;
    for (let i = 0; i < churches; i++) { const pay = Math.min(fee, Math.floor(G.res.silver)); if (pay < fee) G.learnShort = true; if (pay <= 0) break;
      G.res.silver -= pay; G.learnMonth += m * pay / fee; } // short of silver: the monks copy what you can pay for
    if (G.learnMonth) { addLearning(G.learnMonth); emit('learned', G.learnMonth); }
  }
  // great buildings (endless): the minster's monks, the mead hall's traders, the king's feasts
  let minBonus = 0, feastPop = 0;
  if (G.mode === 'endless') {
    if (greatDone('minster')) { minBonus = 4 + (greatUp('minster', 'bells') ? 1 : 0);
      const l = 40 * greatQ('minster') * (greatUp('minster', 'scriptorium') ? 1.5 : 1) * greatMult() * (techOn('school') ? 2 : 1); addLearning(l); G.learnMonth += l; emit('learned', l); }
    if (greatUp('meadhall', 'mint')) { const coin = Math.round(3 * (pop + troops().length) * greatQ('meadhall')); G.res.silver += coin; G.mintMonth = coin; }
    if (greatDone('meadhall')) { let got = 0; const keep = G.offCfg?.keep ?? 500; const share = greatUp('meadhall', 'wharf') ? 0.4 : 0.25, price = 1.5 * greatQ('meadhall') * fameSell();
      for (const [k, [, sp]] of Object.entries(MARKET)) { if (['spears', 'bows', 'swords'].includes(k)) continue;
        const floor = k === 'food' ? Math.max(keep, (pop + troops().length) * 8) : keep; const n = Math.floor(((G.res[k] || 0) - floor) * share);
        if (n > 0) { G.res[k] -= n; got += Math.floor(n * sp * price); } }
      G.res.silver += got; G.meadSold = got; }
    if (greatDone('royalhall') && !G.feastUntil && G.month >= (G.nextFeast ||= G.month + 2)) {
      const tap = greatUp('royalhall', 'tapestry'); G.nextFeast = G.month + (tap ? 2 + ((Math.random() * 2) | 0) : 5 + ((Math.random() * 3) | 0));
      G.feastUntil = G.time + MONTH_SECS * (greatUp('royalhall', 'cellar') ? 2 : 1); feastPop = 6; emit('feast');
      toast('👑 King Alfred comes to feast at the Royal Hall! Folk cheer (+6), and your soldiers fight 25% harder for a month.', 'gold', 9); }
  }
  const lawBonus = (techOn('domboc') ? 2 : 0) + (techOn('pastoral') ? 1 : 0);
  const crowd = pop > housing() ? -2 : 0; const feast = sk('feast') ? 5 : 0;
  let ev = 0; let evText = null;
  if (G.mode === 'endless' || G.scen?.events) {
    if (Math.random() < 0.22) {
      const e = pick(SILLY.events); evText = e.t;
      if (e.pop) ev = e.pop; if (e.silver) G.res.silver += e.silver;
      if (e.food) G.res.food = Math.max(0, Math.round(e.food < 1 && e.food > -1 ? G.res.food * (1 + e.food) : G.res.food + e.food));
      toast(e.t, 'event', 7);
    }
  }
  const delta = RATIONS[rIdx].pop + taxPop + aleBonus + churchBonus + crowd + ev + lawBonus + feast + minBonus + feastPop;
  G.popLog = [
    ['Bread: ' + RATIONS[rIdx].name, RATIONS[rIdx].pop], ['Tax: ' + tx.name, taxPop], ['Ale', aleBonus], ['Church', churchBonus],
    ...(crowd ? [['Overcrowded', crowd]] : []), ...(ev ? [['Event', ev]] : []), ...(lawBonus ? [['Laws and learning', lawBonus]] : []), ...(minBonus ? [['Great Minster', minBonus]] : []), ...(feastPop ? [['Royal feast', feastPop]] : []),
  ];
  G.popDelta = delta;
  G.popularity = Math.max(0, Math.min(100, G.popularity + delta));
  if (rIdx !== G.ration) toast('Not enough bread in the granary! People got ' + RATIONS[rIdx].name.toLowerCase() + '.', 'warn');
  if (G.mode === 'endless') { runOfficials(); upkeepMonth(); }
  emit('month');
  // raid director
  if (G.scen?.monthTick) G.scen.monthTick(G);
  if (G.mode === 'endless' || G.scen?.raids) {
    const r = G.raid;
    if (r.state === 'calm' && G.month >= r.nextMonth - (sk('warning') ? 2 : 1) - (G.mode === 'endless' && greatUp('minster', 'bells') ? 1 : 0)) warnRaid();
    else if (r.state === 'warned' && G.month >= r.nextMonth) launchRaid();
  }
}

function gameOver(win, why) {
  if (G.over) return; // only the first ending counts
  G.over = { win, why, t: G.time }; G.paused = true; emit('over', G.over);
}
export { gameOver };

// ---------------------------------------------------------------- the main step
export function step(dtReal) {
  if (!G.ready || G.paused || G.over) return;
  const dt = Math.min(0.1, dtReal) * G.speed;
  let left = dt;
  while (left > 0) { const h = Math.min(0.05, left); sub(h); left -= h; }
}

function sub(dt) {
  G.time += dt; G.monthT += dt;
  if (G.monthT >= MONTH_SECS) { G.monthT -= MONTH_SECS; monthTick(); }
  if (G.flowDirty) { rebuildFlow(); G.flowDirty = false; }
  population(dt);
  if ((G.scanT -= dt) <= 0) { G.scanT = 1; assignJobs(); }
  if (kingdomOn()) generalStep(dt);
  if (G.mode === 'endless') { leadersTick(dt); spiesTick(dt); heroesTick(dt); }
  for (const u of G.units) unitStep(u, dt);
  for (const s of G.ships) shipStep(s, dt);
  shotsStep(dt);
  greatTick(dt); townTick(dt);
  fxStep(dt);
  // cleanup corpses
  for (let i = G.units.length - 1; i >= 0; i--) { const u = G.units[i]; if (u.dead && (u.deadT += dt) > 8) { G.units.splice(i, 1); G.umap.delete(u.id); } }
  // heal buildings when no Danes are about
  const anyDanes = G.units.some(u => u.side === 1 && !u.dead);
  if (!anyDanes) for (const b of G.buildings) if (b.hp < b.maxhp && !b.dane) { b.hp = Math.min(b.maxhp, b.hp + b.maxhp * 0.02 * dt); if (b.hp > b.maxhp * 0.6) b.fire = 0; }
  if (G.raid.state === 'active' && !anyDanes && !G.ships.some(s => s.cargo.length) && !G.fx.some(f => f.k === 'spawn') && G.time - G.raid.startT > 3) {
    generalHome();
    if (G.mode === 'endless' || G.scen?.raids) endRaid(); else { G.raid.state = 'calm'; emit('raid', 'won'); }
    for (const s of G.ships) s.state = 'leave';
  }
  // Alfred comes back after a nap (endless)
  if (G.alfredBack && G.time > G.alfredBack) {
    G.alfredBack = 0; const h = G.buildings.find(b => b.type === 'hall');
    if (h) { spawnUnit('alfred', h.x + 1.5, h.y + h.h + 1); toast('King Alfred is back! "I was just resting my eyes."', 'good'); }
  }
  if (G.scen?.tick) G.scen.tick(G, dt);
}

function population(dt) {
  if (G.opt.noEconomy) return;
  const ps = peasants(); const cap = housing(); const cf = G.buildings.find(b => b.type === 'campfire'); if (!cf) return;
  if (G.popularity >= 50 && ps.length < cap) {
    G.arriveT += dt;
    const every = Math.max(2, 7 - (G.popularity - 50) / 9) / (sk('boom') ? 2 : 1) / ((G.fameLv || 0) >= 1 ? 1.25 : 1);
    if (G.arriveT > every) {
      G.arriveT = 0;
      const e = G.map.entries[(Math.random() * G.map.entries.length) | 0] || [cf.x, cf.y + 6];
      const sx = cf.x + 0.5 + (e[0] - cf.x) * 0.15, sy = cf.y + 0.5 + (e[1] - cf.y) * 0.15;
      const u = spawnUnit(Math.random() < 0.5 ? 'peasant' : 'peasant2', sx, sy);
      goTo(u, cf.x, cf.y); if (Math.random() < 0.25) toast(pick(SILLY.arrive), 'event', 4);
      emit('arrive', u);
      maybeSpy(u);
    }
  } else G.arriveT = 0;
  if (G.popularity < (sk('families') ? 40 : 50) && ps.length > 0) {
    G.leaveT += dt;
    if (G.leaveT > 3 + G.popularity / 8) {
      G.leaveT = 0;
      const u = ps.find(p => p.role === 'idle' && !p.spy) || ps[ps.length - 1];
      if (u.home) { const b = G.bmap.get(u.home); if (b) b.worker = null; }
      killQuiet(u); G.fx.push({ k: 'poof', x: u.x, y: u.y, t: 0, ttl: 1 });
      if (Math.random() < 0.4) toast(pick(SILLY.leave), 'warn', 4);
    }
  } else G.leaveT = 0;
}

function assignJobs() {
  for (const b of G.buildings) {
    const d = B[b.type]; if (!d.job || b.dane || d.great) continue;
    if (b.worker) { const w = G.umap.get(b.worker); if (w && !w.dead) continue; b.worker = null; }
    const idle = G.units.filter(u => !u.dead && u.role === 'idle' && !u.leaving && !u.spy);
    if (!idle.length) return;
    const u = idle.reduce((a, c) => (Math.hypot(a.x - b.x, a.y - b.y) < Math.hypot(c.x - b.x, c.y - b.y) ? a : c));
    u.role = 'worker'; u.home = b.id; b.worker = u.id; u.job = { s: 'toWork', t: 0 };
    const [ax, ay] = approach(b, u); goTo(u, ax, ay);
  }
}

// ---------------------------------------------------------------- movement + combat
function moveAlong(u, dt) {
  if (!u.path.length) return false;
  const d = U[u.kind]; let sp = d.speed; if (u.role === 'troop' && techOn('horses')) sp *= 1.3;
  if (u.wall) sp *= 0.6;
  if (d.ride) { const tg = u.target && G.umap.get(u.target); u.mounted = !(tg && !tg.dead && D(u, tg) < 2.5); if (u.mounted) sp *= d.ride; } if (u.role === 'troop' && sk('ride')) sp *= 1.25; if (u.side === 0 && u.role !== 'troop' && sk('fastfeet')) sp *= 1.25;
  const t = G.map.ter[idx(Math.min(G.W - 1, u.x | 0), Math.min(G.H - 1, u.y | 0))];
  if (t === T.MARSH) sp *= 0.6; else if (t === T.ROAD) sp *= 1.15; else if (t === T.PAVE) sp *= u.side === 0 ? 1.3 : 1.15;
  const [px, py] = u.path[0]; const dx = px - u.x, dy = py - u.y, dist = Math.hypot(dx, dy);
  const st = sp * dt;
  if (dist <= st) { u.x = px; u.y = py; u.path.shift(); }
  else { u.x += dx / dist * st; u.y += dy / dist * st; }
  face(u, dx, dy); u.anim = 'walk';
  return true;
}
function face(u, dx, dy) { // world dir -> screen dir; 'se' = down-right, 'ne' = up-right
  const sx = dx - dy, sy = dx + dy; if (Math.abs(sx) + Math.abs(sy) < 1e-4) return;
  u.face = sy >= 0 ? 'se' : 'ne'; u.flip = sx < 0;
}
function elevAt(u) {
  const b = bAt(u.x | 0, u.y | 0); if (!b || b.dane) return 0; const d = B[b.type];
  if (d.gate && (u.role !== 'troop' || u.path.length)) return 0; // passing through the gateway
  return (d.wall || d.gate || towerUp(b)) ? d.elev : 0;
}
function alfredNear(u) { return G.units.some(a => a.kind === 'alfred' && !a.dead && D(a, u) < 3.2); }

function hitUnit(att, tgt, dmg) {
  if (tgt.dead) return;
  let k = dmg;
  if (att.side === 0 && alfredNear(att)) k *= 1.25;
  if (att.side === 0 && att.role === 'troop') { k *= 1 + RANK_BONUS * (att.rank || 0); if (att.wall) k *= 0.9;
    const o = att.kind !== 'odda' && G.oddaU; if (o && !o.dead && D(o, att) < 3.2) k *= 1.2; }
  if (tgt.side === 0 && U[tgt.kind].armour) k *= U[tgt.kind].armour;
  if (tgt.side === 0 && tgt.wall) { let n = 0; for (const o of G.units) if (o !== tgt && o.wall && !o.dead && Math.abs(o.x - tgt.x) < 1.6 && Math.abs(o.y - tgt.y) < 1.6 && D(o, tgt) < 1.6 && ++n >= 2) break; k *= n >= 2 ? 0.5 : 0.8; }
  if (att.side === 0 && att.role === 'troop' && feasting()) k *= 1.25;
  if (att.side === 0 && att.role === 'troop') { k *= armsMult() * (kingdomOn() ? drill() : 1); // Arms and mail ladder, the general's drilling
    if (sk('fury')) k *= 1.25; if (sk('eyes') && U[att.kind].range > 1) k *= 1.3; }
  if (tgt.side === 0 && tgt.role === 'troop') { k /= armsMult() * (kingdomOn() ? drill() : 1); if (techOn('shield')) k *= 0.7; if (sk('line')) k *= 0.8; }
  if (tgt.z > 0.5) { const b = bAt(tgt.x | 0, tgt.y | 0); k *= b && B[b.type].tower ? 0.5 : 0.75; }
  tgt.hp -= k; tgt.hitT = 0.15;
  if (att.side === 1 && tgt.side === 0 && tgt.role !== 'troop') raiseAlarm(tgt.x, tgt.y);
  if (tgt.side === 1 && !tgt.target && !U[tgt.kind].ram) tgt.target = att.id;
  if (tgt.side === 0 && tgt.role === 'troop' && att.id && att.side === 1) fightBack(tgt, att);
  if (tgt.hp <= 0) killUnit(tgt, att);
}
export function killUnit(u, by) {
  if (u.dead) return; u.dead = true; u.deadT = 0; u.anim = 'die'; u.at = 0; G.sel.delete(u.id);
  if (u.home) { const b = G.bmap.get(u.home); if (b && b.worker === u.id) b.worker = null; }
  if (u.side === 1 && by && by.id && G.umap.get(by.id) === by) gainXp(by, 3);
  if (u.side === 1) { G.stats.kills++; if (sk('plunder')) G.res.silver += 5; if (u.kind === 'guthrum') toast('Guthrum has fallen! (He gets better. He always does.)', 'good'); }
  else { G.stats.lost++; if (u.kind === 'alfred') {
    if (G.mode === 'endless') { G.alfredBack = G.time + 60; toast('King Alfred is wounded and carried off for a lie-down. Back in a minute!', 'danger'); }
  } else if (G.heroes?.[u.kind]) { G.heroes[u.kind].back = G.time + HERO_BACK; toast(`★ ${U[u.kind].name} is wounded and carried off to rest. Back in a minute and a half!`, 'danger', 6); } }
  emit('death', u);
}
// a soldier who gets hit turns on whoever hit him (unless you've told him to march somewhere)
function fightBack(u, att) {
  if (u.state === 'move' && u.ordered) return;
  if (U[u.kind].ram) return; // a ram can't fight
  if (u.tb && U[u.kind].range <= 1 && D(u, att) > 1.7) return; // busy hacking at a Danish wall: only turn on someone right beside him
  const cur = u.target && G.umap.get(u.target);
  if (cur && !cur.dead && (u.ordered || D(u, cur) < 2 || D(u, cur) <= D(u, att) + 1)) return; // already hitting someone: finish him first
  const d = U[u.kind]; if (d.range > 1 && D(u, att) > rangeOf(u) + (u.z > 0.5 ? 3 : 0)) return;
  if (u.z > 0.5 && d.range <= 1 && D(u, att) > 1.7) return; // up on the wall: can't reach archers far below
  u.target = att.id; u.state = 'fight'; u.ordered = false;
}
function raiseAlarm(x, y) { G.alarm = { x, y, t: G.time }; }
function hitBuilding(att, b, dmg) {
  if (!b.dane) { // your own walls and buildings (not a Danish camp you are attacking)
    if (isDefense(b) && techOn('stone')) dmg *= 0.5;
    if (isDefense(b) && sk('iron')) dmg *= 0.5;
    if (isDefense(b) && sk('thick')) dmg /= 1.5;
    if ((B[b.type].gate || B[b.type].tower) && sk('timbertower')) dmg *= 0.5;
    if (!isDefense(b) && sk('sturdy')) dmg /= 1.5;
  }
  if (att.side === 1 && sk('stakes') && TIMBER_DEF.includes(b.type) && !att.dead) hitUnit({ side: 0, x: b.x, y: b.y }, att, 1.5); // sharpened stakes
  b.hp -= dmg; b.hitT = 0.2;
  if (att.side === 1 && !b.dane && !isDefense(b)) raiseAlarm(b.x + b.w / 2, b.y + b.h / 2); // hacking at a wall isn't an alarm: defenders wait behind it
  if (b.hp < b.maxhp * 0.5 && !isDefense(b)) b.fire = 1;
  if (b.hp <= 0) { if (b.type === 'campfire' || b.type === 'hearth') { b.hp = b.maxhp; return; } removeBuilding(b); }
}
function shoot(att, tgt, dmg) {
  const dist = D(att, tgt);
  G.shots.push({ x: att.x, y: att.y, z: att.z + 0.55, tx: tgt.x, ty: tgt.y, tz: tgt.z + 0.4, t: 0, dur: 0.25 + dist * 0.09,
    target: tgt.id, att: att.id, dmg, side: att.side, miss: Math.random() < 0.12 });
}
function shotsStep(dt) {
  for (let i = G.shots.length - 1; i >= 0; i--) {
    const s = G.shots[i]; s.t += dt;
    if (s.t >= s.dur) {
      G.shots.splice(i, 1);
      if (s.ship) { const sh = G.ships.find(x => x.id === s.ship); if (sh && sh.state !== 'leave') { sh.burn = true; sh.hp -= 100; } else G.fx.push({ k: 'splash', x: s.tx, y: s.ty, t: 0, ttl: 0.6 }); continue; }
      const tg = G.umap.get(s.target), at = G.umap.get(s.att);
      if (tg && !tg.dead && !s.miss && Math.hypot(tg.x - s.tx, tg.y - s.ty) < 1.2) hitUnit(at || { side: s.side, x: s.x, y: s.y }, tg, s.dmg);
      else G.fx.push({ k: 'arrow', x: s.tx + (Math.random() - 0.5) * 0.5, y: s.ty + (Math.random() - 0.5) * 0.5, t: 0, ttl: 4 });
    }
  }
}

function nearestEnemy(u, range, groundOnly) {
  let best = null, bd = range;
  for (const o of G.units) {
    if (o.dead || o.side === u.side || o.hidden || o.fleeing || o.role === 'amb') continue;
    const d = D(u, o);
    if (groundOnly && o.z > 0.5 && d > 1.7) continue; // can't climb: only hits defenders right above
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

function unitStep(u, dt) {
  u.at += dt; if (u.hitT) u.hitT = Math.max(0, u.hitT - dt);
  if (u.dead) return;
  u.cd = Math.max(0, u.cd - dt);
  u.zT = u.side === 0 && !u.hidden ? elevAt(u) : 0;
  u.z += (u.zT - u.z) * Math.min(1, dt * 8);
  if (u.role === 'scen') return;
  if (u.role === 'amb') return ambStep(u, dt);
  if (u.side === 1) return daneStep(u, dt);
  if (u.role === 'troop') return troopStep(u, dt);
  return peasantStep(u, dt);
}

function setAnim(u, a) { if (u.anim !== a) { u.anim = a; u.at = 0; } }

function meleeOrShoot(u, tgt, dt) {
  const d = U[u.kind]; const dist = D(u, tgt);
  const range = d.range > 1 ? rangeOf(u) + (u.z > 0.5 ? (u.z > 1.8 ? 3 : 2) : 0) : 1.15 + (u.z > 0.5 || tgt.z > 0.5 ? 0.45 : 0);
  face(u, tgt.x - u.x, tgt.y - u.y);
  if (dist <= range) {
    u.path = [];
    if (u.cd <= 0) { u.cd = d.cd; setAnim(u, 'attack'); if (d.range > 1) shoot(u, tgt, d.dmg); else hitUnit(u, tgt, d.dmg); emit('swing', u); }
    else if (u.anim === 'attack' && u.at > 0.5) setAnim(u, 'idle');
    return true;
  }
  return false;
}

// Soldiers: march where you send them; otherwise fight any Dane nearby, rush to help when the town is attacked,
// fight back when hit, and only walk back to their post once there are no Danes left close by.
function troopStep(u, dt) {
  const d = U[u.kind];
  u.thinkT -= dt;
  if (u.healing) { // the general sent him back to the Hall to heal: he doesn't stop to fight
    if (u.ordered || u.hp >= u.maxhp * 0.85) { u.healing = false; if (!u.ordered) { u.state = 'return'; goTo(u, u.guard[0] | 0, u.guard[1] | 0); } }
    else { u.target = null; if (u.path.length) { moveAlong(u, dt); separate(u, dt); } else setAnim(u, 'idle'); return; }
  }
  if (d.ram) u.target = null; // the ram only smashes buildings
  let tgt = u.target ? G.umap.get(u.target) : null;
  if (tgt && (tgt.dead || tgt.side === u.side || tgt.fleeing)) {
    tgt = null; u.target = null;
    if (u.ordered || u.rally) u.guard = [u.x, u.y]; // won that fight: this is the new post
    if (u.state === 'fight') { u.state = 'idle'; u.ordered = false; u.rally = false; }
  }
  const marching = u.state === 'move' && u.ordered; // the player sent them: they go, and don't get distracted
  const onWall = u.z > 0.5;
  if (u.thinkT <= 0) {
    u.thinkT = 0.35;
    if (!marching && !d.ram) {
      // look for the nearest Dane (switch to one that's much closer unless you picked the target)
      const reach = d.range > 1 ? rangeOf(u) + (onWall ? 3 : 0) : onWall ? 1.7 : 5;
      const n = nearestEnemy(u, reach);
      if (n && (!tgt || (!u.ordered && !u.rally && D(u, tgt) > 2 && D(u, n) < D(u, tgt) - 1.5)) && (d.range > 1 || canReach(u, n))) { tgt = n; u.target = n.id; u.state = 'fight'; u.ordered = false; }
      // the alarm: Danes are burning the town or cutting down peasants, so troops rush to help.
      // Archers up on a wall or tower stay at their post; swordsmen and spearmen come down to help.
      const A = G.alarm;
      if (!tgt && !(onWall && d.range > 1) && A && G.time - A.t < 2 && Math.hypot(u.x - A.x, u.y - A.y) < 24) {
        let best = null, bd = 8;
        for (const o of G.units) { if (o.dead || o.side !== 1 || o.hidden || o.fleeing) continue; const dd = Math.hypot(o.x - A.x, o.y - A.y); if (dd < bd) { bd = dd; best = o; } }
        if (best) { tgt = best; u.target = best.id; u.state = 'fight'; u.ordered = false; u.rally = true; }
      }
      // don't chase one Dane miles from your post (a closer one gets picked up above instead)
      if (tgt && !u.ordered && !u.rally && Math.hypot(tgt.x - u.guard[0], tgt.y - u.guard[1]) > 14) { tgt = null; u.target = null; u.state = 'idle'; }
      // nothing left nearby: walk back to the post
      if (!tgt && !u.tb && !u.path.length && (u.state === 'idle' || u.state === 'return') && Math.hypot(u.x - u.guard[0], u.y - u.guard[1]) > 1.5 && G.time > (u.retT || 0)) {
        u.retT = G.time + 3; u.state = 'return'; goTo(u, u.guard[0] | 0, u.guard[1] | 0);
      }
    }
  }
  if (tgt) {
    if (meleeOrShoot(u, tgt, dt)) return;
    // on a wall and not told otherwise: hold the wall and let them come
    if (onWall && !u.ordered && !u.rally) { setAnim(u, 'idle'); if (D(u, tgt) > (d.range > 1 ? d.range + 4 : 2.5)) { u.target = null; u.state = 'idle'; } return; }
    if (!u.path.length || (u.repath = (u.repath || 0) - dt) <= 0) { u.repath = 0.6; u.path = pathFor(u, tgt.x, tgt.y); }
    if (!u.path.length) { // no route to their tile (e.g. a Dane hacking at a building edge): close in directly unless a wall is in the way
      const dist = D(u, tgt), nx = u.x + (tgt.x - u.x) / dist * 0.5, ny = u.y + (tgt.y - u.y) / dist * 0.5;
      const a = idx(Math.min(G.W - 1, u.x | 0), Math.min(G.H - 1, u.y | 0)), b = idx(Math.max(0, Math.min(G.W - 1, nx | 0)), Math.max(0, Math.min(G.H - 1, ny | 0)));
      if (dist < 3 && (a === b || lvlOk(lvl(a), lvl(b)))) u.path = [[tgt.x, tgt.y]];
      else if (u.tb) { u.target = null; if (!smashStep(u, dt)) setAnim(u, 'idle'); return; } // can't reach him: back to the wall he was breaking
      else { setAnim(u, 'idle'); return; } // a wall in the way: wait for them here
    }
    moveAlong(u, dt); separate(u, dt); return;
  }
  if (u.tb && !marching && smashStep(u, dt)) return;
  if (u.path.length) { moveAlong(u, dt); separate(u, dt); return; }
  if (u.state === 'move' || u.state === 'return') { u.state = 'idle'; u.ordered = false; }
  if (u.anim !== 'attack' || u.at > 0.5) setAnim(u, 'idle');
  separate(u, dt);
}

// Your soldiers attacking a Danish building: walk up and hack at it (archers shoot fire arrows from range, the ram smashes)
function smashStep(u, dt) {
  const d = U[u.kind]; const b = G.bmap.get(u.tb);
  if (!b) { u.tb = null; if (u.state === 'fight') { u.state = 'idle'; u.ordered = false; u.guard = [u.x, u.y]; } return false; }
  const cx = Math.max(b.x, Math.min(b.x + b.w, u.x)), cy = Math.max(b.y, Math.min(b.y + b.h, u.y));
  const dist = Math.hypot(cx - u.x, cy - u.y), reach = d.range > 1 ? rangeOf(u) - 0.5 : 0.8;
  if (dist < reach) {
    face(u, cx - u.x, cy - u.y); u.path = [];
    if (u.cd <= 0) { u.cd = d.cd; setAnim(u, 'attack');
      if (d.range > 1) { G.shots.push({ x: u.x, y: u.y, z: u.z + 0.55, tx: cx, ty: cy, tz: 0.8, t: 0, dur: 0.25 + dist * 0.09, target: null, att: u.id, dmg: 0, side: 0, miss: true, fire: true }); hitBuilding(u, b, d.dmg * 0.6); }
      else { hitBuilding(u, b, d.ram ? d.dmg : d.dmg * (armsMult() * (kingdomOn() ? drill() : 1) * (sk('fury') ? 1.25 : 1))); emit('smash', u, b); } }
    else if (u.anim === 'attack' && u.at > 0.5) setAnim(u, 'idle');
    return true;
  }
  if (!u.path.length || (u.repathB = (u.repathB || 0) - dt) <= 0) {
    u.repathB = 2;
    const [ax, ay] = d.range > 1 ? [cx, cy] : approach(b, u); goTo(u, ax | 0, ay | 0);
    if (u.blocked && d.range <= 1) { // walled off from it (a tent inside the camp): give up and say why
      if (u.genSent) { b.noReach = G.time; u.genSent = false; } // the War Leader sent him: he'll pick a wall or gate instead, no need to nag
      else if (G.time - (G._smashWarn || -99) > 6) { G._smashWarn = G.time; toast('They can\'t reach that: break through the wall or the gate first.', 'warn', 5); }
      u.tb = null; u.state = 'idle'; u.ordered = false; u.path = []; return false; }
  }
  if (u.path.length) { moveAlong(u, dt); separate(u, dt); return true; }
  return false;
}
// On their own, soldiers don't march out of the gate and all the way round a wall to reach a Dane on the far side.
// They wait for him behind the wall (you can still order them out).
function canReach(u, o) {
  const dist = D(u, o); if (dist < 1.7) return true;
  const p = pathFor(u, o.x, o.y); if (!p.length) return false;
  const e = p[p.length - 1];
  return Math.hypot(e[0] - o.x, e[1] - o.y) < 1.7 && p.length <= dist * 1.6 + 3;
}
// ---------------------------------------------------------------- Phase F leaders: master builder, wall master, steward (leaders.js)
const logL = (id, t) => { G.offLog = { ...(G.offLog || {}), [id]: t }; };
function foldOfficials() { // the v2.0 town officials become free ranks of the new leaders
  const off = G.off || {}; const map = { shirereeve: ['general', 2], hayward: ['builder', 1], wallward: ['waller', 1], ealdorman: ['steward', 1], portreeve: ['steward', 3] };
  const got = [];
  if (off.ealdorman) G.oldEald = true; // he doubled this burh's tribute: keep that
  for (const [o, [id, r]] of Object.entries(map)) if (off[o]) { delete off[o]; if (foldOfficial(id, r)) got.push(id); }
  if (got.length) toast('Your town officials now serve under the new Leaders (free ranks!). See 📈 Improve → 🛡 Leaders.', 'good', 8);
}
function builderJob(r) {
  const built = [], pop = peasants().length + troops().length, n = (t) => G.buildings.filter(b => b.type === t).length;
  const farms = n('wheatfarm'), perFarm = 15 * outMult('wheatfarm');
  if (farms * perFarm < pop + 6 && G.res.food < pop * 6 && autoPlace('wheatfarm')) built.push('a wheat farm');
  if (housing() - peasants().length < 4 && G.popularity >= 50 && autoPlace('house')) built.push('a house');
  if (r >= 2) {
    if (n('woodcutter') < 3 + Math.floor(pop / 12) && G.res.wood < 80 + pop * 2 && autoPlace('woodcutter')) built.push('a woodcutter\'s hut');
    if (n('quarry') < 1 + Math.floor(pop / 40) && autoPlace('quarry')) built.push('a quarry');
  }
  if (r >= 3) {
    const want = [['barleyfarm', 15], ['alehouse', 15], ['smithy', 12], ['market', 25], ['church', 40]];
    for (const [t, p] of want) if (pop >= p && n(t) < 1 + Math.floor(pop / (p * 4)) && autoPlace(t)) { built.push('a ' + B[t].name); break; }
  }
  if (r >= 4 && G.ruins?.length && !G.units.some(u => u.side === 1 && !u.dead)) {
    for (let i = G.ruins.length - 1; i >= 0; i--) { const q = G.ruins[i];
      if (canPlace(q.type, q.x, q.y).ok && afford(bCost(q.type)) && placeBuilding(q.type, q.x, q.y).ok) { built.push('the ' + B[q.type].name + ' (rebuilt)'); G.ruins.splice(i, 1); }
      else if (bAt(q.x, q.y)) G.ruins.splice(i, 1); } // something else was built there
  }
  if (built.length) logL('builder', 'Built ' + built.slice(0, 3).join(', ') + '.');
}
function repairAll(frac, defOnly) {
  let fixed = 0; const k = sk('mortar') ? 3 : 1;
  for (const b of G.buildings) { if (b.dane || B[b.type].fixed || b.hp >= b.maxhp || (defOnly && !isDefense(b))) continue;
    const need = Math.min(b.maxhp - b.hp, b.maxhp * frac * k), mat = STONE_DEF.includes(b.type) || B[b.type].wall === 'stone' ? 'stone' : 'wood';
    const cost = Math.ceil(need / 25); if (G.res[mat] < cost) continue; G.res[mat] -= cost; b.hp += need; if (b.hp > b.maxhp * 0.5) b.fire = 0; fixed++; }
  return fixed;
}
// the wall ring: a roomy box round every building of the town, with a gate on every side.
// It only grows when the town spills out; then the new ring goes up first and the old ring's pieces (only ones the
// Wall Master built, marked ringW) come down once it's finished. Nothing changes while Danes are about.
function ringBox() {
  const own = G.buildings.filter(b => !b.dane && !isDefense(b)); if (!own.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of own) { x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w - 1); y1 = Math.max(y1, b.y + b.h - 1); }
  const R = G.ring; if (R && R.x0 < x0 && R.y0 < y0 && R.x1 > x1 && R.y1 > y1) return R; // the town still fits inside
  const cl = G.claim || { x0: 0, y0: 0, x1: G.W - 1, y1: G.H - 1 }, m = 6;
  if (R) G.ringOld = G.ringOld || R;
  return (G.ring = { x0: Math.max(cl.x0 + 1, x0 - m), y0: Math.max(cl.y0 + 1, y0 - m), x1: Math.min(cl.x1 - 1, x1 + m), y1: Math.min(cl.y1 - 1, y1 + m) });
}
function wallerJob(r) {
  const did = [];
  const fixed = repairAll(0.3, false); if (fixed) did.push(`patched ${fixed} building${fixed > 1 ? 's' : ''}`);
  const calm = G.raid.state === 'calm' && !G.units.some(u => u.side === 1 && !u.dead);
  const someoneOn = (x, y) => G.units.some(u => !u.dead && (u.x | 0) === x && (u.y | 0) === y);
  let n = 0; const put = (t, x, y, flag = true) => { if (someoneOn(x, y)) return false; const q = placeBuilding(t, x, y); if (q.ok) { q.b.ringW = flag; n++; } return q.ok; };
  const R = r >= 2 && calm ? ringBox() : null;
  if (R) {
    const max = 6 + r * 3;
    const sides = [[[R.x0, R.y0], [1, 0], R.x1 - R.x0], [[R.x0, R.y1], [1, 0], R.x1 - R.x0], [[R.x0, R.y0], [0, 1], R.y1 - R.y0], [[R.x1, R.y0], [0, 1], R.y1 - R.y0]];
    const tiles = []; for (const [[sx, sy], [dx, dy], len] of sides) for (let i = 0; i <= len; i++) tiles.push([sx + dx * i, sy + dy * i]);
    // a gate on each side: the free tile nearest the middle (never over the player's own walls)
    let gates = 0;
    for (const [[sx, sy], [dx, dy], len] of sides) {
      let has = false; for (let i = 1; i < len; i++) { const o = bAt(sx + dx * i, sy + dy * i); if (o && B[o.type].gate) { has = true; break; } }
      if (!has) { const mid = len >> 1;
        for (let k = 0; k < len - 2 && !has; k++) for (const sgn of [1, -1]) { const i = mid + sgn * k; if (i < 1 || i >= len) continue;
          const x = sx + dx * i, y = sy + dy * i, o = bAt(x, y);
          if ((!o || o.ringW) && canPlace('woodgate', x, y).ok && afford(bCost('woodgate')) && put('woodgate', x, y)) { has = true; break; } } }
      if (has) gates++;
    }
    // palisade only once there's a way out
    if (gates) for (const [x, y] of tiles) { if (n >= max) break; if (bAt(x, y)) continue; if (canPlace('palisade', x, y).ok && afford(bCost('palisade'))) put('palisade', x, y); }
    if (r >= 3) for (const [x, y] of [[R.x0, R.y0], [R.x1, R.y0], [R.x0, R.y1], [R.x1, R.y1]]) { const o = bAt(x, y); if (o && o.ringW && o.type === 'palisade' && afford(bCost('watchtower'))) put('watchtower', x, y); }
    if (n) did.push(`built ${n} piece${n > 1 ? 's' : ''} of the town wall`);
    // the new ring is finished (nothing left it can build): take the old ring's pieces down
    const left = tiles.some(([x, y]) => !bAt(x, y) && canPlace('palisade', x, y).ok);
    if (G.ringOld && !left) { const inNew = (b) => b.x >= R.x0 && b.x <= R.x1 && b.y >= R.y0 && b.y <= R.y1 && !onRing(b.x, b.y); let gone = 0;
      for (const b of [...G.buildings]) if (b.ringW && inNew(b) && !G.units.some(u => !u.dead && u.z > 0.5 && (u.x | 0) === b.x && (u.y | 0) === b.y)) { demolish(b); gone++; }
      G.ringOld = null; if (gone) did.push(`took down ${gone} pieces of the old, smaller wall`); }
  }
  if (r >= 5 && calm && G.res.stone > 200) { let up = 0;
    for (const b of [...G.buildings]) { if (up >= 10 || G.res.stone < 150) break; if (!b.ringW) continue; const to = b.type === 'palisade' ? 'stonewall' : b.type === 'woodgate' ? 'stonegate' : null;
      if (to && afford(bCost(to)) && !someoneOn(b.x, b.y)) { const q = placeBuilding(to, b.x, b.y); if (q.ok) { q.b.ringW = true; up++; } } }
    if (up) did.push(`turned ${up} timber piece${up > 1 ? 's' : ''} to stone`); }
  if (did.length) logL('waller', did.join(', ').replace(/^./, c => c.toUpperCase()) + '.');
}
function stewardJob(r) {
  const cfg = G.offCfg, pop = peasants().length, did = [];
  // bread and taxes: keep folk happy (55–70) while squeezing out as much tax as that allows
  const p = G.popularity, food = G.res.food;
  if (p < 55) { if (G.tax > 1) G.tax--; else if (G.ration < 3 && food > pop * 3) G.ration++; }
  else if (p > 70) { if (G.ration > 2) G.ration--; else if (G.tax < 4) G.tax++; }
  if (G.ration < 2 && food > pop * 2) G.ration = 2;
  const market = G.buildings.some(b => b.type === 'market');
  if (r >= 2 && market && G.res.food < pop * 3) { const want = Math.ceil(pop * 3 - G.res.food); const can = Math.min(want, Math.floor(G.res.silver / MARKET.food[0])); if (can > 0 && trade('food', can, true).ok) did.push(`bought ${fmt(can)} bread`); }
  if (r >= 3 && market) {
    const weapons = ['spears', 'bows', 'swords']; let got = 0;
    for (const k of Object.keys(MARKET)) { if (genRank() >= 2 && weapons.includes(k)) continue;
      const keep = k === 'food' ? Math.max(cfg.keep, (pop + troops().length) * 8) : cfg.keep;
      const extra = Math.floor((G.res[k] || 0) - keep); if (extra > 0) { const s0 = G.res.silver; if (trade(k, extra, false).ok) got += G.res.silver - s0; } }
    if (got) did.push(`sold surplus for ${fmt(got)} silver`);
  }
  if (r >= 4) { let best = null, bt = Infinity;
    for (const id of Object.keys(LADDERS)) { if (!G.buildings.some(b => LADDERS[id].for.includes(b.type))) continue;
      const c = ladderCost(id, lvOf(id)); const tri = {}; for (const [k, v] of Object.entries(c)) tri[k] = v * 3; if (!afford(tri)) continue;
      const tot = Object.values(c).reduce((a, v) => a + v, 0); if (tot < bt) { bt = tot; best = id; } }
    if (best) { const u = upgradeLadder(best); if (u.ok) did.push(`bought new tools (${u.name})`); } }
  if (r >= 5) { const v = takeTreasury(1); if (v > 0) { G.res.silver += v; did.push(`brought ${fmt(v)} silver from the treasury`); } }
  if (sk('mint')) G.res.silver += Math.min(5000, Math.floor(G.res.silver * 0.02));
  if (sk('fairs')) G.res.silver += 2 * G.buildings.filter(b => b.type === 'house').length;
  if (did.length) logL('steward', did.join(', ').replace(/^./, c => c.toUpperCase()) + '.');
}
function leadersMonth() {
  foldOfficials();
  if (genOn() && genRank() >= 2) {
    let n = 0;
    while (troops().length < G.offCfg.army && n < 12) {
      const kind = G.res.swords > 0 && G.res.silver >= 10 ? 'thegn' : G.res.bows > 0 && G.res.silver >= 2 && n % 2 ? 'archer' : G.res.spears > 0 ? 'spearman' : G.res.bows > 0 && G.res.silver >= 2 ? 'archer' : null;
      if (!kind || !recruit(kind).ok) break; n++;
    }
    if (n) logL('general', `Called up ${n} soldier${n > 1 ? 's' : ''}.`);
  }
  const b = lrank('builder'); if (b && !sk('quick')) builderJob(b);
  const w = lrank('waller'); if (w) wallerJob(w);
  const st = lrank('steward'); if (st) stewardJob(st);
  spiesMonth();
}
function leadersTick(dt) {
  const L = (G.lt ||= { b: 0, w: 0, m: 0 });
  const b = lrank('builder'); if (b && sk('quick') && (L.b -= dt) <= 0) { L.b = 10; builderJob(b); }
  const w = lrank('waller'); if (w >= 4 && G.raid.state === 'active' && (L.w -= dt) <= 0) { L.w = 1; repairAll(0.02, true); }
  if (sk('murder') && (L.m -= dt) <= 0) { L.m = 1;
    for (const g of G.buildings) if (g.type === 'stonegate') for (const u of G.units) if (u.side === 1 && !u.dead && Math.hypot(u.x - g.x - 0.5, u.y - g.y - 0.5) < 1.8) hitUnit({ side: 0, x: g.x, y: g.y }, u, 6); }
}

// ---------------------------------------------------------------- Danish spies: they pretend to be villagers
// They never take a job, slip off alone now and then (a tell), sometimes flash a hidden axe, and every minute or so
// they hurt a villager or start a fire. Tap one and Accuse, or hire the Spymaster.
const spies = () => G.units.filter(u => !u.dead && u.spy);
function maybeSpy(u) {
  if (!kingdomOn() || peasants().length < 12) return;
  const wave = G.raid.wave, chance = Math.min(0.14, 0.04 + 0.012 * wave) * (sk('whispers') ? 0.5 : 1);
  if (spies().length >= 1 + Math.floor(wave / 2) || Math.random() > chance) return;
  u.spy = { harmT: G.time + 40 + Math.random() * 40, lurkT: G.time + 15 + Math.random() * 20, glintT: G.time + 8 + Math.random() * 10, mark: 0 };
  G.stats.spiesIn = (G.stats.spiesIn || 0) + 1;
  const sm = lrank('spymaster'); if (sm && Math.random() < (sm >= 2 ? 2 / 3 : 1 / 3)) catchSpy(u, 'gate');
}
function markSpy(u, secs) { if (u.spy) u.spy.mark = Math.max(u.spy.mark, G.time + secs); }
export function catchSpy(u, how) {
  if (!u || u.dead || !u.spy) return false;
  killQuiet(u); G.fx.push({ k: 'poof', x: u.x, y: u.y, t: 0, ttl: 1 });
  G.stats.spies = (G.stats.spies || 0) + 1;
  let silver = 25 + (sk('bounty') ? 100 : 0); G.res.silver += silver;
  const extra = [];
  if (sk('stocks')) { G.popularity = Math.min(100, G.popularity + 5); extra.push('+5 popularity'); }
  if (sk('turn')) { G.turned = (G.turned || 0) + 1; extra.push('the next raid will be smaller'); }
  if (sk('secrets')) { addLearning(5); extra.push('+5 Learning'); }
  if (sk('tongues')) { const o = spies()[0]; if (o) { markSpy(o, 120); extra.push('he gave away another spy 👁'); } }
  const who = how === 'gate' ? 'Your watchman caught a Danish spy at the gate!' : how === 'you' ? 'Got him! He was a Danish spy!' : 'Your Spymaster caught a Danish spy hiding in the burh!';
  toast(`🕵 ${who} +${silver} silver${extra.length ? ', ' + extra.join(', ') : ''}.`, 'good', 7);
  emit('spyCaught', how); return true;
}
// you point at a villager and say "spy!"
export function accuse(u) {
  if (!u || u.dead || u.side !== 0 || u.role === 'troop') return { ok: false };
  if (u.spy) { catchSpy(u, 'you'); return { ok: true, spy: true }; }
  G.popularity = Math.max(0, G.popularity - 8); u.accusedT = G.time;
  toast(`That was an honest ${pick(['ploughman', 'weaver', 'swineherd', 'beekeeper', 'thatcher'])}! The town is upset: −8 popularity.`, 'warn', 6);
  emit('accused', false); return { ok: true, spy: false };
}
function spyHarm(u) {
  const S = u.spy;
  if (sk('patrols') && G.units.some(t => !t.dead && t.side === 0 && t.role === 'troop' && D(t, u) < 8)) return;
  const watched = G.units.some(t => !t.dead && t.side === 0 && t.role === 'troop' && D(t, u) < 2.5); if (watched) return; // not right under a soldier's nose
  const roll = Math.random(); let what = null;
  if (roll < 0.45) { // hurt a villager nearby
    const v = G.units.find(o => !o.dead && o.side === 0 && o !== u && !o.spy && o.role !== 'troop' && o.role !== 'amb' && D(o, u) < 9);
    if (v) { v.hp = Math.max(1, v.hp - 14); v.hitT = 0.3; v.carry = null; what = 'A villager was knocked down and robbed!'; G.fx.push({ k: 'poof', x: v.x, y: v.y, t: 0, ttl: 1 }); }
  }
  if (!what && roll < 0.8) { // set a fire
    const opts = G.buildings.filter(b => !b.dane && !isDefense(b) && !B[b.type].fixed && Math.hypot(b.x - u.x, b.y - u.y) < 14);
    const b = opts[(Math.random() * opts.length) | 0]; if (b) { b.fire = 1; b.hp = Math.max(1, b.hp - b.maxhp * 0.25); b.hitT = 0.3; what = `Fire at the ${B[b.type].name}! Was it an accident... or a spy?`; }
  }
  if (!what && G.res.food > 20) { const lost = Math.ceil(G.res.food * 0.08); G.res.food -= lost; what = `${fmt(lost)} bread went mouldy overnight. Somebody spoiled it on purpose!`; }
  if (!what) return;
  G.stats.spyHarm = (G.stats.spyHarm || 0) + 1;
  if (lrank('spymaster') >= 3) markSpy(u, 25);
  toast('🕵 ' + what, 'warn', 6); emit('spyHarm', u);
}
function spyStep(u, dt) {
  const S = u.spy;
  if (G.time > S.glintT) { S.glintT = G.time + 10 + Math.random() * 12; S.glint = G.time + 0.8; } // a flash of a hidden Danish axe
  if (S.lurk) { // slipped off alone: wait (maybe make mischief), then wander back to the fire
    if (moveAlong(u, dt)) return true;
    setAnim(u, 'idle');
    if (S.evil && G.raid.state !== 'active') { S.evil = false; spyHarm(u); }
    if (G.time > S.lurk) { S.lurk = 0; const cf = G.buildings.find(b => b.type === 'campfire'); if (cf) goTo(u, cf.x, cf.y); }
    return true;
  }
  if (G.time > S.harmT) { S.lurkT = 0; S.evil = true; S.harmT = G.time + 45 + Math.random() * 40; } // time for mischief: slip off first
  if (G.time > S.lurkT) {
    S.lurkT = G.time + 25 + Math.random() * 25;
    const hall = G.buildings.find(b => b.type === 'hall'); if (!hall) return false;
    for (let k = 0; k < 12; k++) { const a = Math.random() * 6.3, r = 7 + Math.random() * 6; const x = Math.round(hall.x + Math.cos(a) * r), y = Math.round(hall.y + Math.sin(a) * r);
      if (x > 0 && y > 0 && x < G.W && y < G.H && costFolk(idx(x, y)) < 5) { goTo(u, x, y); if (!u.blocked) { S.lurk = G.time + 6 + Math.random() * 5; if (lrank('spymaster') >= 5) markSpy(u, 12); return true; } } }
  }
  return false;
}
function spiesTick(dt) {
  const r = lrank('spymaster'); if (r < 5) return;
  const L = (G.lt ||= {}); if ((L.spy = (L.spy ?? MONTH_SECS / 2) - dt) > 0) return; L.spy = MONTH_SECS / 2;
  const s = spies(); if (s.length) catchSpy(s[(Math.random() * s.length) | 0], 'master');
}
function spiesMonth() {
  const r = lrank('spymaster'); const s = spies();
  if (r >= 4 && s.length && r < 5) catchSpy(s[(Math.random() * s.length) | 0], 'master');
  if (r >= 3) { const n = spies().length; G.spyCount = n; if (n) logL('spymaster', `${n} Danish ${n > 1 ? 'spies are' : 'spy is'} hiding among your villagers.`); else logL('spymaster', 'No spies in the burh right now.'); }
}

// ---------------------------------------------------------------- the war general (leaders.js): commands the army for you
// Only touches soldiers you haven't given orders to. Their usual post is remembered and they go back to it after the raid.
function generalStep(dt) {
  const r = genRank(); if (!r) return;
  if (G.mode === 'conquest') return generalAttack(dt, r);
  const L = (G.gen ||= { t: 0, raid: -1, arch: -1, mus: 0 });
  // healing between fights (Shield Leader and up); faster at the Hall, much faster with Field healers
  if (r >= 2) {
    const hall = G.buildings.find(b => b.type === 'hall'); const heal = sk('healers') ? 3 : 1;
    for (const u of G.units) { if (u.dead || u.side || u.role !== 'troop' || u.hp >= u.maxhp || u.state === 'fight') continue;
      const nearHall = hall && Math.hypot(u.x - hall.x - hall.w / 2, u.y - hall.y - hall.h / 2) < 4;
      u.hp = Math.min(u.maxhp, u.hp + u.maxhp * 0.01 * dt * heal * (nearHall ? 4 : 1)); }
  }
  if ((L.t -= dt) > 0) return; L.t = 1;
  if (!(G.offCfg?.gen ?? true)) return;
  const raid = G.raid, active = raid.state === 'active';
  const mine = () => G.units.filter(u => !u.dead && u.side === 0 && u.role === 'troop' && !u.ordered && !u.healing && u.kind !== 'alfred');
  const hall = G.buildings.find(b => b.type === 'hall'); if (!hall) return;
  const hx = hall.x + hall.w / 2, hy = hall.y + hall.h / 2;
  const post = (u, x, y) => { if (!u.genHome) u.genHome = [...u.guard]; u.guard = [x + 0.5, y + 0.5]; u.state = 'return'; goTo(u, x, y); };
  const ds = G.units.filter(o => !o.dead && o.side === 1 && !o.hidden && !o.fleeing);
  // where the Danes are coming from: the live Danes, else the warned road or river landing
  let tx = null, ty = null;
  if (ds.length) { tx = ds.reduce((a, o) => a + o.x, 0) / ds.length; ty = ds.reduce((a, o) => a + o.y, 0) / ds.length; }
  else if (raid.state === 'warned' && raid.plan) { const e = raid.plan.src === 'river' ? G.map.landing[0] : G.map.entries[raid.plan.entry % Math.max(1, G.map.entries.length)]; if (e) { tx = e[0]; ty = e[1]; } }
  // Captain: archers climb the wall nearest the threat (once per raid)
  if (r >= 3 && tx != null && L.arch !== raid.wave) {
    L.arch = raid.wave;
    const tiles = []; for (const b of G.buildings) if (isDefense(b) && !b.dane) for (let i = 0; i < B[b.type].w; i++) for (let j = 0; j < B[b.type].h; j++) { const k = idx(b.x + i, b.y + j); if (lvl(k) > 0 && costSaxon(k) !== Infinity) tiles.push([b.x + i, b.y + j]); }
    // the wall between the Hall and the Danes, nearest the Danes' side
    tiles.sort((a, b) => (Math.hypot(a[0] - tx, a[1] - ty) + Math.hypot(a[0] - hx, a[1] - hy) * 0.5) - (Math.hypot(b[0] - tx, b[1] - ty) + Math.hypot(b[0] - hx, b[1] - hy) * 0.5));
    let ti = 0; let n = 0;
    for (const u of mine()) { if (U[u.kind].range <= 1 || u.z > 0.5 || u.target) continue;
      while (ti < tiles.length && ti < 60) { const [x, y] = tiles[ti++]; post(u, x, y); if (!u.blocked) { n++; break; } }
    }
    if (n) G.offLog = { ...(G.offLog || {}), general: `Sent ${n} archer${n > 1 ? 's' : ''} up onto the walls.` };
  }
  if (!active || !ds.length) return;
  // Muster: idle melee troops gather between the Hall and the Danes (further out with "Meet them in the field")
  if (G.time > L.mus) {
    L.mus = G.time + 8;
    const f = sk('field') ? 0.65 : 0.35; const mx = Math.round(hx + (tx - hx) * f), my = Math.round(hy + (ty - hy) * f);
    const group = mine().filter(u => U[u.kind].range <= 1 && u.z < 0.5 && !u.target && (u.state === 'idle' || u.state === 'return'));
    if (group.length) { const spots = formationSpots(Math.max(0, Math.min(G.W - 1, mx)), Math.max(0, Math.min(G.H - 1, my)), group.length);
      group.forEach((u, i) => { const [x, y] = spots[i]; if (Math.hypot(u.guard[0] - x - 0.5, u.guard[1] - y - 0.5) > 2) post(u, x, y); }); }
  }
  // Thegn: badly wounded men fall back to the Hall
  if (r >= 4) { const cut = sk('healers') ? 0.5 : 0.3;
    for (const u of mine()) if (u.hp < u.maxhp * cut && u.z < 0.5) { u.healing = true; u.target = null; u.state = 'move'; const [ax, ay] = approach(hall, u); goTo(u, ax, ay); } }
  // Ealdorman: hunt down the last Danes anywhere in the burh
  if (r >= 5) for (const u of mine()) { if (u.target || (u.z > 0.5 && U[u.kind].range > 1)) continue;
    let best = null, bd = Infinity; for (const o of ds) { const d = D(u, o); if (d < bd) { bd = d; best = o; } }
    if (best && bd > 5) { u.target = best.id; u.state = 'fight'; u.rally = true; } }
}
// Your War Leader on the attack (conquest). The player gives the orders; he helps:
// Soldier: men standing idle join the attack on whatever the army is breaking. Shield Leader: wounded men heal when not fighting.
// Captain: stragglers rejoin the army. Thegn: badly wounded men fall back to the camp to heal. Ealdorman: hunt down the last Danes.
function generalAttack(dt, r) {
  const L = (G.gen ||= { t: 0 }); const home = G.war?.home;
  if (r >= 2) { const heal = sk('healers') ? 3 : 1;
    for (const u of G.units) { if (u.dead || u.side || u.role !== 'troop' || u.hp >= u.maxhp || u.state === 'fight' || U[u.kind].ram) continue;
      const atHome = home && Math.hypot(u.x - home[0], u.y - home[1]) < 4;
      u.hp = Math.min(u.maxhp, u.hp + u.maxhp * 0.01 * dt * heal * (atHome ? 4 : 1)); }
  }
  if ((L.t -= dt) > 0) return; L.t = 1;
  if (!(G.offCfg?.gen ?? true)) return;
  const army = G.units.filter(u => !u.dead && u.side === 0 && u.role === 'troop');
  const free = army.filter(u => !u.ordered && !u.healing && !u.target && !u.tb && !U[u.kind].ram && !u.path.length);
  const say = (t) => { G.offLog = { ...(G.offLog || {}), general: t }; };
  const ds = G.units.filter(o => !o.dead && o.side === 1 && !o.fleeing);
  // Soldier: join in. Whatever building most of the army is breaking, idle men go and help (melee only; archers keep shooting Danes).
  const busy = {}; for (const u of army) if (u.tb) busy[u.tb] = (busy[u.tb] || 0) + 1;
  let main = Object.keys(busy).sort((a, b) => busy[b] - busy[a])[0];
  if (!main && !ds.length) { // Danes all gone: finish the camp. The longhouse if they can get to it, else the nearest Danish gate or wall
    const lh = G.buildings.find(b => b.dane && b.type === 'jarlhall');
    if (lh && !(G.time - (lh.noReach ?? -99) < 20)) main = lh.id;
    else if (army.length) { const ax = army.reduce((a, u) => a + u.x, 0) / army.length, ay = army.reduce((a, u) => a + u.y, 0) / army.length;
      let best = null, bd = Infinity; for (const b of G.buildings) if (b.dane && b.type !== 'jarlhall' && b.type !== 'danetent') { const d = Math.hypot(b.x + 0.5 - ax, b.y + 0.5 - ay) - (b.type === 'woodgate' ? 3 : 0); if (d < bd) { bd = d; best = b; } }
      if (best) main = best.id; else if (lh) main = lh.id; } }
  const mb = main && G.bmap.get(+main);
  if (mb) { let n = 0; for (const u of free) if (U[u.kind].range <= 1 || !ds.length) { if (Math.hypot(u.x - mb.x, u.y - mb.y) < (ds.length ? 12 : 99)) { u.tb = mb.id; u.state = 'fight'; u.guard = [mb.x + 0.5, mb.y + 0.5]; u.genSent = true; n++; } }
    if (n) say(`Sent ${n} idle m${n > 1 ? 'en' : 'an'} to help break the ${B[mb.type].name.toLowerCase()}.`); }
  // Captain: stragglers rejoin the army
  if (r >= 3 && army.length > 2) {
    const cx = army.reduce((a, u) => a + u.x, 0) / army.length, cy = army.reduce((a, u) => a + u.y, 0) / army.length;
    for (const u of free) if (!u.tb && Math.hypot(u.x - cx, u.y - cy) > 8) { goTo(u, cx | 0, cy | 0); u.guard = [cx, cy]; u.state = 'return'; }
  }
  // Thegn: badly wounded men fall back to the camp
  if (r >= 4 && home) { const cut = sk('healers') ? 0.5 : 0.3;
    for (const u of army) if (!u.healing && !U[u.kind].ram && u.hp < u.maxhp * cut && Math.hypot(u.x - home[0], u.y - home[1]) > 4) { u.healing = true; u.target = null; u.tb = null; u.state = 'move'; u.guard = [...home]; goTo(u, home[0] | 0, home[1] | 0); say('Sent a wounded man back to camp to heal.'); } }
  // Ealdorman: once the camp is nearly beaten, hunt down the last Danes
  if (r >= 5 && ds.length && ds.length <= Math.max(3, (G.war?.start || 0) * 0.25)) for (const u of free) {
    let best = null, bd = Infinity; for (const o of ds) { const d = D(u, o); if (d < bd) { bd = d; best = o; } }
    if (best) { u.target = best.id; u.state = 'fight'; u.rally = true; } }
}
// after a raid the general sends everyone he moved back to their usual post
function generalHome() {
  for (const u of G.units) if (!u.dead && u.side === 0 && u.genHome) { if (!u.ordered) { u.guard = u.genHome; u.state = 'return'; u.rally = false; goTo(u, u.guard[0] | 0, u.guard[1] | 0); } delete u.genHome; }
}
function separate(u, dt) {
  for (const o of G.units) {
    if (o === u || o.dead || o.hidden || o.side !== u.side) continue;
    const dx = u.x - o.x, dy = u.y - o.y, d2 = dx * dx + dy * dy;
    if (d2 < 0.12 && d2 > 1e-6) { const d = Math.sqrt(d2), push = (0.35 - d) * dt * 2; const nx = u.x + dx / d * push, ny = u.y + dy / d * push;
      const a = idx(Math.min(G.W - 1, Math.max(0, u.x | 0)), Math.min(G.H - 1, Math.max(0, u.y | 0))), b = idx(Math.min(G.W - 1, Math.max(0, nx | 0)), Math.min(G.H - 1, Math.max(0, ny | 0)));
      const ok = a === b || (u.side === 1 ? costDane(b) < 2 : u.role === 'troop' ? costSaxon(b) < 5 && edgeTroop(a, b, false) : costFolk(b) < 5);
      if (ok) { u.x = nx; u.y = ny; } }
  }
}

// ---------------------------------------------------------------- peasants at work
const STORE_OF = { food: 'granary' };
function peasantStep(u, dt) {
  if (u.role === 'idle') {
    if (u.spy && spyStep(u, dt)) return;
    // flee from nearby Danes to the hall
    const threat = nearestEnemy(u, 3, true);
    if (threat) { const h = G.buildings.find(b => b.type === 'hall'); if (h && !u.path.length) { const [ax, ay] = approach(h, u); goTo(u, ax, ay); } }
    if (moveAlong(u, dt)) return;
    setAnim(u, 'idle'); u.hidden = false;
    const cf = G.buildings.find(b => b.type === 'campfire');
    if (cf && (u.wanderT = (u.wanderT ?? Math.random() * 4) - dt) <= 0) {
      u.wanderT = 3 + Math.random() * 5;
      const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 1.6;
      const x = Math.floor(cf.x + 0.5 + Math.cos(a) * r), y = Math.floor(cf.y + 0.5 + Math.sin(a) * r);
      if (x >= 0 && y >= 0 && x < G.W && y < G.H && costFolk(idx(x, y)) < 5) u.path = [[x + 0.3 + Math.random() * 0.4, y + 0.3 + Math.random() * 0.4]];
    }
    return;
  }
  const b = G.bmap.get(u.home); if (!b) return jobless(u);
  const d = B[b.type]; const j = u.job;
  if (d.great) { // a great building's crew: flee like anyone else, then haul or build
    const th = nearestEnemy(u, 2.2, true);
    if (th && u.state !== 'flee') { u.state = 'flee'; u.carry = null; j.s = 'toWork'; const h = G.buildings.find(x => x.type === 'hall'); if (h) { const [ax, ay] = approach(h, u); goTo(u, ax, ay); } }
    if (u.state === 'flee') { if (moveAlong(u, dt)) return; if (!nearestEnemy(u, 5, true)) { u.state = 'work'; const [ax, ay] = approach(b, u); goTo(u, ax, ay); } else setAnim(u, 'idle'); return; }
    if (moveAlong(u, dt)) { u.hidden = false; return; }
    j.t += dt; return crewStep(u, b, j, dt);
  }
  // drop everything and hide in the hall's direction when Danes are very close
  const threat = nearestEnemy(u, 2.2, true);
  if (threat && u.state !== 'flee') { u.state = 'flee'; u.hidden = false; const h = G.buildings.find(x => x.type === 'hall'); if (h) { const [ax, ay] = approach(h, u); goTo(u, ax, ay); } }
  if (u.state === 'flee') { if (moveAlong(u, dt)) return; if (!nearestEnemy(u, 5, true)) { u.state = 'work'; j.s = 'toWork'; const [ax, ay] = approach(b, u); goTo(u, ax, ay); } else setAnim(u, 'idle'); return; }
  if (moveAlong(u, dt)) { u.hidden = false; return; }
  j.t += dt;
  switch (j.s) {
    case 'toWork': {
      j.t = 0; b.status = null;
      if (d.job === 'wood') { const tr = findTree(b); if (!tr) { b.status = 'No trees nearby!'; setAnim(u, 'idle'); u.hidden = true; return; }
        j.tree = tr; j.s = 'toTree'; goTo(u, tr % G.W, (tr / G.W) | 0); return; }
      if (d.job === 'brew') { if (G.res.barley < 2) { b.status = 'Needs barley'; u.hidden = true; return; } G.res.barley -= 2; }
      if (d.job === 'smith') { const need = SMITH[b.prod]; if (!afford(need)) { b.status = 'Needs ' + costText(need); u.hidden = true; return; } pay(need); }
      j.s = 'work'; u.hidden = !(d.job === 'farm' || d.job === 'quarry'); return;
    }
    case 'toTree': { j.s = 'chop'; j.t = 0; setAnim(u, 'attack'); face(u, 0.5, 0.5); return; }
    case 'chop': {
      if (u.at > 0.9) u.at = 0; u.anim = 'attack';
      if (j.t > 5) { const k = j.tree; if (G.map.tree[k]) { G.map.tree[k]--; if (!G.map.tree[k]) { G.map.ter[k] = T.GRASS; emit('terrain'); G.flowDirty = true; } }
        u.carry = { res: 'wood', n: 4 * outMult(b.type) }; toStore(u, 'stockpile'); }
      return;
    }
    case 'work': {
      const dur = { farm: 18, quarry: 14, brew: 14, smith: 15 }[d.job] || 15;
      if (d.job === 'farm') { // wander around the field
        if (!u.path.length && Math.random() < dt * 0.6) u.path = [[b.x + 0.4 + Math.random() * (b.w - 0.8), b.y + 0.4 + Math.random() * (b.h - 0.8)]];
        else if (!u.path.length) { u.anim = 'attack'; if (u.at > 0.9) u.at = 0; }
      } else if (d.job === 'quarry') { u.anim = 'attack'; if (u.at > 0.9) u.at = 0; }
      if (j.t > dur) {
        const k = outMult(b.type);
        if (d.job === 'farm') u.carry = { res: d.out, n: (d.out === 'food' ? 8 : 6) * k };
        if (d.job === 'quarry') u.carry = { res: 'stone', n: 4 * k };
        if (d.job === 'brew') u.carry = { res: 'ale', n: 3 * k };
        if (d.job === 'smith') u.carry = { res: b.prod, n: 1 * k };
        u.hidden = false; const [ax, ay] = approach(b, u); u.x = ax + 0.5; u.y = ay + 0.5;
        toStore(u, STORE_OF[u.carry.res] || 'stockpile');
      }
      return;
    }
    case 'toStore': {
      if (!j.store || !G.bmap.has(j.store)) { toStore(u, STORE_OF[u.carry?.res] || 'stockpile'); return; }
      if (u.carry) { G.res[u.carry.res] += u.carry.n; G.fx.push({ k: 'float', text: `+${fmt(u.carry.n)}`, res: u.carry.res, x: u.x, y: u.y, t: 0, ttl: 1.6 }); emit('deliver', u.carry); u.carry = null; }
      if (d.job === 'wood' && j.tree != null && G.map.tree[j.tree]) { j.s = 'toTree'; goTo(u, j.tree % G.W, (j.tree / G.W) | 0); return; }
      j.s = 'toWork'; const [ax, ay] = approach(b, u); goTo(u, ax, ay); return;
    }
    case 'wait': {
      if (j.t > 2) toStore(u, j.want);
      setAnim(u, 'idle'); return;
    }
  }
}
export const SMITH = { spears: { wood: 1 }, bows: { wood: 2 }, swords: { wood: 1, silver: 4 } };
function toStore(u, type) {
  const s = nearestB(u, b => b.type === type);
  if (!s) { u.job.s = 'wait'; u.job.want = type; u.job.t = 0; const h = G.bmap.get(u.home); if (h) h.status = `Needs a ${B[type].name}!`; return; }
  u.job.s = 'toStore'; u.job.store = s.id; const [ax, ay] = approach(s, u); goTo(u, ax, ay);
}
function findTree(b) {
  let best = -1, bd = 15;
  const cx = b.x + 0.5, cy = b.y + 0.5;
  for (let y = Math.max(0, b.y - 14); y < Math.min(G.H, b.y + 15); y++) for (let x = Math.max(0, b.x - 14); x < Math.min(G.W, b.x + 15); x++) {
    const k = idx(x, y); if (!G.map.tree[k] || G.map.struct[k] >= 0) continue;
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d < bd) { bd = d; best = k; }
  }
  return best >= 0 ? best : null;
}

// ---------------------------------------------------------------- the Danes
function rebuildFlow() {
  const targets = [];
  const aim = G.mode === 'endless' && G.raid?.state !== 'calm' && G.raid?.plan?.aim && G.bmap.get(G.raid.plan.aim); // a great building they're after, then the Hall
  const goals = G.scen?.daneGoal ? G.scen.daneGoal(G) : aim ? [aim] : G.buildings.filter(b => b.type === 'hall');
  for (const b of goals) for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) targets.push(idx(b.x + i, b.y + j));
  if (!targets.length) { G.flow = null; return; }
  G.flow = flowField(G.map, targets, costDane);
}
function daneStep(u, dt) {
  const d = U[u.kind];
  if (u.fleeing) { // run for the boats / the map edge and vanish
    if (!u.fleeTo) { const pts = [...G.map.entries, ...G.map.landing]; u.fleeTo = pts.reduce((a, b) => (Math.hypot(a[0] - u.x, a[1] - u.y) < Math.hypot(b[0] - u.x, b[1] - u.y) ? a : b), pts[0] || [0, 0]); u.path = pathFor(u, u.fleeTo[0], u.fleeTo[1]); }
    if (!moveAlong(u, dt * 1.3) || Math.hypot(u.x - u.fleeTo[0] - 0.5, u.y - u.fleeTo[1] - 0.5) < 1) { killQuiet(u); G.fx.push({ k: 'poof', x: u.x, y: u.y, t: 0, ttl: 1 }); }
    return;
  }
  if (u.post) return campDaneStep(u, dt);
  u.thinkT -= dt;
  let tgt = u.target ? G.umap.get(u.target) : null;
  if (tgt && tgt.dead) { tgt = null; u.target = null; }
  if (u.thinkT <= 0 && !d.ram) {
    u.thinkT = 0.4;
    const r = d.range > 1 ? d.range : 3.5;
    const n = nearestEnemy(u, r, d.range <= 1);
    if (n && (!tgt || D(u, n) < D(u, tgt) - 1)) { tgt = n; u.target = n.id; }
    if (tgt && D(u, tgt) > 9) { tgt = null; u.target = null; }
    if (tgt && d.range <= 1 && tgt.z > 0.5 && D(u, tgt) > 1.7) { tgt = null; u.target = null; }
  }
  if (tgt) {
    if (meleeOrShoot(u, tgt, dt)) return;
    // chase in a straight line if the ground allows, else keep advancing
    const dx = tgt.x - u.x, dy = tgt.y - u.y, dist = Math.hypot(dx, dy);
    const nx = u.x + dx / dist * 0.6, ny = u.y + dy / dist * 0.6;
    if (nx >= 0 && ny >= 0 && nx < G.W && ny < G.H && costDane(idx(nx | 0, ny | 0)) < 2) { u.path = [[tgt.x, tgt.y]]; moveAlong(u, dt); separate(u, dt); return; }
    u.target = null;
  }
  // smashing a building?
  if (u.tb) {
    const b = G.bmap.get(u.tb);
    if (!b) u.tb = null;
    else {
      const cx = Math.max(b.x, Math.min(b.x + b.w, u.x)), cy = Math.max(b.y, Math.min(b.y + b.h, u.y));
      if (Math.hypot(cx - u.x, cy - u.y) < 0.75) {
        face(u, cx - u.x, cy - u.y); u.path = [];
        if (u.cd <= 0) { u.cd = d.cd; setAnim(u, 'attack'); hitBuilding(u, b, d.ram ? d.dmg : (d.range > 1 ? d.dmg * 0.6 : d.dmg)); emit('smash', u, b); }
        else if (u.anim === 'attack' && u.at > 0.6) setAnim(u, 'idle');
        return;
      }
      u.path = [[cx, cy]]; moveAlong(u, dt); return;
    }
  }
  // follow the flow field toward the hall
  if (!G.flow) { setAnim(u, 'idle'); return; }
  const tx = Math.max(0, Math.min(G.W - 1, u.x | 0)), ty = Math.max(0, Math.min(G.H - 1, u.y | 0));
  if (!u.path.length) {
    let best = null, bd = G.flow[idx(tx, ty)];
    for (const [dx, dy] of DIRS) {
      const nx = tx + dx, ny = ty + dy; if (nx < 0 || ny < 0 || nx >= G.W || ny >= G.H) continue;
      const v = G.flow[idx(nx, ny)]; if (v < bd) { bd = v; best = [nx, ny]; }
    }
    if (!best) { const b = bAt(tx, ty); if (b && !b.dane) u.tb = b.id; setAnim(u, 'idle'); return; }
    const ob = bAt(best[0], best[1]);
    if (ob && !ob.dane && !(B[ob.type].walk && !B[ob.type].wall)) { u.tb = ob.id; return; }
    // plunder: sometimes stop to burn a building next to the path
    if (!d.ram && Math.random() < 0.02) {
      for (const [dx, dy] of DIRS) { const pb = bAt(tx + dx, ty + dy); if (pb && !pb.dane && !isDefense(pb) && pb.type !== 'campfire') { u.tb = pb.id; return; } }
    }
    u.path = [[best[0] + 0.3 + Math.random() * 0.4, best[1] + 0.3 + Math.random() * 0.4]];
  }
  moveAlong(u, dt); separate(u, dt);
}

// Danes defending their own camp (conquest): archers hold their spot and shoot over the wall; the rest wait at their post,
// then rush out of the gate at anyone who comes close (further once the camp is roused), and go back when it's clear.
function campDaneStep(u, dt) {
  const d = U[u.kind]; u.thinkT -= dt;
  let tgt = u.target ? G.umap.get(u.target) : null;
  if (tgt && (tgt.dead || tgt.side === 1)) { tgt = null; u.target = null; }
  const ranged = d.range > 1, roused = G.war && G.war.alert;
  if (u.thinkT <= 0) {
    u.thinkT = 0.5;
    const n = nearestEnemy(u, ranged ? d.range + 0.5 : roused ? 13 : 4.5); // once the horns blow, the whole garrison charges out together
    if (n && (!tgt || D(u, n) < D(u, tgt) - 1)) { tgt = n; u.target = n.id; }
    // don't chase too far from the camp
    if (tgt && Math.hypot(tgt.x - u.post[0], tgt.y - u.post[1]) > (ranged ? d.range + 2 : roused ? 17 : 7)) { tgt = null; u.target = null; }
    if (tgt && !ranged && D(u, tgt) > 1.2) u.path = pathFor(u, tgt.x, tgt.y);
    else if (!tgt && Math.hypot(u.x - u.post[0], u.y - u.post[1]) > 1.2 && !u.path.length) u.path = pathFor(u, u.post[0] | 0, u.post[1] | 0);
  }
  if (tgt && meleeOrShoot(u, tgt, dt)) return;
  if (tgt && ranged) { setAnim(u, 'idle'); return; }
  if (u.path.length) { moveAlong(u, dt); separate(u, dt); return; }
  if (u.anim !== 'attack' || u.at > 0.5) setAnim(u, 'idle');
}
function shipStep(s, dt) {
  s.t += dt;
  if (s.burn && s.state !== 'leave' && (s.hp -= 100 * dt) <= 0) { // burned by the keep's fire arrows: it sinks, and the Danes still aboard swim home
    const n = s.cargo.filter(k => k !== 'guthrum').length; s.cargo = s.cargo.filter(k => k === 'guthrum'); s.burn = false;
    for (let i = 0; i < 5; i++) G.fx.push({ k: 'splash', x: s.x + (Math.random() - 0.5) * 1.5, y: s.y + (Math.random() - 0.5) * 1.5, t: -i * 0.15, ttl: 0.6 });
    G.stats.sunk = (G.stats.sunk || 0) + 1;
    toast(`🔥 The Keep's fire arrows set a longship alight!${n ? ` ${n} soggy Danes swim home.` : ''}`, 'good', 6); emit('sunk', s);
    if (!s.cargo.length) { G.ships.splice(G.ships.indexOf(s), 1); return; } }
  if (s.state === 'row') {
    const p = s.path[s.pi]; if (!p) { s.state = 'unload'; s.t = 0; return; }
    const dx = p[0] - s.x, dy = p[1] - s.y, dist = Math.hypot(dx, dy), st = 2.2 * dt;
    if (dist < st) { s.x = p[0]; s.y = p[1]; s.pi++; } else { s.x += dx / dist * st; s.y += dy / dist * st; }
    const sx = dx - dy, sy = dx + dy; s.face = sy >= 0 ? 'se' : 'ne'; s.flip = sx < 0;
  } else if (s.state === 'unload') {
    if (s.cargo.length && s.t > 0.35) {
      s.t = 0; const k = s.cargo.shift();
      const u = spawnUnit(k, s.land[0] + 0.5 + (Math.random() - 0.5) * 0.6, s.land[1] + 0.5 + (Math.random() - 0.5) * 0.6);
      G.fx.push({ k: 'splash', x: u.x, y: u.y, t: 0, ttl: 0.6 });
    }
  } else if (s.state === 'leave') {
    const p = s.path[0]; const dx = p[0] - s.x, dy = p[1] - s.y, dist = Math.hypot(dx, dy);
    if (dist < 0.5) { G.ships.splice(G.ships.indexOf(s), 1); return; }
    s.x += dx / dist * 2.5 * dt; s.y += dy / dist * 2.5 * dt;
    const sx = dx - dy, sy = dx + dy; s.face = sy >= 0 ? 'se' : 'ne'; s.flip = sx < 0;
  }
}

function fxStep(dt) {
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i]; f.t += dt;
    if (f.k === 'spawn') { if (f.t >= 0) { spawnUnit(f.unit, f.x + (Math.random() - 0.5), f.y + (Math.random() - 0.5)); G.fx.splice(i, 1); } continue; }
    if (f.t > f.ttl) G.fx.splice(i, 1);
  }
}

// ---------------------------------------------------------------- save / load
export function snapshot() {
  const m = G.map;
  return JSON.stringify({
    v: 1, opt: { ...G.opt, map: undefined, setup: undefined, scen: undefined },
    mode: G.mode, burh: G.burh, time: G.time, month: G.month, monthT: G.monthT, year: G.year,
    alfredLeft: G.alfredBack ? Math.max(1, G.alfredBack - G.time) : 0, smithDefault: G.smithDefault, nextFeast: G.nextFeast, fameBest: G.fameBest, nextGift: G.nextGift,
    res: G.res, popularity: G.popularity, ration: G.ration, tax: G.tax, popLog: G.popLog, raid: G.raid, stats: G.stats, nextId: G.nextId, lv: G.lv, claim: G.claim, off: G.off, offCfg: G.offCfg,
    ter: Array.from(m.ter).join(''), tree: Array.from(m.tree).join(''), rock: Array.from(m.rock).join(''),
    buildings: G.buildings.map(b => ({ ...b, worker: null })),
    units: G.units.filter(u => !u.dead && u.side === 0 && u.role !== 'amb').map(u => u.levy ? { id: u.id, kind: 'peasant', x: u.x, y: u.y, hp: U.peasant.hp, role: 'idle' } : // the levy has gone home
      ({ id: u.id, kind: u.kind, x: u.x, y: u.y, hp: u.hp, role: u.role === 'worker' ? 'idle' : u.role, spy: u.spy ? 1 : undefined, xp: u.xp || undefined, wall: u.wall ? 1 : undefined })),
    heroes: Object.fromEntries(Object.entries(G.heroes || {}).map(([k, v]) => [k, { left: v.back ? Math.max(1, v.back - G.time) : 0 }])), upkeepLate: G.upkeepLate,
    ruins: G.ruins, ring: G.ring, ringOld: G.ringOld, turned: G.turned, oldEald: G.oldEald,
  });
}
export function restore(str) {
  const s = JSON.parse(str); if (s.v !== 1) return false;
  // saves from before land claims (a 56×56 endless map) grow in place: the old map sits in the middle of the new one
  const oldW = s.opt.W || 56, grow = s.mode === 'endless' && !s.opt.off && oldW === 56 ? LAND.off : 0;
  const opt = grow ? { ...s.opt, W: LAND.W, H: LAND.W, off: LAND.off, baseH: 56, center: undefined } : s.opt;
  newGame({ ...opt, noHall: true, peasants: 0, troops: {}, noAlfred: true });
  const m = G.map;
  for (let i = 0; i < s.ter.length; i++) { const x = i % oldW + grow, y = Math.floor(i / oldW) + grow, j = y * G.W + x;
    m.ter[j] = +s.ter[i]; m.tree[j] = +s.tree[i]; m.rock[j] = +s.rock[i]; }
  if (grow) { for (const b of s.buildings) { b.x += grow; b.y += grow; } for (const u of s.units) { u.x += grow; u.y += grow; } }
  Object.assign(G, { mode: s.mode, burh: s.burh, time: s.time, month: s.month, monthT: s.monthT, year: s.year, res: s.res,
    popularity: s.popularity, ration: s.ration, tax: s.tax, popLog: s.popLog || [], raid: s.raid, stats: s.stats, nextId: s.nextId });
  G.lv = s.lv || {}; if (s.claim) G.claim = s.claim; G.off = s.off || {}; G.offCfg = s.offCfg || { keep: 500, army: 20 };
  // Danes aren't saved, so a raid in progress comes back as a warning: same raid, next month (no free re-roll)
  if (G.raid.state === 'active') { G.raid.state = 'warned'; G.raid.nextMonth = G.month + 1; }
  if (s.smithDefault) G.smithDefault = s.smithDefault; G.nextFeast = s.nextFeast || 0; G.fameBest = s.fameBest || 0; G.nextGift = s.nextGift || 0; G.fameT = 0;
  for (const b of s.buildings) { const nb = { ...b, worker: null, crew: b.crew ? [] : undefined }; G.buildings.push(nb); G.bmap.set(nb.id, nb);
    for (let j = 0; j < nb.h; j++) for (let i = 0; i < nb.w; i++) m.struct[idx(nb.x + i, nb.y + j)] = nb.id; }
  for (const u of s.units) { const nu = spawnUnit(u.kind, u.x, u.y); G.umap.delete(nu.id); nu.id = u.id; G.umap.set(nu.id, nu); nu.role = u.role; nu.xp = u.xp || 0; applyRank(nu); nu.hp = Math.min(nu.maxhp, u.hp); nu.wall = !!u.wall && !!U[u.kind].wall;
    if (u.spy) nu.spy = { harmT: G.time + 40 + Math.random() * 40, lurkT: G.time + 15, glintT: G.time + 8, mark: 0 }; }
  G.ruins = s.ruins || []; G.ring = s.ring || null; G.ringOld = s.ringOld || null; G.turned = s.turned || 0; G.oldEald = !!s.oldEald;
  G.heroes = {}; for (const [k, v] of Object.entries(s.heroes || {})) G.heroes[k] = { back: v.left || !G.units.some(u => u.kind === k) ? G.time + (v.left || 5) : 0 };
  G.upkeepLate = s.upkeepLate || 0;
  if (s.mode === 'endless' && !G.units.some(u => u.kind === 'alfred')) G.alfredBack = G.time + (s.alfredLeft || 5); // he was mid lie-down
  recomputeWalls(); G.flowDirty = true; emit('terrain'); emit('new');
  return true;
}
