/**
 * Trees near the walker. Close by they have branches and leaves (treegrow.ts), farther off they are
 * pictures of these on boards (treefar.ts); beyond the street stand the simple ones of the map, see
 * TREE_VERTEX in city/glsl.ts.
 */
import { BufferAttribute, DoubleSide, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, type OrthographicCamera, type PerspectiveCamera, type RawShaderMaterial, Vector3, Vector4, type WebGLRenderer } from 'three';
import type { City } from '../city/city.ts';
import { THING } from './block.ts';
import { Shadows } from './shadows.ts';
import { bark } from './treebark.ts';
import { type Far, far } from './treefar.ts';
import { TREE_BOARD_FRAGMENT, TREE_BOARD_VERTEX, TREE_FAR_FRAGMENT, TREE_FAR_VERTEX, TREE_NEAR_FRAGMENT, TREE_NEAR_VERTEX, TREE_SHADE_FRAGMENT, TREE_SHADE_VERTEX } from './treeglsl.ts';
import { type Grown, grow, SHAPES } from './treegrow.ts';
import { sprays } from './treesprays.ts';

/** What the lists of a block say about a tree: x, y, z, turn, size, tone 0..1, species, 0 (THING numbers, see block.ts) */
export const SPECIES = ['elm', 'poplar', 'oak', 'birch', 'spruce', 'apple'] as const;

/** x, y, z, turn, size, tone, model, mirrored */
const SPOT = 8;
/** metres somebody walks before the lists are made again */
const STEP = 3;
/** tangent of half the angle that somebody sees who does not look through a glass */
const USUAL = 0.52;
/** A tree deep under the ground, drawn where none is near: so the shaders are ready before somebody lands, see Thaw in city/warm.ts. */
const DEEP = [0, 0, -3000, 0, 1, 0.5, 0, 1];

/** One geometry with a list of the places where it stands. */
class Lot {
  readonly mesh: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
  private buffer: InstancedInterleavedBuffer;

  constructor(geometry: InstancedBufferGeometry, material: RawShaderMaterial, order: number, room: number) {
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = this.mesh.matrixAutoUpdate = this.mesh.visible = false;
    this.mesh.renderOrder = order;
    this.buffer = this.room(room);
  }

  private room(n: number): InstancedInterleavedBuffer {
    const buffer = new InstancedInterleavedBuffer(new Float32Array(SPOT * n), SPOT);
    buffer.setUsage(DynamicDrawUsage);
    this.mesh.geometry.setAttribute('aSpot', new InterleavedBufferAttribute(buffer, 4, 0));
    this.mesh.geometry.setAttribute('aLook', new InterleavedBufferAttribute(buffer, 4, 4));
    return buffer;
  }

  fill(at: number[], anchor: Vector4): void {
    const { mesh } = this;
    if (this.buffer.array.length < at.length) {
      // the buffer on the card cannot grow: a new one, with room to spare
      mesh.geometry.dispose();
      this.buffer = this.room(Math.ceil((at.length / SPOT) * 1.5));
    }
    this.buffer.array.set(at);
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, at.length);
    this.buffer.needsUpdate = true;
    mesh.geometry.instanceCount = at.length / SPOT;
    mesh.visible = at.length > 0;
    mesh.matrix.makeTranslation(anchor.x, anchor.y, anchor.z);
    mesh.matrixWorld.copy(mesh.matrix);
  }
}

export class Trees {
  /** milliseconds that the start took, part by part */
  readonly times: Record<string, number> = {};
  private grown: Grown[] = [];
  private sun: Vector3;
  private shadows: Shadows;
  private renderer: WebGLRenderer;
  private blocks = new Map<string, Float32Array>();
  private pictures: Far;
  private ready = false;
  private near: Lot[] = [];
  private cast: Lot[] = [];
  private far: Lot;
  private boards: Lot;
  /** how many of the boards stand for trees that throw no better shadow nearby */
  private alone = 0;
  /** trees that may be drawn with all their branches: distance, model, and the numbers of a spot */
  private close: { d: number; dx: number; dy: number; model: number; spot: number[] }[] = [];
  private anchor = new Vector4();
  private stale = true;
  // the eye for which the lists were made: where it was and how much closer it looked, then which way and how wide
  private seen = new Vector3(1e9, 0, 0);
  private zoom = 1;
  private look = new Vector3();
  private half = 1;
  /** up to here no near tree is missing in the lists */
  private full = 0;
  private pixel = { value: 0.001 };
  /** a near tree is whole up to x and gone from y on; and when that was changed last */
  private level = { value: new Vector4() };
  private eased = 0;
  /** where x should be, and where it is at most with the naked eye */
  private reach: number;
  private most: number;
  /** triangles of the near trees in sight */
  private budget: number;

  constructor(city: City, shadows: Shadows, uniforms: Record<string, { value: unknown }>, renderer: WebGLRenderer, phone: boolean) {
    [this.shadows, this.renderer, this.sun] = [shadows, renderer, city.uniforms.uSun.value];
    this.most = this.reach = phone ? 20 : 37;
    this.budget = phone ? 60_000 : 210_000;
    const t0 = performance.now();
    const sharp = phone ? 240 : 400;
    const twigs = sprays(renderer, sharp);
    const { width, height } = twigs.texture.image as { width: number; height: number };
    const perMetre: [number, number] = [sharp / width, sharp / height];
    const t1 = performance.now();
    const eggs: Vector4[] = [];
    const own: Record<string, { value: unknown }> = { ...uniforms, uBlock: { value: this.anchor }, uSprays: { value: twigs.texture }, uBark: { value: bark(renderer, phone ? 512 : 1024) }, uPixel: this.pixel, uLevel: this.level, uPerMetre: { value: perMetre }, uEggs: { value: eggs } };
    const material = Object.assign(city.material(TREE_NEAR_VERTEX, TREE_NEAR_FRAGMENT, own), { side: DoubleSide, alphaToCoverage: true });
    const shade = Shadows.material(Object.assign(city.material(TREE_SHADE_VERTEX, TREE_SHADE_FRAGMENT, own), { side: DoubleSide }));
    for (let s = 0; s < SPECIES.length; s++) {
      for (let n = 0; n < SHAPES; n++) {
        const g = grow(s, n, twigs, phone);
        this.grown.push(g);
        eggs.push(new Vector4(...g.egg));
        const attributes = { aPlace: new BufferAttribute(g.place, 3), aFace: new BufferAttribute(g.face, 4), aRun: new BufferAttribute(g.run, 2), aMore: new BufferAttribute(g.more, 4, true) };
        for (const [lots, index, m, order] of [[this.near, g.index, material, 0.55], [this.cast, g.shade, shade, 0]] as const) {
          const geometry = new InstancedBufferGeometry();
          for (const [name, a] of Object.entries(attributes)) geometry.setAttribute(name, a);
          geometry.setIndex(new BufferAttribute(index, 1));
          lots.push(new Lot(geometry, m, order, 64));
        }
      }
    }
    const t2 = performance.now();
    this.pictures = far(renderer, this.grown, this.near.map((l) => l.mesh.geometry), twigs, perMetre, phone);
    const { tiles, sizes, texel, wood, leaf } = this.pictures;
    Object.assign(own, { uTiles: { value: tiles }, uSizes: { value: sizes }, uTexel: { value: texel }, uWood: { value: wood }, uLeaves: { value: leaf }, uCarpets: { value: twigs.carpets } });
    const board = () => {
      const geometry = new InstancedBufferGeometry();
      geometry.setAttribute('none', new BufferAttribute(new Float32Array(8), 1));
      geometry.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4, 4, 5, 7, 4, 7, 6]);
      return geometry;
    };
    this.far = new Lot(board(), Object.assign(city.material(TREE_FAR_VERTEX, TREE_FAR_FRAGMENT, own), { side: DoubleSide, alphaToCoverage: true }), 0.6, 5000);
    this.boards = new Lot(board(), Shadows.material(Object.assign(city.material(TREE_BOARD_VERTEX, TREE_BOARD_FRAGMENT, own), { side: DoubleSide })), 0, 5000);
    for (const l of [...this.near, this.far]) city.scene.add(l.mesh);
    for (const l of [...this.cast, this.boards]) shadows.scene.add(l.mesh);

    // the sharp shadow is thrown by branches and leaves, and by boards where only those are drawn; the wide one by boards alone
    const sharpOne = (camera: unknown) => (camera as OrthographicCamera).right < 100;
    for (const { mesh } of this.cast) {
      let n = 0;
      mesh.onBeforeRender = (_r, _s, camera) => {
        n = mesh.geometry.instanceCount;
        if (!sharpOne(camera)) mesh.geometry.instanceCount = 0;
      };
      mesh.onAfterRender = () => void (mesh.geometry.instanceCount = n);
    }
    const { mesh } = this.boards;
    let all = 0;
    mesh.onBeforeRender = (_r, _s, camera) => {
      all = mesh.geometry.instanceCount;
      if (sharpOne(camera)) mesh.geometry.instanceCount = this.alone;
    };
    mesh.onAfterRender = () => void (mesh.geometry.instanceCount = all);
    this.times.sprays = t1 - t0;
    this.times.grow = t2 - t1;
    this.times.setup = performance.now() - t2;
  }

  add(key: string, list: Float32Array): void {
    this.blocks.set(key, list);
    this.stale = true;
  }

  remove(key: string): void {
    this.blocks.delete(key);
    this.stale = true;
  }

  /** None of them at once, without waiting for the next picture. */
  clear(): void {
    this.close = [];
    this.stale = true;
    for (const { mesh } of [...this.near, ...this.cast, this.far, this.boards]) mesh.visible = false;
  }

  /** Call every frame before drawing. */
  update(camera: PerspectiveCamera): void {
    if (!this.ready) {
      const t = performance.now();
      this.ready = this.pictures.draw();
      this.times.draw = (this.times.draw ?? 0) + performance.now() - t;
      if (this.ready) this.shadows.spoil();
    }
    const p = camera.position;
    const half = Math.tan((camera.fov * Math.PI) / 360);
    this.pixel.value = (2 * half) / Math.max(this.renderer.domElement.height, 1);
    // what a glass brings closer needs its branches
    const zoom = Math.max(USUAL / half, 1);
    const moved = this.stale || this.seen.distanceTo(p) >= STEP || Math.abs(zoom / this.zoom - 1) > 0.1;
    if (moved) this.sort(p, zoom);
    const { value: level } = this.level;
    const from = level.x || this.reach, way = this.reach - from, now = performance.now();
    level.x = from + Math.sign(way) * Math.min(Math.abs(way), (0.003 + 0.0001 * way * way) * Math.min(now - this.eased, 100));
    level.y = level.x * 1.2;
    this.eased = now;
    const e = camera.matrixWorld.elements;
    if (moved || Math.abs(level.y + 2 - this.full) > 2 || Math.abs(half / this.half - 1) > 0.1 || this.look.x * e[8] + this.look.y * e[9] + this.look.z * e[10] < 0.99) {
      this.look.set(e[8], e[9], e[10]);
      this.half = half;
      this.frame(camera.aspect);
    }
    this.stale = false;
  }

  /** What stands where: everything that does not depend on which way somebody looks. */
  private sort(p: Vector3, zoom: number): void {
    this.seen.copy(p);
    this.zoom = zoom;
    // places are counted from a point nearby: a graphics card has only seven digits
    this.anchor.set(Math.round(p.x / 100) * 100, Math.round(p.y / 100) * 100, Math.round(p.z / 10) * 10, 0);
    const cast = this.cast.map((): number[] => []);
    // rings of eight metres: what stands in front is drawn first
    const rings: number[][] = Array.from({ length: 64 }, () => []);
    const shades: number[][] = [[], []];
    this.close = [];
    // the sharp shadows are drawn again after 7 metres: whatever gets its branches until then has thrown the shadow of branches before
    const caster = this.most * 1.2 + STEP + 7, end = Math.max(this.most * zoom, this.level.value.x) * 1.2 + STEP;
    // in winter it falls far from the tree: what comes this near to the walker is thrown by branches, too
    const falls = this.most * 0.7, long = 1 / Math.max(this.sun.z, 0.12);
    for (const list of this.blocks.values()) {
      for (let k = 0; k < list.length; k += THING) {
        const [dx, dy] = [list[k] - p.x, list[k + 1] - p.y];
        // measured like in LEVEL, see treeglsl.ts: whoever flies is far from the trees below
        const d = Math.hypot(dx, dy, list[k + 2] + 6 * list[k + 4] - p.z);
        const tone = list[k + 5];
        const model = list[k + 6] * SHAPES + (Math.floor(tone * 977) % SHAPES);
        const spot = [list[k] - this.anchor.x, list[k + 1] - this.anchor.y, list[k + 2] - this.anchor.z, list[k + 3], list[k + 4], tone, model, Math.floor(tone * 313) % 2 ? 1 : -1];
        if (d < end) this.close.push({ d, dx, dy, model, spot });
        const { egg } = this.grown[model], top = (egg[0] + egg[2]) * list[k + 4] * long, [ux, uy] = [this.sun.x * top, this.sun.y * top];
        const t = Math.min(Math.max((dx * ux + dy * uy) / Math.max(ux * ux + uy * uy, 1e-6), 0), 1);
        const near = d < caster || Math.hypot(dx - t * ux, dy - t * uy, list[k + 2] - p.z) < falls;
        if (near) cast[model].push(...spot);
        shades[near ? 1 : 0].push(...spot);
        rings[Math.min(Math.floor(d / 8), 63)].push(...spot);
      }
    }
    if (cast.every((l) => !l.length)) cast[0].push(...DEEP);
    this.cast.forEach((l, n) => l.fill(cast[n], this.anchor));
    this.far.fill(rings.flat(), this.anchor);
    this.alone = shades[0].length / SPOT;
    this.boards.fill(shades.flat(), this.anchor);
    // in a thicket fewer of them get all their branches: about a third of those around is in sight
    this.close.sort((a, b) => a.d - b.d);
    let left = this.budget * 3 * zoom;
    this.reach = this.most * zoom;
    for (const { d, model } of this.close) {
      left -= this.grown[model].index.length / 3;
      if (left > 0) continue;
      this.reach = Math.min(Math.max(d / 1.1, this.most * 0.4), this.reach);
      break;
    }
    if (this.stale) this.shadows.spoil();
  }

  /** The near ones that are in sight. */
  private frame(aspect: number): void {
    const { x, y, z } = this.look;
    const lists = this.near.map((): number[] => []);
    const flat = Math.max(Math.hypot(x, y), 1e-3);
    // whoever looks up or down sees more to the left and to the right, and in the end what is behind
    const pitch = Math.asin(Math.min(Math.abs(z), 1)) + Math.atan(this.half);
    const wide = pitch > 1.4 ? Math.PI : Math.atan((this.half * aspect) / Math.cos(pitch)) + 0.2;
    this.full = this.level.value.y + 2;
    for (const { d, dx, dy, model, spot } of this.close) {
      if (d > this.full + STEP) break;
      const r = this.grown[model].half * spot[4] + 1, away = Math.hypot(dx, dy);
      const angle = Math.acos(Math.max(Math.min((-dx * x - dy * y) / (Math.max(away, 1e-3) * flat), 1), -1));
      if (away > r + STEP && angle > wide + Math.asin(Math.min(r / (away - STEP + 1e-3), 1))) continue;
      lists[model].push(...spot);
    }
    if (lists.every((l) => !l.length)) lists[0].push(...DEEP);
    this.near.forEach((l, n) => l.fill(lists[n], this.anchor));
  }
}
