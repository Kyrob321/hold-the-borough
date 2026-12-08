// Conquest (Phase G): march soldiers from one of your burhs against a Danish camp on the region map.
// The battle is its own game mode ('conquest'). The soldiers really leave the burh's save; the survivors go back to it.
// Win: the camp becomes a burh site you can found, and its loot goes to the kingdom treasury.
import { G, placeBuilding, spawnUnit, toast, gameOver, troops } from './game.js';
import { genMap, T } from './map.js';
import { U } from './data.js';
import { K, store, save, fresh, burhById, campPower, campLoot } from './kingdom.js';

export const RAM_COST = { wood: 80, silver: 40 };
const KINDS = ['spearman', 'archer', 'thegn', 'hearth', 'rider'];
const readSave = (id) => { const raw = store.get('htb-save-' + id, null); if (!raw) return null; try { return JSON.parse(raw); } catch (e) { return null; } };
const writeSave = (id, s) => store.set('htb-save-' + id, JSON.stringify(s));

// soldiers (and goods for a ram) waiting in a burh's save
export function armyOf(id) {
  const s = readSave(id); if (!s) return null;
  const n = {}; for (const u of s.units) if (u.role === 'troop' && KINDS.includes(u.kind)) n[u.kind] = (n[u.kind] || 0) + 1;
  return { n, total: Object.values(n).reduce((a, b) => a + b, 0), ram: (s.res.wood || 0) >= RAM_COST.wood && (s.res.silver || 0) >= RAM_COST.silver };
}
// burhs that could send an army (open, saved, with soldiers)
export function armySources(except) {
  const n = fresh(); return n.open.filter(id => id !== except).map(id => ({ id, b: burhById(id), a: armyOf(id) })).filter(x => x.b && x.a && x.a.total > 0);
}

// take the soldiers out of the burh's save and remember the march (so nobody is lost if the game is closed mid-battle)
export function takeArmy(campId, fromId, picks, ram) {
  if (fresh().march) return { ok: false, why: 'An army is already out on the march (another tab?).' };
  const s = readSave(fromId); if (!s) return { ok: false, why: 'That burh has no saved town.' };
  const taken = [];
  for (const k of KINDS) {
    const want = picks[k] || 0; if (!want) continue;
    const mine = s.units.filter(u => u.role === 'troop' && u.kind === k).sort((a, b) => b.hp - a.hp).slice(0, want); // the fittest go
    for (const u of mine) { taken.push({ kind: u.kind, hp: u.hp, xp: u.xp || 0 }); s.units.splice(s.units.indexOf(u), 1); }
  }
  if (!taken.length) return { ok: false, why: 'Pick at least one soldier.' };
  if (ram) { if ((s.res.wood || 0) < RAM_COST.wood || (s.res.silver || 0) < RAM_COST.silver) return { ok: false, why: 'Not enough wood and silver there for a ram.' };
    s.res.wood -= RAM_COST.wood; s.res.silver -= RAM_COST.silver; }
  const n = fresh(); if (n.march) return { ok: false, why: 'An army is already out on the march (another tab?).' };
  n.march = { id: Date.now(), camp: campId, from: fromId, units: taken, alive: taken, ram: !!ram, lv: s.lv || {} };
  if (!save()) return { ok: false, why: "Couldn't save (storage full?)." };
  if (!writeSave(fromId, s)) { n.march = null; save(); return { ok: false, why: "Couldn't save (storage full?)." }; }
  return { ok: true, march: n.march };
}

// survivors walk home to their burh, as hurt as they were (they heal at home like anyone else). Returns -1 if the save failed.
function sendHome(fromId, list) {
  if (!list.length) return 0; const s = readSave(fromId); if (!s) return 0;
  const ms = s.buildings.find(b => b.type === 'muster'), hall = s.buildings.find(b => b.type === 'hall');
  const at = ms ? [ms.x + 1, ms.y + 1] : hall ? [hall.x + 1, hall.y + hall.h + 1] : [s.opt.W / 2, s.opt.H / 2];
  list.forEach((u, i) => s.units.push({ id: s.nextId++, kind: u.kind, x: at[0] + (i % 3) * 0.5, y: at[1] + Math.floor(i / 3) % 3 * 0.5, hp: Math.max(1, Math.round(u.hp ?? U[u.kind].hp)), role: 'troop', xp: u.xp || undefined }));
  return writeSave(fromId, s) === false ? -1 : list.length;
}
const alive = () => troops().filter(u => !U[u.kind].ram && KINDS.includes(u.kind)).map(u => ({ kind: u.kind, hp: u.hp, xp: u.xp || 0 }));
// keep the list of the living up to date, so closing the game mid-battle doesn't bring the dead back
// (re-read the kingdom first, and only write if this battle's march is still the one out: another tab may have moved on)
const mine = (n) => n.march && G.war && n.march.id === G.war.march;
export function noteAlive() { if (G.mode !== 'conquest' || G.over || !G.war) return; const n = fresh(); if (!mine(n)) return; n.march.alive = alive(); n.march.seen = Date.now(); save(); }

// the battle is over (won, lost or retreat): send the living home, pay the loot, open the new burh site
export function finishConquest(win) {
  const n = fresh(); if (!mine(n)) return null; const m = n.march;
  const camp = burhById(m.camp); const live = alive();
  const home = sendHome(m.from, live); if (home < 0) return { camp, home: 0, lost: 0, loot: 0, from: burhById(m.from), failed: true }; // keep the march: they come home next time
  let loot = 0;
  if (win) { loot = campLoot(camp); n.treasury += loot; n.won[camp.id] = true; if (!n.open.includes(camp.id)) n.open.push(camp.id); }
  n.march = null; save();
  return { camp, home, lost: m.units.length - live.length, loot, from: burhById(m.from) };
}
// opened the game and a march was still out (closed mid-battle): the living come home, the camp is still Danish
export function returnLostMarch() {
  const n = fresh(); const m = n.march; if (!m) return null;
  if (Date.now() - (m.seen || 0) < 10000 && Date.now() >= (m.seen || 0)) return null; // the battle is still going in another tab
  const home = sendHome(m.from, m.alive || m.units); if (home < 0) return null; n.march = null; save();
  return { home, from: burhById(m.from), camp: burhById(m.camp) };
}

// ---------------------------------------------------------------- the battlefield
const W = 48, H = 48;
function clearArea(x0, y0, x1, y1, road) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (x < 0 || y < 0 || x >= G.W || y >= G.H) continue; const i = y * G.W + x;
    G.map.tree[i] = 0; G.map.rock[i] = 0; if (G.map.ter[i] !== T.WATER) G.map.ter[i] = road ? T.ROAD : T.GRASS;
  }
}
export function conquestGame(camp, march) {
  const cx = 24, cy = 15, r = 5 + camp.str;
  const map = genMap({ W, H, seed: camp.seed, river: null, forest: camp.forest, stone: camp.stone, marsh: 0.12, center: [cx, cy], clear: r + 3, entries: 2 });
  const home = [cx, H - 7];
  return {
    mode: 'conquest', map, W, H, seed: camp.seed, noHall: true, noAlfred: true, peasants: 0, troops: {}, noEconomy: true, firstRaid: 9999,
    lv: march.lv || {}, month: 4, year: camp.year, res: { wood: 0, stone: 0, food: 0, barley: 0, ale: 0, spears: 0, bows: 0, swords: 0, silver: 0 }, popularity: 60,
    setup(g) {
      clearArea(cx - r - 2, cy - r - 2, cx + r + 2, cy + r + 2);
      clearArea(home[0] - 5, home[1] - 3, home[0] + 5, home[1] + 3);
      clearArea(cx - 1, cy + r + 1, cx + 1, home[1] - 3, true); // the track from your camp to the Danish gate
      // the palisade, gates and towers (all Danish: your men can't climb them, they have to break them)
      const gates = [[cx, cy + r]]; if (camp.str >= 2) gates.push([cx + r, cy]); if (camp.str >= 3) gates.push([cx - r, cy]);
      const towers = []; if (camp.str >= 2) towers.push([cx - r, cy - r], [cx + r, cy - r], [cx - r, cy + r], [cx + r, cy + r]); if (camp.str >= 3) towers.push([cx - 2, cy + r], [cx + 2, cy + r]);
      const put = (x, y) => { const t = gates.some(p => p[0] === x && p[1] === y) ? 'woodgate' : towers.some(p => p[0] === x && p[1] === y) ? 'watchtower' : 'palisade';
        const res = placeBuilding(t, x, y, true); if (res.ok) res.b.dane = true; };
      for (let x = cx - r; x <= cx + r; x++) { put(x, cy - r); put(x, cy + r); }
      for (let y = cy - r + 1; y < cy + r; y++) { put(cx - r, y); put(cx + r, y); }
      placeBuilding('jarlhall', cx - 2, cy - 2, true);
      const hall = g.buildings.find(b => b.type === 'jarlhall'); hall.hp = hall.maxhp = Math.round(hall.maxhp * (0.7 + 0.3 * camp.str));
      // tents round the longhouse, leaving the lane from the south gate clear
      const spots = [];
      for (let y = cy - r + 2; y <= cy + r - 2; y += 2) for (let x = cx - r + 2; x <= cx + r - 2; x += 3) {
        if (x >= cx - 3 && x <= cx + 2 && y >= cy - 3 && y <= cy + 1) continue; if (Math.abs(x - cx) <= 1 && y > cy) continue; spots.push([x, y]); }
      let tents = 0; const want = 4 + 2 * camp.str;
      for (let i = 0; i < spots.length && tents < want; i++) { const [x, y] = spots[(i * 7) % spots.length]; if (g.map.struct[y * W + x] < 0 && placeBuilding('danetent', x, y, true).ok) tents++; }
      // the garrison
      const total = Math.round(campPower(camp)); const list = ['jarl'];
      for (let i = 1; i < total; i++) list.push(i % 4 === 1 ? 'danearcher' : camp.str >= 2 && i % 6 === 3 ? 'berserker' : 'raider');
      let ai = 0, mi = 0;
      for (const k of list) {
        let p;
        if (k === 'jarl') p = [cx + 0.5, cy + 1.5];
        else if (k === 'danearcher') { const side = ai++; const along = (side >> 1) * 2 - r + 2; p = side % 2 ? [cx + r - 1.5, cy + Math.min(r - 2, along) + 0.5] : [cx + Math.max(-r + 2, Math.min(r - 2, along)) + 0.5, cy + r - 1.5]; }
        else { const a = (mi++ / Math.max(1, list.length - ai)) * Math.PI * 2; p = [cx + 0.5 + Math.cos(a) * (r - 3), cy + 0.5 + Math.sin(a) * (r - 3)]; }
        if (g.map.struct[(p[1] | 0) * W + (p[0] | 0)] >= 0) p = [cx + 0.5, cy + 2.5]; // don't stand inside a tent
        const u = spawnUnit(k, p[0], p[1]); u.post = p;
        if (k === 'jarl') { u.hp = u.maxhp = Math.round(u.maxhp * (0.7 + 0.3 * camp.str)); }
      }
      // your army arrives at the south edge
      march.units.forEach((m, i) => { const u = spawnUnit(m.kind, home[0] - 2.5 + (i % 6), home[1] - 1 + Math.floor(i / 6) * 0.8, { xp: m.xp || 0 }); u.hp = Math.max(1, Math.min(u.maxhp, m.hp)); u.guard = [u.x, u.y]; });
      if (march.ram) { const u = spawnUnit('sram', home[0] + 0.5, home[1] + 2.5); u.guard = [u.x, u.y]; }
      g.war = { march: march.id, camp, home: [home[0] + 0.5, home[1] + 0.5], center: [cx + 0.5, cy + 0.5], r, start: list.length, alert: false, broke: false };
    },
    scen: {
      raids: false, events: false,
      banner: (g) => { const w = g.war; const left = g.units.filter(u => u.side === 1 && !u.dead && !u.fleeing).length;
        return `⚔ <b>${w.camp.name}</b> · Danes left: <b>${left}</b> · ${g.buildings.some(b => b.type === 'jarlhall') ? "Jarl's longhouse: <b>standing</b>" : "Longhouse: <b>🔥 burned</b>"} · Your men: <b>${troops().filter(u => !U[u.kind].ram).length}</b>`; },
      tick(g) {
        const w = g.war; if (!w) return;
        if (!w.alert && troops().some(u => Math.hypot(u.x - w.center[0], u.y - w.center[1]) < w.r + 4)) { w.alert = true; toast('Horns in the camp! The Danes have seen you coming.', 'danger', 5); }
        if (!w.broke && !g.buildings.some(b => b.type === 'jarlhall')) {
          w.broke = true; w.alert = true;
          const ds = g.units.filter(u => u.side === 1 && !u.dead && u.kind !== 'jarl'); let fled = 0;
          for (const u of ds) if (Math.random() < 0.4) { u.fleeing = true; fled++; }
          toast(`The jarl's longhouse burns! ${fled ? fled + ' Danes lose heart and run for it.' : 'The Danes fight on.'}`, 'good', 7);
        }
        const left = g.units.filter(u => u.side === 1 && !u.dead && !u.fleeing).length;
        if (w.broke && !left) gameOver(true, `${w.camp.name} is yours! The Danish camp is broken.`);
        else if (!troops().some(u => !U[u.kind].ram)) gameOver(false, `Your army has fallen at ${w.camp.name}. The Danes still hold the camp.`);
      },
    },
  };
}
