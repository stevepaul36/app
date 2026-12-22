// The city: streets, buildings, props, sky and light, plus the shapes everything collides with.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CITY, DISTRICTS, RIVALS } from './economy.js';

export const PITCH = 44, SPAN = 6, HALF = PITCH * SPAN / 2, EDGE = HALF + 12;
export const blockCenter = (r, c) => [(c - 2.5) * PITCH, (r - 2.5) * PITCH];
export const seeded = s => () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0; let t = s ^ (s >>> 13); t = Math.imul(t, 3266489917); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- geometry with colour baked in, so hundreds of parts can share one material ----------
const tint = new THREE.Color();
export function part(geo, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
  tint.set(color); const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) { c[k * 3] = tint.r; c[k * 3 + 1] = tint.g; c[k * 3 + 2] = tint.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv');
  return g;
}
export const fuse = list => mergeGeometries(list, false);
export const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const C = (r1, r2, h, n = 10) => new THREE.CylinderGeometry(r1, r2, h, n);
export const S = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b);
export const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05 });

// ---------- textures, all painted in code ----------
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function texture(c, repeat = true) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function speckle(g, w, h, n, a) { for (let k = 0; k < n; k++) { g.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } }
const STYLES = [
  { wall: '#8d5a46', trim: '#d8c9b0', brick: true, w: 0.5, h: 0.56 }, { wall: '#a9a294', trim: '#6f6a60', w: 0.56, h: 0.6 }, { wall: '#5c6670', trim: '#aeb8c0', w: 0.84, h: 0.72 },
  { wall: '#c2a884', trim: '#f0e6d2', w: 0.44, h: 0.62 }, { wall: '#3c4550', trim: '#7e8b98', w: 0.9, h: 0.84 }, { wall: '#7b4038', trim: '#c9b79c', brick: true, w: 0.4, h: 0.6 },
];
const facades = [];
function facade(style) { // 4 windows by 4 floors, 12 metres each way
  if (facades[style]) return facades[style];
  const s = STYLES[style], N = 512, q = N / 4, lit = canvas(N, N, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); });
  const L = lit.getContext('2d'), r = seeded(style * 77 + 5);
  const map = canvas(N, N, g => {
    g.fillStyle = s.wall; g.fillRect(0, 0, N, N);
    if (s.brick) for (let y = 0; y < N; y += 8) for (let x = (y / 8 % 2) * 9 - 9; x < N; x += 18) { g.fillStyle = `rgba(${r() < 0.5 ? '30,10,5' : '255,210,180'},${r() * 0.16})`; g.fillRect(x, y, 17, 7); }
    speckle(g, N, N, 5000, 0.035);
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      const w = q * s.w, h = q * s.h, x = a * q + (q - w) / 2, y = b * q + (q - h) / 2;
      g.fillStyle = s.trim; g.fillRect(x - 5, y - 5, w + 10, h + 12); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 5, y + h + 7, w + 10, 4);
      const sky = g.createLinearGradient(x, y, x + w * 0.4, y + h); sky.addColorStop(0, '#8fa9b8'); sky.addColorStop(0.5, '#40566a'); sky.addColorStop(1, '#1c2834'); g.fillStyle = sky; g.fillRect(x, y, w, h);
      if (r() < 0.4) { g.fillStyle = 'rgba(230,215,190,.4)'; g.fillRect(x, y, w, h * (0.2 + r() * 0.4)); }
      g.fillStyle = s.trim; g.fillRect(x + w / 2 - 2, y, 4, h); if (s.h < 0.7) g.fillRect(x, y + h * 0.42, w, 4);
      if (r() < 0.5) { L.fillStyle = ['#ffc77a', '#ffdca0', '#ffe9c4', '#9fd4ff'][Math.floor(r() * 3.4)]; L.globalAlpha = 0.55 + r() * 0.45; L.fillRect(x, y, w, h); L.globalAlpha = 1; L.fillStyle = '#000'; L.fillRect(x + w / 2 - 2, y, 4, h); }
    }
    g.fillStyle = 'rgba(0,0,0,.12)'; for (let b = 0; b < 4; b++) g.fillRect(0, b * q, N, 3);
  });
  return facades[style] = new THREE.MeshStandardMaterial({ map: texture(map), emissiveMap: texture(lit), emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.75, metalness: 0.08 });
}
function streetTexture() { // one city block with half a road on every side, 44 metres each way
  const N = 1024, m = N / PITCH;
  return texture(canvas(N, N, g => {
    g.fillStyle = '#3d4044'; g.fillRect(0, 0, N, N); speckle(g, N, N, 26000, 0.045);
    g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1.4; for (let k = 0; k < 22; k++) { let x = Math.random() * N, y = Math.random() < 0.5 ? Math.random() * 5 * m : N - Math.random() * 5 * m; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 6; q++) g.lineTo(x += Math.random() * 30, y += (Math.random() - 0.5) * 22); g.stroke(); }
    const a = 6 * m, b = N - a;
    g.fillStyle = '#8f8c86'; g.fillRect(a, a, b - a, b - a); g.fillStyle = '#b9b5ac'; g.fillRect(a, a, b - a, 0.35 * m); g.fillRect(a, b - 0.35 * m, b - a, 0.35 * m); g.fillRect(a, a, 0.35 * m, b - a); g.fillRect(b - 0.35 * m, a, 0.35 * m, b - a);
    g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 2; for (let k = 6; k <= 38; k += 2) { g.beginPath(); g.moveTo(k * m, a); g.lineTo(k * m, b); g.moveTo(a, k * m); g.lineTo(b, k * m); g.stroke(); }
    g.fillStyle = '#6d6a62'; g.fillRect(a + 2.6 * m, a + 2.6 * m, b - a - 5.2 * m, b - a - 5.2 * m); speckle(g, N, N, 9000, 0.04);
    g.fillStyle = '#d9c25a'; for (let k = 8; k < 36; k += 4) { for (const e of [0, N - 3]) { g.fillRect(k * m, e, 2 * m, 3); g.fillRect(e, k * m, 3, 2 * m); } }
    g.fillStyle = 'rgba(235,235,230,.82)'; for (let k = 0; k < 6; k++) for (const s of [6.4, 35.8]) { const o = 0.6 + k * 0.95; for (const [x, y] of [[s * m, o * m], [s * m, N - (o + 0.5) * m]]) g.fillRect(x, y, 1.8 * m, 0.5 * m); for (const [x, y] of [[o * m, s * m], [N - (o + 0.5) * m, s * m]]) g.fillRect(x, y, 0.5 * m, 1.8 * m); }
  }));
}
export function signTexture(text, color, sub = '') {
  return texture(canvas(512, 128, (g, w, h) => {
    g.fillStyle = '#14161a'; g.fillRect(0, 0, w, h); g.strokeStyle = color; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 62; do g.font = `800 ${s--}px "Barlow Condensed","Arial Narrow",sans-serif`; while (g.measureText(text).width > w - 50);
    g.fillText(text, w / 2, sub ? h * 0.42 : h * 0.54); if (sub) { g.font = '700 26px "Barlow Condensed","Arial Narrow",sans-serif'; g.fillStyle = '#e8e4da'; g.fillText(sub, w / 2, h * 0.79); }
  }), false);
}

// A box with window-sized UVs on its walls. uvs stay the same size however tall it gets.
function wallBox(w, h, d) {
  const g = B(w, h, d), uv = g.attributes.uv, spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const k = f * 4 + v; if (f === 2 || f === 3) uv.setXY(k, 0, 0.002); else uv.setXY(k, uv.getX(k) * Math.max(1, Math.round(spans[f][0] / 3)) / 4, uv.getY(k) * Math.max(1, Math.round(spans[f][1] / 3)) / 4); }
  return g;
}

export class City {
  constructor(scene, E, quality) {
    this.scene = scene; this.E = E; this.boxes = []; this.rings = []; this.props = []; this.spots = {}; this.parks = []; this.lampPos = []; this.trees = []; this.carSpots = [];
    this.night = 0; this.batch = new Map(); this.solid = []; this.glow = [];
    this.sky(quality); this.ground();
    CITY.forEach((row, r) => [...row].forEach((ch, c) => this.block(r, c, ch)));
    this.finish(); this.buildNav();
  }
  // ---- collision and shapes ----
  collide(x, z, w, d, h, y = 0, extra = {}) { const b = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y, y1: y + h, ...extra }; this.boxes.push(b); return b; }
  building(x, z, w, d, h, style) {
    const g = wallBox(w, h, d); g.translate(x, h / 2, z); (this.batch.get(style) || this.batch.set(style, []).get(style)).push(g);
    this.solid.push(part(B(w + 0.5, 0.5, d + 0.5), '#5a5650', { at: [x, h + 0.2, z] }), part(B(w - 0.6, 0.1, d - 0.6), '#4a4844', { at: [x, h + 0.46, z] }), part(B(w * 0.22, 1.5, d * 0.22), '#7d8286', { at: [x + w * 0.2, h + 1.1, z - d * 0.18] }));
    if (h > 14) { this.solid.push(part(C(1.1, 1.1, 2.4), '#6b4a36', { at: [x - w * 0.24, h + 2.6, z + d * 0.2] }), part(C(0.05, 1.3, 1, 10), '#4e3829', { at: [x - w * 0.24, h + 4.2, z + d * 0.2] })); for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) this.solid.push(part(B(0.12, 1.2, 0.12), '#3a3a3a', { at: [x - w * 0.24 + a, h + 0.9, z + d * 0.2 + b] })); }
    return this.collide(x, z, w, d, h);
  }
  add(geo, color, o) { this.solid.push(part(geo, color, o)); }
  crate(x, z, y = 0, s = 1.3) { const a = (x * 7 + z) % 1; this.add(B(s, s, s), '#8a6a42', { at: [x, y + s / 2, z] }); for (const e of [-1, 1]) { this.add(B(s + 0.04, 0.12, s + 0.04), '#5f472b', { at: [x, y + s / 2 + e * (s / 2 - 0.08), z] }); } this.collide(x, z, s, s, s, y); return a; }
  barrier(x, z, along) { const w = along ? 2.6 : 0.5, d = along ? 0.5 : 2.6; this.add(B(w, 0.95, d), '#9c9a94', { at: [x, 0.47, z] }); this.add(B(along ? 2.62 : 0.52, 0.2, along ? 0.52 : 2.62), '#d0a23a', { at: [x, 0.72, z] }); this.collide(x, z, w, d, 0.95); }
  lamp(x, z, dx, dz) {
    this.add(C(0.07, 0.11, 5.6, 7), '#2c3036', { at: [x, 2.8, z] }); this.add(B(dx ? 1.7 : 0.1, 0.1, dz ? 1.7 : 0.1), '#2c3036', { at: [x + dx * 0.8, 5.55, z + dz * 0.8] });
    this.glow.push(part(B(0.6, 0.1, 0.34), '#ffe2ac', { at: [x + dx * 1.6, 5.46, z + dz * 1.6] })); this.lampPos.push([x + dx * 1.6, 5.2, z + dz * 1.6]); this.collide(x, z, 0.26, 0.26, 5.6);
  }
  sign(text, color, x, y, z, yaw, w = 7, sub = '') {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: signTexture(text, color, sub), toneMapped: false })); m.position.set(x, y, z); m.rotation.y = yaw; this.scene.add(m); return m;
  }
  ring(type, x, z, color, data = {}) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.1, 28, 1, true), mat), disc = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.75, 32), mat); disc.rotation.x = -Math.PI / 2; disc.position.y = -0.5; m.add(disc); m.position.set(x, 0.6, z); this.scene.add(m);
    const ring = { type, x, z, mesh: m, mat, ...data }; this.rings.push(ring); return ring;
  }
  // ---- city blocks ----
  block(r, c, ch) {
    const [X, Z] = blockCenter(r, c), rnd = seeded(r * 97 + c * 31 + 11), k = r < 2 ? 0 : r > 3 ? 2 : c < 3 ? 1 : 3;
    // local space: building at the back (-z), yard at the front (+z), turned to face the middle of town
    const t = (x, z) => (k === 0 ? [X + x, Z + z] : k === 2 ? [X - x, Z - z] : k === 1 ? [X + z, Z - x] : [X - z, Z + x]), dim = (w, d) => (k % 2 ? [d, w] : [w, d]), yaw = [0, Math.PI / 2, Math.PI, -Math.PI / 2][k];
    const bld = (x, z, w, d, h, s) => this.building(...t(x, z), ...dim(w, d), h, s), crate = (x, z, y, s) => this.crate(...t(x, z), y, s), wall = (x, z, along) => this.barrier(...t(x, z), k % 2 ? !along : along);
    for (const [x, z, a, b] of [[-15.2, -8, -1, 0], [15.2, 8, 1, 0], [-8, 15.2, 0, 1], [8, -15.2, 0, -1]]) this.lamp(X + x, Z + z, a, b);
    if (ch >= '0' && ch <= '5') {
      const p = this.E.props.find(q => q.r === r && q.c === c), d = +ch, w = 15 + d * 0.5, dp = 11;
      const [bx, bz] = t(-3, -7), [gw, gd] = dim(w, dp), base = 9 + d * 2.2 + (p.id % 3) * 1.5, style = [0, 5, 3, 1, 2, 4][d];
      const box = this.collide(bx, bz, gw, gd, base);
      const g = new THREE.Group(); g.position.set(bx, 0, bz); this.scene.add(g);
      const trimMat = new THREE.MeshStandardMaterial({ color: '#777', emissive: '#777', emissiveIntensity: 0.5, roughness: 0.5 });
      const body = new THREE.Mesh(wallBox(gw, base, gd), facade(style)), trims = [0, 1, 2].map(() => new THREE.Mesh(B(gw + 0.4, 0.45, gd + 0.4), trimMat)), roof = new THREE.Mesh(B(gw - 0.4, 0.3, gd - 0.4), new THREE.MeshStandardMaterial({ color: '#55524c', roughness: 0.9 }));
      for (const m of [body, ...trims, roof]) { m.castShadow = m.receiveShadow = true; g.add(m); }
      const flag = new THREE.Group(); const pole = new THREE.Mesh(C(0.07, 0.07, 5), new THREE.MeshStandardMaterial({ color: '#c9ccd0' })); pole.position.y = 2.5; const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.6, 6, 1), new THREE.MeshStandardMaterial({ color: '#777', side: THREE.DoubleSide })); cloth.position.set(1.45, 4.1, 0); flag.add(pole, cloth); g.add(flag);
      const [sx, sz] = t(-3, -1.42), sign = this.sign(p.name.toUpperCase(), DISTRICTS[d].color, sx, 4.6, sz, yaw, 8.5, DISTRICTS[d].name);
      // door, canopy and yard
      const [dx, dz] = t(-3, -1.4); this.add(B(...(k % 2 ? [0.24, 2.7, 2.2] : [2.2, 2.7, 0.24])), '#23262b', { at: [dx, 1.35, dz] }); const [cx, cz] = t(-3, -0.9); this.add(B(...(k % 2 ? [1.3, 0.16, 3.4] : [3.4, 0.16, 1.3])), DISTRICTS[d].color, { at: [cx, 3, cz] });
      bld(10, -8, 6.6, 9, 6 + rnd() * 7, Math.floor(rnd() * 6));
      crate(6, 2 + rnd() * 2, 0); crate(7.4, 3.4, 0, 1.1); if (rnd() < 0.6) crate(6.1, 2.4, 1.3, 1); wall(-9, 5, true); wall(3.4, 9.6, true); if (rnd() < 0.7) wall(-12, 1, false);
      this.tree(...t(-11.5, 11.5), rnd); this.tree(...t(11.5, 11.5), rnd); if (rnd() < 0.5) this.tree(...t(11.4, 3), rnd);
      const [rx, rz] = t(-3, 5.4), ring = this.ring('property', rx, rz, '#ffffff', { prop: p });
      this.props.push({ p, g, body, trims, roof, flag, cloth, trimMat, sign, box, gw, gd, base, ring, x: rx, z: rz, X, Z, shown: '' });
      return;
    }
    const shop = (type, name, color, style, h) => { bld(-2, -7, 19, 11, h, style); const [x, z] = t(-2, -1.4); this.sign(name, color, x, 4.7, z, yaw, 10); const [a, b] = t(-2, -1.36); this.add(B(...(k % 2 ? [0.2, 2.8, 5] : [5, 2.8, 0.2])), '#1d2024', { at: [a, 1.4, b] }); this.glow.push(part(B(...(k % 2 ? [0.24, 0.14, 5.4] : [5.4, 0.14, 0.24])), color, { at: [a, 3, b] })); const [rx, rz] = t(-2, 5); this.ring(type, rx, rz, color, { name }); this.spots[type] = [rx, rz]; crate(9, 2); crate(10.3, 3, 0, 1); wall(-9, 7, true); this.tree(...t(12, 11), rnd); this.tree(...t(-12, 11), rnd); };
    if (ch === 'A') return shop('armoury', 'ARMOURY', '#ff7a3c', 1, 10);
    if (ch === 'M') return shop('clinic', 'CLINIC', '#58d6a0', 3, 11);
    if (ch === 'B') return shop('market', 'BACK DOOR', '#c86bff', 5, 9);
    if (ch === 'G') { shop('guard', 'CITY GUARD', '#6fb7ff', 4, 14); bld(11, -8, 5, 9, 8, 1); return; }
    if (ch === 'K') { shop('garage', 'GARAGE', '#ffd24a', 2, 8); for (const x of [2.5, 7, 11.5]) { const [a, b] = t(x, 9); this.carSpots.push([a, b, yaw]); } return; }
    if (ch === 'F' || ch === 'C') { // gang headquarters: a walled yard with towers and one gate
      const who = ch === 'F' ? 'fang' : 'claw', col = RIVALS[who].color, stone = who === 'fang' ? '#4a3d3d' : '#6d624c';
      bld(0, -7.5, 17, 10, 17, who === 'fang' ? 5 : 4); const [sx, sz] = t(0, -2.4); this.sign(RIVALS[who].name.toUpperCase(), who === 'fang' ? '#ff4d5a' : '#ffc94a', sx, 9, sz, yaw, 12, 'HEADQUARTERS');
      const seg = (x, z, w, d) => { const [a, b] = t(x, z), [ww, dd] = dim(w, d); this.add(B(ww, 3, dd), stone, { at: [a, 1.5, b] }); this.add(B(ww + 0.2, 0.25, dd + 0.2), col, { at: [a, 3.05, b] }); this.collide(a, b, ww, dd, 3.1); };
      seg(-8.6, 13, 9.4, 0.6); seg(8.6, 13, 9.4, 0.6); seg(-13.2, 0, 0.6, 26); seg(13.2, 0, 0.6, 26);
      for (const s of [-1, 1]) { const [a, b] = t(s * 4.4, 13); this.add(B(1.3, 4.6, 1.3), stone, { at: [a, 2.3, b] }); this.glow.push(part(B(0.6, 0.6, 0.6), who === 'fang' ? '#ff5a4a' : '#ffcf5a', { at: [a, 4.9, b] })); this.collide(a, b, 1.3, 1.3, 4.6); }
      crate(-7, 4); crate(-8.4, 4.4); crate(-7.4, 4.2, 1.3, 1); crate(7, 5); crate(6, 8, 0, 1.1); wall(0, 6.4, true); wall(-4, 9, true); wall(9, 1, false);
      const [x, z] = t(0, 1.5); this.spots[who] = [x, z]; const [gx, gz] = t(0, 17); this.spots[who + 'Gate'] = [gx, gz]; return;
    }
    if (ch === 'P') { // the plaza: pass GO, get paid
      this.add(C(5.2, 5.6, 0.5, 32), '#a39c8e', { at: [X, 0.25, Z] }); this.add(C(4.6, 4.6, 0.12, 32), '#3d8fae', { at: [X, 0.5, Z] }); this.add(C(1, 1.5, 3, 12), '#8d8678', { at: [X, 1.7, Z] });
      this.add(C(0.5, 0.8, 2.2, 8), '#b08a3e', { at: [X, 4.2, Z] }); this.add(S(0.6), '#b08a3e', { at: [X, 5.7, Z] }); this.add(B(0.2, 2.6, 0.2), '#d8b45c', { at: [X + 0.7, 5.8, Z], rot: [0, 0, -0.5] }); this.collide(X, Z, 9.4, 9.4, 0.55); this.collide(X, Z, 2, 2, 5);
      for (const [a, b] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) this.tree(X + a, Z + b, rnd);
      for (const [x, z, al] of [[-9, 0, false], [0, -9, true], [0, 9.5, true]]) { this.add(B(al ? 2.6 : 0.7, 0.5, al ? 0.7 : 2.6), '#7b5a3c', { at: [X + x, 0.4, Z + z] }); this.collide(X + x, Z + z, al ? 2.6 : 0.7, al ? 0.7 : 2.6, 0.6); }
      this.ring('go', X + 9, Z + 4, '#ffe27a', { name: 'GO' }); this.sign('GO', '#ffe27a', X + 12.6, 3.4, Z + 4, -Math.PI / 2, 5, 'COLLECT $200'); this.add(B(0.2, 3, 0.2), '#333', { at: [X + 12.7, 1.4, Z + 4] }); this.spots.go = [X + 9, Z + 4]; this.spots.plaza = [X - 4, Z + 9]; return;
    }
    // parks
    this.add(B(27, 0.12, 27), '#5c7a3c', { at: [X, 0.05, Z] }); this.add(B(27, 0.05, 2.2), '#a59676', { at: [X, 0.12, Z] }); this.add(B(2.2, 0.05, 27), '#a59676', { at: [X, 0.121, Z] });
    for (let q = 0; q < 13; q++) { const x = (rnd() - 0.5) * 24, z = (rnd() - 0.5) * 24; if (Math.abs(x) > 2.4 && Math.abs(z) > 2.4) this.tree(X + x, Z + z, rnd); }
    for (let q = 0; q < 5; q++) { const x = (rnd() - 0.5) * 22, z = (rnd() - 0.5) * 22; if (Math.abs(x) < 3 || Math.abs(z) < 3) continue; const s = 0.7 + rnd(); this.add(new THREE.DodecahedronGeometry(s), '#77756e', { at: [X + x, s * 0.4, Z + z], rot: [rnd(), rnd() * 6, 0] }); this.collide(X + x, Z + z, s * 1.5, s * 1.5, s); }
    this.parks.push([X, Z]);
  }
  tree(x, z, rnd) { this.trees.push([x, z, 0.8 + rnd() * 0.6, rnd()]); this.collide(x, z, 0.5, 0.5, 3); }
  finish() {
    for (const [style, list] of this.batch) { const m = new THREE.Mesh(fuse(list), facade(style)); m.castShadow = m.receiveShadow = true; this.scene.add(m); }
    // seafront railing around the island
    for (let k = -HALF - 6; k <= HALF + 6; k += 4) for (const s of [-1, 1]) { this.add(B(0.14, 1, 0.14), '#d5d2c8', { at: [k, 0.5, s * (HALF + 7)] }); this.add(B(0.14, 1, 0.14), '#d5d2c8', { at: [s * (HALF + 7), 0.5, k] }); }
    for (const s of [-1, 1]) for (const y of [0.55, 1]) { this.add(B(HALF * 2 + 14, 0.08, 0.08), '#d5d2c8', { at: [0, y, s * (HALF + 7)] }); this.add(B(0.08, 0.08, HALF * 2 + 14), '#d5d2c8', { at: [s * (HALF + 7), y, 0] }); }
    const s = new THREE.Mesh(fuse(this.solid), solid); s.castShadow = s.receiveShadow = true; this.scene.add(s);
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); this.scene.add(new THREE.Mesh(fuse(this.glow), this.glowMat));
    // trees, as instances
    const rnd = seeded(8), leaf = []; for (let k = 0; k < 9; k++) { const a = rnd() * 6.3, e = rnd() * 1.1; leaf.push(part(new THREE.IcosahedronGeometry(0.95 + rnd() * 0.5, 1), ['#4f7a35', '#5f8c3c', '#3f682f'][k % 3], { at: [Math.cos(a) * e, 3.7 + rnd() * 1.7, Math.sin(a) * e], rot: [rnd(), rnd(), 0] })); }
    const geo = fuse([part(C(0.14, 0.24, 3.2, 7), '#5b4331', { at: [0, 1.6, 0] }), ...leaf]), inst = new THREE.InstancedMesh(geo, solid, this.trees.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    this.trees.forEach(([x, z, sc, a], n) => { M.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, a * 6.3), new THREE.Vector3(sc, sc, sc)); inst.setMatrixAt(n, M); inst.setColorAt(n, new THREE.Color().setHSL(0.1 + a * 0.05, 0.25, 0.8 + a * 0.2)); }); inst.castShadow = true; this.scene.add(inst);
    // soft pools of lamp light
    const pool = canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,150,.75)'); r.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    this.poolMat = new THREE.MeshBasicMaterial({ map: texture(pool, false), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); const pg = new THREE.PlaneGeometry(11, 11); pg.rotateX(-Math.PI / 2);
    this.pools = new THREE.InstancedMesh(pg, this.poolMat, this.lampPos.length); this.lampPos.forEach(([x, , z], n) => this.pools.setMatrixAt(n, M.makeTranslation(x, 0.16, z))); this.scene.add(this.pools);
    this.solid = this.glow = this.batch = null;
  }
  ground() {
    const t = streetTexture(); t.repeat.set(SPAN, SPAN); const g = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.93 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; this.scene.add(g);
    const quay = new THREE.Mesh(B(HALF * 2 + 16, 4, HALF * 2 + 16), new THREE.MeshStandardMaterial({ color: '#77736a', roughness: 0.95 })); quay.position.y = -2.03; quay.receiveShadow = true; this.scene.add(quay);
    const wave = texture(canvas(256, 256, g2 => { g2.fillStyle = '#8080ff'; g2.fillRect(0, 0, 256, 256); for (let k = 0; k < 500; k++) { const x = Math.random() * 256, y = Math.random() * 256, r = 6 + Math.random() * 16; g2.strokeStyle = `rgba(${90 + Math.random() * 80 | 0},${90 + Math.random() * 80 | 0},255,.35)`; g2.lineWidth = 3; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { g2.beginPath(); g2.ellipse(x + ox, y + oy, r, r * 0.3, 0, 0, 7); g2.stroke(); } } })); wave.colorSpace = THREE.NoColorSpace; wave.repeat.set(90, 90);
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ color: '#24586b', roughness: 0.22, metalness: 0.35, normalMap: wave, normalScale: new THREE.Vector2(0.6, 0.6) })); this.sea.rotation.x = -Math.PI / 2; this.sea.position.y = -2.6; this.scene.add(this.sea);
  }
  sky(quality) {
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(quality ? 2048 : 1024, quality ? 2048 : 1024); Object.assign(s.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 10, far: 230 }); s.bias = -0.0006; s.normalBias = 0.05;
    this.hemi = new THREE.HemisphereLight('#bcd3ee', '#9a8470', 1); this.scene.add(this.sun, this.sun.target, this.hemi); this.scene.fog = new THREE.Fog('#aac', 70, 330);
    this.skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, glow: { value: new THREE.Color() }, night: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, low, sun, glow; uniform float night; float h(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(vec3(i,1.)),h(vec3(i+vec2(1,0),1.)),f.x),mix(h(vec3(i+vec2(0,1),1.)),h(vec3(i+vec2(1,1),1.)),f.x),f.y); }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(low,top,pow(y,.55)); float s=max(dot(v,sun),0.); c+=glow*(pow(s,6.)*.35+pow(s,48.)*.5)+vec3(1.,.93,.8)*smoothstep(.9994,.9998,s)*2.*(1.-night);
        if(y>.02){ vec2 p=v.xz/(y+.12)*1.7; float f=n(p)*.5+n(p*2.1)*.3+n(p*4.3)*.2; float k=smoothstep(.52,.8,f)*smoothstep(.02,.25,y); c=mix(c,mix(low*1.12+glow*.12,vec3(.1,.12,.2),night*.8),k*.75); vec3 g=floor(v*170.); c+=step(.9978,h(g))*night*(1.-k)*.8; }
        gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
 }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), this.skyMat); this.dome.frustumCulled = false; this.scene.add(this.dome);
  }
  setTime(hour, at) {
    const K = [[0, '#0a1230', '#1d2a4c', '#223', 0.35, '#8fa8e8', 0.75], [5, '#16204a', '#4a4468', '#533', 0.4, '#9aa8e0', 0.75], [6.6, '#4b6aa8', '#f0a878', '#ff8a4a', 1.9, '#ffc08a', 0.95], [9, '#3f7fc4', '#c4d8e4', '#ffe6b0', 3.1, '#fff0d8', 1.25], [15, '#3a78c0', '#c9d8de', '#ffe6b0', 3.2, '#fff4e0', 1.25], [17.8, '#46619e', '#f2b07c', '#ff9a50', 2.6, '#ffc890', 1.05], [19.4, '#28305e', '#c9685c', '#ff5a3a', 1.1, '#ff9a78', 0.85], [20.8, '#0f1738', '#2c3258', '#334', 0.4, '#8fa8e8', 0.75], [24, '#0a1230', '#1d2a4c', '#223', 0.35, '#8fa8e8', 0.75]];
    let k = 1; while (K[k][0] < hour) k++; const a = K[k - 1], b = K[k], t = (hour - a[0]) / (b[0] - a[0]), mix = n => new THREE.Color(a[n]).lerp(new THREE.Color(b[n]), t), u = this.skyMat.uniforms;
    u.top.value = mix(1); u.low.value = mix(2); u.glow.value = mix(3); this.night = u.night.value = clamp(hour < 12 ? (6.6 - hour) / 1.6 : (hour - 18.6) / 1.8, 0, 1);
    const day = hour > 5.8 && hour < 20, p = day ? (hour - 5.8) / 14.2 : ((hour + 4) % 24) / 9.8, ang = p * Math.PI, dir = new THREE.Vector3(Math.cos(ang) * 0.9, Math.max(0.16, Math.sin(ang) * 0.95), 0.45).normalize();
    u.sun.value.copy(dir); this.sun.color.copy(mix(5)); this.sun.intensity = lerp(a[4], b[4], t); this.hemi.intensity = lerp(a[6], b[6], t) * 2.3; this.hemi.color.copy(u.top.value).lerp(new THREE.Color('#ffffff'), 0.45); this.scene.fog.color.copy(u.low.value);
    const step = 104 / this.sun.shadow.mapSize.x * 8, x = Math.round(at.x / step) * step, z = Math.round(at.z / step) * step; this.sun.target.position.set(x, 0, z); this.sun.position.set(x, 0, z).addScaledVector(dir, 120); this.dome.position.set(at.x, 0, at.z);
    for (const m of facades) if (m) m.emissiveIntensity = this.night * 1.15; this.poolMat.opacity = this.night * 0.8; this.glowMat.color.setScalar(0.55 + this.night * 0.6);
  }
  // Owner's colours, extra floors as a block is built up.
  refresh(P, colors) {
    const { p } = P, key = p.owner + ':' + p.level; if (P.shown === key) return; P.shown = key;
    const h = P.base + p.level * 5, col = p.owner ? colors[p.owner] : '#6f7378'; P.body.geometry.dispose(); P.body.geometry = wallBox(P.gw, h, P.gd); P.body.position.y = h / 2; P.box.y1 = h; P.roof.position.y = h + 0.16;
    P.trims.forEach((m, n) => { m.position.y = [3.5, h * 0.62, h + 0.05][n]; }); P.trimMat.color.set(col); P.trimMat.emissive.set(col); P.trimMat.emissiveIntensity = p.owner ? 0.55 : 0; P.flag.position.y = h; P.cloth.material.color.set(col); P.cloth.visible = !!p.owner; P.ring.mat.color.set(p.owner ? colors[p.owner] : '#ffffff');
  }
  update(dt, time) {
    this.sea.material.normalMap.offset.set(time * 0.004, time * 0.007); for (const r of this.rings) { r.mesh.rotation.y = time * 0.6; r.mat.opacity = 0.35 + Math.sin(time * 3 + r.x) * 0.14; }
    for (const P of this.props) if (P.cloth.visible) { const a = P.cloth.geometry.attributes.position; for (let k = 0; k < a.count; k++) a.setZ(k, Math.sin(time * 5 + a.getX(k) * 2 + P.x) * 0.16 * (a.getX(k) + 1.4)); a.needsUpdate = true; }
  }
  // ---- queries ----
  /** First wall a ray meets, or max. */
  ray(o, d, max) {
    let best = max; if (d.y < -1e-5) best = Math.min(best, -o.y / d.y);
    for (const b of this.boxes) { let a = 0, e = best; for (const [p, v, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) { if (Math.abs(v) < 1e-8) { if (p < lo || p > hi) { a = 1; e = 0; break; } continue; } let t1 = (lo - p) / v, t2 = (hi - p) / v; if (t1 > t2) [t1, t2] = [t2, t1]; if (t1 > a) a = t1; if (t2 < e) e = t2; if (a > e) break; } if (a <= e && a > 0.001 && a < best) best = a; }
    return best;
  }
  /** Push a standing circle out of walls. Low things can be stepped or jumped onto. */
  push(p, r, y = 0) { let hit = false; for (const b of this.boxes) { if (y + 0.45 >= b.y1 || y + 1.6 < b.y0 || p.x < b.x0 - r || p.x > b.x1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue; const nx = clamp(p.x, b.x0, b.x1), nz = clamp(p.z, b.z0, b.z1), dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz); if (d >= r) continue; hit = true; if (d > 1e-5) { p.x = nx + dx / d * r; p.z = nz + dz / d * r; } else { const s = [[p.x - b.x0, -1, 0], [b.x1 - p.x, 1, 0], [p.z - b.z0, 0, -1], [b.z1 - p.z, 0, 1]].sort((m, n) => m[0] - n[0])[0]; p.x += s[1] * (s[0] + r); p.z += s[2] * (s[0] + r); } } p.x = clamp(p.x, -HALF - 6, HALF + 6); p.z = clamp(p.z, -HALF - 6, HALF + 6); return hit; }
  floor(p, y) { let f = 0; for (const b of this.boxes) if (b.y1 <= y + 0.46 && b.y1 > f && p.x > b.x0 - 0.2 && p.x < b.x1 + 0.2 && p.z > b.z0 - 0.2 && p.z < b.z1 + 0.2) f = b.y1; return f; }
  // ---- finding a way through the streets ----
  buildNav() {
    const n = this.n = Math.ceil((HALF + 8) * 2 / 2); this.off = -(HALF + 8); this.solidCell = new Uint8Array(n * n); this.fields = new Map();
    for (const b of this.boxes) if (b.y1 > 0.7 && b.y0 < 1.5) for (let j = Math.max(0, this.cell(b.z0 - 0.4)); j <= Math.min(n - 1, this.cell(b.z1 + 0.4)); j++) for (let i = Math.max(0, this.cell(b.x0 - 0.4)); i <= Math.min(n - 1, this.cell(b.x1 + 0.4)); i++) this.solidCell[j * n + i] = 1;
  }
  cell(v) { return Math.floor((v - this.off) / 2); }
  /** Steps from every street cell to one place. Everyone heading there shares the same map. */
  field(x, z, keep) {
    const n = this.n, i0 = clamp(this.cell(x), 0, n - 1), j0 = clamp(this.cell(z), 0, n - 1), key = j0 * n + i0, old = this.fields.get(key); if (old) return old;
    const dist = new Uint16Array(n * n).fill(65535), q = new Int32Array(n * n); let a = 0, b = 0; dist[key] = 0; q[b++] = key;
    while (a < b) { const k = q[a++], i = k % n, j = (k - i) / n, d = dist[k] + 1; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x2 = i + u, y2 = j + v; if (x2 < 0 || y2 < 0 || x2 >= n || y2 >= n) continue; const m = y2 * n + x2; if (dist[m] <= d || this.solidCell[m]) continue; dist[m] = d; q[b++] = m; } }
    if (!keep && this.fields.size > 40) this.fields.delete(this.fields.keys().next().value); this.fields.set(key, dist); return dist;
  }
  /** Which way to walk from here to reach the field's target. */
  steer(field, p, out) {
    const n = this.n, i = clamp(this.cell(p.x), 1, n - 2), j = clamp(this.cell(p.z), 1, n - 2); let best = field[j * n + i], bi = i, bj = j; if (this.solidCell[j * n + i]) best = 65535;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const m = field[(j + v) * n + i + u]; if (m >= best || this.solidCell[(j + v) * n + i + u]) continue; if (u && v && (this.solidCell[j * n + i + u] || this.solidCell[(j + v) * n + i])) continue; best = m; bi = i + u; bj = j + v; }
    const x = this.off + bi * 2 + 1 - p.x, z = this.off + bj * 2 + 1 - p.z, m = Math.hypot(x, z) || 1; out.x = x / m; out.z = z / m; return best;
  }
  clear(x, z, r = 0.6) { return !this.boxes.some(b => b.y1 > 0.5 && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r); }
}
