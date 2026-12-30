/**
 * A slow device gets fewer pixels rather than fewer pictures. The map and the streets cost different amounts,
 * so each of them has a measure of its own. Knows nothing but times: in the test a sum is the device.
 */
export type Level = 'map' | 'street';

/** Milliseconds from one picture to the next that are too many, and what a step aims at: a picture for every beat of a screen. */
const [SLOW, GOAL] = [24, 16];
/** After something has changed the first pictures are for the new targets. */
const SETTLE = 3;
/** A pause and not a slow picture: the page was in the background. */
const PAUSE = 1500;
/** Fewer pixels did not help: for so long nothing is tried. The second time it is for good. */
const LATER = 30000;
/** So long after the last change some pixels are given back on trial; every time that this is too early the next pause is twice as long. */
const [AGAIN, NEVER] = [20000, 300000];

interface State {
  /** what is left of the pixels in a row, 1 = all of them */
  share: number;
  /** steps down that nobody has seen the use of yet, the time and the share before them */
  tries: number;
  before: number;
  was: number;
  failed: number;
  /** nothing is measured until then */
  until: number;
  /** a share that was too much for the device; 0 = unknown */
  bad: number;
  /** some pixels have been given back on trial: the share without them, and the time that it took; 0 = no trial */
  good: number;
  calm: number;
  trials: number;
  /** when to try it once more, and how long to wait after that */
  again: number;
  wait: number;
}

const FRESH: State = { share: 1, tries: 0, before: 0, was: 1, failed: 0, until: 0, bad: 0, good: 0, calm: 0, trials: 0, again: 0, wait: AGAIN };

/** The usual time: without the quarter that was quick and the one that was slow, a street that is being built makes some pictures long. */
function usual(times: number[]): number {
  const quarter = times.length >> 2;
  const middle = times.sort((a, b) => a - b).slice(quarter, times.length - quarter);
  return middle.reduce((a, b) => a + b, 0) / middle.length;
}

export class Pace {
  private states: Partial<Record<Level, State>> = {};
  private level: Level = 'map';
  private times: number[] = [];
  private last = 0;
  private skip = 0;
  private most: () => number;
  private least: () => number;

  /** pixels of the picture for one of the page, at the most and at the least */
  constructor(most: () => number, least: () => number) {
    [this.most, this.least] = [most, least];
  }

  private get state(): State {
    // whoever comes into the street for the first time brings along what the map has learned
    const { share, again, wait } = this.states.map ?? FRESH;
    return (this.states[this.level] ??= { ...FRESH, share, again, wait });
  }

  get ratio(): number {
    return this.most() * this.state.share;
  }

  /** Nothing moves, or a picture says nothing about the device. */
  rest(): void {
    this.times.length = 0;
    this.last = 0;
  }

  /** Down into the street or back to the map. True = the picture has another size now. */
  enter(level: Level): boolean {
    if (level === this.level) return false;
    const { ratio } = this;
    this.level = level;
    this.rest();
    this.skip = SETTLE;
    return this.ratio !== ratio;
  }

  /** A picture right after another one. True = the picture has another size now. */
  step(now: number): boolean {
    const { state, times } = this;
    const took = now - this.last;
    const first = !this.last || took > PAUSE;
    this.last = now;
    if (now < state.until) return false;
    if (first) times.length = 0;
    else if (this.skip > 0) this.skip--;
    else times.push(took);
    // a slow device has waited long enough after a second
    if (times.length < 50 && (times.length < 8 || times.reduce((a, b) => a + b, 0) < 1000)) return false;
    const share = this.next(state, usual(times), now);
    times.length = 0;
    if (share === state.share) return false;
    state.share = share;
    this.skip = SETTLE;
    return true;
  }

  private next(s: State, time: number, now: number): number {
    const least = Math.min(this.least() / this.most(), 1);
    const down = Math.max(s.share * Math.min(Math.max(Math.sqrt(GOAL / time), 0.6), 0.85), least);
    if (s.tries && time > s.before * 0.88) {
      // a screen shows a picture on its next beat and hides half the way: there is a second step
      if (s.tries++ < 2 && s.share > least) return down;
      // the processor is slow, or a phone saves its battery and leaves out every second picture on purpose
      [s.tries, s.bad] = [0, 0];
      s.until = s.failed++ ? Infinity : now + LATER;
      return s.was;
    }
    s.tries = 0;
    if (s.good) {
      const { good } = s;
      s.good = 0;
      if (time > Math.max(s.calm * 1.08, 17.5)) {
        s.bad = s.share;
        return good;
      }
      // it is easier now than it was: go on soon
      if (!s.bad) [s.again, s.wait] = [now + 3000, AGAIN];
    }
    if (time > SLOW) {
      if (s.share > least) [s.tries, s.before, s.was, s.bad, s.trials, s.again] = [1, time, s.share, s.share, 0, now + s.wait];
      return down;
    }
    if (s.share === 1) return 1;
    // quick enough, and perhaps the last step was longer than it had to be
    let more = 0;
    if (s.bad > s.share * 1.15 && s.trials < 2) {
      more = Math.sqrt(s.share * s.bad);
      s.trials++;
    } else if (now > s.again) {
      // what made it slow may be over: another program, the heat, a crowded place
      more = Math.min(s.share * 1.35, 1);
      [s.trials, s.bad, s.wait] = [2, 0, Math.min(s.wait * 2, NEVER)];
      s.again = now + s.wait;
    }
    if (!more) return s.share;
    [s.good, s.calm] = [s.share, time];
    return more;
  }
}

/** Decide before allocating the first render target. Missing hardware hints are not zeroes. */
export function graphics(phone: boolean, cores: number, memory?: number) {
  const lean = (cores > 0 && cores <= 4) || (memory !== undefined && memory > 0 && memory <= 4);
  return {
    lean,
    samples: lean ? 0 : phone ? 2 : 4,
    idleMs: lean ? 62 : 30,
    ratio(width: number, height: number, density: number) {
      if (!lean && !phone) return Math.min(density, 2);
      const cap = lean ? 480000 : 950000;
      return Math.min(density, lean ? 1.25 : 1.65, Math.sqrt(cap / Math.max(1, width * height)));
    },
  };
}
