// How-to-play pages + Reeve Wulfric's step-by-step guide. Update this whenever a feature changes!
import { G, on, troops, afford } from './game.js';
import { K, reignDone, reign } from './kingdom.js';
import { GENERAL, BUILDER, WALLER, STEWARD, SPYMASTER, lead, nextCost, TOP } from './leaders.js';
import { thumb } from './assets.js';
import { B, U } from './data.js';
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
    'The bar at the bottom has tabs: Work, Food, Town, Walls and Army (and Great, in your endless burhs). Pick a building card.',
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
  { t: 'Your War Leader', s: 'u_thegn_se_idle0', p: [
    'In 📈 Improve → 🛡 Leaders you can hire a War Leader. He starts as a plain Soldier and you promote him rank by rank: Soldier → Shield Leader → Captain → Thegn → Ealdorman → War Leader.',
    'Each rank adds a new way he commands your army in raids: gathering idle troops in front of the Danes, keeping the army topped up, sending archers onto the walls, pulling the wounded back to heal, and hunting down the last Danes.',
    'He only commands soldiers you haven\'t given orders to, and sends them back to their posts after the raid. Don\'t want him to? Set "Let him command here" to No.',
    'At War Leader his skill tree opens: Attack (meet them in the field, fury, plunder, ride them down) or Defence (hold the line, sharp eyes, field healers, iron-bound gates). After that, veteran levels never run out. He serves every burh, and stays when the crown passes.' ] },
  { t: 'More leaders', s: 'b_house', p: [
    '🔨 Master Builder: Labourer → Carpenter → Wright → Master Wright → King\'s Wright → Master Builder. Builds farms and houses, then woodcutters and a quarry, then workshops; rebuilds what the Danes burn; makes buildings cheaper. Tree: Speed or Grand plans.',
    '🧱 Wall Master: Ditch-digger → Wall-ward → Gate-keeper → Tower-ward → Burh-reeve → Wall Master. Patches walls, rings the town with a palisade and gates, puts towers on the corners, repairs during raids, then turns timber to stone. Tree: Timber or Stone.',
    '⚖ Steward: Reeve\'s lad → Bailiff → Port-reeve → Shire-reeve → High-reeve → Steward. Sets bread and taxes, buys bread, sells surplus over your keep-limit, buys new tools, brings in the treasury. Tree: Trade or Happy folk.',
    'Every leader serves the whole kingdom and stays when the crown passes. Set "Let him work in this burh" to No to do a job yourself.' ] },
  { t: 'Danish spies', s: 'u_peasant_se_idle0', p: [
    'Once your burh grows, the Danes slip spies in among the newcomers. A spy pretends to be a villager, but now and then he knocks someone down, starts a fire, or spoils the bread.',
    'Clues: a spy never takes a job, keeps wandering off alone, and sometimes you catch the glint of a hidden axe ✦. Tap him and choose 🕵 Accuse of spying. Catch one for silver, but accuse an honest villager and popularity drops by 8.',
    '🕵 Spymaster: Watchman → Gate-ward → Informer → Spy-catcher → King\'s Ear → Spymaster. His men catch spies at the gate, count and mark the hidden ones (👁), then hunt them down. Tree: Root them out (bounties, patrols, the stocks) or Double agents (smaller raids, early warning, fewer spies, Danish secrets).' ] },
  { t: 'Attacking Danish camps', s: 'b_danetent', p: [
    'On the burh map, the red ⚔ marks are Danish camps. Tap one to see how strong it is (★ to ★★★) and what you win.',
    'Tap ⚔ Gather an army, pick which burh sends soldiers and how many of each (− / +, or None / All), and maybe a battering ram (80 wood and 40 silver from that burh). The soldiers really leave that burh, and anyone who dies is gone.',
    'In the battle, select your troops and tap the Danish gate, a wall piece or a tent to attack it. The ram smashes gates fastest. Archers shoot fire arrows at whatever you point them at, and shoot any Dane in range.',
    'Danish archers shoot over their wall, and the rest rush out when you come close. Kill the Danes and burn the jarl\'s longhouse in the middle to win.',
    'Win: loot for the treasury, and the camp becomes a new burh you can found. Going badly? ☰ Menu → Sound the retreat brings the survivors home. Wounded men come home still wounded, and heal there.',
    'Your War Leader helps on the attack too: idle men join in on whatever the army is breaking, and once the Danes are dead he sends them at the wall to break in. Shield Leader: wounded men heal between fights. Captain: stragglers rejoin the army. Thegn: badly wounded men fall back to your camp. Ealdorman: he hunts down the last Danes.' ] },
  { t: 'Great buildings', s: 'b_minster', p: [
    'Rich burhs can raise great buildings (Build → 🏛 Great tab, endless burhs only). Each burh can have one of each.',
    'You pay for stage 1 and place it. Then a crew of up to 8 peasants turns up (2 always stay free for other jobs). It rises in 3 stages of about 3 months each. Each new stage needs its materials first: tap the building to pay, or leave "pay by itself" ticked.',
    'Haulers carry the wood, stone and ale from your Stockpile to the site, and the rest build. No Stockpile, no hauling! The builders can only build as far as the materials that have arrived. More peasants = faster.',
    'A Master Builder of Wright rank or higher makes the crew 50% faster, and his Quick hands skill adds another 25%.',
    'While it is going up, hire a master craftsman (tap the building): a 🪨 Master Mason for the Minster or Keep, or a 🪚 Master Carpenter for the Halls. He works like 3 men, and a master-built building is 10% better at its job and 25% tougher.',
    '⛪ Great Minster: +40 Learning a month for the kingdom, +4 popularity a month, and wounded soldiers nearby heal fast.',
    '👑 Royal Hall: taxes and tribute to the treasury +50%. King Alfred comes to feast every few months: +6 popularity, and soldiers fight 25% harder for a month.',
    '🍺 Mead Hall & Market: sells a quarter of your spare goods each month at 1.5× market price (keeps what the Steward\'s "keep" setting says), and ale cheers twice as many folk.',
    '🏰 Stone Keep: its archers shoot any Dane within 9 tiles, soldiers on or beside it heal, and troops can stand on top.',
    'Until it is finished it does nothing, and it is weaker. If the Danes burn it, you lose what you paid.',
    'The Danes want them! When a raid is coming, the warning says which great building they are after, and they head straight for it. Guard it well.',
    'Once it is finished, tap it to build 2 upgrades each (the crew comes back to build them): Scriptorium and Bells for the Minster, Tapestries and Wine cellar for the Royal Hall, a Mint and a Wharf for the Mead Hall, a Hoarding loft and a Curtain wall for the Keep (its fire arrows can sink longships that row too close!).',
    'Great buildings come alive: monks walk around the Minster, traders shout at the market stalls, guards pace the top of the Keep, smoke rises from the Royal Hall and the Minster bells ring.' ] },
  { t: 'Town looks and fame', s: 'b_statue', p: [
    'Endless burhs can be made beautiful with the 🚩 Decor tab: dirt paths and paved streets (drag to draw them, then ✓ Build), torch posts, banner poles, iron braziers, covered wells, stone crosses, the Dragon Standard of Wessex and a Statue of Alfred.',
    'Folk walk faster on paths, and much faster on paving. You can pave right over a dirt path. Laid one in the wrong place? Use ⛏ Remove and tap it to dig it up. (Paths can\'t go on grey stony ground: that is saved for quarries.)',
    'Everything fine adds to ⭐ Town fame (tap the ⭐ at the top to see it): decorations, paved streets, done-up houses, finished great buildings and their upgrades, and happy folk. The same decoration over and over counts for less, and paving counts fully for the first 60 tiles.',
    'Fame levels and their rewards: 40 Known in the shire (newcomers come 25% faster), 120 Talk of Wessex (pilgrims pay 1 silver a month for every 10 fame), 250 A famous burh (Market and Mead Hall sell for 20% more), 450 Jewel of Wessex (King Alfred sends gifts), 750 A legend (+5 Renown when the crown passes).',
    "Houses grow finer by themselves: when folk are happy (60+), a House becomes a Family House (room for 10), sooner beside a path or a decoration. A Thegn's House (room for 12) needs 70+ happiness, fame 120, paving right outside and a decoration within 5 tiles. If folk get miserable (under 35), houses fall into disrepair.",
    'At the end of every month evening falls for a little while, and torches, braziers, the Hall and done-up houses glow.' ] },
  { t: 'Veterans and elites', s: 'u_hearth_se_idle0', p: [
    'Soldiers learn by fighting. Each one earns experience: +3 for every Dane he fells, +2 for every raid he lives through. Ranks: Recruit, ▲ Seasoned (5), ▲▲ Veteran (15) and ▲▲▲ Hardened (30). Each rank adds 8% damage and health. The chevrons over his head show his rank.',
    'In your own burhs (endless), a Hardened soldier can be raised to an elite. Select him and tap the gold button.',
    '🪓 Hearth-guard (a Hardened spearman or thegn, 300 silver and a sword): the king\'s own household warriors, with a great Dane axe and a big shield. Lots of health, and they take a quarter less damage. 3 silver a month.',
    '🐎 Mounted Thegn (a Hardened thegn, 250 silver): rides more than twice as fast to wherever the fight is, then gets down to fight on foot. 4 silver a month. Anglo-Saxons really did ride to battle and fight on foot!',
    'Elites must be paid every month. If you can\'t pay, you get one warning; if they go unpaid again, one of them goes home. Soldiers keep their experience when they march on a Danish camp.' ] },
  { t: 'Shield wall', s: 'u_spearman_se_idle0', p: [
    'Select spearmen, thegns or hearth-guard and tap 🛡 Shield wall. They lock shields: they walk slower (60% speed) and hit a little softer, but they take much less damage.',
    'Alone, a man in shield wall takes 20% less damage. With two or more shield-mates right beside him, he takes half damage! Stand them shoulder to shoulder in a gateway and let the Danes break on them.',
    'A blue ring of shields at their feet shows who is in the wall. Tap 🛡 Break the shield wall to march at full speed again.' ] },
  { t: 'Heroes', s: 'u_odda_se_idle0', p: [
    'In endless burhs, real heroes of the time hear of your burh and come to fight for it as it survives raids. Each joins once, and if one falls they are carried off and come back after a minute and a half.',
    '★ Odda of Devon (after 3 raids): troops near him hit 20% harder and slowly heal. In 878 he beat a Danish army at Cynuit and captured their raven banner.',
    "★ Æthelred of Mercia (after 6 raids): in a raid, he calls idle peasants near him to grab a spear and fight, up to 6 at a time. They go back to work when the raid is over. He was Alfred's son-in-law and Lord of the Mercians.",
    "★ Æthelflæd (after 10 raids): walls, gates and towers near her repair themselves, even in the middle of a fight. Alfred's eldest daughter, she later ruled Mercia herself and built a whole ring of burhs." ] },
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
const count = (t) => G.buildings.filter(b => b.type === t && !b.dane).length;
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

// ---------------------------------------------------------------- Reeve's lessons: Wulfric pops up when a new feature becomes useful
// Each lesson runs once (remembered in 'htb-lessons'); "Not now" puts it off for a few minutes. Replay them from the ☰ menu.
const endless = () => G && G.mode === 'endless';
const res = (k) => (G.res[k] || 0);
const modalOpen = () => !$('modal').hidden;
const impOn = (tab) => modalOpen() && G._impTab === tab && $('modalBody').querySelector('.tabs2');
export const LESSONS = [
  // first, so the 'groups' lesson doesn't jump in ahead of it in battle
  { id: 'attack', name: 'Your first attack', when: () => G && G.mode === 'conquest', steps: [
    { text: () => 'There\'s the Danish camp, my lord! Tap <b>⚔ Troops</b> to pick your whole army.', hl: ['#troopsBtn'], done: () => G.sel.size > 0 },
    { text: () => 'Now tap the Danish <b>gate</b> (in the middle of the near wall) or any <b>wall piece</b>. Your men hack at it. If you brought the <b>ram</b>, send it at the gate: it smashes gates fastest, but it can\'t fight, so keep your men round it.', done: () => G.units.some(u => !u.dead && u.side === 0 && u.tb) },
    { text: () => 'Their archers shoot over the wall. Pick your archers (the <b>Archers</b> button in the troop panel) and tap a Dane, a tent or the wall: they shoot fire arrows from range.', next: true },
    { text: () => 'Kill the Danes and burn the <b>jarl\'s longhouse</b> in the middle to win. Going badly? ☰ Menu → <b>Sound the retreat</b> brings the survivors home.', next: true },
    { text: () => 'Your <b>War Leader</b> helps here too: idle men join the attack, and as he rises the wounded heal, stragglers regroup, the badly hurt fall back to camp, and at Ealdorman he hunts down the last Danes.', next: true, last: true } ] },
  { id: 'walls2', name: 'Changing a wall plan', when: () => count('palisade') + count('stonewall') >= 6, steps: [
    { text: () => `About walls, my lord: after you draw a wall plan you can still change it. ${touch() ? 'Drag' : 'Drag'} again from the <b>end</b> of the plan to add a corner, tap <b>✕</b> to throw it away, or draw <b>Stone Wall</b> over a palisade to upgrade it. ⛏ <b>Remove</b> + drag knocks down a whole stretch.`, next: true },
    { text: () => 'If <b>✓ Build</b> looks grey, tap it anyway: I\'ll tell you what\'s wrong (not enough stone, trees in the way, land you haven\'t claimed yet...).', next: true, last: true } ] },
  { id: 'groups', name: 'Army groups', when: () => troops().length >= 6, steps: [
    { text: () => `Your army is growing! Tap <b>⚔ Troops</b> and use the buttons in the panel (All / Spearmen / Archers / Thegns) to command just one kind. Or ${touch() ? 'double-tap' : 'double-click'} a soldier to pick everyone of his kind.`, hl: ['#troopsBtn'], next: true, last: true } ] },
  { id: 'improve', name: 'Improving the burh', when: () => endless() && (res('wood') > 300 || res('silver') > 300), steps: [
    { text: () => 'My lord, the stores are filling up! Spare goods can make the burh grow. Tap <b>📈 Improve</b>.', hl: ['#improveBtn'], done: () => impOn('tools') || impOn('officials') || impOn('learning') },
    { text: () => '<b>Tools</b>: each upgrade doubles what every worker of that trade brings back, for ever. Try upgrading the axes. <b>Claim more hides</b> pushes your border out for more trees, stone and room.', next: true },
    { text: () => 'The <b>👑 treasury</b> at the top fills with tribute from the other burhs you hold, even while the game is closed. Tap <b>Take it all</b> to bring it here.', next: true, last: true } ] },
  { id: 'general', name: 'Hiring a War Leader', when: () => endless() && lead('general').rank === 0 && afford(nextCost(GENERAL)), steps: [
    { text: () => 'My lord, you could hire a <b>War Leader</b>! He starts as a plain soldier, and every time you promote him he learns a new way to command your army for you. Tap <b>📈 Improve</b>.', hl: ['#improveBtn'], done: () => impOn('tools') || impOn('officials') || impOn('learning') },
    { text: () => 'Open the <b>🛡 Leaders</b> tab.', hl: ['[data-tab=officials]'], done: () => impOn('officials') },
    { text: () => 'Tap <b>Hire</b> beside the War Leader.', hl: ['[data-leader=general] .lead-head .btn.gold'], done: () => lead('general').rank >= 1 },
    { text: () => 'When the Danes attack, he gathers your idle troops between the Hall and the Danes. The list shows what each promotion adds: at <b>Captain</b> he puts archers on the walls, and at <b>War Leader</b> his skill tree opens. Rather command yourself? Set <b>Let him command here</b> to No.', next: true, last: true } ] },
  { id: 'promote', name: 'Promoting your War Leader', when: () => endless() && lead('general').rank >= 1 && lead('general').rank < TOP && afford(nextCost(GENERAL)), steps: [
    { text: () => 'You can afford to <b>promote your War Leader</b>! 📈 Improve → 🛡 Leaders → <b>Promote</b>. Each rank adds a new power and makes every soldier 5% stronger.', hl: ['#improveBtn', '[data-tab=officials]', '[data-leader=general] .lead-head .btn.gold'], done: () => !afford(nextCost(GENERAL)) || lead('general').rank >= TOP, next: true, last: true } ] },
  { id: 'tree', name: 'The War Leader\'s skill tree', when: () => endless() && lead('general').rank >= TOP, steps: [
    { text: () => 'Your man is a true <b>War Leader</b> now, and his <b>skill tree</b> is open (📈 Improve → 🛡 Leaders). <b>Attack</b> meets the Danes head on and plunders them; <b>Defence</b> holds the walls and keeps your men alive. Each veteran level gives another point, and you can rethink for silver.', next: true, last: true } ] },
  { id: 'hire_builder', name: 'Hiring the Master Builder', when: () => endless() && lead('general').rank >= 1 && lead('builder').rank === 0 && afford(nextCost(BUILDER)), steps: [
    { text: () => 'Tired of placing every farm and house yourself? A <b>Master Builder</b> grows the town for you. He starts as a labourer building farms and houses; promote him and he builds workshops and rebuilds what the Danes burn. Hire him in 📈 Improve → 🛡 Leaders.', hl: ['#improveBtn', '[data-tab=officials]', '[data-leader=builder] .lead-head .btn.gold'], done: () => lead('builder').rank >= 1, next: true, last: true } ] },
  { id: 'hire_waller', name: 'Hiring the Wall Master', when: () => endless() && lead('general').rank >= 1 && lead('waller').rank === 0 && afford(nextCost(WALLER)), steps: [
    { text: () => 'A <b>Wall Master</b> looks after your walls. He starts by patching them; promote him and he rings the whole town with a palisade and gates, adds towers, and turns timber to stone. Hire him in 📈 Improve → 🛡 Leaders.', hl: ['#improveBtn', '[data-tab=officials]', '[data-leader=waller] .lead-head .btn.gold'], done: () => lead('waller').rank >= 1, next: true, last: true } ] },
  { id: 'hire_steward', name: 'Hiring the Steward', when: () => endless() && lead('general').rank >= 1 && lead('steward').rank === 0 && afford(nextCost(STEWARD)), steps: [
    { text: () => 'A <b>Steward</b> runs the money. He starts by setting bread and taxes; promote him and he buys bread, sells your surplus, buys new tools and brings in the treasury. Hire him in 📈 Improve → 🛡 Leaders.', hl: ['#improveBtn', '[data-tab=officials]', '[data-leader=steward] .lead-head .btn.gold'], done: () => lead('steward').rank >= 1, next: true, last: true } ] },
  { id: 'spies', name: 'Danish spies', when: () => endless() && (G.stats.spyHarm || 0) >= 1, steps: [
    { text: () => 'Trouble, my lord! That was no accident: a <b>Danish spy</b> is hiding among our villagers, pretending to be one of us.', next: true },
    { text: () => `Watch for the clues: a spy <b>never takes a job</b>, keeps <b>slipping off alone</b>, and now and then you'll see the <b>glint of a hidden axe</b> ✦. ${touch() ? 'Tap' : 'Click'} him and choose <b>🕵 Accuse of spying</b>.`, next: true },
    { text: () => 'But be careful: accuse an honest villager and the town gets upset (−8 popularity). Or hire a <b>Spymaster</b> (📈 Improve → 🛡 Leaders): his watchmen catch spies at the gate, and later he hunts them down himself.', hl: ['#improveBtn'], next: true, last: true } ] },
  { id: 'spymaster', name: 'Your Spymaster', when: () => endless() && lead('spymaster').rank >= 1, steps: [
    { text: () => 'Your <b>Spymaster</b> now watches the gate. Promote him: at <b>Informer</b> he tells you how many spies are hiding and marks troublemakers with 👁; at <b>Spy-catcher</b> he catches them himself; at the top his tree opens (Root them out, or Double agents that make raids smaller).', next: true, last: true } ] },
  { id: 'great', name: 'Great buildings', when: () => endless() && !G.buildings.some(b => B[b.type].great) && (res('silver') >= 800 || res('wood') >= 1500 || res('stone') >= 800), steps: [
    { text: () => 'My lord, the burh is rich! Time for something <b>great</b>. Open the <b>🏛 Great</b> tab in the build bar.', hl: ['.tab[data-cat=great]'], done: () => !!document.querySelector('.tab[data-cat=great].on'), onShow: () => tab('great') },
    { text: () => 'A <b>Great Minster</b>, a <b>Royal Hall</b>, a <b>Mead Hall &amp; Market</b> or a <b>Stone Keep</b>. Tap a card to read what it does. You only pay for <b>stage 1</b> now.', hl: ['.card[data-b=minster]', '.card[data-b=royalhall]', '.card[data-b=meadhall]', '.card[data-b=keep]'], next: true },
    { text: () => 'Great works take time: a <b>crew</b> of peasants builds it in <b>3 stages</b>. Each stage needs its materials, so keep the stores full. Tap it any time to see how it\'s going.', next: true, last: true } ] },
  { id: 'great_crew', name: 'The building crew', when: () => endless() && G.buildings.some(b => B[b.type].great && !b.done), steps: [
    { text: () => 'Here comes the <b>crew</b>! Up to 8 peasants work on a great building. The <b>haulers</b> carry wood, stone and ale from your <b>Stockpile</b>, and the rest build, but only as far as the materials that have arrived.', next: true },
    { text: () => 'Want it faster and better? Tap the building and hire a <b>master craftsman</b>. He works like 3 men, and what he builds is better and tougher. And beware: Danes love to burn a great building!', next: true, last: true } ] },
  { id: 'great_ups', name: 'Great building upgrades', when: () => endless() && G.buildings.some(b => B[b.type].great && b.done), steps: [
    { text: () => 'It is finished! Hear the cheering! Now tap it: each great building has <b>2 upgrades</b> you can build, like bells for the Minster or a mint for the market. The crew comes back to build them.', next: true, last: true } ] },
  { id: 'decor', name: 'Town looks', when: () => endless() && G.popularity >= 55 && res('silver') >= 300 && !G.buildings.some(b => B[b.type].deco), steps: [
    { text: () => 'My lord, a burh should look as grand as it is strong! Open the <b>🚩 Decor</b> tab.', hl: ['.tab[data-cat=decor]'], done: () => !!document.querySelector('.tab[data-cat=decor].on'), onShow: () => tab('decor') },
    { text: () => 'Lay <b>paths</b> and <b>paved streets</b> (drag, then ✓ Build): folk walk faster on them. Torches, banners, crosses, a dragon standard, even a <b>statue of Alfred</b>: each one adds to your <b>⭐ Town fame</b>.', hl: ['.card[data-b=path]', '.card[data-b=street]'], next: true },
    { text: () => 'Tap the <b>⭐</b> at the top to see your fame and its rewards: faster newcomers, pilgrims who pay, better prices, gifts from the King. And happy folk do up their <b>houses</b> by themselves, especially beside paving and decorations.', hl: ['#fameBtn'], next: true, last: true } ] },
  { id: 'houses', name: 'Finer houses', when: () => endless() && (G.stats.houseUp || 0) >= 1, steps: [
    { text: () => "A family has done up their home! Tap a house to see its level. Family Houses hold 10 people, and a <b>Thegn's House</b> holds 12 and adds fame. Thegns' houses need paving right outside, a decoration nearby, ⭐ 120 fame and very happy folk.", next: true, last: true } ] },
  { id: 'veterans', name: 'Veterans', when: () => troops().some(u => (u.rank || 0) >= 1), steps: [
    { text: () => 'Look, my lord: one of your soldiers has a <b>▲</b> over his head! Soldiers earn <b>experience</b> by fighting (+3 for each Dane, +2 for each raid survived) and get a little stronger at each rank: Seasoned, Veteran, Hardened. Tap him to see.', next: true, last: true } ] },
  { id: 'elites', name: 'Raising elites', when: () => endless() && troops().some(u => (u.rank || 0) >= 3 && ['spearman', 'thegn'].includes(u.kind)), steps: [
    { text: () => 'A soldier is <b>▲▲▲ Hardened</b>! Select him and you can raise him to an elite: a <b>🪓 Hearth-guard</b> with a great Dane axe (very hard to kill), or, if he is a thegn, a <b>🐎 Mounted Thegn</b> who rides fast to the fight.', next: true },
    { text: () => 'Elites are paid <b>a little silver every month</b> (3 or 4 each). Keep some silver in the chest: if they go unpaid two months running, one goes home!', next: true, last: true } ] },
  { id: 'shieldwall', name: 'Shield wall', when: () => endless() && G.raid.survived >= 1 && troops().filter(u => U[u.kind].wall).length >= 4 && G.raid.state !== 'active', steps: [
    { text: () => 'A trick every Saxon knows: the <b>🛡 shield wall</b>. Select spearmen or thegns and tap the Shield wall button. They move slowly, but with two shield-mates beside them they take <b>half damage</b>. Perfect for holding a gate!', next: true, last: true } ] },
  { id: 'heroes', name: 'Heroes', when: () => endless() && troops().some(u => U[u.kind].named), steps: [
    { text: () => { const k = ['odda', 'aethelred', 'aethelflaed'].find(k => troops().some(u => u.kind === k)); return `A <b>hero</b> has come to your burh: <b>★ ${U[k].name}</b>! Tap the ★ to see what they can do. More heroes come as you survive more raids, and a fallen hero comes back after a rest.`; }, next: true, last: true } ] },
  { id: 'camps', name: 'Attacking Danish camps', when: () => endless() && troops().length >= 8 && K.n && reign().camps.some(c => !K.n.won[c.id]), steps: [
    { text: () => 'My lord, your army is getting strong! On the <b>burh map</b> (☰ Menu → Save &amp; quit → Endless), the red <b>⚔</b> marks are <b>Danish camps</b>. Tap one to see how strong it is, then gather soldiers from any of your burhs and march on it.', next: true },
    { text: () => 'Win, and the camp becomes a <b>new burh</b> you can found, with loot for the treasury. But the men you send really leave this burh, and the ones who fall are gone, so don\'t leave the walls empty.', next: true, last: true } ] },
  { id: 'learning', name: 'Learning', when: () => endless() && (count('church') >= 1 || res('silver') > 3000), steps: [
    { text: () => 'Monks at a <b>Minster Church</b> (Town tab) turn silver into <b>📚 Learning</b>. Spend it in 📈 Improve → 📚 Learning on Alfred\'s real reforms: his law code, longships, stone burhs... Learning helps every burh, for ever.', next: true, last: true } ] },
  { id: 'crown', name: 'Passing the crown', when: () => endless() && K.n && reignDone(), steps: [
    { text: () => 'Every burh in this land is ours! From the burh map (☰ → leave to the map) you can <b>👑 pass the crown</b>: the next king starts in new land with Renown that makes everything bigger, for ever. The Danes get greedier too!', next: true, last: true } ] },
];
const seen = () => { try { return JSON.parse(localStorage.getItem('htb-lessons') || '{}'); } catch (e) { return {}; } };
const markSeen = (id) => { const s = seen(); s[id] = 1; try { localStorage.setItem('htb-lessons', JSON.stringify(s)); } catch (e) {} };
let lesson = null, lstep = 0, later = {}, lessonCheckT = 0;
function showLesson() {
  clearHL(); const s = lesson.steps[lstep]; $('guide').hidden = false; $('guide').classList.add('lesson');
  $('guideText').innerHTML = s.text(); $('guideNext').hidden = !s.next; $('guideNext').textContent = s.last ? 'Got it' : 'Next';
  $('guideSkip').textContent = lstep === 0 ? 'Not now' : 'Close';
  $('guideNext').onclick = () => { sfx('click'); nextLesson(); };
  $('guideSkip').onclick = () => { sfx('click'); if (lstep === 0) later[lesson.id] = performance.now() + 4 * 60000; else markSeen(lesson.id); endLesson(); };
}
function nextLesson() { lstep++; if (lstep >= lesson.steps.length) { markSeen(lesson.id); endLesson(); } else { sfx('coins'); showLesson(); } }
function endLesson() { lesson = null; clearHL(); $('guide').hidden = true; $('guide').classList.remove('lesson', 'over'); $('guideSkip').textContent = 'Skip guide'; }
export function startLesson(id) { if (active) stop(true); lesson = LESSONS.find(l => l.id === id); lstep = 0; if (lesson) showLesson(); }
export function lessonTick() {
  if (!G || !G.ready || G.attract || active) return;
  if (lesson) {
    $('guide').classList.toggle('over', modalOpen());
    const s = lesson.steps[lstep]; if (s.done && s.done()) { nextLesson(); return; }
    if (s.hl) for (const sel of s.hl) document.querySelectorAll(sel).forEach(e => e.classList.add('pulse'));
    return;
  }
  if ((lessonCheckT += 1) % 60) return; // about once a second
  if (G.raid.state === 'active' || modalOpen() || !$('screen').hidden) return;
  const sn = seen(), now = performance.now();
  const l = LESSONS.find(x => !sn[x.id] && !(later[x.id] > now) && x.when());
  if (l) { lesson = l; lstep = 0; sfx('click'); showLesson(); }
}
export function stopLesson() { if (lesson) endLesson(); }
export function lessonsMenu() {
  const sn = seen();
  openModal(h('h2', {}, "📜 Reeve's lessons"), h('p', {}, 'Wulfric explains each part of the game when it becomes useful. Tap one to hear it again.'),
    h('div', { class: 'opts col' }, ...LESSONS.map(l => h('button', { class: 'btn small' + (sn[l.id] ? ' ghost' : ''), onclick: () => { closeModal(); startLesson(l.id); } }, (sn[l.id] ? '✓ ' : '') + l.name))));
}
