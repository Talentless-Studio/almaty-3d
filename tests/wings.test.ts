import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Hands } from '../web/src/street/hands.ts';
import { Wings } from '../web/src/street/wings.ts';

const STEP = 1 / 60;
/** An eagle over flat ground 800 m above the sea; `roof` = what stands there. */
function eagle(roof: (x: number, y: number) => number = () => 0) {
  const hands = { stick: { x: 0, y: 0 }, zoom: 1, has: () => false, look: () => ({ x: 0, y: 0 }) };
  return { wings: new Wings(hands as unknown as Hands, { height: () => 800, roof }, true), hands };
}
const fly = (w: Wings, seconds: number) => {
  for (let t = 0; t < seconds; t += STEP) w.step(STEP);
};

test('off the ground an eagle is soon above the trees, and then it glides on', () => {
  const { wings } = eagle();
  wings.start({ x: 0, y: 0, heading: 0, pitch: 4 });
  fly(wings, 3);
  assert.ok(wings.over > 25, `only ${wings.over.toFixed(1)} m after three seconds`);
  // it has gone up rather than through the trees that stand before it
  assert.ok(wings.at.y < 40, `${wings.at.y.toFixed(1)} m along the street`);
  fly(wings, 1.5);
  const { over } = wings;
  fly(wings, 10);
  assert.ok(wings.over > 27 && Math.abs(wings.over - over) < 25, `from ${over.toFixed(1)} to ${wings.over.toFixed(1)} m`);
});

test('whoever steers down does not have to climb first', () => {
  const { wings, hands } = eagle();
  wings.start({ x: 0, y: 0, heading: 0, pitch: 4 });
  fly(wings, 0.5);
  hands.stick.y = -1;
  fly(wings, 2.5);
  assert.ok(wings.over < 20, `${wings.over.toFixed(1)} m`);
});

test('somebody who comes by a link stays as high as it says', () => {
  const { wings } = eagle();
  wings.start({ x: 0, y: 0, heading: 90, pitch: 0 }, 60);
  fly(wings, 1);
  assert.ok(Math.abs(wings.over - 60) < 4, `${wings.over.toFixed(1)} m`);
});

test('an eagle never flies into a house', () => {
  const { wings } = eagle((_x, y) => (y > 60 && y < 90 ? 40 : 0));
  wings.start({ x: 0, y: 0, heading: 0, pitch: 0 }, 21);
  for (let t = 0; t < 12; t += STEP) {
    wings.step(STEP);
    if (wings.at.y > 62 && wings.at.y < 88) assert.ok(wings.over > 40, `${wings.over.toFixed(1)} m over the ground at ${wings.at.y.toFixed(0)}`);
  }
  assert.ok(wings.at.y > 90);
});
