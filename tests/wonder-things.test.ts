import assert from 'node:assert/strict';
import { test } from 'node:test';
import { THING } from '../web/src/street/block.ts';
import type { Solid } from '../web/src/street/mold.ts';
import { lifted, PROPS, WONDER_KINDS } from '../web/src/street/wonder-things.ts';

const NAMES = Object.keys(PROPS) as (keyof typeof PROPS)[];
const SPOT = { x: -500, y: 900, z: 780, turn: 1.2 };
const triangles = (s: Solid) => s.index.length / 3;
const span = (solids: Solid[], axis: number) => {
  const all = solids.flatMap((s) => [...s.place].filter((_, i) => i % 3 === axis));
  return [Math.min(...all), Math.max(...all)];
};

test('every model builds, without a number that is none and without a corner that is not there', () => {
  for (const [name, { models }] of Object.entries(WONDER_KINDS)) {
    for (const s of models.flatMap((m) => [m.near, ...(m.far ? [m.far] : [])])) {
      const n = s.place.length / 3;
      assert.ok(n > 0 && s.index.length > 0, name);
      assert.deepEqual([s.face.length, s.run.length, s.tone.length], [4 * n, 2 * n, 4 * n], name);
      assert.ok([...s.place, ...s.run].every(Number.isFinite), name);
      assert.ok(s.index.every((i) => i < n), name);
    }
  }
});

test('they cost what they may', () => {
  for (const name of NAMES) {
    const parts = Object.entries(PROPS[name](SPOT, 1, 8, 0)).map(([kind, row]) => [WONDER_KINDS[kind].models[0], row.length / THING] as const);
    const near = parts.reduce((n, [m, many]) => n + triangles(m.near) * many, 0);
    const far = parts.reduce((n, [m, many]) => n + triangles(m.far ?? m.near) * many, 0);
    assert.ok(near <= (name === 'tram' ? 9000 : 5000), `${name}: ${near} close by`);
    assert.ok(far <= 900, `${name}: ${far} from afar`);
  }
});

test('they are as large as they should be', () => {
  const solid = (kind: string) => WONDER_KINDS[kind].models.map((m) => m.near);
  const wide = (kind: string, axis: number) => { const [a, b] = span(solid(kind), axis); return b - a; };
  assert.ok(Math.abs(wide('tram', 1) - 15.3) < 0.4 && wide('tram', 0) < 2.9);
  assert.ok(Math.abs(wide('saucer', 0) - 14) < 0.1);
  const [, high] = span(solid('monster'), 2);
  assert.ok(high > 2.9 && high < 3.6);
});

test('at any second every part has a place', () => {
  for (const name of NAMES) {
    for (let t = 0; t < 200; t += 0.37) {
      for (const [kind, row] of Object.entries(PROPS[name](SPOT, t, t * 3, (t / 200) % 1, Math.min(t / 100, 1)))) {
        assert.ok(kind in WONDER_KINDS, kind);
        assert.equal(row.length % THING, 0, kind);
        assert.ok(row.every(Number.isFinite), `${kind} at ${t}`);
      }
    }
  }
});

test('the wire sparks no more than twice in any second', () => {
  let before = 0;
  const strokes: number[] = [];
  for (let t = 0; t < 300; t += 1 / 120) {
    const spark = PROPS.tram(SPOT, t, 0, 0).tram[7] % 1;
    if (spark > before + 0.2) strokes.push(t);
    before = spark;
  }
  assert.ok(strokes.length > 20);
  strokes.forEach((t, i) => assert.ok(!strokes[i + 2] || strokes[i + 2] - t > 1, `at ${t}`));
});

test('what the saucer lifts stays in its light, over the ground and under the hatch', () => {
  for (let t = 0; t < 100; t += 0.5) {
    const { x, y, z } = lifted(SPOT, t);
    assert.ok(Math.hypot(x - SPOT.x, y - SPOT.y) < 1.5 && z > SPOT.z + 2.5 && z < SPOT.z + 11);
  }
});
