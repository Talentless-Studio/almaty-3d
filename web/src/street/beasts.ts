import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, type RawShaderMaterial } from 'three';
import type { City } from '../city/city.ts';
import { BEASTS, HEIGHT, beastBody } from './beast-body.ts';
import { BEAST_VERTEX, BEAST_FRAGMENT, SPOT_VERTEX, SPOT_FRAGMENT } from './beast-glsl.ts';
import { laid } from './vehicle-ground.ts';

export { BEASTS };
/** Feet x, y, z, clockwise from north, size, kind, metres gone, speed, pose, dice. */
export const BEAST = 10;
const MAX = 24;

class Herd {
  private rows = new InstancedInterleavedBuffer(new Float32Array(MAX * 12), 12).setUsage(DynamicDrawUsage);
  private mesh: Mesh<InstancedBufferGeometry>;
  count = 0;

  constructor(city: City, material: RawShaderMaterial, body: BufferGeometry) {
    const g = new InstancedBufferGeometry();
    g.setIndex(body.index);
    for (const name in body.attributes) g.setAttribute(name, body.attributes[name]);
    ['aSpot', 'aStep', 'aLife'].forEach((name, i) => g.setAttribute(name, new InterleavedBufferAttribute(this.rows, 4, i * 4)));
    this.mesh = new Mesh(g, material);
    this.mesh.frustumCulled = this.mesh.matrixAutoUpdate = this.mesh.visible = false;
    this.mesh.renderOrder = material.transparent ? 1.7 : 0.45;
    city.scene.add(this.mesh);
  }

  put(row: Float32Array): void {
    this.rows.array.set(row, 12 * this.count++);
  }

  show(x: number, y: number, z: number): void {
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    this.mesh.matrix.makeTranslation(x, y, z);
    this.mesh.matrixWorld.copy(this.mesh.matrix);
    this.mesh.geometry.instanceCount = this.count;
    this.rows.needsUpdate = true;
    this.count = 0;
  }
}

export class Beasts {
  private city: City;
  private herds: Herd[] = [];
  private spots: Herd;
  private row = new Float32Array(12);

  constructor(city: City, uniforms: Record<string, { value: unknown }>) {
    this.city = city;
    const material = Object.assign(city.material(BEAST_VERTEX, BEAST_FRAGMENT, uniforms), { side: DoubleSide });
    for (let i = 0; i < BEASTS.length; i++) for (const far of [false, true]) this.herds.push(new Herd(city, material, beastBody(i, far)));
    const g = new BufferGeometry();
    g.setAttribute('aCorner', new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.spots = new Herd(city, laid(city.material(SPOT_VERTEX, SPOT_FRAGMENT, uniforms)), g);
  }

  draw(list: Float32Array, n: number): void {
    const { city, row } = this,
      eye = city.uniforms.uEye.value;
    const ax = Math.round(eye.x),
      ay = Math.round(eye.y),
      az = Math.round(eye.z);
    for (let i = 0, j = 0; i < Math.min(n, MAX); i++, j += BEAST) {
      const x = list[j],
        y = list[j + 1],
        z = list[j + 2],
        kind = list[j + 5],
        size = list[j + 4];
      if (!HEIGHT[kind] || !(size > 0)) continue;
      const distance = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2;
      const tall = HEIGHT[kind] * size,
        speed = list[j + 7];
      const gait = kind === 4 && speed > 4 ? 2 : speed > 3.6 * Math.sqrt(tall) ? 2 : speed > 1.7 * Math.sqrt(tall) ? 1 : 0;
      const cycle = list[j + 6] / (tall * (gait === 2 ? 3.1 : gait === 1 ? 2.04 : 1.38)) + list[j + 9];
      row[0] = x - ax;
      row[1] = y - ay;
      row[2] = z - az;
      row[3] = list[j + 3];
      row[4] = tall;
      row[5] = kind;
      row[6] = cycle - Math.floor(cycle);
      row[7] = speed;
      row[8] = list[j + 8];
      row[9] = list[j + 9];
      row[10] = HEIGHT[kind];
      row[11] = gait;
      this.herds[2 * kind + Number(distance >= 35 * 35)].put(row);
      if (distance < 110 * 110 && !(kind === 4 && speed > 4)) {
        row[7] = speed > 0 ? gait + 1 : 0;
        row[10] = city.height(x + 0.5, y) - city.height(x - 0.5, y);
        row[11] = city.height(x, y + 0.5) - city.height(x, y - 0.5);
        this.spots.put(row);
      }
    }
    for (let i = 0; i < this.herds.length; i++) this.herds[i].show(ax, ay, az);
    this.spots.show(ax, ay, az);
  }
}
