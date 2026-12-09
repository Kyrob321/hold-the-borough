// Mouse, keyboard and touch input.
import { G, emit, bAt, orderMove, orderAttack, orderAttackB, placeBuilding, canPlace, demolish, afford, isDefense, toast, bCost, digUp } from './game.js';
import { B, U } from './data.js';
import { cam, view, toWorld, toScreen, clampCam, iso } from './render.js';

export const tool = { kind: null, type: null, pendingTouch: null }; // kind: 'build' | 'demolish' | null
const ptrs = new Map();
let gesture = null; let canvas;
const isTouch = () => matchMedia('(pointer: coarse)').matches;

export function setTool(kind, type) {
  tool.kind = kind; tool.type = type || null; view.ghost = null; tool.pendingTouch = null;
  if (kind === 'build') { G.sel.clear(); view.selB = null; }
  emit('ghost', null); // any plan on screen is gone, so its ✓ Build bar goes too
  emit('tool', tool);
}

export function initInput(cv) {
  canvas = cv;
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', (e) => { try { cv.releasePointerCapture(e.pointerId); } catch (err) { /* gone */ } ptrs.delete(e.pointerId); gesture = null; view.box = null; });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', key);
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
}
const keys = new Set();
export function inputTick(dt) {
  const sp = 600 * dt / cam.z;
  if (keys.has('w') || keys.has('arrowup')) cam.y -= sp;
  if (keys.has('s') || keys.has('arrowdown')) cam.y += sp;
  if (keys.has('a') || keys.has('arrowleft')) cam.x -= sp;
  if (keys.has('d') || keys.has('arrowright')) cam.x += sp;
  if (keys.size) clampCam();
}
function key(e) {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase(); keys.add(k);
  if (k === 'escape') { if (view.ghost && view.ghost.line) { cancelPlan(); return; } setTool(null); G.sel.clear(); view.selB = null; emit('select'); }
  if (k === 'enter' && view.ghost && view.ghost.line) { e.preventDefault(); place(); }
  if (k === ' ') { e.preventDefault(); emit('togglePause'); }
  if (k === '1' || k === '2' || k === '3') emit('speed', +k);
  if (k === 'delete') { const b = view.selB && G.bmap.get(view.selB); if (b && !B[b.type].fixed) { demolish(b); view.selB = null; emit('select'); } }
}
function zoomAt(px, py, f) {
  const [wx, wy] = toWorld(px, py); cam.z *= f; clampCam();
  const [nx, ny] = toScreen(wx, wy); cam.x += (nx - px) / cam.z; cam.y += (ny - py) / cam.z; clampCam();
}

function down(e) {
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
  ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY, sx: e.offsetX, sy: e.offsetY, t: performance.now(), btn: e.button, type: e.pointerType });
  emit('userInput');
  if (ptrs.size === 2) { // pinch
    const [a, b] = [...ptrs.values()];
    gesture = { k: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; view.box = null; return;
  }
  const p = ptrs.get(e.pointerId);
  if (e.pointerType === 'mouse' && (e.button === 1 || (e.button === 2 && !G.sel.size))) { gesture = { k: 'pan' }; return; }
  if (e.pointerType === 'mouse' && e.button === 2) { gesture = { k: 'rclick' }; return; }
  if (tool.kind === 'build' && B[tool.type].drag) { const [wx, wy] = toWorld(p.x, p.y); startLine(wx, wy, false); updateWallLine(wx, wy); return; }
  if (tool.kind === 'demolish') { // drag across walls to plan knocking a stretch down
    const [wx, wy] = toWorld(p.x, p.y); const b = bAt(wx | 0, wy | 0);
    if (b && isDefense(b) && !B[b.type].fixed && !B[b.type].great) { startLine(wx, wy, true); updateWallLine(wx, wy); return; }
  }
  gesture = { k: 'maybe' };
  if (e.pointerType !== 'mouse') gesture.longT = setTimeout(() => { if (gesture && gesture.k === 'maybe') { gesture = { k: 'box' }; view.box = [p.sx, p.sy, p.x, p.y]; emit('haptic'); } }, 420);
}
function move(e) {
  const p = ptrs.get(e.pointerId);
  if (!p) { if (e.pointerType === 'mouse') hover(e.offsetX, e.offsetY); return; }
  const dx = e.offsetX - p.x, dy = e.offsetY - p.y; p.x = e.offsetX; p.y = e.offsetY;
  if (!gesture) return;
  if (gesture.k === 'pinch' && ptrs.size === 2) {
    const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    zoomAt(cx, cy, d / gesture.d); cam.x -= (cx - gesture.cx) / cam.z; cam.y -= (cy - gesture.cy) / cam.z; clampCam();
    gesture.d = d; gesture.cx = cx; gesture.cy = cy; return;
  }
  if (gesture.k === 'wall') { const [wx, wy] = toWorld(p.x, p.y); updateWallLine(wx, wy); return; }
  const moved = Math.hypot(p.x - p.sx, p.y - p.sy);
  if (gesture.k === 'maybe' && moved > 9) {
    clearTimeout(gesture.longT);
    if (p.type === 'mouse' && p.btn === 0 && tool.kind !== 'build') { gesture = { k: 'box' }; }
    else gesture = { k: 'pan' };
  }
  if (gesture.k === 'pan') { cam.x -= dx / cam.z; cam.y -= dy / cam.z; clampCam(); }
  if (gesture.k === 'box') view.box = [p.sx, p.sy, p.x, p.y];
  if (e.pointerType === 'mouse') hover(p.x, p.y);
}
function up(e) {
  // Safari can keep the mouse captured after a drag, so the next click (✓ Build) never reaches the button: let go explicitly
  try { if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
  const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
  if (!p || !gesture) { if (!ptrs.size) gesture = null; return; }
  clearTimeout(gesture.longT);
  const g = gesture;
  if (g.k === 'pinch') { if (!ptrs.size) gesture = null; return; }
  gesture = null;
  if (g.k === 'wall') { // a short tap in remove mode is a normal single knock-down
    if (g.remove && view.ghost && view.ghost.line.length === 1 && !(view.ghost.base || []).length) { view.ghost = null; tap(p.x, p.y, p.type); return; }
    planReady(); return; }
  if (g.k === 'box') { boxSelect(view.box); view.box = null; return; }
  if (g.k === 'rclick') { command(p.x, p.y); return; }
  if (g.k === 'maybe') tap(p.x, p.y, p.type);
}

// ---------------------------------------------------------------- hover / ghost
function hover(px, py) {
  const [wx, wy] = toWorld(px, py); view.hover = [wx, wy];
  if (tool.kind === 'build' && !B[tool.type].drag) setGhost(wx, wy);
}
function setGhost(wx, wy) {
  const d = B[tool.type]; const x = Math.round(wx - d.w / 2), y = Math.round(wy - d.h / 2);
  const c = canPlace(tool.type, x, y);
  view.ghost = { type: tool.type, x, y, ok: c.ok && afford(d.cost), why: c.ok ? (afford(d.cost) ? '' : 'Not enough materials') : c.why };
}
// Walls are drawn as a plan first: drag to draw, drag again from the plan's end to add a corner,
// then ✓ Build (or Enter). ✕ / Esc throws the plan away. Starting a drag anywhere else starts a new plan.
// In ⛏ Remove mode the same works for knocking down a stretch of wall.
function startLine(wx, wy, remove) {
  const x = wx | 0, y = wy | 0; const old = view.ghost && view.ghost.line && !!view.ghost.remove === remove && (remove || view.ghost.type === tool.type) ? view.ghost : null;
  const last = old && old.line[old.line.length - 1];
  const extend = last && Math.abs(last[0] - x) <= 1 && Math.abs(last[1] - y) <= 1;
  gesture = { k: 'wall', remove, x0: extend ? last[0] : x, y0: extend ? last[1] : y, base: extend ? old.line.slice(0, -1) : [] };
  emit('ghost', null);
}
function updateWallLine(wx, wy) {
  const g = gesture; const x1 = Math.max(0, Math.min(G.W - 1, wx | 0)), y1 = Math.max(0, Math.min(G.H - 1, wy | 0));
  // straight lines along a grid axis or a diagonal staircase
  const seg = []; let x = g.x0, y = g.y0; seg.push([x, y]);
  let n = 0;
  while ((x !== x1 || y !== y1) && n++ < 80) {
    const dx = Math.sign(x1 - x), dy = Math.sign(y1 - y);
    if (dx && dy) { if (Math.abs(x1 - x) >= Math.abs(y1 - y)) x += dx; else y += dy; } else { x += dx; y += dy; }
    seg.push([x, y]);
  }
  const line = [...g.base]; for (const t of seg) if (!line.some(([a, b]) => a === t[0] && b === t[1])) line.push(t);
  setPlan(line, g.remove);
}
function setPlan(line, remove) {
  if (remove) {
    const ok = line.map(([xx, yy]) => { const b = bAt(xx, yy); return !!(b && isDefense(b) && !B[b.type].fixed && !B[b.type].great); });
    view.ghost = { remove: true, type: 'palisade', line, okAt: (xx, yy) => ok[line.findIndex(([a, b]) => a === xx && b === yy)], spent: ok.filter(Boolean).length, ok: ok.some(Boolean) };
    return;
  }
  const d = B[tool.type]; let budget = Infinity;
  const cost = bCost(tool.type); for (const [k, v] of Object.entries(cost)) budget = Math.min(budget, Math.floor(G.res[k] / v));
  let spent = 0, why = '', short = false;
  const ok = line.map(([xx, yy]) => { const c = canPlace(tool.type, xx, yy); if (!c.ok && !why) why = c.why; if (c.ok && spent >= budget) short = true;
    const o = c.ok && spent < budget; if (o) spent++; return o; });
  const costTxt = Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ');
  if (short) why = `Not enough materials for the rest (each piece costs ${costTxt})`;
  view.ghost = { type: tool.type, line, okAt: (xx, yy) => ok[line.findIndex(([a, b]) => a === xx && b === yy)], spent, ok: spent > 0,
    blocked: line.length - spent, why: spent ? why : budget < 1 ? `Not enough materials (each piece costs ${costTxt})` : why || "Can't build there" };
}
function planReady() { const g = view.ghost; if (!g || !g.line) return; setPlan(g.line, g.remove); emit('ghost', view.ghost); }
export function cancelPlan() { view.ghost = null; emit('ghost', null); }
function commitPlan() {
  const g = view.ghost; if (!g || !g.line) return;
  setPlan(g.line, g.remove); // re-check: things may have changed since it was drawn
  let n = 0, why = '';
  if (g.remove) {
    for (const [x, y] of g.line) { const b = bAt(x, y); if (b && isDefense(b) && !B[b.type].fixed && !B[b.type].great && demolish(b)) n++; }
    view.ghost = null; emit('ghost', null); emit('removedLine', n); return;
  }
  for (const [x, y] of g.line) { if (!view.ghost.okAt(x, y)) continue; const r = placeBuilding(tool.type, x, y); if (r.ok) n++; else why = r.why; }
  view.ghost = null;
  emit('placed', { type: tool.type, n, why });
}

// ---------------------------------------------------------------- picking
export function unitAt(px, py) {
  let best = null, bd = (isTouch() ? 30 : 22) * Math.max(0.8, cam.z);
  for (const u of G.units) {
    if (u.dead || u.hidden) continue;
    const [sx, sy] = toScreen(u.x, u.y, u.z); const d = Math.hypot(px - sx, py - (sy - 16 * cam.z));
    if (d < bd) { bd = d; best = u; }
  }
  return best;
}
export function buildingAt(px, py) {
  // test the tile under the pointer at ground level, then a bit higher (tall sprites)
  for (const lift of [0, 0.6, 1.2]) {
    const [wx, wy] = toWorld(px, py + lift * 39 * cam.z);
    const b = bAt(Math.floor(wx), Math.floor(wy)); if (b) return b;
  }
  return null;
}
function boxSelect(box) {
  if (!box) return; const [ax, ay, bx, by] = box;
  const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), y0 = Math.min(ay, by), y1 = Math.max(ay, by);
  G.sel.clear(); view.selB = null;
  for (const u of G.units) {
    if (u.dead || u.side !== 0 || u.role !== 'troop') continue;
    const [sx, sy] = toScreen(u.x, u.y, u.z); if (sx >= x0 && sx <= x1 && sy - 12 * cam.z >= y0 && sy - 12 * cam.z <= y1) G.sel.add(u.id);
  }
  emit('select');
}
function command(px, py) {
  if (!G.sel.size) return;
  const u = unitAt(px, py);
  if (u && u.side === 1) { orderAttack(G.sel, u); view.flash.push({ x: u.x, y: u.y, t: 0 }); emit('order', 'attack'); return; }
  const db = buildingAt(px, py); // a Danish camp building: break it
  if (db && db.dane && G.mode === 'conquest') { if (orderAttackB(G.sel, db)) { view.flash.push({ x: db.x + db.w / 2, y: db.y + db.h / 2, t: 0 }); emit('order', 'attackB'); } return; }
  const [wx, wy] = toWorld(px, py);
  const n = orderMove(G.sel, wx, wy); if (n) { view.flash.push({ x: wx, y: wy, t: 0 }); emit('order', 'move'); }
}
const lastTap = { id: null, t: 0 };
function tap(px, py, type) {
  const [wx, wy] = toWorld(px, py);
  if (tool.kind === 'build') {
    const d = B[tool.type];
    if (d.drag) return;
    if (type === 'mouse') { setGhost(wx, wy); place(); return; }
    // touch: first tap shows the ghost, tapping it again places it
    const prev = view.ghost; setGhost(wx, wy);
    if (prev && prev.x === view.ghost.x && prev.y === view.ghost.y) place();
    else emit('ghost', view.ghost);
    return;
  }
  if (tool.kind === 'demolish') {
    const b = buildingAt(px, py); if (b) { emit('askDemolish', b); return; }
    if (G.mode === 'endless' && digUp(wx | 0, wy | 0)) toast('Dug up the path.', 'info', 2);
    return;
  }
  // Athelney: while the cakes burn, a tap on the hearth always rescues them (even with troops selected or standing near)
  if (G.cakes && G.cakes.on) { const hb = buildingAt(px, py); if (hb && hb.type === 'hearth') { view.selB = hb.id; emit('select'); return; } }
  const u = unitAt(px, py);
  if (u && u.side === 0 && u.role === 'troop') {
    // double-tap a soldier: select every soldier of that kind (all archers, all thegns...)
    const now = performance.now();
    if (lastTap.id === u.id && now - lastTap.t < 400) { lastTap.id = null; G.sel.clear(); for (const t of G.units) if (!t.dead && t.side === 0 && t.role === 'troop' && t.kind === u.kind) G.sel.add(t.id); view.selB = null; emit('select'); return; }
    lastTap.id = u.id; lastTap.t = now;
    if (G.sel.has(u.id) && G.sel.size === 1) { G.sel.clear(); }
    else if (type === 'mouse' && (window.event?.shiftKey)) G.sel.add(u.id);
    else { G.sel.clear(); G.sel.add(u.id); }
    view.selB = null; emit('select'); return;
  }
  if (G.sel.size) {
    if (u && u.side === 1) { command(px, py); return; }
    const b = buildingAt(px, py);
    if (b && (isDefense(b) || b.dane)) { command(px, py); return; }
    if (b && !b.dane && !B[b.type].walk) { G.sel.clear(); view.selB = b.id; emit('select'); return; }
    command(px, py); return;
  }
  if (u && u.side === 1) { emit('inspect', u); return; }
  if (u && u.side === 0) { emit('inspect', u); return; }
  const b = buildingAt(px, py);
  view.selB = b ? b.id : null; emit('select');
}
export function place() {
  const g = view.ghost; if (!g) return;
  if (g.line) return commitPlan();
  const r = placeBuilding(tool.type, g.x, g.y);
  emit('placed', { type: tool.type, n: r.ok ? 1 : 0, why: r.why, b: r.b });
  if (r.ok) { view.ghost = null; if (!isTouch()) { /* keep tool for quick repeat */ } }
  else setGhost(g.x + B[tool.type].w / 2, g.y + B[tool.type].h / 2);
}
