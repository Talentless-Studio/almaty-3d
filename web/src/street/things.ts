/**
 * Lamps, benches, cars: everything that comes in many copies. A block brings a list of places,
 * models.ts knows what stands there, and only what is near enough to be seen gets drawn.
 */
import { DoubleSide, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, type PerspectiveCamera, type RawShaderMaterial, Vector3, Vector4 } from 'three';
import type { City } from '../city/city.ts';
import { THING } from './block.ts';
import type { Solid } from './mold.ts';
import { CAST_FRAGMENT, Shadows } from './shadows.ts';
import { solid } from './solid.ts';
import { STILL_FRAGMENT, STILL_VERTEX } from './still.ts';

export interface Model {
  /** made with Mold(0, 0, 0): metres, its foot at the origin, its front towards +y */
  near: Solid;
  /** the same with a tenth of the triangles, for more than `close` metres; none = `near` is simple enough */
  far?: Solid;
  close: number;
  /** nobody sees it from farther away, metres */
  reach: number;
  /** throws a shadow; small things only do it nearby */
  shade: boolean;
}

export interface Kind {
  models: Model[];
  /** which of the models a thing is: its tone and its two free numbers are all it knows */
  which?: (tone: number, a: number, b: number) => number;
  /** made three metres wide and three metres tall, to be stretched to this size */
  stretch?: (tone: number, a: number, b: number) => readonly [number, number];
  /** has no foot on the ground: no mud on it, no snow drift around it. The shader reads it from the sign of the size. */
  hangs?: boolean;
  /** stands on a slope as a car does; everything else stands upright */
  leans?: boolean | (() => [east: number, north: number]);
  /** the colour of whatever is painted (alpha of a tone in the model says how much), linear */
  colour?: (tone: number, a: number, b: number) => readonly [number, number, number];
}

/** x, y, z, turn, size, colour (three bytes in one number), a, b, how the ground rises to the east and to the north, how much wider and taller it is than its model */
const SPOT = 12;

interface Lot {
  mesh: Mesh;
  shade: Mesh | null;
  buffer: InstancedInterleavedBuffer;
  n: number;
}

const pack = ([r, g, b]: readonly [number, number, number]) => {
  const byte = (v: number) => Math.round(Math.sqrt(Math.min(Math.max(v, 0), 1)) * 255);
  return byte(r) * 65536 + byte(g) * 256 + byte(b);
};
const WHITE = pack([1, 1, 1]);

const attributes = (g: InstancedBufferGeometry, buffer: InstancedInterleavedBuffer) => {
  g.setAttribute('aSpot', new InterleavedBufferAttribute(buffer, 4, 0));
  g.setAttribute('aLook', new InterleavedBufferAttribute(buffer, 4, 4));
  g.setAttribute('aLean', new InterleavedBufferAttribute(buffer, 4, 8));
};

export class Things {
  private city: City;
  private shadows: Shadows;
  private kinds: Record<string, Kind>;
  private material: RawShaderMaterial;
  private cast: RawShaderMaterial;
  private lots = new Map<Solid, Lot>();
  private blocks = new Map<string, Record<string, Float32Array>>();
  private anchor = new Vector4();
  private seen = new Vector3(1e9, 0, 0);
  private stale = true;
  /** they are somewhere else in every picture: no shadows from them, those are drawn once for many pictures */
  private moves: boolean;

  constructor(city: City, shadows: Shadows, uniforms: Record<string, { value: unknown }>, kinds: Record<string, Kind>, moves = false) {
    [this.city, this.shadows, this.kinds, this.moves] = [city, shadows, kinds, moves];
    const own = { ...uniforms, uBlock: { value: this.anchor } };
    this.material = Object.assign(city.material(STILL_VERTEX, STILL_FRAGMENT, own, { THING: '' }), { side: DoubleSide, alphaToCoverage: true });
    this.cast = Shadows.material(Object.assign(city.material(STILL_VERTEX, CAST_FRAGMENT, own, { THING: '' }), { side: DoubleSide }));
  }

  add(key: string, things: Record<string, Float32Array>): void {
    this.blocks.set(key, things);
    this.stale = true;
  }

  remove(key: string): void {
    this.blocks.delete(key);
    this.stale = true;
  }

  /** Instead of blocks: everything there is right now. */
  show(things: Record<string, Float32Array>): void {
    this.add('', things);
  }

  private lot(s: Solid, shade: boolean): Lot {
    let lot = this.lots.get(s);
    if (lot) return lot;
    const buffer = new InstancedInterleavedBuffer(new Float32Array(SPOT * 16), SPOT);
    buffer.setUsage(DynamicDrawUsage);
    const g = solid(s, new InstancedBufferGeometry()) as InstancedBufferGeometry;
    attributes(g, buffer);
    const mesh = new Mesh(g, this.material);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = 0.4;
    this.city.scene.add(mesh);
    let twin: Mesh | null = null;
    if (shade && !this.moves) {
      twin = this.shadows.add(g, this.cast);
      twin.frustumCulled = false;
    }
    lot = { mesh, shade: twin, buffer, n: 0 };
    this.lots.set(s, lot);
    return lot;
  }

  /** Chooses what is drawn; cheap as long as nobody has moved. */
  update(camera: PerspectiveCamera): void {
    const p = camera.position;
    if (!this.stale && this.seen.distanceTo(p) < 3) return;
    this.seen.copy(p);
    // places are counted from a point nearby: a graphics card has only seven digits
    this.anchor.set(Math.round(p.x / 100) * 100, Math.round(p.y / 100) * 100, Math.round(p.z / 10) * 10, 0);
    const lists = new Map<Solid, { shade: boolean; at: number[] }>();
    for (const things of this.blocks.values()) {
      for (const [name, list] of Object.entries(things)) {
        const kind = this.kinds[name];
        if (!kind) continue;
        const { models, which, colour, hangs, leans, stretch } = kind;
        for (let k = 0; k < list.length; k += THING) {
          const d = Math.hypot(list[k] - p.x, list[k + 1] - p.y);
          const [tone, a, b] = [list[k + 5], list[k + 6], list[k + 7]];
          const model = models[which ? which(tone, a, b) : 0];
          if (!model || d > model.reach) continue;
          const shape = model.far && d > model.close ? model.far : model.near;
          let to = lists.get(shape);
          if (!to) lists.set(shape, (to = { shade: model.shade, at: [] }));
          to.at.push(list[k] - this.anchor.x, list[k + 1] - this.anchor.y, list[k + 2] - this.anchor.z, list[k + 3], hangs ? -list[k + 4] : list[k + 4], colour ? pack(colour(tone, a, b)) : WHITE, a, b);
          if (typeof leans === 'function') to.at.push(...leans());
          else if (leans) {
            const { city } = this;
            const [x, y] = [list[k], list[k + 1]];
            to.at.push((city.height(x + 1.4, y) - city.height(x - 1.4, y)) / 2.8, (city.height(x, y + 1.4) - city.height(x, y - 1.4)) / 2.8);
          } else to.at.push(0, 0);
          if (stretch) {
            const [wide, tall] = stretch(tone, a, b);
            to.at.push(wide / 3 - 1, tall / 3 - 1);
          } else to.at.push(0, 0);
        }
      }
    }
    for (const [shape, { shade, at }] of lists) {
      const lot = this.lot(shape, shade);
      if (lot.buffer.array.length < at.length) {
        // the buffer on the card cannot grow: a new one, with room to spare
        const g = lot.mesh.geometry as InstancedBufferGeometry;
        g.dispose();
        lot.buffer = new InstancedInterleavedBuffer(new Float32Array(Math.ceil(at.length * 1.5)), SPOT);
        lot.buffer.setUsage(DynamicDrawUsage);
        attributes(g, lot.buffer);
      }
      lot.buffer.array.set(at);
      lot.buffer.clearUpdateRanges();
      lot.buffer.addUpdateRange(0, at.length);
      lot.buffer.needsUpdate = true;
      lot.n = at.length / SPOT;
    }
    for (const [shape, lot] of this.lots) {
      if (!lists.has(shape)) lot.n = 0;
      (lot.mesh.geometry as InstancedBufferGeometry).instanceCount = lot.n;
      for (const m of [lot.mesh, lot.shade]) {
        if (!m) continue;
        m.matrix.makeTranslation(this.anchor.x, this.anchor.y, this.anchor.z);
        m.matrixWorld.copy(m.matrix);
      }
      lot.mesh.visible = lot.n > 0;
      if (lot.shade) lot.shade.visible = lot.n > 0;
    }
    if (this.stale && !this.moves) this.shadows.spoil();
    this.stale = false;
  }
}
