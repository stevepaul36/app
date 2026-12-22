// Ironvale: the game itself. Rules live in economy.js, the city in world.js, bodies in models.js.
import * as THREE from 'three';
import * as X from './economy.js';
import { WEAPONS, ORDER } from './weapons.js';
import { City, PITCH, HALF, blockCenter, solid } from './world.js';
import { makeBody, makeCar, gunGeometry, holdGun, muzzleAt, pose, HEROES } from './models.js';
import * as SND from './audio.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), pick = a => a[Math.floor(Math.random() * a.length)];
const COLORS = { you: '#35e0b0', fang: '#e0384a', claw: '#e8b03a' }, money = n => '$' + Math.round(n).toLocaleString('en-US'), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches, SAVE = 'ironvale_v1';
const store = { get() { try { const s = JSON.parse(localStorage.getItem(SAVE)); return s && s.E && s.E.props && s.E.props.length === 24 ? s : null; } catch { return null; } }, set(v) { try { localStorage.setItem(SAVE, JSON.stringify(v)); } catch { /* private window: play on without saving */ } }, clear() { try { localStorage.removeItem(SAVE); } catch { /* nothing saved */ } } };

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch { $('nogl').hidden = false; $('title').hidden = true; throw new Error('WebGL is not available'); }
let pixel = Math.min(window.devicePixelRatio || 1, touch ? 1.5 : 2);
renderer.setPixelRatio(pixel); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, 0.05, 900); scene.add(camera);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

let E = X.newEconomy();
const city = new City(scene, E, !touch);
const G = { mode: 'title', time: 0, hour: 16.6, payT: 75, raidT: 70, eventT: 25, raid: null, event: null, wanted: 0, calm: 0, mission: 0, fp: false, hero: 'fox', side: 'good', shake: 0, paidRent: {}, goDay: 0, warned: {}, cap: 0 };
const actors = [], cars = [], shells = [], drops = [], crates = [];

// ---------- effects ----------
const FX = (() => {
  const N = 700, pos = new Float32Array(N * 3).fill(-99), col = new Float32Array(N * 3), vel = [], life = new Float32Array(N), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (let k = 0; k < N; k++) vel.push(V()); const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.13, vertexColors: true, toneMapped: false })); pts.frustumCulled = false; scene.add(pts); let at = 0; const c = new THREE.Color();
  const lines = Array.from({ length: 26 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 1), new THREE.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, toneMapped: false, depthWrite: false })); m.visible = false; m.life = 0; scene.add(m); return m; }); let ln = 0;
  const flashes = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 0), new THREE.MeshBasicMaterial({ color: '#ffd98a', toneMapped: false })); m.visible = false; m.life = 0; scene.add(m); return m; }); let fl = 0;
  const balls = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: '#ffb050', transparent: true, toneMapped: false, depthWrite: false })); m.visible = false; m.life = 0; scene.add(m); return m; }); let bl = 0;
  const light = new THREE.PointLight('#ffc070', 0, 22, 1.6); scene.add(light);
  return {
    burst(p, n, color, speed = 4, up = 2, len = 0.6) { c.set(color); for (let k = 0; k < n; k++) { at = (at + 1) % N; pos.set([p.x, p.y, p.z], at * 3); col.set([c.r, c.g, c.b], at * 3); vel[at].set(rnd(-1, 1) * speed, rnd(-0.3, 1) * speed + up, rnd(-1, 1) * speed); life[at] = len * rnd(0.5, 1.2); } geo.attributes.color.needsUpdate = true; },
    tracer(a, b) { const m = lines[ln = (ln + 1) % lines.length], d = a.distanceTo(b); if (d < 1) return; m.position.copy(a).lerp(b, 0.5); m.lookAt(b); m.scale.z = d; m.visible = true; m.life = 0.07; },
    flash(p, s = 1) { const m = flashes[fl = (fl + 1) % flashes.length]; m.position.copy(p); m.scale.setScalar(s * rnd(0.7, 1.3)); m.rotation.set(rnd(6), rnd(6), 0); m.visible = true; m.life = 0.045; light.position.copy(p); light.intensity = 22 * s; },
    boom(p, r) { const m = balls[bl = (bl + 1) % balls.length]; m.position.copy(p); m.r = r; m.life = 0.45; m.visible = true; light.position.copy(p).setY(p.y + 1.5); light.intensity = 260; this.burst(p, 60, '#ff9a3c', 11, 5, 0.9); this.burst(p, 40, '#4b4744', 6, 6, 1.6); const d = p.distanceTo(player.pos); SND.sfx('boom', 1 / (1 + d * 0.03)); G.shake = Math.max(G.shake, clamp(1.4 - d / 30, 0, 1)); },
    update(dt) {
      for (let k = 0; k < N; k++) if (life[k] > 0) { life[k] -= dt; const v = vel[k]; v.y -= 11 * dt; const i = k * 3; pos[i] += v.x * dt; pos[i + 1] += v.y * dt; pos[i + 2] += v.z * dt; if (pos[i + 1] < 0.04) { pos[i + 1] = 0.04; v.set(v.x * 0.5, 0, v.z * 0.5); } if (life[k] <= 0) pos[i + 1] = -99; } geo.attributes.position.needsUpdate = true;
      for (const m of lines) if (m.visible) { m.life -= dt; m.material.opacity = m.life / 0.07 * 0.85; if (m.life <= 0) m.visible = false; } for (const m of flashes) if (m.visible && (m.life -= dt) <= 0) m.visible = false;
      for (const m of balls) if (m.visible) { m.life -= dt; const t = 1 - m.life / 0.45; m.scale.setScalar(m.r * (0.3 + t * 0.7)); m.material.opacity = (1 - t) * 0.65; m.material.color.setHSL(0.09 - t * 0.06, 1, 0.65 - t * 0.35); if (m.life <= 0) m.visible = false; } light.intensity *= Math.exp(-dt * 16);
    },
  };
})();

// ---------- people ----------
const CREW = { you: ['', '#35665f', '#35e0b0'], ally: ['cap', '#3a6e64', '#35e0b0'], fang: ['', '#8a2c38', '#e0384a'], claw: ['', '#94752f', '#f0c050'], guard: ['helmet', '#3c639e', '#9cc4f0'], thug: ['cap', '#3b3b42', '#c86b3c'] };
const KIND = { fang: ['wolf', 'boar', 'wolf'], claw: ['lynx', 'raccoon', 'lynx'], guard: ['hound', 'bear'], thug: ['raccoon', 'boar'], civ: ['rabbit', 'fox', 'bear', 'raccoon', 'hound', 'lynx'], ally: ['fox', 'bear', 'hound', 'rabbit'] };
// A dozen regulars, so the city never has to build new models mid-fight.
const TOWNSFOLK = [['rabbit', '#7a4b52', '#d9cdb4'], ['fox', '#4a6272', '#c7d4d8'], ['bear', '#87754c', '#e2c06a'], ['raccoon', '#5b6b4a', '#d9cdb4'], ['hound', '#6d5a7d', '#c7d4d8'], ['lynx', '#a0785a', '#e2c06a'], ['rabbit', '#4a6272', '#e2c06a'], ['bear', '#6d5a7d', '#d9cdb4'], ['hound', '#7a4b52', '#e2c06a'], ['fox', '#87754c', '#d9cdb4'], ['lynx', '#5b6b4a', '#c7d4d8'], ['raccoon', '#a0785a', '#c7d4d8']];
function spawn(fac, x, z, o = {}) {
  const who = fac === 'civ' ? pick(TOWNSFOLK) : null, [gear, coat, trim] = who ? ['', who[1], who[2]] : CREW[fac], boss = o.boss;
  const b = makeBody(o.kind || (who ? who[0] : pick(KIND[fac])), coat, trim, boss ? 'boss' : gear, boss ? 1.25 : 1), hp = o.hp || { civ: 50, guard: 95, ally: 110 }[fac] || 75;
  const a = { fac, b, pos: V(x, 0, z), yaw: rnd(6.3), pitch: 0, vy: 0, hp, max: hp, weapon: o.weapon || (fac === 'civ' ? 'fists' : 'pistol'), fireT: rnd(1), burst: 0, thinkT: rnd(0.3), target: null, seen: V(), home: o.home || null, speed: 0, alert: 0, down: 0, size: boss ? 1.25 : 1, side: pick([-1, 1]), dir: { x: 0, z: 0 }, ...o };
  a.pos.set(x, 0, z); if (a.weapon !== 'fists') holdGun(b, a.weapon); b.root.position.copy(a.pos); b.root.rotation.y = a.yaw; scene.add(b.root); actors.push(a); return a;
}
function remove(a) { scene.remove(a.b.root); if (a.bar) scene.remove(a.bar); const k = actors.indexOf(a); if (k >= 0) actors.splice(k, 1); a.gone = true; }
const player = { fac: 'you', you: true, pos: V(...[city.spots.plaza[0], 0, city.spots.plaza[1]]), yaw: Math.PI, pitch: 0, vy: 0, hp: 100, max: 100, armor: 0, guns: { fists: { mag: 0, ammo: 0 }, pistol: { mag: 12, ammo: 36 } }, weapon: 'pistol', nades: 2, fireT: 0, reloadT: 0, speed: 0, size: 1, down: 0, alert: 0, aim: false, car: null, punch: 0, regen: 0, b: null, combat: 0 };
function setHero(kind) { G.hero = kind; if (player.b) scene.remove(player.b.root); player.b = makeBody(kind, CREW.you[1], CREW.you[2], ''); holdGun(player.b, player.weapon); scene.add(player.b.root); player.b.root.position.copy(player.pos); }
setHero('fox');
// what you see of yourself in first person
const view = new THREE.Group(), viewGun = new THREE.Mesh(gunGeometry('pistol'), solid); camera.add(view); view.add(viewGun); viewGun.scale.setScalar(0.82); view.visible = false; let bob = 0, kick = 0;

const gang = f => f === 'fang' || f === 'claw', mine = f => f === 'you' || f === 'ally';
function foe(a, b) {
  if (a === b || a.fac === b.fac || b.fac === 'civ' || a.fac === 'civ') return false;
  if (mine(a.fac) && mine(b.fac)) return false; if (mine(b.fac)) return foe(b, a);
  if (mine(a.fac)) { if (b.fac === 'guard') return G.wanted > 0 && b.angry > 0; if (b.fac === 'thug') return !b.leaving; return E.war[b.fac]; }
  if (gang(a.fac) && gang(b.fac)) return a.pos.distanceTo(b.pos) < 13; if (a.fac === 'thug' || b.fac === 'thug') return a.fac === 'guard' || b.fac === 'guard'; return a.alert > 0 || b.alert > 0; // the Guard steps in when gangs start shooting
}
const everyone = () => [player, ...actors];

// ---------- shooting ----------
const o1 = V(), d1 = V();
function rayActors(o, d, max, skip) {
  let best = null, t0 = max;
  for (const a of everyone()) {
    if (a === skip || a.down || (a.you && a.car)) continue; const dx = a.pos.x - o.x, dz = a.pos.z - o.z, hd = Math.hypot(d.x, d.z); if (hd < 1e-4) continue; const along = (dx * d.x + dz * d.z) / (hd * hd); if (along < 0 || along > t0 + 1) continue;
    const px = o.x + d.x * along - a.pos.x, pz = o.z + d.z * along - a.pos.z, off = Math.hypot(px, pz), R = 0.38 * a.size; if (off > R) continue; const t = along - Math.sqrt(R * R - off * off) / hd, y = o.y + d.y * along - a.pos.y; if (t >= t0) continue;
    if (y > 0 && y < 1.44 * a.size) { t0 = Math.max(0, t); best = { a, t: t0, head: false }; } else if (y >= 1.44 * a.size && y < 1.98 * a.size && off < 0.27 * a.size) { t0 = Math.max(0, t); best = { a, t: t0, head: true }; }
  } return best;
}
function rayCars(o, d, max, skip) { let best = null, t0 = max; for (const c of cars) { if (c === skip || c.wreck > 0) continue; if (Math.hypot(c.pos.x - o.x, c.pos.z - o.z) > max + 3) continue; const s = Math.sin(-c.yaw), k = Math.cos(-c.yaw), lx = o.x - c.pos.x, lz = o.z - c.pos.z, O = [lx * k + lz * s, o.y, -lx * s + lz * k], D = [d.x * k + d.z * s, d.y, -d.x * s + d.z * k], H = [[-0.95, 0.95], [0.2, 1.65], [-2.2, 2.2]]; let a = 0, e = t0, ok = true; for (let q = 0; q < 3; q++) { if (Math.abs(D[q]) < 1e-7) { if (O[q] < H[q][0] || O[q] > H[q][1]) ok = false; continue; } let u = (H[q][0] - O[q]) / D[q], w = (H[q][1] - O[q]) / D[q]; if (u > w) [u, w] = [w, u]; a = Math.max(a, u); e = Math.min(e, w); } if (ok && a <= e && a < t0 && a > 0.01) { t0 = a; best = { car: c, t: a }; } } return best; }
function sees(a, b, max = 60) { o1.copy(a.pos); o1.y += 1.5; d1.copy(b.pos); d1.y += 1.3; d1.sub(o1); const m = d1.length(); if (m > max) return false; d1.divideScalar(m); return city.ray(o1, d1, m) >= m - 0.4; }
function noise(src) { for (const a of actors) { if (a.down || a === src) continue; const d = a.pos.distanceTo(src.pos); if (a.fac === 'civ' && d < 38) { a.panic = rnd(5, 9); a.from = src.pos.clone(); } else if (d < 55 && foe(a, src) && !a.target) { a.target = src; a.seen.copy(src.pos); a.alert = 10; } } }
function muzzle(a) { if (a.you && G.fp) { viewGun.updateWorldMatrix(true, false); return viewGun.localToWorld(V(0, 0.06, -muzzleAt[a.weapon])); } const g = a.b.gun; if (!g || a.weapon === 'fists') return a.pos.clone().setY(a.pos.y + 1.3); g.updateWorldMatrix(true, false); return g.localToWorld(V(0, 0.06, -muzzleAt[a.weapon])); }
function shootRay(src, o, d, w, from, scale = 1) {
  const wall = city.ray(o, d, w.range), hit = rayActors(o, d, wall, src), car = rayCars(o, d, hit ? hit.t : wall, src.car), t = car ? car.t : hit ? hit.t : wall, end = o.clone().addScaledVector(d, t);
  FX.tracer(from, end); if (car) { hurtCar(car.car, w.dmg * scale, src); FX.burst(end, 5, '#ffd080', 3, 1, 0.3); return; }
  if (hit) { FX.burst(end, 5, '#e8e2d4', 2.4, 1, 0.35); hurt(hit.a, w.dmg * scale * (hit.head ? 2.1 : 1) * clamp(1.25 - t / w.range * 0.6, 0.6, 1), src, hit.head, end); } else if (t < w.range - 0.1) FX.burst(end, 4, '#b8ada0', 2.2, 1.4, 0.35);
}
const spreadBy = (d, s) => d.set(d.x + rnd(-s, s), d.y + rnd(-s, s), d.z + rnd(-s, s)).normalize();
function playerShoot() {
  const p = player, w = WEAPONS[p.weapon], g = p.guns[p.weapon]; if (p.fireT > 0 || p.down || p.car) return;
  if (w.melee) { p.fireT = w.rate; p.punch = 1; SND.sfx('punch'); const f = look(); for (const a of actors) { if (a.down) continue; const dx = a.pos.x - p.pos.x, dz = a.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 0.01; if (d < w.range && (dx * f.x + dz * f.z) / d > 0.5) { hurt(a, w.dmg, p, false, a.pos.clone().setY(1.2)); a.pos.x += dx / d * 0.5; a.pos.z += dz / d * 0.5; city.push(a.pos, 0.35); break; } } return; }
  if (p.reloadT > 0) return; if (g.mag <= 0) { if (g.ammo > 0) reload(); else { SND.sfx('dry'); p.fireT = 0.3; say('Out of ammo. Swap guns or visit the Armoury.', 'bad'); } return; }
  g.mag--; p.fireT = w.rate; p.combat = 6; const from = muzzle(p), dir = look(), o = camera.position.clone(); if (!G.fp) o.addScaledVector(dir, camera.position.distanceTo(p.pos.clone().setY(p.pos.y + 1.5)) * 0.92);
  FX.flash(from, w.rocket ? 2 : w.pellets ? 1.6 : 1); SND.shot(p.weapon); noise(p);
  // aim at whatever the crosshair covers, but let cover in front of the gun stop the shot
  const s = w.spread * (p.aim ? 0.45 : 1) * (1 + p.speed * 0.09) * (p.air ? 1.8 : 1) * (touch ? 0.7 : 1);
  if (w.rocket) { const far = Math.min(city.ray(o, dir, 160), rayActors(o, dir, 160, p)?.t ?? 160), to = o.clone().addScaledVector(dir, far); throwShell('rocket', from, to.sub(from).normalize().multiplyScalar(38), p); }
  else for (let k = 0; k < (w.pellets || 1); k++) { const d = spreadBy(dir.clone(), s), aimT = Math.min(city.ray(o, d, w.range), rayActors(o, d, w.range, p)?.t ?? w.range, rayCars(o, d, w.range)?.t ?? w.range), to = o.clone().addScaledVector(d, aimT + 0.3), chest = p.pos.clone().setY(p.pos.y + 1.5), dd = to.sub(chest).normalize(); shootRay(p, chest, dd, w, from); }
  p.pitch = clamp(p.pitch + w.kick * (p.aim ? 0.7 : 1), -1.35, 1.35); p.yaw += rnd(-1, 1) * w.kick * 0.35; kick = Math.min(1.4, kick + w.kick * 14); if (g.mag === 0 && g.ammo > 0) setTimeout(() => player.weapon && player.guns[player.weapon].mag === 0 && reload(), 260);
}
function reload() { const p = player, w = WEAPONS[p.weapon], g = p.guns[p.weapon]; if (w.melee || p.reloadT > 0 || g.mag >= w.mag || g.ammo <= 0) return; p.reloadT = w.reload; SND.sfx('reload'); }
function swap(kind) { const p = player; if (!p.guns[kind] || p.weapon === kind) return; p.weapon = kind; p.reloadT = 0; p.fireT = 0.2; holdGun(p.b, kind); viewGun.geometry = gunGeometry(kind); SND.sfx('click'); }
function cycle(n) { const have = ORDER.filter(k => player.guns[k]); swap(have[(have.indexOf(player.weapon) + n + have.length) % have.length]); }
const SHELL = { rocket: [new THREE.CapsuleGeometry(0.09, 0.4, 3, 8), new THREE.MeshStandardMaterial({ color: '#c8772e' })], nade: [new THREE.IcosahedronGeometry(0.12, 1), new THREE.MeshStandardMaterial({ color: '#3f4a35' })] };
function throwShell(kind, p, v, src) { const m = new THREE.Mesh(...SHELL[kind]); m.position.copy(p); scene.add(m); shells.push({ kind, m, v, src, t: kind === 'rocket' ? 5 : 2.1 }); }
function grenade() { const p = player; if (p.nades <= 0 || p.down || p.car) return; p.nades--; const d = look(); throwShell('nade', p.pos.clone().setY(p.pos.y + 1.6), d.multiplyScalar(15).add(V(0, 4.5, 0)), p); p.punch = 1; }
function explode(p, r, dmg, src) { FX.boom(p, r); noise(src); for (const a of everyone()) { if (a.down) continue; const d = a.pos.distanceTo(p); if (d < r) { hurt(a, dmg * (1 - d / r * 0.75) * (a === src ? 0.45 : 1), src, false, a.pos.clone().setY(1)); a.vy = Math.max(a.vy || 0, 4); } } for (const c of [...cars]) { const d = c.pos.distanceTo(p); if (d < r + 1) hurtCar(c, dmg * 1.3 * (1 - d / (r + 1)), src); } }

// ---------- harm and its consequences ----------
function hurt(a, dmg, src, head, at) {
  if (a.down || G.mode !== 'play') return; const byYou = src && (src.you || src.fac === 'ally');
  if (a.you) { dmg *= 0.5; if (a.armor > 0) { const s = Math.min(a.armor, dmg * 0.65); a.armor -= s; dmg -= s; } a.hp -= dmg; a.regen = 7; a.combat = 6; hurtK = Math.min(1, hurtK + dmg / 40); SND.sfx('hurt'); if (a.hp <= 0) downed(); return; }
  if (src && src.fac === 'ally' && !foe(src, a)) return; a.hp -= dmg; a.hurtT = 4; a.alert = 12; a.flinch = 0.12;
  if (src && !(mine(a.fac) && byYou)) { a.target = src; a.seen.copy(src.pos); }
  if (src && src.you) {
    mark(a.hp <= 0); SND.sfx(a.hp <= 0 ? 'ko' : head ? 'head' : 'hit'); number(at, dmg, head);
    if (a.fac === 'civ') { a.panic = 9; a.from = player.pos.clone(); if (!a.wronged) { a.wronged = true; honor(-4); crime(1, 'You hurt a bystander'); } }
    if (a.fac === 'guard') { a.angry = 40; if (!a.wronged) { a.wronged = true; crime(1, 'You attacked the City Guard'); } }
    if (gang(a.fac) && !E.war[a.fac]) declare(a.fac, 'You attacked ' + X.RIVALS[a.fac].name);
  }
  if (a.hp <= 0) knock(a, src);
}
function knock(a, src) {
  a.down = 0.001; a.fall = src ? Math.atan2(a.pos.x - src.pos.x, a.pos.z - src.pos.z) : 0; const byYou = src && mine(src.fac);
  if (byYou) { E.stats.ko++; if (a.fac === 'civ' && src.you) { honor(-8); crime(1); } if (a.fac === 'guard' && src.you) { honor(-5); crime(1); } if (a.fac === 'thug') honor(3); if (a.raider) honor(1); if (gang(a.fac) || a.fac === 'thug') drop(a.pos, 'cash', Math.round(rnd(18, 45))); if (Math.random() < 0.38 && a.weapon !== 'fists') drop(a.pos.clone().add(V(0.7, 0, 0.3)), 'ammo', a.weapon); }
  if (a.fac === 'ally' && a.guardOf) a.guardOf.guards = Math.max(0, a.guardOf.guards - 1); if (a.crew) say('One of your crew is down.', 'bad'); if (a.boss) bossDown(a);
}
function honor(n) { E.honor = X.clampHonor(E.honor + n); }
function crime(n, why) { if (G.wanted < 5) G.wanted = Math.min(5, G.wanted + n); G.calm = 0; for (const a of actors) if (a.fac === 'guard') a.angry = 40; if (why) say(why + '. The Guard is after you.', 'bad'); }
function declare(who, why) { if (E.war[who] || E.out[who]) return; E.war[who] = true; G.raidT = Math.min(G.raidT, 55); banner('War with the ' + X.RIVALS[who].name, why || 'Their blocks are yours to take. They will come for yours.'); SND.sfx('alarm'); }
const DROP = { cash: [new THREE.BoxGeometry(0.42, 0.14, 0.24), new THREE.MeshStandardMaterial({ color: '#6cc46a', emissive: '#2f7a30', emissiveIntensity: 0.7 })], ammo: [new THREE.BoxGeometry(0.36, 0.26, 0.26), new THREE.MeshStandardMaterial({ color: '#b58a3c', emissive: '#6a4a10', emissiveIntensity: 0.7 })] };
function drop(p, kind, v) { const m = new THREE.Mesh(...DROP[kind]); m.position.set(p.x, 0.5, p.z); scene.add(m); drops.push({ m, kind, v, t: 40 }); }
let hurtK = 0;
function downed() {
  const p = player; p.down = 0.001; p.hp = 0; leaveCar(); const jailed = G.wanted > 0, fee = Math.round(E.money.you * (jailed ? 0.12 : 0.08)); banner(jailed ? 'Locked up' : 'You went down', jailed ? `The Guard fines you ${money(fee)}` : `The clinic bill is ${money(fee)}`); SND.sfx('bad');
  setTimeout(() => { E.money.you -= Math.min(E.money.you, fee); jail(jailed); }, 3000);
}
function jail(locked) { const p = player, s = city.spots[locked ? 'guard' : 'clinic']; p.pos.set(s[0], 0, s[1]); p.hp = 100; p.down = 0; p.vy = 0; p.b.root.rotation.set(0, 0, 0); G.wanted = 0; for (const a of [...actors]) { a.target = null; a.angry = 0; if (a.fac === 'guard' && a.pos.distanceTo(p.pos) < 25) remove(a); } save(); }

// ---------- cars ----------
function addCar(x, z, yaw, color, kind = 0, driver = null) { const c = { mesh: makeCar(color, kind), pos: V(x, 0, z), yaw, v: 0, hp: 260, driver, wreck: 0, kind }; c.mesh.position.copy(c.pos); c.mesh.rotation.y = yaw; scene.add(c.mesh); cars.push(c); return c; }
function hurtCar(c, dmg, src) { if (c.wreck) return; c.hp -= dmg; if (c.driver === 'npc') { c.panic = 8; if (src && src.you && !c.wronged) { c.wronged = true; honor(-2); crime(1, 'You shot at a driver'); } } if (c.hp <= 0) { c.wreck = 25; if (player.car === c) { leaveCar(); hurt(player, 45, null); } c.driver = null; c.mesh.material = c.mesh.material.clone(); c.mesh.material.color.set('#2b2624'); explode(c.pos.clone().setY(1), 7, 110, src || player); } }
function enterCar(c) { if (c.driver === 'npc') { honor(-5); crime(1, 'You took a car'); } c.driver = 'you'; player.car = c; player.aim = false; SND.sfx('click'); say('W and S to drive, A and D to steer. Press E to get out.', '', 'drive'); }
function leaveCar() { const c = player.car; if (!c) return; player.car = null; c.driver = null; SND.motor(null); const s = V(Math.cos(c.yaw), 0, -Math.sin(c.yaw)); player.pos.copy(c.pos).addScaledVector(s, -1.8); player.pos.y = 0; if (!city.clear(player.pos.x, player.pos.z, 0.3)) player.pos.copy(c.pos).addScaledVector(s, 1.8); city.push(player.pos, 0.36); player.pos.y = 0; }
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
function traffic(c, dt) {
  if (!c.node) { c.node = [clamp(Math.round(c.pos.x / PITCH + 3), 0, 6), clamp(Math.round(c.pos.z / PITCH + 3), 0, 6)]; c.d = 0; nextNode(c); }
  const [dx, dz] = DIRS[c.d], tx = (c.node[0] - 3) * PITCH - dz * 2.9, tz = (c.node[1] - 3) * PITCH + dx * 2.9, x = tx - c.pos.x, z = tz - c.pos.z; if (Math.hypot(x, z) < 6 || x * dx + z * dz < 0) nextNode(c);
  const want = Math.atan2(-x, -z), turn = ((want - c.yaw + 9.4248) % 6.2832) - 3.1416; let top = c.panic > 0 ? 19 : 10.5; const f = V(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); if (Math.abs(turn) > 0.4) top *= 0.5;
  const blocked = o => { const ax = o.x - c.pos.x, az = o.z - c.pos.z, s = ax * f.x + az * f.z; return s > 1 && s < 9 && Math.abs(ax * f.z - az * f.x) < 1.9; }; if (!(c.panic > 0) && ((!player.car && blocked(player.pos)) || actors.some(a => !a.down && blocked(a.pos)) || cars.some(o => o !== c && blocked(o.pos)))) { top = 0; c.stuck = (c.stuck || 0) + dt; if (c.stuck > 6) { top = 5; } } else c.stuck = 0;
  c.v += clamp(top - c.v, -22 * dt, 7 * dt); c.yaw += clamp(turn, -2.1 * dt, 2.1 * dt) * Math.min(1, c.v / 3); if (c.panic > 0) c.panic -= dt;
}
function nextNode(c) { const back = (c.d + 2) % 4, opts = [0, 1, 2, 3].filter(d => { const a = c.node[0] + DIRS[d][0], b = c.node[1] + DIRS[d][1]; return d !== back && a >= 0 && b >= 0 && a <= 6 && b <= 6; }); c.d = pick(opts); c.node = [c.node[0] + DIRS[c.d][0], c.node[1] + DIRS[c.d][1]]; }
function moveCar(c, dt) {
  if (c.wreck > 0) { c.wreck -= dt; if (Math.random() < 0.5) FX.burst(c.pos.clone().setY(1.2), 1, Math.random() < 0.5 ? '#ff8a30' : '#3c3a38', 0.8, 3, 1.2); if (c.wreck <= 0) { scene.remove(c.mesh); cars.splice(cars.indexOf(c), 1); } return; }
  if (c.driver === 'npc') traffic(c, dt); else if (c.driver === 'you') { const f = input.f, s = input.s; c.v += f * (f * c.v < 0 ? 26 : 13) * dt; c.v *= Math.exp(-dt * (input.jump ? 2.6 : f ? 0.42 : 0.9)); c.v = clamp(c.v, -9, 29); c.yaw -= s * clamp(c.v / 7, -1, 1) * (input.jump ? 2.5 : 1.75) / (1 + Math.abs(c.v) * 0.02) * dt; SND.motor(c.v); player.pos.copy(c.pos); } else c.v *= Math.exp(-dt * 2.5);
  if (Math.abs(c.v) < 0.02) { c.mesh.position.copy(c.pos); c.mesh.rotation.y = c.yaw; return; }
  const f = V(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); c.pos.addScaledVector(f, c.v * dt); let hit = false;
  if (c.driver !== 'npc') { for (const e of [1.3, -1.3]) { const q = c.pos.clone().addScaledVector(f, e), before = q.clone(); if (city.push(q, 1)) { hit = true; const dx = q.x - before.x, dz = q.z - before.z; c.pos.x += dx; c.pos.z += dz; c.yaw += (dx * -f.z + dz * f.x) * -0.12 * Math.sign(e); } } if (hit) { const hard = Math.abs(c.v); if (hard > 7) { SND.sfx('crash', hard / 20); hurtCar(c, hard * 1.6, null); G.shake = Math.max(G.shake, hard / 50); FX.burst(c.pos.clone().addScaledVector(f, 2).setY(0.8), 8, '#ffd080', 4, 2, 0.4); } c.v *= Math.exp(-dt * 9) * (hard > 7 ? 0.45 : 1); } }
  for (const o of cars) { if (o === c) continue; const dx = c.pos.x - o.pos.x, dz = c.pos.z - o.pos.z, d = Math.hypot(dx, dz); if (d < 2.7 && d > 0.01) { const k = (2.7 - d) / d; if (o.driver !== 'npc' || c.driver === 'you') { o.pos.x -= dx * k * 0.6; o.pos.z -= dz * k * 0.6; } c.pos.x += dx * k * 0.4; c.pos.z += dz * k * 0.4; if (Math.abs(c.v) > 8) { SND.sfx('crash', 0.5); hurtCar(o, Math.abs(c.v) * 1.5, c.driver === 'you' ? player : null); } c.v *= 0.7; } }
  if (Math.abs(c.v) > 4) for (const a of everyone()) { if (a.down || (a.you && a.car)) continue; const dx = a.pos.x - c.pos.x, dz = a.pos.z - c.pos.z, s = dx * f.x + dz * f.z; if (Math.abs(s) < 2.5 && Math.abs(dx * f.z - dz * f.x) < 1.25 && a.pos.y < 1.2 && !(a.bump > 0)) { a.bump = 0.7; hurt(a, Math.abs(c.v) * 6.5, c.driver === 'you' ? player : null, false, a.pos.clone().setY(1.3)); a.pos.addScaledVector(f, Math.sign(c.v) * 1.6); a.vy = 4; city.push(a.pos, 0.36, a.pos.y); } }
  c.mesh.position.copy(c.pos); c.mesh.rotation.y = c.yaw;
}

// ---------- how everyone else thinks ----------
const REACH = { shotgun: 9, smg: 15, pistol: 17, rifle: 26, sniper: 45, launcher: 24, fists: 1.6 }, tmp = { x: 0, z: 0 };
function think(a) {
  if (a.fac === 'civ' || a.leaving) return; const t = a.target; if (t && (t.down || t.gone || !foe(a, t))) a.target = null;
  let best = null, bd = a.fac === 'ally' ? 38 : 34; for (const b of everyone()) { if (b === a || b.down || !foe(a, b)) continue; const d = a.pos.distanceTo(b.pos) * (b.you ? 0.95 : 1); if (d < bd && (d < 7 || a.target || Math.cos(Math.atan2(-(b.pos.x - a.pos.x), -(b.pos.z - a.pos.z)) - a.yaw) > -0.2) && sees(a, b, 46)) { bd = d; best = b; } }
  if (best) { if (!a.target) a.react = best.you ? rnd(0.7, 1.5) : rnd(0.35, 0.8); a.target = best; a.seen.copy(best.pos); a.lost = 0; } else if (a.target && !sees(a, a.target, 60)) a.lost = (a.lost || 0) + 0.3; if (a.lost > (a.raider ? 4 : 9)) { a.target = null; a.lost = 0; }
}
function go(a, x, z, sp, dt) { city.steer(city.field(x, z), a.pos, tmp); a.dir.x += (tmp.x - a.dir.x) * Math.min(1, dt * 7); a.dir.z += (tmp.z - a.dir.z) * Math.min(1, dt * 7); a.want = sp; a.face = Math.atan2(-a.dir.x, -a.dir.z); }
function civ(a, dt) {
  if (a.held) { a.want = 0; return; } if (a.panic > 0) { a.panic -= dt; const x = a.pos.x - a.from.x, z = a.pos.z - a.from.z, m = Math.hypot(x, z) || 1; a.dir.x += (x / m + Math.sin(a.pos.z) * 0.4 - a.dir.x) * dt * 5; a.dir.z += (z / m + Math.cos(a.pos.x) * 0.4 - a.dir.z) * dt * 5; a.want = 5.8; a.face = Math.atan2(-a.dir.x, -a.dir.z); if (a.panic <= 0) a.way = null; return; }
  if (!a.way) { const c = clamp(Math.round(a.pos.x / PITCH + 2.5), 0, 5), r = clamp(Math.round(a.pos.z / PITCH + 2.5), 0, 5); a.blk = [r, c]; a.k = Math.floor(rnd(4)); a.turn = pick([1, 3]); a.way = true; }
  const [x0, z0] = blockCenter(...a.blk), K = [[-14.4, -14.4], [14.4, -14.4], [14.4, 14.4], [-14.4, 14.4]][a.k], x = x0 + K[0] - a.pos.x, z = z0 + K[1] - a.pos.z, m = Math.hypot(x, z) || 0.01;
  if (m < 1.2) { if (Math.random() < 0.3) { const r = a.blk[0] + Math.sign(K[1]) * (Math.random() < 0.5 ? 1 : 0), c = a.blk[1] + (r === a.blk[0] ? Math.sign(K[0]) : 0); if (r >= 0 && c >= 0 && r < 6 && c < 6) { const same = r === a.blk[0]; a.blk = [r, c]; a.k = same ? [1, 0, 3, 2][a.k] : [3, 2, 1, 0][a.k]; return; } } a.k = (a.k + a.turn) % 4; if (Math.random() < 0.15) a.rest = rnd(2, 6); }
  if (a.rest > 0) { a.rest -= dt; a.want = 0; return; } a.dir.x += (x / m - a.dir.x) * dt * 4; a.dir.z += (z / m - a.dir.z) * dt * 4; a.want = 1.55 + (a.max % 7) * 0.03; a.face = Math.atan2(-a.dir.x, -a.dir.z);
}
function act(a, dt) {
  a.want = 0; a.aimed = false; const w = WEAPONS[a.weapon], t = a.target;
  if (a.fac === 'civ') civ(a, dt); else if (a.leaving) { go(a, a.leaving[0], a.leaving[1], 5.6, dt); if (a.pos.distanceTo(player.pos) > 60) a.gone2 = true; }
  else if (t) {
    const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 0.01, reach = REACH[a.weapon]; a.visT = (a.visT || 0) - dt; if (a.visT <= 0) { a.visT = 0.22; a.vis = sees(a, t, 70); if (a.vis) a.seen.copy(t.pos); }
    if (a.vis && d < reach * 1.25) {
      a.face = Math.atan2(-dx, -dz); a.aimed = true; a.pitch = Math.atan2(t.pos.y + 1.1 - (a.pos.y + 1.4), d); a.sideT = (a.sideT || 0) - dt; if (a.sideT <= 0) { a.sideT = rnd(0.8, 2.4); a.side = pick([-1, 0, 1, a.side]); }
      const back = d < reach * 0.42 ? -0.8 : d > reach * 0.85 ? 0.7 : 0; if (w.melee) { a.dir.x = dx / d; a.dir.z = dz / d; a.want = d > 1.3 ? 5 : 0; } else { a.dir.x = -dz / d * a.side + dx / d * back; a.dir.z = dx / d * a.side + dz / d * back; a.want = a.side || back ? 2.7 : 0; }
      if (a.react > 0) a.react -= dt; else if (a.fireT <= 0 && !(a.flinch > 0)) fireAt(a, t, w, d);
    } else { go(a, a.seen.x, a.seen.z, 5, dt); if (!a.vis && a.pos.distanceTo(a.seen) < 3) { a.target = null; } }
  } else if (a.crew) { const d = a.pos.distanceTo(player.pos); if (d > 45 && player.car) { const s = nearSpot(player.pos, 8, 16); if (s) a.pos.copy(s); } else if (d > 5 + a.slot * 1.4) go(a, player.pos.x, player.pos.z, d > 12 ? 7.2 : 5, dt); }
  else if (a.home) { const d = Math.hypot(a.home.x - a.pos.x, a.home.z - a.pos.z); if (d > (a.raider ? 3.2 : a.home.r)) go(a, a.home.x, a.home.z, a.raider ? 4.8 : 2.2, dt); else if (!a.raider) { a.rest = (a.rest || 0) - dt; if (a.rest < -4) a.rest = rnd(2, 5); if (a.rest < 0) { a.dir.x = Math.sin(a.side * 2 + G.time * 0.1); a.dir.z = Math.cos(a.side * 2 + G.time * 0.1); a.want = 1; a.face = Math.atan2(-a.dir.x, -a.dir.z); } } }
  else if (a.fac === 'guard') { if (G.wanted && a.angry > 0) go(a, player.pos.x, player.pos.z, 4.6, dt); else civ(a, dt); }
}
// The more people shooting at you, the less each one hits, so a crowd is dangerous but not instant.
const shooters = me => Math.min(6, actors.reduce((n, a) => n + (a !== me && a.target === player && a.vis && !a.down ? 1 : 0), 0));
function fireAt(a, t, w, d) {
  if (w.melee) { if (d < 1.9) { a.fireT = 0.9; a.punch = 1; hurt(t, 9, a, false, t.pos.clone().setY(1.2)); SND.sfx('punch'); } return; }
  if (a.burst <= 0) a.burst = w.semi ? 1 + Math.floor(rnd(2)) : 3 + Math.floor(rnd(4)); a.burst--; a.fireT = a.burst > 0 ? Math.max(w.rate, w.semi ? 0.32 : 0.1) : rnd(0.9, 1.9) * (a.boss ? 0.6 : 1); a.alert = Math.max(a.alert, 6);
  const from = muzzle(a), to = t.pos.clone().setY(t.pos.y + 1.05), o = a.pos.clone().setY(a.pos.y + 1.45 * a.size), dir = to.sub(o).normalize(), miss = (a.boss ? 0.032 : a.fac === 'ally' ? 0.042 : 0.055) + (t.speed || 0) * 0.007 + (t.you ? 0.022 + 0.012 * shooters(a) : 0) + (t.you && t.car ? 0.03 : 0);
  FX.flash(from, 0.9); SND.shot(a.weapon, a.pos.distanceTo(player.pos)); noise(a); if (t.you && t.car) { if (Math.random() < 0.5) hurtCar(t.car, w.dmg * 0.7, a); FX.tracer(from, t.pos.clone().setY(1)); return; }
  for (let k = 0; k < (w.pellets ? 5 : 1); k++) shootRay(a, o, spreadBy(dir.clone(), miss + (w.pellets ? 0.05 : 0)), w, from, 0.42);
}
const barGeo = new THREE.PlaneGeometry(1, 0.09), barMats = { foe: new THREE.MeshBasicMaterial({ color: '#ff4d5e', toneMapped: false }), ally: new THREE.MeshBasicMaterial({ color: '#35e0b0', toneMapped: false }) };
function updateActor(a, dt) {
  const b = a.b; if (a.down) { a.down += dt; const k = Math.min(1, a.down * 3.2); b.root.rotation.set(-Math.PI / 2 * k * k, a.yaw, 0, 'YXZ'); b.root.position.set(a.pos.x, a.pos.y + 0.18 * k, a.pos.z); if (a.bar) a.bar.visible = false; if (a.pos.y > 0) a.pos.y = Math.max(0, a.pos.y - 6 * dt); if (a.down > 7) { b.root.position.y -= (a.down - 7) * 0.4; if (a.down > 9) remove(a); } return; }
  for (const k of ['fireT', 'alert', 'angry', 'flinch', 'bump', 'hurtT']) if (a[k] > 0) a[k] -= dt; const far = a.pos.distanceTo(player.pos); a.thinkT -= dt; if (a.thinkT <= 0) { a.thinkT = 0.3; think(a); }
  act(a, dt); if (a.gone2) return remove(a);
  a.speed += (a.want - a.speed) * Math.min(1, dt * 8); const m = Math.hypot(a.dir.x, a.dir.z) || 1, ox = a.pos.x, oz = a.pos.z; a.pos.x += a.dir.x / m * a.speed * dt; a.pos.z += a.dir.z / m * a.speed * dt;
  if (far < 60) for (const o of actors) if (o !== a && !o.down) { const x = a.pos.x - o.pos.x, z = a.pos.z - o.pos.z, d = x * x + z * z; if (d < 0.5 && d > 1e-5) { const q = Math.sqrt(d); a.pos.x += x / q * (0.7 - q) * 0.4; a.pos.z += z / q * (0.7 - q) * 0.4; } }
  if (city.push(a.pos, 0.36, a.pos.y) && a.speed > 1 && Math.hypot(a.pos.x - ox, a.pos.z - oz) < a.speed * dt * 0.3) { a.stuck = (a.stuck || 0) + dt; if (a.stuck > 1) { a.stuck = 0; a.side = -a.side; if (a.fac === 'civ') { a.k = (a.k + a.turn) % 4; if (a.panic > 0) a.from.set(a.pos.x + rnd(-3, 3), 0, a.pos.z + rnd(-3, 3)); } } }
  if (a.vy || a.pos.y > 0) { a.vy -= 20 * dt; a.pos.y += a.vy * dt; const f = city.floor(a.pos, a.pos.y); if (a.pos.y <= f) { a.pos.y = f; a.vy = 0; } }
  if (a.face !== undefined) { const t = ((a.face - a.yaw + 9.4248) % 6.2832 + 6.2832) % 6.2832 - 3.1416; a.yaw += t * Math.min(1, dt * 9); } a.punch = Math.max(0, (a.punch || 0) - dt * 4);
  b.root.visible = far < 130; b.root.position.copy(a.pos); b.root.rotation.set(0, a.yaw, 0); if (far < 90) { pose(b, { speed: a.speed, aim: a.aimed || a.held, pitch: a.held ? 1.1 : a.pitch, t: G.time, punch: a.punch, air: a.pos.y > 0.3 }, dt); }
  if (a.hurtT > 0 || a.boss) { if (!a.bar) { a.bar = new THREE.Mesh(barGeo, mine(a.fac) ? barMats.ally : barMats.foe); scene.add(a.bar); } a.bar.visible = far < 50; a.bar.position.set(a.pos.x, a.pos.y + 2.2 * a.size, a.pos.z); a.bar.quaternion.copy(camera.quaternion); a.bar.scale.set(Math.max(0.01, a.hp / a.max) * (a.boss ? 1.8 : 0.8), a.boss ? 1.6 : 1, 1); } else if (a.bar) a.bar.visible = false;
}
function nearSpot(p, a, b, hidden) { for (let k = 0; k < 24; k++) { const an = rnd(6.3), r = rnd(a, b), x = p.x + Math.cos(an) * r, z = p.z + Math.sin(an) * r; if (Math.abs(x) > HALF - 2 || Math.abs(z) > HALF - 2 || !city.clear(x, z)) continue; if (hidden) { const f = look(); if ((x - p.x) * f.x + (z - p.z) * f.z > 0 && r < 55) continue; } return V(x, 0, z); } return null; }

// ---------- keeping the city busy ----------
let popT = 0;
function populate(dt) {
  popT -= dt; if (popT > 0) return; popT = 0.7; const max = touch ? 12 : 20; let civs = 0, guards = 0;
  for (const a of [...actors]) { if (a.crew || a.raider || a.event || a.keep) continue; const d = a.pos.distanceTo(player.pos); if (d > 115) { remove(a); continue; } if (a.fac === 'civ') civs++; if (a.fac === 'guard' && !a.down) guards++; }
  for (let k = 0; k < 3 && civs < max; k++, civs++) { const s = nearSpot(player.pos, 30, 80, true); if (s) { const [bx, bz] = blockCenter(clamp(Math.round(s.z / PITCH + 2.5), 0, 5), clamp(Math.round(s.x / PITCH + 2.5), 0, 5)); s.x = bx + clamp(s.x - bx, -14.4, 14.4); s.z = bz + (Math.random() < 0.5 ? -14.4 : 14.4); if (city.clear(s.x, s.z, 0.4)) spawn('civ', s.x, s.z); } }
  const need = G.wanted ? 2 + G.wanted * 2 : 3; if (guards < need) { const s = nearSpot(player.pos, G.wanted ? 28 : 35, G.wanted ? 48 : 75, true); if (s) { const a = spawn('guard', s.x, s.z, { weapon: G.wanted > 3 ? 'rifle' : G.wanted > 1 ? 'smg' : 'pistol' }); if (G.wanted) a.angry = 40; } }
  for (const P of city.props) { // blocks and headquarters fill up as you get near
    const d = Math.hypot(P.X - player.pos.x, P.Z - player.pos.z), who = P.p.owner; P.men = (P.men || []).filter(a => !a.gone && !a.down); if (d > 105) P.filled = null; if (!who || d > 105) continue; const n = who === 'you' ? P.p.guards : 2 + P.p.level + (P.p.d > 3 ? 1 : 0); if (P.men.some(a => a.fac !== (who === 'you' ? 'ally' : who))) P.men.forEach(remove); if (who !== 'you' && G.time < (P.clear || 0)) continue;
    if (P.filled === who && who !== 'you') { if (d > 90 && P.men.length < n) P.filled = null; continue; } while (P.men.length < n) { const s = nearSpot({ x: P.x, z: P.z }, 2, 7); if (!s) break; P.men.push(spawn(who === 'you' ? 'ally' : who, s.x, s.z, { hp: who === 'you' ? 190 : 75, weapon: who === 'you' ? 'rifle' : pick(P.p.d > 3 ? ['smg', 'rifle', 'shotgun'] : ['pistol', 'pistol', 'smg', 'shotgun']), home: { x: P.x, z: P.z, r: 7 }, guardOf: who === 'you' ? P.p : null })); } P.filled = who;
  }
  for (const who of ['fang', 'claw']) { if (E.out[who]) continue; const [x, z] = city.spots[who], H = HQ[who], d = Math.hypot(x - player.pos.x, z - player.pos.z); H.men = H.men.filter(a => !a.gone && !a.down); if (d > 100) { H.full = false; continue; } if (H.full) continue; H.full = true; for (let k = H.men.length; k < 7; k++) { const s = nearSpot({ x, z }, 2, 11); if (s) H.men.push(spawn(who, s.x, s.z, { weapon: pick(['smg', 'rifle', 'shotgun', 'pistol']), home: { x, z, r: 9 }, hp: 95 })); } if (!H.men.some(a => a.boss)) H.men.push(spawn(who, x, z, { boss: true, hp: who === 'fang' ? 900 : 1300, weapon: who === 'fang' ? 'shotgun' : 'rifle', kind: who === 'fang' ? 'wolf' : 'lynx', home: { x, z, r: 4 } })); }
  while (cars.filter(c => c.driver === 'npc').length < (touch ? 5 : 9)) { const k = Math.floor(rnd(7)), z = (Math.floor(rnd(6)) - 2.5) * PITCH, x = (k - 3) * PITCH; if (Math.hypot(x - player.pos.x, z - player.pos.z) < 45) { if (Math.random() < 0.02) break; continue; } const c = addCar(x + 2.9, z, 0, pick(['#8e3a34', '#38597a', '#c9c4b6', '#4d5a4a', '#b98a35', '#2f3236', '#7a6a8a']), pick([0, 0, 1]), 'npc'); c.node = [k, clamp(Math.floor(z / PITCH + 3), 0, 6)]; c.d = 0; }
}
const HQ = { fang: { men: [] }, claw: { men: [] } };
for (const [x, z, y] of city.carSpots) addCar(x, z, y, pick(['#c0392b', '#d9a520', '#e6e2d8']), pick([0, 1]));

// ---------- raids, muggings and capturing ----------
function startRaid() {
  const who = ['fang', 'claw'].filter(w => E.war[w] && !E.out[w]); if (!who.length) return; const w = pick(who), p = X.raidTarget(E); if (!p) return; const P = city.props[p.id], n = Math.min(7, 3 + Math.floor(X.owned(E, 'you').length / 3) + (G.mission > 7 ? 1 : 0)), men = [];
  const at = nearSpot({ x: P.x, z: P.z }, 32, 46) || nearSpot({ x: P.x, z: P.z }, 20, 50); if (!at) return; for (let k = 0; k < n; k++) { const s = nearSpot(at, 0, 5) || at; men.push(spawn(w, s.x, s.z, { raider: true, weapon: pick(['pistol', 'smg', 'smg', 'shotgun', 'rifle']), home: { x: P.x, z: P.z, r: 3 } })); }
  if (P.p.guards && !(P.men || []).some(a => !a.down && !a.gone)) { P.men = []; for (let k = 0; k < P.p.guards; k++) { const s = nearSpot({ x: P.x, z: P.z }, 1, 5); if (s) P.men.push(spawn('ally', s.x, s.z, { weapon: 'rifle', hp: 190, home: { x: P.x, z: P.z, r: 7 }, guardOf: P.p, keep: true })); } }
  G.raid = { P, men, hold: 0, t: 0, who: w }; banner(p.name + ' is under attack', `${X.RIVALS[w].name} are on their way. Get there and hold it.`); SND.sfx('alarm');
}
function updateRaid(dt) {
  const R = G.raid; if (!R) { if ((E.war.fang || E.war.claw) && X.owned(E, 'you').length) { G.raidT -= dt; if (G.raidT <= 0) { G.raidT = rnd(100, 150); startRaid(); } } return; } R.t += dt; const alive = R.men.filter(a => !a.down && !a.gone);
  if (R.P.p.owner !== 'you') return endRaid(R, alive); if (!alive.length || R.t > 150) { E.stats.defended++; honor(4); const pay = 120 + X.rentOf(E, R.P.p) * 2; E.money.you += pay; banner('Block defended', `${R.P.p.name} is safe. Its tenants paid you ${money(pay)}.`); SND.sfx('buy'); return endRaid(R, alive); }
  const near = alive.filter(a => a.pos.distanceTo(V(R.P.x, 0, R.P.z)) < 9).length, def = everyone().some(a => mine(a.fac) && !a.down && Math.hypot(a.pos.x - R.P.x, a.pos.z - R.P.z) < 15); if (near && !def) R.hold += dt; else R.hold = Math.max(0, R.hold - dt * 0.5);
  if (R.hold > 16) { X.capture(E, R.P.p.id, R.who); R.P.filled = null; banner('You lost ' + R.P.p.name, `${X.RIVALS[R.who].name} hold it now. Take it back.`); SND.sfx('bad'); endRaid(R, alive); }
}
function endRaid(R, alive) { for (const a of alive) { a.raider = false; a.home = null; a.leaving = city.spots[R.who + 'Gate']; } G.raid = null; save(); }
function updateEvent(dt) {
  const ev = G.event; if (!ev) { G.eventT -= dt; if (G.eventT > 0 || G.wanted || G.raid || player.car) return; G.eventT = rnd(60, 100); const s = nearSpot(player.pos, 30, 50); if (!s) return; const v = spawn('civ', s.x, s.z, { held: true, event: true }), men = []; for (let k = 0; k < 2 + (E.stats.ko > 15 ? 1 : 0); k++) { const q = nearSpot(s, 1.5, 3) || s; men.push(spawn('thug', q.x, q.z, { event: true, weapon: k ? 'pistol' : 'fists', home: { x: s.x, z: s.z, r: 2.4 } })); } G.event = { v, men, t: 0 }; say('Someone is being mugged nearby.', 'bad'); return; }
  ev.t += dt; const alive = ev.men.filter(a => !a.down && !a.gone), done = () => { ev.v.held = false; ev.v.event = false; for (const a of alive) { a.event = false; a.leaving = [0, HALF - 5]; } G.event = null; };
  if (ev.v.down || ev.v.gone) return done(); if (!alive.length) { E.stats.helped++; honor(10); E.money.you += 80; say('You saved them. They press $80 into your hand.', 'good'); SND.sfx('cash'); ev.v.wave = 3; return done(); } if (ev.t > 90 || ev.v.pos.distanceTo(player.pos) > 110) done();
}
function updateCapture(dt) {
  const p = player.pos; let on = null; for (const P of city.props) if (gang(P.p.owner) && E.war[P.p.owner] && Math.hypot(P.x - p.x, P.z - p.z) < 5) on = P; const box = $('cap'); if (!on || player.down) { G.cap = Math.max(0, G.cap - dt * 2); box.hidden = true; return; }
  const left = actors.filter(a => a.fac === on.p.owner && !a.down && Math.hypot(a.pos.x - on.x, a.pos.z - on.z) < 20).length; box.hidden = false; if (left) { box.firstElementChild.textContent = left === 1 ? '1 defender left' : left + ' defenders left'; box.querySelector('i').style.width = '0'; G.cap = 0; return; }
  G.cap += dt * (E.honor < -24 ? 1.5 : 1); box.firstElementChild.textContent = 'Taking ' + on.p.name; box.querySelector('i').style.width = Math.min(100, G.cap / 5 * 100) + '%';
  if (G.cap >= 5) { G.cap = 0; const from = X.capture(E, on.p.id, 'you'); on.clear = 0; banner(on.p.name + ' is yours', X.ownsSet(E, 'you', on.p.d) ? `You own all of ${X.DISTRICTS[on.p.d].name}. Rent doubles.` : `Taken from the ${X.RIVALS[from].name}. Hire guards before they come back.`); SND.sfx('buy'); G.raidT = Math.min(G.raidT, 60); save(); }
}
function bossDown(a) { const who = a.fac, loot = X.bankrupt(E, who), all = E.out.fang && E.out.claw; honor(12); for (const o of actors) if (o.fac === who && !o.down) o.leaving = [0, -HALF + 5]; for (const P of city.props) P.filled = null; if (G.raid && G.raid.who === who) { G.raid = null; } SND.sfx('win'); banner(`${X.RIVALS[who].boss} is beaten`, `The ${X.RIVALS[who].name} are finished. You take ${money(loot)}, and their blocks are up for sale.`); if (all) setTimeout(victory, 4500); }

// ---------- objectives ----------
const nearProp = f => city.props.filter(f).sort((a, b) => a.p.price - b.p.price || 0)[0], spot = n => () => ({ x: city.spots[n][0], z: city.spots[n][1] });
const MISSIONS = [
  { t: 'Walk through GO in the plaza and collect $200.', at: spot('go'), ok: () => G.goDay > 0 },
  { t: 'Buy your first block. Rustyard is cheapest: stand in the white ring and press E.', at: () => nearProp(P => !P.p.owner), ok: () => X.owned(E, 'you').length > 0, pay: 100 },
  { t: 'Visit the Armoury and buy a bigger gun, armour or a hired hand.', at: spot('armoury'), ok: () => Object.keys(player.guns).length > 2 || player.armor > 0 || actors.some(a => a.crew), pay: 100 },
  { t: 'Watch for a mugging and step in. Or don’t, and shake people down yourself.', at: () => G.event && G.event.v.pos, ok: () => E.stats.helped > 0 || E.honor < -20 && G.side === 'bad' || G.shaken > 0 },
  { t: 'Own three blocks. Buy them, or take them by force.', at: () => nearProp(P => !P.p.owner), ok: () => X.owned(E, 'you').length >= 3, pay: 200, then: () => { declare('fang', 'Vex says you are getting too big. The Iron Fangs are coming.'); G.raidT = 12; } },
  { t: 'Hold off an Iron Fangs raid.', at: () => G.raid && G.raid.P, ok: () => E.stats.defended > 0, pay: 200 },
  { t: 'Hit back. Clear a red Fang block, then stand in its ring.', at: () => nearProp(P => P.p.owner === 'fang') || spot('fang')(), ok: () => E.stats.captured > 0 || E.out.fang, pay: 250 },
  { t: 'Own every block in one district. Rent doubles and you can build higher.', at: () => null, ok: () => X.DISTRICTS.some((_, d) => X.ownsSet(E, 'you', d)), pay: 400 },
  { t: 'Storm the Iron Fangs headquarters and beat Vex. Bring armour and a crew.', at: spot('fang'), ok: () => E.out.fang, pay: 500 },
  { t: 'Only the Gilded Claw is left. Beat Mirelle in her headquarters.', at: spot('claw'), ok: () => E.out.claw, pay: 500 },
];
function updateMission() { const m = MISSIONS[G.mission]; if (!m || !m.ok()) return; G.mission++; if (m.pay) { E.money.you += m.pay; say(`Objective done: +${money(m.pay)}`, 'cash'); } SND.sfx('cash'); m.then?.(); save(); }
function victory() { G.mode = 'panel'; unlock(); const good = E.honor >= 0; panel({ title: good ? 'Protector of Ironvale' : 'Kingpin of Ironvale', sub: good ? 'Both gangs are gone, and people leave their doors unlocked again.' : 'Both gangs are gone. There is only one name left to be afraid of, and it is yours.', color: COLORS.you, rows: [['Days', E.day], ['Blocks owned', X.owned(E, 'you').length + ' of 24'], ['Rent collected', money(E.stats.rent)], ['Blocks captured', E.stats.captured], ['Raids beaten', E.stats.defended], ['People rescued', E.stats.helped]], acts: [{ label: 'Keep playing', main: true, fn: closePanel }, { label: 'Start a new game', fn: restart }] }); }

// ---------- money and moving about ----------
function chance() {
  const c = pick(X.CHANCE); let extra = ''; if (c.cash) { E.money.you = Math.max(0, E.money.you + c.cash); extra = (c.cash > 0 ? '+' : '−') + money(Math.abs(c.cash)); } if (c.ammo) for (const k in player.guns) if (WEAPONS[k].mag) player.guns[k].ammo += WEAPONS[k].mag * 2; if (c.armor) player.armor = 100; if (c.crew) hireCrew(c.crew);
  if (c.build) { const p = X.owned(E, 'you').find(q => q.level < X.MAX_LEVEL); if (p) { p.level++; extra = p.name + ' goes up a level'; } else { E.money.you += 150; extra = 'You own nothing to build, so take $150'; } } banner('Chance', c.t + (extra ? ' ' + extra : '')); SND.sfx(c.cash < 0 || c.jail ? 'bad' : 'buy'); if (c.jail) setTimeout(() => { if (G.mode !== 'title') { leaveCar(); jail(true); } }, 1800);
}
const crateMat = new THREE.MeshStandardMaterial({ color: '#7a5cff', emissive: '#6a4cff', emissiveIntensity: 0.9, roughness: 0.3 }); for (const [x, z] of city.parks) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), crateMat); m.position.set(x, 1.1, z); scene.add(m); crates.push({ m, x, z, t: 0 }); }
function hireCrew(n = 1) { const have = actors.filter(a => a.crew && !a.down).length; for (let k = 0; k < n && have + k < 3; k++) { const s = nearSpot(player.pos, 1.5, 4) || player.pos; spawn('ally', s.x, s.z, { crew: true, slot: have + k, weapon: pick(['smg', 'rifle', 'shotgun']), hp: 140 }); } }
function doPayday() { const inc = X.payday(E); G.payT = 75; for (const n of inc) { if (n.kind === 'rent' && n.sum) { say(`Rent day: +${money(n.sum)}`, 'cash'); SND.sfx('cash'); } if (n.kind === 'bought') say(`${X.RIVALS[n.who].name} bought ${n.p.name}.`); if (n.kind === 'built') say(`${X.RIVALS[n.who].name} built up ${n.p.name}.`); } save(); }
function updateTown(dt) {
  G.payT -= dt; if (G.payT <= 0) doPayday(); const p = player.pos; for (const c of crates) { c.t -= dt; c.m.visible = c.t <= 0; c.m.rotation.y = G.time * 1.5; c.m.position.y = 1.1 + Math.sin(G.time * 2 + c.x) * 0.15; if (c.t <= 0 && Math.hypot(p.x - c.x, p.z - c.z) < 1.6 && !player.down) { c.t = 110; FX.burst(c.m.position, 24, '#a08cff', 4, 3); chance(); } }
  const go = city.spots.go; if (G.goDay < E.day && Math.hypot(p.x - go[0], p.z - go[1]) < 2 && !player.down) { G.goDay = E.day; E.money.you += X.GO_PAY; say('You pass GO: +$200', 'cash'); SND.sfx('cash'); }
  for (const P of city.props) { const d = Math.max(Math.abs(p.x - P.X), Math.abs(p.z - P.Z)), key = P.p.id; if (d < 13 && !player.car && !player.down) { if (gang(P.p.owner) && !E.war[P.p.owner] && G.paidRent[key] !== E.day) { G.paidRent[key] = E.day; const r = X.payRent(E, P.p); if (r.paid) { say(`Rent to ${X.RIVALS[P.p.owner].name} at ${P.p.name}: −${money(r.paid)}`, 'bad'); SND.sfx('dry'); } if (r.short) declare(P.p.owner, 'You could not pay your rent. They take that personally.'); } } city.refresh(P, COLORS); }
  for (const d of [...drops]) { d.t -= dt; d.m.rotation.y += dt * 2; const near = Math.hypot(d.m.position.x - p.x, d.m.position.z - p.z) < 1.5 && !player.down; if (near) { if (d.kind === 'cash') { E.money.you += d.v; say('+' + money(d.v), 'cash'); SND.sfx('cash'); } else { const g = player.guns[d.v] || player.guns.pistol, n = WEAPONS[player.guns[d.v] ? d.v : 'pistol'].mag; g.ammo += n; say(`+${n} rounds`); SND.sfx('click'); } } if (near || d.t <= 0) { scene.remove(d.m); drops.splice(drops.indexOf(d), 1); } }
  if (G.wanted) { G.calm += dt; if (actors.some(a => a.fac === 'guard' && !a.down && a.target === player && a.vis)) G.calm = Math.min(G.calm, 6); if (G.calm > 18) { G.calm = 6; G.wanted--; if (!G.wanted) { say('The Guard has lost interest in you.', 'good'); for (const a of actors) a.angry = 0; } } }
}
function save() { if (G.mode === 'title') return; store.set({ E, G: { hour: G.hour, mission: G.mission, hero: G.hero, side: G.side, goDay: G.goDay, shaken: G.shaken || 0, fp: G.fp }, P: { guns: player.guns, weapon: player.weapon, armor: player.armor, nades: player.nades, x: player.pos.x, z: player.pos.z } }); }

// ---------- what E does ----------
function reachable() {
  if (player.down) return null; if (player.car) return { label: 'Get out', fn: leaveCar }; const p = player.pos;
  if (G.event && G.event.v.pos.distanceTo(p) < 2.6 && !G.event.v.down) return { label: 'Take the victim’s money yourself', fn: () => { const v = G.event.v; E.money.you += G.side === 'bad' ? 240 : 120; honor(-12); G.shaken = (G.shaken || 0) + 1; say(`+${money(G.side === 'bad' ? 240 : 120)}. That was low.`, 'cash'); for (const a of G.event.men) a.leaving = [0, HALF - 5]; v.held = false; v.panic = 9; v.from = p.clone(); G.event = null; } };
  const c = cars.find(c => !c.wreck && c.pos.distanceTo(p) < 3.2); if (c) return { label: c.driver === 'npc' ? 'Take this car' : 'Drive', fn: () => enterCar(c) };
  const r = city.rings.find(r => r.type !== 'go' && Math.hypot(r.x - p.x, r.z - p.z) < 2.6); if (r) return { label: r.type === 'property' ? r.prop.name : r.name, fn: () => (r.type === 'property' ? deed(r.prop) : shop(r.type)) };
  const v = player.weapon !== 'fists' && actors.find(a => a.fac === 'civ' && !a.down && !a.robbed && a.pos.distanceTo(p) < 2.2); if (v) return { label: 'Shake down', quiet: true, fn: () => { v.robbed = true; v.panic = 10; v.from = p.clone(); const n = Math.round(rnd(25, 70) * (G.side === 'bad' ? 2 : 1)); E.money.you += n; honor(-5); G.shaken = (G.shaken || 0) + 1; say('+' + money(n), 'cash'); if (actors.some(a => a.fac === 'guard' && !a.down && a.pos.distanceTo(p) < 35) || Math.random() < 0.25) crime(1, 'Someone called it in'); } }; return null;
}
const cost = (label, n, fn, o = {}) => ({ label, cost: n, disabled: E.money.you < n || o.off, note: o.note, main: o.main, fn: () => { if (E.money.you < n) return; E.money.you -= n; SND.sfx('buy'); fn(); } });
function deed(p) {
  const own = p.owner, set = E.props.filter(q => q.d === p.d), acts = [], re = () => { save(); deed(p); };
  if (!own) { const c = X.buyPrice(E, p); acts.push({ label: 'Buy this block', cost: c, main: true, disabled: E.money.you < c, fn: () => { X.buy(E, p.id); SND.sfx('buy'); say(`${p.name} is yours.`, 'good'); re(); } }); }
  else if (own === 'you') { const why = X.canUpgrade(E, p.id); acts.push({ label: 'Build one level', cost: X.upgradeCost(p), disabled: !!why, note: why && why !== 'Not enough cash' ? why : `Rent becomes ${money(X.rentOf({ ...E, props: E.props.map(q => (q === p ? { ...p, level: p.level + 1 } : q)) }, { ...p, level: Math.min(4, p.level + 1) }))}`, main: true, fn: () => { X.upgrade(E, p.id); SND.sfx('buy'); re(); } }, cost('Hire a guard for it', 120, () => { p.guards++; re(); }, { off: p.guards >= 3, note: `${p.guards} of 3 on duty` }), { label: 'Sell to the bank', gain: X.sellValue(p), fn: () => { X.sell(E, p.id); SND.sfx('cash'); re(); } }); }
  else if (!E.war[own]) acts.push({ label: `Declare war on the ${X.RIVALS[own].name}`, note: 'Then clear the defenders and hold this ring for five seconds.', main: true, fn: () => { closePanel(); declare(own); } }, { label: 'Offer to buy it', cost: Math.round(p.price * 2.2 * (1 + p.level * 0.4)), disabled: E.money.you < Math.round(p.price * 2.2 * (1 + p.level * 0.4)), fn: () => { const c = Math.round(p.price * 2.2 * (1 + p.level * 0.4)); E.money.you -= c; E.money[own] += c; p.owner = 'you'; p.guards = 0; SND.sfx('buy'); city.props[p.id].filled = null; re(); } }); else acts.push({ label: 'Take it by force', note: 'Clear the defenders, then stand in the ring.', disabled: true });
  panel({ title: p.name, sub: X.DISTRICTS[p.d].name, color: X.DISTRICTS[p.d].color, rows: [['Owner', own === 'you' ? 'You' : own ? X.RIVALS[own].name : 'Nobody'], ['Price', money(p.price)], ['Rent each day', money(X.rentOf(E, p))], ['Built', p.level + ' of ' + X.MAX_LEVEL], ['Yours in this district', `${set.filter(q => q.owner === 'you').length} of 4`]], acts });
}
function shop(type) {
  const re = () => { save(); shop(type); }, gun = k => { const w = WEAPONS[k], cut = type === 'market' && E.honor < -24 ? 0.75 : 1; return player.guns[k] ? cost(`${w.name} ammo`, w.ammoCost, () => { player.guns[k].ammo += w.mag * (k === 'launcher' ? 2 : 3); re(); }, { note: `${player.guns[k].ammo} rounds spare` }) : cost(w.name, Math.round(w.price * cut), () => { player.guns[k] = { mag: w.mag, ammo: w.mag * (k === 'launcher' ? 2 : 3) }; swap(k); re(); }, { note: `${w.pellets ? w.dmg + ' × ' + w.pellets : w.dmg} damage` }); };
  const crew = actors.filter(a => a.crew && !a.down).length, armour = cost('Body armour', 150, () => { player.armor = 100; re(); }, { off: player.armor >= 100 }), nades = cost('Two grenades', 90, () => { player.nades += 2; re(); }, { note: `You carry ${player.nades}` });
  const S = {
    armoury: { title: 'Armoury', sub: 'Everything legal, more or less.', color: '#ff7a3c', acts: () => [...['smg', 'shotgun', 'rifle', 'sniper', 'pistol'].map(gun), armour, nades, cost('Hire a hand for your crew', 220, () => { hireCrew(); re(); }, { off: crew >= 3, note: `${crew} of 3 with you` })] },
    market: { title: 'The Back Door', sub: E.honor < -24 ? 'A friend of the house pays a quarter less.' : 'No receipts.', color: '#c86bff', acts: () => [...['launcher', 'rifle', 'smg'].map(gun), nades, armour, cost('Pay someone to lose your file', 160 * Math.max(1, G.wanted), () => { G.wanted = 0; for (const a of actors) a.angry = 0; re(); }, { off: !G.wanted, note: 'Clears your wanted level' })] },
    clinic: { title: 'Clinic', sub: 'They ask very few questions.', color: '#58d6a0', acts: () => [cost('Patch me up', 40, () => { player.hp = 100; re(); }, { off: player.hp >= 100, main: true }), cost('Pay for a stranger’s treatment', 150, () => { honor(8); say('Word gets around. Honour up.', 'good'); re(); }, { off: E.honor >= 100 })] },
    guard: { title: 'City Guard', sub: 'Captain Orla runs a tidy desk.', color: '#6fb7ff', acts: () => [cost('Pay your fine', 220 * Math.max(1, G.wanted), () => { G.wanted = 0; for (const a of actors) a.angry = 0; re(); }, { off: !G.wanted }), cost('Donate to the Guard', 250, () => { honor(12); re(); }, { off: E.honor >= 100 }), cost('Ask for an escort', 120, () => { hireCrew(); re(); }, { off: E.honor < 25 || crew >= 3, note: E.honor < 25 ? 'Needs the Protector rank' : `${crew} of 3 with you` })] },
    garage: { title: 'Garage', sub: 'Delivered to the forecourt.', color: '#ffd24a', acts: () => [['Saloon', 260, 0, '#38597a'], ['Van', 340, 1, '#c9c4b6']].map(([n, c, k, col]) => cost(n, c, () => { const s = city.carSpots.find(q => !cars.some(o => Math.hypot(o.pos.x - q[0], o.pos.z - q[1]) < 2.5)) || city.carSpots[0]; addCar(s[0], s[1], s[2], col, k); say('Your car is outside.', 'good'); closePanel(); })) },
  }[type]; panel({ ...S, acts: S.acts() });
}

// ---------- panels ----------
let open = null;
function panel(o) {
  open = o; G.mode = 'panel'; unlock(); const el = $('panel'); el.hidden = false; const keep = el.querySelector('.box')?.scrollTop || 0;
  el.innerHTML = `<div class="box" style="--c:${o.color}"><h2>${esc(o.title)}</h2><p class="sub">${esc(o.sub || '')}</p>${o.rows ? `<dl>${o.rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>` : `<p class="note">You have ${money(E.money.you)}</p>`}<div class="acts">${o.acts.map((a, k) => `<button data-k="${k}" class="${a.main ? 'main' : ''}" ${a.disabled ? 'disabled' : ''}><span>${touch ? '' : k + 1 + '. '}${esc(a.label)}${a.note ? `<small>${esc(a.note)}</small>` : ''}</span>${a.cost !== undefined ? `<em>${money(a.cost)}</em>` : a.gain ? `<em>+${money(a.gain)}</em>` : ''}</button>`).join('')}${o.fixed ? '' : '<button data-close>Close</button>'}</div></div>`; const box = el.querySelector('.box'); box.scrollTop = keep; (el.querySelector('button:not(:disabled)') || el).focus?.({ preventScroll: true });
}
function closePanel() { if (open && open.fixed) return; open = null; $('panel').hidden = true; $('panel').innerHTML = ''; G.mode = 'play'; lock(); }
$('panel').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) { if (e.target === $('panel')) closePanel(); return; } if (b.dataset.close !== undefined) return closePanel(); if (b.dataset.k !== undefined && open) return open.acts[b.dataset.k]?.fn(); if (b.dataset.do) DO[b.dataset.do]?.(); });
const DO = { resume: closePanel, view: () => { G.fp = !G.fp; closePanel(); }, sound: () => { G.mute = !G.mute; SND.setSound(!G.mute); showMap(); }, save: () => { save(); say('Saved.', 'good'); closePanel(); }, title: () => { save(); location.reload(); }, fang: () => truce('fang'), claw: () => truce('claw'), warfang: () => { closePanel(); declare('fang'); }, warclaw: () => { closePanel(); declare('claw'); } };
function truce(w) { const c = X.trucePrice(E, w); if (E.money.you < c) return; E.money.you -= c; E.money[w] += c; E.war[w] = false; G.raidT = 90; if (G.raid && G.raid.who === w) endRaid(G.raid, G.raid.men.filter(a => !a.down && !a.gone)); for (const a of actors) if (a.fac === w) a.target = null; say(`Truce with the ${X.RIVALS[w].name}.`, 'good'); showMap(); }
function restart() { G.mode = 'title'; store.clear(); location.reload(); }
const blocks = w => { const n = X.owned(E, w).length; return n + (n === 1 ? ' block' : ' blocks'); };
function showMap() {
  open = { map: true, acts: [] }; G.mode = 'panel'; unlock(); const el = $('panel'); el.hidden = false; const who = o => (o === 'you' ? COLORS.you : o ? COLORS[o] : '#8b8d90');
  const rival = w => E.out[w] ? '' : E.war[w] ? `<button data-do="${w}" ${E.money.you < X.trucePrice(E, w) ? 'disabled' : ''}>Truce with ${X.RIVALS[w].name} (${money(X.trucePrice(E, w))})</button>` : `<button data-do="war${w}">War on ${X.RIVALS[w].name}</button>`;
  el.innerHTML = `<div class="box wide" style="--c:${COLORS.you}"><h2>Ironvale, day ${E.day}</h2><p class="sub">You ${money(E.money.you)} · ${blocks('you')}${['fang', 'claw'].map(w => ` &nbsp; <span style="color:${COLORS[w]}">${X.RIVALS[w].name}</span> ${E.out[w] ? 'finished' : `${money(E.money[w])} · ${blocks(w)}${E.war[w] ? ' · at war' : ''}`}`).join('')}</p><div class="map"><canvas id="big" width="900" height="900"></canvas><div class="dist">${X.DISTRICTS.map((D, d) => `<div style="--c:${D.color}"><h3>${D.name}</h3>${E.props.filter(p => p.d === d).map(p => `<p><span style="color:${who(p.owner)}">${esc(p.name)}</span><span>${p.owner ? money(X.rentOf(E, p)) : money(X.buyPrice(E, p))}</span></p>`).join('')}</div>`).join('')}</div></div><p class="note" style="margin-top:12px">Coloured names are owned and show their rent. Grey names are for sale and show their price.</p><div class="row"><button data-do="resume" style="background:var(--you);color:#06281f">Back to the game</button><button data-do="view">${G.fp ? 'Third-person view' : 'First-person view'}</button><button data-do="sound">Sound ${G.mute ? 'off' : 'on'}</button>${rival('fang')}${rival('claw')}<button data-do="title">Save and quit</button></div></div>`;
  drawMap($('big').getContext('2d'), 900, 0, 0, HALF + 10, true); el.querySelector('button').focus({ preventScroll: true });
}

// ---------- maps ----------
function drawMap(g, size, cx, cz, r, names) {
  const s = size / (r * 2), at = (x, z) => [(x - cx) * s + size / 2, (z - cz) * s + size / 2]; g.fillStyle = '#1f4654'; g.fillRect(0, 0, size, size); let [a, b] = at(-HALF - 7, -HALF - 7); g.fillStyle = '#3c4046'; g.fillRect(a, b, (HALF * 2 + 14) * s, (HALF * 2 + 14) * s);
  X.CITY.forEach((row, i) => [...row].forEach((ch, c) => { const [x, z] = blockCenter(i, c), [u, v] = at(x - 15.6, z - 15.6), w = 31.2 * s; if (u > size || v > size || u + w < 0 || v + w < 0) return; const p = E.props.find(q => q.r === i && q.c === c); g.fillStyle = p ? '#6d706f' : ch === 'X' ? '#52703a' : ch === 'P' ? '#a59e8c' : ch === 'F' ? '#57252b' : ch === 'C' ? '#5f4d1f' : '#4e565e'; g.fillRect(u, v, w, w);
    if (p) { if (p.owner) { g.globalAlpha = 0.62; g.fillStyle = COLORS[p.owner]; g.fillRect(u, v, w, w); g.globalAlpha = 1; } g.fillStyle = X.DISTRICTS[p.d].color; g.fillRect(u, v, w, w * 0.17); }
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = { A: 'Armoury', M: 'Clinic', B: 'Back Door', G: 'Guard', K: 'Garage', F: 'Fang HQ', C: 'Claw HQ', P: 'GO', X: 'Park' }; if (names) { g.font = `700 ${size * 0.021}px "Barlow Condensed",sans-serif`; const t = p ? p.name : L[ch], k = t.lastIndexOf(' '); if (g.measureText(t).width > w * 0.94 && k > 0) { g.fillText(t.slice(0, k), u + w / 2, v + w * 0.45); g.fillText(t.slice(k + 1), u + w / 2, v + w * 0.66); } else g.fillText(t, u + w / 2, v + w * 0.55); } else if (!p && ch !== 'X') { g.font = `800 ${w * 0.4}px "Barlow Condensed",sans-serif`; g.fillText({ P: 'GO', F: '!', C: '!', M: '+', G: 'G', K: 'K', B: 'B', A: 'A' }[ch], u + w / 2, v + w / 2); } }));
  const dot = (p, c, r2) => { const [x, y] = at(p.x, p.z); g.fillStyle = c; g.beginPath(); g.arc(x, y, r2, 0, 7); g.fill(); }; for (const a2 of actors) if (!a2.down && (a2.fac !== 'civ' || a2.held)) dot(a2.pos, a2.fac === 'ally' ? COLORS.you : a2.fac === 'guard' ? '#7db8ff' : a2.held ? '#fff' : foe(player, a2) ? '#ff2f45' : '#c9a08a', size * 0.012); for (const c of crates) if (c.t <= 0) dot({ x: c.x, z: c.z - (names ? 9 : 0) }, '#a08cff', size * 0.014);
  const goal = MISSIONS[G.mission]?.at?.(); for (const [p, c] of [[goal, '#ffffff'], [G.raid && G.raid.P, '#ff4d5e']]) if (p) { let [x, y] = at(p.x, p.z); const e = size * 0.05; x = clamp(x, e, size - e); y = clamp(y, e, size - e); g.save(); g.translate(x, y); g.rotate(0.785); g.fillStyle = c; g.strokeStyle = '#000'; g.lineWidth = size * 0.007; const q = size * 0.03; g.fillRect(-q / 2, -q / 2, q, q); g.strokeRect(-q / 2, -q / 2, q, q); g.restore(); }
  { const [x, y] = at(player.pos.x, player.pos.z), q = size * (names ? 0.018 : 0.042); g.save(); g.translate(x, y); g.rotate(-(player.car ? player.car.yaw : player.yaw)); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = q * 0.18; g.beginPath(); g.moveTo(0, -q); g.lineTo(q * 0.7, q * 0.8); g.lineTo(0, q * 0.4); g.lineTo(-q * 0.7, q * 0.8); g.closePath(); g.stroke(); g.fill(); g.restore(); }
}

// ---------- words on screen ----------
const told = new Set();
function say(t, cls = '', onceKey) { if (onceKey) { if (told.has(onceKey)) return; told.add(onceKey); } const p = document.createElement('p'); p.textContent = t; p.className = cls; const f = $('feed'); f.append(p); while (f.children.length > 5) f.firstChild.remove(); setTimeout(() => p.remove(), 5200); }
let bannerT = 0; function banner(a, b) { const el = $('banner'); el.firstElementChild.textContent = a; el.lastElementChild.textContent = b || ''; el.classList.add('on'); bannerT = 4.6; }
let markT = 0; function mark(ko) { markT = 0.16; $('hitmark').className = ko ? 'ko' : ''; }
const proj = V(); function project(x, y, z) { proj.set(x, y, z).project(camera); return { x: (proj.x + 1) / 2 * innerWidth, y: (1 - proj.y) / 2 * innerHeight, on: proj.z < 1 }; }
function number(p, n, head) { const s = project(p.x, p.y + 0.4, p.z); if (!s.on) return; const e = document.createElement('span'); e.textContent = Math.round(n); if (head) e.className = 'h'; e.style.left = s.x + rnd(-14, 14) + 'px'; e.style.top = s.y + 'px'; $('dmg').append(e); setTimeout(() => e.remove(), 700); }
let hudT = 0, using = null; const last = {}; const put = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).innerHTML = v; } };
function hud(dt) {
  const p = player; if (bannerT > 0 && (bannerT -= dt) <= 0) $('banner').classList.remove('on'); markT = Math.max(0, markT - dt); $('hitmark').style.opacity = markT > 0 ? 1 : 0; hurtK = Math.max(0, hurtK - dt * 1.3); $('hurt').style.opacity = Math.max(hurtK, p.hp < 30 && !p.down ? 0.35 + Math.sin(G.time * 5) * 0.12 : 0);
  const w = WEAPONS[p.weapon], scoped = p.aim && w.zoom && !p.car; $('scope').hidden = !scoped; const cr = $('cross'); cr.style.display = scoped || p.car || p.down ? 'none' : ''; cr.style.setProperty('--g', 4 + (w.spread || 0.01) * 330 * (p.aim ? 0.45 : 1) + p.speed * 0.9 + kick * 9 + 'px');
  marks(); hudT -= dt; if (hudT > 0) return; hudT = 0.1; const o = camera.position.clone(), d = look(), t = city.ray(o, d, 90), h = p.car ? null : rayActors(o.addScaledVector(d, G.fp ? 0 : 3.4), d, t, p); cr.className = h && foe(p, h.a) ? 'foe' : '';
  put('cash', money(E.money.you)); put('income', `${money(X.owned(E, 'you').reduce((n, q) => n + X.rentOf(E, q), 0))} rent in ${Math.ceil(G.payT)}s`); put('wanted', G.wanted ? `<b>${'★'.repeat(G.wanted)}</b>${'★'.repeat(5 - G.wanted)}` : ''); $('honor').firstElementChild.textContent = X.rankOf(E.honor); $('honor').querySelector('i').style.left = (E.honor + 100) / 2 + '%';
  const hp = document.querySelector('.hp'); hp.classList.toggle('low', p.hp < 35); hp.firstElementChild.style.width = Math.max(0, p.hp) + '%'; hp.lastElementChild.textContent = Math.max(0, Math.ceil(p.hp)); document.querySelector('.ar i').style.width = p.armor + '%'; const crew = actors.filter(a => a.crew && !a.down).length; put('crew', crew ? `Crew: ${crew}` : '');
  const g = p.guns[p.weapon]; $('ammo').firstElementChild.textContent = p.car ? Math.round(Math.abs(p.car.v) * 3.6) : w.melee ? '' : g.mag; $('ammo').lastElementChild.textContent = p.car ? 'km/h' : w.melee ? '' : g.ammo; put('gun', p.car ? `Car ${Math.max(0, Math.round(p.car.hp / 2.6))}%` : p.reloadT > 0 ? 'Reloading' : w.name); put('nade', p.nades ? `Grenades: ${p.nades}` : ''); put('slots', ORDER.map((k, n) => `<i class="${p.guns[k] ? 'has' : ''} ${p.weapon === k ? 'on' : ''}">${n + 1}</i>`).join(''));
  const c = clamp(Math.floor(p.pos.x / PITCH + 3), 0, 5), r = clamp(Math.floor(p.pos.z / PITCH + 3), 0, 5), ch = X.CITY[r][c]; put('place', ch >= '0' && ch <= '5' ? X.DISTRICTS[ch].name : { F: 'Fang headquarters', C: 'Claw headquarters', G: 'City Guard', P: 'The Plaza', A: 'Armoury', B: 'The Back Door', M: 'Clinic', K: 'Garage', X: 'Park' }[ch]); const hh = Math.floor(G.hour); put('clock', `Day ${E.day}, ${(hh + 11) % 12 + 1}:${String(Math.floor(G.hour % 1 * 6) * 10).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`);
  const m = MISSIONS[G.mission]; $('goal').hidden = !m; if (m) $('goal').lastElementChild.textContent = m.t; using = reachable(); const pr = $('prompt'); pr.hidden = !using || (using.quiet && p.combat > 0) || !!p.car; if (using && !pr.hidden) pr.innerHTML = `<kbd>${touch ? 'Use' : 'E'}</kbd>${esc(using.label)}`;
  drawMap($('mini').getContext('2d'), 320, p.pos.x, p.pos.z, 52, false);
}
const markEls = {}; function marks() { const goal = MISSIONS[G.mission]?.at?.(), L = { goal: goal && [goal, 'var(--bone)', ''], raid: G.raid && [G.raid.P, 'var(--fang)', 'Defend'], event: G.event && [G.event.v.pos, '#ffd24a', 'Mugging'] }; for (const k of ['goal', 'raid', 'event']) { let e = markEls[k]; if (!e) { e = markEls[k] = document.createElement('span'); $('marks').append(e); } const v = L[k]; if (!v || G.mode !== 'play') { e.style.display = 'none'; continue; } const d = Math.hypot(v[0].x - player.pos.x, v[0].z - player.pos.z), s = project(v[0].x, 3, v[0].z); let { x, y } = s; if (!s.on) { x = innerWidth - x; y = innerHeight; } x = clamp(x, 40, innerWidth - 40); y = clamp(y, 90, innerHeight - 190); e.style.display = d < 4 ? 'none' : ''; e.style.setProperty('--c', v[1]); e.style.left = x + 'px'; e.style.top = y + 'px'; e.textContent = `${v[2]} ${Math.round(d)} m`.trim(); } }

// ---------- controls ----------
const input = { f: 0, s: 0, fire: false, run: false, jump: false, keys: new Set(), stick: null }; let locked = false, everLocked = false, edge = 0, noLock = false, mouse = null;
const look = () => V(-Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch), -Math.cos(player.yaw) * Math.cos(player.pitch));
function lock() { if (touch || noLock) return; try { const r = $('view').requestPointerLock(); if (r && r.catch) r.catch(lockFailed); } catch { lockFailed(); } }
function lockFailed() { if (everLocked) return; noLock = true; if (G.mode === 'play') say('Move the mouse to a side of the screen to keep turning.', '', 'edge'); }
 function unlock() { input.keys.clear(); input.fire = false; player.aim = false; if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockerror', lockFailed); document.addEventListener('pointerlockchange', () => { const now = !!document.pointerLockElement; if (locked && !now && G.mode === 'play') showMap(); locked = now; everLocked ||= now; });
function turn(dx, dy) { const z = player.aim ? (WEAPONS[player.weapon].zoom ? 0.25 : 0.6) : 1; player.yaw -= dx * 0.0023 * z; player.pitch = clamp(player.pitch - dy * 0.0021 * z, -1.35, 1.35); }
addEventListener('mousemove', e => { if (G.mode !== 'play' || touch) return; if (locked) return turn(e.movementX, e.movementY); if (mouse) turn((e.clientX - mouse[0]) * 1.6, (e.clientY - mouse[1]) * 1.6); mouse = [e.clientX, e.clientY]; const k = e.clientX / innerWidth; edge = k < 0.08 ? -1 : k > 0.92 ? 1 : 0; });
document.addEventListener('mouseleave', () => { mouse = null; edge = 0; });
$('view').addEventListener('mousedown', e => { if (G.mode !== 'play' || touch) return; SND.wake(); $('view').focus(); if (!locked && !noLock) { lock(); return; } if (e.button === 0) { input.fire = true; input.tap = true; } if (e.button === 2) player.aim = true; }); addEventListener('mouseup', e => { if (e.button === 0) input.fire = false; if (e.button === 2) player.aim = false; }); addEventListener('contextmenu', e => { if (G.mode !== 'title') e.preventDefault(); });
addEventListener('wheel', e => { if (G.mode === 'play') cycle(e.deltaY > 0 ? 1 : -1); }, { passive: true }); addEventListener('blur', () => { input.keys.clear(); input.fire = false; });
function use() { const u = reachable(); if (u) { SND.sfx('click'); u.fn(); } }
addEventListener('keydown', e => {
  if (G.mode === 'panel') { if (e.code === 'Escape' || e.code === 'KeyM' || e.code === 'KeyE') { e.preventDefault(); return closePanel(); } const n = +e.key; if (n > 0 && open && open.acts[n - 1] && !open.acts[n - 1].disabled) open.acts[n - 1].fn(); return; } if (G.mode !== 'play') return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); input.keys.add(e.code); if (e.repeat) return;
  const n = +e.key; if (n >= 1 && n <= ORDER.length) return swap(ORDER[n - 1]); switch (e.code) { case 'KeyR': return reload(); case 'KeyE': return use(); case 'KeyV': G.fp = !G.fp; return; case 'KeyG': return grenade(); case 'KeyM': case 'Tab': case 'Escape': case 'KeyP': return showMap(); case 'KeyF': { const w = player.weapon; if (w !== 'fists') { swap('fists'); player.fireT = 0; playerShoot(); setTimeout(() => swap(w), 420); } } }
}); addEventListener('keyup', e => input.keys.delete(e.code));
if (touch) {
  document.body.classList.add('touch'); const st = $('stick'), kn = st.firstElementChild; let id = null; const mv = e => { const r = st.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / 48, y = (e.clientY - r.top - r.height / 2) / 48, m = Math.max(1, Math.hypot(x, y)); input.stick = [x / m, -y / m]; input.run = Math.hypot(x, y) > 0.92; kn.style.transform = `translate(${x / m * 40}px,${y / m * 40}px)`; }, up = e => { if (e.pointerId !== id) return; id = null; input.stick = null; kn.style.transform = ''; };
  st.addEventListener('pointerdown', e => { id = e.pointerId; st.setPointerCapture(id); mv(e); }); st.addEventListener('pointermove', e => e.pointerId === id && mv(e)); st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  const drag = new Map(); const dn = e => { if (G.mode === 'play') { SND.wake(); drag.set(e.pointerId, [e.clientX, e.clientY]); } }, mm = e => { const q = drag.get(e.pointerId); if (!q) return; turn((e.clientX - q[0]) * 2.6, (e.clientY - q[1]) * 2.2); drag.set(e.pointerId, [e.clientX, e.clientY]); }, u2 = e => drag.delete(e.pointerId); const view2 = $('view'); view2.addEventListener('pointerdown', dn); view2.addEventListener('pointermove', mm); view2.addEventListener('pointerup', u2); view2.addEventListener('pointercancel', u2);
  for (const b of document.querySelectorAll('#touch button')) { const k = b.dataset.t; b.addEventListener('pointerdown', e => { e.preventDefault(); SND.wake(); if (G.mode !== 'play') return; if (k === 'fire') { input.fire = input.tap = true; b.setPointerCapture(e.pointerId); drag.set(e.pointerId, [e.clientX, e.clientY]); } if (k === 'aim') { player.aim = !player.aim; b.classList.toggle('on', player.aim); } if (k === 'jump') input.jumpTap = true; if (k === 'reload') reload(); if (k === 'swap') cycle(1); if (k === 'nade') grenade(); if (k === 'use') use(); if (k === 'view') G.fp = !G.fp; if (k === 'map' || k === 'pause') showMap(); }); if (k === 'fire') { b.addEventListener('pointermove', mm); for (const q of ['pointerup', 'pointercancel']) b.addEventListener(q, e => { input.fire = false; drag.delete(e.pointerId); }); } }
}
// a little help for thumbs: ease the aim onto someone close to the crosshair
function assist(dt) { if (!touch || player.car || !(player.aim || input.fire)) return; const o = player.pos; let best = null, ba = 0.16; for (const a of actors) { if (a.down || !foe(player, a)) continue; const dx = a.pos.x - o.x, dz = a.pos.z - o.z, d = Math.hypot(dx, dz); if (d > 45) continue; const t = ((Math.atan2(-dx, -dz) - player.yaw + 9.4248) % 6.2832 + 6.2832) % 6.2832 - 3.1416; if (Math.abs(t) < ba && sees(player, a, 45)) { ba = Math.abs(t); best = [t, Math.atan2(a.pos.y + 1.15 - camera.position.y, d) - player.pitch]; } } if (best) { player.yaw += best[0] * Math.min(1, dt * 5); player.pitch += best[1] * Math.min(1, dt * 5); } }

// ---------- you ----------
function movePlayer(dt) {
  const p = player, k = input.keys, b = p.b; for (const q of ['fireT', 'regen', 'combat']) p[q] = Math.max(0, p[q] - dt); p.punch = Math.max(0, p.punch - dt * 4); if (edge && !locked) p.yaw -= edge * dt * 1.7; if (p.reloadT > 0 && (p.reloadT -= dt) <= 0) { const g = p.guns[p.weapon], w = WEAPONS[p.weapon], n = Math.min(w.mag - g.mag, g.ammo); g.mag += n; g.ammo -= n; p.reloadT = 0; }
  const on = (...c) => c.some(x => k.has(x)); input.f = input.stick ? input.stick[1] : (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0); input.s = input.stick ? input.stick[0] : (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0); input.jump = on('Space') || input.jumpTap;
  if (p.down) { p.down += dt; const q = Math.min(1, p.down * 3); b.root.visible = true; b.root.rotation.set(-Math.PI / 2 * q, p.yaw, 0, 'YXZ'); b.root.position.set(p.pos.x, p.pos.y + 0.15 * q, p.pos.z); return; }
  if (p.car) { b.root.visible = false; p.speed = 0; input.jumpTap = false; const c = p.car; if (!(Math.abs(input.lookT || 0) > 0)) { const t = ((c.yaw - p.yaw + 9.4248) % 6.2832 + 6.2832) % 6.2832 - 3.1416; if (Math.abs(c.v) > 3) p.yaw += t * Math.min(1, dt * 2.6); } return; }
  const run = (k.has('ShiftLeft') || k.has('ShiftRight') || input.run) && input.f > 0.1 && !p.aim && !input.fire, m = Math.hypot(input.s, input.f), top = (run ? 8.2 : p.aim ? 2.9 : 5) * Math.min(1, m), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), mx = m ? (-sy * input.f + cy * input.s) / Math.max(1, m) : 0, mz = m ? (-cy * input.f - sy * input.s) / Math.max(1, m) : 0; p.vx = (p.vx || 0) + (mx * top - (p.vx || 0)) * Math.min(1, dt * (p.air ? 3 : 12)); p.vz = (p.vz || 0) + (mz * top - (p.vz || 0)) * Math.min(1, dt * (p.air ? 3 : 12));
  p.pos.x += p.vx * dt; p.pos.z += p.vz * dt; city.push(p.pos, 0.36, p.pos.y); for (const c of cars) { const dx = p.pos.x - c.pos.x, dz = p.pos.z - c.pos.z, s = Math.sin(c.yaw), q = Math.cos(c.yaw), lx = dx * q - dz * s, lz = dx * s + dz * q; if (Math.abs(lx) < 1.3 && Math.abs(lz) < 2.55 && p.pos.y < 1.3) { if (1.3 - Math.abs(lx) < 2.55 - Math.abs(lz)) { const e = Math.sign(lx) * 1.3 - lx; p.pos.x += e * q; p.pos.z -= e * s; } else { const e = Math.sign(lz) * 2.55 - lz; p.pos.x += e * s; p.pos.z += e * q; } } }
  p.speed = Math.hypot(p.vx, p.vz); const f = city.floor(p.pos, p.pos.y); if (input.jump && !p.air) { p.vy = 7.4; p.air = true; } input.jumpTap = false; p.vy -= 20 * dt; p.pos.y += p.vy * dt; if (p.pos.y <= f) { p.pos.y = f; p.vy = 0; p.air = false; } else if (p.pos.y > f + 0.05) p.air = true;
  if (p.regen <= 0 && p.hp < 60) p.hp = Math.min(60, p.hp + dt * 9); bob += dt * p.speed * 1.5; p.stepT = (p.stepT || 0) - dt * p.speed; if (p.stepT < 0 && !p.air) { p.stepT = 2.4; SND.sfx('step', run ? 1.6 : 1); }
  const w = WEAPONS[p.weapon]; if ((input.fire && !w.semi) || input.tap || (input.fire && w.semi && p.fireT <= 0 && touch)) playerShoot(); input.tap = false; kick *= Math.exp(-dt * 9);
  b.root.visible = !G.fp; b.root.position.copy(p.pos); const faceMove = !p.aim && !p.combat && !input.fire && p.speed > 0.6, want = faceMove ? Math.atan2(-p.vx, -p.vz) : p.yaw; b.yaw = (b.yaw ?? p.yaw) + (((want - (b.yaw ?? p.yaw) + 9.4248) % 6.2832 + 6.2832) % 6.2832 - 3.1416) * Math.min(1, dt * 13); b.root.rotation.set(0, b.yaw, 0); pose(b, { speed: p.speed, aim: (p.aim || p.combat > 0 || input.fire) && p.weapon !== 'fists', pitch: p.pitch, t: G.time, punch: p.punch, air: p.air }, dt);
}
const camAt = V(); function moveCamera(dt) {
  const p = player, w = WEAPONS[p.weapon], dir = look(), right = V(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), fov = p.car ? 72 : p.aim ? (w.zoom ? 70 / w.zoom : 50) : 68; const scoped = p.aim && w.zoom; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 14); camera.updateProjectionMatrix(); }
  const fp = (G.fp || scoped) && !p.down; view.visible = G.fp && !p.car && !scoped && !p.down && p.weapon !== 'fists'; if (scoped && !p.car) p.b.root.visible = false;
  if (p.car) { const c = p.car; if (G.fp) { const f = V(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); camAt.copy(c.pos).addScaledVector(f, 0.55).setY(c.kind === 1 ? 2.35 : 1.98); } else { const piv = c.pos.clone().setY(2.3), back = dir.clone().multiplyScalar(-1); back.y = Math.max(back.y, 0.12); back.normalize(); const d = Math.min(8, city.ray(piv, back, 8.4) - 0.3); camAt.copy(piv).addScaledVector(back, Math.max(1.5, d)); } }
  else if (fp) { camAt.copy(p.pos); camAt.y += 1.64 + Math.sin(bob * 2) * 0.022 * Math.min(1, p.speed / 4); }
  else { const piv = p.pos.clone(); piv.y += 1.62; const so = p.aim ? 0.5 : 0.62, r = Math.min(so, city.ray(piv, right, so + 0.3) - 0.25); piv.addScaledVector(right, Math.max(0, r)); const back = dir.clone().multiplyScalar(-1), full = p.aim ? 1.9 : 3.5; camAt.copy(piv).addScaledVector(back, Math.max(0.35, Math.min(full, city.ray(piv, back, full + 0.3) - 0.25))); camAt.y = Math.max(0.25, camAt.y); }
  camera.position.copy(camAt); if (G.shake > 0) { camera.position.add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(G.shake * 0.16)); G.shake = Math.max(0, G.shake - dt * 2.2); } camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
  if (view.visible) { const a = p.aim ? 1 : 0; view.k = (view.k || 0) + (a - (view.k || 0)) * Math.min(1, dt * 12); const q = view.k, r = p.reloadT > 0 ? Math.sin(p.reloadT / w.reload * Math.PI) : 0; view.position.set(0.2 * (1 - q) + Math.cos(bob) * 0.008, -0.2 + q * 0.065 + Math.abs(Math.sin(bob)) * 0.009 - r * 0.16, -0.42 + kick * 0.05); view.rotation.set(kick * 0.05 - r * 0.7, 0, r * 0.3); }
}
function moveShells(dt) { for (const s of [...shells]) { s.t -= dt; const step = s.v.length() * dt, d = s.v.clone().normalize(), wall = city.ray(s.m.position, d, step + 0.2), hit = s.kind === 'rocket' && (rayActors(s.m.position, d, step + 0.2, s.src) || rayCars(s.m.position, d, step + 0.2)); let boom = s.t <= 0; if (s.kind === 'rocket') { FX.burst(s.m.position, 2, '#d8d2c8', 0.6, 0.4, 0.5); if (hit || wall < step + 0.15) boom = true; else s.m.position.addScaledVector(s.v, dt); s.m.lookAt(s.m.position.clone().add(s.v)); s.m.rotateX(Math.PI / 2); } else { s.v.y -= 14 * dt; if (wall < step + 0.12) { const y = s.m.position.y; if (y < 0.35 || s.v.y < -3 && wall > 0) { s.v.y = Math.abs(s.v.y) * 0.4; s.v.x *= 0.6; s.v.z *= 0.6; } else { s.v.x *= -0.4; s.v.z *= -0.4; } } s.m.position.addScaledVector(s.v, dt); s.m.position.y = Math.max(0.12, s.m.position.y); } if (boom) { scene.remove(s.m); shells.splice(shells.indexOf(s), 1); explode(s.m.position.clone(), s.kind === 'rocket' ? 7 : 6.5, s.kind === 'rocket' ? 170 : 120, s.src); } } }

// ---------- running it all ----------
function step(dt) { G.time += dt; G.hour = (G.hour + dt / 25) % 24; movePlayer(dt); assist(dt); for (const c of [...cars]) moveCar(c, dt); for (const a of [...actors]) if (!a.gone) updateActor(a, dt); moveShells(dt); populate(dt); updateRaid(dt); updateEvent(dt); updateCapture(dt); updateTown(dt); updateMission(); }
let then = performance.now(), slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.max(0, (now - then) / 1000), dt = Math.min(0.05, raw); then = now; if (document.hidden) return;
  if (G.mode === 'play') { step(dt); moveCamera(dt); hud(dt); } else if (G.mode === 'title') { G.time += dt; const a = G.time * 0.035 + 0.7; camera.position.set(Math.cos(a) * 78, 34, Math.sin(a) * 78); camera.lookAt(0, 7, 0); if (camera.fov !== 55) { camera.fov = 55; camera.updateProjectionMatrix(); } for (const c of cars) moveCar(c, dt); popT -= dt; if (popT < 0) { popT = 1; if (cars.length < 12) { const k = Math.floor(rnd(7)), c = addCar((k - 3) * PITCH + 2.9, (Math.floor(rnd(6)) - 2.5) * PITCH, 0, pick(['#8e3a34', '#38597a', '#c9c4b6', '#b98a35']), 0, 'npc'); c.node = null; } } for (const P of city.props) city.refresh(P, COLORS); }
  FX.update(dt); city.update(dt, G.time); city.setTime(G.hour, G.mode === 'title' ? { x: 0, z: 0 } : player.pos); renderer.render(scene, camera);
  if (G.mode === 'play' && raw < 0.5) { frames++; slow += raw; if (slow > 2) { const f = frames / slow; if (f < 40 && pixel > 0.6) { pixel = Math.max(0.6, pixel * 0.82); renderer.setPixelRatio(pixel); resize(); } if (f < 28 && pixel <= 0.75 && city.sun.shadow.mapSize.x > 1024) { city.sun.shadow.mapSize.set(1024, 1024); city.sun.shadow.map?.dispose(); city.sun.shadow.map = null; } frames = slow = 0; } }
}

// ---------- title screen ----------
function portraits() { // photograph each animal with the game's own renderer
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20), key = new THREE.DirectionalLight('#fff1dc', 3.4); s.background = new THREE.Color('#2a3036'); key.position.set(-2, 3, -3); s.add(key, new THREE.HemisphereLight('#cfe0ff', '#5a4a3a', 1.6)); cam.position.set(-0.55, 1.75, -2.5); cam.lookAt(0, 1.62, 0); const old = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(220, 220, false); const out = {}; for (const k of HEROES) { const b = makeBody(k, CREW.you[1], CREW.you[2]); s.add(b.root); renderer.render(s, cam); out[k] = renderer.domElement.toDataURL('image/jpeg', 0.85); s.remove(b.root); } renderer.setPixelRatio(old); resize(); return out;
}
const old = store.get(); { const pics = portraits(); $('heroes').innerHTML = HEROES.map(k => `<button role="radio" data-hero="${k}" aria-checked="${k === G.hero}"><img alt="" src="${pics[k]}">${k[0].toUpperCase() + k.slice(1)}</button>`).join(''); }
const choose = (box, attr, set) => $(box).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; for (const o of $(box).children) o.setAttribute('aria-checked', o === b); set(b.dataset[attr]); }); choose('heroes', 'hero', setHero); choose('sides', 'side', s => { G.side = s; }); $('sides').firstElementChild.setAttribute('aria-checked', 'true'); $('sides').lastElementChild.setAttribute('aria-checked', 'false');
$('keys').textContent = touch ? 'Left stick to move, drag to look. Best held sideways.' : 'WASD move · mouse aim and fire · right mouse zoom · Shift run · Space jump · R reload · 1–7 guns · G grenade · E use · V first or third person · M map';
if (old) { $('resume').hidden = false; $('resume').textContent = `Continue day ${old.E.day}`; $('resume').className = 'main'; $('start').className = ''; }
function begin(s) {
  SND.wake(); for (const a of [...actors]) remove(a); if (s) { Object.assign(E, s.E); Object.assign(G, s.G); Object.assign(player, { guns: s.P.guns, armor: s.P.armor, nades: s.P.nades }); player.pos.set(s.P.x, 0, s.P.z); setHero(G.hero); player.weapon = ''; swap(s.P.weapon); city.props.forEach((P, k) => { P.p = E.props[k]; P.ring.prop = P.p; }); told.add('drive'); } else { Object.assign(E, X.newEconomy()); city.props.forEach((P, k) => { P.p = E.props[k]; P.ring.prop = P.p; }); E.honor = G.side === 'good' ? 25 : -25; }
  player.b.root.position.copy(player.pos); city.push(player.pos, 0.4); $('title').hidden = true; $('hud').hidden = false; $('touch').hidden = !touch; G.mode = 'play'; popT = 0; $('view').focus(); lock(); banner(s ? `Day ${E.day}` : 'Ironvale', s ? '' : 'Twenty-four blocks. Two gangs. One of you.'); }
$('start').addEventListener('click', () => begin(null)); $('resume').addEventListener('click', () => begin(old)); addEventListener('pagehide', save); setInterval(() => { if (G.mode === 'play') save(); }, 20000); addEventListener('visibilitychange', () => { if (document.hidden) save(); then = performance.now(); });
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); save(); });
window.__iron = { G, player, actors, cars, city, input, step, spawn, get E() { return E; }, X, foe, hurt, explode, declare, startRaid, deed, shop, showMap, closePanel, swap, begin, camera, renderer, enterCar, playerShoot, moveCamera, hud, reload, grenade };
requestAnimationFrame(frame);
