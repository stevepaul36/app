// Animals, guns and cars, built from simple shapes.
import * as THREE from 'three';
import { part, fuse, solid, B, C, S } from './world.js';

const K = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 9), cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n);
export const SPECIES = {
  fox: { fur: '#c8642b', pale: '#f1e4d2', ear: 'point', snout: 0.2, tail: 'bushy' }, wolf: { fur: '#5e6268', pale: '#b9bcc0', ear: 'point', snout: 0.23, tail: 'bushy' }, bear: { fur: '#6d4a32', pale: '#b08a68', ear: 'round', snout: 0.14, tail: '' },
  rabbit: { fur: '#a79a8c', pale: '#ece4da', ear: 'long', snout: 0.09, tail: '' }, lynx: { fur: '#b98d55', pale: '#efe0c6', ear: 'tuft', snout: 0.1, tail: '' }, hound: { fur: '#8c6b48', pale: '#dcc9ae', ear: 'flop', snout: 0.19, tail: 'thin' },
  raccoon: { fur: '#6b6a6c', pale: '#d8d6d2', ear: 'round', snout: 0.15, tail: 'bushy', mask: true }, boar: { fur: '#4d3c34', pale: '#8a6d5c', ear: 'point', snout: 0.21, tail: '', tusk: true },
};
export const HEROES = ['fox', 'wolf', 'bear', 'rabbit', 'lynx', 'raccoon'];
const cache = new Map();
function pieces(kind, coat, trim, gear) {
  const key = kind + coat + trim + gear; if (cache.has(key)) return cache.get(key);
  const s = SPECIES[kind], dark = '#1d1c1e', head = [part(S(0.235, 14, 11), s.fur, { scale: [1, 0.98, 1.02] }), part(S(0.15, 10, 8), s.pale, { at: [0, -0.08, -0.12], scale: [1, 0.75, 1] }), part(cone(0.115, s.snout + 0.12, 8), s.pale, { at: [0, -0.05, -0.2 - s.snout / 2], rot: [-Math.PI / 2, 0, 0], scale: [1.05, 1, 0.8] }), part(S(0.04, 8, 6), dark, { at: [0, -0.02, -0.26 - s.snout] })];
  for (const x of [-1, 1]) {
    if (s.mask) head.push(part(S(0.085, 8, 6), '#2b2a2c', { at: [x * 0.095, 0.05, -0.175], scale: [1.2, 0.8, 0.5] }));
    head.push(part(S(0.042, 8, 6), '#f6f2ea', { at: [x * 0.095, 0.055, -0.196] }), part(S(0.026, 7, 6), dark, { at: [x * 0.093, 0.053, -0.226] }), part(B(0.1, 0.022, 0.03), dark, { at: [x * 0.095, 0.112, -0.205], rot: [0, 0, x * 0.28] }));
    if (s.ear === 'round') head.push(part(S(0.085, 8, 6), s.fur, { at: [x * 0.17, 0.19, 0.02], scale: [1, 1, 0.5] }), part(S(0.05, 8, 6), s.pale, { at: [x * 0.17, 0.19, -0.02], scale: [1, 1, 0.5] }));
    else if (s.ear === 'long') head.push(part(K(0.055, 0.28), s.fur, { at: [x * 0.09, 0.4, 0.03], rot: [0.1, 0, -x * 0.14] }), part(K(0.03, 0.22), '#d9a9a0', { at: [x * 0.09, 0.4, -0.015], rot: [0.1, 0, -x * 0.14] }));
    else if (s.ear === 'flop') head.push(part(K(0.06, 0.16), '#5d432c', { at: [x * 0.23, 0.03, 0.02], rot: [0, 0, x * 0.25], scale: [0.6, 1, 1] }));
    else { head.push(part(cone(0.09, 0.22, 4), s.fur, { at: [x * 0.145, 0.27, 0.02], rot: [0, 0.78, -x * 0.2] }), part(cone(0.05, 0.14, 4), '#3a2622', { at: [x * 0.142, 0.255, -0.03], rot: [0, 0.78, -x * 0.2] })); if (s.ear === 'tuft') head.push(part(cone(0.018, 0.14, 4), dark, { at: [x * 0.172, 0.43, 0.02], rot: [0, 0, -x * 0.2] })); }
    if (s.tusk) head.push(part(cone(0.022, 0.1, 5), '#efe6d0', { at: [x * 0.09, -0.05, -0.34], rot: [0.3, 0, -x * 0.3] }));
  }
  if (gear === 'cap') head.push(part(S(0.25, 12, 6), coat, { at: [0, 0.05, 0.02], scale: [1, 0.8, 1] }), part(B(0.3, 0.03, 0.2), trim, { at: [0, 0.1, -0.27] }));
  if (gear === 'helmet') head.push(part(new THREE.SphereGeometry(0.27, 14, 8, 0, 6.3, 0, 1.7), coat, { at: [0, 0.03, 0.03] }), part(B(0.36, 0.07, 0.05), trim, { at: [0, 0.13, -0.24] }));
  if (gear === 'boss') head.push(part(C(0.2, 0.22, 0.12, 12), '#d8a83a', { at: [0, 0.25, 0] }), ...[0, 1, 2, 3, 4].map(k => part(cone(0.05, 0.13, 4), '#d8a83a', { at: [Math.cos(k * 1.257) * 0.19, 0.36, Math.sin(k * 1.257) * 0.19] })));
  const body = [part(K(0.235, 0.33), coat, { at: [0, 0.3, 0], scale: [1.06, 1, 0.8] }), part(B(0.43, 0.09, 0.36), dark, { at: [0, 0.03, 0] }), part(B(0.07, 0.07, 0.03), '#c9a24a', { at: [0, 0.03, -0.19] }), part(B(0.1, 0.4, 0.05), s.pale, { at: [0, 0.36, -0.176] }), part(B(0.47, 0.07, 0.39), trim, { at: [0, 0.2, 0], scale: [1, 1, 0.98] }), part(C(0.13, 0.17, 0.12, 10), trim, { at: [0, 0.57, 0] }), part(B(0.11, 0.42, 0.42), trim, { at: [0.12, 0.34, 0], rot: [0, 0, 0.5], scale: [0.5, 1, 0.94] })];
  if (gear) body.push(part(B(0.46, 0.34, 0.12), '#33373b', { at: [0, 0.36, 0.2] }), ...[-1, 0, 1].map(x => part(B(0.1, 0.13, 0.07), '#4a4f46', { at: [x * 0.13, 0.22, -0.21] })));
  if (s.tail === 'bushy') body.push(part(K(0.095, 0.34), s.fur, { at: [0, 0.02, 0.36], rot: [0.9, 0, 0] }), part(S(0.09, 8, 6), s.pale, { at: [0, 0.16, 0.54] })); else if (s.tail === 'thin') body.push(part(K(0.03, 0.34), s.fur, { at: [0, 0.12, 0.3], rot: [0.6, 0, 0] }));
  const arm = [part(K(0.075, 0.23), coat, { at: [0, -0.15, 0] }), part(K(0.062, 0.18), s.fur, { at: [0, -0.4, 0] }), part(S(0.075, 8, 6), dark, { at: [0, -0.55, 0] })];
  const leg = [part(K(0.1, 0.26), '#4b525d', { at: [0, -0.2, 0] }), part(K(0.082, 0.24), '#4b525d', { at: [0, -0.52, 0] }), part(B(0.16, 0.13, 0.3), '#17181a', { at: [0, -0.76, -0.05] })];
  const out = { head: fuse(head), body: fuse(body), arm: fuse(arm), leg: fuse(leg) }; cache.set(key, out); return out;
}
/** Bodies stand 1.8 m tall and face -z. */
export function makeBody(kind, coat, trim, gear = '', size = 1) {
  const g = pieces(kind, coat, trim, gear), root = new THREE.Group(), hips = new THREE.Group(), mk = (geo, x, y, z, to) => { const m = new THREE.Mesh(geo, solid); m.position.set(x, y, z); m.castShadow = true; to.add(m); return m; };
  hips.position.y = 0.84; root.add(hips); root.scale.setScalar(size);
  const b = { root, hips, body: mk(g.body, 0, 0, 0, hips), head: mk(g.head, 0, 0.82, 0, hips), armL: mk(g.arm, -0.29, 0.52, 0, hips), armR: mk(g.arm, 0.29, 0.52, 0, hips), legL: mk(g.leg, -0.12, 0, 0, hips), legR: mk(g.leg, 0.12, 0, 0, hips), gun: null, gunKind: '' };
  return b;
}
const guns = {};
/** Barrel along -z, top along +y, grip at the origin. */
export function gunGeometry(kind) {
  if (guns[kind]) return guns[kind];
  const m = '#24272b', g = '#3d4248', w = '#6e4c30', a = '#c8772e', bar = (l, r = 0.016, y = 0.05, z = 0) => part(C(r, r, l, 8), m, { at: [0, y, -l / 2 - z], rot: [Math.PI / 2, 0, 0] });
  const L = { fists: [], pistol: [part(B(0.045, 0.065, 0.24), g, { at: [0, 0.05, -0.1] }), part(B(0.04, 0.13, 0.06), m, { at: [0, -0.03, 0], rot: [0.2, 0, 0] })],
    smg: [part(B(0.06, 0.09, 0.32), g, { at: [0, 0.05, -0.12] }), bar(0.14, 0.018, 0.06, 0.26), part(B(0.04, 0.2, 0.05), m, { at: [0, -0.07, -0.13] }), part(B(0.04, 0.12, 0.05), m, { at: [0, -0.03, 0.02], rot: [0.2, 0, 0] }), part(B(0.03, 0.05, 0.2), m, { at: [0, 0.05, 0.13] })],
    shotgun: [part(B(0.06, 0.08, 0.3), g, { at: [0, 0.05, -0.08] }), bar(0.52, 0.021, 0.07, 0.2), bar(0.42, 0.018, 0.03, 0.2), part(B(0.06, 0.055, 0.2), w, { at: [0, 0.03, -0.42] }), part(B(0.05, 0.1, 0.28), w, { at: [0, 0, 0.2], rot: [-0.18, 0, 0] })],
    rifle: [part(B(0.055, 0.09, 0.42), g, { at: [0, 0.05, -0.12] }), bar(0.36, 0.014, 0.06, 0.32), part(B(0.05, 0.06, 0.2), m, { at: [0, 0.05, -0.42] }), part(B(0.04, 0.2, 0.07), m, { at: [0, -0.07, -0.16], rot: [-0.25, 0, 0] }), part(B(0.04, 0.12, 0.05), m, { at: [0, -0.03, 0.03], rot: [0.2, 0, 0] }), part(B(0.045, 0.1, 0.22), m, { at: [0, 0.03, 0.2] }), part(B(0.03, 0.045, 0.1), m, { at: [0, 0.12, -0.12] })],
    sniper: [part(B(0.055, 0.08, 0.44), w, { at: [0, 0.04, -0.1] }), bar(0.72, 0.015, 0.06, 0.3), part(C(0.03, 0.03, 0.26, 10), m, { at: [0, 0.135, -0.1], rot: [Math.PI / 2, 0, 0] }), part(B(0.05, 0.12, 0.28), w, { at: [0, 0, 0.22], rot: [-0.12, 0, 0] })],
    launcher: [part(C(0.075, 0.075, 0.95, 12), '#4d5a3c', { at: [0, 0.1, -0.12], rot: [Math.PI / 2, 0, 0] }), part(C(0.1, 0.08, 0.12, 12), '#3b452e', { at: [0, 0.1, 0.38], rot: [Math.PI / 2, 0, 0] }), part(cone(0.06, 0.16, 10), a, { at: [0, 0.1, -0.66], rot: [-Math.PI / 2, 0, 0] }), part(B(0.04, 0.13, 0.05), m, { at: [0, -0.03, 0] })] }[kind];
  return guns[kind] = L.length ? fuse(L) : new THREE.BufferGeometry();
}
export const muzzleAt = { fists: 0.1, pistol: 0.25, smg: 0.42, shotgun: 0.74, rifle: 0.7, sniper: 1.04, launcher: 0.75 };
export function holdGun(b, kind) { if (b.gunKind === kind) return; b.gunKind = kind; if (!b.gun) { b.gun = new THREE.Mesh(gunGeometry(kind), solid); b.gun.position.set(0, -0.56, 0); b.gun.rotation.x = -Math.PI / 2; b.gun.castShadow = true; b.armR.add(b.gun); } else b.gun.geometry = gunGeometry(kind); }

/** st: speed (m/s), aim (0-1), pitch, down (0-1), sit, punch, t */
export function pose(b, st, dt) {
  b.phase = (b.phase || 0) + dt * (st.speed > 6 ? 11 : 8.4) * Math.min(1.2, st.speed / 4); const sw = Math.min(1, st.speed / 4.2), a = Math.sin(b.phase) * 0.85 * sw, run = st.speed > 6 ? 0.22 : 0.06 * sw;
  const k = 1 - Math.exp(-dt * 14); b.aimK = (b.aimK || 0) + ((st.aim ? 1 : 0) - (b.aimK || 0)) * k; const m = b.aimK, breathe = Math.sin(st.t * 2 + b.phase) * 0.02;
  if (st.sit) { b.legL.rotation.x = b.legR.rotation.x = 1.4; b.armL.rotation.x = b.armR.rotation.x = 1.15; b.hips.position.y = 0.5; b.body.rotation.x = 0; return; }
  b.legL.rotation.x = a; b.legR.rotation.x = -a; b.hips.position.y = 0.84 + Math.abs(Math.cos(b.phase)) * 0.045 * sw + (st.air ? 0.05 : 0); b.body.rotation.x = -run; b.head.rotation.x = st.pitch * 0.6 * m; b.head.position.z = -run * 0.7;
  const two = b.gunKind && b.gunKind !== 'pistol' && b.gunKind !== 'fists';
  b.armR.rotation.x = (1 - m) * (-a * 0.8 + 0.12) + m * (Math.PI / 2 + st.pitch) + breathe + (st.punch || 0) * 1.6; b.armL.rotation.x = (1 - m) * (a * 0.8 + 0.12) + m * (Math.PI / 2 + st.pitch - 0.06) - breathe; b.armL.rotation.z = m * (two ? 0.62 : 0.5); b.armR.rotation.z = m * -0.16;
}
let carParts = {};
/** Cars face -z. */
export function makeCar(color, kind = 0) {
  const key = color + kind; if (!carParts[key]) {
    const glass = '#1b2a36', long = kind === 1 ? 4.9 : 4.4, tall = kind === 1 ? 1 : 0.62, P = [part(B(1.9, 0.62, long), color, { at: [0, 0.68, 0] }), part(B(1.94, 0.18, long + 0.1), '#25272a', { at: [0, 0.4, 0] }), part(B(1.62, tall, kind === 1 ? 2.9 : 2), glass, { at: [0, 0.98 + tall / 2, kind === 1 ? 0.6 : 0.25] }), part(B(1.66, 0.09, kind === 1 ? 2.94 : 1.7), color, { at: [0, 1 + tall, kind === 1 ? 0.6 : 0.28] }), part(B(1.76, 0.09, 1.2), color, { at: [0, 1.02, -long / 2 + 0.8], rot: [0.05, 0, 0] })];
    for (const x of [-1, 1]) { P.push(part(B(0.42, 0.16, 0.06), '#fff3cf', { at: [x * 0.62, 0.76, -long / 2 - 0.02] }), part(B(0.42, 0.14, 0.06), '#d3352c', { at: [x * 0.62, 0.78, long / 2 + 0.02] }), part(B(0.05, tall, 0.09), color, { at: [x * 0.8, 0.98 + tall / 2, 0.2] })); for (const z of [-1, 1]) P.push(part(C(0.37, 0.37, 0.26, 14), '#17181a', { at: [x * 0.86, 0.37, z * long * 0.31], rot: [0, 0, Math.PI / 2] }), part(C(0.19, 0.19, 0.28, 8), '#9da2a6', { at: [x * 0.86, 0.37, z * long * 0.31], rot: [0, 0, Math.PI / 2] })); }
    if (kind === 2) P.push(part(B(1, 0.14, 0.3), '#4a7fe0', { at: [0.3, 1.72, 0.3] }), part(B(0.5, 0.14, 0.3), '#e04a4a', { at: [-0.4, 1.72, 0.3] }));
    carParts[key] = fuse(P);
  }
  const m = new THREE.Mesh(carParts[key], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.35 })); m.castShadow = true; return m;
}
