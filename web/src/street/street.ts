/**
 * The neighbourhood of somebody who walks: five by five blocks that follow them. They are
 * made in a worker, live for as long as they are near, and take the place of the map there.
 */
import {
  AddEquation, AlwaysStencilFunc, BufferAttribute, BufferGeometry, Camera, CustomBlending, DataTexture, DoubleSide, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, type Object3D, OneFactor, type PerspectiveCamera,
  RawShaderMaterial, RepeatWrapping, ReplaceStencilOp, RGBAFormat, Scene, Sphere, type Texture, UnsignedByteType, Vector2, Vector3, Vector4, type WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { STREET_TILE } from '../../../shared/street.ts';
import type { City } from '../city/city.ts';
import { scouts, Thaw, warm } from '../city/warm.ts';
import { Crew } from '../city/crew.ts';
import { bake, BAKES } from './bake.ts';
import { type BlockData, ROOF_STEP, ROOFS, THING } from './block.ts';
import { BOX_VERTEX, houseFragment, WALL_VERTEX } from '../city/glsl.ts';
import { MARK_VERTEX } from '../city/marks.ts';
import { FACADE } from './facade.ts';
import { type Feet, floorOf, icyAt, roomOf } from './feet.ts';
import { Life, type LifeOptions } from './life.ts';
import { wallKinds } from './facing.ts';
import { GLOW_FRAGMENT, GLOW_VERTEX, YARD_FRAGMENT, YARD_VERTEX } from './glsl.ts';
import { BLOCK, HALL } from './plan.ts';
import { kinds } from './models.ts';
import { CAST_FRAGMENT, Shadows } from './shadows.ts';
import type { Sight } from './sights.ts';
import { boards, Signs } from './signs.ts';
import { solid } from './solid.ts';
import { STILL_FRAGMENT, STILL_VERTEX } from './still.ts';
import { Things } from './things.ts';
import { BARK_BAKES } from './treebark.ts';
import { FAR_BAKES } from './treefar.ts';
import { TREE_BOARD_FRAGMENT, TREE_BOARD_VERTEX, TREE_FAR_FRAGMENT, TREE_FAR_VERTEX, TREE_NEAR_FRAGMENT, TREE_NEAR_VERTEX, TREE_SHADE_FRAGMENT, TREE_SHADE_VERTEX } from './treeglsl.ts';
import { Trees } from './trees.ts';
import { SPRAY_BAKES } from './treesprays.ts';
import type { Net } from './traffic.ts';
import type { StreetJob } from './worker.ts';

/** Blocks along a side of the window, an odd number. */
const ROW = 5;
const HALF = (ROW - 1) / 2;
const WIDTH = ROW * BLOCK;
/** All materials repeat after so many metres. */
const PATTERN = 48;
/** Texels of the light map along a block. */
const GLOW = 128;

export interface StreetOptions {
  /** texels along a block */
  texels: number;
  /** squares of the ground mesh along a block */
  cells: number;
  /** texels along a picture of a material */
  stuff: number;
  /** texels along a picture of the shadows */
  shadow: number;
  life: LifeOptions;
  /** strips that trees leave free: before the landmarks, under the ropes */
  sights?: Sight[];
  swaths?: Sight[];
}

interface Block {
  i: number;
  j: number;
  data: BlockData;
  meshes: Mesh[];
  shades: Mesh[];
}

const mod = (a: number, n: number) => ((a % n) + n) % n;
const key = (i: number, j: number) => `${i},${j}`;

export class Street {
  /** what everything down here may ask for; houses and landmarks too */
  readonly uniforms = {
    uStuff: { value: null as Texture | null },
    uRelief: { value: null as Texture | null },
    uPlace: { value: null as Texture | null },
    uGlow: { value: null as Texture | null },
    uWrap: { value: 1 / WIDTH },
    uShadowNear: { value: null as Texture | null },
    uShadowFar: { value: null as Texture | null },
    uShadowNearAt: { value: new Matrix4() },
    uShadowFarAt: { value: new Matrix4() },
    uShadowBox: { value: new Vector4() },
  };
  /** called when something new can be seen */
  onChange = () => {};
  /** somebody is down here */
  open = false;
  /** nobody has been here yet, see settle(): blocks may be asked for, but nothing can be drawn */
  cold = true;
  private compiled: Promise<void> = Promise.resolve();
  private settling: Promise<void> | null = null;
  /** until somebody has landed for the first time */
  private thaw: Thaw | null;
  private city: City;
  private renderer: WebGLRenderer;
  private options: StreetOptions;
  private crew: Crew<StreetJob>;
  private blocks = new Map<string, Block>();
  private asked = new Set<string>();
  private arrived: { i: number; j: number; data: BlockData }[] = [];
  /** landmarks somebody has come close to; null = on its way */
  private feet = new Map<string, Feet | null>();
  private middle: [number, number] | null = null;
  private maps: DataTexture[];
  private glow: WebGLRenderTarget;
  private glowScene = new Scene();
  private glowMaterial: RawShaderMaterial;
  private camera = new Camera();
  private yard: RawShaderMaterial;
  private still: RawShaderMaterial;
  private paint: RawShaderMaterial;
  private grid: BufferAttribute;
  readonly shadows: Shadows;
  private things: Things;
  readonly signs: Signs;
  readonly life: Life;
  private trees!: Trees;
  private stillShade: RawShaderMaterial;
  private houseShades: [RawShaderMaterial, RawShaderMaterial];
  /** houses and landmarks that throw shadows, by the mesh they are copies of */
  private twins = new Map<Mesh, Mesh>();

  constructor(city: City, renderer: WebGLRenderer, base: string, options: StreetOptions) {
    [this.city, this.renderer, this.options] = [city, renderer, options];
    this.thaw = new Thaw(city.scene);
    const { texels, cells, sights = [], swaths = [] } = options;
    this.crew = new Crew(new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }));
    const { tiles, streets } = city.index;
    void this.crew.do({ kind: 'start', ground: city.ground, base, hidden: city.marks.flatMap((m) => m.ids), houses: tiles.map((t) => t.key), streets, setup: { texels, cells, sights, swaths } });

    this.maps = [texels, texels / 2, texels / 2].map((n) => {
      const t = new DataTexture(null, ROW * n, ROW * n, RGBAFormat, UnsignedByteType);
      t.wrapS = t.wrapT = RepeatWrapping;
      t.minFilter = LinearMipmapLinearFilter;
      t.magFilter = LinearFilter;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      t.generateMipmaps = true;
      // room on the graphics card, nothing to put there yet
      t.source.dataReady = false;
      t.needsUpdate = true;
      renderer.initTexture(t);
      return t;
    });
    this.uniforms.uPlace.value = this.maps[0];

    const bright = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    this.glow = new WebGLRenderTarget(ROW * GLOW, ROW * GLOW, { type: bright ? HalfFloatType : UnsignedByteType, format: RGBAFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping });
    this.uniforms.uGlow.value = this.glow.texture;
    this.glowMaterial = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: GLOW_VERTEX, fragmentShader: GLOW_FRAGMENT, uniforms: { uWrap: this.uniforms.uWrap }, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor });

    const own = () => ({ ...this.uniforms, uBlock: { value: new Vector4() }, uSlot: { value: new Vector4() } });
    // like the ground of the map: what it does not lose to a house is marked for bridges and rivers
    const marked = { stencilWrite: true, stencilFunc: AlwaysStencilFunc, stencilRef: 1, stencilZPass: ReplaceStencilOp };
    this.yard = Object.assign(city.material(YARD_VERTEX, YARD_FRAGMENT, { ...own(), uKind: { value: this.maps[1] }, uTint: { value: this.maps[2] }, uRow: { value: cells + 1 } }), marked);
    this.still = Object.assign(city.material(STILL_VERTEX, STILL_FRAGMENT, own()), { side: DoubleSide, alphaToCoverage: true });
    this.paint = Object.assign(city.material(STILL_VERTEX, STILL_FRAGMENT, own()), { alphaToCoverage: true, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -4, depthWrite: false });

    const u = this.uniforms;
    this.shadows = new Shadows(renderer, options.shadow, { near: u.uShadowNear, far: u.uShadowFar, nearAt: u.uShadowNearAt, farAt: u.uShadowFarAt, box: u.uShadowBox });
    this.thaw.scenes.push(this.shadows.scene);
    this.stillShade = Shadows.material(Object.assign(city.material(STILL_VERTEX, CAST_FRAGMENT, own()), { side: DoubleSide }));
    this.houseShades = [BOX_VERTEX, WALL_VERTEX].map((v) => Shadows.material(city.material(v, CAST_FRAGMENT, { uTile: { value: new Vector2(-1, 1) } }))) as [RawShaderMaterial, RawShaderMaterial];
    // from below one sees the inside of a roof that hangs over
    const uSigns = { value: boards(texels < 512 ? 512 : 1024) };
    this.signs = new Signs(city, renderer, u, texels < 512 ? 1536 : 2048);
    city.nearHouses = [BOX_VERTEX, WALL_VERTEX].map((v) => Object.assign(city.material(v, houseFragment(FACADE), { ...u, uSigns, uKind: { value: this.maps[1] }, uTile: { value: new Vector2(-1, 1) } }, { STREET: '' }), { side: DoubleSide })) as [RawShaderMaterial, RawShaderMaterial];
    const all = { ...kinds(), ...wallKinds() };
    this.things = new Things(city, this.shadows, u, all);
    this.life = new Life(city, this.shadows, u, all.car, (x, y) => this.crew.do<Net>({ kind: 'net', x, y }), options.life);

    const index = new Uint32Array(cells * cells * 6);
    for (let j = 0, o = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const a = j * (cells + 1) + i;
        index.set([a, a + 1, a + cells + 2, a, a + cells + 2, a + cells + 1], o);
        o += 6;
      }
    }
    this.grid = new BufferAttribute(index, 1);
  }

  /** Starts to compile all shaders of the street, beside the main thread: `made` and those whose turn comes later. */
  compile(made: RawShaderMaterial[]): void {
    this.hold();
    const { city } = this;
    // a program is found again by its text, as long as a material that has it lives: these do
    const later = [
      // the shadows of landmarks get a material each, all with the same shader
      city.material(MARK_VERTEX, CAST_FRAGMENT, {}, { SHADE: '' }),
      city.material(TREE_NEAR_VERTEX, TREE_NEAR_FRAGMENT), city.material(TREE_SHADE_VERTEX, TREE_SHADE_FRAGMENT), city.material(TREE_FAR_VERTEX, TREE_FAR_FRAGMENT), city.material(TREE_BOARD_VERTEX, TREE_BOARD_FRAGMENT),
      ...scouts([...BAKES, ...BARK_BAKES, ...SPRAY_BAKES, ...FAR_BAKES]),
    ];
    this.compiled = warm(this.renderer, [...made, ...later, this.glowMaterial]);
  }

  /** The same for whatever comes later. Whoever is drawn before their shader is ready stops the picture, even when there is nothing of them to draw. */
  async expect(made: RawShaderMaterial[]): Promise<void> {
    const late: Object3D[] = [];
    for (const scene of [this.city.scene, this.shadows.scene]) scene.traverseVisible((o) => made.includes((o as Mesh).material as RawShaderMaterial) && late.push(o));
    for (const o of late) o.visible = false;
    await warm(this.renderer, made);
    for (const o of late) o.visible = true;
  }

  /**
   * Before the first visit, while the camera stands still above the place: the graphics card finishes a shader
   * when it draws with it for the first time, so it gets its work in pieces.
   */
  settle(): Promise<void> {
    return (this.settling ??= (async () => {
      const { renderer, uniforms, city } = this;
      const { stuff, texels } = this.options;
      const picture = () => new Promise(requestAnimationFrame);
      await this.compiled;
      await picture();
      uniforms.uStuff.value = bake(renderer, stuff, false);
      await picture();
      uniforms.uRelief.value = bake(renderer, stuff, true);
      await picture();
      this.trees = new Trees(city, this.shadows, uniforms, renderer, texels < 512);
      this.thaw?.allow(this.yard, ...city.nearHouses!);
      this.cold = false;
      this.onChange();
    })());
  }

  /** Blocks around a point have been built, somebody can stand there. */
  ready(x: number, y: number): boolean {
    if (this.cold || (this.thaw && this.thaw.quiet < 4)) return false;
    const [i, j] = [Math.floor(x / BLOCK), Math.floor(y / BLOCK)];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (!this.blocks.has(key(i + di, j + dj))) return false;
    return this.city.marks.every((m) => Math.hypot(m.x - x, m.y - y) > m.radius + 12 || this.feet.get(m.id));
  }

  /** Nothing around the middle is still on its way: a film waits for it. */
  get whole(): boolean {
    return this.blocks.size === ROW * ROW && !this.arrived.length && [...this.feet.values()].every(Boolean);
  }

  /** Metres over the sea of whatever is under the feet: the ground, or the stairs of a landmark. */
  height(x: number, y: number): number {
    for (const f of this.feet.values()) {
      const z = f ? floorOf(f, x, y) : NaN;
      if (z === z) return z;
    }
    return this.city.height(x, y);
  }

  /** The same where the ground is drawn: straight from corner to corner of squares five metres wide. For whatever lies flat on it. */
  surface(x: number, y: number): number {
    const side = BLOCK / this.options.cells;
    const [i, j] = [Math.floor(x / side), Math.floor(y / side)];
    const [u, v] = [x / side - i, y / side - j];
    const [low, high] = [this.height(i * side, j * side), this.height((i + 1) * side, (j + 1) * side)];
    const third = u > v ? this.height((i + 1) * side, j * side) : this.height(i * side, (j + 1) * side);
    return u > v ? low + (third - low) * u + (high - third) * v : low + (high - third) * u + (third - low) * v;
  }

  /** Somebody stands on ice. */
  icy(x: number, y: number): boolean {
    for (const f of this.feet.values()) if (f && icyAt(f, x, y)) return true;
    return false;
  }

  /** Metres to the nearest thing that stops somebody, up to 4; 4 where nothing is known. */
  room(x: number, y: number): number {
    let least = 4;
    for (const f of this.feet.values()) if (f) least = Math.min(least, roomOf(f, x, y));
    const b = this.blocks.get(key(Math.floor(x / BLOCK), Math.floor(y / BLOCK)));
    if (!b) return least;
    const n = this.options.texels / 2;
    const [fx, fy] = [((x - b.data.x) / BLOCK) * n - 0.5, ((y - b.data.y) / BLOCK) * n - 0.5];
    const [i, j] = [Math.min(Math.max(Math.floor(fx), 0), n - 2), Math.min(Math.max(Math.floor(fy), 0), n - 2)];
    const [u, v] = [Math.min(Math.max(fx - i, 0), 1), Math.min(Math.max(fy - j, 0), 1)];
    const s = b.data.solid;
    const k = j * n + i;
    return Math.min(least, ((s[k] * (1 - u) + s[k + 1] * u) * (1 - v) + (s[k + n] * (1 - u) + s[k + n + 1] * u) * v) / 64);
  }

  /** In front of the nearest doors of the metro, with the back to them; null where there are none within a few steps. */
  exit(x: number, y: number): { x: number; y: number; heading: number } | null {
    let least = 14;
    let out = null;
    for (const { data } of this.blocks.values()) {
      const m = data.things.metro ?? [];
      for (let k = 0; k < m.length; k += THING) {
        const [mx, my, , turn, , , sort] = m.subarray(k, k + THING);
        const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
        // a column with an M has no doors, those of a pavilion are half of its length away from its middle
        const door = sort === 1 ? HALL[1] / 2 : 0;
        const d = Math.hypot(mx + sin * door - x, my + cos * door - y);
        if (!sort || d > least) continue;
        least = d;
        out = { x: mx + sin * (door + 3.4), y: my + cos * (door + 3.4), heading: ((turn * 180) / Math.PI + 360) % 360 };
      }
    }
    return out;
  }

  /** What feet stand on. */
  floor(x: number, y: number): 'stone' | 'grass' | 'earth' {
    const b = this.blocks.get(key(Math.floor(x / BLOCK), Math.floor(y / BLOCK)));
    if (!b) return 'earth';
    const n = this.options.texels;
    const at = (size: number) => 4 * (Math.min(Math.floor(((y - b.data.y) / BLOCK) * size), size - 1) * size + Math.min(Math.floor(((x - b.data.x) / BLOCK) * size), size - 1));
    const [k, h] = [at(n), at(n / 2)];
    const { near, kind } = b.data;
    if (near[k] > 127 || near[k + 1] > 127) return kind[h] > 127 ? 'earth' : 'stone';
    return near[k + 3] > 127 ? 'grass' : 'earth';
  }

  /** Metres to the nearest aryk or river, 99 where there is none around. */
  water(x: number, y: number): number {
    const n = this.options.texels / 2;
    for (const r of [0.4, 1.5, 2.6, 4, 5.5, 7.5, 10]) {
      for (let i = 0; i < 12; i++) {
        const [px, py] = [x + Math.sin((i * Math.PI) / 6) * r, y + Math.cos((i * Math.PI) / 6) * r];
        const b = this.blocks.get(key(Math.floor(px / BLOCK), Math.floor(py / BLOCK)));
        const cut = b ? b.data.kind[4 * (Math.min(Math.floor(((py - b.data.y) / BLOCK) * n), n - 1) * n + Math.min(Math.floor(((px - b.data.x) / BLOCK) * n), n - 1)) + 2] : 128;
        if (cut < 82 || cut > 191) return r;
      }
    }
    return 99;
  }

  /** 0..1: how many trees stand within 40 metres. */
  leaves(x: number, y: number): number {
    let n = 0;
    for (const b of this.blocks.values()) {
      if (Math.abs(b.data.x + BLOCK / 2 - x) > BLOCK / 2 + 40 || Math.abs(b.data.y + BLOCK / 2 - y) > BLOCK / 2 + 40) continue;
      const trees = b.data.things.tree ?? [];
      for (let k = 0; k < trees.length; k += THING) if (Math.hypot(trees[k] - x, trees[k + 1] - y) < 40) n++;
    }
    return Math.min(n / 26, 1);
  }

  /** Metres from the ground to the highest roof at a place, 0 where nothing stands or nothing is known. */
  roof(x: number, y: number): number {
    const b = this.blocks.get(key(Math.floor(x / BLOCK), Math.floor(y / BLOCK)));
    // the ice of Medeu lies open in the middle of its stands
    if (!b || this.icy(x, y)) return 0;
    const [i, j] = [Math.floor(((x - b.data.x) / BLOCK) * ROOFS), Math.floor(((y - b.data.y) / BLOCK) * ROOFS)];
    return b.data.roofs[Math.min(j, ROOFS - 1) * ROOFS + Math.min(i, ROOFS - 1)] * ROOF_STEP;
  }

  /** Call every frame. Asks for what is missing around a point and shows what has arrived. `far` = nobody is near enough yet to see any of it. */
  update(x: number, y: number, camera: PerspectiveCamera, dt = 0, far = false): void {
    this.open = true;
    const m = this.middle;
    // whoever walks along a border does not make the window jump
    if (!m || Math.abs(x / BLOCK - m[0] - 0.5) > 0.62 || Math.abs(y / BLOCK - m[1] - 0.5) > 0.62) {
      this.middle = [Math.floor(x / BLOCK), Math.floor(y / BLOCK)];
      for (const [k, b] of this.blocks) if (!this.near(b.i, b.j)) this.drop(k, b);
      this.arrived = this.arrived.filter((b) => this.near(b.i, b.j));
      this.frame();
    }
    if (this.cold || far) return this.ask(x, y);
    // two a frame: more of them would be felt
    const now = this.arrived.splice(0, 2);
    now.forEach((b, n) => this.add(b.i, b.j, b.data, n === now.length - 1));
    if (now.length) {
      this.frame();
      this.light();
      this.onChange();
    }
    this.ask(x, y);
    this.follow(x, y);
    this.life.update(dt, x, y, camera);
    this.draw(camera);
  }

  /** Somebody will come there next: the plan of the place is unpacked already now. */
  ahead(x: number, y: number): void {
    const key = `${Math.floor(x / STREET_TILE)}_${Math.floor(y / STREET_TILE)}`;
    if (this.city.index.streets.includes(key)) void this.crew.do<Net>({ kind: 'net', x: Math.floor(x / STREET_TILE), y: Math.floor(y / STREET_TILE) }).catch(() => {});
  }

  /** Something new may be in the scene already, but not in the picture. */
  hold(): void {
    this.thaw?.hold();
  }

  /** Somebody has landed: whatever is new from now on is drawn at once. */
  arrive(): void {
    if (!this.thaw) return;
    this.thaw.end();
    this.thaw = null;
    // whatever had to wait for its turn throws a shadow as well
    this.shadows.spoil();
  }

  /** What depends on where the eye is: which things are near, where shadows fall. */
  private draw(camera: PerspectiveCamera): void {
    this.things.update(camera);
    this.trees.update(camera);
    this.signs.update(camera);
    if (this.thaw) {
      this.thaw.step();
      this.shadows.spoil();
    }
    const e = camera.matrixWorld.elements;
    const flat = Math.hypot(e[8], e[9]) || 1;
    const { uSun, uSunLight } = this.city.uniforms;
    this.shadows.update(camera.position, new Vector3(-e[8] / flat, -e[9] / flat, 0), uSun.value, uSun.value.z > 0.02 && uSunLight.value.x > 0.02);
  }

  /** Houses near the walker throw shadows: copies of the tiles of the city. */
  private follow(x: number, y: number): void {
    const near = new Set<Mesh>();
    this.city.tiles.forEach((t) => {
      if (!t) return;
      const d = Math.max(t.info.x - x, x - t.info.x - 2000, t.info.y - y, y - t.info.y - 2000);
      this.city.dress(t, d < 140);
      if (d < 420) for (const m of t.meshes) near.add(m);
    });
    for (const m of this.city.marks) if (m.mesh && Math.hypot(m.x - x, m.y - y) < 420 + m.radius + m.height) near.add(m.mesh);
    for (const [m, twin] of this.twins) {
      if (near.has(m)) continue;
      this.shadows.remove(twin);
      this.twins.delete(m);
    }
    for (const m of near) {
      if (this.twins.has(m)) continue;
      const g = m.geometry;
      const material = g.hasAttribute('aSpot') ? this.markShade(m) : this.houseShades[g.hasAttribute('aNear') ? 0 : 1];
      this.twins.set(m, this.shadows.add(g, material, m.matrix));
    }
  }

  private markShade(m: Mesh): RawShaderMaterial {
    const { uPlace, uColour, uGlow } = (m.material as RawShaderMaterial).uniforms;
    const material = Shadows.material(Object.assign(this.city.material(MARK_VERTEX, CAST_FRAGMENT, { uPlace, uColour, uGlow }, { SHADE: '' }), { side: DoubleSide }));
    return material;
  }

  /** For stand.ts: a block that did not come from the worker, and a look at it. */
  put(i: number, j: number, data: BlockData): void {
    this.arrive();
    this.middle ??= [0, 0];
    this.add(i, j, data, true);
    this.frame();
    this.light();
  }
  stand(camera: PerspectiveCamera): void {
    this.draw(camera);
  }

  /** Back to the map. */
  leave(): void {
    this.open = false;
    this.middle = null;
    this.arrived = [];
    for (const [k, b] of this.blocks) this.drop(k, b);
    // nobody looks for what is near any more: without this the map would go on drawing the last street
    this.things.clear();
    this.signs.clear();
    if (!this.cold) this.trees.clear();
    this.life.leave();
    for (const t of this.city.tiles) if (t) this.city.dress(t, false);
    this.city.uniforms.uWindow.value.set(0, 0, 0, 0);
  }

  private near(i: number, j: number): boolean {
    return !!this.middle && Math.abs(i - this.middle[0]) <= HALF && Math.abs(j - this.middle[1]) <= HALF;
  }

  private ask(x: number, y: number): void {
    for (const m of this.city.marks) {
      if (this.feet.has(m.id) || Math.hypot(m.x - x, m.y - y) > m.radius + 200) continue;
      this.feet.set(m.id, null);
      this.crew.do<Feet>({ kind: 'feet', id: m.id, x: m.x, y: m.y, radius: m.radius }).then(
        (f) => {
          this.feet.set(m.id, f);
          this.onChange();
        },
        () => this.feet.delete(m.id),
      );
    }
    const [ci, cj] = this.middle!;
    while (this.asked.size < 3) {
      let best: [number, number] | null = null;
      let least = Infinity;
      for (let j = cj - HALF; j <= cj + HALF; j++) {
        for (let i = ci - HALF; i <= ci + HALF; i++) {
          const k = key(i, j);
          if (this.blocks.has(k) || this.asked.has(k) || this.arrived.some((b) => b.i === i && b.j === j)) continue;
          const d = Math.hypot((i + 0.5) * BLOCK - x, (j + 0.5) * BLOCK - y);
          if (d < least) [least, best] = [d, [i, j]];
        }
      }
      if (!best) return;
      const [i, j] = best;
      this.asked.add(key(i, j));
      void this.crew
        .do<BlockData>({ kind: 'block', x: i, y: j })
        .then((data) => {
          if (this.near(i, j)) this.arrived.push({ i, j, data });
          this.onChange();
        })
        .finally(() => this.asked.delete(key(i, j)));
    }
  }

  private add(i: number, j: number, data: BlockData, last: boolean): void {
    const { texels, cells } = this.options;
    const [si, sj] = [mod(i, ROW), mod(j, ROW)];
    [data.near, data.kind, data.tint].forEach((bytes, n) => {
      const size = n ? texels / 2 : texels;
      const piece = new DataTexture(bytes, size, size, RGBAFormat, UnsignedByteType);
      const map = this.maps[n];
      map.generateMipmaps = last;
      this.renderer.copyTextureToTexture(piece, map, null, new Vector2(si * size, sj * size));
      map.generateMipmaps = true;
      piece.dispose();
    });

    const block: Block = { i, j, data, meshes: [], shades: [] };
    const middle = new Vector3(BLOCK / 2, BLOCK / 2, 2);
    let rise = 0;
    for (let k = 0; k < data.ground.length; k += 4) rise = Math.max(rise, Math.abs(data.ground[k]));
    const sphere = new Sphere(middle, Math.hypot(BLOCK / 2, BLOCK / 2, rise) + 3);
    const place = new Vector4(data.x, data.y, data.z, BLOCK / cells);
    const slot = new Vector4(si / ROW, sj / ROW, mod(data.x, PATTERN), mod(data.y, PATTERN));
    const mesh = (g: BufferGeometry, material: RawShaderMaterial, order: number) => {
      g.boundingSphere = sphere;
      const m = new Mesh(g, material);
      m.position.set(data.x, data.y, data.z);
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      m.renderOrder = order;
      m.onBeforeRender = (_r, _s, _c, _g, used) => {
        const u = (used as RawShaderMaterial).uniforms;
        (u.uBlock.value as Vector4).copy(place);
        (u.uSlot?.value as Vector4 | undefined)?.copy(slot);
        (used as RawShaderMaterial).uniformsNeedUpdate = true;
      };
      this.city.scene.add(m);
      block.meshes.push(m);
    };
    const ground = new BufferGeometry();
    ground.setAttribute('aHeight', new BufferAttribute(data.ground, 4));
    ground.setIndex(this.grid);
    mesh(ground, this.yard, 1);
    if (data.still.index.length) {
      const g = solid(data.still);
      mesh(g, this.still, 0.5);
      const twin = this.shadows.add(g, this.stillShade, block.meshes[1].matrix);
      twin.onBeforeRender = block.meshes[1].onBeforeRender;
      block.shades.push(twin);
    }
    this.things.add(key(i, j), data.things);
    const across = 2000 / BLOCK;
    const tile = `${Math.floor(i / across)}_${Math.floor(j / across)}`;
    this.signs.add(key(i, j), data.signs, data.plates, this.city.index?.tiles.findIndex((t) => t.key === tile) ?? -1);
    this.trees.add(key(i, j), data.things.tree ?? new Float32Array(0));
    this.life.add(key(i, j), data);
    if (data.marks.index.length) mesh(solid(data.marks), this.paint, 1.5);
    this.blocks.set(key(i, j), block);
  }

  private drop(k: string, b: Block): void {
    for (const m of b.meshes) {
      this.city.scene.remove(m);
      // the grid belongs to all of them
      if (m.geometry.index === this.grid) m.geometry.setIndex(null);
      m.geometry.dispose();
    }
    for (const m of b.shades) this.shadows.remove(m);
    this.things.remove(k);
    this.signs.remove(k);
    this.trees.remove(k);
    this.life.remove(k);
    this.blocks.delete(k);
  }

  /** The largest rectangle around the middle that is complete: there the map steps back. */
  private frame(): void {
    const [ci, cj] = this.middle!;
    let best = [0, 0, 0, 0];
    let most = 0;
    for (let w = 0; w <= HALF; w++) for (let e = 0; e <= HALF; e++) for (let s = 0; s <= HALF; s++) for (let n = 0; n <= HALF; n++) {
      const size = (w + e + 1) * (s + n + 1);
      if (size <= most) continue;
      let whole = true;
      for (let j = cj - s; j <= cj + n && whole; j++) for (let i = ci - w; i <= ci + e && whole; i++) whole = this.blocks.has(key(i, j));
      if (whole) [most, best] = [size, [ci - w, cj - s, ci + e + 1, cj + n + 1]];
    }
    this.city.uniforms.uWindow.value.set(best[0] * BLOCK, best[1] * BLOCK, best[2] * BLOCK, best[3] * BLOCK);
    for (const b of this.blocks.values()) {
      const shown = b.i >= best[0] && b.i < best[2] && b.j >= best[1] && b.j < best[3];
      for (const m of b.meshes) m.visible = shown;
    }
  }

  /** Paints the light of all lamps of the window from above. */
  private light(): void {
    const lamps: number[] = [];
    const colours: number[] = [];
    for (const { data } of this.blocks.values()) {
      const lamp = data.things.lamp ?? new Float32Array(0);
      for (let k = 0; k < lamp.length; k += THING) {
        const [x, y, , turn, , , tall] = lamp.subarray(k, k + THING);
        // the head hangs over the road
        const arm = tall < 7.5 ? 1.2 : 1.9;
        lamps.push(x + Math.sin(turn) * arm, y + Math.cos(turn) * arm, tall * 2.6, tall < 7.5 ? 0.85 : 1.35);
        colours.push(...(tall < 8.5 ? [1, 0.6, 0.27] : [1, 0.79, 0.53]));
      }
      const low = data.things.parklamp ?? new Float32Array(0);
      for (let k = 0; k < low.length; k += THING) {
        lamps.push(low[k], low[k + 1], 11, 0.8);
        colours.push(1, 0.72, 0.42);
      }
    }
    for (const { data } of this.blocks.values()) {
      const shops = data.things.shoplight ?? new Float32Array(0);
      for (let k = 0; k < shops.length; k += THING) {
        lamps.push(shops[k], shops[k + 1], 7.5, 0.62);
        colours.push(1, 0.84, 0.62);
      }
    }
    const before = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.glow);
    this.renderer.setClearColor(0, 0);
    this.renderer.clear();
    if (lamps.length) {
      const g = new InstancedBufferGeometry();
      g.setAttribute('aLamp', new InstancedBufferAttribute(Float32Array.from(lamps), 4, false, 9));
      g.setAttribute('aColour', new InstancedBufferAttribute(Float32Array.from(colours), 3, false, 9));
      g.setIndex([0, 1, 2, 2, 1, 3]);
      g.instanceCount = (lamps.length / 4) * 9;
      const m = new Mesh(g, this.glowMaterial);
      m.frustumCulled = false;
      this.glowScene.add(m);
      this.renderer.render(this.glowScene, this.camera);
      this.glowScene.remove(m);
      g.dispose();
    }
    this.renderer.setRenderTarget(before);
  }
}
