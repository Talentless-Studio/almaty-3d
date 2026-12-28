/**
 * The way from the map down into the streets and back. What happens there is in street/down.ts,
 * which is loaded when somebody goes out for the first time.
 */
import type { City } from './city/city.ts';
import type { When } from './city/climate.ts';
import { json } from './city/load.ts';
import type { Rig } from './city/rig.ts';
import type { View } from './city/view.ts';
import type { Eggs } from './eggs.ts';
import type { Way } from './link.ts';
import { Slide } from './slide.ts';
import type { Address } from './street/signs.ts';

type Module = typeof import('./street/down.ts');
type Down = InstanceType<Module['Down']>;
type Stand = import('./street/down.ts').Stand;
type Rides = import('./street/down.ts').Rides;
type Page = import('./street/down.ts').Page;
type Trip = import('./street/down.ts').Trip;
type Sight = import('./street/watch.ts').Sight;

export interface Surroundings extends Omit<Page, 'travel' | 'toMap'> {
  city: City;
  rig: Rig;
  view: View;
  canvas: HTMLCanvasElement;
  base: string;
  phone: boolean;
  calm: () => boolean;
  /** the ground is known: before that nobody can stand on it */
  ready: Promise<void>;
  hidden: Eggs;
  address: () => Promise<(tile: number, slot: number) => Address>;
  /** the map is left: nothing is chosen there any more */
  leave: () => void;
  /** the streets are late, or cannot be loaded at all; null = never mind */
  say: (what: 'slow' | 'lost' | null) => void;
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** After so many milliseconds over a street that does not come somebody has to be told why. */
const PATIENCE = 7000;
/** Whoever wants to go out has seen the map: the part of the usual time that the flight takes. */
const HASTE = 0.68;
/** The last seconds of a flight, so slow that nobody sees how the graphics card gets its work. */
const SLOW = 0.75;

export class Outside {
  /** where somebody is: over the map, on the way down, in the street, on the way up */
  stage: 'map' | 'down' | 'out' | 'up' = 'map';
  down: Down | null = null;
  /** 0 = the map, 1 = the street */
  share = 0;
  private module: Module | null = null;
  private fall = new Slide(0);
  private at: Surroundings;
  /** a later wish wins */
  private wish = 0;
  private arrived: (() => void) | null = null;

  constructor(at: Surroundings) {
    this.at = at;
  }

  private loading: Promise<Down> | null = null;
  /** Its code comes while somebody looks at the map: whoever goes out then does not wait for the line. Nothing of it runs yet. */
  ahead(): void {
    if (this.loading || this.module || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    void import('./street/down.ts').then((m) => (this.module ??= m), () => {}); // whoever goes out will try again
  }

  /** Everything that is needed down there. May be called before somebody goes. */
  load(): Promise<Down> {
    return (this.loading ??= Promise.all([this.fetch(), this.at.ready])
      .then(([parts]) => this.build(...parts))
      .catch((error) => {
        this.loading = null; // the next click tries again
        throw error;
      }));
  }

  private async fetch(): Promise<[Module, Rides]> {
    // the places of the tour and the ropes of the cable cars have to be known before the first tree is planted
    const [module, rides, written] = await Promise.all([this.module ?? import('./street/down.ts'), json<Rides>(`${this.at.base}rides.json`), this.at.hidden.load()]);
    // a city where some of the buttons lead nowhere is worse than none: the next click tries again
    if (!written.stops.length) throw new Error('the list of places has not come');
    return [module, rides];
  }

  private build(module: Module, rides: Rides): Down {
    this.module = module;
    const { city, rig, view, canvas, base, phone, calm, hidden, address, wake } = this.at;
    const down = module.prepare(city, view, rig.camera, canvas, base, phone, calm(), hidden, rides, { ...this.at, toMap: () => void this.up(), travel: (to, trip) => this.travel(to, trip) });
    const { street } = down;
    street.onChange = wake;
    void address().then((find) => (street.signs.address = find));
    return (this.down = down);
  }

  /** For films, see shot.ts: the streets without a visitor and what puts an eye there. */
  async film(): Promise<Module & { down: Down }> {
    const down = await this.load();
    await down.street.settle();
    down.street.arrive();
    return { ...this.module!, down };
  }

  /** Something that only whoever is down there can do. It says how to get there itself. */
  async send(act: (down: Down) => void): Promise<void> {
    const { say } = this.at;
    const { wish } = this;
    const late = setTimeout(() => say('slow'), PATIENCE);
    const down = await this.load().catch((error) => (console.warn(error), null));
    clearTimeout(late);
    if (wish !== this.wish) return;
    say(down ? null : 'lost');
    if (down) act(down);
  }

  /** Something else is wanted of the map: whoever was on the way down does not go there any more. */
  stay(): void {
    if (this.stage === 'out') return;
    this.drop();
    if (this.stage === 'down') this.cut();
  }
  private drop(): void {
    this.wish++;
    this.at.say(null);
    this.bare(false);
  }

  /** Down from the map to a place in the street. `direct` = without the flight there, `anywhere` = nobody has said where to look, `sight` = what somebody is shown there. */
  async go(to: Stand, { direct = false, way = 'walk' as Way, over = 60, door = null as [tile: number, slot: number] | null, anywhere = false, sight = null as Sight | null } = {}): Promise<boolean> {
    const wish = ++this.wish;
    this.bare(true);
    // whoever is shown around waits for the next place, not for the way there
    if (this.stage !== 'map') await this.rise(sight ? 1 : 1.6);
    if (wish !== this.wish) return false;
    const { rig, calm, leave, wake, say } = this.at;
    const still = direct || calm();
    const above = { x: to.x, y: to.y, heading: to.heading, distance: way === 'fly' ? Math.max(over * 1.6, 150) : 170, tilt: 32 };
    const flown = still ? Promise.resolve(rig.set(above)) : rig.fly({ ...rig.pose, ...above }, undefined, HASTE);
    leave();
    say(null);
    // whoever has to wait gets the map back and may choose something else
    const late = setTimeout(() => {
      if (wish !== this.wish) return;
      say('slow');
      this.bare(false);
    }, PATIENCE);
    // no connection, or a newer version of the page has taken the place of this one
    const down = await this.load().catch((error) => (console.warn(error), null));
    if (wish !== this.wish || !down) {
      clearTimeout(late);
      if (wish !== this.wish) return false;
      say('lost');
      this.bare(false);
      return false;
    }
    const { street, walk } = down;
    walk.stand(to);
    // the streets are built around whoever moves: a car or skis left behind would keep them where they stand
    down.how = 'walk';
    this.stage = 'down';
    rig.asleep = true;
    this.fall.go(0, 0);
    wake();
    while (wish === this.wish && rig.left > SLOW) await pause(30);
    await street.settle();
    await flown;
    // the ground has to be there before anybody lands on it
    while (wish === this.wish && over < 300 && !street.ready(walk.at.x, walk.at.y)) await pause(50);
    clearTimeout(late);
    if (wish !== this.wish) return false;
    say(null);
    this.bare(true);
    const plate = door && down.before(...door);
    if (way !== 'fly') down.settle(plate ?? to, anywhere && !plate, sight);
    else down.wings.start(to, over);
    down.how = sight ? 'watch' : way;
    // nobody has seen them yet: they begin where somebody will stand now
    down.wonders?.hide();
    this.fly = { way, over, shown: !!sight };
    this.fall.go(1, still ? 0 : sight ? 1.7 : 1.9);
    wake();
    await new Promise<void>((done) => (this.arrived = done));
    if (wish !== this.wish) return false;
    this.bare(false);
    return true;
  }

  /** On the way nobody needs what belongs to the map. */
  private bare(on: boolean): void {
    const { dataset } = document.getElementById('ui')!;
    if (on) dataset.way = '';
    else delete dataset.way;
  }
  private fly = { way: 'walk' as Way, over: 60, shown: false };

  /** From one place in the street to another. */
  private async travel(to: Stand, { under, loose = !!under, way, over, sight }: Trip = {}): Promise<boolean> {
    const { down } = this;
    const { calm } = this.at;
    const near = down && this.stage === 'out' && Math.hypot(down.mover.at.x - to.x, down.mover.at.y - to.y) < 60;
    const direct = !!under || near || calm();
    if (under || near) {
      // through the dark, or a few steps
      if (under) await pause(350);
      this.cut();
    }
    return this.go(to, { direct, anywhere: loose, ...(way && { way, over }), ...(sight && { sight }) });
  }

  /** At once back over the map, without a flight. */
  private cut(): void {
    if (!this.down || this.stage === 'map') return;
    this.down.end();
    this.fall.go(0, 0);
    this.home();
  }

  private home(): void {
    this.stage = 'map';
    this.share = 0;
    this.down!.street.leave();
    this.down!.apples.hide();
    this.down!.wonders?.hide();
    this.down!.lifts?.hide();
    this.at.rig.asleep = false;
    this.at.rig.resize(innerWidth / innerHeight);
    this.arrived?.();
    this.arrived = null;
  }

  /** Back to the map. Whoever is still on the way down turns round. */
  up(): Promise<void> {
    this.drop();
    return this.rise(1.6);
  }

  private async rise(seconds: number): Promise<void> {
    const { down } = this;
    if (!down || this.stage === 'map') return;
    const { rig, calm, wake, remember } = this.at;
    if (this.stage !== 'up') {
      const over = this.stage === 'out' ? down.over : 0;
      down.end();
      const { at } = down.mover;
      this.stage = 'up';
      rig.set({ x: at.x, y: at.y, distance: Math.max(420, over * 1.5), heading: at.heading, tilt: 28 });
      this.fall.go(0, calm() ? 0 : seconds);
      wake();
    }
    await new Promise<void>((done) => {
      const before = this.arrived;
      this.arrived = () => {
        before?.();
        done();
      };
    });
    remember();
  }

  /** Pictures are needed. While somebody waits above the street too: with every one of them the street comes nearer to being ready, see Thaw. */
  get moving(): boolean {
    return this.fall.running || this.stage === 'down' || (this.stage === 'out' && !!this.down?.moving);
  }

  /** Puts the camera in its place. Answers what the maps of the ground should be sharp around. */
  step(now: number, dt: number, sky: When): { x: number; y: number; reach: number } | null {
    const { down, module } = this;
    if (!down || !module || this.stage === 'map') return null;
    const { rig, city } = this.at;
    const { camera } = rig;
    this.share = this.fall.step(now);
    if (this.stage === 'out') return down.step(dt, sky);
    const above = module.sightOf(camera);
    down.mover.place(camera);
    if (this.share < 1) module.between(camera, above, module.sightOf(camera), this.share, city.height(camera.position.x, camera.position.y));
    const { at } = down.mover;
    const { street } = down;
    street.life.sky(sky);
    street.life.visitor = null;
    // on the way there the map has the whole picture for itself
    const far = this.stage === 'down' && rig.left > SLOW;
    if (street.open || this.stage === 'down') street.update(at.x, at.y, camera, dt, far);
    down.lifts?.run(dt);
    if (!street.cold && !far) {
      down.apples.update(camera);
      // nothing happens while nobody can see it
      down.wonders?.step(this.fall.running ? dt : 0, camera, sky, at);
      down.lifts?.update(camera);
    }
    if (this.stage === 'down' && this.share === 1) {
      this.stage = 'out';
      street.arrive();
      down.begin(this.fly.way, this.fly.over, this.fly.shown);
      this.arrived?.();
      this.arrived = null;
    } else if (this.stage === 'up' && this.share === 0) this.home();
    const a = (at.heading * Math.PI) / 180;
    return { x: at.x + Math.sin(a) * 160, y: at.y + Math.cos(a) * 160, reach: 640 };
  }
}
