import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type InstancedBufferGeometry, Mesh, RawShaderMaterial, Scene, Vector3 } from 'three';
import type { City } from '../web/src/city/city.ts';
import { BEAST, Beasts } from '../web/src/street/beasts.ts';
import { BEASTS, beastBody } from '../web/src/street/beast-body.ts';

for (const [k, name] of BEASTS.entries())
  for (const far of [false, true]) {
    test(`${name} ${far ? 'far' : 'near'}: size, footing and mesh`, () => {
      const g = beastBody(k, far),
        index = g.index!;
      const { position, normal, aSkin } = g.attributes;
      assert.ok(index.count > 0 && index.count % 3 === 0);
      assert.ok(index.count / 3 <= (far ? 700 : 6000));
      for (const attr of [position, normal, aSkin]) {
        assert.equal(attr.count, position.count);
        assert.ok(attr.array.every(Number.isFinite));
      }
      assert.ok(index.array.every((i) => i >= 0 && i < position.count));
      const h = [0.6, 0.75, 0.75, 1.8, 1.6, 1.05][k];
      const legs = [[], [], [], []] as string[][];
      let shoulder = 0;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i),
          y = position.getY(i),
          z = position.getZ(i);
        const bone = aSkin.getY(i);
        assert.ok(z >= 0);
        if (!bone && !aSkin.getX(i) && y > (k === 3 ? 0.36 : 0.22) * h && y < 0.7 * h && aSkin.getZ(i) >= 0.5) shoulder = Math.max(shoulder, z);
        if (bone >= 1 && bone <= 4) {
          assert.equal(Math.sign(x), bone % 2 ? -1 : 1);
          legs[bone - 1].push([Math.abs(x), y, z].map((v) => v.toFixed(5)).join(','));
        }
      }
      assert.ok(Math.abs(shoulder / h - 1) < 0.1, String(shoulder));
      for (const leg of legs) assert.ok(leg.sort().some((p) => p.endsWith(',0.00000')));
      assert.deepEqual(legs[0], legs[1]);
      assert.deepEqual(legs[2], legs[3]);
    });
  }

test('the stand can move all 24 across the detail boundary and then clear the street', () => {
  const scene = new Scene();
  const city = {
    scene,
    uniforms: { uEye: { value: new Vector3(8192, 4096, 800) } },
    material: () => new RawShaderMaterial(),
    height: () => 800,
  };
  const beasts = new Beasts(city as unknown as City, {});
  const list = new Float32Array(24 * BEAST);
  for (let i = 0; i < 24; i++) list.set([8192, 4096, 800, 0, 1, 0, 13, 1, 0, i / 24], i * BEAST);
  const visible = () => scene.children.filter((mesh): mesh is Mesh<InstancedBufferGeometry> => mesh.visible && mesh instanceof Mesh);
  beasts.draw(list, 24);
  const [near, shadow] = visible();
  assert.equal(visible().length, 2);
  assert.equal(near.geometry.instanceCount, 24);
  assert.equal(shadow.geometry.instanceCount, 24);
  assert.equal(near.geometry.getAttribute('aSpot').getX(0), 0);
  assert.equal(near.matrixWorld.elements[12], 8192);
  list[0] += 35;
  beasts.draw(list, 24);
  const [same, far] = visible();
  assert.equal(same, near);
  assert.equal(near.geometry.instanceCount, 23);
  assert.equal(far.geometry.instanceCount, 1);
  assert.ok(far.geometry.index!.count <= 2100);
  beasts.draw(list, 0);
  assert.equal(visible().length, 0);
});
