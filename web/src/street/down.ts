/** Everything that is needed down there, in one piece: the page loads it when somebody wants to go out. */
import type { PerspectiveCamera } from 'three';
import type { City } from '../city/city.ts';
import { ROPES } from '../city/glsl.ts';
import type { When } from '../city/climate.ts';
import type { View } from '../city/view.ts';
import type { Way } from '../link.ts';
import type { Names } from '../search.ts';
import { number, TEXT, type Text, type Tongue } from '../ui/text.ts';
import { Apples, type Note } from './apples.ts';
import { Eagle } from './birds.ts';
import { Drive } from './drive.ts';
import { Hands } from './hands.ts';
import { type How, Hud } from './hud.ts';
import { along, type Lift, Lifts, Ride, type Rope } from './lifts.ts';
import { sightsOf, swathsOf } from './sights.ts';
import { lengthOf, namesOf as runNames, Pair, placeOn, RUN, type Run, runAt, Ski } from './ski.ts';
import type { Address } from './signs.ts';
import { type Ears, Sound } from './sound.ts';
import { Street } from './street.ts';
import { between, clearest, Handover, lens, look, type Mover, sightOf, spot, type Stand, turned, Walk } from './walk.ts';
import { Wings } from './wings.ts';

/** What the page does for somebody in the street. */
export interface Page {
  text: () => Text;
  tongue: () => Tongue;
  /** over the map and down again somewhere else; `over` = under the ground, `loose` = nobody has said where to look */
  travel: (to: Stand, over?: Names | null, loose?: boolean) => Promise<void>;
  toMap: () => void;
  weather: () => void;
  /** somebody wants to ski and there is no snow */
  winter: () => void;
  photo: () => void;
  /** the words on new buttons */
  speak: () => void;
  /** something has to be drawn */
  wake: () => void;
  /** the picture has changed for good: the address bar should know */
  remember: () => void;
}

interface Stop extends Stand {
  id: string;
  clear?: [long: number, wide: number];
  ru: [string, string];
  kk: [string, string];
  en: [string, string];
  page: string | null;
}
/** What is written on the way: public/data/notes.json. */
export interface Written {
  notes: Note[];
  stops: Stop[];
}
/** What one can ride there: public/data/rides.json. */
export interface Rides {
  lifts: Lift[];
  runs: Run[];
  metro: Station[];
}
interface Station {
  names: [ru: string, kk: string, en: string];
  x: number;
  y: number;
  doors: number[];
}

const RAD = Math.PI / 180;
/** Higher than this nobody sees the street from the air, metres. */
export const HIGH = 400;
/** 1 in the street, 0 from so high up that one sees what the map shows. */
export const nearness = (over: number) => Math.min(Math.max(1.6 - over / 380, 0), 1);
/** How near an apple has to be: for a hand and for a beak. */
const HAND = 2.6;
const BEAK = 9;
/** How near a station has to be to take the next cabin there. */
const DOORWAY = 24;
const namesOf = ([ru, kk, en]: [string, string, string]): Names => ({ ru, kk: kk || ru, en: en || ru });
/** in the list of rides, after the cable cars */
const SLOPE: Names = { ru: TEXT.ru.slope, kk: TEXT.kk.slope, en: TEXT.en.slope };

export class Down {
  readonly street: Street;
  readonly hands: Hands;
  readonly walk: Walk;
  readonly wings: Wings;
  readonly ride: Ride;
  readonly drive: Drive;
  readonly ski: Ski;
  readonly apples: Apples;
  readonly hud: Hud;
  how: How = 'walk';
  private eagle: Eagle;
  /** made when somebody asks for it: a page may not make a noise by itself */
  private sound: Sound | null = null;
  private audible = false;
  private around: Pick<Ears, 'floor' | 'water' | 'leaves'> = { floor: 'stone', water: 99, leaves: 0 };
  private city: City;
  private camera: PerspectiveCamera;
  private page: Page;
  private calm: boolean;
  private phone: boolean;
  private change = new Handover();
  private stops: Stop[] = [];
  private metro: Station[] = [];
  lifts: Lifts | null = null;
  /** the ones that have a name: only those are in the list */
  private ropes: Rope[] = [];
  private runs: Run[] = [];
  /** made when somebody puts them on */
  private pair: Pair | null = null;
  /** the note that is open, and from where it was opened */
  private open: Note | null = null;
  /** an apple does not open twice while somebody stands there */
  private passed: Note | null = null;
  private guide: { stop: number; left: number; idle: number } | null = null;
  /** degrees to turn by itself, towards something */
  private turn: { heading: number; pitch: number } | null = null;
  private fresh = 0;
  private told = new Set<string>();

  constructor(city: City, view: View, camera: PerspectiveCamera, canvas: HTMLCanvasElement, base: string, phone: boolean, calm: boolean, { notes, stops }: Written, { lifts, runs, metro }: Rides, page: Page) {
    [this.city, this.camera, this.page, this.calm, this.phone, this.stops] = [city, camera, page, calm, phone, stops];
    const sights = sightsOf(city.marks.filter((m) => m.id !== 'yurt'), stops);
    const swaths = lifts.flatMap((l) => swathsOf(l.points));
    // the woods of the map are cut along the same lines; every rope is straight but for a few metres
    lifts.slice(0, ROPES).forEach(({ points: p }, i) => city.uniforms.uRopes.value[i].set(p[0], p[1], p.at(-2)!, p.at(-1)!));
    this.street = new Street(city, view.renderer, base, phone ? { texels: 256, cells: 25, stuff: 512, shadow: 1024, life: { cars: 44, cars_: 230, people: 34, people_: 90 }, sights, swaths } : { texels: 512, cells: 50, stuff: 1024, shadow: 2048, life: { cars: 100, cars_: 330, people: 80, people_: 150 }, sights, swaths });
    const { street } = this;
    const height = (x: number, y: number) => street.height(x, y);
    this.hands = new Hands(canvas);
    this.drive = new Drive(this.hands, { height, room: (x, y) => street.room(x, y) }, () => street.life.traffic.cars, calm);
    street.life.own = this.drive;
    this.walk = new Walk(this.hands, { height, room: (x, y) => Math.min(street.room(x, y), this.drive.room(x, y)), icy: (x, y) => street.icy(x, y) }, calm);
    this.wings = new Wings(this.hands, { height, roof: (x, y) => street.roof(x, y) }, calm);
    this.ride = new Ride(this.hands, () => this.lifts, (x, y) => street.roof(x, y), calm);
    this.ski = new Ski(this.hands, { height, room: (x, y) => street.room(x, y), snow: (x, y) => (!this.snowy(x, y) ? 'none' : (runAt(this.runs, x, y)?.far ?? 99) < RUN + 1 ? 'firm' : 'deep') }, calm);
    this.ski.onHit = (v) => this.audible && this.sound?.hit(v * 0.7);
    city.fall.onStrike = (far) => this.audible && this.sound?.thunder(far);
    this.ride.onArrive = () => this.alight();
    this.ride.onMast = () => this.audible && this.sound?.clack();
    this.drive.onHit = (v) => this.audible && this.sound?.hit(v);
    street.life.onHonk = (x, y) => this.audible && this.sound?.honkFrom(this.mover.at, x, y);
    street.life.birds.onRise = (x, y, many) => this.audible && this.sound?.wingsFrom(this.mover.at, x, y, many);
    this.eagle = new Eagle(city, street.uniforms);
    document.addEventListener('visibilitychange', () => this.listen());
    this.apples = new Apples(city, street.uniforms, { room: (x, y) => street.room(x, y), ready: (x, y) => street.ready(x, y) });
    this.hud = new Hud(page.text, page.tongue, {
      air: () => (this.how === 'fly' ? this.land() : this.takeOff()),
      wheel: () => (this.how === 'drive' ? this.leaveCar() : this.how === 'ski' ? this.skisOff() : this.takeCar()),
      weather: page.weather,
      photo: page.photo,
      sound: () => {
        this.audible = !this.audible;
        this.sound ??= new Sound(new AudioContext({ latencyHint: 'interactive' }));
        this.hud.sounds(this.audible);
        this.listen();
      },
      map: () => {
        this.stopTour();
        page.toMap();
      },
      face: () => this.face(),
      tour: () => void this.tour(0),
      next: () => void this.tour((this.guide?.stop ?? -1) + 1),
      leave: () => this.stopTour(),
      place: (i) => void this.visit(i),
      ride: (i) => void this.toRide(i),
      station: (i) => void this.underground(i),
      speak: page.speak,
    });
    page.speak();
    this.hands.onInput = () => {
      if (this.guide) this.guide.idle = 12;
      this.turn = null;
      page.wake();
    };
    this.hands.onStick = (s) => this.hud.stick(s);
    this.hands.onKey = (code) => {
      if (code === 'Space' && this.how === 'walk') this.walk.jump();
      if (code === 'Space' && this.how === 'ski') this.ski.jump();
      if (code === 'Escape' && this.open) this.shut();
    };
    this.hud.onClose = () => this.shut();
    this.apples.notes = notes;
    [this.runs, this.metro] = [runs, metro];
    this.lifts = new Lifts(city, street.shadows, street.uniforms, lifts);
    this.ropes = this.lifts.ropes.filter((r) => r.names.ru);
    this.lists();
    this.count();
  }

  private lists(): void {
    this.hud.list({ places: this.stops, rides: [...this.ropes.map((r) => r.names), ...(this.runs.length ? [SLOPE] : [])], metro: this.metro.map((m) => namesOf(m.names)) });
  }

  get mover(): Mover {
    return { walk: this.walk, fly: this.wings, ride: this.ride, drive: this.drive, ski: this.ski }[this.how];
  }

  get moving(): boolean {
    return this.mover.moving || this.change.running || this.turn !== null || this.guide !== null;
  }

  /** Metres over the ground. */
  get over(): number {
    const { how, wings, ride, city } = this;
    return how === 'fly' ? wings.over : how === 'ride' ? ride.z - city.height(ride.at.x, ride.at.y) : 1.7;
  }

  get near(): number {
    return nearness(this.over);
  }

  /** What a link says: somebody who opens it has no cabin and no car, but sees the same. */
  get way(): Way {
    return this.how === 'fly' || (this.how === 'ride' && this.over > 6) ? 'fly' : 'walk';
  }

  /** Loud or silent: a page in the background and somebody over the map hear nothing. */
  private listen(): void {
    const { sound } = this;
    if (!sound) return;
    const ctx = sound.ctx as AudioContext;
    const on = this.audible && this.hands.on && !document.hidden;
    if (on) void ctx.resume();
    sound.loud(on ? 0.9 : 0, on ? 0.25 : 0.1);
    // a moment later nothing is left to be cut off
    if (!on) window.setTimeout(() => !(this.audible && this.hands.on && !document.hidden) && void ctx.suspend(), 700);
  }

  /** Somebody has arrived and may move. */
  begin(way: Way = 'walk', over = 60): void {
    this.hands.rest();
    this.hands.on = true;
    this.hud.show(true);
    this.listen();
    this.count();
    if (way === 'fly') {
      this.wings.start(this.walk.at, over);
      this.goes('fly');
    } else this.goes('walk');
    this.fresh = 0;
    const { hints } = this.page.text();
    if (!this.guide) this.tell(way, this.phone ? (way === 'fly' ? hints.flyTouch : hints.touch) : way === 'fly' ? hints.flyKeys : hints.keys);
    // they have learned to walk: now they may learn what for
    if (way === 'walk') window.setTimeout(() => this.hands.on && !this.guide && !this.apples.eaten.size && this.tell('apples', hints.apples(this.apples.notes.length)), 9500);
  }

  private tell(what: string, text: string): void {
    if (this.told.has(what)) return;
    this.told.add(what);
    this.hud.hint(text);
  }

  end(): void {
    this.hands.on = false;
    this.hands.rest();
    this.hud.show(false);
    this.eagle.visible = false;
    this.listen();
    this.open = null;
    this.apples.hide();
    this.lifts?.hide();
    this.ride.leave();
    this.drive.there = false;
    this.pair?.show(null, this.camera);
  }

  private goes(how: How): void {
    this.how = how;
    this.hud.moves(how);
  }

  /** From the words of one language to another. */
  speak(): void {
    this.hud.speak();
  }

  // ------------------------------------------------------------ in the air

  private takeOff(): void {
    this.stopTour();
    this.change.start(this.camera, this.calm ? 0 : 1.5);
    this.wings.start(this.walk.at);
    this.goes('fly');
    const { hints } = this.page.text();
    this.tell('fly', this.phone ? hints.flyTouch : hints.flyKeys);
    this.page.wake();
  }

  private land(): void {
    const { at } = this.wings;
    const far = Math.min(this.wings.over * 0.8, 60);
    const to = { x: at.x + Math.sin(at.heading * RAD) * far, y: at.y + Math.cos(at.heading * RAD) * far, heading: at.heading, pitch: 2 };
    if (this.wings.over > HIGH * 0.8 || !this.street.ready(to.x, to.y)) {
      void this.page.travel(to, null, true);
      return;
    }
    this.change.start(this.camera, this.calm ? 0 : 1.1 + Math.min(this.wings.over / 90, 1.8));
    this.afoot(to);
    this.outlook();
  }

  private afoot(to: Stand): void {
    this.walk.stand(to);
    this.walk.free();
    this.hands.rest();
    this.goes('walk');
    this.page.remember();
  }

  // ------------------------------------------------------------ cable cars

  /** To the lower station of a cable car and into the next cabin. */
  private async toRide(i: number): Promise<void> {
    this.stopTour();
    const rope = this.ropes[i];
    if (!rope) return this.toSlope();
    const [x, y] = rope.posts[0];
    if (Math.hypot(this.walk.at.x - x, this.walk.at.y - y) > 60) await this.page.travel({ x, y, heading: along(rope, 0, 1).heading, pitch: 6 });
    if (this.how === 'walk' && Math.hypot(this.walk.at.x - x, this.walk.at.y - y) < 90) this.board(rope, true);
  }

  private board(rope: Rope, up: boolean): void {
    this.shut();
    this.change.start(this.camera, this.calm ? 0 : 1.2);
    this.hands.rest();
    this.ride.start(rope, up);
    this.goes('ride');
    const { hints } = this.page.text();
    this.tell('ride', this.phone ? hints.rideTouch : hints.rideKeys);
    this.page.wake();
  }

  /** Out of the cabin: where it arrives, or, for those who have seen enough, at the nearer station. */
  private alight(): void {
    const to = { ...this.ride.station(), pitch: 2 };
    this.ride.leave();
    if (!this.street.ready(to.x, to.y)) {
      this.goes('walk');
      void this.page.travel(to, null, true);
      return;
    }
    this.change.start(this.camera, this.calm ? 0 : 1.2);
    this.afoot(to);
    this.outlook();
  }

  // ------------------------------------------------------------ on skis

  /** Snow deep enough to slide on. */
  private snowy(x: number, y: number): boolean {
    return this.city.height(x, y) > this.city.uniforms.uGrass.value.w + 60;
  }

  /** To the top of the longest run, and there is winter. */
  private async toSlope(): Promise<void> {
    const run = this.runs.reduce((a, b) => (lengthOf(b) > lengthOf(a) ? b : a));
    // where it has left the houses around the cable car behind
    const { x, y, heading } = placeOn(run, 48);
    if (!this.snowy(x, y)) this.page.winter();
    await this.page.travel({ x, y, heading, pitch: -4 });
    if (this.how === 'walk' && Math.hypot(this.walk.at.x - x, this.walk.at.y - y) < 40) this.skisOn();
  }

  private skisOn(): void {
    const { ski, walk, street, city } = this;
    const { at } = walk;
    this.shut();
    this.stopTour();
    this.pair ??= new Pair(city, street.shadows, street.uniforms, (x, y) => street.surface(x, y));
    const run = runAt(this.runs, at.x, at.y);
    this.change.start(this.camera, this.calm ? 0 : 0.9);
    ski.start({ x: at.x, y: at.y, heading: clearest((x, y) => street.room(x, y), at.x, at.y, run && run.far < 60 ? run.heading : at.heading) });
    this.hands.rest();
    this.goes('ski');
    const { hints } = this.page.text();
    this.tell('ski', this.phone ? hints.skiTouch : hints.skiKeys);
    this.page.wake();
  }

  private skisOff(): void {
    this.pair?.show(null, this.camera);
    this.change.start(this.camera, this.calm ? 0 : 0.8);
    this.afoot({ ...this.ski.at, pitch: 2 });
  }

  // ------------------------------------------------------------ at the wheel

  /** Into the car one has left here, or into one that waits on the nearest street. */
  private takeCar(): void {
    const { drive, street, page } = this;
    const { at } = this.walk;
    this.stopTour();
    const mine = drive.there && drive.room(at.x, at.y) < 4;
    const to = mine ? { x: drive.at.x, y: drive.at.y, heading: drive.heading } : street.life.traffic.lane(at.x, at.y, at.heading);
    if (!to) return this.hud.hint(page.text().noRoad, 6);
    this.shut();
    this.change.start(this.camera, this.calm ? 0 : 1.3);
    drive.start(to);
    this.hands.rest();
    this.goes('drive');
    const { hints } = page.text();
    this.tell('drive', this.phone ? hints.driveTouch : hints.driveKeys);
    page.wake();
  }

  private leaveCar(): void {
    const { drive } = this;
    drive.speed = 0;
    drive.braking = false;
    const h = drive.heading * RAD;
    const side = drive.kind.wide / 2 + 0.75;
    this.change.start(this.camera, this.calm ? 0 : 1);
    this.afoot({ x: drive.at.x - Math.cos(h) * side, y: drive.at.y + Math.sin(h) * side, heading: drive.at.heading, pitch: 2 });
  }

  // ------------------------------------------------------------ places

  private async visit(i: number): Promise<void> {
    this.stopTour();
    const stop = this.stops[i];
    await this.page.travel(stop);
  }

  private async underground(i: number): Promise<void> {
    const station = this.metro[i];
    this.stopTour();
    this.hud.tunnel(namesOf(station.names));
    if (this.audible) this.sound?.metro();
    const { at } = this.walk;
    const door = this.door(station, at.x, at.y);
    try {
      await Promise.all([this.page.travel({ ...door, pitch: 3 }, namesOf(station.names)), new Promise((r) => setTimeout(r, 2600))]);
    } finally {
      this.hud.tunnel(null);
    }
  }

  /** The way out that is nearest to where somebody has come from; they look at the mountains. */
  private door(s: Station, x: number, y: number): { x: number; y: number; heading: number } {
    let best = { x: s.x, y: s.y, heading: 180 };
    let least = Infinity;
    for (let i = 0; i < s.doors.length; i += 2) {
      const d = Math.hypot(s.doors[i] - x, s.doors[i + 1] - y);
      if (d < least) [least, best] = [d, { x: s.doors[i], y: s.doors[i + 1], heading: 180 }];
    }
    return best;
  }

  /** From stop to stop, by itself. */
  private async tour(i: number): Promise<void> {
    if (i >= this.stops.length) return this.stopTour();
    this.shut();
    const guide = { stop: i, left: Infinity, idle: 0 };
    this.guide = guide;
    const stop = this.stops[i];
    await this.page.travel(stop);
    if (this.guide !== guide) return;
    this.hud.paper(stop, [i + 1, this.stops.length]);
    guide.left = 5 + stop[this.page.tongue()][1].length / 15;
    guide.idle = 0;
  }

  private stopTour(): void {
    if (!this.guide) return;
    this.guide = null;
    this.hud.paper(null);
  }

  // ------------------------------------------------------------ apples

  private count(): void {
    const { apples, hud } = this;
    hud.eaten(apples.notes.filter((n) => apples.eaten.has(n.id)).length, apples.notes.length);
  }

  /** Turns to the nearest apple that is left. */
  private face(): void {
    const { at } = this.mover;
    const next = this.apples.left(at.x, at.y)[0];
    if (next) this.turn = { heading: Math.atan2(next.note.x - at.x, next.note.y - at.y) / RAD, pitch: this.how === 'walk' ? 2 : at.pitch };
  }

  /** Towards the mountains. */
  face180(): void {
    this.turn = { heading: 180, pitch: this.how === 'walk' ? 5 : this.mover.at.pitch };
  }

  private shut(): void {
    this.passed = this.open ?? this.passed;
    this.open = null;
    if (!this.guide) this.hud.paper(null);
  }

  private pick(): void {
    const { apples, hud, how } = this;
    const { at } = this.mover;
    if (this.guide || how === 'ride') return;
    const reach = how === 'fly' ? (this.wings.over < 14 ? BEAK : 0) : how === 'drive' || how === 'ski' ? HAND + 2 : HAND;
    const note = apples.at(at.x, at.y, reach);
    if (this.passed && Math.hypot(this.passed.x - at.x, this.passed.y - at.y) > reach + 4) this.passed = null;
    // a core tells its story again to somebody who walks up to it, not to everybody who rushes by
    if (note && note !== this.open && note !== this.passed && (how === 'walk' || !apples.eaten.has(note.id))) {
      this.open = note;
      if (apples.eat(note)) {
        if (this.audible) this.sound?.dombra();
        this.count();
        this.page.remember();
      }
      hud.paper(note);
    }
    if (this.open && Math.hypot(this.open.x - at.x, this.open.y - at.y) > (how === 'fly' ? 130 : 16)) this.shut();
  }

  // ------------------------------------------------------------ every frame

  step(dt: number, sky: When): { x: number; y: number; far: number; reach: number } {
    const { mover, street, turn, guide, camera } = this;
    if (turn) {
      const k = 1 - Math.exp(-dt * (this.calm ? 60 : 4));
      const d = turned(mover.at.heading, turn.heading);
      mover.at.heading += d * k;
      mover.at.pitch += (turn.pitch - mover.at.pitch) * k;
      if (Math.abs(d) < 0.3) this.turn = null;
    }
    if (guide) {
      if (guide.idle > 0) guide.idle -= dt;
      else {
        // somebody who listens to a guide looks around a little
        if (!this.calm && Number.isFinite(guide.left)) mover.at.heading += dt * 1.1 * Math.cos(guide.left * 0.45);
        guide.left -= dt;
        if (guide.left < 0) void this.tour(guide.stop + 1);
      }
    }
    this.lifts?.run(dt);
    mover.step(dt);
    mover.place(camera);
    this.change.step(dt, camera);
    const { at } = mover;
    const { over } = this;
    if (this.how !== 'walk') Object.assign(this.walk.at, { x: at.x, y: at.y, heading: at.heading });
    if (over < HIGH) {
      street.life.sky(sky);
      street.life.driven = this.how === 'drive';
      street.life.visitor = this.how === 'drive' ? this.drive.obstacle : this.how === 'walk' || this.how === 'ski' ? { x: at.x, y: at.y, vx: 0, vy: 0, long: 0.25, half: 0.25 } : null;
      street.update(at.x, at.y, camera, dt);
    } else if (street.open && over > HIGH * 1.15) street.leave();
    this.lifts?.update(camera);
    if (this.how === 'ski') this.pair?.show(this.ski, camera);
    if (this.how === 'walk' && this.walk.skates) this.tell('skate', this.page.text().hints.skate);
    const { eagle, wings } = this;
    // the eyes of whoever takes off are still inside of it
    const out = this.how === 'fly' ? Math.hypot(camera.position.x - at.x, camera.position.y - at.y, camera.position.z - wings.z) - 1 : 0;
    eagle.visible = out > 0;
    if (eagle.visible) eagle.place(at.x, at.y, wings.z, wings.body.heading, wings.body.pitch, this.calm ? 0 : wings.body.bank, wings.effort, wings.beat, Math.min(out / 1.8, 1));
    // no rain through the roof of a cabin
    this.city.fall.dry = this.how === 'ride' ? 1.7 : 0;
    if (this.audible) this.sound?.hear(this.ears(sky), dt);
    this.apples.update(camera);
    this.pick();
    this.hud.pace(this.how === 'drive' ? Math.abs(this.drive.speed) * 3.6 : this.how === 'ski' ? this.ski.speed * 3.6 : null);
    this.fresh -= dt;
    if (this.fresh < 0) {
      this.fresh = 0.2;
      this.look();
    }
    const h = at.heading * RAD;
    const far = 160 + over * 2;
    return { x: at.x + Math.sin(h) * far, y: at.y + Math.cos(h) * far, far, reach: Math.min(640 + over * 6, 6000) };
  }

  private ears({ hour, season, weather }: When): Ears {
    const { how, walk, wings, drive, ride, ski, lifts, street } = this;
    const { x, y, heading } = this.mover.at;
    const speed = how === 'fly' ? wings.speed : how === 'drive' ? drive.speed : how === 'ski' ? ski.speed : how === 'ride' ? (lifts?.taken?.rope.pace ?? 0) * (lifts?.rate ?? 0) : 0;
    const high = how === 'fly' ? wings.z : how === 'ride' ? ride.z : street.height(x, y);
    return { how, x, y, heading, over: this.over, high, hour, season, weather, ...this.around, steps: walk.steps, pace: walk.pace, cars: street.life.traffic.cars, speed, effort: how === 'fly' ? wings.effort : how === 'ski' ? (ski.lift ? 0 : ski.edge) : drive.effort, beat: wings.beat };
  }

  /** What the plates say; five times a second is enough. */
  private look(): void {
    const { hud, street, apples, city } = this;
    const { at } = this.mover;
    if (this.audible) {
      const floor = street.floor(at.x, at.y);
      // the roads are cleared, the rest is not
      this.around = { floor: this.walk.skates ? 'ice' : city.height(at.x, at.y) > city.uniforms.uGrass.value.w && floor !== 'stone' ? 'snow' : floor, water: street.water(at.x, at.y), leaves: street.leaves(at.x, at.y) };
    }
    const { signs } = street;
    const plate = this.over < 60 ? signs.nearest(at.x, at.y) : null;
    const address: Address = plate && signs.address ? signs.address(plate.tile, plate.slot) : null;
    const mark = city.marks.find((m) => m.id !== 'yurt' && Math.hypot(m.x - at.x, m.y - at.y) < m.radius + 45);
    const run = this.how === 'ski' || this.how === 'walk' ? runAt(this.runs, at.x, at.y) : null;
    if (mark) hud.here(mark.names, null, 0);
    // on a run of the resort: its name, and how high one still is
    else if (run && run.far < RUN && runNames(run.run)) hud.here(runNames(run.run), this.page.text().metres(number(street.height(at.x, at.y))), 0);
    else hud.here(address?.names ?? null, address?.number ?? null, this.how === 'fly' ? this.wings.z : this.how === 'ride' ? this.ride.z : street.height(at.x, at.y));
    const left = apples.left(at.x, at.y);
    const bearing = (n: Note) => Math.atan2(n.x - at.x, n.y - at.y) / RAD;
    hud.nearest(left.length ? Math.round(left[0].d) : null, left.length ? turned(at.heading, bearing(left[0].note)) : 0);
    hud.radar(left.filter((n) => n.d < 500).slice(0, 6).map(({ note, d }) => ({ bearing: bearing(note), far: Math.min(d / 500, 1) })));
    this.offers();
  }

  /** What can be done only here. */
  private offers(): void {
    const { hud, metro, how, lifts } = this;
    const { at } = this.mover;
    const t = this.page.text();
    if (how === 'ride') return hud.offer(t.leaveRide, () => this.alight());
    if (how === 'drive' && Math.abs(this.drive.speed) < 1.5) return hud.offer(t.otherCar, () => this.drive.change());
    if (how === 'walk' && this.drive.there && this.drive.room(at.x, at.y) < 2.5) return hud.offer(t.drive, () => this.takeCar());
    if (how === 'ski' && this.ski.speed > 3) return hud.offer(null);
    const run = how === 'walk' && !this.guide && this.snowy(at.x, at.y) ? runAt(this.runs, at.x, at.y) : null;
    const slope = run && run.far < RUN + 9;
    if ((how === 'walk' || how === 'ski') && !this.guide) {
      for (const r of lifts?.ropes ?? []) {
        for (const up of [true, false]) {
          const [x, y] = r.posts[up ? 0 : r.posts.length - 1];
          // whoever has come up here wants to go down by himself
          if (!up && (slope || how === 'ski')) continue;
          if (!r.chairs && Math.hypot(x - at.x, y - at.y) < DOORWAY) return hud.offer(t.board, () => this.board(r, up));
        }
      }
      if (slope) return hud.offer(t.skisOn, () => this.skisOn());
      for (const s of metro) {
        for (let i = 0; i < s.doors.length; i += 2) if (Math.hypot(s.doors[i] - at.x, s.doors[i + 1] - at.y) < 14) return hud.offer(t.metro, () => hud.where('metro'));
      }
    }
    hud.offer(null);
  }

  /** In front of the plate of a house, looking at it. */
  before(tile: number, slot: number): Stand | null {
    const plate = this.street.signs.plateOf(tile, slot);
    if (!plate) return null;
    const room = (x: number, y: number) => this.street.room(x, y);
    const [sin, cos] = [Math.sin(plate.turn), Math.cos(plate.turn)];
    // as far away as the street allows
    let far = 3;
    for (let d = 2; d <= 15; d += 0.5) if (room(plate.x + sin * d, plate.y + cos * d) > 0.8) far = d;
    return { x: plate.x + sin * far, y: plate.y + cos * far, heading: (plate.turn / RAD + 180 + 360) % 360, pitch: 9 };
  }

  /** The nearest free spot for somebody who comes from above; `anywhere` = no matter where they look. */
  settle(to: Stand, anywhere = false): void {
    const at = { ...to, ...(anywhere && this.street.exit(to.x, to.y)) };
    this.walk.stand(at);
    Object.assign(this.walk.at, spot((x, y) => this.street.room(x, y), at.x, at.y, 0.55, 0.9));
    if (anywhere) this.outlook();
  }

  /** Not with the nose to a wall. */
  private outlook(): void {
    const { at } = this.walk;
    at.heading = clearest((x, y) => this.street.room(x, y), at.x, at.y, at.heading);
  }
}

/** For somebody who goes out for the first time. The map is still flying: nothing here may stop its picture for long. */
export function prepare(...[city, ...rest]: ConstructorParameters<typeof Down>): Down {
  city.made = [];
  const down = new Down(city, ...rest);
  down.street.compile(city.made);
  city.made = null;
  return down;
}

export { between, lens, look, sightOf, type Stand };
