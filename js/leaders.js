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
export const LEADERS = [GENERAL];
export const TOP = GENERAL.ranks.length; // rank 6 = War Leader, tree opens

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
export function foldShireReeve() { fresh(); const s = lead('general'); if (s.rank < 2) { s.rank = 2; save(); return true; } return false; }
