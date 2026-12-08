// Isometric renderer: terrain chunks + depth-sorted sprites + effects.
import { G, bAt, isDefense, greatProgress } from './game.js';
import { B, U, TW, TH, ZPX, HOUSE_LV, MONTH_SECS } from './data.js';
import { T } from './map.js';
import { draw, has, A } from './assets.js';

export const cam = { x: 0, y: 0, z: 1, vw: 800, vh: 600, dpr: 1, shake: 0 };
export const view = { ghost: null, drag: null, box: null, hover: null, night: 0, flash: [] };
const CH = 16; let chunks = new Map(); let canvas, ctx;

export function initRender(c) { canvas = c; ctx = c.getContext('2d'); resize(); }
export function resize() {
  cam.dpr = Math.min(2, window.devicePixelRatio || 1);
  cam.vw = canvas.clientWidth; cam.vh = canvas.clientHeight;
  canvas.width = Math.round(cam.vw * cam.dpr); canvas.height = Math.round(cam.vh * cam.dpr);
}
export const iso = (x, y) => [(x - y) * TW / 2, (x + y) * TH / 2];
export function toScreen(x, y, z = 0) { const [sx, sy] = iso(x, y); return [(sx - cam.x) * cam.z + cam.vw / 2, (sy - z * ZPX - cam.y) * cam.z + cam.vh / 2]; }
export function toWorld(px, py) {
  const sx = (px - cam.vw / 2) / cam.z + cam.x, sy = (py - cam.vh / 2) / cam.z + cam.y;
  return [sy / TH + sx / TW, sy / TH - sx / TW];
}
export function centerOn(x, y) { const [sx, sy] = iso(x, y); cam.x = sx; cam.y = sy; }
export function clampCam() {
  const [ax] = iso(0, G.H), [bx] = iso(G.W, 0), [, cy] = iso(0, 0), [, dy] = iso(G.W, G.H);
  cam.x = Math.max(ax, Math.min(bx, cam.x)); cam.y = Math.max(cy, Math.min(dy, cam.y));
  cam.z = Math.max(0.35, Math.min(2.2, cam.z));
}
export function invalidateTerrain() { chunks = new Map(); }

// ---------------------------------------------------------------- terrain
const COL = {
  [T.GRASS]: ['#7f9f4b', '#88a852', '#77964a'], [T.FOREST]: ['#5f8240', '#668a44', '#58793b'],
  [T.STONE]: ['#8d8c7a', '#999784', '#83826f'], [T.WATER]: ['#3f7ea0', '#4686a8', '#3a7698'],
  [T.SHORE]: ['#c2b080', '#cbb98a', '#b8a675'], [T.MARSH]: ['#6a7a46', '#71824b', '#62703f'],
  [T.ROAD]: ['#9a7d55', '#a3855b', '#917550'], [T.PAVE]: ['#9c968a', '#a7a194', '#928c80'],
};
function diamond(c, x, y, grow = 0.6) {
  c.beginPath(); c.moveTo(x, y - TH / 2 - grow); c.lineTo(x + TW / 2 + grow, y); c.lineTo(x, y + TH / 2 + grow); c.lineTo(x - TW / 2 - grow, y); c.closePath();
}
function buildChunk(cx, cy) {
  const cv = document.createElement('canvas');
  cv.width = (CH * 2) * TW / 2 + 4; cv.height = (CH * 2) * TH / 2 + 4;
  const c = cv.getContext('2d');
  const [ox, oy] = iso(cx * CH, cy * CH); const offX = -ox + cv.width / 2, offY = -oy + 2;
  const m = G.map;
  for (let y = cy * CH; y < Math.min(G.H, cy * CH + CH); y++) for (let x = cx * CH; x < Math.min(G.W, cx * CH + CH); x++) {
    const i = y * G.W + x, t = m.ter[i], v = m.vari[i];
    const [px, py] = iso(x + 0.5, y + 0.5); const X = px + offX, Y = py + offY;
    const pal = COL[t]; c.fillStyle = pal[v % 3]; diamond(c, X, Y); c.fill();
    // soft blend toward neighbours of another kind
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= G.W || ny >= G.H) continue;
      const nt = m.ter[ny * G.W + nx]; if (nt === t) continue;
      c.globalAlpha = 0.22; c.fillStyle = COL[nt][0];
      c.beginPath(); c.ellipse(X + (dx - dy) * TW / 4, Y + (dx + dy) * TH / 4, TW / 4, TH / 4, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
    }
    // details
    const r = (k) => ((v * 9301 + k * 49297) % 233280) / 233280;
    if (t === T.GRASS || t === T.FOREST || t === T.MARSH) {
      c.strokeStyle = t === T.MARSH ? 'rgba(40,60,30,.45)' : 'rgba(50,80,30,.35)'; c.lineWidth = 1;
      for (let k = 0; k < 4; k++) { const gx = X + (r(k) - 0.5) * TW * 0.6, gy = Y + (r(k + 7) - 0.5) * TH * 0.6;
        c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx - 1.5, gy - 4); c.moveTo(gx, gy); c.lineTo(gx + 1.5, gy - 4); c.stroke(); }
      if (t === T.GRASS && r(3) > 0.86) { c.fillStyle = ['#e8d36a', '#f2f0e0', '#c86a8a'][v % 3]; c.fillRect(X + (r(5) - 0.5) * 30, Y + (r(6) - 0.5) * 12, 2, 2); }
      if (t === T.MARSH && r(4) > 0.5) { c.fillStyle = 'rgba(70,120,140,.55)'; c.beginPath(); c.ellipse(X + (r(8) - 0.5) * 20, Y + (r(9) - 0.5) * 8, 8, 3, 0, 0, 7); c.fill(); }
    } else if (t === T.STONE || t === T.ROAD || t === T.SHORE) {
      c.fillStyle = t === T.STONE ? 'rgba(70,68,60,.45)' : 'rgba(90,70,40,.3)';
      for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(X + (r(k) - 0.5) * TW * 0.6, Y + (r(k + 3) - 0.5) * TH * 0.6, 2 + r(k + 9) * 2, 1 + r(k + 11), 0, 0, 7); c.fill(); }
    } else if (t === T.PAVE) { // cobbles: a grid of little stones
      c.strokeStyle = 'rgba(70,66,58,.45)'; c.lineWidth = 0.8;
      for (let a = 1; a < 4; a++) { const f = a / 4 - 0.5;
        c.beginPath(); c.moveTo(X + f * TW / 2 - TW / 4, Y + f * TH / 2 + TH / 4); c.lineTo(X + f * TW / 2 + TW / 4, Y + f * TH / 2 - TH / 4); c.stroke();
        c.beginPath(); c.moveTo(X - f * TW / 2 - TW / 4, Y + f * TH / 2 - TH / 4); c.lineTo(X - f * TW / 2 + TW / 4, Y + f * TH / 2 + TH / 4); c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,.12)'; for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(X + (r(k) - 0.5) * TW * 0.5, Y + (r(k + 3) - 0.5) * TH * 0.5, 2, 1, 0, 0, 7); c.fill(); }
    } else if (t === T.WATER) {
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1.2;
      for (let k = 0; k < 2; k++) { const gx = X + (r(k) - 0.5) * TW * 0.5, gy = Y + (r(k + 4) - 0.5) * TH * 0.5;
        c.beginPath(); c.moveTo(gx - 6, gy); c.quadraticCurveTo(gx, gy - 2, gx + 6, gy); c.stroke(); }
    }
  }
  // land not yet claimed is shaded darker
  if (G.claim) { const cl = G.claim; c.fillStyle = 'rgba(25,22,40,.5)';
    for (let y = cy * CH; y < Math.min(G.H, cy * CH + CH); y++) for (let x = cx * CH; x < Math.min(G.W, cx * CH + CH); x++) {
      if (x >= cl.x0 && x <= cl.x1 && y >= cl.y0 && y <= cl.y1) continue;
      const [px, py] = iso(x + 0.5, y + 0.5); diamond(c, px + offX, py + offY, 0.8); c.fill(); } }
  return { cv, offX, offY };
}
let frameNo = 0;
function drawTerrain() {
  frameNo++;
  if (chunks.size > 28) for (const [k, ch] of chunks) if (ch.used < frameNo - 1) chunks.delete(k); // keep memory down on phones
  const n = Math.ceil(G.W / CH), mh = Math.ceil(G.H / CH);
  for (let cy = 0; cy < mh; cy++) for (let cx = 0; cx < n; cx++) {
    const [ox, oy] = iso(cx * CH, cy * CH);
    const left = (ox - CH * TW / 2 - cam.x) * cam.z + cam.vw / 2, right = (ox + CH * TW / 2 - cam.x) * cam.z + cam.vw / 2;
    const top = (oy - cam.y) * cam.z + cam.vh / 2, bot = (oy + CH * TH - cam.y) * cam.z + cam.vh / 2;
    if (right < -20 || left > cam.vw + 20 || bot < -20 || top > cam.vh + 20) continue;
    const key = cx + ',' + cy; let ch = chunks.get(key); if (!ch) { ch = buildChunk(cx, cy); chunks.set(key, ch); } ch.used = frameNo;
    ctx.drawImage(ch.cv, (-ch.offX - cam.x) * cam.z + cam.vw / 2, (-ch.offY - cam.y) * cam.z + cam.vh / 2,
      ch.cv.width * cam.z, ch.cv.height * cam.z);
  }
}

// ---------------------------------------------------------------- sprites
function unitSprite(u) {
  const d = U[u.kind];
  if (d.ram) return ['s_ram_' + u.face, u.flip];
  let a = u.anim, n = a === 'walk' ? 6 : a === 'attack' ? 5 : a === 'die' ? 5 : 1;
  let f = a === 'walk' ? Math.floor(u.at * 9) % 6 : a === 'attack' ? Math.min(4, Math.floor(u.at * 10)) : a === 'die' ? Math.min(4, Math.floor(u.at * 8)) : 0;
  if (u.dead) { a = 'die'; f = Math.min(4, Math.floor(u.deadT * 8)); }
  const sp = d.fightSprite && (a === 'attack' || a === 'die' || u.mounted === false) ? d.fightSprite : d.sprite; // the mounted thegn gets down to fight
  return [`u_${sp}_${u.face}_${a}${f}`, u.flip];
}
const RES_ICON = { wood: '#8a5a2b', stone: '#9a968c', food: '#d9a441', barley: '#b5c45a', ale: '#c58a2a', spears: '#8f9aa6', bows: '#7a5030', swords: '#c9d1d9' };

export function render(t) {
  const c = ctx; c.setTransform(cam.dpr, 0, 0, cam.dpr, 0, 0);
  let shx = 0, shy = 0; if (cam.shake > 0) { shx = (Math.random() - 0.5) * cam.shake * 6; shy = (Math.random() - 0.5) * cam.shake * 6; cam.shake = Math.max(0, cam.shake - 0.05); }
  c.translate(shx, shy);
  c.fillStyle = '#2f4a2a'; c.fillRect(-10, -10, cam.vw + 20, cam.vh + 20);
  if (!G.ready) return;
  c.imageSmoothingEnabled = true;
  drawTerrain();
  waterShimmer(t);
  // visible tile range
  const [a0, b0] = toWorld(0, 0), [a1, b1] = toWorld(cam.vw, 0), [a2, b2] = toWorld(0, cam.vh), [a3, b3] = toWorld(cam.vw, cam.vh);
  const x0 = Math.max(0, Math.floor(Math.min(a0, a1, a2, a3)) - 3), x1 = Math.min(G.W - 1, Math.ceil(Math.max(a0, a1, a2, a3)) + 3);
  const y0 = Math.max(0, Math.floor(Math.min(b0, b1, b2, b3)) - 3), y1 = Math.min(G.H - 1, Math.ceil(Math.max(b0, b1, b2, b3)) + 3);
  const inView = (x, y) => x >= x0 - 3 && x <= x1 + 3 && y >= y0 - 3 && y <= y1 + 3;
  // footprint tint for selected building / ghost
  if (view.ghost) drawGhostFoot(c);
  const list = [];
  const m = G.map;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * G.W + x;
    if (m.tree[i] && m.struct[i] < 0) list.push({ k: x + y + 1.0, f: 'tree', x, y, v: m.vari[i] });
    else if (m.rock[i] && m.struct[i] < 0) list.push({ k: x + y + 1.0, f: 'rock', x, y, v: m.vari[i] });
  }
  for (const b of G.buildings) if (inView(b.x, b.y)) list.push({ k: b.x + b.w / 2 + b.y + b.h / 2, f: 'b', b });
  for (const u of G.units) if (!u.hidden && inView(u.x | 0, u.y | 0)) list.push({ k: u.x + u.y + (u.z > 0.3 ? 0.9 : 0) + (u.dead ? -0.3 : 0), f: 'u', u });
  for (const s of G.ships) list.push({ k: s.x + s.y + 0.5, f: 'ship', s });
  for (const f of G.fx) if (f.k === 'ruin' || f.k === 'arrow') list.push({ k: f.x + f.y - (f.k === 'ruin' ? 0.5 : 0), f: 'fx', fx: f });
  list.sort((p, q) => p.k - q.k);
  const z = cam.z;
  for (const e of list) {
    if (e.f === 'tree') { const [sx, sy] = toScreen(e.x + 0.5, e.y + 0.5); draw(c, 'n_tree' + (1 + e.v % 6), sx, sy, z, e.v & 64); }
    else if (e.f === 'rock') { const [sx, sy] = toScreen(e.x + 0.5, e.y + 0.5); draw(c, 'n_rock' + (1 + e.v % 3), sx, sy, z, e.v & 32); }
    else if (e.f === 'b') drawBuilding(c, e.b, t);
    else if (e.f === 'u') drawUnit(c, e.u, t);
    else if (e.f === 'ship') { const s = e.s; const [sx, sy] = toScreen(s.x, s.y, Math.sin(t * 2 + s.id) * 0.04);
      c.fillStyle = 'rgba(20,40,60,.25)'; c.beginPath(); c.ellipse(sx, sy + 4 * z, 60 * z, 22 * z, 0, 0, 7); c.fill();
      draw(c, 's_longship_' + s.face, sx, sy, z, s.flip); if (s.burn) drawShipFire(c, s, t); }
    else if (e.f === 'fx') {
      const f = e.fx; const [sx, sy] = toScreen(f.x, f.y);
      if (f.k === 'ruin') draw(c, 'b_ruin', sx, sy, z * Math.min(1.4, Math.max(f.w, f.h) / 1.4), false, Math.min(1, (f.ttl - f.t) / 4));
      else { c.strokeStyle = '#3a2a1a'; c.lineWidth = 1.2 * z; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 4 * z, sy - 6 * z); c.stroke(); }
    }
  }
  drawShots(c);
  drawFx(c, t);
  if (view.box) { const [ax, ay, bx, by] = view.box; c.strokeStyle = '#ffe9a8'; c.lineWidth = 1.5; c.setLineDash([5, 4]);
    c.strokeRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay)); c.setLineDash([]);
    c.fillStyle = 'rgba(255,233,168,.08)'; c.fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay)); }
  if (view.ghost) drawGhost(c);
  for (const fl of view.flash) { const [sx, sy] = toScreen(fl.x, fl.y); const a = 1 - fl.t / 0.6; if (a <= 0) continue;
    c.strokeStyle = `rgba(255,240,180,${a})`; c.lineWidth = 2; c.beginPath(); c.ellipse(sx, sy, (10 + fl.t * 40) * z, (5 + fl.t * 20) * z, 0, 0, 7); c.stroke(); fl.t += 1 / 60; }
  view.flash = view.flash.filter(f => f.t < 0.6);
  if (G.mode === 'endless') view.night = dusk();
  if (view.night) { c.fillStyle = `rgba(20,25,60,${0.45 * view.night})`; c.fillRect(-10, -10, cam.vw + 20, cam.vh + 20); drawLights(c, t, inView); }
}
// endless burhs: a short evening at the end of every month, when torches and braziers glow (v2.6)
export function dusk() { const p = G.monthT / MONTH_SECS; return p < 0.7 ? 0 : p < 0.8 ? (p - 0.7) / 0.1 * 0.7 : p < 0.94 ? 0.7 : Math.max(0, (1 - p) / 0.06 * 0.7); }
const LIGHTS = { torch: [1.5, 2.4], brazier: [1.0, 3.6], campfire: [0.4, 3.0], hall: [1.0, 2.6], house: [0.9, 1.6] };
function drawLights(c, t, inView) {
  c.save(); c.globalCompositeOperation = 'lighter'; const z = cam.z;
  for (const b of G.buildings) { const L = LIGHTS[b.type]; if (!L || !inView(b.x, b.y) || b.dane) continue;
    if (b.type === 'house' && (b.lv || 1) < 2) continue; // only done-up houses have candles to spare
    const fl = 0.85 + Math.sin(t * 9 + b.id) * 0.08 + Math.sin(t * 23 + b.id * 3) * 0.05;
    const [sx, sy] = toScreen(b.x + b.w / 2, b.y + b.h / 2, L[0]); const r = L[1] * 26 * z * fl;
    const g = c.createRadialGradient(sx, sy, 0, sx, sy, r); const a = 0.55 * view.night * fl;
    g.addColorStop(0, `rgba(255,190,90,${a})`); g.addColorStop(0.4, `rgba(255,140,50,${a * 0.45})`); g.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = g; c.beginPath(); c.arc(sx, sy, r, 0, 7); c.fill(); }
  c.restore();
}

function waterShimmer(t) {
  // a few moving glints on the river near the view centre (cheap)
  const c = ctx; c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1;
  for (const p of G.map.river) {
    for (let k = -1; k <= 1; k++) {
      const ph = (t * 0.4 + p[0] * 0.37 + k) % 1;
      const [sx, sy] = toScreen(p[0] + (ph - 0.5) * 0.8, p[1] + k * 0.8);
      if (sx < -20 || sx > cam.vw + 20 || sy < -20 || sy > cam.vh + 20) continue;
      c.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
      c.beginPath(); c.moveTo(sx - 5 * cam.z, sy); c.lineTo(sx + 5 * cam.z, sy); c.stroke();
    }
  }
  c.globalAlpha = 1;
}

function drawBuilding(c, b, t) {
  const d = B[b.type]; const z = cam.z;
  const [sx, sy] = toScreen(b.x + b.w / 2, b.y + b.h / 2);
  let name = d.sprite;
  if (d.great && !b.done) name = d.sprite + '_s' + Math.min(2, b.gs); // foundations and scaffold, then half-built
  if (b.type === 'house' && b.lv > 1 && has(HOUSE_LV[b.lv - 1].sprite)) name = HOUSE_LV[b.lv - 1].sprite; // done-up houses
  if (d.wall) name = (d.wall === 'pal' ? 'w_pal_' : 'w_stone_') + b.mask;
  if (d.gate) name = `g_${d.gate}_${b.axis || 'x'}`;
  const sel = view.selB === b.id;
  const shake = b.hitT > 0 ? (Math.random() - 0.5) * 2 : 0; if (b.hitT) b.hitT = Math.max(0, b.hitT - 1 / 60);
  if (sel) { c.save(); c.shadowColor = '#ffe9a8'; c.shadowBlur = 12; }
  draw(c, name, sx + shake, sy, z, false, b.dane ? 1 : 1);
  if (d.great && b.up) for (const id of Object.keys(b.up)) if (b.up[id] && has(`${d.sprite}_u_${id}`)) draw(c, `${d.sprite}_u_${id}`, sx + shake, sy, z, false, 1); // finished upgrades show on it
  if (sel) c.restore();
  if (b.fire) drawFire(c, b, t);
  if ((b.hp < b.maxhp && b.hp < b.maxhp * 0.999) && (b.hitT || sel || G.units.some(u => !u.dead && u.tb === b.id && (u.side === 1) !== !!b.dane))) {
    const [hx, hy] = toScreen(b.x + b.w / 2, b.y + b.h / 2, (d.elev || 1.6) + 0.4);
    bar(c, hx, hy, 34 * z, b.hp / b.maxhp, b.dane ? '#d24a3a' : '#e8c34a');
  }
  if (d.great && (!b.done || b.ugId)) { const [hx, hy] = toScreen(b.x + b.w / 2, b.y + b.h / 2, 2.6); bar(c, hx, hy, 60 * z, b.done ? b.gp : greatProgress(b), '#d9a531'); }
  if (b.status && (sel || (t * 2 | 0) % 2 === 0) && (d.job)) {
    const [hx, hy] = toScreen(b.x + b.w / 2, b.y + b.h / 2, 2.2);
    c.font = `${Math.round(11 * Math.max(0.8, z))}px system-ui`; c.textAlign = 'center';
    c.fillStyle = 'rgba(40,20,10,.75)'; const w = c.measureText(b.status).width + 10; c.fillRect(hx - w / 2, hy - 9, w, 16);
    c.fillStyle = '#ffe9a8'; c.fillText(b.status, hx, hy + 3);
  }
  // chimney smoke
  if ((b.type === 'hall' || b.type === 'house' || b.type === 'smithy' || b.type === 'alehouse') && z > 0.5) {
    for (let k = 0; k < 3; k++) {
      const ph = ((t * 0.35 + k / 3 + b.id * 0.13) % 1);
      const [px, py] = toScreen(b.x + b.w / 2 + 0.2 + ph * 0.6, b.y + b.h / 2 - 0.2, (b.type === 'hall' ? 2.6 : 2.0) + ph * 1.5);
      c.fillStyle = `rgba(230,230,225,${0.35 * (1 - ph)})`; c.beginPath(); c.arc(px, py, (3 + ph * 7) * z, 0, 7); c.fill();
    }
  }
}
function drawShipFire(c, s, t) { // a longship set alight by the keep's fire arrows: big flames up the sail, black smoke
  const z = cam.z;
  for (let k = 0; k < 7; k++) {
    const o = (k - 3) * 0.28, fl = Math.sin(t * 13 + k * 1.7) * 0.5 + 0.5;
    const [px, py] = toScreen(s.x + o, s.y - o * 0.3, 0.5 + (k % 3) * 0.6);
    c.fillStyle = `rgba(255,${110 + fl * 90 | 0},30,.9)`;
    c.beginPath(); c.moveTo(px - 14 * z, py); c.quadraticCurveTo(px, py - (48 + fl * 30) * z, px + 14 * z, py); c.fill();
    c.fillStyle = `rgba(255,230,120,${0.6 * fl})`; c.beginPath(); c.moveTo(px - 6 * z, py); c.quadraticCurveTo(px, py - (24 + fl * 14) * z, px + 6 * z, py); c.fill();
    const ph = (t * 0.5 + k / 7) % 1; const [qx, qy] = toScreen(s.x + o + ph * 0.8, s.y - ph * 0.4, 2.2 + ph * 3.5);
    c.fillStyle = `rgba(40,35,30,${0.45 * (1 - ph)})`; c.beginPath(); c.arc(qx, qy, (6 + ph * 14) * z, 0, 7); c.fill();
  }
}
function drawFire(c, b, t) {
  const z = cam.z;
  for (let k = 0; k < 6; k++) {
    const fx = b.x + 0.2 + ((k * 37) % 10) / 10 * (b.w - 0.4), fy = b.y + 0.2 + ((k * 53) % 10) / 10 * (b.h - 0.4);
    const fl = Math.sin(t * 12 + k * 2) * 0.5 + 0.5;
    const [px, py] = toScreen(fx, fy, 1.0 + fl * 0.3);
    c.fillStyle = `rgba(255,${120 + fl * 80 | 0},40,.85)`;
    c.beginPath(); c.moveTo(px - 5 * z, py); c.quadraticCurveTo(px, py - (14 + fl * 10) * z, px + 5 * z, py); c.fill();
    const ph = (t * 0.6 + k / 6) % 1; const [qx, qy] = toScreen(fx + ph * 0.5, fy - ph * 0.3, 1.6 + ph * 2.5);
    c.fillStyle = `rgba(50,45,40,${0.4 * (1 - ph)})`; c.beginPath(); c.arc(qx, qy, (4 + ph * 10) * z, 0, 7); c.fill();
  }
}
function bar(c, x, y, w, f, col) {
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(x - w / 2 - 1, y - 1, w + 2, 5);
  c.fillStyle = f > 0.5 ? col : f > 0.25 ? '#e8963a' : '#d23a2a'; c.fillRect(x - w / 2, y, w * Math.max(0, f), 3);
}
function drawUnit(c, u, t) {
  const z = cam.z; const [sx, sy] = toScreen(u.x, u.y, u.z);
  const sel = G.sel.has(u.id);
  if (!u.dead) {
    c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(sx, sy, 9 * z, 4.5 * z, 0, 0, 7); c.fill();
    if (sel) { c.strokeStyle = '#ffe9a8'; c.lineWidth = 2; c.beginPath(); c.ellipse(sx, sy, 12 * z, 6 * z, 0, 0, 7); c.stroke(); }
    if (u.side === 1) { c.strokeStyle = 'rgba(210,60,50,.7)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(sx, sy, 10 * z, 5 * z, 0, 0, 7); c.stroke(); }
  }
  const [name, flip] = unitSprite(u);
  const alpha = u.dead ? Math.max(0, 1 - Math.max(0, u.deadT - 5) / 3) : 1;
  draw(c, name, sx, sy, z, flip, alpha);
  if (u.hitT > 0) { c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(sx, sy - 18 * z, 6 * z, 0, 7); c.fill(); }
  if (u.dead) return;
  if (u.spy) { // Danish spy clues: a flash of a hidden axe, and the Spymaster's eye mark
    if (u.spy.glint > G.time) { const k = (u.spy.glint - G.time) / 0.8, gx = sx + 7 * z, gy = sy - 20 * z, r = (3 + 5 * Math.sin(k * Math.PI)) * z;
      c.strokeStyle = 'rgba(255,248,200,.95)'; c.lineWidth = 1.5 * z; c.beginPath(); c.moveTo(gx - r, gy); c.lineTo(gx + r, gy); c.moveTo(gx, gy - r); c.lineTo(gx, gy + r); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(gx, gy, 1.6 * z, 0, 7); c.fill(); }
    if (u.spy.mark > G.time) { c.font = `${Math.round(15 * Math.max(0.8, z))}px system-ui`; c.textAlign = 'center'; c.fillText('👁', sx, sy - 50 * z); }
  }
  if (u.carry) { c.fillStyle = RES_ICON[u.carry.res] || '#fff'; c.strokeStyle = '#3a2a1a'; c.lineWidth = 1;
    c.beginPath(); c.roundRect(sx - 5 * z, sy - 44 * z, 10 * z, 8 * z, 2 * z); c.fill(); c.stroke(); }
  if (u.hp < u.maxhp || sel) bar(c, sx, sy - 46 * z - (U[u.kind].hero ? 6 * z : 0), 20 * z, u.hp / u.maxhp, u.side ? '#d24a3a' : '#7bd15a');
  if (u.wall) { // shield wall: a ring of shields at his feet
    c.strokeStyle = 'rgba(90,140,230,.85)'; c.lineWidth = 2.5 * z; c.beginPath(); c.ellipse(sx, sy, 13 * z, 6.5 * z, 0, 0, 7); c.stroke();
    for (let i = 0; i < 4; i++) { const an = i * Math.PI / 2 + Math.PI / 4; c.fillStyle = '#2a4d9c'; c.beginPath(); c.arc(sx + Math.cos(an) * 13 * z, sy + Math.sin(an) * 6.5 * z, 3 * z, 0, 7); c.fill();
      c.fillStyle = '#e0b232'; c.beginPath(); c.arc(sx + Math.cos(an) * 13 * z, sy + Math.sin(an) * 6.5 * z, 1.2 * z, 0, 7); c.fill(); } }
  if (u.rank && !u.side) { // veteran chevrons
    const top = sy - (u.hp < u.maxhp || sel ? 52 : 46) * z - (U[u.kind].hero ? 6 * z : 0);
    c.strokeStyle = '#20140c'; c.lineWidth = 3.2 * z; const chev = () => { for (let i = 0; i < u.rank; i++) { const yy = top - i * 3.6 * z; c.beginPath(); c.moveTo(sx - 4.5 * z, yy + 2.5 * z); c.lineTo(sx, yy); c.lineTo(sx + 4.5 * z, yy + 2.5 * z); c.stroke(); } };
    chev(); c.strokeStyle = U[u.kind].elite ? '#ffd84a' : '#f0e6c8'; c.lineWidth = 1.6 * z; chev(); }
  if (U[u.kind].hero) { c.fillStyle = u.side ? '#ff6a5a' : '#ffd84a'; c.font = `bold ${Math.round(10 * Math.max(0.8, z))}px system-ui`; c.textAlign = 'center'; c.fillText('★', sx, sy - 52 * z); }
}
function drawShots(c) {
  for (const s of G.shots) {
    const k = s.t / s.dur; const x = s.x + (s.tx - s.x) * k, y = s.y + (s.ty - s.y) * k, zz = s.z + (s.tz - s.z) * k + Math.sin(k * Math.PI) * 0.9;
    const k2 = Math.min(1, k + 0.05); const x2 = s.x + (s.tx - s.x) * k2, y2 = s.y + (s.ty - s.y) * k2, z2 = s.z + (s.tz - s.z) * k2 + Math.sin(k2 * Math.PI) * 0.9;
    const [ax, ay] = toScreen(x, y, zz), [bx, by] = toScreen(x2, y2, z2);
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1;
    c.strokeStyle = '#2b1d14'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(ax - dx / l * 7 * cam.z, ay - dy / l * 7 * cam.z); c.lineTo(ax, ay); c.stroke();
    c.fillStyle = '#eee'; c.fillRect(ax - dx / l * 7 * cam.z - 1, ay - dy / l * 7 * cam.z - 1, 2, 2);
    if (s.fire) { c.fillStyle = 'rgba(255,150,40,.95)'; c.beginPath(); c.arc(ax, ay, 2.6 * cam.z + 1, 0, 7); c.fill(); }
  }
}
function drawFx(c, t) {
  for (const f of G.fx) {
    const [sx, sy] = toScreen(f.x, f.y);
    if (f.k === 'float') { const k = f.t / f.ttl; c.globalAlpha = 1 - k; c.font = `bold ${Math.round(12 * Math.max(0.8, cam.z))}px system-ui`; c.textAlign = 'center';
      c.fillStyle = '#20140c'; c.fillText(f.text + ' ' + f.res, sx + 1, sy - 30 * cam.z - k * 20 + 1); c.fillStyle = '#ffe9a8'; c.fillText(f.text + ' ' + f.res, sx, sy - 30 * cam.z - k * 20); c.globalAlpha = 1; }
    else if (f.k === 'goal') { const pulse = (Math.sin(t * 5) + 1) / 2; c.strokeStyle = f.hot ? `rgba(255,120,60,${0.5 + pulse * 0.5})` : `rgba(255,230,120,${0.5 + pulse * 0.5})`; c.lineWidth = 3;
      c.beginPath(); c.ellipse(sx, sy, (f.hot ? 26 : 70) * cam.z * (0.9 + pulse * 0.1), (f.hot ? 13 : 35) * cam.z * (0.9 + pulse * 0.1), 0, 0, 7); c.stroke();
      c.font = `bold ${Math.round(18 * Math.max(0.8, cam.z))}px system-ui`; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(f.hot ? '🍰🔥' : '⛺ SAFETY', sx, sy - (f.hot ? 30 : 20) * cam.z); }
    else if (f.k === 'smoke') { const k = f.t / f.ttl, [px, py] = toScreen(f.x - k * 0.6, f.y - k * 0.6, f.z + k * 2.2); c.fillStyle = `rgba(200,195,185,${0.45 * (1 - k)})`;
      c.beginPath(); c.arc(px, py, (5 + k * 12) * cam.z, 0, 7); c.fill(); }
    else if (f.k === 'poof' || f.k === 'splash') { const k = f.t / f.ttl; c.fillStyle = f.k === 'splash' ? `rgba(200,230,255,${1 - k})` : `rgba(230,225,210,${1 - k})`;
      for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(sx + Math.cos(i * 1.3) * k * 14 * cam.z, sy - 8 * cam.z + Math.sin(i * 1.3) * k * 7 * cam.z, (4 + k * 5) * cam.z, 0, 7); c.fill(); } }
  }
}

// ---------------------------------------------------------------- placement ghost
function footTiles() {
  const g = view.ghost; if (!g) return [];
  if (g.line) return g.line.map(([x, y]) => [x, y, g.okAt(x, y)]);
  const d = B[g.type]; const out = [];
  for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) out.push([g.x + i, g.y + j, g.ok]);
  return out;
}
function drawGhostFoot(c) {
  for (const [x, y, ok] of footTiles()) {
    const [sx, sy] = toScreen(x + 0.5, y + 0.5); const z = cam.z;
    c.fillStyle = view.ghost.remove ? (ok ? 'rgba(255,110,30,.55)' : 'rgba(0,0,0,0)') : ok ? 'rgba(120,220,90,.35)' : 'rgba(230,70,50,.4)';
    c.beginPath(); c.moveTo(sx, sy - TH / 2 * z); c.lineTo(sx + TW / 2 * z, sy); c.lineTo(sx, sy + TH / 2 * z); c.lineTo(sx - TW / 2 * z, sy); c.closePath(); c.fill();
  }
}
function drawGhost(c) {
  const g = view.ghost; const d = B[g.type];
  if (g.line) { if (g.remove || d.ground) return; for (const [x, y] of g.line) { const [sx, sy] = toScreen(x + 0.5, y + 0.5); draw(c, (d.wall === 'pal' ? 'w_pal_' : 'w_stone_') + 0, sx, sy, cam.z, false, 0.55); } return; }
  let name = d.sprite; if (d.wall) name = (d.wall === 'pal' ? 'w_pal_0' : 'w_stone_0'); if (d.gate) name = `g_${d.gate}_x`;
  const [sx, sy] = toScreen(g.x + d.w / 2, g.y + d.h / 2);
  draw(c, name, sx, sy, cam.z, false, 0.6);
}

// ---------------------------------------------------------------- minimap
export function drawMinimap(mc) {
  if (!G.ready) return;
  const c = mc.getContext('2d'); const S = mc.width; const k = S / Math.max(G.W, G.H);
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S);
  // rotate 45deg so it matches the isometric view
  c.save(); c.translate(S / 2, S / 2); c.scale(0.70, 0.36); c.rotate(Math.PI / 4); c.translate(-G.W * k / 2, -G.H * k / 2);
  const m = G.map; const MC = { 0: '#7f9f4b', 1: '#45652e', 2: '#8d8c7a', 3: '#3f7ea0', 4: '#c2b080', 5: '#5d6c3c', 6: '#9a7d55', 7: '#a7a194' };
  for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) { const i = y * G.W + x; c.fillStyle = m.tree[i] ? '#3f5f2a' : MC[m.ter[i]]; c.fillRect(x * k, y * k, k + 0.6, k + 0.6); }
  for (const b of G.buildings) { c.fillStyle = b.dane ? '#c33' : isDefense(b) ? '#d9d2bf' : '#f0c04a'; c.fillRect(b.x * k, b.y * k, b.w * k, b.h * k); }
  for (const u of G.units) if (!u.dead && !u.hidden) { c.fillStyle = u.side ? '#ff3b2b' : u.role === 'troop' ? '#5aa0ff' : '#fff2c0'; c.fillRect(u.x * k - 1.5, u.y * k - 1.5, 3, 3); }
  for (const s of G.ships) { c.fillStyle = '#ff3b2b'; c.fillRect(s.x * k - 3, s.y * k - 3, 6, 6); }
  // camera
  const corners = [toWorld(0, 0), toWorld(cam.vw, 0), toWorld(cam.vw, cam.vh), toWorld(0, cam.vh)];
  c.strokeStyle = '#fff'; c.lineWidth = 2 / k; c.beginPath(); corners.forEach(([x, y], i) => i ? c.lineTo(x * k, y * k) : c.moveTo(x * k, y * k)); c.closePath(); c.stroke();
  c.restore();
}
export function minimapToWorld(mc, px, py) {
  const S = mc.clientWidth; const k = S / Math.max(G.W, G.H);
  let x = px - S / 2, y = py - S / 2; x /= 0.70; y /= 0.36;
  const a = -Math.PI / 4; const rx = x * Math.cos(a) - y * Math.sin(a), ry = x * Math.sin(a) + y * Math.cos(a);
  return [(rx + G.W * k / 2) / k, (ry + G.H * k / 2) / k];
}
