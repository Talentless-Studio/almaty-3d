/** Things beside the street: what is drawn of them, and that nothing is left when somebody goes back to the map. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type InstancedBufferGeometry, type Mesh, PerspectiveCamera, RawShaderMaterial, Scene } from 'three';
import type { City } from '../web/src/city/city.ts';
import { THING } from '../web/src/street/block.ts';
import { kinds } from '../web/src/street/models.ts';
import type { Shadows } from '../web/src/street/shadows.ts';
import { Things } from '../web/src/street/things.ts';

test('back over the map nothing of the last street is drawn', () => {
  const scene = new Scene();
  const city = { scene, height: () => 0, material: () => new RawShaderMaterial() } as unknown as City;
  const things = new Things(city, { spoil() {} } as unknown as Shadows, {}, kinds(), true);
  const drawn = () => (scene.children as Mesh<InstancedBufferGeometry>[]).filter((m) => m.visible && m.geometry.instanceCount > 0).length;
  const camera = new PerspectiveCamera();
  const bench = Float32Array.from({ length: THING }, (_, i) => [3, 4, 0, 0, 1, 0.5, 0, 0][i] ?? 0);
  things.add('0,0', { bench });
  things.update(camera);
  assert.ok(drawn() > 0);
  things.clear();
  assert.equal(drawn(), 0);
  things.update(camera);
  assert.equal(drawn(), 0);
  // the same place again
  things.add('0,0', { bench });
  things.update(camera);
  assert.ok(drawn() > 0);
});
