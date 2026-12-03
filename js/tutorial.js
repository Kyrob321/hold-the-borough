// How-to-play pages + Reeve Wulfric's step-by-step guide. Update this whenever a feature changes!
import { G, on, troops } from './game.js';
import { thumb } from './assets.js';
import { h, $, openModal, closeModal } from './ui.js';
import { sfx } from './audio.js';

const touch = () => matchMedia('(pointer: coarse)').matches;

export const PAGES = () => [
  { t: 'Your burh', s: 'b_hall', p: [
    "It is 878. The Danes (Vikings) want Wessex. You are King Alfred, and this is your burh: a walled Saxon town.",
    "Grow your town, keep your people fed and happy, and build walls and an army. If the Danes burn Alfred's Hall, the game is over." ] },
  { t: 'Looking around', s: 'n_tree1', p: [
    touch() ? 'Drag with one finger to move the map. Pinch with two fingers to zoom.' : 'Drag the map, use W A S D or the arrow keys, and scroll the mouse wheel to zoom.',
    'Tap the little map in the corner to jump anywhere. The red dots are Danes!' ] },
  { t: 'Building', s: 'b_woodcutter', p: [
    'The bar at the bottom has tabs: Work, Food, Town, Walls and Army. Pick a building card.',
    touch() ? 'Tap the map to see where it goes (green = OK, red = no). Tap again or press ✓ to build.' : 'Move the mouse to aim, click to build. Esc stops building.',
    'Walls work differently: drag across the map to draw a whole line.', 'The ⛏ Remove button knocks buildings down and gives back half the cost.' ] },
  { t: 'Peasants and jobs', s: 'u_peasant_se_idle0', p: [
    'New folk wait at the campfire. Any building with a job (woodcutter, farm, quarry, alehouse, smithy) grabs an idle peasant automatically.',
    'Workers carry goods to the Stockpile (wood, stone, barley, ale, weapons) or the Granary (bread), so keep those close to the work!',
    'A hut with no worker shows a message. Build Houses so more people can move in.' ] },
  { t: 'Bread, taxes and popularity', s: 'b_granary', p: [
    'The ♥ number is popularity. At 50 or more, new people arrive. Below 50, people leave!',
    "Tap ♥ (or ⚖ Reeve) for the Reeve's table. More bread and lower taxes make people happier. Taxes bring in silver.",
    'Ale from an Alehouse and a Minster Church also make people happier every month.' ] },
  { t: 'Making things', s: 'b_smithy', p: [
    "Woodcutter's Hut → wood (build near trees).",
    'Stone Quarry → stone. It must sit on grey stony ground.',
    'Wheat Farm → bread. Barley Farm → barley → Alehouse → ale.',
    'Smithy → spears (1 wood), bows (2 wood) or swords (1 wood + 4 silver). Tap the smithy to choose.',
    'Market → buy and sell anything for silver.' ] },
  { t: 'Your army', s: 'u_spearman_se_idle0', p: [
    'Build a Muster Ground (Army tab), then call up soldiers. Each one needs an idle peasant plus weapons: Spearman (a spear), Archer (a bow + 2 silver), Thegn (a sword + 10 silver).',
    touch() ? 'Tap a soldier to select it, or tap ⚔ Troops for everyone. To select a group, press and hold on the map, then drag a box.' : 'Click a soldier, drag a box around several, or press ⚔ Troops for everyone.',
    'Want just part of the army? Double-tap a soldier to pick every soldier of that kind, or use the All / Spearmen / Archers / Thegns buttons in the troop panel.',
    'Then tap the ground to march, tap a Dane to attack, or tap a wall or tower to stand on it.',
    'Soldiers left alone fight any Dane that comes near, fight back when hit, and run to help when Danes attack the town. Once the Danes are gone they walk back to their post.',
    'Troops near King Alfred hit 25% harder. (★ marks heroes.)' ] },
  { t: 'Walls and towers', s: 'w_pal_10', p: [
    'Palisades (wood) and Stone Walls block everyone on the ground: Danes, and your own people too!',
    'Drawing walls: drag to sketch a plan, drag again from its end to add a corner, then tap ✓ Build. ✕ (or Esc) throws the plan away.',
    'Changing walls: draw Stone Wall over a palisade to upgrade it. With ⛏ Remove, drag along a wall to knock down a whole stretch (half the cost back).',
    'Put a Gate in the wall (pick a gate and tap a wall piece to swap it). Your folk walk through; Danes have to smash it. Battering Rams are best at that.',
    'Troops climb onto the wall at a gate or tower, then walk along the top. Tap a wall to man it. Towers can go straight into a wall line too.',
    'Up there they take less damage, archers shoot much further, and Danes can only swing at them while hacking at that bit of wall.',
    'Danes never climb. They hack through the weakest bit of wall between them and your Hall, so keep it strong all the way round.' ] },
  { t: 'Growing bigger', s: 'b_woodcutter', p: [
    'Tap 📈 Improve to spend your surplus. Every trade has a tool ladder: a woodcutter starts with a hand axe, then an iron axe, a two-man saw, a saw pit, a water sawmill... Each step doubles what every worker of that trade brings back, and the steps never run out.',
    '"Homes and trade" makes every person pay more tax silver. "Arms and mail" makes every soldier hit harder and take less damage.',
    'Careful: the richer your burh grows, the bigger the Danish raids get!',
    'Claim more hides to push your border out. The darker land around your burh is not yours yet; claiming it gives you new woods, stone and room to build.',
    'The market can now sell half of a pile at once, handy once the numbers get big.' ] },
  { t: 'Officials and the treasury', s: 'b_hall', p: [
    'In 📈 Improve → 👥 Officials you can hire people to run parts of the burh for you, once a month:',
    'Port-reeve sells everything over your keep-limit at the market. Wall-ward repairs walls between raids. Hayward builds farms and houses when you need them. Shire-reeve keeps your army at the size you pick. Ealdorman sets bread and taxes for you and doubles this burh\'s tribute.',
    'Every burh where you have held 5 raids pays tribute to the 👑 kingdom treasury every minute, even while the game is closed (up to 8 hours). Tap "Take it all" in 📈 Improve to bring that silver into the burh you are playing.' ] },
  { t: 'Learning', s: 'b_church', p: [
    'Monks at every Minster Church turn 20 silver a month into 📚 Learning. The Scholarship tool ladder makes each church copy more books.',
    'Spend Learning in 📈 Improve → 📚 Learning on Alfred\'s real reforms: his law code, splitting the fyrd, longships, the Alfred penny, stone burhs, the Anglo-Saxon Chronicle...',
    'Learning belongs to the whole kingdom: it helps every burh, and you keep it for ever. Great learning at the top never runs out: each level makes everything 50% more.' ] },
  { t: 'Passing the crown', s: 'u_alfred_se_idle0', p: [
    'Once every burh on the map is held, you can pass the crown from the burh map. Alfred is laid to rest and his heir takes over: Edward the Elder, then Æthelflæd, then Æthelstan... each in new land further north.',
    'You earn Renown for every burh and raid you held. Each point of Renown adds 10% to everything your burhs make and to their taxes, for ever. You keep your learning, treasury and tribute; the old burhs keep paying.',
    'But the Danes get greedier with every reign!' ] },
  { t: 'The Danes are coming!', s: 'u_raider_se_idle0', p: [
    'A horn means a raid is coming next month. Danes march along the roads or row longships up the river and jump ashore.',
    "You can pay the Danegeld (silver) to make them go away... but every time you pay, they come back bigger and greedier.",
    'Watch for Berserkers (fast!), Shieldmaiden archers, Battering Rams (they smash gates) and Guthrum himself.',
    'Beat a raid to win silver back and a popularity boost.' ] },
  { t: 'Burhs and the campaign', s: 'b_church', p: [
    'Endless mode: survive raid after raid. Hold 5 raids at a burh and the next burh site opens on the map of Wessex, just like Alfred\'s real network of burhs.',
    'Campaign: three adventures from Alfred\'s life. Escape Chippenham, don\'t burn the cakes at Athelney, and hold Rochester until Alfred comes.' ] },
  { t: 'Handy keys (computer)', s: 'u_alfred_se_idle0', p: [
    'Space = pause · 1 2 3 = speed · Esc = cancel · Delete = knock down the selected building · W A S D = look around.',
    'On a phone: drag to look around, pinch to zoom, press and hold then drag to box-select troops. With the wall tool picked, one finger draws walls, so use two fingers to move the map.',
    'Right-click: pan the map, or give orders when troops are selected.' ] },
];

export function openHowTo(start = 0) {
  const pages = PAGES(); let i = start;
  const show = () => {
    const pg = pages[i];
    openModal(
      h('h2', {}, 'How to play'),
      h('div', { class: 'howto' }, h('div', { class: 'page' }, thumb(pg.s, 84, 2), h('div', {}, h('h3', {}, pg.t), ...pg.p.map(t => h('p', {}, t))))),
      h('div', { class: 'pager' },
        h('button', { class: 'btn small ghost', onclick: () => { i = Math.max(0, i - 1); sfx('click'); show(); }, disabled: i === 0 ? '' : null }, '◀ Back'),
        h('span', { class: 'dots' }, ...pages.map((_, k) => h('i', { class: k === i ? 'on' : '' }))),
        i < pages.length - 1 ? h('button', { class: 'btn small', onclick: () => { i++; sfx('click'); show(); } }, 'Next ▶') : h('button', { class: 'btn small gold', onclick: closeModal }, 'Got it!')));
  };
  show();
}

// ---------------------------------------------------------------- Reeve guide
const count = (t) => G.buildings.filter(b => b.type === t).length;
let STEPS = [];
function makeSteps(startTroops) {
  return [
    { text: () => `Welcome, my lord! I am Wulfric, your reeve. This is your burh, with the Hall, a stockpile, a granary and a campfire. ${touch() ? 'Drag to look around and pinch to zoom.' : 'Drag (or W A S D) to look around, and scroll to zoom.'}`, next: true },
    { text: () => "We need wood! Open the <b>Work</b> tab and pick the <b>Woodcutter's Hut</b>. Put it right next to some trees.", hl: ['.tab[data-cat=industry]', '.card[data-b=woodcutter]'], done: () => count('woodcutter') >= 1, onShow: () => tab('industry') },
    { text: () => 'Good! One more woodcutter will help, but now food: in the <b>Food</b> tab, build a <b>Wheat Farm</b> on open grass. (Each farm feeds about 15 people; build another as your town grows.)', hl: ['.tab[data-cat=food]', '.card[data-b=wheatfarm]'], done: () => count('wheatfarm') >= 1 },
    { text: () => 'Our people need roofs. In the <b>Town</b> tab, build a <b>House</b>. Each house lets 8 more people move in.', hl: ['.tab[data-cat=town]', '.card[data-b=house]'], done: () => count('house') >= 1 },
    { text: () => "See the peasants walk off to work? Idle ones wait at the campfire, and new folk only come if they're happy. Tap the <b>♥ heart</b> to open the Reeve's table.", hl: ['#popBtn'], done: () => G._reeveOpened },
    { text: () => 'More bread and lower taxes = happier people. Keep popularity at <b>50 or more</b> or folk will leave! Close the table when you are ready.', next: true },
    { text: () => 'The Danes will come. Build some walls: <b>Walls</b> tab → <b>Palisade</b>, then <b>drag</b> across the map to draw a line (at least 6 pieces) and tap <b>✓ Build</b>. Not happy with it? Tap <b>✕</b> and draw again.', hl: ['.tab[data-cat=walls]', '.card[data-b=palisade]'], done: () => count('palisade') >= 6 },
    { text: () => "Walls stop <b>everyone</b>, even your own folk! Pick a <b>Wooden Gate</b> (Walls tab) and tap a piece of your palisade to swap it for a gate. Your troops climb onto the wall there too.", hl: ['.tab[data-cat=walls]', '.card[data-b=woodgate]'], done: () => count('woodgate') + count('stonegate') >= 1 },
    { text: () => 'Now an army. In the <b>Army</b> tab, build a <b>Muster Ground</b>.', hl: ['.tab[data-cat=army]', '.card[data-b=muster]'], done: () => count('muster') >= 1 },
    { text: () => 'Call up <b>2 more spearmen</b>: use the Call Spearman card (it needs a spear and an idle peasant at the campfire).', hl: ['.card[data-u=spearman]'], done: () => troops().filter(t => t.kind !== 'alfred').length >= startTroops + 2 },
    { text: () => `Tap <b>⚔ Troops</b> to select the whole army, then ${touch() ? 'tap' : 'click'} the ground to march them, or tap your palisade to put them on the wall. (Double-tap one soldier to pick all of that kind.)`, hl: ['#troopsBtn'], done: () => G._ordered },
    { text: () => 'When you hear the horn, Danes are coming next month. You can pay the <b>Danegeld</b> to send them away, but they come back bigger and greedier! Or fight: archers on walls are deadly.', next: true },
    { text: () => "Last tips: a <b>Quarry</b> on grey ground gives stone for stone walls. <b>Barley Farm → Alehouse</b> makes ale (happy people). A <b>Smithy</b> makes weapons. When you have plenty spare, tap <b>📈 Improve</b> for better tools and more land. Tap <b>?</b> any time for help. Good luck, my lord!", next: true, last: true },
  ];
}
let step = -1, active = false;
function tab(cat) { const t = document.querySelector(`.tab[data-cat=${cat}]`); }
function clearHL() { document.querySelectorAll('.pulse').forEach(e => e.classList.remove('pulse')); }
function show() {
  clearHL(); const s = STEPS[step]; if (!s) return stop(true);
  $('guide').hidden = false; $('guideText').innerHTML = s.text();
  $('guideNext').hidden = !s.next; $('guideNext').textContent = s.last ? 'Finish' : 'Next';
  s.onShow && s.onShow();
}
export function startGuide() {
  STEPS = makeSteps(troops().filter(t => t.kind !== 'alfred').length); step = 0; active = true; G.guideActive = true; show();
  $('guideNext').onclick = () => { sfx('click'); advance(); };
  $('guideSkip').onclick = () => { sfx('click'); stop(true); };
}
function advance() { step++; if (step >= STEPS.length) stop(true); else { sfx('coins'); show(); } }
// stop(true) = the player finished or skipped the guide, so remember it; stop() just hides it (leaving a game).
export function stop(seen = false) {
  if (active && seen) { try { localStorage.setItem('htb-guided', '1'); } catch (e) {} }
  active = false; if (G) G.guideActive = false; $('guide').hidden = true; clearHL();
}
export function guideTick() {
  if (!active || !G.ready) return;
  const s = STEPS[step]; if (!s) return;
  if (s.done && s.done()) { advance(); return; }
  if (s.hl) for (const sel of s.hl) document.querySelectorAll(sel).forEach(e => e.classList.add('pulse'));
  // hold the first raid back until the guide reaches the raid lesson
  if (G._guideM == null) G._guideM = G.month;
  if (step < 10 && G.month < G._guideM + 8 && G.raid.state === 'calm' && G.month >= G.raid.nextMonth - 2) G.raid.nextMonth = G.month + 3; // but not forever
}
on('order', () => { if (G) G._ordered = true; });
