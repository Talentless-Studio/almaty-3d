import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pace } from '../web/src/street/folk.ts';
import { BONE, SLOT } from '../web/src/street/folk-body.ts';
import { type Guest, guestBody, GUESTS, HOLES, MANNERS, PAINT } from '../web/src/street/folk-guests.ts';

const bodies = GUESTS.flatMap((who) => [true, false].map((near) => ({ who, near, name: `${who} ${near ? 'near' : 'far'}`, body: guestBody(who, near) })));
const top = (place: Float32Array) => place.reduce((high, v, i) => (i % 3 === 2 ? Math.max(high, v) : high), -Infinity);

test('six guests, in the order in which others ask for them', () => {
  assert.deepEqual([...GUESTS], ['golden', 'yeti', 'cosmonaut', 'aldar', 'black', 'apa']);
  for (const [i, who] of GUESTS.entries()) assert.ok(pace(10 + i, 1) > 0.5 && pace(10 + i, 1) < 1.5, who);
});

test('every guest is whole: no hole in the numbers, no bone and no colour that nobody knows', () => {
  const painted = new Set([SLOT.skin, SLOT.face, ...Object.keys(PAINT).map((slot) => SLOT[slot as keyof typeof SLOT])]);
  for (const { name, body } of bodies) {
    const { place, face, bone, run, index } = body;
    const n = place.length / 3;
    assert.ok([...place, ...run].every(Number.isFinite), name);
    assert.ok(n < 65536 && index.every((i) => i < n), name);
    for (let i = 0; i < n; i++) {
      assert.ok(painted.has(face[4 * i + 3] as never), `${name}: slot ${face[4 * i + 3]}`);
      assert.ok(bone[4 * i] < BONE.trunk && bone[4 * i + 1] < BONE.trunk, `${name}: a bone of a dog`);
      // a direction that is none would be a black pixel, and a black pixel a black square
      assert.ok(Math.hypot(face[4 * i], face[4 * i + 1], face[4 * i + 2]) > 60, `${name}: vertex ${i} looks nowhere`);
      // light that was no number would be stored as none
      assert.ok(bone[4 * i + 3] > 40, `${name}: vertex ${i} is black`);
    }
  }
});

test('an arm or a leg is on the side its bone says, even where fur hangs over the middle', () => {
  // the shader takes the side from the bone: of a pair the left one comes first
  for (const { name, body: { place, bone } } of bodies) {
    for (let i = 0; i < place.length / 3; i++) {
      for (const b of [bone[4 * i], bone[4 * i + 1]]) {
        if (b < BONE.arm || b >= BONE.skirt) continue;
        const out = place[3 * i] * (b % 2 === 0 ? 1 : -1);
        assert.ok(out > -0.08, `${name}: vertex ${i} is ${-out} m on the wrong side`);
      }
    }
  }
});

test('guests cost no more than a car, and next to nothing from far away', () => {
  for (const { name, near, body } of bodies) {
    const triangles = body.index.length / 3;
    assert.ok(triangles > (near ? 3000 : 250) && triangles <= (near ? 7600 : 900), `${name}: ${triangles} triangles`);
  }
});

test('everybody is as tall as the story says, from near and from far', () => {
  /** metres, with a hat, for size 1 */
  const tall: Record<Guest, [number, number]> = { golden: [2.3, 2.4], yeti: [1.78, 1.95], cosmonaut: [1.74, 1.84], aldar: [1.85, 1.95], black: [1.7, 1.78], apa: [1.75, 1.85] };
  for (const { who, near, name, body } of bodies) {
    const high = top(body.place);
    assert.ok(high > tall[who][0] - (near ? 0 : 0.06) && high < tall[who][1] + (near ? 0 : 0.06), `${name}: ${high} m`);
    // they stand on the ground
    const low = -top(body.place.map((v) => -v));
    assert.ok(Math.abs(low) < 0.05, `${name}: ${low} m`);
  }
});

test('the coat Aldar sells hangs from the arm that does not lead the donkey, and its holes are where it is', () => {
  assert.deepEqual(MANNERS.aldar.does.slice(2), [9, 8]);
  for (const near of [true, false]) {
    const { place, face, bone, run } = guestBody('aldar', near);
    const coat = Array.from({ length: place.length / 3 }, (_, i) => i).filter((i) => face[4 * i + 3] === SLOT.shag);
    assert.ok(coat.length > 20 && coat.every((i) => bone[4 * i] === BONE.hang && place[3 * i] < 0));
    // the pelt is measured from 20 on, its locks are not
    const pelt = coat.filter((i) => run[2 * i] > 15).map((i) => [run[2 * i] - 20, run[2 * i + 1]]);
    for (const [x, y, r] of HOLES) for (const [k, at] of [x, y].entries()) assert.ok(pelt.some((p) => p[k] <= at - r) && pelt.some((p) => p[k] >= at + r), `the hole at ${x}, ${y}`);
  }
});
