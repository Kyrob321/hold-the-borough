// Campaign scenarios from Alfred's life.
import { G, placeBuilding, spawnUnit, toast, gameOver, on, emit, troops, launchRaid, planRaid, bAt, killUnit } from './game.js';
import { T } from './map.js';
import { MONTH_SECS } from './data.js';
import { view } from './render.js';

const near = (u, x, y, r) => Math.hypot(u.x - x, u.y - y) < r;
const danesAlive = () => G.units.filter(u => u.side === 1 && !u.dead);

function ring(type, x0, y0, x1, y1, gates = [], towers = true) {
  for (let x = x0; x <= x1; x++) for (const y of [y0, y1]) put(x, y);
  for (let y = y0 + 1; y < y1; y++) for (const x of [x0, x1]) put(x, y);
  function put(x, y) {
    const g = gates.find(g => g[0] === x && g[1] === y);
    if (towers && ((x === x0 || x === x1) && (y === y0 || y === y1))) { placeBuilding('watchtower', x, y, true); return; }
    placeBuilding(g ? (type === 'stonewall' ? 'stonegate' : 'woodgate') : type, x, y, true);
  }
}
function clearArea(x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (x < 0 || y < 0 || x >= G.W || y >= G.H) continue; const i = y * G.W + x;
    G.map.tree[i] = 0; G.map.rock[i] = 0; if (G.map.ter[i] !== T.WATER && G.map.ter[i] !== T.SHORE) G.map.ter[i] = T.GRASS;
  }
}

export const SCENARIOS = [
  {
    id: 'chippenham', name: 'Twelfth Night, Chippenham 878', short: 'Escape!',
    blurb: "It's the Christmas feast. Everyone is full of goose and ale... and Guthrum's Danes burst in. Get King Alfred and at least 4 soldiers to the marshes in the west!",
    fact: 'This really happened: on Twelfth Night 878, Guthrum attacked Chippenham. Alfred escaped with a small band and hid in the Somerset marshes.',
    make() {
      return {
        mode: 'scenario', W: 44, H: 44, seed: 878, river: null, forest: 0.45, stone: 0.2, marsh: 0.35, center: [26, 22], clear: 8, entries: 3,
        res: { wood: 0, stone: 0, food: 50, spears: 0, bows: 0, silver: 0 }, peasants: 0, troops: { thegn: 2, spearman: 3, archer: 2 },
        noEconomy: true, firstRaid: 999, popularity: 80,
        setup(g) {
          const h = g.buildings[0];
          placeBuilding('house', h.x - 4, h.y + 3, true); placeBuilding('house', h.x + 5, h.y + 4, true); placeBuilding('alehouse', h.x + 1, h.y - 3, true);
          placeBuilding('church', h.x + 5, h.y - 2, true);
          for (let x = 0; x < 5; x++) for (let y = 16; y < 28; y++) { const i = y * g.W + x; g.map.ter[i] = T.MARSH; g.map.tree[i] = 0; g.map.rock[i] = 0; }
          g.escape = [1.5, 22];
          for (let i = 0; i < 6; i++) { const u = spawnUnit(i % 2 ? 'peasant' : 'peasant2', h.x + 1 + i * 0.5, h.y + h.h + 0.6); u.role = 'idle'; u.flee = true; }
        },
        scen: {
          raids: false, events: false, t0: 0, waves: 0, intro: true,
          banner: (g) => {
            const safe = troops().filter(u => u.kind !== 'alfred' && near(u, g.escape[0], g.escape[1], 4)).length;
            const al = troops().find(u => u.kind === 'alfred');
            return g.time < 12 ? `🍗 The Twelfth Night feast... <b>${Math.ceil(12 - g.time)}s</b> of peace left` :
              `🏃 Flee west to the marshes! Alfred: <b>${al && near(al, g.escape[0], g.escape[1], 4) ? 'safe' : 'not yet'}</b> · soldiers safe: <b>${safe}/4</b>`;
          },
          tick(g, dt) {
            view.night = 0.75;
            if ((this.ft = (this.ft || 0) - dt) <= 0) { this.ft = 1.5; g.flowDirty = true; } // the Danes keep sniffing out Alfred
            g.fx = g.fx.filter(f => f.k !== 'goal'); g.fx.push({ k: 'goal', x: g.escape[0], y: g.escape[1], t: 0, ttl: 1 });
            if (g.time > 12 && this.waves === 0) {
              this.waves = 1; toast("DANES! Guthrum has broken in! Get King Alfred to the marshes in the west!", 'danger', 8); emit('raid', 'warned');
              launchRaid({ list: ['guthrum', ...Array(9).fill('raider'), 'berserker', 'berserker'], src: 'land', entry: 0 });
              launchRaid({ list: Array(6).fill('raider'), src: 'land', entry: 1, quiet: true });
              for (const u of g.units) if (u.flee) { u.path = []; u.dest = null; u.role = 'scen'; }
            }
            if (g.time > 14 && !this.ambush) { // Guthrum sent riders round to cut off the road west
              this.ambush = true; toast('Ambush! Danes are blocking the road to the marshes! Fight through, or go round them.', 'danger', 7);
              const ax = g.escape[0] + 6, ay = g.escape[1];
              ['raider', 'raider', 'raider', 'raider', 'danearcher'].forEach((k, i) => g.fx.push({ k: 'spawn', unit: k, x: ax + (i % 3) * 0.8, y: ay - 2 + Math.floor(i / 3) * 3, t: -i * 0.2, ttl: 0 }));
            }
            if (this.waves && g.time > 12 + this.waves * 25 && this.waves < 6) { this.waves++; launchRaid({ list: [...Array(3 + this.waves).fill('raider'), 'danearcher'], src: 'land', entry: this.waves % 3 }); }
            // townsfolk run for the marsh by themselves
            for (const u of g.units) if (u.role === 'scen' && !u.dead && !u.path.length && !near(u, g.escape[0], g.escape[1], 3)) { u.path = [[g.escape[0] + Math.random() * 2, g.escape[1] + Math.random() * 4 - 2]]; }
            for (const u of g.units) if (u.role === 'scen' && !u.dead && u.path.length) { const [px, py] = u.path[0]; const d = Math.hypot(px - u.x, py - u.y); if (d < 0.1) u.path.shift(); else { u.x += (px - u.x) / d * 1.7 * dt; u.y += (py - u.y) / d * 1.7 * dt; u.anim = 'walk'; u.face = (px - u.x + py - u.y) >= 0 ? 'se' : 'ne'; u.flip = (px - u.x) - (py - u.y) < 0; } }
            const al = g.units.find(u => u.kind === 'alfred');
            if (!al || al.dead) return gameOver(false, 'King Alfred has fallen. Wessex is lost!');
            const safe = troops().filter(u => u.kind !== 'alfred' && near(u, g.escape[0], g.escape[1], 4)).length;
            if (near(al, g.escape[0], g.escape[1], 4) && safe >= 4) gameOver(true, 'Alfred escapes into the Somerset marshes! Guthrum is furious. "He was RIGHT THERE!"');
            if (g.time > 14 && troops().filter(u => u.kind !== 'alfred').length < 4 && !near(al, g.escape[0], g.escape[1], 4)) { /* still possible if Alfred alone? needs 4 soldiers */ }
            if (g.time > 14 && troops().filter(u => u.kind !== 'alfred').length < 4) gameOver(false, 'Too few soldiers left to guard the king. Try again!');
          },
          daneGoal: (g) => { const al = g.units.find(u => u.kind === 'alfred' && !u.dead); return al ? [{ x: al.x | 0, y: al.y | 0, w: 1, h: 1 }] : g.buildings.filter(b => b.type === 'hall'); },
        },
      };
    },
  },
  {
    id: 'athelney', name: 'Burnt Cakes at Athelney', short: 'Raise an army',
    blurb: "Alfred hides on a marshy island and gathers men to fight back. Raise 10 soldiers before a year is up (tip: a Market sells spears for silver). Oh, and the swineherd's wife has asked you to watch her cakes. Don't burn them!",
    fact: "The famous legend: Alfred, hiding at Athelney, was told to watch some cakes (a kind of bread) by the fire. He was so busy thinking about the Danes that he let them burn, and got a good telling-off.",
    make() {
      return {
        mode: 'scenario', W: 46, H: 46, seed: 1878, river: 0.5, forest: 0.55, stone: 0.45, marsh: 0.85, center: [23, 30], clear: 9, entries: 2,
        res: { wood: 45, stone: 5, food: 40, spears: 2, bows: 0, silver: 50 }, peasants: 6, troops: {}, firstRaid: 3, popularity: 60, month: 0,
        setup(g) {
          const h = g.buildings[0];
          placeBuilding('hearth', h.x + 4, h.y + 4, true);
          g.deadline = g.month + 12; g.cakes = { next: 25, on: false, t: 0, saved: 0, burnt: 0 };
          g.raid.greed = 0.6;
        },
        scen: {
          raids: true, events: true,
          banner: (g) => {
            const n = troops().filter(u => u.kind !== 'alfred').length;
            return `⚔ Raise the fyrd: <b>${n}/10</b> soldiers · <b>${Math.max(0, g.deadline - g.month)}</b> months left` + (g.cakes.on ? ` · <b style="color:#ff9b6a">🍰 THE CAKES ARE BURNING! Tap the hearth!</b>` : '');
          },
          tick(g, dt) {
            const c = g.cakes;
            if (!c.on && g.time > c.next) { c.on = true; c.t = 0; view.selB = null; toast("The swineherd's wife: \"Watch my cakes, you useless lump! Take them off the fire when they're done!\"", 'event', 6); }
            if (c.on) {
              c.t += dt;
              const hb = g.buildings.find(b => b.type === 'hearth');
              if (hb) { g.fx = g.fx.filter(f => f.k !== 'goal'); g.fx.push({ k: 'goal', x: hb.x + 0.5, y: hb.y + 0.5, t: 0, ttl: 1, hot: true }); }
              if (view.selB && hb && view.selB === hb.id) { c.on = false; c.saved++; c.next = g.time + 35 + Math.random() * 25; g.res.food += 6; g.popularity = Math.min(100, g.popularity + 1); toast('You saved the cakes! +6 bread. The swineherd\'s wife nods, almost impressed.', 'good', 5); view.selB = null; emit('select'); g.fx = g.fx.filter(f => f.k !== 'goal'); }
              else if (c.t > 14) { c.on = false; c.burnt++; c.next = g.time + 35 + Math.random() * 25; g.popularity = Math.max(0, g.popularity - 4); toast('You BURNT the cakes! "Call yourself a king?!" Everyone heard. -4 popularity.', 'danger', 6); g.fx = g.fx.filter(f => f.k !== 'goal'); }
            }
            if (troops().filter(u => u.kind !== 'alfred').length >= 10) gameOver(true, `The fyrd gathers at Egbert's Stone! Alfred marches to Edington to beat Guthrum. (Cakes saved: ${c.saved}, burnt: ${c.burnt}.)`);
          },
          monthTick(g) { if (g.month >= g.deadline) gameOver(false, 'A year has passed and the fyrd is too small. Guthrum tightens his grip on Wessex.'); },
        },
      };
    },
  },
  {
    id: 'rochester', name: 'The Siege of Rochester, 885', short: 'Hold the walls',
    blurb: "A Danish army has built a camp outside Rochester and wants in. Hold the walled burh until King Alfred arrives with a relief army in 8 months.",
    fact: 'In 885 the Danes besieged Rochester. The townsfolk held out until Alfred came, and the Danes ran for their ships so fast they left their horses behind.',
    make() {
      return {
        mode: 'scenario', W: 52, H: 52, seed: 885, river: 0.16, forest: 0.45, stone: 0.5, marsh: 0.2, center: [26, 30], clear: 11, entries: 3,
        res: { wood: 60, stone: 50, food: 160, barley: 10, ale: 10, spears: 6, bows: 6, swords: 1, silver: 90 }, peasants: 14, troops: { spearman: 6, archer: 6, thegn: 2 },
        noAlfred: true, firstRaid: 999, popularity: 70, month: 3, year: 885,
        setup(g) {
          const h = g.buildings[0]; const cx = h.x + 2, cy = h.y + 1;
          clearArea(cx - 11, cy - 10, cx + 11, cy + 11);
          ring('stonewall', cx - 9, cy - 8, cx + 9, cy + 9, [[cx, cy + 9], [cx + 9, cy], [cx - 9, cy]]);
          placeBuilding('house', cx - 6, cy - 6, true); placeBuilding('house', cx + 4, cy - 6, true); placeBuilding('house', cx - 6, cy + 4, true);
          placeBuilding('wheatfarm', cx + 4, cy + 4, true); placeBuilding('wheatfarm', cx - 7, cy - 2, true);
          placeBuilding('alehouse', cx + 6, cy - 3, true); placeBuilding('barleyfarm', cx + 2, cy + 5, true); placeBuilding('woodcutter', cx - 3, cy + 6, true);
          placeBuilding('muster', cx - 4, cy + 4, true);
          // Danish siege camp to the south-east
          g.camp = [cx + 15, cy + 12];
          for (let i = 0; i < 7; i++) { const x = g.camp[0] + (i % 4) * 2 - 3, y = g.camp[1] + Math.floor(i / 4) * 2 - 1; clearArea(x, y, x, y); if (x < g.W && y < g.H) placeBuilding('danetent', x, y, true); }
          g.reliefMonth = g.month + 8; g.relief = false;
          // put the archers on the walls to start
          let k = 0; for (const u of g.units) if (u.kind === 'archer') { const spots = [[cx - 1, cy + 9], [cx + 1, cy + 9], [cx + 9, cy - 1], [cx + 9, cy + 1], [cx - 9, cy - 1], [cx - 9, cy + 1]]; const s = spots[k++ % spots.length]; u.x = s[0] + 0.5; u.y = s[1] + 0.5; u.guard = [u.x, u.y]; }
        },
        scen: {
          raids: false, events: true,
          banner: (g) => g.relief ? '🎺 <b>King Alfred is here!</b> Drive the Danes into the river!' : `🏰 Hold Rochester! Alfred arrives in <b>${Math.max(0, g.reliefMonth - g.month)}</b> months · Danes in sight: <b>${danesAlive().length}</b>`,
          tick(g, dt) {
            if (g.relief && g.time > g.reliefT + 5) {
              for (const u of danesAlive()) if (!u.fleeing) { u.fleeing = true; }
              if (!danesAlive().length || g.time > g.reliefT + 50) gameOver(true, 'The Danes flee to their ships, leaving their horses behind! Rochester is saved, and Alfred takes London next year.');
            }
          },
          monthTick(g) {
            const m = g.reliefMonth - g.month;
            if (m <= 0 && !g.relief) {
              g.relief = true; g.reliefT = g.time;
              const e = g.map.entries[0] || [2, g.H / 2]; spawnUnit('alfred', e[0] + 0.5, e[1] + 0.5);
              for (let i = 0; i < 6; i++) spawnUnit('thegn', e[0] + 0.5 + (i % 3) * 0.6, e[1] + 1 + Math.floor(i / 3) * 0.6);
              for (let i = 0; i < 8; i++) spawnUnit('spearman', e[0] + 1.5 + (i % 4) * 0.5, e[1] + 2 + Math.floor(i / 4) * 0.6);
              toast("Horns in the west! KING ALFRED has come with the fyrd of Wessex!", 'good', 8); emit('raid', 'won');
              for (const u of troops()) if (u.kind === 'thegn' || u.kind === 'alfred' || u.kind === 'spearman') { const t = { x: g.camp[0], y: g.camp[1] }; if (Math.hypot(u.x - (g.map.entries[0] || [0, 0])[0], u.y - (g.map.entries[0] || [0, 0])[1]) < 4) { u.target = null; u.state = 'move'; u.path = [[t.x, t.y]]; u.guard = [t.x, t.y]; u.ordered = false; } }
              return;
            }
            if (g.relief) return;
            const wave = 8 - m; // 1..7
            const list = [...Array(2 + Math.ceil(wave * 0.75)).fill('raider')]; // eased a little once walls really block (my pick)
            for (let i = 0; i < Math.floor(wave / 2); i++) list.push('danearcher');
            if (wave >= 4) list.push('berserker');
            if (wave >= 6) list.push('berserker');
            if (wave >= 3) list.push('ram');
            if (wave === 6) list.push('guthrum');
            g.raid.state = 'active'; g.raid.startT = g.time;
            list.forEach((k, i) => g.fx.push({ k: 'spawn', unit: k, x: g.camp[0] + (Math.random() - 0.5) * 4, y: g.camp[1] + (Math.random() - 0.5) * 3, t: -i * 0.5, ttl: 0 }));
            if (wave % 3 === 0 && g.map.landing.length) launchRaid({ list: ['raider', 'raider', 'raider', 'berserker', 'danearcher'], src: 'river', entry: 0 });
            toast(`Assault ${wave}! The Danes charge out of their camp${wave >= 3 ? ' with a battering ram' : ''}!`, 'danger', 6); emit('raid', 'warned');
          },
        },
      };
    },
  },
];
