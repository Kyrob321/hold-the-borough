// Sprite atlases rendered in Blender (see blender/sprites.py, tools/pack.py).
export const A = { frames: null, imgs: [], scale: 0.5, ready: false };

export async function loadAtlas(base = 'assets/') {
  const j = await (await fetch(base + 'atlas.json', { cache: 'no-cache' })).json();
  A.frames = j.frames; A.scale = j.scale;
  A.imgs = await Promise.all(Array.from({ length: j.atlases }, (_, i) => new Promise((res, rej) => {
    const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = `${base}atlas${i}.${j.ext || 'png'}?v=${j.ver || 1}`;
  })));
  A.ready = true;
}

export const has = (name) => !!(A.frames && A.frames[name]);

// Draw sprite so its anchor lands on (x, y). s = zoom. flip mirrors around the anchor.
export function draw(ctx, name, x, y, s = 1, flip = false, alpha = 1) {
  const f = A.frames[name]; if (!f) return;
  const [ai, fx, fy, w, h, ax, ay] = f; const k = A.scale * s;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  if (flip) {
    ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1);
    ctx.drawImage(A.imgs[ai], fx, fy, w, h, -ax * k, -ay * k, w * k, h * k);
    ctx.restore();
  } else {
    ctx.drawImage(A.imgs[ai], fx, fy, w, h, x - ax * k, y - ay * k, w * k, h * k);
  }
  if (alpha !== 1) ctx.globalAlpha = 1;
}

// Draw a sprite centred in a small canvas (for menu cards and icons).
export function thumb(name, size = 64, pad = 4) {
  const c = document.createElement('canvas'); const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = c.height = size * dpr; c.style.width = c.style.height = size + 'px';
  const f = A.frames[name]; if (!f) return c;
  const [ai, fx, fy, w, h] = f; const k = Math.min((size - pad * 2) * dpr / w, (size - pad * 2) * dpr / h);
  const ctx = c.getContext('2d');
  ctx.drawImage(A.imgs[ai], fx, fy, w, h, (c.width - w * k) / 2, (c.height - h * k) / 2, w * k, h * k);
  return c;
}

export function spriteSize(name) {
  const f = A.frames[name]; return f ? [f[3] * A.scale, f[4] * A.scale] : [0, 0];
}
