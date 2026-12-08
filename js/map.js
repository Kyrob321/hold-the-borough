// Terrain generation, passability, A* paths and the Danish flow field.
export const T = { GRASS: 0, FOREST: 1, STONE: 2, WATER: 3, SHORE: 4, MARSH: 5, ROAD: 6, PAVE: 7 };

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function noise2(seed) {
  const r = rng(seed); const P = new Float32Array(64 * 64).map(() => r());
  const g = (x, y) => P[((y & 63) * 64) + (x & 63)];
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
    const a = g(xi, yi), b = g(xi + 1, yi), c = g(xi, yi + 1), d = g(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
}
const fbm = (n, x, y) => n(x, y) * 0.6 + n(x * 2.1, y * 2.1) * 0.3 + n(x * 4.3, y * 4.3) * 0.1;

// opts: {W,H,seed,river(0..1 or null),forest,stone,marsh,center:[x,y],clear}
export function genMap(o) {
  const W = o.W, H = o.H, N = W * H, r = rng(o.seed);
  const m = { W, H, ter: new Uint8Array(N), tree: new Uint8Array(N), rock: new Uint8Array(N), vari: new Uint8Array(N),
    struct: new Int32Array(N).fill(-1), river: [], entries: [], landing: [] };
  for (let i = 0; i < N; i++) m.vari[i] = (r() * 255) | 0;
  const nF = noise2(o.seed + 1), nS = noise2(o.seed + 2), nM = noise2(o.seed + 3), nR = noise2(o.seed + 4);
  const off = o.off || 0; // bigger maps keep the same middle as the old 56×56 ones (noise and river measured from the old corner)
  const cx = o.center ? o.center[0] : W / 2, cy = o.center ? o.center[1] : H / 2;
  const clear = o.clear ?? 7;
  // river runs along x (screen: upper-left to lower-right band)
  if (o.river != null) {
    const base = off + (o.baseH || H) * o.river, amp = 2.5 + r() * 2, ph = r() * 6;
    for (let x = 0; x < W; x++) {
      const xo = x - off; const yc = base + Math.sin(xo * 0.13 + ph) * amp + (fbm(nR, xo * 0.08, 3.3) - 0.5) * 6;
      const wdt = 1.6 + fbm(nR, xo * 0.1, 9.1) * 1.4;
      m.river.push([x + 0.5, yc]);
      for (let y = Math.floor(yc - wdt - 2); y <= Math.ceil(yc + wdt + 2); y++) {
        if (y < 0 || y >= H) continue;
        const d = Math.abs(y + 0.5 - yc), i = y * W + x;
        if (d < wdt) m.ter[i] = T.WATER;
        else if (d < wdt + 1.1 && m.ter[i] !== T.WATER) m.ter[i] = T.SHORE;
      }
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (m.ter[i] === T.WATER || m.ter[i] === T.SHORE) continue;
    const dc = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    const xo = x - off, yo = y - off;
    if (o.marsh && fbm(nM, xo * 0.09, yo * 0.09) > 1 - o.marsh * 0.55 && dc > clear) { m.ter[i] = T.MARSH; continue; }
    if (dc < clear) continue;
    const f = fbm(nF, xo * 0.085, yo * 0.085), s = fbm(nS, xo * 0.11 + 40, yo * 0.11 + 40);
    if (s > 1 - (o.stone ?? 0.5) * 0.42 && dc > clear + 2) { m.ter[i] = T.STONE; if (r() < 0.35) m.rock[i] = 1 + ((r() * 3) | 0); }
    else if (f > 1 - (o.forest ?? 0.5) * 0.6) { m.ter[i] = T.FOREST; if (r() < 0.78) m.tree[i] = 4 + ((r() * 3) | 0); }
  }
  // make sure there are at least two stone patches within reach
  let stoneNear = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m.ter[y * W + x] === T.STONE && Math.hypot(x - cx, y - cy) < 18) stoneNear++;
  for (let k = 0; stoneNear < 14 && k < 2; k++) {
    const a = r() * Math.PI * 2, d = 11 + r() * 4; const sx = Math.round(cx + Math.cos(a) * d), sy = Math.round(cy + Math.sin(a) * d);
    for (let y = sy - 2; y <= sy + 2; y++) for (let x = sx - 2; x <= sx + 2; x++) {
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue; const i = y * W + x;
      if (m.ter[i] === T.WATER || m.ter[i] === T.SHORE || Math.hypot(x - sx, y - sy) > 2.3) continue;
      m.ter[i] = T.STONE; m.tree[i] = 0; m.rock[i] = r() < 0.3 ? 1 + ((r() * 3) | 0) : 0; stoneNear++;
    }
  }
  // Danish land entries: points on the map edge on the town's side of the river, joined to the centre by a dirt road
  const riverSide = (x, y) => { if (!m.river.length) return 0; const yc = m.river[Math.min(W - 1, Math.max(0, x | 0))][1]; return Math.sign(y - yc); };
  const mySide = riverSide(cx, cy);
  const cands = [];
  for (let t = 0; t < 1; t += 0.02) {
    for (const [x, y] of [[t * W, 0.5], [t * W, H - 0.5], [0.5, t * H], [W - 0.5, t * H]]) {
      const xi = Math.min(W - 1, x | 0), yi = Math.min(H - 1, y | 0); const tt = m.ter[yi * W + xi];
      if (tt === T.WATER || tt === T.SHORE || tt === T.MARSH) continue;
      if (m.river.length && riverSide(xi, yi) !== mySide) continue;
      if (Math.hypot(xi - cx, yi - cy) < 12) continue;
      cands.push([xi, yi]);
    }
  }
  const want = o.entries ?? 3;
  for (let k = 0; k < want && cands.length; k++) {
    // spread entries out: pick candidate farthest from existing ones
    let best = null, bd = -1;
    for (let j = 0; j < 30; j++) {
      const c = cands[(r() * cands.length) | 0];
      const d = m.entries.length ? Math.min(...m.entries.map(e => Math.hypot(e[0] - c[0], e[1] - c[1]))) : 99;
      if (d > bd) { bd = d; best = c; }
    }
    m.entries.push(best);
    // wiggly road towards the centre
    let x = best[0] + 0.5, y = best[1] + 0.5;
    for (let s = 0; s < 200; s++) {
      const dx = cx - x, dy = cy - y, d = Math.hypot(dx, dy); if (d < clear - 1) break;
      x += dx / d * 0.7 + (r() - 0.5) * 0.5; y += dy / d * 0.7 + (r() - 0.5) * 0.5;
      const i = (y | 0) * W + (x | 0);
      if (m.ter[i] === T.WATER || m.ter[i] === T.SHORE) break;
      m.ter[i] = T.ROAD; m.tree[i] = 0; m.rock[i] = 0;
    }
  }
  // river landing spots: shore tiles on our side nearest the centre
  if (m.river.length) {
    const shores = [];
    for (let y = 0; y < H; y++) for (let x = 2; x < W - 2; x++) {
      const i = y * W + x; if (m.ter[i] !== T.SHORE || riverSide(x, y) !== mySide) continue;
      shores.push([x, y, Math.hypot(x - cx, y - cy)]);
    }
    shores.sort((a, b) => a[2] - b[2]);
    for (const s of shores) {
      if (s[2] < 8) continue;
      if (m.landing.every(l => Math.hypot(l[0] - s[0], l[1] - s[1]) > 6)) m.landing.push([s[0], s[1]]);
      if (m.landing.length >= 3) break;
    }
  }
  m.side = mySide;
  return m;
}

// ---------------------------------------------------------------- pathing
const SQ2 = Math.SQRT2;
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, SQ2], [1, -1, SQ2], [-1, 1, SQ2], [-1, -1, SQ2]];

class Heap {
  constructor() { this.k = []; this.v = []; }
  push(key, val) { const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= k[i]) break; [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]]; i = p; } }
  pop() { const k = this.k, v = this.v; const top = v[0]; const lk = k.pop(), lv = v.pop();
    if (k.length) { k[0] = lk; v[0] = lv; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let s = i;
      if (l < k.length && k[l] < k[s]) s = l; if (r < k.length && k[r] < k[s]) s = r; if (s === i) break;
      [k[s], k[i]] = [k[i], k[s]]; [v[s], v[i]] = [v[i], v[s]]; i = s; } }
    return top; }
  get size() { return this.k.length; }
}

// cost(i) -> Infinity for blocked, else >= 1. edge(from, to, fromStart) -> false forbids that step (climbing onto walls).
export function astar(m, sx, sy, tx, ty, cost, maxNodes = 6000, edge = null) {
  const W = m.W, H = m.H;
  sx |= 0; sy |= 0; tx = Math.max(0, Math.min(W - 1, tx | 0)); ty = Math.max(0, Math.min(H - 1, ty | 0));
  if (sx === tx && sy === ty) return [[tx + 0.5, ty + 0.5]];
  const g = new Map(), from = new Map(), open = new Heap();
  const s = sy * W + sx, t = ty * W + tx;
  g.set(s, 0); open.push(0, s);
  let best = s, bestH = Infinity, n = 0;
  while (open.size && n++ < maxNodes) {
    const c = open.pop(); if (c === t) { best = c; break; }
    const cx = c % W, cy = (c / W) | 0, gc = g.get(c);
    const h = Math.hypot(tx - cx, ty - cy); if (h < bestH) { bestH = h; best = c; }
    for (const [dx, dy, dc] of DIRS) {
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx; let k = cost(ni); if (k === Infinity) continue;
      if (dx && dy && (cost(cy * W + nx) > 3 || cost(ny * W + cx) > 3)) continue; // no squeezing diagonally past wall corners
      if (edge && !edge(c, ni, c === s)) continue;
      const ng = gc + dc * k;
      if (ng < (g.get(ni) ?? Infinity)) { g.set(ni, ng); from.set(ni, c); open.push(ng + Math.hypot(tx - nx, ty - ny), ni); }
    }
  }
  const path = []; let c = best;
  while (c !== undefined && c !== s) { path.push([(c % W) + 0.5, ((c / W) | 0) + 0.5]); c = from.get(c); }
  return path.reverse();
}

// Dijkstra outward from target tiles. cost(i) as above. Returns Float32Array distances.
export function flowField(m, targets, cost) {
  const W = m.W, H = m.H, N = W * H; const dist = new Float32Array(N).fill(Infinity); const open = new Heap();
  for (const i of targets) { dist[i] = 0; open.push(0, i); }
  while (open.size) {
    const c = open.pop(); const cx = c % W, cy = (c / W) | 0, dc0 = dist[c];
    for (const [dx, dy, dc] of DIRS) {
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx; const k = cost(ni); if (k === Infinity) continue;
      if (dx && dy && (cost(cy * W + nx) > 3 || cost(ny * W + cx) > 3)) continue; // no squeezing diagonally past wall corners
      const nd = dc0 + dc * k; if (nd < dist[ni]) { dist[ni] = nd; open.push(nd, ni); }
    }
  }
  return dist;
}
export { DIRS };
