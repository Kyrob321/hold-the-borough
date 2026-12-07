// Leaders: expensive people you buy who then do a part of the game for you, getting better as you promote them.
// They serve the whole kingdom (kept between burhs and when the crown passes) and are paid for from the burh you're in.
// Each starts low and is promoted rank by rank; at the top rank a skill tree opens, then endless "veteran" levels.
// (PROGRESSION.md, round 2. Phase E: the war general. Numbers are my picks, change anytime.)
import { K, save, fresh } from './kingdom.js';

// ---------------------------------------------------------------- the war general
export const GENERAL = {
  id: 'general', name: 'War Leader', icon: '🛡',
  blurb: 'A fighting man you raise from the ranks. He commands your army in raids, so you don\'t have to.',
  ranks: [
    { name: 'Soldier', cost: { silver: 300, spears: 5 }, power: 'Muster: when Danes attack, idle troops gather between the Hall and the Danes.',
      fact: 'Every free man could be called to the fyrd, the shire\'s army.' },
    { name: 'Shield Leader', cost: { silver: 1500, spears: 20 }, power: 'Calls up soldiers to keep the army at the size you pick, and wounded troops heal between fights.',
      fact: 'Saxon soldiers fought in a shield wall, and the man beside you was your shield.' },
    { name: 'Captain', cost: { silver: 6000, bows: 30 }, power: 'Archers to the walls: when a raid is coming, archers climb the wall nearest the Danes.',
      fact: 'Alfred split the fyrd so half was always ready to fight.' },
    { name: 'Thegn', cost: { silver: 20000, swords: 20 }, power: 'Badly wounded soldiers fall back to the Hall to heal instead of dying.',
      fact: 'A thegn was a noble warrior who held land from the king and fought for him.' },
    { name: 'Ealdorman', cost: { silver: 75000, swords: 60 }, power: 'Hunt them down: troops chase the last Danes anywhere in the burh, then march home.',
      fact: 'Ealdormen led each shire\'s men to war. Ealdorman Odda beat the Danes at Countisbury in 878.' },
    { name: 'War Leader', cost: { silver: 250000, swords: 150 }, power: 'Opens his skill tree (1 point now, 1 more each veteran level).',
      fact: 'The Old English for an army leader was "heretoga", the leader of the host.' },
  ],
  // every rank also drills the men: +5% soldier strength per rank and veteran level
  vetCost: (lv) => ({ silver: Math.round(500000 * Math.pow(2.5, lv)), swords: Math.round(200 * Math.pow(1.6, lv)) }),
  tree: [
    { id: 'atk', name: 'Attack', desc: 'Meet the Danes head on and make them pay.', nodes: [
      { id: 'field', name: 'Meet them in the field', desc: 'He gathers the army further out, to catch the Danes before they reach your buildings.' },
      { id: 'fury', name: 'Fury', desc: 'Soldiers hit 25% harder.' },
      { id: 'plunder', name: 'Plunder', desc: 'Each Dane killed drops 5 silver, and raid plunder is ×3.' },
      { id: 'ride', name: 'Ride them down', desc: 'Soldiers move 25% faster.' },
    ] },
    { id: 'def', name: 'Defence', desc: 'Hold the walls and lose nobody.', nodes: [
      { id: 'line', name: 'Hold the line', desc: 'Soldiers take 20% less damage.' },
      { id: 'eyes', name: 'Sharp eyes', desc: 'Archers shoot 2 tiles further and 30% harder.' },
      { id: 'healers', name: 'Field healers', desc: 'Wounded troops heal 3× faster and fall back sooner.' },
      { id: 'iron', name: 'Iron-bound gates', desc: 'Walls, gates and towers take half damage.' },
    ] },
  ],
};
// ---------------------------------------------------------------- Phase F: the master builder, wall master and steward
const vc = (base, extra) => (lv) => ({ silver: Math.round(base * Math.pow(2.5, lv)), ...extra(lv) });
export const BUILDER = {
  id: 'builder', name: 'Master Builder', icon: '🔨',
  blurb: 'A worker you raise to master. He grows the town for you: farms, houses, workshops, and rebuilds what the Danes burn.',
  ranks: [
    { name: 'Labourer', cost: { silver: 250, wood: 100 }, power: 'Builds wheat farms when bread runs short and houses when the town is full.', fact: 'A hayward looked after a village\'s fields and hedges.' },
    { name: 'Carpenter', cost: { silver: 1200, wood: 400 }, power: 'Keeps you in wood and stone: builds woodcutters when wood runs low, and a quarry.', fact: 'Most Saxon buildings were timber, with thatched roofs.' },
    { name: 'Wright', cost: { silver: 5000, wood: 1500 }, power: 'Builds the workshops: barley farm, alehouse, smithy and market as the town grows.', fact: 'A wright was any maker: a wheelwright, a shipwright, a wainwright.' },
    { name: 'Master Wright', cost: { silver: 18000, wood: 5000, stone: 1000 }, power: 'Rebuilds anything the Danes burn down, as soon as they\'re gone.', fact: 'Burned burhs were rebuilt fast: London was resettled by Alfred in 886.' },
    { name: "King's Wright", cost: { silver: 60000, wood: 15000, stone: 4000 }, power: 'All buildings cost 20% less.', fact: 'Alfred\'s biographer Asser praised his "royal halls and chambers of stone and wood".' },
    { name: 'Master Builder', cost: { silver: 200000, wood: 40000, stone: 12000 }, power: 'Opens his skill tree.', fact: 'Big Saxon stone buildings were rare: the minster churches were the grandest.' },
  ],
  vetCost: vc(400000, (lv) => ({ wood: Math.round(60000 * Math.pow(2, lv)) })),
  tree: [
    { id: 'speed', name: 'Speed', icon: '⚡', desc: 'Grow the town fast.', nodes: [
      { id: 'quick', name: 'Quick hands', desc: 'He checks on the town every 10 seconds, not once a month, and great buildings go up 25% faster.' },
      { id: 'bighouse', name: 'Big houses', desc: 'Each house holds 4 more people.' },
      { id: 'fastfeet', name: 'Brisk workers', desc: 'Peasants walk 25% faster.' },
      { id: 'boom', name: 'Boom town', desc: 'New folk arrive twice as fast.' } ] },
    { id: 'grand', name: 'Grand plans', icon: '🏛', desc: 'Build cheaper and stronger.', nodes: [
      { id: 'thrift', name: 'Thrift', desc: 'Buildings cost another 25% less.' },
      { id: 'sturdy', name: 'Sturdy beams', desc: 'Town buildings have 50% more health.' },
      { id: 'goodstone', name: 'Good stone', desc: 'Quarries and woodcutters bring back 50% more.' },
      { id: 'royalworks', name: 'Royal works', desc: 'Claiming more hides costs half.' } ] },
  ],
};
export const WALLER = {
  id: 'waller', name: 'Wall Master', icon: '🧱',
  blurb: 'A ditch-digger you raise to master of the walls. He repairs, rings the town with a wall, adds towers, and turns timber to stone.',
  ranks: [
    { name: 'Ditch-digger', cost: { silver: 300, wood: 150 }, power: 'Patches damaged walls and buildings every month, even during raids.', fact: 'Every burh had a ditch outside its bank, dug by the men of the shire.' },
    { name: 'Wall-ward', cost: { silver: 1500, wood: 600 }, power: 'Builds a palisade ring round the whole town, with gates on every side, a few pieces each month.', fact: 'The Burghal Hidage says each pole of wall needed four men to hold it.' },
    { name: 'Gate-keeper', cost: { silver: 6000, wood: 2000 }, power: 'Puts watchtowers on the corners of the ring.', fact: 'Burh gates were shut at night, and strangers had to state their business.' },
    { name: 'Tower-ward', cost: { silver: 20000, stone: 3000 }, power: 'Repairs walls all the time during raids, not just once a month.', fact: 'Repairing the burh wall was one of the three duties every landholder owed.' },
    { name: 'Burh-reeve', cost: { silver: 70000, stone: 10000 }, power: 'Turns his ring\'s palisade into stone wall and its wooden gates into stone gatehouses when there is stone to spare.', fact: 'Later burhs like Wareham and Towcester had their earth banks faced with stone.' },
    { name: 'Wall Master', cost: { silver: 220000, stone: 30000 }, power: 'Opens his skill tree.', fact: 'Some burh walls still stand today: you can walk on Wareham\'s.' },
  ],
  vetCost: vc(450000, (lv) => ({ stone: Math.round(40000 * Math.pow(2, lv)) })),
  tree: [
    { id: 'timber', name: 'Timber', icon: '🪵', desc: 'Cheap, fast, spiky walls.', nodes: [
      { id: 'cheaptimber', name: 'Cheap timber', desc: 'Palisades, wooden gates and watchtowers cost half.' },
      { id: 'stakes', name: 'Sharpened stakes', desc: 'Danes hacking at timber walls get hurt.' },
      { id: 'watchfires', name: 'Watch fires', desc: 'Archers on towers shoot 2 tiles further.' },
      { id: 'timbertower', name: 'Tall towers', desc: 'Towers and gates have double health.' } ] },
    { id: 'stone', name: 'Stone', icon: '🪨', desc: 'Walls that never fall.', nodes: [
      { id: 'masons', name: 'Masons', desc: 'Stone walls, gatehouses and towers cost half.' },
      { id: 'thick', name: 'Thick walls', desc: 'All walls have 50% more health.' },
      { id: 'murder', name: 'Murder holes', desc: 'Danes at a stone gatehouse get rocks dropped on them.' },
      { id: 'mortar', name: 'Good mortar', desc: 'Repairs are three times faster.' } ] },
  ],
};
export const STEWARD = {
  id: 'steward', name: 'Steward', icon: '⚖',
  blurb: 'A reeve\'s lad you raise to royal steward. He runs bread, taxes and the market, buys tools, and brings in the treasury.',
  ranks: [
    { name: "Reeve's lad", cost: { silver: 400 }, power: 'Sets bread and taxes each month to keep folk happy (55–70) and taxes high.', fact: 'A reeve ran an estate for its lord: fields, rents and bread.' },
    { name: 'Bailiff', cost: { silver: 2000 }, power: 'Buys bread at the market when the granary runs low (needs a Market).', fact: 'Saxon markets had to be held in a burh, before witnesses, so nobody sold stolen cattle.' },
    { name: 'Port-reeve', cost: { silver: 8000 }, power: 'Sells anything over the keep-limit you set. Never sells the bread people need, or weapons your War Leader needs.', fact: 'A port-reeve ran a town\'s market and collected the king\'s tolls.' },
    { name: 'Shire-reeve', cost: { silver: 25000 }, power: 'Buys the cheapest tool upgrade each month when there is 3× its cost to spare.', fact: 'The shire-reeve ran a shire for the king. That is where "sheriff" comes from!' },
    { name: 'High-reeve', cost: { silver: 80000 }, power: 'Brings the kingdom treasury into this burh by himself, and doubles this burh\'s tribute.', fact: 'High-reeves were great royal officials. One, Beorhtwulf, died fighting the Danes in 896.' },
    { name: 'Steward', cost: { silver: 250000 }, power: 'Opens his skill tree.', fact: 'The king\'s steward ran the royal household, its halls, food and treasure.' },
  ],
  vetCost: vc(500000, () => ({})),
  tree: [
    { id: 'trade', name: 'Trade', icon: '💰', desc: 'Make the market pay.', nodes: [
      { id: 'prices', name: 'Haggler', desc: 'Everything sells for 25% more.' },
      { id: 'mint', name: 'A mint', desc: '+2% of your silver each month (up to 5,000).' },
      { id: 'fairs', name: 'Fairs', desc: 'Every house pays 2 silver a month.' },
      { id: 'tolls', name: 'River tolls', desc: 'Tribute to the treasury ×2.' } ] },
    { id: 'happy', name: 'Happy folk', icon: '🎉', desc: 'Keep everyone smiling.', nodes: [
      { id: 'feast', name: 'Feast days', desc: '+5 popularity every month.' },
      { id: 'mead', name: 'Mead', desc: 'Ale goes twice as far.' },
      { id: 'fairtax', name: 'Fair taxes', desc: 'Taxes upset people half as much.' },
      { id: 'families', name: 'Big families', desc: 'Folk stay even when popularity dips to 40.' } ] },
  ],
};
// ---------------------------------------------------------------- the spymaster (Danish spies hide among your villagers)
export const SPYMASTER = {
  id: 'spymaster', name: 'Spymaster', icon: '🕵',
  blurb: 'Danish spies hide among your villagers, hurting folk and starting fires. A watchman you raise to spymaster roots them out.',
  ranks: [
    { name: 'Watchman', cost: { silver: 300 }, power: 'Watches newcomers at the gate and catches 1 spy in 3 as they arrive.', fact: 'Strangers in Saxon England had to keep to the road and blow a horn, or be taken for thieves.' },
    { name: 'Gate-ward', cost: { silver: 1500 }, power: 'Catches 2 spies in 3 at the gate.', fact: 'Alfred\'s laws: a trader must bring his men before the king\'s reeve and say who they are.' },
    { name: 'Informer', cost: { silver: 6000 }, power: 'Tells you how many spies are hiding, and a spy who does harm is marked with 👁 for a while.', fact: 'Asser says Alfred got news from his "spies" about the Danes\' camps.' },
    { name: 'Spy-catcher', cost: { silver: 20000 }, power: 'Catches one hidden spy every month by himself.', fact: 'Alfred is said to have gone into Guthrum\'s camp disguised as a harp player to spy on it!' },
    { name: "King's Ear", cost: { silver: 70000 }, power: 'Every spy is marked with 👁 as soon as he acts shifty, and he catches one every two weeks.', fact: 'Saxon kings had sworn men in every shire who sent word to court.' },
    { name: 'Spymaster', cost: { silver: 220000 }, power: 'Opens his skill tree.', fact: 'Old English had a word for a spy: "sceawere", a watcher.' },
  ],
  vetCost: vc(400000, () => ({})),
  tree: [
    { id: 'hunt', name: 'Root them out', icon: '🔍', desc: 'Find every last one.', nodes: [
      { id: 'bounty', name: 'Bounty', desc: 'Each spy caught pays 100 silver.' },
      { id: 'patrols', name: 'Watch patrols', desc: 'Spies can\'t do harm with soldiers nearby.' },
      { id: 'tongues', name: 'Loose tongues', desc: 'Each spy caught gives away another (marked 👁).' },
      { id: 'stocks', name: 'The stocks', desc: 'Catching a spy cheers the town: +5 popularity.' } ] },
    { id: 'trick', name: 'Double agents', icon: '🎭', desc: 'Turn their spies against them.', nodes: [
      { id: 'turn', name: 'Turn him', desc: 'Each spy caught feeds the Danes lies: the next raid is 25% smaller.' },
      { id: 'warning', name: 'Early warning', desc: 'You hear of raids a month sooner, with more time to get ready.' },
      { id: 'whispers', name: 'Whispers', desc: 'Spies come half as often.' },
      { id: 'secrets', name: 'Danish secrets', desc: 'Each spy caught gives 5 Learning.' } ] },
  ],
};
export const LEADERS = [GENERAL, BUILDER, WALLER, STEWARD, SPYMASTER];
export const TOP = 6; // every leader has 6 ranks: the tree opens at the top

// state: K.n.lead[id] = { rank (0 = not hired), vet (veteran levels), tree: { nodeId: 1 }, spent }
export function lead(id) { const n = K.n; if (!n) return { rank: 0, vet: 0, tree: {}, spent: 0 }; n.lead ??= {}; return (n.lead[id] ??= { rank: 0, vet: 0, tree: {}, spent: 0 }); }
export const rankOf = (id) => lead(id).rank;
export const rankName = (L, r) => r <= 0 ? 'Not hired' : r <= L.ranks.length ? L.ranks[r - 1].name : L.ranks[L.ranks.length - 1].name;
export const nextCost = (L) => { const s = lead(L.id); return s.rank < L.ranks.length ? L.ranks[s.rank].cost : L.vetCost(s.vet); };
export const points = (L) => { const s = lead(L.id); return s.rank >= L.ranks.length ? 1 + s.vet - s.spent : 0; };
export const skill = (nodeId) => !!(K.n && K.n.lead && Object.values(K.n.lead).some(s => s.tree && s.tree[nodeId]));
// soldier strength from the general's drilling: +5% per rank and veteran level
export const drill = () => { const s = lead('general'); return 1 + 0.05 * (s.rank + s.vet); };

// promote: the caller pays (resources live in the burh); this records it
export function promote(L) { fresh(); const s = lead(L.id); if (s.rank < L.ranks.length) s.rank++; else s.vet++; save(); return s; }
export function canLearn(L, branch, i) {
  const s = lead(L.id); const node = L.tree.find(b => b.id === branch).nodes[i];
  if (s.tree[node.id]) return { ok: false, why: 'Already learned' };
  if (points(L) < 1) return { ok: false, why: s.rank < L.ranks.length ? `Opens at ${rankName(L, L.ranks.length)}` : 'No skill points left: promote him again' };
  if (i > 0 && !s.tree[L.tree.find(b => b.id === branch).nodes[i - 1].id]) return { ok: false, why: 'Learn the one before it first' };
  return { ok: true, node };
}
export function learn(L, branch, i) { fresh(); const c = canLearn(L, branch, i); if (!c.ok) return c; const s = lead(L.id); s.tree[c.node.id] = 1; s.spent++; save(); return c; }
// rethink: give back every point (costs silver, paid by the caller)
export const rethinkCost = (L) => ({ silver: Math.round(20000 * (1 + lead(L.id).spent)) });
export function rethink(L) { fresh(); const s = lead(L.id); s.tree = {}; s.spent = 0; save(); }
// fold the v2.0 Shire-reeve into the general: a burh that had one gives a free Shield Leader
export function foldShireReeve() { return foldOfficial('general', 2); }
// v2.0 officials become ranks of the new leaders (a free promotion up to that rank)
export function foldOfficial(id, rank) { fresh(); const s = lead(id); if (s.rank < rank) { s.rank = rank; save(); return true; } return false; }
export const leaderRank = (id) => lead(id).rank;
