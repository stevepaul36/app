// Characters, guns and cars.
import * as THREE from 'three';
import { mesh, info, raw, tex, texArray, bitmaps, canvasOf } from './gfx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), col = c => new THREE.Color(c);
export const SPECIES = { fox: ['#b4531d', '#e9dac4', 'bushy'], wolf: ['#565b62', '#b4b8bc', 'bushy'], bear: ['#4d3120', '#94704c', ''], rabbit: ['#94867a', '#ddd4c8', ''], lynx: ['#a87a45', '#e6d5b8', ''], hound: ['#7a5a38', '#cdb794', 'thin'], raccoon: ['#64635f', '#cfccc4', 'bushy'], boar: ['#3f3029', '#7a5d4c', ''] };
export const HEROES = ['fox', 'wolf', 'bear', 'rabbit', 'lynx', 'raccoon'];

// ---------- skin, fur and cloth ----------
let fabric = null;
function fabrics() { // close-up texture for each material: fur strands painted here, cloth from photographs
  if (fabric) return fabric; bitmaps.fur_n = canvasOf(256, 256, g => {
    const h = new Float32Array(65536); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 5200; k++) { let x = r() * 256, y = r() * 256; const a = 1.57 + (r() - 0.5) * 0.9, len = 14 + r() * 22, v = r(); for (let q = 0; q < len; q++) { const i = ((y | 0) & 255) * 256 + ((x | 0) & 255); h[i] = Math.max(h[i] * 0.5, v * Math.sin(q / len * 3.14)); x += Math.cos(a + Math.sin(q * 0.1) * 0.2); y += Math.sin(a); } }
    const im = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const at = (a, b) => h[((y + b) & 255) * 256 + ((x + a) & 255)], i = (y * 256 + x) * 4; im.data[i] = 128 + clamp((at(-1, 0) - at(1, 0)) * 1.2, -1, 1) * 110; im.data[i + 1] = 128 + clamp((at(0, 1) - at(0, -1)) * 0.8, -1, 1) * 110; im.data[i + 2] = 215; im.data[i + 3] = 255 * (0.25 + 0.75 * h[y * 256 + x]); } g.putImageData(im, 0, 0);
  });
  return fabric = texArray(['fur_n', 'leather_n', 'cotton_n', 'denim_n', 'wool_n'], 256);
}
/** c: fur, pale, coat, trim, pants, boots, eye, metal. cloth: which close-up texture the coat uses. */
export function skinMaterial(c, { cloth = 1, shine = 0.42 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }), u = { cA: { value: ['fur', 'pale', 'coat', 'trim'].map(k => col(c[k])) }, cB: { value: [col(c.pants), col(c.boots || '#1b1714'), col(c.eye || '#a8701c'), col('#9a8a62')] }, fab: { value: fabrics() }, kind: { value: new THREE.Vector4(cloth, c.trimCloth ?? 2, 3, 1) }, shine: { value: shine }, flash: { value: 0 } };
  m.userData.u = u; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 zoneA, zoneB; attribute float ao; varying vec4 vA, vB; varying float vAO; varying vec3 vBind, vBN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = zoneA; vB = zoneB; vAO = ao; vBind = position; vBN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; varying vec4 vA, vB; varying float vAO; varying vec3 vBind, vBN; uniform vec3 cA[4], cB[4]; uniform sampler2DArray fab; uniform vec4 kind; uniform float shine, flash; float furK, eyeK, metK, rgh; vec4 det;`)
      .replace('#include <color_fragment>', `
      vec4 a = vA, b = vB; float t = max(dot(a, vec4(1.)) + dot(b, vec4(1.)), .001); a /= t; b /= t; furK = a.x + a.y; eyeK = smoothstep(.5, .75, b.z); metK = b.w;
      vec3 n = abs(vBN); vec2 uv = n.x > n.y && n.x > n.z ? vBind.zy : n.y > n.z ? vBind.xz : vBind.xy; if (abs(vBind.x) > .32 && furK < .5) uv = vec2(n.z > n.y ? vBind.y : vBind.z, vBind.x);
      float layer = furK > .5 ? 0. : a.z > .4 ? kind.x : a.w > .4 ? kind.y : b.x > .4 ? kind.z : kind.w; float sc = furK > .5 ? 7. : layer < 1.5 ? 4.5 : layer < 2.5 ? 7. : layer < 3.5 ? 3.2 : 5.; det = texture(fab, vec3(uv * sc, layer));
      vec3 c = cA[0] * a.x + cA[1] * a.y + cA[2] * a.z + cA[3] * a.w + cB[0] * b.x + cB[1] * b.y + cB[2] * b.z + cB[3] * b.w;
      float shade = furK > .5 ? mix(.55, 1.28, det.a) : .86 + .3 * det.y; c *= mix(1., shade, 1. - eyeK); c *= mix(1., .82 + .36 * fract(sin(dot(floor(vBind.xy * 9.), vec2(12.9, 78.2))) * 43758.5), .12 * (1. - eyeK));
      if (eyeK > .5) { float f = normalize(vBN).z; vec3 iris = cB[2] * (0.7 + 1.2 * smoothstep(.8, .97, f)); c = f > .955 ? vec3(.003) : f > .74 ? iris : f > .70 ? vec3(.01) : vec3(.55, .5, .45); }
      rgh = furK * .92 + a.z * shine + a.w * .85 + b.x * .9 + b.y * .5 + b.z * .04 + b.w * .3; diffuseColor.rgb = c * mix(.42, 1., vAO) + flash;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rgh + (det.y - .5) * .12, .04, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metK * .9;')
      .replace('#include <normal_fragment_maps>', `if (eyeK < .5) { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 N = normal, q1p = cross(q1, N), q0p = cross(N, q0), T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float dm = max(dot(T, T), dot(B, B)), k = dm == 0. ? 0. : inversesqrt(dm); vec3 mp = det.xyz * 2. - 1.; float amt = furK > .5 ? .8 : .95; normal = normalize(T * k * mp.x * amt + B * k * mp.y * amt + N * max(mp.z, .4)); }`)
      .replace('#include <opaque_fragment>', `{ float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += rim * furK * diffuseColor.rgb * .55 * (reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.02))) ; }\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'skin'; return m;
}

// ---------- skeleton and movement ----------
let bones, clips, BI, geo = {};
function setup() {
  if (bones) return; const C = info('char'), b = raw('char'); bones = C.bones; BI = Object.fromEntries(bones.map((x, k) => [x.n, k])); clips = {}; for (const k in C.clips) { const c = C.clips[k]; clips[k] = { f: c.f, d: c.d, q: new Int16Array(b, c.q, c.f * bones.length * 4), h: new Float32Array(b, c.h, c.f * 3) }; }
}
export const clipLength = k => (setup(), clips[k].d);
const G = n => geo[n] || (geo[n] = mesh(n, 'char'));
const NB = 32, UP = new Set(['spine.002', 'spine.003', 'neck', 'head']); const isUpper = n => UP.has(n) || /shoulder|arm|hand|f_|thumb/.test(n);
class Pose { constructor() { this.q = new Float32Array(NB * 4); this.h = new Float32Array(3); } }
function sample(name, t, out, loop = true) { // read a movement at a time, blending neighbouring frames
  const c = clips[name], x = loop ? ((t / c.d) % 1 + 1) % 1 * (c.f - 1) : clamp(t / c.d) * (c.f - 1), i = Math.min(c.f - 2, x | 0), u = x - i, n = bones.length * 4, A = i * n, B = A + n, q = c.q, o = out.q;
  for (let k = 0; k < n; k += 4) { const d = q[A + k] * q[B + k] + q[A + k + 1] * q[B + k + 1] + q[A + k + 2] * q[B + k + 2] + q[A + k + 3] * q[B + k + 3] < 0 ? -1 : 1; for (let e = 0; e < 4; e++) o[k + e] = (q[A + k + e] * (1 - u) + q[B + k + e] * u * d) / 32767; } for (let e = 0; e < 3; e++) out.h[e] = c.h[i * 3 + e] * (1 - u) + c.h[i * 3 + 3 + e] * u; return out;
}
function blend(a, b, w, mask) { if (w <= 0.001) return a; const n = bones.length; for (let j = 0; j < n; j++) { const m = mask ? mask[j] * w : w; if (m <= 0) continue; const k = j * 4, d = a.q[k] * b.q[k] + a.q[k + 1] * b.q[k + 1] + a.q[k + 2] * b.q[k + 2] + a.q[k + 3] * b.q[k + 3] < 0 ? -1 : 1; for (let e = 0; e < 4; e++) a.q[k + e] = a.q[k + e] * (1 - m) + b.q[k + e] * m * d; } if (!mask) for (let e = 0; e < 3; e++) a.h[e] = a.h[e] * (1 - w) + b.h[e] * w; return a; }
const P0 = new Pose(), P1 = new Pose(), P2 = new Pose(); let upper;
const coats = { hero: ['jacket', { coat: '#2a2420', trim: '#8b8f92', pants: '#2c3440', boots: '#1a1512' }, { cloth: 1, shine: 0.38 }] };
/** A person: 1.8 m tall, facing -z. look: { kind, wear, coat, trim, pants, boots, cloth, shine, crown } */
export function makeBody(look, size = 1, detail = 1) {
  setup(); if (!upper) upper = bones.map(b => (isUpper(b.n) ? 1 : 0)); const [fur, pale, tl] = SPECIES[look.kind], c = { fur, pale, coat: '#333', trim: '#888', pants: '#2c3440', boots: '#1a1512', ...look };
  const root = new THREE.Group(), inner = new THREE.Group(); inner.rotation.y = Math.PI; root.add(inner); root.scale.setScalar(size);
  const bs = bones.map((b, k) => { const x = new THREE.Bone(), p = b.p < 0 ? [0, 0, 0] : bones[b.p].t; x.position.set(b.t[0] - p[0], b.t[1] - p[1], b.t[2] - p[2]); return x; }); bones.forEach((b, k) => { if (b.p >= 0) bs[b.p].add(bs[k]); }); inner.add(bs[0]); bs[0].updateMatrixWorld(true);
  const sk = new THREE.Skeleton(bs, bones.map(b => new THREE.Matrix4().makeTranslation(-b.t[0], -b.t[1], -b.t[2]))), mat = skinMaterial(c, { cloth: c.cloth ?? 1, shine: c.shine ?? 0.42 }), wear = 'body_' + (look.wear || 'jacket');
  const body = new THREE.SkinnedMesh(G(wear), mat); body.bind(sk, new THREE.Matrix4()); body.castShadow = body.receiveShadow = true; body.frustumCulled = false; inner.add(body);
  const rigid = (name, bone) => { const m = new THREE.Mesh(G(name), mat), t = bones[BI[bone]].t; m.position.set(-t[0], -t[1], -t[2]); m.castShadow = m.receiveShadow = true; const h = new THREE.Group(); h.add(m); bs[BI[bone]].add(h); return { h, m }; };
  const head = rigid('head_' + look.kind, 'head'), tail = tl ? rigid('tail_' + tl, 'hips') : null; if (look.wear === 'coat' && tail) tail.h.visible = false;
  if (look.crown) { const g = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 24), new THREE.MeshStandardMaterial({ color: '#c79a35', metalness: 1, roughness: 0.25 })); g.rotation.x = Math.PI / 2; g.position.set(0, 0.17, 0.0); bs[BI.head].add(g); }
  const gun = new THREE.Group(), gun2 = new THREE.Group(); inner.add(gun, gun2);
  return { root, inner, bs, sk, body, head, tail, mat, gun, gun2, gunKind: '', look, wear, size, cyc: Math.random() * 5, mov: 0, aimK: 0, aimP: 0, act: null, lod: 0, hipYaw: 0, rec: 0, tailP: 0 };
}
export function setLod(b, far) { if (b.lod === far) return; b.lod = far; const s = far ? '_far' : ''; b.body.geometry = G('body_' + (b.look.wear || 'jacket') + s); b.head.m.geometry = G('head_' + b.look.kind + s); if (b.tail) b.tail.m.geometry = G('tail_' + SPECIES[b.look.kind][2] + s); }
export function freeBody(b) { b.mat.dispose(); b.sk.dispose(); }
/** Start a one-off movement such as a reload, a roll or a punch. */
export function play(b, name, { speed = 1, full = false, from = 0, hold = false } = {}) { b.act = { name, t: from, speed, full, hold, k: 0 }; }

// Where the gun sits when raised, relative to the chest: grip, and where the other hand goes. x is to the character's left.
const HOLD = { fists: null, pistol: { p: [-0.06, 0.085, 0.47], l: [0.01, -0.045, -0.005] }, duals: { p: [-0.15, 0.085, 0.45], l: [0, 0, 0] }, smg: { p: [-0.10, 0.06, 0.34], l: [0.0, 0.02, 0.21] }, shotgun: { p: [-0.115, 0.045, 0.26], l: [0, 0.01, 0.37] }, rifle: { p: [-0.115, 0.045, 0.27], l: [0, 0.02, 0.33] }, sniper: { p: [-0.115, 0.05, 0.25], l: [0, 0.01, 0.36] }, launcher: { p: [-0.13, 0.12, 0.2], l: [0, -0.03, 0.26] } };
const LOW = { pistol: [-0.23, -0.42, 0.12], duals: [-0.25, -0.36, 0.2], other: [-0.2, -0.3, 0.2] };
const tA = V(), tB = V(), tC = V(), tD = V(), qA = Q(), qB = Q(), qC = Q(), m4 = new THREE.Matrix4(), Y = V(0, 1, 0), X = V(1, 0, 0), Zp = V(0, 0, 1);
const worldQ = (b, i, out) => { out.identity(); const st = []; for (let k = i; k >= 0; k = bones[k].p) st.push(k); while (st.length) out.multiply(b.bs[st.pop()].quaternion); return out; };
const worldP = (b, i, out) => { out.set(0, 0, 0); for (let k = i; k >= 0; k = bones[k].p) { if (k !== i) out.applyQuaternion(b.bs[k].quaternion); out.add(b.bs[k].position); } return out; };
/** Bend an arm so its hand reaches a point (in body space). */
function reach(b, side, target, pole, w, handQ) {
  const iu = BI['upper_arm.' + side], il = BI['forearm.' + side], ih = BI['hand.' + side], s = worldP(b, iu, V()), par = worldQ(b, bones[iu].p, Q()), L1 = 0.274, L2 = 0.273, d = target.clone().sub(s); let D = d.length(); const mx = L1 + L2 - 0.004; if (D > mx) { d.multiplyScalar(mx / D); D = mx; } const dir = d.clone().normalize(), a = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1));
  const side2 = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), elbow = dir.clone().multiplyScalar(Math.cos(a) * L1).addScaledVector(side2, Math.sin(a) * L1), ax = V(side === 'L' ? 1 : -1, 0, 0), up = V(0, 1, 0);
  const aim = (to, hint) => { const x = to.clone().normalize().multiplyScalar(side === 'L' ? 1 : -1), y = hint.clone().addScaledVector(x, -hint.dot(x)).normalize(), z = x.clone().cross(y); return Q().setFromRotationMatrix(m4.makeBasis(x, y, z)); };
  const back = side2.clone().negate(), uq = aim(elbow, back), lq = aim(d.clone().sub(elbow), back), h = handQ || lq; const set = (i, wq, pq) => { const l = pq.clone().invert().multiply(wq); if (w > 0.99) b.bs[i].quaternion.copy(l); else b.bs[i].quaternion.slerp(l, w); return wq; }; set(iu, uq, par); set(il, lq, uq); set(ih, h, lq);
}
/** st: speed, dirYaw (movement direction relative to facing), aim, pitch, t, air, sit, crouch, down (seconds since knocked out), dive {k, yaw}, gun */
export function pose(b, st, dt) {
  const R = 1 - Math.exp(-dt * 11), sp = st.speed; b.mov += (sp - b.mov) * R; const m = b.mov, back = st.dirYaw !== undefined && Math.abs(st.dirYaw) > 2 ? -1 : 1; b.cyc += dt * back * (m < 2.4 ? m / 1.45 : m < 6.2 ? m / 3.9 : m / 6.6); b.aimK += ((st.aim ? 1 : 0) - b.aimK) * (1 - Math.exp(-dt * 16)); b.rec = Math.max(0, b.rec - dt * 7);
  // legs: idle, walk, jog and sprint run into each other as speed rises
  sample(st.crouch ? 'crouch' : 'idle', st.t + b.size * 7, P0); if (m > 0.08) { const wk = clips.walk.d, a = st.crouch ? 'creep' : m < 3.4 ? 'walk' : 'jog', B2 = m < 3.4 ? 'jog' : 'sprint', ph = b.cyc; sample(a, ph * clips[a].d, P1); if (!st.crouch && m > 1.7) { sample(B2, ph * clips[B2].d, P2); blend(P1, P2, m < 3.4 ? clamp((m - 1.7) / 1.7) : clamp((m - 4.8) / 2.2)); } blend(P0, P1, clamp(m / 1.1)); }
  if (st.air) { b.airK = Math.min(1, (b.airK || 0) + dt * 8); } else b.airK = Math.max(0, (b.airK || 0) - dt * 7); if (b.airK > 0) blend(P0, sample('jump', st.t, P1), b.airK);
  if (st.sit) blend(P0, sample('drive', st.t, P1), 1); if (st.idle && m < 0.2) blend(P0, sample(st.idle, st.t, P1), 1);
  if (b.act) { const a = b.act; a.t += dt * a.speed; const d = clips[a.name].d, out = a.hold ? 1 : clamp((d - a.t) * 7); a.k = Math.min(1, a.k + dt * 12); blend(P0, sample(a.name, Math.min(a.t, d - 0.001), P1, false), Math.min(a.k, out), a.full ? null : upper); if (a.t >= d && !a.hold) b.act = null; }
  if (st.down) { const d = Math.min(st.down * 1.15, clips.death.d - 0.01); blend(P0, sample('death', d, P1, false), clamp(st.down * 7)); }
  const q = P0.q; for (let j = 0; j < bones.length; j++) b.bs[j].quaternion.set(q[j * 4], q[j * 4 + 1], q[j * 4 + 2], q[j * 4 + 3]).normalize(); const hp = bones[0].t, H = b.bs[0]; H.position.set(hp[0] + P0.h[0], hp[1] + P0.h[1], hp[2] + P0.h[2]);
  // strafing: hips turn toward the way you're moving while the chest keeps facing the target
  let hy = 0; if (st.dirYaw !== undefined && m > 0.4 && !st.down) { hy = st.dirYaw; if (back < 0) hy -= Math.sign(hy) * Math.PI; hy = clamp(hy, -1.25, 1.25); } b.hipYaw += (hy - b.hipYaw) * R; if (Math.abs(b.hipYaw) > 0.01) { H.quaternion.premultiply(qA.setFromAxisAngle(Y, b.hipYaw)); for (const n of ['spine.001', 'spine.002', 'spine.003']) b.bs[BI[n]].quaternion.premultiply(qA.setFromAxisAngle(Y, -b.hipYaw / 3)); }
  // Max-style dive: flat out in the air, arms forward
  if (st.dive) { const k = st.dive; H.position.y += (0.42 - H.position.y) * k.k; const e = Q().setFromEuler(new THREE.Euler(k.k * 1.36, 0, 0)); H.quaternion.slerp(e, k.k); for (const s of ['L', 'R']) { b.bs[BI['thigh.' + s]].quaternion.slerp(qA.setFromAxisAngle(X, s === 'L' ? 0.25 : -0.12), k.k); b.bs[BI['shin.' + s]].quaternion.slerp(qB.setFromAxisAngle(X, s === 'L' ? 0.9 : 0.35), k.k); } for (const n of ['spine.001', 'spine.002', 'spine.003', 'neck', 'head']) b.bs[BI[n]].quaternion.slerp(qA.setFromAxisAngle(X, n === 'head' || n === 'neck' ? -0.42 : -0.12), k.k); }
  const hold = HOLD[b.gunKind], up = b.aimK * (st.down || st.sit ? 0 : 1), busy = b.act && !b.act.hold && (b.act.full || b.act.name !== 'x') && !st.down; const pit = st.pitch || 0; b.fpv = st.fpv || 0;
  if (up > 0.02 && !st.dive) { for (const n of ['spine.002', 'spine.003']) b.bs[BI[n]].quaternion.premultiply(qA.setFromAxisAngle(X, -pit * 0.3 * up)); const n1 = b.bs[BI.neck]; n1.quaternion.slerp(qB.setFromAxisAngle(X, -pit * 0.2), up * 0.8); b.bs[BI.head].quaternion.slerp(qB.identity(), up * 0.8); }
  if (hold && b.gun.children.length && !st.down) {
    const c = worldP(b, BI['spine.003'], tA), w = busy && b.act.name !== 'reload' ? 0 : 1, pq = qC.setFromAxisAngle(X, -pit), lowP = LOW[b.gunKind] || LOW.other, runBob = Math.sin(b.cyc * 6.283) * 0.03 * clamp(m / 5); const hi = tB.set(hold.p[0], hold.p[1], hold.p[2] - b.rec * 0.05).applyQuaternion(pq).add(V(0, 0.06, 0)), fp = b.fpv && hi.add(b.fpv > 1 ? V(-hold.p[0] * (b.gunKind === 'duals' ? 0.2 : 1), b.gunKind === 'pistol' || b.gunKind === 'duals' ? 0.0 : -0.05, b.gunKind === 'pistol' || b.gunKind === 'duals' ? 0.06 : 0.26) : V(-0.035, -0.055, 0.13)), lo = tC.set(lowP[0], lowP[1] + runBob, lowP[2]);
    const duo = b.gunKind === 'duals', lowQ = b.gunKind === 'pistol' || duo ? Q().setFromEuler(new THREE.Euler(1.25, 0, 0)) : Q().setFromEuler(new THREE.Euler(0.75, 0.55, 0)), chestQ = worldQ(b, BI['spine.003'], Q()); const gq = lowQ.premultiply(chestQ).slerp(pq.clone().multiply(qA.setFromAxisAngle(X, -b.rec * 0.12)), up), loW = lo.clone().applyQuaternion(chestQ).add(c), pos = loW.lerp(hi.clone().add(c), up);
    if (busy && b.act.name === 'reload') { const k = Math.sin(clamp(b.act.t / clips.reload.d) * Math.PI); pos.y -= 0.1 * k; pos.z -= 0.08 * k; gq.multiply(qA.setFromEuler(new THREE.Euler(-0.5 * k, 0, 0.5 * k))); }
    b.gun.position.copy(pos); b.gun.quaternion.copy(gq); b.gun.visible = w > 0;
    if (w && (up > 0.05 || b.gunKind !== 'pistol' || true)) { const grip = Q().copy(gq).multiply(qA.setFromEuler(new THREE.Euler(0.1, 1.5708, 0.12))), hR = pos.clone().add(V(-0.008, 0.012, -0.082).applyQuaternion(gq)); const one = b.gunKind === 'pistol' ? up : 1; reach(b, 'R', hR, V(-0.55, -1, -0.2), Math.max(one, 0.0), grip); if (duo) { const mir = pos.clone().sub(c).applyQuaternion(chestQ.clone().invert().slerp(Q(), up)); mir.x *= -1; mir.applyQuaternion(chestQ.clone().slerp(Q(), up)).add(c); b.gun2.position.copy(mir); b.gun2.quaternion.copy(gq); b.gun2.visible = w > 0; reach(b, 'L', mir.clone().add(V(0.008, 0.012, -0.082).applyQuaternion(gq)), V(0.55, -1, -0.2), 1, Q().copy(gq).multiply(qA.setFromEuler(new THREE.Euler(0.1, -1.5708, -0.12)))); } const hl = V(...hold.l), reloadK = busy && b.act.name === 'reload' ? Math.sin(clamp(b.act.t / clips.reload.d) * Math.PI) : 0; hl.y -= reloadK * 0.22; hl.z -= reloadK * 0.1; const lh = pos.clone().add(hl.add(V(0.035, -0.008, -0.078)).applyQuaternion(gq)), lgq = Q().copy(gq).multiply(qA.setFromEuler(new THREE.Euler(-0.5, -1.35, -0.25))); if (!duo) reach(b, 'L', lh, V(0.6, -1, -0.1), one, lgq); }
    if (b.gunKind === 'pistol' && up < 0.98) { const h = worldP(b, BI['hand.R'], tD), hq = worldQ(b, BI['hand.R'], qB), g2 = hq.clone().multiply(Q().setFromEuler(new THREE.Euler(0, -1.5708, 0))); b.gun.quaternion.slerp(g2, 1 - up); b.gun.position.lerp(h.clone().add(V(0.0, 0.0, 0.07).applyQuaternion(g2)), 1 - up); }
    for (const s of ['R', 'L']) for (const f of ['f_index.01.', 'f_index.02.', 'f_middle.01.', 'f_middle.02.']) b.bs[BI[f + s]].quaternion.setFromAxisAngle(V(0, 0, 1), (s === 'R' ? 1 : -1) * (f.includes('index.01') && s === 'R' ? 0.35 : 1.15));
  } else b.gun.visible = b.gun2.visible = !!hold && !st.down && !st.sit;
  if (b.tail) { const sw = Math.sin(st.t * 1.9 + b.size * 9) * 0.12 + Math.sin(b.cyc * 6.283) * 0.18 * clamp(m / 4); b.tail.h.position.set(0, 0.06, -0.12); b.tail.m.position.set(0, -0.98, 0.13); b.tail.h.rotation.set(0.35 * clamp(m / 6) + (st.down ? -0.5 : 0), sw, 0); }
}

// ---------- weapons ----------
const metal = () => gunMat.m || (gunMat.m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.38 })), gunMat = {};
const photo = n => gunMat[n] || (gunMat[n] = new THREE.MeshStandardMaterial({ map: tex(n + '_c', { flip: false }), normalMap: tex(n + '_n', { flip: false }), roughnessMap: tex(n + '_a', { flip: false }), metalnessMap: tex(n + '_a', { flip: false }), metalness: 1, roughness: 0.9 }));
// grip point of each model along its barrel, so hands always land in the same place
const FIT = { pistol: ['pistol', 0, [0.022, 0.012], 0.162], sniper: ['sniper', 0, [-0.33, -0.012], 0.9], smg: ['gun_smg', 1, [0.02, -0.02], 0.4], shotgun: ['gun_shotgun', 1, [0.0, -0.01], 0.7], rifle: ['gun_rifle', 1, [0.04, -0.01], 0.6] };
export const muzzleAt = { fists: 0.1, pistol: 0.19, duals: 0.19, smg: 0.52, shotgun: 0.76, rifle: 0.66, sniper: 0.95, launcher: 0.62 };
const dark = g => { const c = g.attributes.color; if (c) { const a = new Float32Array(c.count * 3); for (let k = 0; k < c.count; k++) for (let e = 0; e < 3; e++) a[k * 3 + e] = (c.array[k * 4 + e] / 255) ** 2 * 0.8; g.setAttribute('color', new THREE.BufferAttribute(a, 3)); } return g; };
/** Barrel along +z, top along +y, grip at the origin. */
export function gunModel(kind) {
  const g = new THREE.Group(); if (kind === 'duals') kind = 'pistol'; if (kind === 'fists') return g; if (kind === 'launcher') { const o = new THREE.MeshStandardMaterial({ color: '#39422c', roughness: 0.55, metalness: 0.4 }), a = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.95, 20, 1, true), o), t = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.095, 0.14, 20, 1, true), o), w = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.17, 16), new THREE.MeshStandardMaterial({ color: '#8c3c1c', roughness: 0.5 })), h = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.13, 0.045), metal()); o.side = 2; a.rotation.x = t.rotation.x = w.rotation.x = Math.PI / 2; a.position.set(0, 0.095, 0.08); t.position.set(0, 0.095, -0.44); w.position.set(0, 0.095, 0.6); h.position.y = -0.02; const hg = new THREE.BufferGeometry().copy(h.geometry); hg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(hg.attributes.position.count * 3).fill(0.06), 3)); h.geometry = hg; g.add(a, t, w, h); }
  else { const [n, plain, [gx, gy]] = FIT[kind], m = new THREE.Mesh(geo['g' + n] || (geo['g' + n] = dark(mesh(n))), plain ? metal() : photo(n)); m.rotation.y = -Math.PI / 2; m.position.set(0, -gy, -gx); g.add(m); }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}
export function holdGun(b, kind) { if (b.gunKind === kind) return; b.gunKind = kind; b.gun.clear(); b.gun2.clear(); if (kind !== 'fists') b.gun.add(gunModel(kind)); if (kind === 'duals') b.gun2.add(gunModel(kind)); }

// ---------- cars ----------
const carGeo = {}, paints = {}; let glassM, restM;
const KINDS = ['muscle', 'suv', 'coupe'];
export function makeCar(color, kind = 0) {
  const n = KINDS[kind] || 'muscle', C = carGeo[n] || (carGeo[n] = { paint: mesh(n + '_paint'), glass: mesh(n + '_glass'), rest: mesh(n + '_rest'), wheel: mesh(n + '_wheel') }), root = new THREE.Group(), body = new THREE.Group(); body.rotation.y = Math.PI; root.add(body);
  const pm = paints[color] || (paints[color] = new THREE.MeshPhysicalMaterial({ color, metalness: 0.45, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.06 })); glassM ||= new THREE.MeshPhysicalMaterial({ color: '#0b1216', metalness: 0.1, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.86 });
  restM ||= (() => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.5 }); m.userData.lights = { value: 0.25 }; m.onBeforeCompile = s => { s.uniforms.lights = m.userData.lights; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float lights;').replace('#include <color_fragment>', 'float mk = vColor.a; diffuseColor.rgb *= vColor.rgb * vColor.rgb;').replace('#include <emissivemap_fragment>', 'if (mk > .9) totalEmissiveRadiance += vColor.rgb * vColor.rgb * lights * 9.;'); }; return m; })();
  const add = (g, m, to = body) => { const x = new THREE.Mesh(g, m); x.castShadow = m !== glassM; x.receiveShadow = true; to.add(x); return x; }; const p = add(C.paint, pm); add(C.glass, glassM); add(C.rest, restM); const wheels = C.paint.userData.w.map(([x, y, z]) => { const h = new THREE.Group(); h.position.set(x, y, z); const w = add(C.wheel, restM, h); if (x < 0) w.rotation.y = Math.PI; h.userData.spin = w; body.add(h); return h; });
  root.userData = { wheels, paint: p, body }; return root;
}
export const setCarLights = v => { if (restM) restM.userData.lights.value = v; };
