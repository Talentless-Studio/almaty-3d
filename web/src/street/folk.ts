/** People who walk and stand about, and their animals. Knows how they look and move, not where they go. */
import { BufferAttribute, DoubleSide, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Matrix4, Mesh, type RawShaderMaterial, type Scene } from 'three';
import type { City } from '../city/city.ts';
import { BODIES, DOGS, EXTRAS, FAR, type FigureData, HEADS } from './folk-body.ts';
import { FOLK_FRAGMENT, FOLK_VERTEX, GUEST_FRAGMENT, STRIDE, TREAD_FRAGMENT, TREAD_VERTEX } from './folk-glsl.ts';
import { type Guest, guestBody, GUESTS, MANNERS } from './folk-guests.ts';
import type { Shadows } from './shadows.ts';
import { laid } from './vehicle-ground.ts';

/**
 * x, y, z of the feet, turned clockwise from north, size (1 = grown up; less than nothing = sits,
 * then x, y, z is the ground under the hips), look 0..1 (who it is and what they wear; from 1 on
 * a dog, from 10 on a guest: 10 + the index in GUESTS), metres walked so far, metres a second
 */
export const PERSON = 8;

/** Farther away nobody sees fingers and faces, metres; how many may be near at the same time; how far a shadow is seen. */
const CLOSE = 30;
const MOST = 40;
const TREAD = 110;

const FIGURES = { ...BODIES, ...HEADS, ...EXTRAS, ...DOGS, farTrousers: FAR.trousers, farCoat: FAR.coat, farSkirt: FAR.skirt };
type Name = keyof typeof FIGURES | Guest | `far ${Guest}`;
const isGuest = (name: Name): name is Guest | `far ${Guest}` => !(name in FIGURES);

type Colour = readonly [number, number, number];
/** weight, colour */
type Palette = readonly (readonly [number, Colour])[];
const WHITE: Colour = [0.6, 0.6, 0.58];
const BLACK: Colour = [0.014, 0.014, 0.016];
const GREY: Colour = [0.22, 0.225, 0.23];
const NAVY: Colour = [0.016, 0.026, 0.07];
const BEIGE: Colour = [0.36, 0.29, 0.2];
const COAL: Colour = [0.045, 0.047, 0.052];
const LIGHT: Palette = [[24, WHITE], [17, BLACK], [9, GREY], [9, NAVY], [7, [0.05, 0.12, 0.3]], [6, [0.26, 0.38, 0.52]], [5, [0.3, 0.025, 0.025]], [5, [0.085, 0.095, 0.045]], [6, BEIGE], [4, [0.4, 0.23, 0.04]], [4, [0.47, 0.22, 0.24]], [3, [0.2, 0.36, 0.28]], [2, [0.27, 0.21, 0.36]]];
const DARK: Palette = [[42, BLACK], [15, COAL], [13, NAVY], [7, [0.04, 0.045, 0.026]], [5, [0.085, 0.012, 0.018]], [5, [0.07, 0.042, 0.026]], [4, BEIGE], [4, GREY], [2, WHITE], [2, [0.25, 0.02, 0.02]], [1, [0.02, 0.1, 0.26]]];
const HALF: Palette = [[24, BLACK], [14, COAL], [13, NAVY], [9, [0.085, 0.095, 0.045]], [11, BEIGE], [8, GREY], [6, [0.05, 0.11, 0.24]], [5, [0.16, 0.02, 0.025]], [5, WHITE], [5, [0.13, 0.075, 0.04]]];
const YOUNG: Palette = [[20, [0.42, 0.03, 0.03]], [18, [0.03, 0.14, 0.42]], [14, [0.52, 0.32, 0.03]], [14, [0.5, 0.17, 0.27]], [10, [0.05, 0.27, 0.13]], [12, NAVY], [12, WHITE]];
const JEANS: Palette = [[34, [0.055, 0.085, 0.15]], [24, [0.022, 0.032, 0.06]], [12, [0.17, 0.235, 0.32]], [18, BLACK], [12, GREY]];
const TROUSERS: Palette = [[38, BLACK], [20, COAL], [14, NAVY], [12, BEIGE], [9, GREY], [7, [0.06, 0.06, 0.035]]];
const DRESSES: Palette = [[16, [0.36, 0.035, 0.04]], [15, NAVY], [14, WHITE], [12, BLACK], [10, [0.05, 0.16, 0.13]], [9, [0.45, 0.26, 0.05]], [9, [0.44, 0.2, 0.24]], [8, [0.12, 0.2, 0.42]], [7, [0.3, 0.36, 0.2]]];
const HAIR: Palette = [[46, [0.011, 0.0085, 0.0075]], [29, [0.025, 0.015, 0.01]], [12, [0.055, 0.032, 0.018]], [8, [0.125, 0.075, 0.04]], [5, [0.32, 0.22, 0.12]]];
const BAGS: Palette = [[34, BLACK], [16, COAL], [12, NAVY], [10, [0.1, 0.052, 0.026]], [9, BEIGE], [8, [0.24, 0.02, 0.02]], [6, WHITE], [5, [0.03, 0.14, 0.13]]];
const SHOPS: Palette = [[45, WHITE], [20, [0.5, 0.33, 0.17]], [12, [0.04, 0.3, 0.12]], [12, [0.48, 0.05, 0.04]], [11, [0.55, 0.42, 0.04]]];
const FURS: Palette = [[30, [0.3, 0.19, 0.09]], [24, [0.025, 0.021, 0.019]], [18, [0.42, 0.37, 0.3]], [16, [0.13, 0.075, 0.04]], [12, [0.2, 0.19, 0.18]]];

/** What an arm does, for the shader: 0 swings, 1 holds a phone, 2 an umbrella, 3 hand in the pocket, 4 carries something, 5 folded, 6 on a stick, 7 waves, 8 held out with a dish or a coat on it, 9 leads somebody by a rope. */
const ARMS = { swing: 0, phone: 1, umbrella: 2, pocket: 3, load: 4, folded: 5, stick: 6 } as const;
type Arm = keyof typeof ARMS;

type Season = 'winter' | 'between' | 'summer';

/** Somebody, once it is clear who they are. */
interface Somebody {
  near: Name[];
  far: Name;
  ink: [number, number, number, number];
  inkFar: [number, number, number, number];
  kind: [number, number, number, number];
  dice: number;
  /** women are a little smaller than men */
  tall: number;
  /** a phone comes out when they stop */
  waits: Name[];
  walks: Name[];
  /** what their shadow looks like: 0 trousers, 1 skirt or coat, 2 a dog, less than nothing: see Manner in folk-guests.ts */
  cloth: number;
  /** a dog of their own */
  dog: Somebody | null;
}

const pack = ([r, g, b]: Colour, k = 1) => {
  // washed a few times
  const grey = 0.35 * r + 0.5 * g + 0.15 * b;
  const byte = (v: number) => Math.round(Math.sqrt(Math.min((v * 0.86 + grey * 0.14) * k, 1)) * 255);
  return byte(r) * 65536 + byte(g) * 256 + byte(b);
};

/** Dice that always fall the same way for one look. */
const diceOf = (look: number) => {
  let seed = Math.floor(look * 4294967) + 1;
  return () => {
    seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d);
    seed = Math.imul(seed ^ (seed >>> 12), 0x297a2d39);
    seed ^= seed >>> 15;
    return (seed >>> 0) / 4294967296;
  };
};

function dogOf(look: number, led: boolean): Somebody {
  const dice = diceOf(look + 3.7);
  dice();
  const pick = picker(dice);
  const fur = pack(pick(FURS), 0.8 + 0.4 * dice());
  // yard dogs are big or middling, on a leash there are small ones too
  const tall = led ? 0.62 + 0.55 * dice() : 0.85 + 0.35 * dice();
  const ink: Somebody['ink'] = [fur, fur, fur, fur];
  const name = led ? 'led' : 'dog';
  return { near: [name], far: name, ink, inkFar: ink, kind: [0, 0.9 + 0.45 * dice(), led ? 1 : 0, 0], dice: dice(), tall: led ? 1 : tall, waits: [], walks: [], cloth: 2, dog: null };
}

const picker = (dice: () => number) => (from: Palette): Colour => {
  let left = dice() * from.reduce((sum, [w]) => sum + w, 0);
  return from.find(([w]) => (left -= w) < 0)?.[1] ?? from[0][1];
};

function personOf(look: number, child: boolean, season: Season, rain: boolean, seated: boolean): Somebody {
  const dice = diceOf(look);
  dice();
  const pick = picker(dice);
  const chance = (p: number) => dice() < p;
  const woman = chance(0.52);
  const old = !child && chance(0.13) ? 0.45 + 0.55 * dice() : 0;
  const shade = 0.8 + 0.4 * dice();
  const [d1, d2, d3, d4] = [dice(), dice(), dice(), dice()];
  let body: keyof typeof BODIES;
  let head: keyof typeof HEADS;
  let top: Colour;
  let low: Colour = pick(TROUSERS);
  if (season === 'winter') {
    body = d1 < (woman ? 0.72 : 0.36) + old * 0.2 ? 'coat' : 'jacket';
    top = pick(child ? YOUNG : DARK);
  } else if (season === 'between') {
    body = d1 < 0.3 ? 'jacket' : d1 < (woman ? 0.52 : 0.4) ? 'coat' : 'shirt';
    top = pick(child ? YOUNG : HALF);
  } else {
    body = woman ? (d1 < 0.36 ? 'dress' : d1 < 0.7 ? 'tee' : d1 < 0.86 || old ? 'skirt' : 'shirt') : d1 < 0.17 && !old ? 'shorts' : d1 < 0.68 ? 'tee' : 'shirt';
    if (child && body === 'skirt') body = 'dress';
    top = pick(child ? YOUNG : body === 'dress' ? DRESSES : LIGHT);
  }
  if (body === 'tee') low = pick(JEANS);
  if (body === 'skirt') low = pick(chance(0.6) ? TROUSERS : DRESSES);
  if (woman) {
    head = season === 'winter' ? (d2 < 0.5 ? 'hat' : d2 < 0.62 ? 'hood' : d2 < 0.74 ? 'scarf' : 'long') : d2 < 0.12 + old * 0.4 || (body === 'skirt' && d2 < 0.5) ? 'scarf' : d3 < 0.5 ? 'long' : d3 < 0.75 ? 'tail' : 'bun';
    if (old && head === 'long') head = 'bun';
  } else head = season === 'winter' ? (d2 < 0.62 ? 'hat' : d2 < 0.76 ? 'hood' : 'short') : d2 < 0.17 ? 'cap' : 'short';
  if (head === 'hood' && body !== 'coat' && body !== 'jacket') head = 'short';
  if (rain && season !== 'winter' && (body === 'coat' || body === 'jacket') && d2 < 0.4) head = 'hood';
  const hair: Colour = old > 0.5 || (old && d3 < 0.6) ? [0.3 + 0.22 * d4, 0.3 + 0.21 * d4, 0.29 + 0.2 * d4] : pick(HAIR);

  // ---- what they carry
  const near: Name[] = [body, head];
  const [waits, walks]: Name[][] = [[], []];
  let [walkR, walkL, waitR, waitL]: Arm[] = ['swing', 'swing', 'swing', 'swing'];
  let extra: Colour = pick(head === 'scarf' ? DRESSES : season === 'winter' ? HALF : LIGHT);
  const umbrella = rain && !child && d4 < 0.62 && head !== 'hood';
  if (umbrella) {
    near.push('umbrella');
    walkR = waitR = 'umbrella';
    if (head === 'hat' || head === 'cap') near[1] = woman ? 'long' : 'short';
    if (near[1] !== 'scarf') extra = pick(chance(0.7) ? BAGS : YOUNG);
  } else if (old > 0.75 && chance(0.6)) {
    near.push('stick');
    walkR = waitR = 'stick';
  } else if (d3 < 0.13 && !child) {
    near.push('bag');
    walkR = waitR = 'load';
    if (head !== 'hat' && head !== 'scarf' && head !== 'cap') extra = pick(SHOPS);
  } else {
    if ((d3 < 0.33 && !old) || (child && d3 < 0.6)) {
      near.push('backpack');
      if (head !== 'hat' && head !== 'scarf' && head !== 'cap') extra = pick(child ? YOUNG : BAGS);
    } else if (woman && !child && d3 < 0.75) {
      near.push('handbag');
      if (head !== 'hat' && head !== 'scarf') extra = pick(BAGS);
    }
    if (!child && !old && d4 < 0.13) walkR = 'phone';
    if (!child && d4 < 0.42 && old < 0.6) waitR = 'phone';
    else if (d4 < 0.55) waitR = waitL = 'folded';
    else if (d4 < 0.85) waitR = waitL = 'pocket';
    if (season === 'winter' && d4 > 0.45) walkR = walkL = 'pocket';
    if (walkR === 'phone') walks.push('phone');
    if (waitR === 'phone') waits.push('phone');
  }
  if (seated) {
    // what they carry stands next to the bench
    if (waitR !== 'phone' && waitR !== 'umbrella') waitR = waitL = 'swing';
    near.splice(0, near.length, ...near.filter((n) => n !== 'bag' && n !== 'stick' && n !== 'backpack'));
  }
  const long = body === 'coat' || body === 'dress' || body === 'skirt';
  const [cTop, cLow, cHair, cExtra] = [pack(top, shade), pack(low, shade), pack(hair), pack(extra)];
  const covered = head === 'hat' || head === 'scarf' || head === 'cap' ? cExtra : head === 'hood' ? cTop : cHair;
  const kind: Somebody['kind'] = [Number(woman) * (child ? 0.3 : 1), (woman ? 0.92 : 0.97) + 0.2 * dice() ** 2 + (old || d1 > 0.85 ? 0.08 : 0), ARMS[walkR] + 10 * ARMS[walkL] + 100 * ARMS[waitR] + 1000 * ARMS[waitL], old];
  return {
    near, far: body === 'coat' ? 'farCoat' : long ? 'farSkirt' : 'farTrousers', ink: [cTop, cLow, cHair, cExtra], inkFar: [cTop, body === 'dress' ? cTop : cLow, covered, cExtra],
    kind, dice: dice(), tall: woman && !child ? 0.95 : 1.02, waits, walks, cloth: Number(long),
    dog: !child && !umbrella && !seated && walkR === 'swing' && chance(0.045) ? dogOf(look, true) : null,
  };
}

/** They never change: neither with the season nor with the light. */
const guests = GUESTS.map((name, i): Somebody => {
  const { knees, stoop, nod, arms, wide, old, does, tall, cloth } = MANNERS[name];
  const ink: Somebody['ink'] = [i, stoop, nod, arms];
  return { near: [name], far: `far ${name}`, ink, inkFar: ink, kind: [knees, 1 + wide / 0.13, does[2] + 10 * does[3] + 100 * does[0] + 1000 * does[1], old], dice: 0.31 + 0.07 * i, tall, waits: [], walks: [], cloth, dog: null };
});

/** Metres a second somebody walks by themselves, neither in a hurry nor idle. */
export function pace(look: number, size: number): number {
  if (look >= 10) return MANNERS[GUESTS[Math.floor(look) - 10]].pace;
  if (look >= 1) return 1.7;
  const who = personOf(look, size < 0.88, 'between', false, false);
  return 1.3 * Math.sqrt(size) * (1 - 0.32 * who.kind[3]) * (0.93 + 0.14 * who.dice);
}

const ROOM = 16;
/** Many copies of one figure, four numbers a name each. */
export class Swarm {
  n = 0;
  readonly mesh: Mesh;
  private geometry = new InstancedBufferGeometry();
  private buffer!: InstancedInterleavedBuffer;
  private names: string[];
  private wide: number;

  constructor(scene: Scene, material: RawShaderMaterial, order: number, names: string[], fill: (g: InstancedBufferGeometry) => void) {
    [this.names, this.wide] = [names, names.length * 4];
    fill(this.geometry);
    this.grow(ROOM);
    this.mesh = new Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  private grow(n: number): void {
    const old = this.buffer?.array;
    this.geometry.dispose();
    this.buffer = new InstancedInterleavedBuffer(new Float32Array(n * this.wide), this.wide);
    this.buffer.setUsage(DynamicDrawUsage);
    if (old) this.buffer.array.set(old);
    this.names.forEach((name, i) => this.geometry.setAttribute(name, new InterleavedBufferAttribute(this.buffer, 4, 4 * i)));
  }

  put(row: Float32Array): void {
    if ((this.n + 1) * this.wide > this.buffer.array.length) this.grow(this.n * 2);
    this.buffer.array.set(row, this.n++ * this.wide);
  }

  show(at: Matrix4): void {
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.n * this.wide);
    this.buffer.needsUpdate = true;
    this.geometry.instanceCount = this.n;
    this.mesh.matrix.copy(at);
    this.mesh.matrixWorld.copy(at);
    this.n = 0;
  }
}

export class Folk {
  private city: City;
  private material: RawShaderMaterial;
  private rare: RawShaderMaterial;
  private swarms = new Map<Name, Swarm>();
  private treads: Swarm;
  private known = new Map<number, Somebody>();
  private when = '';
  private row = new Float32Array(16);
  private tread = new Float32Array(12);
  private anchor = new Matrix4();
  /** metres: comes closer when too many people are near */
  private close = CLOSE;

  constructor(city: City, _shadows: Shadows, uniforms: Record<string, { value: unknown }>) {
    this.city = city;
    this.material = Object.assign(city.material(FOLK_VERTEX, FOLK_FRAGMENT, uniforms), { side: DoubleSide });
    this.rare = Object.assign(city.material(FOLK_VERTEX, GUEST_FRAGMENT, uniforms, { GUEST: '' }), { side: DoubleSide });
    this.treads = new Swarm(city.scene, laid(city.material(TREAD_VERTEX, TREAD_FRAGMENT, uniforms)), 1.7, ['aSpot', 'aGait', 'aTread'], (g) => {
      g.setAttribute('aCorner', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
    });
  }

  private swarm(name: Name): Swarm {
    let s = this.swarms.get(name);
    if (!s) {
      const guest = isGuest(name);
      const f: FigureData = guest ? guestBody(name.replace('far ', '') as Guest, !name.startsWith('far')) : FIGURES[name]();
      s = new Swarm(this.city.scene, guest ? this.rare : this.material, 0.45, ['aSpot', 'aGait', 'aInk', 'aKind'], (g) => {
        g.setAttribute('aPlace', new BufferAttribute(f.place, 3));
        g.setAttribute('aFace', new BufferAttribute(f.face, 4));
        g.setAttribute('aBone', new BufferAttribute(f.bone, 4));
        g.setAttribute('aRun', new BufferAttribute(f.run, 2));
        g.setIndex(new BufferAttribute(f.index, 1));
      });
      this.swarms.set(name, s);
    }
    return s;
  }

  private somebody(look: number, size: number): Somebody {
    if (look >= 10) return guests[Math.floor(look) - 10];
    const key = Math.abs(size) < 0.88 ? -look - 1 : size < 0 ? look + 10 : look;
    let who = this.known.get(key);
    if (!who) {
      const [season, rain] = this.when.split(' ');
      who = look >= 1 ? dogOf(look, false) : personOf(look, Math.abs(size) < 0.88, season as Season, rain === 'rain', size < 0);
      if (this.known.size > 2000) this.known.clear();
      this.known.set(key, who);
    }
    return who;
  }

  /** Draws these people from now on; called every frame, the list is `n` times PERSON numbers in metres of the map. */
  draw(list: Float32Array, n: number): void {
    const { city, row, tread } = this;
    const { uEye, uGrass, uLeaf, uAir } = city.uniforms;
    // they dress for the weather
    const when = `${uGrass.value.w < 700 ? 'winter' : uLeaf.value.w > 0.93 ? 'summer' : 'between'} ${uAir.value.w > 0.3 && uGrass.value.w > 700 ? 'rain' : 'dry'}`;
    if (when !== this.when) {
      this.when = when;
      this.known.clear();
    }
    const eye = uEye.value;
    const [ax, ay, az] = [Math.round(eye.x), Math.round(eye.y), Math.round(eye.z)];
    let near = 0;
    for (let i = 0, k = 0; i < n; i++, k += PERSON) {
      const [x, y, z, turn, size, look, walked, speed] = [list[k], list[k + 1], list[k + 2], list[k + 3], list[k + 4], list[k + 5], list[k + 6], list[k + 7]];
      const who = this.somebody(look, size);
      const far = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
      const close = far < (look < 10 ? this.close : CLOSE);
      near += Number(close);
      row[0] = x - ax;
      row[1] = y - ay;
      row[2] = z - az;
      row[3] = turn;
      this.gait(who, size, walked, speed);
      row.set(close ? who.ink : who.inkFar, 8);
      row.set(who.kind, 12);
      if (close) {
        for (const name of who.near) this.swarm(name).put(row);
        for (const name of speed > 0.3 ? who.walks : who.waits) this.swarm(name).put(row);
      } else this.swarm(who.far).put(row);
      if (far < TREAD) {
        tread.set(row.subarray(0, 8));
        tread[8] = (city.height(x + 0.7, y) - city.height(x - 0.7, y)) / 1.4;
        tread[9] = (city.height(x, y + 0.7) - city.height(x, y - 0.7)) / 1.4;
        tread[10] = who.cloth;
        tread[11] = who.kind[3];
        this.treads.put(tread);
      }
      if (who.dog && far < 70) {
        const { dog } = who;
        this.gait(dog, Math.abs(size), walked, speed);
        row.set(dog.ink, 8);
        row.set(dog.kind, 12);
        this.swarm(dog.far).put(row);
      }
    }
    this.close += near > MOST ? -0.5 : this.close < CLOSE ? 0.1 : 0;
    this.anchor.makeTranslation(ax, ay, az);
    for (const s of this.swarms.values()) s.show(this.anchor);
    this.treads.show(this.anchor);
  }

  /** Metres walked become a place in the cycle of two steps: the shader makes them as long. */
  private gait(who: Somebody, size: number, walked: number, speed: number): void {
    const tall = Math.abs(size) * who.tall;
    let stride: number = STRIDE[2];
    if (who.cloth !== 2) {
      const t = Math.min(Math.max((speed / Math.max(Math.sqrt(tall), 0.5) - 1.9) / 0.9, 0), 1);
      stride = STRIDE[0] * (1 - 0.25 * who.kind[3]);
      stride += (STRIDE[1] - stride) * t * t * (3 - 2 * t);
    }
    const phase = walked / (stride * tall) + who.dice;
    this.row[4] = phase - Math.floor(phase);
    this.row[5] = speed;
    this.row[6] = size < 0 ? -tall : tall;
    this.row[7] = who.dice;
  }
}
