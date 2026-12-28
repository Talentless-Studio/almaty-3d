import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BufferGeometry, InstancedBufferGeometry, Mesh, RawShaderMaterial, Scene } from 'three';
import { Thaw } from '../web/src/city/warm.ts';

let texts = 0;
const thing = (scene: Scene, material = new RawShaderMaterial({ fragmentShader: `// ${texts++}` }), count?: number) => {
  const g = count === undefined ? new BufferGeometry() : Object.assign(new InstancedBufferGeometry(), { instanceCount: count });
  const m = new Mesh(g, material);
  scene.add(m);
  return m;
};
const shown = (...all: Mesh[]) => all.map((m) => m.layers.mask);

test('before the first landing one new shader is drawn a picture', () => {
  const scene = new Scene();
  const map = thing(scene);
  const thaw = new Thaw(scene);
  const [a, b, c] = [thing(scene), thing(scene), thing(scene)];
  const again = thing(scene, a.material as RawShaderMaterial);
  thaw.hold();
  assert.deepEqual(shown(map, a, b, c, again), [1, 0, 0, 0, 0]);
  // the pictures take long: the graphics card is busy with a shader
  thaw.step(1000);
  assert.deepEqual(shown(map, a, b, c, again), [1, 1, 0, 0, 1]);
  thaw.step(1300);
  assert.deepEqual(shown(map, a, b, c), [1, 1, 1, 0]);
  assert.equal(thaw.quiet, 0);
  thaw.step(1600);
  for (const t of [1616, 1632, 1648, 1664]) thaw.step(t);
  assert.deepEqual(shown(map, a, b, c), [1, 1, 1, 1]);
  assert.equal(thaw.quiet, 4);
});

test('a system that knows the shaders is not kept waiting, and an empty crowd does not count', () => {
  const scene = new Scene();
  const thaw = new Thaw(scene);
  const things = Array.from({ length: 5 }, () => thing(scene));
  const nobody = thing(scene, undefined, 0);
  thaw.step(100);
  thaw.step(116);
  thaw.step(132);
  assert.deepEqual(shown(...things), [1, 1, 1, 1, 1]);
  assert.equal(thaw.quiet, 0);
  thaw.step(148);
  assert.equal(thaw.quiet, 1);
  // somebody comes: his turn is still to come
  (nobody.geometry as InstancedBufferGeometry).instanceCount = 3;
  thaw.hold();
  assert.deepEqual(shown(nobody), [0]);
  thaw.end();
  assert.deepEqual(shown(nobody), [1]);
});

test('a copy of what has been drawn does not wait for its turn, another way to mix it does', () => {
  const scene = new Scene();
  const thaw = new Thaw(scene);
  const like = (more: object = {}) => thing(scene, new RawShaderMaterial({ fragmentShader: '// brick', defines: {}, ...more }));
  const [house, twin, lit, glass] = [like(), like(), like({ defines: { LIGHT: '' } }), like({ transparent: true })];
  thaw.step(1000);
  assert.deepEqual(shown(house, twin, lit, glass), [1, 1, 0, 0]);
  thaw.step(1300);
  assert.deepEqual(shown(lit, glass), [1, 0]);
});

test('nobody is drawn before their shader, not even an empty crowd: to ask for it alone stops the picture', () => {
  const scene = new Scene();
  const thaw = new Thaw(scene);
  const nobody = thing(scene, undefined, 0);
  thaw.hold();
  assert.deepEqual(shown(nobody), [0]);
  for (const t of [100, 116, 132, 148]) thaw.step(t);
  assert.deepEqual(shown(nobody), [0]);
  assert.equal(thaw.quiet, 4, 'and nobody waits for them');
});

test('the ground does not wait for its turn', () => {
  const scene = new Scene();
  const thaw = new Thaw(scene);
  const [ground, tree, bush] = [thing(scene), thing(scene), thing(scene)];
  thaw.allow(ground.material as RawShaderMaterial);
  thaw.step(1000);
  assert.deepEqual(shown(ground, tree, bush), [1, 1, 0]);
});
