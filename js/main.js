// Hold the Borough: boot, screens, loop, saves.
import { loadAtlas, thumb } from './assets.js';
import { G, newGame, step, on, toast, snapshot, restore, troops, emit, placeBuilding, peasants, lvOf, lrank } from './game.js';
import { skill as gskill } from './leaders.js';
import { RAIDS_TO_UNLOCK, FACTS, LAND, fmt, ladderMult } from './data.js';
import { K, load, save, store, reign, burhById, accrue, recordTribute, syncTribute, tributeRate, reignDone, renownGain, passCrown, renownMult } from './kingdom.js';
import { initRender, render, resize, centerOn, clampCam, cam, view, invalidateTerrain } from './render.js';
import { initInput, inputTick, setTool } from './input.js';
import { initUI, updateUI, hooks, h, $, openModal, openModalWith, closeModal, factCard, soundToggles, setSpeed, buildCards } from './ui.js';
import { unlockAudio, sfx, setMood } from './audio.js';
import { openHowTo, startGuide, guideTick, stop as stopGuide, lessonTick, stopLesson, lessonsMenu } from './tutorial.js';
import { SCENARIOS } from './scenarios.js';

const VERSION = '2.2';
const net = () => K.n || load();   // the kingdom (kingdom.js): held burhs, treasury, learning, reign
const saveNet = () => save();

// ---------------------------------------------------------------- boot
async function boot() {
  const cv = $('view'); initRender(cv); initInput(cv);
  window.addEventListener('resize', () => { resize(); });
  let p = 0; const iv = setInterval(() => { p = Math.min(90, p + 7); $('loadBar').style.width = p + '%'; }, 120);
  try { await loadAtlas('assets/'); } catch (e) { $('loadText').textContent = 'Could not load the pictures. Check your connection and reload.'; clearInterval(iv); return; }
  clearInterval(iv); $('loadBar').style.width = '100%';
  initUI();
  hooks.menu = openMenu; hooks.save = () => saveGame(); hooks.help = () => openHowTo();
  wireEvents();
  load(); syncTribute(); // burhs held before the treasury existed start paying
  const away = accrue(null); save();
  if (away >= 1) setTimeout(() => toast(`While you were away, your burhs sent ${fmt(away)} silver to the kingdom treasury.`, 'gold', 8), 1200);
  document.addEventListener('pointerdown', unlockAudio, { once: false });
  setTimeout(() => { $('loading').hidden = true; }, 200);
  attract();
  showTitle();
  requestAnimationFrame(loop);
}

// a gentle background town for the title screen
function attract() {
  newGame({ mode: 'attract', seed: 3, W: 40, H: 40, river: 0.22, peasants: 8, troops: { spearman: 4, archer: 2 }, firstRaid: 999 });
  const h0 = G.buildings[0];
  const tryB = (t, x, y) => placeBuilding(t, x, y, true);
  tryB('house', h0.x - 4, h0.y + 4); tryB('house', h0.x + 6, h0.y + 4); tryB('woodcutter', h0.x - 6, h0.y - 2); tryB('wheatfarm', h0.x + 6, h0.y - 4);
  centerOn(h0.x + 2, h0.y + 2); cam.z = 1.1; G.res.wood = 999;
  G.attract = true;
}

let last = performance.now(), saveT = 0, trT = 0;
function loop(now) {
  requestAnimationFrame(loop); // schedule first so one bad frame can't freeze the game
  try {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (G.attract) { cam.x += dt * 8; G.speed = 1; step(dt); }
  else { inputTick(dt); step(dt); guideTick(); lessonTick(); }
  render(now / 1000);
  if (!G.attract) updateUI(dt);
  if (!G.attract && G.mode === 'endless' && (trT += dt) > 5) { trT = 0; accrue(G.burh); }
  if (!G.attract && G.mode === 'endless' && !G.over && (saveT += dt) > 20) { saveT = 0; if (!saveGame() && !saveWarned) { saveWarned = true; toast("Couldn't save your burh (private browsing or storage full?). Progress may be lost.", 'warn', 8); } }
  } catch (err) { console.error(err); }
}
let saveWarned = false;

// ---------------------------------------------------------------- screens
function screen(...kids) { const s = $('screen'); s.innerHTML = ''; s.append(...kids); s.hidden = false; $('hud').hidden = true; }
function hideScreen() { $('screen').hidden = true; $('hud').hidden = false; }

function showTitle() {
  setMood('calm'); view.night = 0;
  const n = net(); const lastSave = n.last && store.get('htb-save-' + n.last, null); const rg = reign();
  screen(h('div', { class: 'title' },
    h('h1', {}, 'Hold the', h('br'), 'Borough'),
    h('div', { class: 'sub' }, n.reign ? `${rg.king} (${rg.years}) rules now. The Danes still want your land, your silver and your ale.` : 'Wessex, 878. The Danes want your land, your silver and your ale. Build a burh, feed your folk, and hold the walls!'),
    h('div', { class: 'menu' },
      lastSave ? h('button', { class: 'btn gold', onclick: () => { sfx('click'); startEndless(n.last, false); } }, `Continue: ${burhById(n.last)?.name}`) : null,
      h('button', { class: 'btn' + (lastSave ? '' : ' gold'), onclick: () => { sfx('click'); showNetwork(); } }, `🏰 Endless: ${rg.region.title}`),
      h('button', { class: 'btn', onclick: () => { sfx('click'); showCampaign(); } }, '📜 Campaign: Alfred\'s War'),
      h('button', { class: 'btn', onclick: () => { sfx('click'); openHowTo(); } }, '❓ How to play'),
      soundToggles()),
    h('div', { class: 'foot' }, '3D models by Kenney (CC0), dressed up and rendered in Blender. Music and sounds made in code. v' + VERSION)));
}

function showNetwork() {
  const n = net(); const rg = reign(); const BURHS = rg.burhs;
  let selId = BURHS.some(b => b.id === n.last) ? n.last : BURHS[0].id;
  const draw = () => {
    accrue(null); save();
    const b = BURHS.find(x => x.id === selId); const held = n.held[selId]; const open = n.open.includes(selId);
    const hasSave = !!store.get('htb-save-' + selId, null);
    screen(h('div', { class: 'panel' },
      h('h2', {}, rg.region.title),
      h('p', { class: 'reign' }, `👑 ${rg.king} (${rg.years})` + (n.renown ? ` · Renown ${n.renown} (everything ×${renownMult().toFixed(1)})` : '') + ` · Treasury ${fmt(n.treasury)} silver (+${fmt(tributeRate(null))}/min) · Learning ${fmt(n.learn)}`),
      h('p', {}, `${rg.region.blurb} Hold ${RAIDS_TO_UNLOCK} raids at a burh to open the next site. Every burh you hold sends tribute to the treasury, even while the game is closed.`),
      reignDone() ? h('div', { class: 'crown' }, h('b', {}, 'Every burh here is held!'),
        h('p', {}, `Pass the crown to the next ruler: you gain ${renownGain()} Renown (each point adds 10% to everything your burhs make and their taxes, for ever), keep your learning, treasury and tribute, and push into new land. The Danes get greedier too.`),
        h('button', { class: 'btn gold', onclick: () => crownScreen() }, '👑 Pass the crown')) : null,
      h('div', { class: 'wessex' }, regionSvg(rg),
        ...BURHS.map(x => h('button', { class: 'burh ' + (n.held[x.id]?.done ? 'held' : n.open.includes(x.id) ? 'open' : 'locked') + (x.id === selId ? ' sel' : ''), style: `left:${x.x * 100}%;top:${x.y * 100}%`,
          onclick: () => { selId = x.id; sfx('click'); draw(); } }, h('div', { class: 'dot' }, n.held[x.id]?.done ? '✓' : n.open.includes(x.id) ? '★' : '🔒'), h('span', {}, x.name)))),
      h('h3', {}, b.name + (held ? ` (raids held: ${held.raids || 0})` : '')),
      h('p', {}, b.fact),
      h('div', { class: 'opts' },
        open && hasSave ? h('button', { class: 'btn gold', onclick: () => { sfx('click'); startEndless(selId, false); } }, 'Continue') : null,
        open ? h('button', { class: 'btn' + (hasSave ? '' : ' gold'), onclick: () => { if (hasSave && !confirm('Start this burh again from scratch? Your saved town here will be lost.')) return; sfx('click'); startEndless(selId, true); } }, hasSave ? 'Start over' : 'Found this burh') :
          h('span', {}, `🔒 Hold ${RAIDS_TO_UNLOCK} raids at an open burh to unlock the next one.`),
        h('button', { class: 'btn ghost', onclick: () => { sfx('click'); showTitle(); } }, '◀ Back'))));
  };
  draw();
}
function crownScreen() {
  const n = net(); const old = reign();
  if (!confirm(`Pass the crown? Your ${old.region.title.replace(/^The /, '')} games end (they keep paying tribute), and ${reignInfoNext().king} starts afresh in new land with +${renownGain()} Renown.`)) return;
  const r = passCrown(); if (r.failed) { toast("Couldn't save (storage full?). Nothing was changed.", 'warn', 6); return; } sfx('victory');
  screen(h('div', { class: 'panel' }, h('h2', {}, '👑 The crown passes'),
    h('p', {}, `${old.king} is laid to rest. Long live ${r.next.king}!`),
    h('p', {}, `+${r.gain} Renown. Total ${n.renown}: everything your burhs make is now ×${renownMult().toFixed(1)}.`),
    h('div', { class: 'fact' }, '📜 ', r.next.region.blurb),
    h('div', { class: 'opts', style: 'margin-top:12px' }, h('button', { class: 'btn gold', onclick: () => { sfx('click'); showNetwork(); } }, `To ${r.next.region.title}`))));
}
function reignInfoNext() { const n = net(); n.reign++; const r = reign(); n.reign--; return r; }
function regionSvg(rg) {
  if (rg.region.id === 'wessex') return wessexSvg();
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 160 100'); s.setAttribute('preserveAspectRatio', 'none');
  const shapes = {
    east: `<rect width="160" height="100" fill="#b9c48e"/><path d="M150,40 C140,55 146,70 160,78 L160,100 L130,100 C140,90 136,80 150,70Z" fill="#8fb3c9"/><path d="M40,0 C50,30 70,50 90,60 C110,70 120,90 140,100" stroke="#6f97b0" stroke-width="2.2" fill="none"/><path d="M0,60 C30,62 60,70 90,64" stroke="#6f97b0" stroke-width="1.6" fill="none"/>`,
    mercia: `<rect width="160" height="100" fill="#b9c48e"/><path d="M0,0 L20,0 C18,30 10,60 0,80Z" fill="#c9b98e" opacity=".7"/><path d="M30,100 C40,70 34,40 50,20 C60,8 70,4 72,0" stroke="#6f97b0" stroke-width="2.4" fill="none"/><path d="M40,0 C60,10 80,8 100,14" stroke="#6f97b0" stroke-width="1.6" fill="none"/><text x="4" y="40" font-size="5" fill="#5a3a22" font-family="serif" font-style="italic">Wales</text>`,
    danelaw: `<rect width="160" height="100" fill="#c9c08e"/><path d="M130,0 L160,0 L160,100 L150,100 C140,70 150,40 130,0Z" fill="#8fb3c9"/><path d="M60,100 C70,80 66,60 80,40 C90,26 110,22 130,10" stroke="#6f97b0" stroke-width="2.4" fill="none"/><path d="M20,40 C40,30 60,32 80,40" stroke="#6f97b0" stroke-width="1.6" fill="none"/><text x="134" y="50" font-size="4" fill="#335" font-family="serif" font-style="italic">North Sea</text>`,
  };
  s.innerHTML = (shapes[rg.region.id] || shapes.east) + `<text x="58" y="94" font-size="7" fill="#5a3a22" font-family="serif" opacity=".6">${rg.region.land}</text>` + (rg.round ? `<text x="4" y="8" font-size="5" fill="#5a3a22" font-family="serif">Round ${rg.round + 1}</text>` : '');
  return s;
}
function wessexSvg() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 160 100'); s.setAttribute('preserveAspectRatio', 'none');
  s.innerHTML = `<rect width="160" height="100" fill="#8fb3c9"/>
  <path d="M0,40 C10,35 18,52 30,60 C40,66 52,70 64,76 C76,82 90,80 104,84 C118,88 132,82 146,78 L160,74 L160,0 L0,0 Z" fill="#b9c48e"/>
  <path d="M0,40 C8,46 12,58 20,66 C26,72 22,82 30,90 L40,100 L0,100Z" fill="#8fb3c9"/>
  <path d="M98,0 C100,10 108,16 118,20 C128,24 136,22 160,26" stroke="#6f97b0" stroke-width="2.2" fill="none"/>
  <path d="M120,0 L160,0 L160,30 C140,24 128,14 120,0Z" fill="#c9b98e" opacity=".55"/>
  <text x="138" y="12" font-size="5" fill="#5a3a22" font-family="serif" font-style="italic">Danelaw</text>
  <text x="58" y="46" font-size="7" fill="#5a3a22" font-family="serif" opacity=".6">WESSEX</text>
  <text x="70" y="96" font-size="4" fill="#335" font-family="serif" font-style="italic">the English Channel</text>`;
  return s;
}

function showCampaign() {
  const n = net();
  screen(h('div', { class: 'panel' },
    h('h2', {}, "Alfred's War"),
    h('p', {}, 'Three adventures from the life of King Alfred. Play them in any order.'),
    h('div', { class: 'scen' }, ...SCENARIOS.map((s, i) => h('button', { class: 'scard', onclick: () => { sfx('click'); briefing(s); } },
      thumb(['u_alfred_se_idle0', 'b_hearth', 'b_stonetower'][i], 64, 2),
      h('div', {}, h('h4', {}, s.name, n.scen[s.id] ? h('span', { class: 'done' }, '  ✓ won') : null), h('p', {}, s.blurb))))),
    h('div', { class: 'opts', style: 'margin-top:10px' }, h('button', { class: 'btn ghost', onclick: () => { sfx('click'); showTitle(); } }, '◀ Back'))));
}
function briefing(s) {
  screen(h('div', { class: 'panel' }, h('h2', {}, s.name), h('p', {}, s.blurb), h('div', { class: 'fact' }, '📜 ', s.fact),
    h('div', { class: 'opts', style: 'margin-top:12px' }, h('button', { class: 'btn gold', onclick: () => { sfx('click'); startScenario(s); } }, '⚔ Begin'),
      h('button', { class: 'btn ghost', onclick: () => { sfx('click'); showCampaign(); } }, '◀ Back'))));
}

// ---------------------------------------------------------------- starting games
function endlessOpts(id) {
  const b = burhById(id); const n = net();
  const heldCount = Object.values(n.held).filter(x => x.done).length;
  return { mode: 'endless', burh: id, seed: b.seed, river: b.river, forest: b.forest, stone: b.stone, W: LAND.W, H: LAND.W, off: LAND.off, baseH: 56,
    res: { silver: 80 + heldCount * 30 + n.renown * 25, wood: 60 + n.renown * 10 } };
}
function startEndless(id, fresh) {
  G.attract = false; stopGuide();
  const n = net(); n.last = id; saveNet(n);
  let ok = false;
  if (!fresh) { const s = store.get('htb-save-' + id, null); if (s) ok = restore(s); }
  if (!ok) { store.del('htb-save-' + id); newGame(endlessOpts(id)); }
  afterStart();
  const bn = burhById(id);
  if (!ok) toast(`Welcome to ${bn.name}! ${bn.fact}`, 'event', 8);
  if (!ok && !store.get('htb-guided', false)) setTimeout(startGuide, 600);
  else if (ok && !store.get('htb-guided', false)) setTimeout(() => { if (!G.over) offerGuide(bn, 'You never finished the guide. Want Reeve Wulfric to show you the basics?'); }, 600);
  else if (!ok) offerGuide(bn, 'Would you like Reeve Wulfric to walk you through the basics again?');
}
function offerGuide(bn, text) {
  { openModal(h('h2', {}, bn.name), h('p', {}, text),
    h('div', { class: 'opts' }, h('button', { class: 'btn gold', onclick: () => { closeModal(); startGuide(); } }, 'Yes, guide me'), h('button', { class: 'btn ghost', onclick: () => { closeModal(); store.set('htb-guided', 1); } }, 'No thanks'))); }
}
function startScenario(s) {
  G.attract = false; stopGuide();
  const o = s.make(); o.scen.id = s.id; newGame(o);
  afterStart();
  toast(s.blurb, 'event', 10);
}
function afterStart() {
  hideScreen(); invalidateTerrain(); setTool(null);
  const hall = G.buildings.find(b => b.type === 'hall') || { x: G.W / 2, y: G.H / 2, w: 1, h: 1 };
  centerOn(hall.x + hall.w / 2, hall.y + hall.h / 2 + 2); cam.z = window.innerWidth < 640 ? 0.8 : 1.05; clampCam();
  setSpeed(1); buildCards(); view.night = 0; view.selB = null;
  $('info').hidden = true; $('toasts').innerHTML = '';
}

function saveGame() {
  if (!(G.mode === 'endless' && G.ready && !G.over && G.burh)) return true;
  // what this burh will pay the treasury per minute once you're playing elsewhere (or away)
  const n = net(); recordTribute(G.burh, (5 + peasants().length) * ladderMult(lvOf('homes')) * (lrank('steward') >= 5 || G.off?.ealdorman || G.oldEald ? 2 : 1) * (gskill('tolls') ? 2 : 1) * renownMult(), n.held[G.burh]?.done); save();
  return store.set('htb-save-' + G.burh, snapshot());
}
document.addEventListener('visibilitychange', () => { if (document.hidden && !G.attract) saveGame(); });

// ---------------------------------------------------------------- events
function wireEvents() {
  on('over', (o) => {
    sfx(o.win ? 'victory' : 'lose'); setMood('calm');
    const n = net();
    if (G.mode === 'scenario' && o.win) { n.scen[G.scen.id] = true; saveNet(n); }
    if (G.mode === 'endless' && !o.win) store.del('htb-save-' + G.burh);
    const again = () => { closeModal(); if (G.mode === 'scenario') startScenario(SCENARIOS.find(s => s.id === G.scen.id)); else startEndless(G.burh, true); };
    openModalWith({ locked: true }, h('h2', {}, o.win ? '🏆 Victory!' : '🔥 Defeat'), h('p', {}, o.why),
      G.mode === 'endless' ? h('p', {}, `Raids survived: ${G.raid.survived} · Danes beaten: ${G.stats.kills}` + (o.win ? '' : '. This burh starts afresh next time.')) : null,
      factCard(),
      h('div', { class: 'opts', style: 'margin-top:10px' }, h('button', { class: 'btn gold', onclick: again }, o.win ? 'Play again' : 'Try again'),
        h('button', { class: 'btn ghost', onclick: () => { closeModal(); toTitle(); } }, 'Title screen')));
  });
  on('raid', (k) => {
    if (k === 'warned' || k === 'launched') setMood('battle');
    if (k === 'won' || k === 'paid') setMood('calm');
    if (k === 'won' && G.mode === 'endless') {
      const n = net(); const rec = n.held[G.burh] ||= { raids: 0 }; rec.raids = Math.max(rec.raids, G.raid.survived);
      if (rec.raids >= RAIDS_TO_UNLOCK && !rec.done) {
        rec.done = true; const rg = reign(); const next = rg.burhs.find(b => !n.open.includes(b.id));
        if (next) { n.open.push(next.id); setTimeout(() => toast(`You have held ${RAIDS_TO_UNLOCK} raids! A new burh site opens: ${next.name}. This burh now pays tribute to the treasury. (Menu → Save & quit → Endless)`, 'gold', 10), 2500); }
        else setTimeout(() => toast(`Every burh of ${rg.region.land.toLowerCase()} is yours! You can pass the crown from the burh map.`, 'gold', 10), 2500);
      }
      syncTribute(); saveNet(n); saveGame();
    }
  });
  on('death', (u) => { if (u.side === 1 || u.role === 'troop') sfx('death'); });
  on('swing', (u) => sfx(u.kind === 'archer' || u.kind === 'danearcher' ? 'arrow' : 'hit'));
  on('smash', () => { sfx('smash'); });
  on('deliver', () => sfx('deliver'));
  on('removed', (b) => { if (b.hp <= 0) { cam.shake = 0.6; sfx('smash'); } invalidateTerrain(); });
  on('terrain', () => invalidateTerrain());
  on('built', () => {});
  on('modal', () => {});
}
function toTitle() { saveGame(); stopGuide(); stopLesson(); attract(); showTitle(); $('info').hidden = true; }

function openMenu() {
  sfx('click'); const wasPaused = G.paused; setSpeed(0);
  const resume = () => { if (!wasPaused && !G.over) setSpeed(G.speedPrev || 1); };
  openModalWith({ onClose: resume }, h('h2', {}, 'Menu'),
    G.mode === 'endless' ? h('p', {}, `${burhById(G.burh)?.name} · raids survived: ${G.raid.survived} · Danes beaten: ${G.stats.kills}`) : h('p', {}, G.opt?.scen ? '' : ''),
    h('div', { class: 'opts' },
      h('button', { class: 'btn gold', onclick: closeModal }, '▶ Resume'),
      h('button', { class: 'btn', onclick: () => { closeModal(); openHowTo(); } }, '❓ How to play'),
      G.mode === 'endless' ? h('button', { class: 'btn', onclick: () => { closeModal(); startGuide(); } }, '📜 Reeve\'s guide') : null,
      G.mode === 'endless' ? h('button', { class: 'btn', onclick: () => { lessonsMenu(); } }, '📜 Reeve\'s lessons') : null,
      G.mode === 'endless' ? h('button', { class: 'btn', onclick: () => { const ok = saveGame(); closeModal(); toast(ok ? 'Saved!' : "Couldn't save (private browsing or storage full?)", ok ? 'good' : 'warn', 3); } }, '💾 Save') : null,
      h('button', { class: 'btn ghost', onclick: () => { closeModal(); toTitle(); } }, G.mode === 'endless' ? 'Save & quit' : 'Quit to title')),
    h('h3', {}, 'Sound'), soundToggles(), factCard());
}

boot();
