/**
 * What is written on the houses. The boards of the little shops are one picture, drawn once
 * with the fonts of the device: Kazakh first, Russian after it, as the law on languages wants it.
 */
import {
  Box2, BufferAttribute, CanvasTexture, DataTexture, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, type PerspectiveCamera, type RawShaderMaterial, RGBAFormat,
  type Texture, UnsignedByteType, Vector2, Vector3, Vector4, type WebGLRenderer,
} from 'three';
import { type Trade, TRADES } from '../../../shared/street.ts';
import type { City } from '../city/city.ts';
import { SIGNS } from './facade.ts';
import { STREET } from './glsl.ts';
import { hash } from './layout.ts';
import { PLATE, short, type Sign } from './walls.ts';

/** text, ground, letters */
const BOARDS: [string, string, string][] = [
  ['АЗЫҚ-ТҮЛІК · ПРОДУКТЫ', '#b3241c', '#fff4df'], ['ДӘРІХАНА · АПТЕКА', '#f3f6f2', '#138a3d'],
  ['ГҮЛДЕР · ЦВЕТЫ 24', '#5b1b4e', '#ffd9ec'], ['ДОНЕР · ШАУРМА', '#e0a01b', '#5c1206'],
  ['ВАЛЮТА АЙЫРБАСТАУ · ОБМЕН', '#143b6e', '#ffe36b'], ['НОТАРИУС', '#25405c', '#f2efe6'],
  ['СҰЛУЛЫҚ САЛОНЫ · КРАСОТА', '#e7d8d2', '#7c2148'], ['КӨШІРМЕ · КСЕРОКОПИЯ · ФОТО', '#f2d21f', '#1b1b1b'],
  ['ТАНДЫР НАН · ЛЕПЁШКИ', '#7a3b12', '#ffe9bf'], ['КОФЕ С СОБОЙ', '#1d1a18', '#f1d9ad'],
  ['ТІС ЕМДЕУ · СТОМАТОЛОГИЯ', '#e9f4f7', '#1779a0'], ['КӨЗІЛДІРІК · ОПТИКА', '#0f4a55', '#e8fbff'],
  ['ШАШТАРАЗ · БАРБЕРШОП', '#141414', '#e9e4da'], ['ЗООДҮКЕН · ЗООТОВАРЫ', '#2c7a3a', '#fff7c9'],
  ['МАНТЫ · ЛАҒМАН', '#9b1f12', '#ffe3a3'], ['ЛОМБАРД 24/7', '#0b3d2a', '#ffdf4d'],
  ['КИІМ ЖӨНДЕУ · РЕМОНТ ОДЕЖДЫ', '#e6e1d3', '#33302b'], ['КӨКӨНІС-ЖЕМІС · ОВОЩИ', '#3f7f1f', '#fffbe0'],
  ['ЕТ ХАЛАЛ · МЯСО', '#7c1010', '#fff0e0'], ['КІТАПТАР · КНИГИ', '#1c3557', '#f4e7c4'],
  ['АСХАНА · СТОЛОВАЯ', '#d8d2c0', '#8c2f16'], ['АУЫЗ СУ · ВОДА 19 Л', '#1a78b8', '#f2fbff'],
  ['ХИМИЯЛЫҚ ТАЗАРТУ · ХИМЧИСТКА', '#eef0f2', '#1b4b8f'], ['БАЛАЛАР КИІМІ · ДЕТСКАЯ ОДЕЖДА', '#f0a9b6', '#5a1c4a'],
  ['ТЕЛЕФОН ЖӨНДЕУ · РЕМОНТ', '#20242c', '#7fe3ff'], ['ШАРУАШЫЛЫҚ · ХОЗТОВАРЫ', '#c9551a', '#fff3e2'],
  ['ШАЙХАНА · ЧАЙХАНА', '#11574c', '#ffe08a'], ['НАУБАЙХАНА · ВЫПЕЧКА', '#f1dfb8', '#7a3410'],
  ['ЖИҺАЗ · МЕБЕЛЬ', '#4a3324', '#f2e2c8'], ['АВТОБӨЛШЕКТЕР · АВТОЗАПЧАСТИ', '#1a2a55', '#ffcf2e'],
  ['КІЛЕМ · КОВРЫ', '#6d1530', '#f8dca0'], ['ДҮКЕН · МАГАЗИН', '#e8e6df', '#b01e1e'],
];

export const FONT = '"Helvetica Neue", Helvetica, Arial, "Noto Sans", sans-serif';

export function picture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): Texture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  draw(canvas.getContext('2d')!);
  const t = new CanvasTexture(canvas);
  t.flipY = false;
  t.colorSpace = NoColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 8;
  return t;
}

/** Writes one line into a box, as large as it goes. */
export function line(c: CanvasRenderingContext2D, text: string, x: number, y: number, wide: number, tall: number, weight = 700): void {
  let size = tall;
  c.font = `${weight} ${size}px ${FONT}`;
  const need = c.measureText(text).width;
  if (need > wide) size *= wide / need;
  c.font = `${weight} ${size}px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y + size * 0.05);
}

/** Boards of shops that nobody has mapped by name. */
export function boards(size: number): Texture {
  const [w, h] = [size / SIGNS.columns, size / SIGNS.rows];
  return picture(size, size, (c) => {
    BOARDS.slice(0, SIGNS.columns * SIGNS.rows).forEach(([text, ground, ink], i) => {
      const [x, y] = [(i % SIGNS.columns) * w, Math.floor(i / SIGNS.columns) * h];
      c.fillStyle = ground;
      c.fillRect(x, y, w, h);
      c.fillStyle = ink;
      line(c, text, x + w / 2, y + h / 2, w * 0.9, h * 0.62, i % 3 ? 700 : 800);
    });
  });
}

// ------------------------------------------------------------ names that are on the map

/** ground, letters; which of them a shop gets follows from its trade and its name */
const COATS: Record<Trade, [string, string][]> = {
  shop: [['#a8231b', '#fff3df'], ['#1d5c33', '#fff3df'], ['#e8e5dc', '#a8231b'], ['#e0b02a', '#3a1608']],
  food: [['#2a1a12', '#f3dcab'], ['#7a1d14', '#ffe7b5'], ['#e9dfc8', '#5a2412'], ['#173b35', '#f0d998'], ['#c8641c', '#fff4e2']],
  pharmacy: [['#f2f6f1', '#12833a'], ['#12833a', '#f4fbf4']],
  bank: [['#0f3b63', '#f4f7fa'], ['#0d5a43', '#f7f7ee'], ['#f1f3f5', '#0f3b63'], ['#a31d22', '#ffffff']],
  beauty: [['#1b1719', '#f0c9d4'], ['#ead9d6', '#7a2747'], ['#5d2447', '#fbe3ee']],
  clothes: [['#151515', '#f1efe9'], ['#efece4', '#1a1a1a'], ['#6a1f2c', '#f8eadf']],
  tech: [['#1c222b', '#8fe0ff'], ['#0e4f8f', '#ffffff'], ['#e9ecef', '#c0251c']],
  car: [['#16264d', '#ffc933'], ['#c5501a', '#fff4e6'], ['#20242a', '#f2f2f2']],
  health: [['#eef6f8', '#0f6f8f'], ['#0f6f8f', '#f2fbff'], ['#eef7f0', '#1a7d47']],
  hotel: [['#4a1220', '#f0d08a'], ['#14233c', '#eed79c']],
  culture: [['#3b1d52', '#f5d88f'], ['#123f4d', '#f6e7bd'], ['#7c2716', '#f8e2b4']],
  school: [['#17498a', '#fdfdf5'], ['#f0ede2', '#17498a']],
  office: [['#2b323b', '#eef1f4'], ['#e8e9e6', '#2b323b'], ['#1f4a5e', '#f1f6f8']],
  post: [['#e2b21c', '#17386f'], ['#17498a', '#ffd84a']],
  flowers: [['#5b1b4e', '#ffd9ec'], ['#e9f1e2', '#9b2560']],
  books: [['#1c3557', '#f4e7c4'], ['#5a3420', '#f6e6c6']],
  fuel: [['#b61f1f', '#ffffff'], ['#0b4a8c', '#ffffff'], ['#1a6b3a', '#ffe14d']],
  other: [['#e7e4da', '#2b2620'], ['#39424d', '#f1efe8'], ['#6b2a1a', '#f7e6cb']],
};

const VERTEX = /* glsl */ `
in vec3 aPlace;           // a box one metre wide, deep and tall; its back on the wall
in vec4 aFace;            // normal, 1 on the front
in vec4 aSpot;            // x, y, z from the anchor, turned clockwise from north
in vec4 aSize;            // wide, tall, deep, how bright at night
in vec4 aArt;             // place in the picture
in vec4 aCoat;            // ground, 0 a board, 1 letters, 2 enamel
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform vec4 uBlock;
out vec3 vPos;
out vec3 vNormal;
out vec2 vArt;
flat out vec4 vCoat;
flat out vec3 vHow;       // front, light of its own, middle of its place in the picture
void main() {
  float s = sin(aSpot.w), c = cos(aSpot.w);
  mat2 turn = mat2(c, -s, s, c);
  vec3 p = aPlace * vec3(aSize.x, aSize.z, aSize.y);
  p = vec3(turn * p.xy, p.z) + aSpot.xyz;
  vPos = uBlock.xyz + p;
  vNormal = vec3(turn * aFace.xy, aFace.z);
  // who reads it stands in front: its left is our +x
  vArt = mix(aArt.xy, aArt.zw, vec2(0.5 - aPlace.x, 0.5 - aPlace.z));
  vCoat = aCoat;
  vHow = vec3(aFace.w, aSize.w, (aArt.x + aArt.z) * 0.5);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
in vec3 vPos;
in vec3 vNormal;
in vec2 vArt;
flat in vec4 vCoat;
flat in vec3 vHow;
uniform sampler2D uArt;
out vec4 fragColour;
${STREET}
void main() {
  steps(vPos.xy);
  vec3 n = normalize(vNormal);
  vec4 t = texture(uArt, vArt);
  bool letters = vCoat.w > 0.5 && vCoat.w < 1.5, enamel = vCoat.w > 1.5;
  float cover = letters ? smoothstep(0.35, 0.65, t.a) : 1.0;
  if (cover < 0.05) discard;
  // a long board goes on to the left and to the right of its text
  bool text = vHow.x > 0.5 && !letters && (enamel || abs(vArt.x - vHow.z) < 0.1245);
  vec3 body = text ? t.rgb * t.rgb : vCoat.rgb * vCoat.rgb * (vHow.x > 0.5 ? 1.0 : 0.55);
  float key = shadowAt(vPos, n) * cloudShade(vPos);
  vec3 colour = body * (daylight(n, 0.8, key, 0.92) + lampsAt((vPos.xy + n.xy * 1.2) * uWrap, 2.4) * (enamel ? 1.3 : 0.5));
  vec3 look = normalize(vPos - uEye);
  if (enamel) {
    vec3 up = reflect(look, n);
    colour += skyColour(vec3(up.xy, abs(up.z) + 0.02)) * (0.05 + 0.5 * pow(1.0 - max(dot(-look, n), 0.0), 5.0));
  }
  colour *= mix(1.0, 0.45 + 0.55 * uDim, uNight);
  colour += body * (0.30 + 0.9 * dot(body, vec3(0.33))) * vHow.y * vHow.x * uNight * uDim;
  fragColour = vec4(air(colour, vPos), cover);
}
`;

/** How many texts are there at once, and how large their places in the picture are (shares of its width). */
const PLACES = { boards: { n: 96, columns: 4, top: 0 }, plates: { n: 64, columns: 8, top: 24 / 32 } } as const;
const ROWS = 32;
/** numbers of one instance */
const ONE = 16;
const REACH = { board: 130, letters: 420, plate: 48 } as const;

interface Item {
  sign: Sign | null;
  /** of a plate: the house */
  tile: number;
  slot: number;
  x: number;
  y: number;
  z: number;
  turn: number;
  /** its place in the picture, -1 = none yet */
  at: number;
  /** wide, tall, deep, glow | u0, v0, u1, v1 | colour, style */
  look: number[];
}

export type Address = { names: { ru: string; kk: string; en: string }; number: string | null } | null;

/** Everything that can be read from the pavement, drawn when somebody comes near. */
export class Signs {
  /** set by the page as soon as it knows the addresses */
  address: ((tile: number, slot: number) => Address) | null = null;
  private renderer: WebGLRenderer;
  private blocks = new Map<string, Item[]>();
  private atlas: DataTexture;
  private size: number;
  private used: Record<'boards' | 'plates', (Item | null)[]> = { boards: Array(PLACES.boards.n).fill(null), plates: Array(PLACES.plates.n).fill(null) };
  private waiting: Item[] = [];
  private canvas = document.createElement('canvas');
  private context: CanvasRenderingContext2D;
  private piece: CanvasTexture;
  private mesh: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
  private buffer: InstancedInterleavedBuffer;
  private anchor = new Vector4();
  private seen = new Vector3(1e9, 0, 0);
  private stale = true;
  private dirty = false;
  private knew = false;

  constructor(city: City, renderer: WebGLRenderer, uniforms: Record<string, { value: unknown }>, size: number) {
    [this.renderer, this.size] = [renderer, size];
    this.atlas = new DataTexture(null, size, size, RGBAFormat, UnsignedByteType);
    this.atlas.minFilter = LinearMipmapLinearFilter;
    this.atlas.magFilter = LinearFilter;
    this.atlas.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.atlas.generateMipmaps = true;
    this.atlas.source.dataReady = false;
    this.atlas.needsUpdate = true;
    renderer.initTexture(this.atlas);
    [this.canvas.width, this.canvas.height] = [size / 4, size / ROWS];
    this.context = this.canvas.getContext('2d', { willReadFrequently: false })!;
    this.piece = new CanvasTexture(this.canvas);
    this.piece.flipY = false;

    const g = new InstancedBufferGeometry();
    // front, left, right, top, bottom
    const faces: [number[], number[], number][] = [
      [[0.5, 1, -0.5, -0.5, 1, -0.5, -0.5, 1, 0.5, 0.5, 1, 0.5], [0, 1, 0], 1],
      [[-0.5, 1, -0.5, -0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 1, 0.5], [-1, 0, 0], 0],
      [[0.5, 0, -0.5, 0.5, 1, -0.5, 0.5, 1, 0.5, 0.5, 0, 0.5], [1, 0, 0], 0],
      [[-0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 1, 0.5, -0.5, 1, 0.5], [0, 0, 1], 0],
      [[-0.5, 1, -0.5, 0.5, 1, -0.5, 0.5, 0, -0.5, -0.5, 0, -0.5], [0, 0, -1], 0],
    ];
    g.setAttribute('aPlace', new BufferAttribute(Float32Array.from(faces.flatMap(([p]) => p)), 3));
    g.setAttribute('aFace', new BufferAttribute(Float32Array.from(faces.flatMap(([, n, front]) => [0, 1, 2, 3].flatMap(() => [...n, front]))), 4));
    g.setIndex(faces.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => k + i * 4)));
    this.buffer = new InstancedInterleavedBuffer(new Float32Array(ONE * (PLACES.boards.n + PLACES.plates.n)), ONE);
    this.buffer.setUsage(DynamicDrawUsage);
    ['aSpot', 'aSize', 'aArt', 'aCoat'].forEach((name, i) => g.setAttribute(name, new InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    g.instanceCount = 0;
    const material = Object.assign(city.material(VERTEX, FRAGMENT, { ...uniforms, uArt: { value: this.atlas }, uBlock: { value: this.anchor } }), { alphaToCoverage: true });
    this.mesh = new Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 0.45;
    city.scene.add(this.mesh);
  }

  add(key: string, signs: Sign[], plates: Float32Array, tile: number): void {
    const items: Item[] = signs.map((sign) => ({ sign, tile, slot: -1, x: sign.x, y: sign.y, z: sign.z, turn: sign.turn, at: -1, look: [] }));
    for (let k = 0; k < plates.length; k += PLATE) items.push({ sign: null, tile, slot: plates[k + 4], x: plates[k], y: plates[k + 1], z: plates[k + 2], turn: plates[k + 3], at: -1, look: [] });
    this.blocks.set(key, items);
    this.stale = true;
  }

  remove(key: string): void {
    for (const item of this.blocks.get(key) ?? []) this.free(item);
    this.blocks.delete(key);
    this.stale = true;
  }

  /** None of them at once, without waiting for the next picture. */
  clear(): void {
    this.stale = true;
    this.mesh.visible = false;
  }

  private free(item: Item): void {
    if (item.at < 0) return;
    this.used[item.sign ? 'boards' : 'plates'][item.at] = null;
    item.at = -1;
  }

  /** The plate that somebody can read from here, for the line at the edge of the screen. */
  nearest(x: number, y: number): { tile: number; slot: number } | null {
    let best: Item | null = null;
    let least = 60;
    for (const items of this.blocks.values()) {
      for (const i of items) {
        if (i.sign) continue;
        const d = Math.hypot(i.x - x, i.y - y);
        if (d < least) [least, best] = [d, i];
      }
    }
    return best && { tile: best.tile, slot: best.slot };
  }

  /** Where the plate of a house hangs, once the house is near. */
  plateOf(tile: number, slot: number): { x: number; y: number; turn: number } | null {
    for (const items of this.blocks.values()) for (const i of items) if (!i.sign && i.tile === tile && i.slot === slot) return i;
    return null;
  }

  update(camera: PerspectiveCamera): void {
    const p = camera.position;
    if (this.knew !== !!this.address) {
      this.knew = !this.knew;
      this.stale = true;
    }
    if (this.stale || this.seen.distanceTo(p) > 5) {
      this.seen.copy(p);
      this.stale = false;
      const near: { item: Item; d: number }[] = [];
      for (const items of this.blocks.values()) {
        for (const item of items) {
          const d = Math.hypot(item.x - p.x, item.y - p.y);
          const reach = !item.sign ? REACH.plate : item.sign.letters ? REACH.letters : REACH.board;
          // nobody reads a sign from behind
          const front = Math.sin(item.turn) * (p.x - item.x) + Math.cos(item.turn) * (p.y - item.y) > 0;
          if (d < reach && front && (item.sign || this.address)) near.push({ item, d: item.sign?.letters ? d / 3 : d });
          else this.free(item);
        }
      }
      near.sort((a, b) => a.d - b.d);
      this.waiting = [];
      let [boards, plates] = [0, 0];
      for (const { item } of near) {
        const fits = item.sign ? boards++ < PLACES.boards.n : plates++ < PLACES.plates.n;
        if (!fits) this.free(item);
        else if (item.at < 0) this.waiting.push(item);
      }
      this.dirty = true;
    }
    // a few texts a frame: drawing them all at once would be felt
    for (let k = 0; k < 4 && this.waiting.length; k++) this.draw(this.waiting.shift()!, k === 3 || !this.waiting.length);
    if (this.dirty) this.place(p);
  }

  private place(p: Vector3): void {
    this.dirty = false;
    this.anchor.set(Math.round(p.x / 100) * 100, Math.round(p.y / 100) * 100, Math.round(p.z / 10) * 10, 0);
    this.mesh.matrix.makeTranslation(this.anchor.x, this.anchor.y, this.anchor.z);
    this.mesh.matrixWorld.copy(this.mesh.matrix);
    const to = this.buffer.array as Float32Array;
    let n = 0;
    for (const list of Object.values(this.used)) {
      for (const item of list) {
        if (!item || !item.look.length) continue;
        to.set([item.x - this.anchor.x, item.y - this.anchor.y, item.z - this.anchor.z, item.turn, ...item.look], n * ONE);
        n++;
      }
    }
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, n * ONE);
    this.buffer.needsUpdate = true;
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
  }

  /** Writes a text into its place in the picture. */
  private draw(item: Item, last: boolean): void {
    const group = item.sign ? 'boards' : 'plates';
    const { columns, top } = PLACES[group];
    const at = this.used[group].indexOf(null);
    if (at < 0) return;
    const { size, context: c } = this;
    const [w, h] = [size / columns, size / ROWS];
    let look: number[];
    let used = w;
    c.clearRect(0, 0, w, h);
    if (item.sign) {
      const { names, wide, tall, letters } = item.sign;
      used = Math.min(w, h * (wide / tall));
      const list = COATS[TRADES[names.trade] ?? 'other'];
      const [ground, ink] = list[Math.floor(hash(names.ru.length * 31 + names.ru.charCodeAt(0), names.ru.charCodeAt(names.ru.length - 1)) * list.length) % list.length];
      const [kk, ru] = [short(names.kk), short(names.ru)];
      if (letters) {
        c.fillStyle = '#fff';
        line(c, ru.toUpperCase(), used / 2, h / 2, used * 0.97, h * 0.86, 800);
        // white by day, warm or red at night, as most of them are
        const warm = ink === '#ffffff' || ground.startsWith('#e') ? [0.93, 0.2, 0.13] : [0.96, 0.92, 0.83];
        look = [wide, tall, 0.16, 2.6, 0, 0, 0, 0, ...warm, 1];
      } else {
        c.fillStyle = ground;
        c.fillRect(0, 0, w, h);
        c.fillStyle = ink;
        if (kk !== ru && kk && used / h > 3.4) {
          line(c, kk, used / 2, h * 0.34, used * 0.9, h * 0.44, 700);
          line(c, ru, used / 2, h * 0.75, used * 0.9, h * 0.29, 600);
        } else line(c, ru, used / 2, h / 2, used * 0.9, h * 0.56, 800);
        const n = Number.parseInt(ground.slice(1), 16);
        look = [wide, tall, 0.13, hash(item.sign.x, item.sign.y) < 0.75 ? 1.6 : 0.12, 0, 0, 0, 0, (n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 0];
      }
    } else {
      const a = this.address!(item.tile, item.slot);
      // a house without a number has no plate; the place is not taken
      if (!a?.number) return;
      c.fillStyle = '#103f8c';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#f2f5f8';
      c.lineWidth = h * 0.04;
      c.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
      c.fillStyle = '#f7f9fb';
      line(c, a.number, w * 0.83, h / 2, w * 0.24, h * 0.62, 700);
      line(c, a.names.kk, w * 0.37, h * 0.34, w * 0.62, h * 0.32, 600);
      line(c, a.names.ru, w * 0.37, h * 0.7, w * 0.62, h * 0.25, 500);
      look = [0.96, 0.24, 0.02, 0, 0, 0, 0, 0, 0.06, 0.25, 0.55, 2];
    }
    const [x, y] = [(at % columns) * w, top * size + Math.floor(at / columns) * h];
    const more = item.sign && !item.sign.letters ? Math.max(item.sign.wide / item.sign.tall / (used / h), 1) : 1;
    look.splice(4, 4, (x + 0.5 - (used * (more - 1)) / 2) / size, (y + 0.5) / size, (x + used - 0.5 + (used * (more - 1)) / 2) / size, (y + h - 0.5) / size);
    this.used[group][at] = item;
    item.at = at;
    item.look = look;
    this.atlas.generateMipmaps = last;
    this.piece.needsUpdate = true;
    this.renderer.copyTextureToTexture(this.piece, this.atlas, new Box2(new Vector2(0, 0), new Vector2(w, h)), new Vector2(x, y));
    this.atlas.generateMipmaps = true;
    this.dirty = true;
  }
}
