// The kingdom: everything shared between burhs and kept between games.
// Treasury (tribute from held burhs, earned even while the game is closed), Learning and the tech tree,
// Renown from passing the crown, and the line of kings with their regions. (See PROGRESSION.md, phases B–D.)
import { BURHS } from './data.js';

export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};

// ---------------------------------------------------------------- reigns and regions
const R = (id, name, x, y, seed, river, forest, stone, fact) => ({ id, name, x, y, seed, river, forest, stone, fact });
// Danish camps you can attack (Phase G). Beat one and it becomes a burh site of your own. str 1..3 = how big the camp is.
const C = (id, name, x, y, seed, str, year, fact) => ({ id, name, x, y, seed, str, year, fact, river: 0.3, forest: 0.45, stone: 0.45, camp: true });
const CAMPS = {
  wessex: [
    C('reading', 'Reading', 0.84, 0.40, 871, 1, 871, 'In 871 the Danish Great Army dug in at Reading between two rivers. Alfred and his brother Æthelred fought them there.'),
    C('chippenham', 'Chippenham', 0.36, 0.36, 8780, 2, 878, 'After Alfred won at Edington in 878, he besieged Guthrum in his camp at Chippenham for two weeks until the Danes gave up.'),
    C('appledore', 'Appledore', 0.87, 0.64, 892, 3, 892, 'In 892 a huge Danish army sailed up the River Lympne and built a fort at Appledore in Kent.'),
  ],
  east: [
    C('benfleet', 'Benfleet', 0.70, 0.90, 893, 1, 893, 'In 893 the English stormed the Danish fort at Benfleet while its leader Hæsten was away, taking the women, children and ships.'),
    C('tempsford', 'Tempsford', 0.68, 0.47, 917, 2, 917, 'In 917 the Danes built a fort at Tempsford. Edward\'s army stormed it and killed the last Danish king of East Anglia.'),
    C('huntingdon', 'Huntingdon', 0.66, 0.18, 9170, 3, 917, 'The Danes left Huntingdon for Tempsford in 917, and Edward rebuilt the fort for himself.'),
  ],
  mercia: [
    C('tettenhall', 'Tettenhall', 0.42, 0.47, 910, 1, 910, 'In 910 a Danish army raiding Mercia camped near Tettenhall on its way home. The English caught it there and beat it so badly the Danes never raided Mercia again.'),
    C('quatford', 'Quatford', 0.16, 0.76, 895, 2, 895, 'In 895 a Danish army spent the winter at Quatford on the Severn.'),
    C('repton', 'Repton', 0.84, 0.18, 873, 3, 873, 'The Great Army wintered at Repton in 873 and drove out the King of Mercia. Its ditch and bank have been dug up by archaeologists.'),
  ],
  danelaw: [
    C('torksey', 'Torksey', 0.58, 0.36, 872, 1, 872, 'The Great Army wintered at Torksey on the Trent in 872. Archaeologists have found thousands of their coins and gaming pieces there.'),
    C('cambridge', 'Cambridge', 0.84, 0.92, 875, 2, 875, 'Guthrum and two other kings spent a year at Cambridge in 875 before attacking Wessex.'),
    C('brunanburh', 'Brunanburh', 0.18, 0.28, 937, 3, 937, 'In 937 the kings of Dublin, Scotland and Strathclyde brought their armies into England. Æthelstan beat them in battle at Brunanburh, "the greatest slaughter" the Chronicle had ever seen. Nobody is sure where it was.'),
  ],
};
const REGIONS = [
  { id: 'wessex', title: 'The Burhs of Wessex', land: 'WESSEX', burhs: BURHS,
    blurb: "Alfred ordered a ring of burhs so that nobody in Wessex lived more than a day's walk from safety." },
  { id: 'east', title: "Edward's Burhs", land: 'THE EAST MIDLANDS',
    blurb: 'Edward the Elder pushed into Danish land, building a burh at every river crossing he took.',
    burhs: [
      R('hertford', 'Hertford', 0.55, 0.70, 912, 0.4, 0.5, 0.35, 'Edward built two burhs at Hertford in 912, one on each side of the River Lea.'),
      R('witham', 'Witham', 0.85, 0.62, 9121, 0.55, 0.35, 0.3, 'Edward camped at Maldon while his men built the burh at Witham in 912.'),
      R('buckingham', 'Buckingham', 0.30, 0.52, 914, 0.3, 0.55, 0.45, 'Edward stayed four weeks at Buckingham in 914 while two burhs went up on the Great Ouse.'),
      R('bedford', 'Bedford', 0.52, 0.38, 915, 0.45, 0.45, 0.4, 'In 915 the Danish army at Bedford gave in to Edward, who built a second burh across the river.'),
      R('maldon', 'Maldon', 0.90, 0.80, 916, 0.65, 0.3, 0.3, 'Edward fortified Maldon in 916. In 991 the Battle of Maldon was fought here and became a famous poem.'),
      R('towcester', 'Towcester', 0.25, 0.25, 917, 0.35, 0.55, 0.5, 'The Danes besieged Towcester in 917 but its stone wall held until help came.'),
    ] },
  { id: 'mercia', title: "Æthelflæd's Mercia", land: 'MERCIA',
    blurb: "Alfred's daughter Æthelflæd, the Lady of the Mercians, built a chain of burhs and led her own armies.",
    burhs: [
      R('bridgnorth', 'Bridgnorth', 0.28, 0.62, 912, 0.5, 0.5, 0.55, 'Æthelflæd built a burh at Bridgnorth in 912 to stop Danish armies crossing the Severn.'),
      R('tamworth', 'Tamworth', 0.62, 0.48, 913, 0.35, 0.45, 0.4, 'Tamworth was the old royal centre of Mercia. Æthelflæd fortified it in 913 and died there in 918.'),
      R('stafford', 'Stafford', 0.45, 0.32, 9131, 0.4, 0.55, 0.45, 'Æthelflæd built the burh at Stafford in 913, on dry ground in the marshes of the River Sow.'),
      R('warwick', 'Warwick', 0.60, 0.72, 914, 0.45, 0.5, 0.5, 'Warwick began as one of Æthelflæd\'s burhs in 914.'),
      R('chirbury', 'Chirbury', 0.12, 0.45, 915, 0.3, 0.65, 0.6, 'A small burh near the Welsh border, built by Æthelflæd in 915.'),
      R('runcorn', 'Runcorn', 0.30, 0.12, 9151, 0.55, 0.45, 0.4, 'Runcorn guarded the Mersey crossing against Vikings from Ireland.'),
    ] },
  { id: 'danelaw', title: "Æthelstan's England", land: 'THE DANELAW',
    blurb: 'Æthelstan took York and became the first king of all the English. In 937 he beat a great alliance at Brunanburh.',
    burhs: [
      R('derby', 'Derby', 0.30, 0.70, 917, 0.4, 0.45, 0.5, 'Derby was one of the Five Boroughs of the Danelaw. Æthelflæd captured it in 917.'),
      R('leicester', 'Leicester', 0.45, 0.82, 918, 0.35, 0.4, 0.45, 'Leicester, another of the Five Boroughs, surrendered to Æthelflæd in 918 without a fight.'),
      R('nottingham', 'Nottingham', 0.48, 0.62, 920, 0.45, 0.5, 0.4, 'Edward built a second burh at Nottingham in 920, south of the River Trent.'),
      R('stamford', 'Stamford', 0.70, 0.78, 9181, 0.4, 0.45, 0.55, 'Stamford was one of the Five Boroughs. Its name means "stone ford".'),
      R('lincoln', 'Lincoln', 0.72, 0.48, 942, 0.3, 0.35, 0.55, 'Lincoln, the biggest of the Five Boroughs, had a Roman wall and a busy Danish mint.'),
      R('york', 'York', 0.50, 0.15, 927, 0.5, 0.45, 0.45, 'Jorvik (York) was a Viking kingdom. Æthelstan took it in 927.'),
    ] },
];
const KINGS = [
  ['Alfred the Great', '871–899'], ['Edward the Elder', '899–924'], ['Æthelflæd, Lady of the Mercians', '911–918'], ['Æthelstan', '924–939'],
  ['Edmund the Magnificent', '939–946'], ['Eadred', '946–955'], ['Edgar the Peaceful', '959–975'], ['Æthelred the Unready', '978–1016'],
  ['Edmund Ironside', '1016'], ['Edward the Confessor', '1042–1066'],
];
export function reignInfo(i) {
  const k = KINGS[i] || [`Heir of the House of Wessex (${i - KINGS.length + 1})`, 'after 1066'];
  const reg = REGIONS[i % REGIONS.length];
  return { i, king: k[0], years: k[1], region: reg, burhs: reg.burhs, camps: CAMPS[reg.id] || [], round: Math.floor(i / REGIONS.length) };
}
export const burhById = (id) => { for (const r of REGIONS) { const b = r.burhs.find(x => x.id === id) || (CAMPS[r.id] || []).find(x => x.id === id); if (b) return b; } return null; };
// how many Danes a camp holds: grows with its size and with each new reign
export const campPower = (c) => (8 + 7 * c.str) * (1 + 0.25 * (K.n ? K.n.reign : 0)); // 15 / 22 / 29 Danes in the first reign (my pick)
export const campLoot = (c) => Math.round(250 * c.str * (1 + 0.5 * (K.n ? K.n.reign : 0)) * renownMult());

// ---------------------------------------------------------------- the tech tree (kingdom-wide, kept when the crown passes)
export const TECHS = [
  { id: 'domboc', name: "Alfred's law code", cost: 5, desc: '+2 popularity every month in every burh.', fact: 'Alfred wrote a law book, the Domboc, collecting the best laws of the old kings.' },
  { id: 'fyrd', name: 'Split the fyrd', cost: 12, desc: 'Wheat and barley farms grow 50% more.', fact: 'Alfred split the fyrd in two: half at home on the farms, half on duty, so the harvest still got in.' },
  { id: 'hidage', name: 'The Burghal Hidage', cost: 25, desc: 'Tribute to the kingdom treasury ×2.', fact: 'The Burghal Hidage lists each burh and how many hides of land must send men to hold its walls.' },
  { id: 'ships', name: "Alfred's longships", cost: 40, desc: 'Danes rowing up the river lose 40% of their crews to your ships first.', fact: 'In 896 Alfred built ships "almost twice as long" as the Danish ones.' },
  { id: 'penny', name: 'The Alfred penny', cost: 60, desc: 'Tax silver ×2.', fact: 'Alfred reformed the coinage: heavier, better silver pennies, some minted in London.' },
  { id: 'school', name: 'The court school', cost: 90, desc: 'Learning from churches ×2.', fact: 'Alfred set up a school at court so that young nobles learned to read English, then Latin.' },
  { id: 'stone', name: 'Stone burhs', cost: 130, desc: 'Walls, gates and towers take half damage.', fact: 'Later burhs replaced earth and timber banks with stone walls, like the one that saved Towcester in 917.' },
  { id: 'shield', name: 'The shield wall', cost: 180, desc: 'Soldiers take 30% less damage.', fact: 'Saxon armies fought in a shield wall: overlapping shields, spears poking out between them.' },
  { id: 'horses', name: 'The mounted fyrd', cost: 250, desc: 'Soldiers move 30% faster.', fact: 'Saxon warriors rode to battle on horseback, then got off to fight on foot.' },
  { id: 'chronicle', name: 'The Anglo-Saxon Chronicle', cost: 350, desc: '+50% Renown when you pass the crown.', fact: "The Chronicle, started in Alfred's time, is a year-by-year history of England. It was kept going until 1154!" },
  { id: 'pastoral', name: 'Pastoral Care in English', cost: 500, desc: 'Churches make twice as many people happy and +1 popularity a month.', fact: 'Alfred translated Pope Gregory\'s Pastoral Care into English himself and sent a copy to every bishop.' },
];
// endless top of the tree: every level is +50% output for every trade
export const greatCost = (lv) => Math.ceil(800 * Math.pow(2.2, lv));

// ---------------------------------------------------------------- the officials (hired per burh)
export const OFFICIALS = [
  { id: 'portreeve', name: 'Port-reeve', cost: { silver: 150 }, desc: 'Every month sells whatever you have over the keep-limit at the market (needs a Market). Never sells the bread your people need, or the weapons your War Leader needs (from Shield Leader up).',
    fact: 'A port-reeve ran a town\'s market and collected the king\'s tolls.' },
  { id: 'wallward', name: 'Wall-ward', cost: { silver: 200, wood: 100 }, desc: 'Patches walls and buildings every month, even in the middle of a raid (costs a little wood and stone).',
    fact: 'Every hide of land owed men to repair the burh walls.' },
  { id: 'hayward', name: 'Hayward', cost: { silver: 250, wood: 150 }, desc: 'Builds wheat farms when bread runs short and houses when the town is full.',
    fact: 'A hayward looked after a village\'s hedges, fields and harvest.' },
  { id: 'ealdorman', name: 'Ealdorman', cost: { silver: 2000, stone: 300 }, desc: 'Sets bread and taxes for you each month, and doubles this burh\'s tribute to the treasury.',
    fact: 'An ealdorman ruled a whole shire for the king. The word became "alderman".' },
];

// ---------------------------------------------------------------- state
const blank = () => ({ held: {}, open: [BURHS[0].id], last: null, scen: {} });
export const K = { n: null }; // live copy of the saved kingdom ('htb-net')
export function load() {
  const n = store.get('htb-net', blank());
  n.treasury ??= 0; n.trT ??= Date.now(); n.learn ??= 0; n.tech ??= {}; n.great ??= 0; n.renown ??= 0; n.reign ??= 0; n.tribute ??= {};
  n.scen ??= {}; n.lead ??= {}; n.won ??= {}; n.held ??= {}; n.open ??= [reignInfo(n.reign).burhs[0].id];
  if (K.n) { for (const k of Object.keys(K.n)) delete K.n[k]; Object.assign(K.n, n); return K.n; } // refresh in place: old references stay live
  K.n = n; return n;
}
export const save = () => store.set('htb-net', K.n);
export const reign = () => reignInfo(K.n ? K.n.reign : 0);
export const has = (id) => !!(K.n && K.n.tech[id]);
export const renownMult = () => 1 + 0.1 * (K.n ? K.n.renown : 0);
export const greatMult = () => Math.pow(1.5, K.n ? K.n.great : 0);

// tribute: every held burh except the one you're playing pays silver per real minute, even while the game is closed (up to 8 hours)
export const OFFLINE_CAP_MIN = 480;
export function tributeRate(except) {
  let r = 0; for (const [k, v] of Object.entries(K.n.tribute)) if ((except == null || k !== tKey(except)) && v.held) r += v.rate;
  return Math.round(r * (has('hidage') ? 2 : 1));
}
// re-read the saved kingdom first, so two open tabs can't spend the same treasury or learning twice
export const fresh = () => load();
export function accrue(except) {
  const n = fresh(), now = Date.now(); if (now <= n.trT) return 0; // clock went backwards: never rewind the tribute time
  const mins = Math.min(OFFLINE_CAP_MIN, (now - n.trT) / 60000);
  const got = tributeRate(except) * mins; n.trT = now; n.treasury += got; save(); return got;
}
export const tKey = (id) => `${K.n.reign}:${id}`;
export function recordTribute(id, rate, held) { const k = tKey(id); const t = K.n.tribute[k] ||= { rate: 0, held: false }; t.rate = Math.max(1, Math.round(rate)); if (held) t.held = true; }
// every burh held in this reign pays, even if it was never saved after being held
export function syncTribute() { for (const [id, h] of Object.entries(K.n.held)) if (h.done) { const t = K.n.tribute[tKey(id)] ||= { rate: 20, held: true }; t.held = true; } }
export function takeTreasury(frac) { fresh(); const v = Math.floor(K.n.treasury * frac); K.n.treasury -= v; save(); return v; }

export function addLearning(v) { if (!K.n) return; fresh(); K.n.learn += v; save(); }
export function buyTech(id) {
  fresh(); const t = TECHS.find(x => x.id === id); if (!t || has(id)) return { ok: false, why: 'Already known' };
  if (K.n.learn < t.cost) return { ok: false, why: `You need ${t.cost} learning` };
  K.n.learn -= t.cost; K.n.tech[id] = 1; save(); return { ok: true, t };
}
export function buyGreat() {
  fresh(); const c = greatCost(K.n.great); if (K.n.learn < c) return { ok: false, why: `You need ${c} learning` };
  K.n.learn -= c; K.n.great++; save(); return { ok: true };
}

// passing the crown: once every burh of this reign is held
export const reignDone = () => reign().burhs.every(b => K.n.held[b.id]?.done);
export function renownGain() {
  const r = reign(); let g = 0;
  for (const b of [...r.burhs, ...r.camps]) { const h = K.n.held[b.id]; if (h) g += (h.done ? 5 : 0) + (h.raids || 0) + (h.legend ? 5 : 0); }
  return Math.round(g * (has('chronicle') ? 1.5 : 1));
}
export function passCrown() {
  const n = fresh(); const gain = renownGain(); syncTribute(); const old = [...reign().burhs, ...reign().camps];
  n.renown += gain; n.reign++; n.held = {}; n.won = {}; n.march = null; const nr = reign(); n.open = [nr.burhs[0].id]; n.last = null;
  if (save() === false) { fresh(); return { failed: true }; } // couldn't save: put everything back as it was // only clear the old towns once the new reign is safely saved
  for (const b of old) store.del('htb-save-' + b.id);
  return { gain, next: nr };
}
// Danes get greedier with every reign (my pick)
export const reignGreed = () => 1 + 0.6 * (K.n ? K.n.reign : 0);
