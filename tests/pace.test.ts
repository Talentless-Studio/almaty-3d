import assert from 'node:assert/strict';
import { test } from 'node:test';
import { graphics, Pace } from '../web/src/pace.ts';

const PAGE = (390 * 844) / 1e6;
/** `fixed` = milliseconds of a picture without any pixels, `million` = for a million of them, `beat` = the screen shows no more than one in so many. */
interface Device {
  fixed: number;
  million: number;
  beat?: number;
  /** the next picture is begun while the last one waits for its beat */
  queue?: boolean;
  /** every so many pictures one takes that much longer */
  hitch?: [every: number, ms: number];
}

/** Draws for so many seconds. Answers when the size has changed, and what a picture takes in the end. */
function draw(pace: Pace, { fixed, million, beat = 1000 / 60, queue, hitch = [Infinity, 0] }: Device, seconds: number, from = 1000) {
  const changes: [second: number, ratio: number][] = [];
  const shown: number[] = [];
  let [ready, now, n] = [from, from, 0];
  while (now < from + seconds * 1000) {
    const cost = Math.max(fixed + million * PAGE * pace.ratio ** 2, beat) + (++n % hitch[0] ? 0 : hitch[1]);
    ready = (queue ? ready : now) + cost;
    now = Math.ceil(ready / beat - 1e-6) * beat;
    shown.push(now);
    if (pace.step(now)) changes.push([(now - from) / 1000, pace.ratio]);
  }
  /** pictures a second in the second that begins then */
  const rate = (second: number) => shown.filter((t) => t >= from + second * 1000 && t < from + second * 1000 + 1000).length;
  return { changes, rate, now };
}
const phone = () => new Pace(() => 2, () => 0.8);

test('a device that is quick enough keeps every pixel', () => {
  for (const queue of [false, true]) {
    const pace = phone();
    assert.deepEqual(draw(pace, { fixed: 3, million: 4, queue }, 30).changes, []);
    assert.equal(pace.ratio, 2);
  }
});

test('a weak phone is smooth after three seconds, and as sharp as it can be', () => {
  for (const queue of [false, true]) {
    for (let fixed = 1; fixed <= 9; fixed += 0.5) {
      // from twenty-five pictures a second down to seven, with all the pixels
      for (let million = 26; million <= 100; million += 3) {
        const pace = phone();
        const { changes, rate } = draw(pace, { fixed, million, queue }, 20);
        const best = Math.min(Math.max(Math.sqrt((1000 / 60 - fixed) / million / PAGE), 0.8), 2);
        const least = fixed + million * PAGE * 0.64;
        const of = `${fixed} + ${million}, ${queue ? 'queue' : 'beat'}, best ${best.toFixed(2)}: ${JSON.stringify(changes)}, ${[1, 2, 3, 4, 5, 6, 19].map(rate)}`;
        assert.ok(changes.length > 0 && changes.length < 9, of);
        if (least < 1000 / 60) {
          assert.ok(rate(19) >= 40, of);
          assert.ok(Math.min(rate(3), rate(4), rate(5), rate(6)) >= 28, of);
        }
        assert.ok(pace.ratio > best * 0.8, of);
      }
    }
  }
});

test('what was slow for a while gets its pixels back, and a weak phone is not asked too often', () => {
  // somebody else uses the graphics card for twelve seconds
  const pace = phone();
  const { now } = draw(pace, { fixed: 20, million: 60 }, 12);
  assert.ok(pace.ratio < 1.3, String(pace.ratio));
  draw(pace, { fixed: 2, million: 5 }, 45, now);
  assert.equal(pace.ratio, 2);
  // a phone that is weak for good: five minutes, and how many of its seconds are not smooth
  for (const queue of [false, true]) {
    const weak = phone();
    const { rate } = draw(weak, { fixed: 4, million: 45, queue }, 300);
    const jerky = Array.from({ length: 290 }, (_, k) => rate(k + 5)).filter((n) => n < 40).length;
    assert.ok(jerky < 12, `${jerky} s, ${queue}`);
    assert.ok(weak.ratio > 0.8);
  }
});

test('a step that the beat of the screen hides is followed by a second one', () => {
  // thirty pictures a second, and still thirty after the first step
  const pace = phone();
  const { rate } = draw(pace, { fixed: 11, million: 16.5 }, 10);
  assert.ok(rate(8) >= 59);
  assert.ok(pace.ratio >= 0.8 && pace.ratio < 1.03, String(pace.ratio));
});

test('no pixel is taken from a phone that leaves out pictures on purpose', () => {
  const pace = phone();
  const saver = { fixed: 4, million: 3, beat: 1000 / 30 };
  const { changes, now } = draw(pace, saver, 20);
  assert.equal(changes.length, 3, 'two steps and back');
  assert.ok(changes.at(-1)![0] < 4.2);
  assert.equal(pace.ratio, 2);
  // it asks once more after a while, and never again
  assert.equal(draw(pace, saver, 30, now).changes.length, 3);
  assert.equal(draw(pace, saver, 200, now + 30000).changes.length, 0);
  assert.equal(pace.ratio, 2);
});

test('a slow processor is no reason for a coarse picture either', () => {
  for (const queue of [false, true]) {
    const pace = phone();
    draw(pace, { fixed: 60, million: 3, queue }, 20);
    assert.equal(pace.ratio, 2);
  }
});

test('single long pictures do not count', () => {
  assert.deepEqual(draw(phone(), { fixed: 5, million: 4, hitch: [12, 180] }, 20).changes, []);
  assert.deepEqual(draw(phone(), { fixed: 5, million: 4, hitch: [6, 60] }, 20).changes, []);
});

test('the street begins with what the map has learned, and the map keeps its own', () => {
  const pace = phone();
  draw(pace, { fixed: 4, million: 28 }, 12);
  const map = pace.ratio;
  assert.ok(map < 1.2 && map > 0.9, String(map));
  assert.equal(pace.enter('street'), false, 'nothing jumps on arrival');
  draw(pace, { fixed: 4, million: 45 }, 12, 40000);
  const street = pace.ratio;
  assert.ok(street < map, `${map} ${street}`);
  assert.equal(pace.enter('map'), true);
  assert.equal(pace.ratio, map);
  assert.equal(pace.enter('street'), true);
  assert.equal(pace.ratio, street);
});

test('a page that comes back from the background is not slow, and one in which little moves is not measured', () => {
  const pace = phone();
  let now = 1000;
  for (let k = 0; k < 40; k++) pace.step((now += 6000));
  for (let k = 0; k < 400; k++) {
    if (k % 6 === 0) pace.rest();
    pace.step((now += 60));
  }
  assert.equal(pace.ratio, 2);
});

test('a page that is enlarged has all of its pixels again', () => {
  let dots = 1;
  const pace = new Pace(() => dots, () => 0.5);
  assert.equal(pace.ratio, 1);
  dots = 2;
  assert.equal(pace.ratio, 2);
});

test('first frame on constrained devices avoids multisampling and bounds pixel cost in either orientation', () => {
  for (const profile of [graphics(true, 8, 4), graphics(true, 4), graphics(false, 2)]) {
    assert.equal(profile.samples, 0);
    assert.equal(profile.idleMs, 62);
    for (const [w, h] of [[390, 844], [844, 390], [1024, 1366]]) {
      const ratio = profile.ratio(w, h, 3);
      assert.ok(ratio <= 1.25 && ratio ** 2 * w * h <= 480001);
      assert.ok(profile.ratio(w, h, 1) <= 1);
    }
  }
});

test('no hardware hints keep desktop quality, dense phones have a separate ceiling', () => {
  const desktop = graphics(false, 0);
  assert.equal(desktop.ratio(1440, 900, 3), 2);
  assert.equal(desktop.samples, 4);
  const phone = graphics(true, 8);
  assert.equal(phone.ratio(390, 844, 3), 1.65);
  assert.equal(phone.samples, 2);
});
