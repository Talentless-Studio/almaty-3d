import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rig } from '../web/src/city/rig.ts';
import { Outside, type Surroundings } from '../web/src/outside.ts';

const WAYS = ['walk', 'fly', 'ride', 'drive', 'ski'] as const;
type Said = 'slow' | 'lost' | null;

const ui: { dataset: { way?: string } } = { dataset: {} };
Object.assign(globalThis, { innerWidth: 1, innerHeight: 1, document: { getElementById: () => ui } });

const mover = () => ({ at: { x: 0, y: 0, heading: 0, pitch: 0 }, place() {}, start() {}, stand(to: object) { Object.assign(this.at, to); } });

/** Somebody in a street, with everything that draws left out. Blocks are there for whoever they were last asked for. */
function world(how: (typeof WAYS)[number], calm: boolean) {
  let middle = { x: 0, y: 0 };
  const movers = { walk: mover(), fly: mover(), ride: mover(), drive: mover(), ski: mover() };
  const down = {
    how, ...movers, wings: movers.fly, over: 2, moving: false, lifts: null,
    get mover(): ReturnType<typeof mover> { return movers[this.how]; },
    street: {
      cold: false, open: true, life: { sky() {}, visitor: null },
      settle: async () => {}, arrive() {}, leave() {},
      update: (x: number, y: number) => void (middle = { x, y }),
      ready: (x: number, y: number) => Math.hypot(x - middle.x, y - middle.y) < 100,
    },
    apples: { update() {}, hide() {} },
    begin() {}, end() {}, settle() {}, step: () => null,
  };
  const said: Said[] = [];
  const outside = new Outside({
    city: { height: () => 0 },
    rig: { camera: { position: { x: 0, y: 0 } }, pose: {}, set() {}, fly: async () => {}, resize() {} },
    calm: () => calm, leave() {}, wake() {}, remember() {}, say: (what: Said) => void said.push(what),
  } as unknown as Surroundings);
  return { outside, down, said };
}
type Inside = { loading: Promise<unknown>; module: unknown; down: unknown; stage: string; wish: number; fall: { go(to: number, s: number): void }; travel(to: object): Promise<boolean> };

/** Pictures until a promise is kept, or none is left. */
async function run(outside: Outside, until: Promise<unknown>): Promise<boolean> {
  let done = false;
  void until.then(() => (done = true));
  for (let i = 1; i < 60 && !done; i++) {
    outside.step(i, 1, {} as never);
    await new Promise((r) => setTimeout(r, 5));
  }
  // one who still waits is let go, or the test would never end
  (outside as unknown as Inside).wish++;
  return done;
}

for (const how of WAYS) {
  test(`from the list one gets to the other end of the city, also from: ${how}`, async () => {
    for (const calm of [true, false]) {
      const { outside, down, said } = world(how, calm);
      const inside = outside as unknown as Inside;
      Object.assign(inside, { loading: Promise.resolve(down), module: { sightOf: () => ({}), between() {} }, down, stage: 'out' });
      inside.fall.go(1, 0);
      assert.ok(await run(outside, inside.travel({ x: 9000, y: 4000, heading: 90, pitch: 0 })), 'never arrives');
      assert.equal(outside.stage, 'out');
      assert.equal(down.how, 'walk');
      assert.deepEqual([down.mover.at.x, down.mover.at.y], [9000, 4000]);
      assert.equal(said.at(-1), null);
    }
  });
}

test('whoever leads somebody learns whether they came with them', async () => {
  const { outside, down } = world('walk', true);
  const inside = outside as unknown as Inside;
  Object.assign(inside, { loading: Promise.resolve(down), module: { sightOf: () => ({}), between() {} }, down });
  const there = inside.travel({ x: 9000, y: 4000, heading: 90, pitch: 0 });
  assert.ok(await run(outside, there));
  assert.equal(await there, true);
  // they have chosen another place while they were on the way
  const led = inside.travel({ x: 100, y: 100, heading: 90, pitch: 0 });
  const own = outside.go({ x: -5000, y: 700, heading: 0, pitch: 0 });
  assert.ok(await run(outside, own));
  assert.deepEqual([await led, await own], [false, true]);
  assert.deepEqual([down.mover.at.x, down.mover.at.y], [-5000, 700]);
});

test('streets that cannot be loaded leave the map as it was, and somebody is told', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { outside, said } = world('walk', false);
  (outside as unknown as Inside).loading = Promise.reject(new Error('404'));
  assert.equal(await outside.go({ x: 1, y: 2, heading: 0, pitch: 0 }), false);
  assert.equal(outside.stage, 'map');
  assert.deepEqual(said, [null, 'lost']);
  assert.equal(ui.dataset.way, undefined, 'the map has to come back');
});

test('on the way down the plates of the map are gone, below they do not matter any more', async () => {
  const { outside, down } = world('walk', false);
  Object.assign(outside as unknown as Inside, { loading: Promise.resolve(down), module: { sightOf: () => ({}), between() {} }, down });
  const arrived = outside.go({ x: 9000, y: 4000, heading: 90, pitch: 0 });
  assert.equal(ui.dataset.way, '');
  assert.ok(await run(outside, arrived));
  assert.equal(ui.dataset.way, undefined);
});

test('whoever has to wait for the streets gets the map back', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { outside, said } = world('walk', true);
  (outside as unknown as Inside).loading = new Promise(() => {});
  void outside.go({ x: 1, y: 2, heading: 0, pitch: 0 });
  t.mock.timers.tick(6900);
  assert.deepEqual([said.at(-1), ui.dataset.way], [null, '']);
  t.mock.timers.tick(200);
  assert.deepEqual([said.at(-1), ui.dataset.way], ['slow', undefined]);
});

test('whoever is quicker than the first picture gets into the street when it is there', async () => {
  const { outside, down } = world('walk', false);
  let begin = () => {};
  let known = false;
  const inside = outside as unknown as Inside & { at: object };
  Object.assign(inside.at, { ready: new Promise<void>((done) => (begin = done)), address: () => new Promise(() => {}) });
  // nothing of the streets may be built on ground that nobody knows
  const module = { prepare: () => (assert.ok(known), Object.assign(down.street, { signs: {} }), down), sightOf: () => ({}), between() {} };
  Object.assign(inside, { fetch: async () => [module, {}] });
  const there = outside.go({ x: 10, y: 20, heading: 0, pitch: 0 });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(outside.stage, 'map');
  known = true;
  begin();
  assert.ok(await run(outside, there));
  assert.equal(await there, true);
});

test('something else that is wanted of the map ends the way down', async () => {
  const { outside, down, said } = world('walk', false);
  const inside = outside as unknown as Inside;
  let come = (_: unknown) => {};
  Object.assign(inside, { loading: new Promise((done) => (come = done)), module: { sightOf: () => ({}), between() {} } });
  // the streets are still loading
  const first = outside.go({ x: 10, y: 20, heading: 0, pitch: 0 });
  outside.stay();
  come(down);
  assert.equal(await first, false);
  assert.deepEqual([outside.stage, ui.dataset.way, said.at(-1)], ['map', undefined, null]);
  // the way is over, but not a single house stands there yet
  inside.down = down;
  down.street.ready = () => false;
  const second = outside.go({ x: 10, y: 20, heading: 0, pitch: 0 });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(outside.stage, 'down');
  outside.stay();
  assert.equal(await second, false);
  assert.deepEqual([outside.stage, ui.dataset.way], ['map', undefined]);
  // and what only somebody down there can do is forgotten too
  let done = false;
  Object.assign(inside, { loading: new Promise((r) => (come = r)) });
  const sent = outside.send(() => (done = true));
  outside.stay();
  come(down);
  await sent;
  assert.equal(done, false);
});

test('nobody waits for a flight that something else has ended', async () => {
  Object.assign(globalThis, { window: { addEventListener() {} } });
  const rig = new Rig({ addEventListener() {} } as unknown as HTMLCanvasElement, () => 800);
  const to = { ...rig.pose, x: 5000 };
  let arrived = 0;
  void rig.fly(to).then(() => arrived++);
  void rig.fly({ ...to, x: 900 }).then(() => arrived++);
  await new Promise((r) => setTimeout(r));
  assert.equal(arrived, 1, 'another flight');
  rig.set({ x: 0 });
  await new Promise((r) => setTimeout(r));
  assert.equal(arrived, 2, 'a place');
  assert.equal(rig.flying, false);
});
