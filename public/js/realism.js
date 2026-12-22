// The natural world: terrain, water, sun, shadows and weather. Everything is still drawn in code.
// Terrain is painted once into large chunks and reused, so the detail costs almost nothing per frame.
import { N, T } from './world.js';

const HW = 64, HH = 32; // half a tile on screen, in world pixels
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

// ---------- repeatable noise ----------
export function hash2(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const mod = (a, n) => ((a % n) + n) % n;
/** Smooth 0..1 noise. With a period the pattern repeats exactly, so textures tile without seams. */
export function noise(x, y, period = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
  const w = period ? k => mod(k, period) : k => k;
  const a = hash2(w(xi), w(yi)), b = hash2(w(xi + 1), w(yi)), c = hash2(w(xi), w(yi + 1)), d = hash2(w(xi + 1), w(yi + 1));
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
const fbm = (x, y, p = 0) => noise(x, y, p) * 0.55 + noise(x * 2 + 17, y * 2 + 5, p * 2) * 0.3 + noise(x * 4 + 3, y * 4 + 29, p * 4) * 0.15;

// ---------- the sun ----------
/**
 * Where shadows fall at an hour of the day. dir is a unit vector in tiles; reach is how many times its own
 * height an object's shadow stretches: long at dawn and dusk, short at midday. At night the moon casts a faint one.
 * The sun stays on the left of the screen, matching the lit side of every building.
 */
export function sunAt(hour) {
  const h = ((hour % 24) + 24) % 24, up = h > 5.5 && h < 20;
  const p = up ? (h - 5.5) / 14.5 : 0.35, height = Math.sin(p * Math.PI);
  const a = lerp(0.12, -1.72, p); // from down-right, through right, to up-right
  return { dir: [Math.cos(a), Math.sin(a)], reach: up ? Math.min(2.1, 0.42 + 0.42 * (1 - height) / Math.max(0.12, height)) : 0.7, alpha: up ? 0.12 + 0.24 * Math.min(1, height * 2.2) : 0.1, up };
}
/** The colour that daylight multiplies the scene by, from blue moonlight to white noon to a golden evening. */
const LIGHT = [[0, '#6476B2'], [4.8, '#6878B2'], [6, '#D8B6BC'], [7, '#FFE3CA'], [9, '#FFF9EE'], [12, '#FFFFFF'], [16, '#FFF8E8'], [18, '#FFDDB0'], [19.2, '#F4BFA8'], [20.2, '#8E86B8'], [21.5, '#6879B6'], [24, '#6476B2']].map(([h, c]) => [h, rgb(c)]);
export function lightAt(hour) {
  const h = ((hour % 24) + 24) % 24;
  for (let k = 1; k < LIGHT.length; k++) if (h <= LIGHT[k][0]) { const [a, ca] = LIGHT[k - 1], [b, cb] = LIGHT[k]; return mix3(ca, cb, (h - a) / (b - a)); }
  return LIGHT[0][1];
}

/** Outline of a box's shadow on flat ground, always wound the same way so overlapping shadows merge. */
export function shadowHull(x, y, w, d, dx, dy) {
  const pts = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
  const all = [...pts, ...pts.map(([a, b]) => [a + dx, b + dy])].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = list => { const out = []; for (const p of list) { while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop(); out.push(p); } out.pop(); return out; };
  return [...half(all), ...half([...all].reverse())];
}

// ---------- shorelines and path edges ----------
/** Follow the outline of a set of tiles. Returns closed loops of corner points. */
export function traceLoops(test) {
  const next = new Map(), key = (i, j) => i * 1000 + j;
  const add = (a, b, c, d) => { const k = key(a, b); if (!next.has(k)) next.set(k, []); next.get(k).push([c, d]); };
  for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) {
    if (!test(i, j)) continue;
    if (!test(i, j - 1)) add(i, j, i + 1, j);
    if (!test(i + 1, j)) add(i + 1, j, i + 1, j + 1);
    if (!test(i, j + 1)) add(i + 1, j + 1, i, j + 1);
    if (!test(i - 1, j)) add(i, j + 1, i, j);
  }
  const loops = [];
  for (const [k, outs] of next) while (outs.length) {
    const start = [Math.floor(k / 1000), k % 1000], loop = [start];
    let p = outs.pop();
    while (p && !(p[0] === start[0] && p[1] === start[1])) { loop.push(p); const o = next.get(key(...p)); p = o && o.pop(); }
    if (loop.length > 3) loops.push(loop);
  }
  return loops;
}
/** Turn stepped tile corners into a natural curve. wobble adds small irregularities that don't change from visit to visit. */
export function smoothLoop(loop, rounds = 6, wobble = 0) {
  let pts = [];
  loop.forEach((p, k) => { const q = loop[(k + 1) % loop.length]; for (let s = 0; s < 3; s++) pts.push([lerp(p[0], q[0], s / 3), lerp(p[1], q[1], s / 3)]); });
  for (let r = 0; r < rounds; r++) pts = pts.map((p, k) => { const a = pts[(k + pts.length - 1) % pts.length], b = pts[(k + 1) % pts.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
  return wobble ? pts.map(([x, y]) => [x + (noise(x * 1.7 + 9, y * 1.7) - 0.5) * wobble, y + (noise(x * 1.7, y * 1.7 + 40) - 0.5) * wobble]) : pts;
}
const px = (x, y) => [(x - y) * HW, (x + y) * HH];
function pathOf(loops) {
  const p = new Path2D();
  for (const l of loops) { l.forEach(([x, y], k) => { const [a, b] = px(x, y); k ? p.lineTo(a, b) : p.moveTo(a, b); }); p.closePath(); }
  return p;
}

// ---------- textures ----------
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function pixels(size, fn) {
  const c = canvasOf(size, size), g = c.getContext('2d'), im = g.createImageData(size, size), d = im.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const [r, gg, b, a = 255] = fn(x, y), k = (y * size + x) * 4; d[k] = r; d[k + 1] = gg; d[k + 2] = b; d[k + 3] = a; }
  g.putImageData(im, 0, 0);
  return c;
}
const once = new Map();
const memo = (k, fn) => { if (!once.has(k)) once.set(k, fn()); return once.get(k); };

// Paving seen from above, 4 x 4 tiles, with each stone lit from the top left. Drawn onto the ground in perspective.
const PAVE = 320, PER_TILE = PAVE / 4;
const MATERIAL = {
  3: { kind: 'cobble', cells: 26, cols: ['#CDB48C', '#BFA57E', '#D8C29C', '#B79C78'], joint: '#8F7A5A' },
  4: { kind: 'slab', nx: 8, ny: 8, cols: ['#D8D0C2', '#CDC4B4', '#E0D9CC', '#C9C0B2'], joint: '#9C9282' },
  7: { kind: 'plank', nx: 2, ny: 28, cols: ['#A67C52', '#97704A', '#B58A5E', '#8B6844'], joint: '#4F3A28' },
  13: { kind: 'rough', cols: ['#5B5F66', '#666A71'] },
  14: { kind: 'cobble', cells: 26, cols: ['#A8A49C', '#99958E', '#B7B3AB', '#8E8B86'], joint: '#66635D' },
  15: { kind: 'slab', nx: 12, ny: 12, cols: ['#C98660', '#BA7752', '#D4946E'], joint: '#8A5539' },
  16: { kind: 'rough', cols: ['#CFC8B8', '#DDD6C8'], coarse: true },
  17: { kind: 'slab', nx: 12, ny: 12, cols: ['#A84E44', '#98443C', '#B45A4E'], joint: '#6E2F2A' },
  18: { kind: 'slab', nx: 8, ny: 8, cols: ['#C4CBD4', '#BAC2CC', '#CDD3DB'], joint: '#8E99A8' },
  20: { kind: 'brick', nx: 12, ny: 32, cols: ['#A9604A', '#985440', '#B56C54', '#8D4C3B'], joint: '#7D6A5C' },
  21: { kind: 'slab', nx: 8, ny: 8, cols: ['#DDDFE1', '#D3D6D9', '#E6E7E8'], joint: '#A3A9AF' },
  22: { kind: 'slab', nx: 8, ny: 12, cols: ['#D3B384', '#C6A677', '#DCBF94'], joint: '#947A54' },
};
export const hasMaterial = t => !!MATERIAL[t];
function paving(type) {
  return memo('pave' + type, () => {
    const m = MATERIAL[type], cols = m.cols.map(rgb), joint = rgb(m.joint || m.cols[0]), S = PAVE;
    const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
    const grain = (x, y) => 0.93 + 0.14 * hash2(x, y);
    const stain = (x, y) => 0.9 + 0.2 * fbm(x / S * 8, y / S * 8, 8);
    if (m.kind === 'rough') return pixels(S, (x, y) => {
      const g = m.coarse ? 0.84 + 0.3 * noise(x / S * 160, y / S * 160, 160) : 0.88 + 0.24 * hash2(x, y);
      return shade(mix3(cols[0], cols[1], fbm(x / S * 6, y / S * 6, 6)), g * stain(x, y));
    });
    if (m.kind === 'cobble') {
      const n = m.cells, at = (a, b) => [a + 0.18 + 0.64 * hash2(mod(a, n) + 91, mod(b, n)), b + 0.18 + 0.64 * hash2(mod(a, n), mod(b, n) + 57)];
      return pixels(S, (x, y) => {
        const u = x / S * n, v = y / S * n, cu = Math.floor(u), cv = Math.floor(v);
        let d1 = 9, d2 = 9, best = null;
        for (let b = cv - 1; b <= cv + 1; b++) for (let a = cu - 1; a <= cu + 1; a++) { const p = at(a, b), d = Math.hypot(u - p[0], v - p[1]); if (d < d1) { d2 = d1; d1 = d; best = [a, b, p]; } else if (d < d2) d2 = d; }
        const e = d2 - d1, id = hash2(mod(best[0], n) * 3 + 1, mod(best[1], n) * 5 + 2);
        const slope = clamp(1 - e / 0.32) * ((best[2][0] - u) + (best[2][1] - v)) * 0.42;
        const c = shade(cols[Math.floor(id * cols.length)], (1 + slope) * grain(x, y) * stain(x, y));
        return mix3(joint, c, smooth(clamp((e - 0.05) / 0.12)));
      });
    }
    // slabs, bricks and planks share a grid; bricks and planks are staggered row by row
    const { nx, ny } = m, stag = m.kind !== 'slab', bw = S / nx, bh = S / ny, gap = m.kind === 'slab' ? 1.3 : 1;
    return pixels(S, (x, y) => {
      const row = Math.floor(y / bh), xx = mod(x + (stag ? (row % 2) * bw / 2 : 0), S), col = Math.floor(xx / bw);
      const lx = xx - col * bw, ly = y - row * bh, id = hash2(col * 7 + 3, row * 13 + 1);
      const edge = Math.min(lx, ly, bw - lx, bh - ly);
      const bevel = edge < gap + 1.2 ? (lx < gap + 1.2 || ly < gap + 1.2 ? 1.1 : 0.86) : 1;
      const wood = m.kind === 'plank' ? 0.88 + 0.24 * noise(xx / 26 + id * 40, ly * 1.3 + row * 9) : 1;
      const c = shade(cols[Math.floor(id * cols.length)], bevel * wood * grain(x, y) * stain(x, y));
      return edge < gap ? mix3(joint, c, 0.15) : c;
    });
  });
}

// Blades of grass, as light and dark strokes over whatever colour the ground is.
const bladeTex = () => memo('blades', () => {
  const w = 512, h = 256, c = canvasOf(w, h), g = c.getContext('2d');
  g.lineCap = 'round';
  for (let k = 0; k < 5200; k++) {
    const x = hash2(k, 1) * w, y = hash2(k, 2) * h, len = 3 + hash2(k, 3) * 6, lean = (hash2(k, 4) - 0.4) * 4, tone = hash2(k, 5);
    g.strokeStyle = tone < 0.46 ? `rgba(24,52,18,${0.1 + tone * 0.35})` : `rgba(226,240,150,${(tone - 0.4) * 0.42})`; g.lineWidth = 0.7 + hash2(k, 6) * 0.7;
    for (const ox of [-w, 0, w]) for (const oy of [0, h]) { if (x + ox < -12 || x + ox > w + 12 || y + oy > h + 12) continue; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + lean * 0.3, y + oy - len * 0.6, x + ox + lean, y + oy - len); g.stroke(); }
  }
  return c;
});
const sandTex = () => memo('sand', () => pixels(256, (x, y) => {
  const r = Math.sin((y + 10 * noise(x / 32, y / 32, 8)) / 256 * Math.PI * 2 * 14) * 0.5 + 0.5, g = hash2(x, y);
  return g > 0.5 ? [255, 246, 220, (g - 0.5) * 90 + r * 16] : [110, 80, 40, (0.5 - g) * 90 + (1 - r) * 14];
}));
// Sunlight on moving water: thin bright ridges on a clear background.
const waveTex = () => memo('waves', () => pixels(256, (x, y) => {
  const u = x / 256 * 8, v = y / 256 * 8, wx = noise(u, v, 8) * 1.6, wy = noise(u + 3.3, v + 7.1, 8) * 1.6;
  const n = Math.abs(noise(u + wx, v + wy, 8) - 0.5) * 2, ridge = Math.pow(1 - n, 7);
  return [225, 246, 255, ridge * 150];
}));
/** A soft-edged cloud, used for cloud shadows and morning mist. */
const puffTex = () => memo('puff', () => {
  const c = canvasOf(256, 128), g = c.getContext('2d');
  for (let k = 0; k < 16; k++) {
    const x = 60 + hash2(k, 8) * 136, y = 42 + hash2(k, 9) * 44, r = 22 + hash2(k, 10) * 20, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,.34)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  }
  return c;
});
const puffDark = () => memo('puffDark', () => { const c = canvasOf(256, 128), g = c.getContext('2d'); g.drawImage(puffTex(), 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#1C3048'; g.fillRect(0, 0, 256, 128); return c; });

// ---------- terrain ----------
const GRASS = [ // lush, middle, dry: one set per season
  ['#5F9E3F', '#7DB650', '#A9BF62'], ['#568F3A', '#74A648', '#A9AE5A'], ['#7C8A3E', '#A0953F', '#C08F42'], ['#7F8F6C', '#A3AD8C', '#B9B79A'],
].map(s => s.map(rgb));
const AUTUMN = 19, SNOW = rgb('#EDF2F7');
const CHUNK = 512, MAP = 6;
const isSand = t => t === T.SAND, isSea = t => t === T.SEA;

export class Ground {
  /** yard: a home garden, which has lawn and floors but no beach. */
  constructor(world, { season = 1, yard = false } = {}) {
    this.world = world; this.season = season; this.yard = yard; this.chunks = new Map(); this.tick = 0;
    const get = this.get = (i, j) => world.get(i, j), skin = this.skin = world.skin || {};
    const paved = t => t === T.PATH || t === T.PLAZA, land = (i, j) => { const t = get(i, j); return !isSea(t) && t !== T.DOCK; };
    const near = (i, j, f) => f(i + 1, j) || f(i - 1, j) || f(i, j + 1) || f(i, j - 1);
    // land carries on a little way under the docks, so there's never a gap where they meet
    const landTest = (i, j) => land(i, j) || (get(i, j) === T.DOCK && near(i, j, land));
    const green = (i, j) => { const t = get(i, j); return !isSea(t) && !isSand(t) && (t !== T.DOCK || near(i, j, (a, b) => land(a, b) && !isSand(get(a, b)))); };
    const S = yard ? 0 : 1;
    this.coast = traceLoops(landTest).map(l => smoothLoop(l, 9 * S, 0.34 * S));
    this.land = pathOf(this.coast);
    this.green = pathOf(traceLoops(green).map(l => smoothLoop(l, 7 * S, 0.42 * S)));
    this.pathLoops = traceLoops((i, j) => paved(get(i, j))).map(l => smoothLoop(l, 3 * S, 0.1 * S));
    this.path = pathOf(this.pathLoops);
    this.plaza = pathOf(traceLoops((i, j) => get(i, j) === T.PLAZA));
    this.pondLoops = traceLoops((i, j) => get(i, j) === T.POND).map(l => smoothLoop(l, 7, 0.3));
    this.pond = this.pondLoops.length ? pathOf(this.pondLoops) : null;
    this.floor = hasMaterial(skin[T.GRASS]) ? pathOf(traceLoops((i, j) => get(i, j) === T.GRASS)) : null; // paved cities
    this.tint = this.paintTint();
  }
  // One small picture of the whole island's ground colour. Scaled up smoothly, it blends lawn into meadow with no tile edges.
  paintTint() {
    const n = N * MAP, w = this.world, get = this.get, s = this.skin[T.GRASS] === AUTUMN ? 2 : this.season, pal = GRASS[s];
    const at = (x, y, t) => { const a = Math.floor(x - 0.5), b = Math.floor(y - 0.5), u = x - 0.5 - a, v = y - 0.5 - b, q = (i, j) => (get(i, j) === t ? 1 : 0); return lerp(lerp(q(a, b), q(a + 1, b), u), lerp(q(a, b + 1), q(a + 1, b + 1), u), v); };
    const solid = (w.objects || []).filter(o => o.w && o.d && !o.flat && !o.flatArt && o.i != null);
    const dark = new Float32Array(n * n);
    for (const o of solid) { // soft contact shade where a building meets the ground
      const r = 0.55;
      for (let y = Math.max(0, Math.floor((o.j - r) * MAP)); y < Math.min(n, (o.j + o.d + r) * MAP); y++) for (let x = Math.max(0, Math.floor((o.i - r) * MAP)); x < Math.min(n, (o.i + o.w + r) * MAP); x++) {
        const a = (x + 0.5) / MAP, b = (y + 0.5) / MAP, d = Math.hypot(Math.max(o.i - a, 0, a - o.i - o.w), Math.max(o.j - b, 0, b - o.j - o.d));
        dark[y * n + x] = Math.max(dark[y * n + x], (1 - clamp(d / r)) * 0.3);
      }
    }
    this.shade = pixels(n, (x, y) => [20, 30, 34, dark[y * n + x] * 255]);
    return pixels(n, (x, y) => {
      const u = (x + 0.5) / MAP, v = (y + 0.5) / MAP, big = fbm(u * 0.22 + 4, v * 0.22 + 8), small = fbm(u * 0.9 + 30, v * 0.9);
      const park = at(u, v, T.PARK), wild = at(u, v, T.MEADOW);
      const dry = clamp((big - 0.38) * 1.9 + (small - 0.5) * 0.7 + wild * 0.35 - park * 0.3);
      let c = dry < 0.5 ? mix3(pal[0], pal[1], dry * 2) : mix3(pal[1], pal[2], dry * 2 - 1);
      const k = 0.92 + small * 0.16; c = [c[0] * k, c[1] * k, c[2] * k];
      if (s === 3) c = mix3(c, SNOW, clamp((big * 0.5 + small * 0.7 - 0.36) * 4) * 0.92);
      return c;
    });
  }
  iso(g, img) { g.save(); g.transform(HW / MAP, HH / MAP, -HW / MAP, HH / MAP, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0); g.restore(); }
  pave(g, type, path, box) {
    g.save(); g.clip(path); g.transform(HW / PER_TILE, HH / PER_TILE, -HW / PER_TILE, HH / PER_TILE, 0, 0);
    g.fillStyle = g.createPattern(paving(type), 'repeat');
    // the chunk's corners in texture space
    const inv = ([x, y]) => [(x / HW + y / HH) / 2 * PER_TILE, (y / HH - x / HW) / 2 * PER_TILE], c = [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]].map(inv);
    const a = Math.min(...c.map(p => p[0])), b = Math.min(...c.map(p => p[1])); g.fillRect(a, b, Math.max(...c.map(p => p[0])) - a, Math.max(...c.map(p => p[1])) - b);
    g.restore();
  }
  paint(cx, cy, scale) {
    const c = canvasOf(CHUNK * scale, CHUNK * scale), g = c.getContext('2d');
    const x0 = cx * CHUNK, y0 = cy * CHUNK, box = [x0 - 2, y0 - 2, x0 + CHUNK + 4, y0 + CHUNK + 4], [bw, bh] = [box[2] - box[0], box[3] - box[1]];
    const fill = () => g.fillRect(box[0], box[1], bw, bh), { skin, season } = this;
    const inside = (x, y, m) => x > box[0] - m && x < box[2] + m && y > box[1] - m && y < box[3] + m;
    g.scale(scale, scale); g.translate(-x0, -y0); g.lineJoin = 'round'; g.lineCap = 'round';
    if (!this.yard) {
      // the sea bed shelves up to the beach: deep blue, then turquoise, then clear shallows
      for (const [w, col] of [[250, 'rgba(60,170,190,.10)'], [200, 'rgba(70,190,200,.12)'], [150, 'rgba(90,205,205,.16)'], [104, 'rgba(120,220,210,.20)'], [64, 'rgba(170,230,210,.28)'], [30, 'rgba(225,225,180,.42)']]) { g.strokeStyle = col; g.lineWidth = w; g.stroke(this.land); }
      g.save(); g.clip(this.land);
      g.fillStyle = '#E2CB9A'; fill(); g.fillStyle = g.createPattern(sandTex(), 'repeat'); fill();
      for (const [w, a] of [[58, 0.1], [40, 0.14], [22, 0.2]]) { g.strokeStyle = `rgba(128,92,52,${a})`; g.lineWidth = w; g.stroke(this.land); } // damp sand
      for (let k = 0; k < 40; k++) { const x = x0 + hash2(k + cx * 77, cy) * CHUNK, y = y0 + hash2(k, cy * 31 + cx) * CHUNK, r = 1 + hash2(k, 77) * 1.8; g.fillStyle = hash2(k, 5) < 0.5 ? 'rgba(120,100,80,.5)' : 'rgba(255,250,238,.8)'; g.beginPath(); g.ellipse(x, y, r * 1.4, r, 0, 0, 7); g.fill(); }
      g.restore();
      g.strokeStyle = 'rgba(96,74,36,.20)'; g.lineWidth = 9; g.save(); g.clip(this.land); g.stroke(this.green); g.restore();
    }
    // lawn
    g.save(); g.clip(this.green); this.iso(g, this.tint);
    g.globalAlpha = season === 3 && skin[T.GRASS] !== AUTUMN ? 0.45 : 1; g.fillStyle = g.createPattern(bladeTex(), 'repeat'); fill(); g.globalAlpha = 1;
    this.scatter(g, inside);
    g.restore();
    if (this.floor) { this.pave(g, skin[T.GRASS], this.floor, box); g.strokeStyle = 'rgba(40,50,70,.35)'; g.lineWidth = 2; g.stroke(this.floor); }
    // paths sit slightly into the grass, with a worn earth edge and blades growing over it
    g.strokeStyle = 'rgba(104,82,50,.30)'; g.lineWidth = 11; g.stroke(this.path); g.strokeStyle = 'rgba(84,64,38,.45)'; g.lineWidth = 5; g.stroke(this.path);
    this.pave(g, skin[T.PATH] ?? T.PATH, this.path, box);
    this.pave(g, skin[T.PLAZA] ?? T.PLAZA, this.plaza, box);
    g.save(); g.clip(this.path); g.strokeStyle = 'rgba(52,42,26,.16)'; g.lineWidth = 9; g.stroke(this.path); g.restore();
    g.strokeStyle = 'rgba(70,60,46,.35)'; g.lineWidth = 2; g.stroke(this.plaza);
    if (season === 3 && !this.yard) { g.save(); g.clip(this.path); g.strokeStyle = 'rgba(240,245,250,.6)'; g.lineWidth = 12; g.stroke(this.path); g.restore(); }
    if (!this.floor) this.fringe(g, inside);
    if (this.pond) this.paintPond(g);
    this.docks(g, box);
    g.save(); g.clip(this.land); this.iso(g, this.shade); g.restore();
    return c;
  }
  scatter(g, inside) { // wild flowers, clover, tufts and fallen leaves, always in the same places
    const autumn = this.season === 2 || this.skin[T.GRASS] === AUTUMN;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const t = this.get(i, j); if (t !== T.GRASS && t !== T.PARK && t !== T.MEADOW) continue;
      const [mx, my] = px(i + 0.5, j + 0.5); if (!inside(mx, my, 80)) continue;
      const bloom = this.season === 3 ? 0 : t === T.MEADOW ? 16 : hash2(i * 3, j * 7) < 0.28 ? 5 : 0, hue = Math.floor(hash2(i >> 2, j >> 2) * 4);
      for (let k = 0; k < bloom + 5; k++) {
        const [x, y] = px(i + hash2(i * 97 + k, j), j + hash2(i, j * 89 + k)), r = hash2(k * 5 + i, j * 11);
        if (k < bloom) { g.fillStyle = 'rgba(30,60,24,.35)'; g.fillRect(x - 0.4, y, 0.9, 3); g.fillStyle = [['#FFFFFF', '#F6E27A'], ['#F4D44E', '#FFF3B8'], ['#C79BE0', '#FFFFFF'], ['#EF8FA6', '#FFFFFF']][hue][r < 0.7 ? 0 : 1]; g.beginPath(); g.ellipse(x, y, 1.5 + r * 0.8, 1.1 + r * 0.5, 0, 0, 7); g.fill(); }
        else if (autumn && k < bloom + 4) { g.fillStyle = ['#C8672E', '#D99A36', '#A8472C', '#8C6A34'][Math.floor(r * 4)]; g.beginPath(); g.ellipse(x, y, 3, 1.4, r * 6, 0, 7); g.fill(); }
        else { g.strokeStyle = r < 0.5 ? 'rgba(34,66,24,.34)' : 'rgba(210,226,130,.36)'; g.lineWidth = 1.1; g.beginPath(); for (let q = -2; q <= 2; q++) { g.moveTo(x + q, y); g.lineTo(x + q * 2.3, y - 6 - r * 4 + Math.abs(q)); } g.stroke(); }
      }
    }
  }
  fringe(g, inside) { // grass leaning over the edge of every path
    const pal = GRASS[this.skin[T.GRASS] === AUTUMN ? 2 : this.season];
    g.lineWidth = 1.2;
    this.pathLoops.forEach(l => l.forEach(([x, y], k) => {
      const [a, b] = px(x, y); if (!inside(a, b, 30)) return;
      const q = l[(k + 1) % l.length], [c, d] = px(...q);
      if (isSand(this.get(Math.floor(x), Math.floor(y))) || this.get(Math.floor(x), Math.floor(y)) === T.DOCK) return;
      for (let n = 0; n < 7; n++) { const t = n / 7, h = hash2(k * 7 + n, Math.round(x * 50)); if (h < 0.3) continue; const sx = lerp(a, c, t) + (h - 0.5) * 5, sy = lerp(b, d, t) + 2; g.strokeStyle = css(mix3(pal[0], pal[1], h), 0.95); g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx, sy - 4, sx + (h - 0.6) * 7, sy - 4 - h * 5); g.stroke(); }
    }));
  }
  paintPond(g) {
    g.strokeStyle = 'rgba(70,56,32,.55)'; g.lineWidth = 12; g.stroke(this.pond); g.strokeStyle = 'rgba(150,132,92,.8)'; g.lineWidth = 5; g.stroke(this.pond);
    g.save(); g.clip(this.pond); g.fillStyle = '#2C6F86'; g.fill(this.pond);
    for (const [w, col] of [[130, 'rgba(60,140,150,.35)'], [84, 'rgba(84,160,154,.38)'], [44, 'rgba(120,160,124,.42)'], [18, 'rgba(126,118,76,.6)']]) { g.strokeStyle = col; g.lineWidth = w; g.stroke(this.pond); }
    g.restore();
    // stones and reeds around the bank
    for (const l of this.pondLoops) l.forEach(([x, y], k) => {
      const h = hash2(k, 41), [a, b] = px(x, y);
      if (h < 0.3) { const r = 4 + h * 14; g.fillStyle = '#77756C'; g.beginPath(); g.ellipse(a, b, r, r * 0.62, 0, 0, 7); g.fill(); g.fillStyle = '#A5A297'; g.beginPath(); g.ellipse(a - r * 0.2, b - r * 0.2, r * 0.68, r * 0.36, 0, 0, 7); g.fill(); }
      else if (h > 0.72) for (let q = 0; q < 6; q++) { const u = hash2(k, q + 60), sx = a + (u - 0.5) * 16, H = 14 + u * 16; g.strokeStyle = u < 0.5 ? '#567A36' : '#7E9C48'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(sx, b + 2); g.quadraticCurveTo(sx, b - H * 0.6, sx + (u - 0.4) * 9, b - H); g.stroke(); if (u > 0.7) { g.strokeStyle = '#6B4526'; g.lineWidth = 3; g.beginPath(); g.moveTo(sx + (u - 0.4) * 7, b - H * 0.72); g.lineTo(sx + (u - 0.4) * 9, b - H); g.stroke(); } }
    });
  }
  docks(g, box) {
    const tiles = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (this.get(i, j) === T.DOCK) { const [x, y] = px(i, j); if (x > box[0] - 80 && x < box[2] + 80 && y > box[1] - 110 && y < box[3] + 20) tiles.push([i, j, x, y]); }
    if (!tiles.length) return;
    for (const [i, j, x, y] of tiles) for (const [open, ex, ey, col] of [[isSea(this.get(i + 1, j)), x + HW, y + HH, '#6E5036'], [isSea(this.get(i, j + 1)), x - HW, y + HH, '#7F5E40']]) {
      if (!open) continue;
      g.fillStyle = 'rgba(12,44,60,.32)'; g.beginPath(); g.moveTo(ex, ey + 8); g.lineTo(x, y + 72); g.lineTo(x, y + 92); g.lineTo(ex, ey + 28); g.fill();
      for (const t of [0.12, 0.62]) { const a = lerp(ex, x, t), b = lerp(ey, y + 64, t); g.fillStyle = '#4C3826'; g.fillRect(a - 3, b, 6, 26); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(a - 5, b + 25, 10, 1.5); }
      g.fillStyle = col; g.beginPath(); g.moveTo(ex, ey); g.lineTo(x, y + 64); g.lineTo(x, y + 72); g.lineTo(ex, ey + 8); g.fill();
    }
    const p = new Path2D(); for (const [, , x, y] of tiles) { p.moveTo(x, y - 0.5); p.lineTo(x + HW + 0.8, y + HH); p.lineTo(x, y + 64.5); p.lineTo(x - HW - 0.8, y + HH); p.closePath(); }
    this.pave(g, T.DOCK, p, box);
  }
  /** Draw every visible chunk, painting any that are new. view is [left, top, right, bottom] in world pixels. */
  draw(ctx, view, zoom, dpr) {
    // chunk edges land on whole screen pixels, so neighbours meet with no gap and no overlap
    const m = ctx.getTransform(), snapX = x => Math.round(x * m.a + m.e), snapY = y => Math.round(y * m.d + m.f);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const scale = zoom * dpr > 0.95 ? 1.5 : zoom * dpr > 0.5 ? 1 : 0.5; this.tick++;
    let seen = 0;
    for (let cy = Math.max(-1, Math.floor(view[1] / CHUNK)); cy <= Math.min(Math.floor((N * 64 + 160) / CHUNK), Math.floor(view[3] / CHUNK)); cy++) for (let cx = Math.max(Math.floor(-(N * HW + 160) / CHUNK), Math.floor(view[0] / CHUNK)); cx <= Math.min(Math.floor((N * HW + 160) / CHUNK), Math.floor(view[2] / CHUNK)); cx++) {
      const k = cx + ',' + cy + ',' + scale; let e = this.chunks.get(k);
      if (!e) this.chunks.set(k, e = { c: this.paint(cx, cy, scale), t: 0 });
      e.t = this.tick; seen++;
      const x = snapX(cx * CHUNK), y = snapY(cy * CHUNK);
      ctx.drawImage(e.c, x, y, snapX((cx + 1) * CHUNK) - x, snapY((cy + 1) * CHUNK) - y);
    }
    ctx.restore();
    if (this.chunks.size > seen + 14) for (const [k] of [...this.chunks].filter(([, e]) => e.t !== this.tick).sort((a, b) => a[1].t - b[1].t).slice(0, this.chunks.size - seen - 14)) this.chunks.delete(k);
  }
}
const grounds = new WeakMap();
/** The painted terrain for a world. Repainted when the season changes or a tile does. */
export function groundFor(world, season, yard) {
  let sum = season + 1; if (world.tiles) for (let k = 0; k < world.tiles.length; k++) sum = (Math.imul(sum, 31) + world.tiles[k]) | 0;
  let g = grounds.get(world);
  if (!g || g.sum !== sum) { g = new Ground(world, { season, yard }); g.sum = sum; grounds.set(world, g); }
  return g;
}

// ---------- moving water ----------
export function drawSea(ctx, W, H, cam, time, grey, fancy) {
  const g = ctx.createLinearGradient(0, 0, 0, H), a = mix3(rgb('#3E93B8'), rgb('#6F8797'), grey), b = mix3(rgb('#1F6A96'), rgb('#4A6476'), grey);
  g.addColorStop(0, css(a)); g.addColorStop(1, css(b)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (fancy) ripples(ctx, W, H, cam, time, 0.55 - grey * 0.3);
}
function ripples(ctx, W, H, cam, time, alpha) {
  const pat = ctx.createPattern(waveTex(), 'repeat');
  for (const [s, vx, vy, a] of [[1.5, 9, 4, 1], [2.7, -6, 5, 0.7]]) {
    ctx.save(); ctx.globalAlpha = alpha * a; ctx.translate(W / 2, H / 2); ctx.scale(cam.zoom * s, cam.zoom * s * 0.5);
    const ox = mod(cam.x / s + time * vx, 256), oy = mod(cam.y / s * 2 + time * vy, 256), rw = W / cam.zoom / s, rh = H / cam.zoom / s * 2;
    ctx.translate(-ox, -oy); ctx.fillStyle = pat; ctx.fillRect(ox - rw / 2, oy - rh / 2, rw, rh); ctx.restore();
  }
}
/** Waves rolling up the beach: lines of foam that travel in, thin out and slide back. Drawn in world pixels. */
export function drawSurf(ctx, ground, time, view, still) {
  if (!ground.coastN) ground.coastN = ground.coast.map(l => l.map((p, k) => { const a = l[(k + l.length - 1) % l.length], b = l[(k + 1) % l.length], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1; return [p[0], p[1], dy / m, -dx / m]; }));
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let w = 0; w < 3; w++) {
    const f = still ? w / 3 : (time * 0.11 + w / 3) % 1, off = lerp(0.95, -0.1, 1 - (1 - f) * (1 - f)), a = Math.sin(f * Math.PI);
    ctx.strokeStyle = `rgba(255,255,255,${0.72 * a})`; ctx.lineWidth = 1.5 + 4.5 * f;
    ctx.beginPath();
    for (const l of ground.coastN) { let on = false; for (let k = 0; k <= l.length; k++) { const p = l[k % l.length], q = off + (noise(p[0] * 1.3 + w * 9, p[1] * 1.3 + time * 0.12) - 0.5) * 0.3, [x, y] = px(p[0] + p[2] * q, p[1] + p[3] * q); if (x < view[0] - 80 || x > view[2] + 80 || y < view[1] - 60 || y > view[3] + 60 || noise(p[0] * 0.9 + w * 5, p[1] * 0.9 + 70) < 0.3 || [0.1, 0.5].some(e => ground.get(Math.floor(p[0] + p[2] * (q + e)), Math.floor(p[1] + p[3] * (q + e))) === T.DOCK)) { on = false; continue; } on ? ctx.lineTo(x, y) : ctx.moveTo(x, y); on = true; } }
    ctx.stroke();
  }
}
export function drawPondShine(ctx, ground, W, H, cam, time, grey) {
  if (!ground.pond) return;
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y); ctx.clip(ground.pond); ctx.translate(cam.x, cam.y); ctx.scale(1 / cam.zoom, 1 / cam.zoom); ctx.translate(-W / 2, -H / 2);
  ripples(ctx, W, H, cam, time * 0.35, 0.4 - grey * 0.2); ctx.restore();
}

// ---------- shadows ----------
/** Draw all ground shadows as one shape. solids: {x,y,w,d,h}; rounds: {x,y,h,r}, heights in world pixels. */
export function drawShadows(ctx, toScreen, z, sun, solids, rounds, strength = 1) {
  for (const [grow, share] of [[1, 0.55], [0.9, 0.45]]) { // two passes give a softer far edge
    ctx.beginPath();
    for (const s of solids) {
      const k = s.h / 64 * sun.reach * grow;
      shadowHull(s.x, s.y, s.w, s.d, sun.dir[0] * k, sun.dir[1] * k).forEach(([x, y], n) => { const [a, b] = toScreen(x, y); n ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.closePath();
    }
    for (const r of rounds) {
      const k = r.h / 64 * sun.reach, [a, b] = toScreen(r.x, r.y), [c, d] = toScreen(r.x + sun.dir[0] * k, r.y + sun.dir[1] * k), R = r.r * grow * z, ang = Math.atan2(d - b, c - a), len = Math.hypot(c - a, d - b);
      if (r.trunk) { const nx = -Math.sin(ang) * 4 * z, ny = Math.cos(ang) * 4 * z; ctx.moveTo(a - nx, b - ny); ctx.lineTo(c - nx, d - ny); ctx.lineTo(c + nx, d + ny); ctx.lineTo(a + nx, b + ny); ctx.closePath(); ctx.moveTo(c + R * 1.15, d); ctx.ellipse(c, d, R * 1.15, R * 0.62, 0, 0, Math.PI * 2); ctx.closePath(); }
      else { const mx = (a + c) / 2, my = (b + d) / 2, L = len / 2 + R * 0.6; ctx.moveTo(mx + Math.cos(ang) * L, my + Math.sin(ang) * L); ctx.ellipse(mx, my, L, R * 0.5, ang, 0, Math.PI * 2); ctx.closePath(); }
    }
    ctx.fillStyle = `rgba(18,30,58,${sun.alpha * share * strength})`; ctx.fill();
  }
}

// ---------- sky and weather ----------
export function drawCloudShadows(ctx, toScreen, z, time, amount) {
  ctx.save(); ctx.globalAlpha = amount;
  for (let k = 0; k < 6; k++) { const [x, y] = toScreen(mod(k * 13 + time * 0.3, 64) - 10, (k * 17) % 44), s = (700 + (k % 3) * 220) * z; ctx.drawImage(puffDark(), x - s / 2, y - s / 4, s, s / 2); }
  ctx.restore();
}
/** Low mist that lies over the island around sunrise and in the rain. */
export const mistAt = (hour, rain = 0) => Math.max(rain * 0.35, hour > 4 && hour < 9 ? Math.sin((hour - 4) / 5 * Math.PI) * 0.6 : 0);
export function drawMist(ctx, toScreen, z, time, amount) {
  if (amount < 0.02) return;
  ctx.save(); ctx.globalAlpha = amount;
  for (let k = 0; k < 8; k++) { const [x, y] = toScreen(mod(k * 9.7 + time * 0.12, 56) - 6, (k * 13 + 4) % 44), s = (900 + (k % 3) * 260) * z; ctx.drawImage(puffTex(), x - s / 2, y - s / 5, s, s / 2.5); }
  ctx.restore();
}
/** Wet ground: puddles on the paths that ripple while it rains, and stay for a while afterwards. */
export function drawPuddles(ctx, toScreen, world, window, z, time, wet, raining) {
  if (wet < 0.02) return;
  const [i0, i1, j0, j1] = window;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const t = world.get(i, j); if ((t !== T.PATH && t !== T.PLAZA) || hash2(i * 5 + 2, j * 3) > 0.34) continue;
    const u = hash2(i, j * 17), [x, y] = toScreen(i + 0.35 + u * 0.3, j + 0.5), r = (15 + u * 17) * z * (0.4 + 0.6 * wet);
    ctx.fillStyle = `rgba(66,86,104,${0.5 * wet})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, 0, 7); ctx.ellipse(x + r * 0.7, y + r * 0.16, r * 0.55, r * 0.25, 0, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(206,224,238,${0.42 * wet})`; ctx.beginPath(); ctx.ellipse(x - r * 0.1, y - r * 0.05, r * 0.72, r * 0.26, 0, 0, 7); ctx.fill();
    if (raining) { const p = (time * 1.4 + u * 7) % 1; ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - p)})`; ctx.lineWidth = 1.2 * z; ctx.beginPath(); ctx.ellipse(x + (u - 0.5) * r, y, r * 0.6 * p, r * 0.25 * p, 0, 0, 7); ctx.stroke(); }
  }
}
export function drawRain(ctx, W, H, time) {
  for (const [n, len, speed, a, lw] of [[130, 14, 700, 0.36, 1], [80, 28, 1050, 0.55, 1.5]]) { // far and near drops
    ctx.strokeStyle = `rgba(214,230,246,${a})`; ctx.lineWidth = lw; ctx.beginPath();
    for (let k = 0; k < n; k++) { const x = mod(hash2(k, n) * (W + 120) - time * speed * 0.16, W + 120) - 60, y = mod(hash2(n, k) * (H + 80) + time * speed * (0.9 + 0.2 * hash2(k, 3)), H + 80) - 40; ctx.moveTo(x, y); ctx.lineTo(x + len * 0.16, y - len); } ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(230,240,250,.5)'; ctx.lineWidth = 1; ctx.beginPath(); // splashes
  for (let k = 0; k < 46; k++) { const s = time * 2.6 + hash2(k, 9) * 5, n = Math.floor(s), p = s - n, x = hash2(k, n) * W, y = hash2(n, k + 400) * H; ctx.moveTo(x + 5 * p, y); ctx.ellipse(x, y, 5 * p, 2 * p, 0, 0, 7); } ctx.stroke();
}
/** Wood smoke from a chimney at (x, y) on screen. */
export function drawSmoke(ctx, x, y, z, time, seed) {
  for (let k = 0; k < 6; k++) { const p = (time * 0.13 + k / 6 + seed * 0.37) % 1, r = (4 + p * 15) * z; ctx.fillStyle = `rgba(236,238,242,${0.34 * (1 - p) * Math.min(1, p * 6)})`; ctx.beginPath(); ctx.arc(x + (Math.sin(p * 5 + seed) * 5 + p * 30) * z, y - p * 78 * z, r, 0, 7); ctx.fill(); }
}
/** Which windows have a light on: most in the evening, only a few after midnight. */
export const litShare = hour => (hour >= 17 && hour < 23 ? 0.62 : hour >= 23 || hour < 1 ? 0.3 : hour < 5 ? 0.1 : hour < 7 ? 0.4 : 0);
export function drawWindows(ctx, wins, sx, sy, z, share, seed, k) {
  ctx.fillStyle = `rgba(255,186,92,${0.62 * k})`; ctx.beginPath();
  wins.forEach((w, n) => { if (hash2(seed + n * 3, n) > share) return; w.forEach(([x, y], q) => (q ? ctx.lineTo(sx + x * z, sy + y * z) : ctx.moveTo(sx + x * z, sy + y * z))); ctx.closePath(); });
  ctx.fill();
}

// ---------- foliage and surfaces, used by the sprite art ----------
/** A tree crown built from hundreds of small leaf clusters, bright where the sun hits and deep green underneath. */
export function leafyCanopy(ctx, blobs, base, r, { leaf = 3.4, snow = 0 } = {}) {
  const c = rgb(base), dark = mix3(c, [18, 38, 34], 0.62), light = mix3(c, [255, 244, 170], 0.42);
  for (const [x, y, s] of blobs) { ctx.fillStyle = css(dark); ctx.beginPath(); ctx.arc(x, y, s * 0.93, 0, 7); ctx.fill(); }
  const top = Math.min(...blobs.map(b => b[1] - b[2])), low = Math.max(...blobs.map(b => b[1] + b[2])), dabs = [];
  for (const [x, y, s] of blobs) for (let k = 0; k < s * s * 0.2; k++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * s * 1.05, nx = Math.cos(a) * d / s, ny = Math.sin(a) * d / s;
    const sun = clamp(0.5 - nx * 0.34 - ny * 0.46 + (r() - 0.5) * 0.34 - ((y + ny * s - top) / (low - top) - 0.45) * 0.45);
    dabs.push([x + nx * s, y + ny * s, sun, a]);
  }
  dabs.sort((p, q) => p[2] - q[2]);
  for (const [x, y, sun, a] of dabs) {
    const white = snow && sun > 1 - snow; ctx.fillStyle = white ? '#F2F6FA' : css(sun < 0.5 ? mix3(dark, c, sun * 2) : mix3(c, light, sun * 2 - 1));
    ctx.beginPath(); ctx.ellipse(x, y, leaf * (0.75 + (a % 0.6)), leaf * 0.62, a, 0, 7); ctx.fill();
  }
}
export function bark(ctx, w0, w1, h, col, r) {
  const c = rgb(col), g = ctx.createLinearGradient(-w0, 0, w0, 0); g.addColorStop(0, css(mix3(c, [255, 230, 190], 0.25))); g.addColorStop(0.45, css(c)); g.addColorStop(1, css(mix3(c, [20, 16, 24], 0.55)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w0 * 1.5, 1); ctx.quadraticCurveTo(-w1 * 0.8, -h * 0.25, -w1, -h); ctx.lineTo(w1, -h); ctx.quadraticCurveTo(w1 * 0.8, -h * 0.25, w0 * 1.5, 1); ctx.quadraticCurveTo(0, 4, -w0 * 1.5, 1); ctx.fill();
  ctx.strokeStyle = 'rgba(30,18,12,.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let k = 0; k < 9; k++) { const x = (r() - 0.5) * w1 * 1.7, y = -r() * h * 0.85; ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 2, y - 5 - r() * 7); } ctx.stroke();
}
const grainTex = () => memo('grain', () => pixels(128, (x, y) => { const g = hash2(x, y) * 0.6 + noise(x / 16, y / 16, 8) * 0.4; return g > 0.5 ? [255, 250, 235, (g - 0.5) * 90] : [30, 26, 40, (0.5 - g) * 110]; }));
/** Age a finished building: plaster grain, sun on the upper walls and dampness near the ground. */
export function weatherSprite(ctx, x, y, w, h, tall) {
  ctx.save(); ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(128,116,98,.13)'; ctx.fillRect(x, y, w, h); // takes the edge off toy-bright paint
  ctx.fillStyle = ctx.createPattern(grainTex(), 'repeat'); ctx.fillRect(x, y, w, h);
  const g = ctx.createLinearGradient(0, -tall, 0, 90); g.addColorStop(0, 'rgba(255,240,205,.16)'); g.addColorStop(0.5, 'rgba(255,240,205,0)'); g.addColorStop(1, 'rgba(24,28,54,.20)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.restore();
}
