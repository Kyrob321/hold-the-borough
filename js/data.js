// Hold the Borough: game data. Numbers marked "my pick" are balance guesses Kyle can change here.
export const TW = 64, TH = 32;          // tile diamond at zoom 1 (CSS px)
export const ZPX = 39.2;                // screen px per 1 unit of height at zoom 1
export const MONTH_SECS = 30;
export const GREAT_MONTHS = 3;         // game months per great-building stage (and per upgrade) with a full crew; Kyle: keep it realistic
// Town fame (v2.6): decorations, paved streets, fine houses and great buildings add up; each level brings a reward. (my pick)
export const FAME = [
  { at: 0,   name: 'A quiet burh' },
  { at: 40,  name: 'Known in the shire', reward: 'Newcomers arrive 25% faster.' },
  { at: 120, name: 'Talk of Wessex', reward: 'Pilgrims and visitors: +1 silver a month for every 10 fame.' },
  { at: 250, name: 'A famous burh', reward: 'Travelling merchants: your Market and Mead Hall sell for 20% more.' },
  { at: 450, name: 'Jewel of Wessex', reward: 'The King sends gifts every few months.' },
  { at: 750, name: 'A legend', reward: '+5 Renown for your kingdom when the crown passes.' },
];
export const HOUSE_LV = [ // house levels: room and fame (level 1 = the plain house)
  { name: 'House', room: 8, fame: 0, sprite: 'b_house' },
  { name: 'Family House', room: 10, fame: 2, sprite: 'b_house_l2' },
  { name: "Thegn's House", room: 12, fame: 5, sprite: 'b_house_l3' },
];
export const CREW = 8;                 // most peasants on one great building's crew (haulers + builders)
export const MASTERS = {               // master craftsmen you can hire to join a crew (my pick on cost)
  mason:     { name: 'Master Mason', icon: '🪨', cost: { silver: 2500 }, for: ['minster', 'keep'] },
  carpenter: { name: 'Master Carpenter', icon: '🪚', cost: { silver: 2000 }, for: ['royalhall', 'meadhall'] },
};           // real seconds per game month at 1x speed (my pick)

export const RES = [
  { id: 'wood', name: 'Wood', icon: 'i_wood' },
  { id: 'stone', name: 'Stone', icon: 'i_stone' },
  { id: 'food', name: 'Bread', icon: 'i_food' },
  { id: 'barley', name: 'Barley', icon: 'i_barley' },
  { id: 'ale', name: 'Ale', icon: 'i_ale' },
  { id: 'spears', name: 'Spears', icon: 'i_spears' },
  { id: 'bows', name: 'Bows', icon: 'i_bows' },
  { id: 'swords', name: 'Swords', icon: 'i_swords' },
  { id: 'silver', name: 'Silver', icon: 'i_silver' },
];

// Buildings. w x h footprint in tiles. cat = build-menu tab. job = worker type.
export const B = {
  hall:       { name: "Alfred's Hall", w: 4, h: 3, sprite: 'b_hall', hp: 1600, house: 12, fixed: true,
                desc: 'The heart of your burh. If the Danes burn it, the game is lost.' },
  campfire:   { name: 'Campfire', w: 1, h: 1, sprite: 'b_campfire', hp: 99999, fixed: true, walk: true,
                desc: 'New folk arrive here. Idle peasants wait here for work or to be called to the fyrd.' },
  stockpile:  { name: 'Stockpile', w: 2, h: 2, sprite: 'b_stockpile', hp: 250, cost: { wood: 5 }, cat: 'industry', walk: true,
                desc: 'Wood, stone, barley, ale and weapons are carried here.' },
  woodcutter: { name: "Woodcutter's Hut", w: 1, h: 1, sprite: 'b_woodcutter', hp: 120, cost: { wood: 3 }, cat: 'industry', job: 'wood',
                desc: 'Chops the nearest tree and carries planks to the stockpile. Build it near woods!' },
  quarry:     { name: 'Stone Quarry', w: 2, h: 2, sprite: 'b_quarry', hp: 250, cost: { wood: 15 }, cat: 'industry', job: 'quarry', needStone: true,
                desc: 'Must sit on grey rocky ground. Cuts stone for walls, towers and the church.' },
  granary:    { name: 'Granary', w: 2, h: 2, sprite: 'b_granary', hp: 250, cost: { wood: 10 }, cat: 'food',
                desc: 'Bread is stored here. Your people eat from it every month.' },
  wheatfarm:  { name: 'Wheat Farm', w: 3, h: 3, sprite: 'b_wheatfarm', hp: 150, cost: { wood: 8 }, cat: 'food', job: 'farm', out: 'food', walk: true,
                desc: 'Grows wheat; the farmer bakes it into bread and carries it to the granary.' },
  barleyfarm: { name: 'Barley Farm', w: 3, h: 3, sprite: 'b_barleyfarm', hp: 150, cost: { wood: 12 }, cat: 'food', job: 'farm', out: 'barley', walk: true,
                desc: 'Grows barley for the alehouse.' },
  alehouse:   { name: 'Alehouse', w: 2, h: 2, sprite: 'b_alehouse', hp: 200, cost: { wood: 15, silver: 10 }, cat: 'food', job: 'brew',
                desc: 'Brews barley into ale. Ale makes everyone happier. (Saxons drank ale at almost every meal!)' },
  house:      { name: 'House', w: 2, h: 2, sprite: 'b_house', hp: 200, cost: { wood: 8 }, cat: 'town', house: 8,
                desc: 'Room for 8 more people.' },
  church:     { name: 'Minster Church', w: 3, h: 2, sprite: 'b_church', hp: 600, cost: { stone: 20, silver: 30 }, cat: 'town',
                desc: 'Blessings! Each church makes up to 25 people happier, and its monks copy books: 20 silver a month becomes Learning for the whole kingdom.' },
  market:     { name: 'Market', w: 2, h: 2, sprite: 'b_market', hp: 200, cost: { wood: 20 }, cat: 'town',
                desc: 'Buy and sell goods for silver.' },
  smithy:     { name: 'Smithy', w: 2, h: 2, sprite: 'b_smithy', hp: 250, cost: { wood: 20, silver: 15 }, cat: 'army', job: 'smith',
                desc: 'Turns wood (and silver) into spears, bows or swords. Tap it to choose which.' },
  muster:     { name: 'Muster Ground', w: 3, h: 3, sprite: 'b_muster', hp: 250, cost: { wood: 10 }, cat: 'army', walk: true,
                desc: 'Call up the fyrd! Turns idle peasants into soldiers if you have the weapons.' },
  palisade:   { name: 'Palisade', w: 1, h: 1, wall: 'pal', hp: 160, elev: 1.0, cost: { wood: 1 }, cat: 'walls', drag: true,
                desc: 'Sharpened stakes on an earth bank, just like a real burh. Blocks everyone, so add a gate. Troops climb up from a gate or tower. Drag to build a line.' },
  stonewall:  { name: 'Stone Wall', w: 1, h: 1, wall: 'stone', hp: 520, elev: 1.25, cost: { stone: 2 }, cat: 'walls', drag: true,
                desc: 'Much tougher than wood. Archers on top shoot further.' },
  woodgate:   { name: 'Wooden Gate', w: 1, h: 1, gate: 'wood', hp: 360, elev: 1.6, cost: { wood: 10 }, cat: 'walls',
                desc: 'Your folk walk through; Danes have to chop it down. Tap a wall piece to swap it for a gate. Troops climb onto the wall here.' },
  stonegate:  { name: 'Stone Gatehouse', w: 1, h: 1, gate: 'stone', hp: 1000, elev: 1.9, cost: { stone: 20 }, cat: 'walls',
                desc: 'A strong gate. Danes need a battering ram to break it quickly.' },
  watchtower: { name: 'Watchtower', w: 1, h: 1, sprite: 'b_watchtower', hp: 300, elev: 2.0, cost: { wood: 12 }, cat: 'walls', tower: true,
                desc: 'Put archers on top: they see and shoot much further.' },
  stonetower: { name: 'Stone Tower', w: 2, h: 2, sprite: 'b_stonetower', hp: 1400, elev: 2.6, cost: { stone: 30 }, cat: 'walls', tower: true,
                desc: 'A big tower. Troops on it shoot further and take less damage.' },
  // Great buildings (Phase H): endless burhs only, one of each per burh, built in 3 stages (see GREAT in game.js). cost = stage 1. (my pick on all numbers)
  minster:    { name: 'Great Minster', w: 4, h: 4, sprite: 'b_minster', hp: 3000, cat: 'great', job: 'build', great: true,
                stages: [{ wood: 600, stone: 400, silver: 500 }, { stone: 1500, silver: 1500 }, { stone: 2500, wood: 800, silver: 3000 }],
                cost: { wood: 600, stone: 400, silver: 500 },
                ups: [{ id: 'scriptorium', name: 'Scriptorium', icon: '📜', cost: { stone: 1200, silver: 2500 }, desc: 'Monks copying books: +50% Learning from the Minster.' },
                      { id: 'bells', name: 'Bell tower', icon: '🔔', cost: { wood: 800, stone: 600, silver: 1500 }, desc: 'The bells ring out when Danes are seen: raids are warned a month earlier, and +1 popularity a month.' }],
                desc: 'A great stone church with monks. When finished: +40 Learning a month for the kingdom, folk much happier (+4 a month), and wounded soldiers nearby heal fast.',
                fact: 'Alfred had important Latin books put into English, and sent a copy of one to every bishop in his kingdom.' },
  royalhall:  { name: 'Royal Hall', w: 5, h: 4, sprite: 'b_royalhall', hp: 2500, cat: 'great', job: 'build', great: true,
                stages: [{ wood: 1200, silver: 800 }, { wood: 2000, stone: 400, silver: 2000 }, { wood: 1500, silver: 5000 }],
                cost: { wood: 1200, silver: 800 },
                ups: [{ id: 'tapestry', name: 'Tapestries', icon: '🧵', cost: { silver: 4000 }, desc: 'Fine hangings for the hall: King Alfred comes to feast twice as often.' },
                      { id: 'cellar', name: 'Mead cellar', icon: '🍯', cost: { wood: 1000, ale: 300, silver: 1500 }, desc: 'Plenty to drink: each feast lasts twice as long.' }],
                desc: "A king's feasting hall. When finished: this burh's taxes and its tribute to the treasury go up by half, and King Alfred comes to feast every few months (happy folk, and your soldiers fight harder for a month).",
                fact: 'Alfred and his household moved from royal estate to royal estate all year, eating the food each one had stored up.' },
  meadhall:   { name: 'Mead Hall & Market', w: 4, h: 3, sprite: 'b_meadhall', hp: 1800, cat: 'great', job: 'build', great: true,
                stages: [{ wood: 800, silver: 500 }, { wood: 1500, silver: 1200, ale: 150 }, { wood: 1000, silver: 3000 }],
                cost: { wood: 800, silver: 500 },
                ups: [{ id: 'mint', name: 'Mint', icon: '🪙', cost: { stone: 600, silver: 3000 }, desc: 'Strike your own silver pennies: +3 silver a month for every person in the burh.' },
                      { id: 'wharf', name: 'Trading wharf', icon: '🛶', cost: { wood: 2000, silver: 2000 }, desc: 'Boats bring more traders: sells 40% of your spare goods each month instead of 25%.' }],
                desc: 'A busy hall where traders meet. When finished: every month it sells a share of your spare goods for silver at good prices (no Market needed), and each barrel of ale cheers twice as many folk.',
                fact: "Alfred's burhs were market towns too. Many had a mint where silver pennies were struck." },
  keep:       { name: 'Stone Keep', w: 3, h: 3, sprite: 'b_keep', hp: 8000, elev: 3.2, tower: true, cat: 'great', job: 'build', great: true,
                stages: [{ stone: 800, wood: 300 }, { stone: 2000 }, { stone: 3000, silver: 1500 }],
                cost: { stone: 800, wood: 300 },
                ups: [{ id: 'loft', name: 'Archer loft', icon: '🏹', cost: { wood: 1500, stone: 800 }, desc: 'A timber fighting gallery on top: the keep shoots twice as fast.' },
                      { id: 'curtain', name: 'Curtain wall', icon: '🛡', cost: { stone: 3000, silver: 1000 }, desc: 'A stone wall round its foot: +50% hit points, its archers reach 12 tiles instead of 9, and they shoot fire arrows at longships on the river.' }],
                desc: 'A huge stone stronghold. When finished: its own archers shoot any Dane in range, soldiers on it or beside it heal, and troops can stand on top (they shoot far and are hard to hit).',
                fact: 'The Burghal Hidage, a list from about 914, says how many men each burh needed: four men for every pole (about 5 m) of wall.' },
  // Town looks (v2.6): endless burhs only. fame = Town fame it adds (see FAME). Paths and streets are drawn like walls and change the ground. (my pick on numbers)
  path:       { name: 'Dirt Path', w: 1, h: 1, cost: { wood: 1 }, cat: 'decor', drag: true, ground: 'road', fame: 0,
                desc: 'A beaten earth path. Folk walk a little faster on it. Drag to lay a line. You can pave it later.' },
  street:     { name: 'Paved Street', w: 1, h: 1, cost: { stone: 3 }, cat: 'decor', drag: true, ground: 'pave', fame: 1,
                desc: 'Stone paving: folk walk much faster on it, and it adds to Town fame (1 a tile for the first 60). Houses beside it grow finer. Drag to lay a line (also over dirt paths).' },
  torch:      { name: 'Torch Post', w: 1, h: 1, sprite: 'b_torch', hp: 60, cost: { wood: 15 }, cat: 'decor', fame: 2, light: 1, deco: true,
                desc: 'Lights up the street when the sun goes down. +2 Town fame.' },
  banner:     { name: 'Banner Pole', w: 1, h: 1, sprite: 'b_banner', hp: 60, cost: { wood: 20, silver: 30 }, cat: 'decor', fame: 4, deco: true,
                desc: 'The blue banner of your burh. +4 Town fame.' },
  brazier:    { name: 'Iron Brazier', w: 1, h: 1, sprite: 'b_brazier', hp: 120, cost: { stone: 20, silver: 40 }, cat: 'decor', fame: 6, light: 2, deco: true,
                desc: 'A big fire basket that glows brightly at night. +6 Town fame.' },
  well:       { name: 'Covered Well', w: 1, h: 1, sprite: 'b_well', hp: 200, cost: { wood: 60, stone: 80 }, cat: 'decor', fame: 10, deco: true,
                desc: 'Clean water close to home. Houses near it grow finer. +10 Town fame.' },
  cross:      { name: 'Stone Cross', w: 1, h: 1, sprite: 'b_cross', hp: 400, cost: { stone: 150, silver: 100 }, cat: 'decor', fame: 20, deco: true,
                desc: 'A tall carved cross where folk gather to pray and hear news. +20 Town fame.',
                fact: 'Saxon stone crosses were carved with vines, beasts and Bible stories, and once brightly painted. Some, like the Ruthwell Cross, still stand.' },
  dragon:     { name: 'Dragon Standard', w: 1, h: 1, sprite: 'b_dragon', hp: 150, cost: { wood: 80, silver: 250 }, cat: 'decor', fame: 25, deco: true,
                desc: 'The golden dragon of Wessex on a red banner, flying high. +25 Town fame.',
                fact: 'Old chronicles say the kings of Wessex fought under a golden dragon banner. The white horse carved on the hill at Uffington is much older than Alfred.' },
  statue:     { name: 'Statue of Alfred', w: 2, h: 2, sprite: 'b_statue', hp: 1200, cost: { stone: 400, silver: 600 }, cat: 'decor', fame: 60, deco: true,
                desc: 'King Alfred in stone, sword raised. Visitors come from far away to see it. +60 Town fame.',
                fact: 'There really is a big statue of Alfred in Winchester, but it was put up in 1901, a thousand years after he died.' },
  // scenario-only
  danetent:   { name: 'Danish Tent', w: 1, h: 1, sprite: 'b_danetent', hp: 150, fixed: true, dane: true, desc: 'Part of the Danish siege camp.' },
  jarlhall:   { name: "Jarl's Longhouse", w: 4, h: 3, sprite: 'b_hall', hp: 900, fixed: true, dane: true, desc: 'The Danish jarl\'s hall in the middle of his camp. Burn it and the camp is broken.' },
  hearth:     { name: "The Swineherd's Hearth", w: 1, h: 1, sprite: 'b_hearth', hp: 99999, fixed: true, walk: true,
                desc: "Where the swineherd's wife bakes her cakes. Don't let them burn!" },
};

export const CATS = [
  { id: 'industry', name: 'Work', icon: 'b_woodcutter' },
  { id: 'food', name: 'Food', icon: 'b_wheatfarm' },
  { id: 'town', name: 'Town', icon: 'b_house' },
  { id: 'walls', name: 'Walls', icon: 'w_pal_10' },
  { id: 'army', name: 'Army', icon: 'b_muster' },
  { id: 'great', name: 'Great', icon: 'b_minster' },
  { id: 'decor', name: 'Decor', icon: 'b_dragon' },
];

// Units. hp, dmg per hit, cd = seconds between hits, range in tiles, speed tiles/sec. (my pick)
// veterans: soldiers earn experience (a Dane felled +3, a raid lived through +2) and get a little better at each rank
export const RANKS = [{ xp: 0, name: 'Recruit', icon: '' }, { xp: 5, name: 'Seasoned', icon: '▲' }, { xp: 15, name: 'Veteran', icon: '▲▲' }, { xp: 30, name: 'Hardened', icon: '▲▲▲' }];
export const RANK_BONUS = 0.08; // +8% damage and health for each rank
export const rankOf = (u) => { let r = 0; RANKS.forEach((k, i) => { if ((u.xp || 0) >= k.xp) r = i; }); return r; };
// a Hardened soldier can be raised to an elite (endless)
export const RAISE = {
  hearth: { from: ['spearman', 'thegn'], cost: { silver: 300, swords: 1 } },
  rider:  { from: ['thegn'], cost: { silver: 250 } },
};
export const HEROES = [{ id: 'odda', raids: 3 }, { id: 'aethelred', raids: 6 }, { id: 'aethelflaed', raids: 10 }];
export const HERO_BACK = 90; // seconds a fallen hero needs to get better
export const LEVY_MAX = 6;
export const U = {
  peasant:   { name: 'Peasant', side: 0, hp: 25, dmg: 2, cd: 1.2, range: 1, speed: 1.6, sprite: 'peasant' },
  peasant2:  { name: 'Peasant', side: 0, hp: 25, dmg: 2, cd: 1.2, range: 1, speed: 1.6, sprite: 'peasant2' },
  // townsfolk who just bring the great buildings to life (role 'amb': not counted, not attacked, not saved)
  monk:      { name: 'Monk', side: 0, hp: 25, dmg: 0, cd: 1, range: 1, speed: 0.9, sprite: 'monk', desc: 'A monk of the Great Minster, off to copy books or ring the bell.' },
  mason:     { name: 'Master craftsman', side: 0, hp: 25, dmg: 0, cd: 1, range: 1, speed: 1.2, sprite: 'mason', desc: 'A master craftsman you hired. He works as fast as three men, and the building will be master-built.' },
  trader:    { name: 'Trader', side: 0, hp: 25, dmg: 0, cd: 1, range: 1, speed: 1.0, sprite: 'peasant2', desc: 'A trader selling at the Mead Hall\'s stalls.' },
  spearman:  { name: 'Fyrd Spearman', plural: 'Spearmen', side: 0, hp: 70, dmg: 8, cd: 1.0, range: 1, speed: 1.5, sprite: 'spearman', wall: true,
               cost: { spears: 1 }, desc: 'Cheap and sturdy. Every free man owed service in the fyrd.' },
  archer:    { name: 'Archer', plural: 'Archers', side: 0, hp: 40, dmg: 6, cd: 1.4, range: 6, speed: 1.6, sprite: 'archer',
               cost: { bows: 1, silver: 2 }, desc: 'Shoots from range. Best on walls and towers.' },
  thegn:     { name: 'Thegn', plural: 'Thegns', side: 0, hp: 140, dmg: 15, cd: 1.0, range: 1, speed: 1.35, sprite: 'thegn', wall: true,
               cost: { swords: 1, silver: 10 }, desc: "A king's warrior in mail. Tough and deadly." },
  alfred:    { name: 'King Alfred', plural: 'Alfred', side: 0, hp: 260, dmg: 18, cd: 0.9, range: 1, speed: 1.5, sprite: 'alfred', hero: true,
               desc: 'Troops near Alfred hit 25% harder. If he falls he is back after a nap (in endless mode).' },
  // elites (endless): raised from Hardened veterans, paid a little silver every month
  hearth:    { name: 'Hearth-guard', plural: 'Hearth-guard', side: 0, hp: 260, dmg: 18, cd: 1.0, range: 1, speed: 1.3, sprite: 'hearth', elite: true, upkeep: 3, armour: 0.75, wall: true,
               desc: "The king's own household warriors, with a great Dane axe and a big shield. Very hard to kill. Costs 3 silver a month." },
  rider:     { name: 'Mounted Thegn', plural: 'Mounted Thegns', side: 0, hp: 170, dmg: 17, cd: 0.9, range: 1, speed: 1.35, ride: 2.2, sprite: 'rider', fightSprite: 'thegn', elite: true, upkeep: 4,
               desc: 'A thegn with a horse. He rides fast to wherever the fight is, then gets down to fight on foot. Costs 4 silver a month.' },
  // named heroes (endless): they join as your burh survives raids, and come back if they fall
  odda:      { name: 'Odda of Devon', plural: 'Odda', side: 0, hp: 230, dmg: 16, cd: 0.95, range: 1, speed: 1.45, sprite: 'odda', hero: true, named: true, power: 'Troops near him hit 20% harder and slowly heal.',
               desc: 'Ealdorman of Devon. In 878 he beat a Danish army at Cynuit and took their raven banner. Troops near him hit 20% harder and slowly heal.' },
  aethelred: { name: 'Æthelred of Mercia', plural: 'Æthelred', side: 0, hp: 220, dmg: 15, cd: 0.95, range: 1, speed: 1.45, sprite: 'aethelred', hero: true, named: true, power: 'In a raid he calls idle peasants near him to grab a spear and fight.',
               desc: "Lord of the Mercians and Alfred's son-in-law. In a raid he calls idle peasants near him to grab a spear and fight (up to 6). They go back to work afterwards." },
  aethelflaed: { name: 'Æthelflæd', plural: 'Æthelflæd', side: 0, hp: 210, dmg: 14, cd: 0.95, range: 1, speed: 1.5, sprite: 'aethelflaed', hero: true, named: true, power: 'Walls, gates and towers near her repair themselves, even in a fight.',
               desc: "Alfred's eldest daughter, later the Lady of the Mercians, who built a ring of burhs. Walls, gates and towers near her repair themselves, even in a fight." },
  raider:    { name: 'Danish Raider', side: 1, hp: 55, dmg: 8, cd: 1.0, range: 1, speed: 1.45, sprite: 'raider', power: 1 },
  danearcher:{ name: 'Shieldmaiden Archer', side: 1, hp: 34, dmg: 5, cd: 1.5, range: 5, speed: 1.5, sprite: 'danearcher', power: 1.2 },
  berserker: { name: 'Berserker', side: 1, hp: 100, dmg: 14, cd: 0.8, range: 1, speed: 1.9, sprite: 'berserker', power: 2.2 },
  guthrum:   { name: 'Guthrum the Dane', side: 1, hp: 520, dmg: 22, cd: 1.0, range: 1, speed: 1.3, sprite: 'guthrum', power: 8, hero: true },
  jarl:      { name: 'Danish Jarl', side: 1, hp: 380, dmg: 18, cd: 1.0, range: 1, speed: 1.3, sprite: 'guthrum', power: 6, hero: true },
  sram:      { name: 'Saxon Ram', plural: 'Rams', side: 0, hp: 300, dmg: 60, cd: 2.0, range: 1, speed: 0.75, sprite: 'ram', ram: true,
               desc: 'Smashes Danish gates and walls fast, but it cannot fight. Keep your men around it!' },
  ram:       { name: 'Battering Ram', side: 1, hp: 320, dmg: 60, cd: 2.0, range: 1, speed: 0.7, sprite: 'ram', power: 3, ram: true },
};

export const RATIONS = [
  { name: 'No bread', eat: 0, pop: -8 },
  { name: 'Half bread', eat: 0.5, pop: -4 },
  { name: 'Normal', eat: 1, pop: 2 },
  { name: 'Extra', eat: 1.5, pop: 5 },
];
export const TAXES = [
  { name: 'Gifts (bribe)', rate: -0.8, pop: 5 },
  { name: 'No tax', rate: 0, pop: 1 },
  { name: 'Low tax', rate: 0.6, pop: -1 },
  { name: 'Fair tax', rate: 1.0, pop: -3 },
  { name: 'High tax', rate: 1.5, pop: -6 },
  { name: 'Cruel tax', rate: 2.2, pop: -11 },
];

export const MARKET = { // buy, sell prices in silver per unit (my pick)
  wood: [2, 1], stone: [3, 1], food: [3, 1], barley: [2, 1], ale: [4, 2], spears: [10, 5], bows: [14, 7], swords: [30, 15],
};

// Old English month names (the Venerable Bede wrote them down around 725!)
export const MONTHS = [
  ['Æfterra Gēola', 'January'], ['Solmōnaþ', 'February: "mud month"'], ['Hrēþmōnaþ', 'March'],
  ['Ēosturmōnaþ', 'April'], ['Þrimilcemōnaþ', 'May: "three-milkings month"'], ['Ǣrra Līþa', 'June'],
  ['Æfterra Līþa', 'July'], ['Weodmōnaþ', 'August: "weed month"'], ['Hāligmōnaþ', 'September: "holy month"'],
  ['Winterfylleþ', 'October'], ['Blōtmōnaþ', 'November: "sacrifice month"'], ['Ǣrra Gēola', 'December'],
];

export const FACTS = [
  "Real Vikings didn't wear horned helmets. These Danes just think horns look cool.",
  'A "burh" was a fortified town. It is where the word "borough" comes from.',
  'Alfred built a ring of burhs so no village in Wessex was more than about 20 miles (a day\'s march) from safety.',
  'The Burghal Hidage lists Alfred\'s burhs: each needed 4 men for every pole (about 5 m) of wall.',
  'In 878 Guthrum attacked Chippenham over Twelfth Night, when Alfred\'s court was busy feasting.',
  'Alfred hid in the marshes of Athelney in Somerset and fought back from there.',
  'The legend says Alfred was told to watch some cakes, got distracted, and let them burn.',
  'At Edington in 878 Alfred beat Guthrum, who was then baptised with Alfred as his godfather.',
  'Danegeld was silver paid to Vikings to go away. They usually came back for more.',
  'In 885 the Danes besieged Rochester, but fled to their ships when Alfred arrived, leaving their horses.',
  'Alfred split the fyrd in two: half at home on the farms, half on duty, so the crops still got harvested.',
  'Alfred built new longer ships to fight the Danes at sea. Some say he founded the English navy.',
  'Shieldmaidens appear in Norse sagas. Nobody is sure how many were real, but they make a great story.',
  'Ale was safer to drink than river water, so Saxon families drank it every day, even kids (a weak kind!).',
  'A "thegn" was a noble who served the king in war and got land in return.',
  'The Danes called the part of England they ruled the Danelaw.',
  'Winchester was Alfred\'s chief town, and it was laid out on a grid that you can still see today.',
  'Old English month names: November was Blōtmōnaþ, "sacrifice month", when spare animals were slaughtered.',
];

export const SILLY = {
  arrive: ['A swineherd wanders in, smelling strongly of pig.', 'A family arrives with two goats and a very loud baby.',
    'A monk turns up and asks where the scriptorium is.', 'A cousin of a cousin of the reeve moves in.'],
  leave: ['Somebody stomped off, muttering about the bread.', 'A family left for Mercia. "At least they have ale there."'],
  victory: ['The Danes run back to their boats!', 'Victory! The fyrd celebrates with far too much ale.',
    'The raiders flee, leaving a surprising number of left shoes.'],
  danegeld: ['Guthrum counts the silver twice, grins, and sails off. He will be back.',
    'The Danes take the silver and promise to never come back. (They are lying.)'],
  events: [
    { t: 'A wandering monk blesses the burh.', pop: 3 },
    { t: 'Rats got into the granary! They were very well fed.', food: -0.15 },
    { t: 'A travelling bard sings about how great your burh is.', pop: 2 },
    { t: 'Someone saw a "dragon" over the hills. It was a kite. Everyone is nervous anyway.', pop: -2 },
    { t: 'A merchant from Frisia pays a toll in silver.', silver: 25 },
    { t: 'The wheat crop is extra good this month!', food: 15 },
    { t: 'King Alfred tried to invent a candle clock and set fire to his beard. Morale is up (people laughed).', pop: 2 },
    { t: 'Wolves stole three sheep. The sheep were not missed by the sheep.', pop: -1 },
  ],
};

export const BURHS = [ // the burh network (endless mode). x,y on the Wessex map image (0..1)
  { id: 'winchester', name: 'Winchester', x: 0.62, y: 0.52, seed: 11, river: 0.35, forest: 0.45, stone: 0.5,
    fact: "Alfred's chief town. Its Roman walls were rebuilt and its streets laid out in a grid." },
  { id: 'wallingford', name: 'Wallingford', x: 0.68, y: 0.30, seed: 23, river: 0.25, forest: 0.55, stone: 0.35,
    fact: 'A burh guarding a ford over the Thames. Its earth banks still stand today.' },
  { id: 'wareham', name: 'Wareham', x: 0.48, y: 0.78, seed: 37, river: 0.6, forest: 0.4, stone: 0.4,
    fact: 'Guthrum seized Wareham in 876. Alfred later made it a burh with huge earth walls.' },
  { id: 'exeter', name: 'Exeter', x: 0.18, y: 0.72, seed: 41, river: 0.45, forest: 0.5, stone: 0.6,
    fact: 'The Danes hid in Exeter in 877 until a storm wrecked 120 of their ships.' },
  { id: 'lydford', name: 'Lydford', x: 0.12, y: 0.55, seed: 53, river: 0.7, forest: 0.6, stone: 0.7,
    fact: 'A tiny burh on a rocky spur at the edge of Dartmoor.' },
  { id: 'oxford', name: 'Oxford', x: 0.76, y: 0.13, seed: 67, river: 0.3, forest: 0.4, stone: 0.3,
    fact: 'First written about in 912, when it was a burh on the edge of Wessex.' },
];
export const RAIDS_TO_UNLOCK = 5; // raids survived at a burh before the next site opens (my pick)

// ---------------------------------------------------------------- growth (see PROGRESSION.md)
// Big numbers: 1,234 → 1.2K → 3.4M → 5.6B ...
export function fmt(n) {
  n = Math.floor(n); const a = Math.abs(n);
  if (a < 10000) return String(n);
  const units = ['K', 'M', 'B', 'T', 'Qa', 'Qi']; let u = -1, v = a;
  while (v >= 1000 && u < units.length - 1) { v /= 1000; u++; }
  return (n < 0 ? '-' : '') + (v < 100 ? v.toFixed(1).replace(/\.0$/, '') : Math.floor(v)) + units[u];
}

// Tool ladders: each trade gets better tools. Output ×2 per level, cost ×3 per level (my pick).
// After the named steps it keeps going as "Master I, II, III..." forever.
export const LADDERS = {
  wood:   { name: 'Woodcutting', for: ['woodcutter'], icon: 'b_woodcutter', what: 'wood per trip',
            steps: ['Hand axe', 'Iron axe', 'Two-man saw', 'Saw pit', 'Ox carts', 'Water sawmill', 'Royal forest', 'Timber guild'], base: { wood: 25, silver: 20 } },
  stone:  { name: 'Quarrying', for: ['quarry'], icon: 'b_quarry', what: 'stone per trip',
            steps: ['Bare hands', 'Iron pick', 'Iron wedges', 'Wooden crane', 'Ox sledges', 'Treadwheel crane', 'Stone guild'], base: { wood: 40, stone: 15, silver: 25 } },
  wheat:  { name: 'Wheat farming', for: ['wheatfarm'], icon: 'b_wheatfarm', what: 'bread per harvest',
            steps: ['Hoe', 'Ox plough', 'Heavy plough', 'Three-field rotation', 'Watermill', 'Royal estate', 'Shire granaries'], base: { wood: 30, food: 40, silver: 20 } },
  barley: { name: 'Barley farming', for: ['barleyfarm'], icon: 'b_barleyfarm', what: 'barley per harvest',
            steps: ['Hoe', 'Ox plough', 'Malting floor', 'Drying kiln', 'Abbey fields', 'Royal maltings'], base: { wood: 30, barley: 15, silver: 20 } },
  ale:    { name: 'Brewing', for: ['alehouse'], icon: 'b_alehouse', what: 'ale per brew',
            steps: ['Clay pot', 'Big vat', 'Brewhouse', 'Mead hall', 'Royal brewers', 'Legendary ale'], base: { wood: 30, ale: 10, silver: 30 } },
  smith:  { name: 'Smithing', for: ['smithy'], icon: 'b_smithy', what: 'weapons per batch',
            steps: ['Anvil', 'Bellows', 'Charcoal forge', 'Water hammer', 'Armoury', "Weland's forge"], base: { wood: 40, stone: 20, silver: 40 } },
  homes:  { name: 'Homes and trade', for: ['house', 'market'], icon: 'b_house', what: 'tax silver per person',
            steps: ['Wattle huts', 'Longhouses', 'Hall-houses', 'Craft workshops', 'Merchant quarter', 'Mint'], base: { wood: 50, stone: 10, silver: 40 } },
  learn:  { name: 'Scholarship', for: ['church'], icon: 'b_church', what: 'learning per church (uses more silver too)',
            steps: ['Wax tablets', 'Quill and ink', 'Vellum books', 'A library', 'Court school', 'Winchester scriptorium'], base: { stone: 20, silver: 80 } },
  arms:   { name: 'Arms and mail', for: ['muster'], icon: 'b_muster', what: 'soldier strength', f: 1.25,
            steps: ['Seax and shield', 'Leather caps', 'Iron helmets', 'Mail shirts', 'Long shields', 'Shield wall drill', "King's huscarls"], base: { wood: 40, stone: 20, silver: 60 } },
};
export const ladderOf = (type) => Object.keys(LADDERS).find(k => LADDERS[k].for.includes(type));
export const ladderMult = (lv, id) => Math.pow((id && LADDERS[id].f) || 2, lv || 0);
export function ladderCost(id, lv) { const c = {}; for (const [k, v] of Object.entries(LADDERS[id].base)) c[k] = Math.ceil(v * Math.pow(3, lv || 0)); return c; }
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export function stepName(id, lv) { const s = LADDERS[id].steps; return lv < s.length ? s[lv] : `Master ${ROMAN[(lv - s.length) % 10]}${lv - s.length >= 10 ? '+' + Math.floor((lv - s.length) / 10) : ''}`; }

// Land: endless burhs sit on a 100×100 map; you start with the middle 56×56 and claim more hides outward (my pick).
export const LAND = { W: 100, off: 22, step: 6, base: { silver: 200, wood: 150, stone: 40 }, grow: 2.6 };
export function claimCost(n) { const c = {}; for (const [k, v] of Object.entries(LAND.base)) c[k] = Math.ceil(v * Math.pow(LAND.grow, n)); return c; }
