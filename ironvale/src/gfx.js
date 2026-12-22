// Assets and materials: unpacks the photo-scanned textures and baked models, and turns them into three.js objects.
import * as THREE from 'three';

let bytes, index;
export const maps = {}, bitmaps = {};
export let quality = { touch: false, aniso: 8 };
const texts = {}, buffers = {};
export async function loadAssets(q, progress) {
  quality = { ...quality, ...q }; const src = document.getElementById('pack').textContent.trim(); await new Promise(r => setTimeout(r, 30));
  const bin = atob(src); bytes = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k); document.getElementById('pack').remove();
  const n = new DataView(bytes.buffer).getUint32(0, true); index = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + n))); const base = 4 + n; for (const k in index) index[k][0] += base;
  for (const k of ['models', 'char']) { texts[k] = JSON.parse(new TextDecoder().decode(part(k + '.json'))); const [o, l] = index[k + '.bin']; buffers[k] = bytes.buffer.slice(o, o + l); }
  const names = Object.keys(index).filter(k => !/\.(json|bin)$/.test(k)); let done = 0;
  await Promise.all(names.map(async k => { bitmaps[k] = await createImageBitmap(new Blob([part(k)], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); progress(++done / names.length); })); bytes = null;
}
const part = k => { const [o, l] = index[k]; return bytes.subarray(o, o + l); };
export const canvasOf = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: false }); draw && draw(g, w, h); return c; };
export function tex(name, { color = name.endsWith('_c') || name.endsWith('_e'), repeat = true, flip = true } = {}) {
  if (maps[name]) return maps[name]; const b = bitmaps[name], s = quality.touch ? 0.5 : 1, t = new THREE.CanvasTexture(canvasOf(b.width * s, b.height * s, (g, w, h) => g.drawImage(b, 0, 0, w, h)));
  t.onUpdate = () => { t.onUpdate = null; t.image.width = t.image.height = 1; }; t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = quality.aniso; t.flipY = flip; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return maps[name] = t;
}
/** Stack several textures of one size, so a single material can pick between them. */
export function texArray(names, size, { color = false } = {}) {
  const n = names.length, data = new Uint8Array(size * size * 4 * n), c = canvasOf(size, size), g = c.getContext('2d', { willReadFrequently: true });
  names.forEach((k, i) => { g.clearRect(0, 0, size, size); g.drawImage(bitmaps[k], 0, 0, size, size); data.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); });
  const t = new THREE.DataArrayTexture(data, size, size, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = quality.aniso; t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; t.image.data = null; }; return t;
}
/** Once the world is built, let go of the decoded pictures: the graphics card has its own copy. */
export function release() { for (const n of ['pistol', 'sniper']) for (const k of ['_c', '_n', '_a']) tex(n + k, { flip: false }); for (const k in bitmaps) { bitmaps[k].close?.(); if (bitmaps[k].getContext) bitmaps[k].width = 1; } }
const mats = new Map();
/** A photo-scanned surface. scale is its real size in metres; texture coordinates are given in metres. */
export function surface(name, { tint = '#ffffff', rough = 1, vertex = false, scale = 2, env = 1, normal = 1, side } = {}) {
  const key = [name, tint, rough, vertex, scale, normal, side].join(); if (mats.has(key)) return mats.get(key); const m = new THREE.MeshStandardMaterial({ map: tex(name + '_c'), normalMap: tex(name + '_n'), roughnessMap: tex(name + '_a'), color: tint, roughness: rough, metalness: 0, vertexColors: vertex, envMapIntensity: env, normalScale: new THREE.Vector2(normal, normal) }); if (side) m.side = side;
  if (scale !== 1) { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n vMapUv *= ${(1 / scale).toFixed(5)}; vNormalMapUv *= ${(1 / scale).toFixed(5)}; vRoughnessMapUv *= ${(1 / scale).toFixed(5)};`); }; m.customProgramCacheKey = () => 'scale' + scale; }
  mats.set(key, m); return m;
}
// ---------- baked meshes ----------
const att = (buf, T, o, n, size, norm) => new THREE.BufferAttribute(new T(buf, o, n * size), size, norm);
export function mesh(name, from = 'models') {
  const e = texts[from].meshes[name], b = buffers[from], g = new THREE.BufferGeometry(), raw = new Uint16Array(b, e.p, e.n * 4), P = new Float32Array(e.n * 3), q = new Int8Array(b, e.nr, e.n * 4), N = new Float32Array(e.n * 3);
  for (let k = 0; k < e.n; k++) for (let c = 0; c < 3; c++) { P[k * 3 + c] = e.mn[c] + raw[k * 4 + c] / 65535 * (e.mx[c] - e.mn[c]); N[k * 3 + c] = q[k * 4 + c] / 127; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (e.uv !== undefined) { const u = new Uint16Array(b, e.uv, e.n * 2), U = new Float32Array(e.n * 2); for (let k = 0; k < U.length; k++) U[k] = e.ur[0] + u[k] / 65535 * (e.ur[1] - e.ur[0]); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); }
  if (e.c !== undefined) g.setAttribute('color', att(b, Uint8Array, e.c, e.n, 4, true));
  if (e.z0 !== undefined) { g.setAttribute('zoneA', att(b, Uint8Array, e.z0, e.n, 4, true)); g.setAttribute('zoneB', att(b, Uint8Array, e.z1, e.n, 4, true)); const ao = new Float32Array(e.n); for (let k = 0; k < e.n; k++) ao[k] = q[k * 4 + 3] / 127; g.setAttribute('ao', new THREE.BufferAttribute(ao, 1)); }
  if (e.si !== undefined) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(new Uint8Array(b, e.si, e.n * 4)), 4)); g.setAttribute('skinWeight', att(b, Uint8Array, e.sw, e.n, 4, true)); }
  g.setIndex(new THREE.BufferAttribute(e.n < 65536 ? new Uint16Array(b, e.i, e.ic) : new Uint32Array(b, e.i, e.ic), 1)); g.userData = e; return g;
}
export const info = from => texts[from], raw = from => buffers[from];
