import { CALLED } from './called.ts';
import { City, type House } from './city/city.ts';
import { load } from './city/load.ts';
import { type Pose, Rig } from './city/rig.ts';
import { View } from './city/view.ts';
import { readLink, writeLink } from './link.ts';
import { type Ground, type Hit, Search } from './search.ts';
import { Slide } from './slide.ts';
import { browserTongue, date, decimal, number, TEXT, type Tongue, TONGUES } from './ui/text.ts';
import { type Found, Ui } from './ui/ui.ts';

const REPO = 'https://github.com/Talentless-Studio/almaty-3d';
const TERRAIN = 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md';
const data = new URL('./data/', document.baseURI).href;
const asked = new URLSearchParams(location.search);
/** a camera move for recording instead of the page, see shot.ts */
const shot = asked.get('shot');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;

const canvas = document.querySelector<HTMLCanvasElement>('#city')!;

const remembered = (() => {
  try {
    return localStorage.getItem('tongue') as Tongue | null;
  } catch {
    return null; // storage is closed in some in-app browsers
  }
})();
const ui = new Ui(remembered && TONGUES.includes(remembered) ? remembered : browserTongue(navigator.languages), {
  find,
  choose,
  again: release,
  smog: () => setSmog(!smogOn),
  light: () => setDay(!day),
  mountains: () => void go({ heading: 180, tilt: Math.min(rig.pose.tilt, 24) }, 1.1),
  share,
  tongue: (t) => {
    ui.speak(t);
    try {
      localStorage.setItem('tongue', t);
    } catch {}
  },
  warm: () => void index().catch(() => {}),
});

let view: View;
try {
  if (typeof DecompressionStream === 'undefined') throw new Error('no DecompressionStream');
  view = new View(canvas);
} catch (error) {
  ui.message(ui.text.noWebgl);
  throw error;
}
const city = new City(view.renderer, data, shot ? { detail: 0.5, plan: 4096, trees: [2200, 7.5] } : phone ? { detail: 1.5, plan: 1024, trees: [820, 9] } : { detail: 1.1, plan: 2048, trees: [1100, 7.5] });
const rig = new Rig(canvas, (x, y) => city.height(x, y));
if (calm.matches) city.rise = 0;

// ------------------------------------------------------------ what the visitor has chosen

const link = readLink(location.hash);
let day = link.day;
let smogOn = link.smog;
/** what the plate is about: a house, or an area without a house */
let house: House | null = null;
let ground: Ground | null = null;
const night = new Slide(day ? 0 : 1);
const dim = new Slide(1);
const smog = new Slide(smogOn ? 1 : 0);
const wind = new Slide(-20000);
/** nobody has touched anything yet: the camera drifts by itself */
let drifting = !calm.matches && !link.pose;

const HOME: Pose = { x: 300, y: -1500, distance: 7000, heading: 176, tilt: 13 };
rig.set({ ...HOME, ...link.pose });
ui.switches(day, smogOn);

function setDay(on: boolean): void {
  day = on;
  night.go(on ? 0 : 1, calm.matches ? 0 : 1.6);
  ui.switches(day, smogOn);
  remember();
}

function setSmog(on: boolean): void {
  smogOn = on;
  if (on) {
    // it gathers by itself over the whole lower city…
    wind.go(-20000, 0);
    smog.go(1, calm.matches ? 0 : 3.2);
  } else if (calm.matches) smog.go(0, 0);
  // …and only the wind from the mountains takes it away
  else wind.go(32000, 6.5, -13000);
  ui.switches(day, smogOn);
  remember();
}

function go(to: Partial<Pose>, seconds?: number): Promise<void> {
  drifting = false;
  const pose = { ...rig.pose, ...to };
  wake();
  if (calm.matches) {
    rig.set(pose);
    return Promise.resolve();
  }
  return rig.fly(pose, seconds);
}

// ------------------------------------------------------------ search

let search: Search | null = null;
let indexing: Promise<Search> | null = null;
function index(): Promise<Search> {
  if (indexing) return indexing;
  // people come for their address: the houses that nobody has asked for wait until the list is here
  city.hold(true);
  indexing = Promise.all([load(`${data}addresses.bin`), city.named])
    .then(([bytes]) => {
      search = new Search(bytes);
      for (const m of city.marks) {
        const names = m.id === 'yurt' ? { kk: TEXT.kk.yurt[0], ru: TEXT.ru.yurt[0], en: TEXT.en.yurt[0] } : m.names;
        search.add(m.id, names, CALLED[m.id] ?? [], m.x, m.y);
      }
      ui.arrived();
      return search;
    })
    .catch((error) => {
      indexing = null; // the next letter tries again
      throw error;
    })
    .finally(() => city.hold(false));
  return indexing;
}

function find(text: string): Hit[] | null {
  if (!search) return null;
  // a landmark may come twice: under our name and under the one on the map
  const marks = new Set<string>();
  return search
    .find(text, 9)
    .filter((h) => {
      const mark = h.mark ?? (h.spot ? city.house(h.spot.tile, h.spot.slot)?.mark?.id : undefined);
      return !mark || (!marks.has(mark) && marks.add(mark));
    })
    .slice(0, 6);
}

function choose(hit: Hit): void {
  ui.seen();
  const mark = city.marks.find((m) => m.id === hit.mark);
  if (mark) return select(city.markHouse(mark), null);
  if (hit.ground) return visit(hit, hit.ground);
  if (!hit.spot) {
    // only a street so far: go there and wait for the number
    ui.type(`${hit.names[ui.tongue] || hit.names.ru} `);
    void go({ x: hit.x, y: hit.y, distance: Math.min(900 + hit.houses * 4, 3200), tilt: 24 });
    return;
  }
  const { tile, slot } = hit.spot;
  void city.fetchTile(tile).then(() => {
    const h = city.house(tile, slot);
    if (h) select(h, { names: hit.names, number: hit.number, former: hit.former, also: hit.also, instead: hit.instead });
  });
}

interface Address {
  names: NonNullable<Found['names']>;
  number: string | null;
  former?: string | null;
  also?: string | null;
  instead?: string;
}

const page = (id: number) => `https://www.openstreetmap.org/${id < 0 ? 'relation' : 'way'}/${Math.abs(id)}`;

/** A park, a campus, an estate: there are no walls to light up, so a plate and a look from above have to do. */
function visit(hit: Hit, area: Ground, pose: Partial<Pose> = {}): void {
  release();
  drifting = false;
  ui.seen();
  ground = area;
  ui.show(() => {
    const t = ui.text;
    return { names: hit.names, number: null, notes: [...(hit.former ? [t.former(hit.former)] : []), ...(hit.also ? [t.also(hit.also)] : []), t.hectares(decimal(area.hectares, ui.tongue))], link: page(area.id) };
  });
  const side = Math.sqrt(area.hectares * 1e4);
  void go({ x: hit.x, y: hit.y, distance: Math.min(Math.max(side * 3, 450), 6000), heading: 180, tilt: 26, ...pose }).then(remember);
}

function select(h: House, address: Address | null, fly = true): void {
  ground = null;
  house = h;
  drifting = false;
  ui.seen();
  city.focus(h);
  dim.go(0, calm.matches ? 0 : fly ? 1.6 : 0.7);
  ui.show(() => {
    const t = ui.text;
    const metres = String(Math.round(h.height));
    const exact = decimal(h.height, ui.tongue);
    const height = h.mark ? (t.marks[h.mark.id]?.(exact) ?? t.heightModel(exact)) : h.source === 0 ? t.heightTag(exact) : h.source === 1 ? t.heightFloors(Math.max(Math.round((h.height - 1) / 3), 1), metres) : t.heightGuess(metres);
    return {
      names: h.mark?.names ?? address?.names ?? null,
      number: h.mark ? null : (address?.number ?? null),
      notes: [...(h.mark && address?.number ? [`${address.names[ui.tongue]}, ${address.number}`] : []), ...(address?.instead ? [t.instead(address.instead)] : []), ...(address?.former ? [t.former(address.former)] : []), ...(address?.also ? [t.also(address.also)] : []), height],
      link: h.mark ? null : page(h.id),
    };
  });
  if (h.mark?.id === 'yurt') {
    ui.show(() => ({ names: null, title: ui.text.yurt[0], number: null, notes: [ui.text.yurt[1]], link: null }));
  }
  if (fly) void go(frameFor(h)).then(remember);
  else remember();
}

/** Close enough to see the windows, low enough to have the mountains behind. */
function frameFor(h: House): Pose {
  const heading = h.mark?.heading ?? 180;
  if (h.height < 8 && h.mark) return { x: h.x, y: h.y, distance: 105, heading, tilt: 19 };
  // a landmark that lies more than it stands, Medeu, would be a small plate far away
  const wide = Math.min(h.radius * 7, h.mark ? 720 : 1400);
  const distance = Math.min(Math.max(wide, h.height * 7, h.mark ? 200 : 330), 1400);
  return { x: h.x, y: h.y, distance, heading, tilt: innerWidth < innerHeight ? 15 : 13 };
}

function release(): void {
  if (!house && !ground) return;
  ui.hide();
  ground = null;
  if (house) {
    house = null;
    dim.go(1, calm.matches ? 0 : 0.8);
    city.focus(null);
  }
  remember();
}

rig.onInput = () => {
  drifting = false;
  ui.seen();
  wake();
};
rig.onTap = async (x, y) => {
  const h = city.pick(rig.camera, x, y);
  if (!h) return release();
  if (house && h.tile === house.tile && h.slot === house.slot) return;
  // a house smaller than a finger cannot be meant: come closer first
  const far = Math.hypot(h.x - rig.camera.position.x, h.y - rig.camera.position.y);
  const size = ((h.radius + h.height) / far / Math.tan((rig.camera.fov * Math.PI) / 360)) * innerHeight;
  if (size < 26) return void go({ x: h.x, y: h.y, distance: Math.max(rig.pose.distance * 0.3, 700), tilt: Math.max(rig.pose.tilt, 24) }, 1.1);
  select(h, h.tile < 0 ? null : (await index()).at(h.tile, h.slot), false);
};

// ------------------------------------------------------------ links

// a phone may take the graphics away from a page in the background; everything worth keeping is in the address
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  const again = () => performance.now() > 15000 && location.reload();
  if (document.hidden) addEventListener('visibilitychange', again, { once: true });
  else setTimeout(again, 1000);
});

let writing = 0;
function remember(): void {
  wake();
  clearTimeout(writing);
  writing = window.setTimeout(() => {
    // a page that nobody has touched keeps its clean address
    if (!drifting || day || smogOn) history.replaceState(null, '', writeLink(rig.pose, { house: house?.id ?? ground?.id ?? null, day, smog: smogOn }));
  }, 350);
}

async function share(): Promise<void> {
  const url = location.href.split('#')[0] + writeLink(rig.pose, { house: house?.id ?? ground?.id ?? null, day, smog: smogOn });
  const text = ui.text.shareText(ui.address());
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: ui.text.shareTitle, text, url });
      return;
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // in-app browsers often refuse the clipboard, the old way still works there
    const field = Object.assign(document.createElement('textarea'), { value: url });
    document.body.append(field);
    field.select();
    document.execCommand('copy');
    field.remove();
  }
  void ui.copied();
}

async function open(l: typeof link): Promise<void> {
  if (l.pose) rig.set(l.pose);
  if (l.house === null || !l.pose) return;
  const h = await city.byId(l.house, rig.pose.x, rig.pose.y);
  if (!h) {
    const hit = (await index()).area(l.house);
    if (hit?.ground) visit(hit, hit.ground, l.pose);
    return;
  }
  const address = (await index()).at(h.tile, h.slot);
  if (!calm.matches) rig.set({ ...frameFor(h), distance: 6000, tilt: 30 });
  select(h, address);
  if (l.pose.distance) void go({ ...frameFor(h), ...l.pose });
}
addEventListener('hashchange', () => {
  const l = readLink(location.hash);
  if (l.day !== day) setDay(l.day);
  if (l.smog !== smogOn) setSmog(l.smog);
  void open(l);
});

// ------------------------------------------------------------ drawing

let ratio = Math.min(devicePixelRatio, 2);
function resize(): void {
  view.resize(Math.round(innerWidth * ratio), Math.round(innerHeight * ratio));
  rig.resize(innerWidth / innerHeight);
  wake();
}
if (!shot) addEventListener('resize', resize);

let awake = 0;
/** Something changes: draw at full speed for a while. */
function wake(): void {
  awake = performance.now();
}

/** Slow device: fewer pixels rather than fewer frames. If that does not help, the pixels come back: a phone that saves its battery also draws 30 frames. */
const pace = { frames: 0, since: 0, before: 0, ratio: 0, done: false };
function measure(now: number, full: boolean): void {
  if (!full || !city.complete || pace.done) {
    pace.frames = 0;
    return;
  }
  if (!pace.frames++) pace.since = now;
  if (pace.frames < 50) return;
  const mean = (now - pace.since) / 49;
  pace.frames = 0;
  const helped = !pace.before || mean < pace.before * 0.88;
  if (!helped) {
    ratio = pace.ratio;
    pace.done = true;
    resize();
  } else if (mean > 24 && ratio > 0.8) {
    pace.before = mean;
    pace.ratio = ratio;
    ratio = Math.max(ratio * (mean > 40 ? 0.7 : 0.8), 0.8);
    resize();
  }
}

let last = 0;
let resting = true;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const busy = rig.moving || drifting || city.growing || night.running || dim.running || smog.running || wind.running || now - awake < 700;
  // cars and windows go on living at 30 frames a second, or stand still for those who asked for calm
  if (!busy && (calm.matches || now - last < 30)) return;
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  measure(now, busy);
  const seconds = now / 1000;

  const wasNight = city.uniforms.uNight.value > 0.5;
  city.uniforms.uNight.value = view.night = night.step(seconds);
  if (wasNight !== view.night > 0.5) city.relight();
  city.uniforms.uDuck.value = 1 - dim.step(seconds);
  city.uniforms.uDim.value = 1 - 0.9 * city.uniforms.uDuck.value;
  city.uniforms.uSmog.value.set(smog.step(seconds), wind.step(seconds));
  if (!smogOn && smog.value && !wind.running) smog.go(0, 0);

  if (drifting) rig.pose.heading += dt * 0.5;
  rig.step(seconds, dt);
  ui.heading(rig.pose.heading);
  city.update(rig.camera, calm.matches ? 0 : seconds, canvas.height, rig.ground(0.5, 0.6), rig.pose.distance);
  view.render(city.scene, rig.camera);

  const still = !rig.moving;
  if (still && !resting && !drifting) remember();
  resting = still;
}

resize();
let counted = 0;
city.onChange = () => {
  wake();
  if (counted !== city.built) ui.counted((counted = city.built));
};

ui.about((t, tongue) => {
  const { city: inside, map, timestamp } = city.index;
  const links = document.createElement('span');
  const a = (text: string, href: string) => Object.assign(document.createElement('a'), { textContent: text, href, target: '_blank', rel: 'noopener' });
  links.append(a(t.code, REPO), '. ', a('©\u00a0OpenStreetMap contributors, ODbL', 'https://www.openstreetmap.org/copyright'), '. ', a(`${t.sources}: Mapzen Terrain Tiles`, TERRAIN), '. Talentless Studio.');
  return [
    ...t.aboutText({ city: `${number(inside.buildings)} ${t.buildings(inside.buildings)}`, around: number(map.buildings - inside.buildings), known: number(inside.buildings - inside.guessed), date: date(timestamp, tongue) }),
    t.controls,
    links,
  ];
});

try {
  await city.start();
} catch (error) {
  ui.message(ui.text.offline);
  throw error;
}
Object.assign(window, { app: { city, rig, view, ui, setDay, setSmog } });
if (shot) await import('./shot.ts').then(({ shoot }) => shoot(shot, asked.get('size'), { city, rig, view }));
else {
  rig.set({});
  requestAnimationFrame(frame);
  canvas.classList.add('ready');
  city.want = (t) => Math.hypot(t.x + 1000 - rig.pose.x, t.y + 1000 - rig.pose.y);
  city.pull();
  void open(link);
  void city.addMarks().then(() => city.addSmallRoads()).then(() => index());
}
