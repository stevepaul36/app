import test from 'node:test';
import assert from 'node:assert';
import { sunAt, lightAt, shadowHull, traceLoops, smoothLoop, noise, litShare, mistAt, hasMaterial } from '../public/js/realism.js';
import { SKIN } from '../public/js/cities.js';

test('shadows are long at dawn and dusk and short at midday, and always point away from the sunlit side', () => {
  const reach = h => sunAt(h).reach;
  assert.ok(reach(6) > reach(9) && reach(9) > reach(12.5) && reach(19.5) > reach(12.5));
  for (let h = 0; h < 24; h += 0.25) { const s = sunAt(h); assert.ok(Math.abs(Math.hypot(...s.dir) - 1) < 1e-9); assert.ok(s.dir[0] - s.dir[1] > 0, 'falls to the right of the screen at ' + h); assert.ok(s.alpha > 0 && s.alpha < 0.5); }
});
test('daylight runs smoothly from moonlight to white noon and never jumps, even over midnight', () => {
  assert.deepStrictEqual(lightAt(12), [255, 255, 255]);
  assert.deepStrictEqual(lightAt(0), lightAt(24));
  for (let h = 0; h < 24; h += 0.05) lightAt(h).forEach((v, k) => { assert.ok(v >= 60 && v <= 255); assert.ok(Math.abs(v - lightAt(h + 0.05)[k]) < 9); });
});
test('shadow outlines always wind the same way, so overlapping ones merge instead of cancelling', () => {
  for (const [dx, dy] of [[1, 0.2], [0.3, -1], [-1, 0.4], [0, 0]]) {
    const h = shadowHull(3, 4, 2, 3, dx, dy); let area = 0;
    h.forEach(([x, y], k) => { const [a, b] = h[(k + 1) % h.length]; area += x * b - a * y; });
    assert.ok(area / 2 >= 6 - 1e-9);
  }
});
test('coastlines trace closed loops, including lakes and corners that only touch', () => {
  const ring = new Set(['4,4', '5,4', '6,4', '4,5', '6,5', '4,6', '5,6', '6,6']), has = (i, j) => ring.has(i + ',' + j);
  const loops = traceLoops(has); assert.strictEqual(loops.length, 2);
  assert.strictEqual(loops.reduce((n, l) => n + l.length, 0), 16);
  const diag = traceLoops((i, j) => (i === 2 && j === 2) || (i === 3 && j === 3)); assert.strictEqual(diag.reduce((n, l) => n + l.length, 0), 8);
});
test('smoothing keeps the shore close to the tiles you can walk on', () => {
  const [loop] = traceLoops((i, j) => i >= 5 && i < 15 && j >= 5 && j < 15);
  for (const [x, y] of smoothLoop(loop, 9, 0.34)) { const out = Math.max(5 - x, x - 15, 5 - y, y - 15), edge = Math.min(Math.abs(x - 5), Math.abs(x - 15), Math.abs(y - 5), Math.abs(y - 15)); assert.ok(out < 0.4); assert.ok(edge < 0.8); }
});
test('textures repeat without a seam', () => { for (let k = 0; k < 40; k++) { const y = k * 0.37; assert.ok(Math.abs(noise(0.2, y, 8) - noise(8.2, y, 8)) < 1e-9); assert.ok(Math.abs(noise(y, 7.9999, 8) - noise(y, 0, 8)) < 1e-3); } });
test('windows are lit in the evening and dark at noon; mist only comes in the early morning or rain', () => {
  assert.strictEqual(litShare(12), 0); assert.ok(litShare(20) > litShare(0.5) && litShare(0.5) > litShare(3));
  assert.strictEqual(mistAt(13), 0); assert.ok(mistAt(6.5) > 0.4); assert.ok(mistAt(13, 1) > 0);
});
test('every road and plaza surface in every town has a texture', () => { for (const [name, id] of Object.entries(SKIN)) if (name !== 'AUTUMN') assert.ok(hasMaterial(id), name); for (const t of [3, 4, 7]) assert.ok(hasMaterial(t)); });
