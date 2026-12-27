/**
 * What somebody sees over the street: where they are, which apple is near, what they can do.
 * Knows the page and the words, not the scene.
 */
import './hud.css';
import type { Names } from '../search.ts';
import { nameIn, number, plateNames, type Text, type Tongue } from '../ui/text.ts';
import type { Note } from './apples.ts';
import type { Stick } from './hands.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const APPLE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#d3281c" d="M12 8.3c-1.6-1.4-4.300-1.600-6.100.2-2.300 2.200-2 6.300.2 9.400 1.600 2.300 3.500 3.800 5.900 2.700 2.400 1.100 4.300-.4 5.900-2.700 2.200-3.100 2.500-7.200.2-9.400-1.800-1.800-4.500-1.600-6.100-.2z"/><path fill="#f7b28a" d="M7.300 10.200c-1.200.9-1.500 2.600-1.100 4.200.6-1.700 1.500-3 2.900-3.900-.5-.5-1.200-.6-1.800-.3z"/><path fill="none" stroke="#6b3a17" stroke-width="1.700" stroke-linecap="round" d="M12 8.300c0-2 .6-3.600 1.900-4.700"/><path fill="#4d8f2b" d="M13.200 5.800c1.200-2.500 3.500-3.100 5.600-2.700-.6 2.200-2.700 3.500-5.600 2.700z"/></svg>`;
const ARROW = '<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8 18-8-4.500-8 4.500z"/></svg>';
const PAGE = `
<div class="over">
  <p class="plate" id="here"></p>
  <button id="hunt" type="button">${APPLE}<b></b><span></span>${ARROW}</button>
</div>
<article class="plate white" id="paper" hidden aria-live="polite">
  <p class="kind"></p><h2></h2><p class="text"></p>
  <p class="row" id="guide" hidden><button class="word" id="guide-next" type="button" data-t="next"></button><button class="word" id="guide-leave" type="button" data-t="leaveTour"></button></p>
  <p class="row small"><button class="word" id="paper-close" type="button" data-t="close"></button><a target="_blank" rel="noopener" data-t="source"></a></p>
</article>
<div class="under">
  <p id="hint" role="status"></p>
  <button class="plate white" id="offer" type="button" hidden></button>
  <p class="row"><button class="word" id="to-place" type="button" data-t="where"></button><button class="word" id="to-air" type="button"></button><button class="word" id="to-wheel" type="button"></button></p>
  <p class="row small"><button class="word" id="to-weather" type="button" data-t="weather"></button><button class="word" id="to-photo" type="button" data-t="photo"></button><button class="word" id="to-sound" type="button" aria-pressed="false"></button><button class="word" id="to-map" type="button" data-t="toMap"></button>
  <a class="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></p>
</div>
<p id="pace" hidden><b></b> <span></span></p>
<div id="ring" hidden><i></i></div>`;
const PLACES = `
<h2></h2>
<div class="scroll">
  <button class="plate" id="tour" type="button"><b data-t="tour"></b><small></small></button>
  <div data-part="places"><h3 data-t="places"></h3><ul class="two"></ul></div>
  <div data-part="rides"><h3 data-t="rides"></h3><ul></ul></div>
  <div data-part="metro"><h3 data-t="metro"></h3><ul class="two"></ul></div>
</div>
<p><button class="plate white" id="places-close" type="button" data-t="close"></button></p>`;

export interface Deeds {
  /** off the ground or back to it */
  air: () => void;
  wheel: () => void;
  weather: () => void;
  photo: () => void;
  sound: () => void;
  map: () => void;
  /** turn towards the nearest apple */
  face: () => void;
  tour: () => void;
  next: () => void;
  leave: () => void;
  place: (i: number) => void;
  ride: (i: number) => void;
  station: (i: number) => void;
  /** the texts have to be read out again in another language */
  speak: () => void;
}

export interface Lists {
  places: (Pick<Note, 'ru' | 'kk' | 'en'>)[];
  rides: Names[];
  metro: Names[];
}

export type How = 'walk' | 'fly' | 'ride' | 'drive' | 'ski';

export class Hud {
  private text: () => Text;
  private tongue: () => Tongue;
  private root = document.createElement('div');
  private dialog = document.createElement('dialog');
  private dots: HTMLElement[] = [];
  private lists: Lists = { places: [], rides: [], metro: [] };
  private how: How = 'walk';
  private sounding = false;
  private note: { note: Pick<Note, 'ru' | 'kk' | 'en' | 'page'> & { kind?: Note['kind'] }; stop: [number, number] | null } | null = null;
  private place: { names: Names | null; no: string | null; above: number } | null = null;
  private count = [0, 0];
  private hinting = 0;
  private offered: (() => void) | null = null;
  private said = '';
  /** the note was put away by the visitor, not by walking on */
  onClose = () => {};

  constructor(text: () => Text, tongue: () => Tongue, deeds: Deeds) {
    [this.text, this.tongue] = [text, tongue];
    this.root.id = 'out';
    this.root.innerHTML = PAGE;
    $('ui').append(this.root);
    this.dialog.id = 'places';
    this.dialog.innerHTML = PLACES;
    document.body.append(this.dialog);
    const click = (id: string, f: () => void) => ($(id).onclick = f);
    click('to-place', () => this.where());
    click('to-air', deeds.air);
    click('to-wheel', deeds.wheel);
    click('to-weather', deeds.weather);
    click('to-photo', deeds.photo);
    click('to-sound', deeds.sound);
    click('to-map', deeds.map);
    click('hunt', deeds.face);
    click('offer', () => this.offered?.());
    click('guide-next', deeds.next);
    click('guide-leave', deeds.leave);
    click('paper-close', () => {
      this.paper(null);
      this.onClose();
    });
    click('places-close', () => this.dialog.close());
    click('tour', () => (this.dialog.close(), deeds.tour()));
    this.dialog.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('li button');
      if (e.target !== this.dialog && !b) return;
      this.dialog.close();
      if (!b) return;
      const act = { places: deeds.place, rides: deeds.ride, metro: deeds.station }[b.dataset.list as keyof Lists];
      act(Number(b.dataset.no));
    };
    const disc = document.querySelector('#compass .disc')!;
    for (let i = 0; i < 6; i++) {
      const dot = document.createElement('u');
      dot.hidden = true;
      disc.append(dot);
      this.dots.push(dot);
    }
    this.show(false);
  }

  show(on: boolean): void {
    this.root.hidden = !on;
    if (on) $('ui').dataset.out = '';
    else {
      delete $('ui').dataset.out;
      for (const d of this.dots) d.hidden = true;
      this.paper(null);
      this.hint('');
    }
  }

  list(lists: Lists): void {
    this.lists = lists;
  }

  /** The same once more in another language. */
  speak(): void {
    const t = this.text();
    $('to-air').textContent = this.how === 'fly' ? t.land : t.fly;
    $('to-wheel').textContent = this.how === 'drive' ? t.leaveCar : this.how === 'ski' ? t.skisOff : t.drive;
    $('to-sound').textContent = this.sounding ? t.soundOff : t.soundOn;
    $('to-sound').setAttribute('aria-pressed', String(this.sounding));
    this.eaten(...(this.count as [number, number]));
    if (this.place) this.here(this.place.names, this.place.no, this.place.above, true);
    if (this.note) this.paper(this.note.note, this.note.stop, true);
  }

  moves(how: How): void {
    this.how = how;
    $('to-air').hidden = how === 'ride' || how === 'drive';
    $('to-wheel').hidden = how === 'ride' || how === 'fly';
    this.speak();
  }

  sounds(on: boolean): void {
    this.sounding = on;
    this.speak();
  }

  /** The plate on the nearest house; in the mountains there is none, but there is a height. */
  here(names: Names | null, no: string | null, above: number, again = false): void {
    const was = this.place;
    if (!again && was && was.names === names && was.no === no && (names || Math.abs(was.above - above) < 1)) return;
    this.place = { names, no, above };
    const [small, big] = names ? plateNames(names, this.tongue()) : ['', this.text().above(number(above))];
    const left = document.createElement('span');
    if (small && small !== big) left.append(Object.assign(document.createElement('small'), { textContent: small }));
    left.append(big);
    $('here').replaceChildren(left);
    if (no) $('here').append(Object.assign(document.createElement('strong'), { textContent: no, className: no.length > 3 ? 'long' : '' }));
  }

  get address(): string {
    const { names, no } = this.place ?? {};
    return names ? [nameIn(names, this.tongue()), no].filter(Boolean).join(' ') : this.text().shareTitle;
  }

  eaten(n: number, all: number): void {
    if (n > this.count[0] && this.count[1]) {
      const b = $('hunt');
      b.classList.remove('bite');
      void b.offsetWidth;
      b.classList.add('bite');
    }
    this.count = [n, all];
    const b = $('hunt');
    b.hidden = !all;
    b.querySelector('b')!.textContent = `${n} / ${all}`;
    b.setAttribute('aria-label', this.text().apples(n, all));
  }

  /** The way to the nearest apple, and all that are near on the compass. `turn` = degrees to the right of where one looks. */
  nearest(metres: number | null, turn: number): void {
    const b = $('hunt');
    const text = metres === null ? (this.count[1] ? this.text().allEaten : '') : this.text().apple(number(metres < 100 ? metres : Math.round(metres / 10) * 10));
    const span = b.querySelector('span')!;
    if (span.textContent !== text) span.textContent = text;
    const arrow = b.querySelector<SVGElement>('.arrow')!;
    arrow.style.visibility = metres === null ? 'hidden' : '';
    arrow.style.transform = `rotate(${Math.round(turn)}deg)`;
  }
  /** bearings in degrees from north, share of the reach 0..1 */
  radar(apples: { bearing: number; far: number }[]): void {
    this.dots.forEach((dot, i) => {
      const a = apples[i];
      dot.hidden = !a;
      if (!a) return;
      // the top of the disc is south, where the mountains are
      const angle = ((a.bearing - 180) * Math.PI) / 180;
      const r = 14 + 26 * a.far;
      dot.style.transform = `translate(${(Math.sin(angle) * r).toFixed(1)}px, ${(-Math.cos(angle) * r).toFixed(1)}px)`;
    });
  }

  paper(note: NonNullable<Hud['note']>['note'] | null, stop: [number, number] | null = null, again = false): void {
    const paper = $('paper');
    this.note = note && { note, stop };
    paper.hidden = !note;
    if (!note) return;
    const t = this.text();
    const [title, text] = note[this.tongue()];
    paper.querySelector('.kind')!.textContent = stop ? `${stop[0]} / ${stop[1]}` : note.kind ? t.kinds[note.kind] : '';
    paper.querySelector('h2')!.textContent = title;
    paper.querySelector('.text')!.textContent = text;
    const a = paper.querySelector('a')!;
    a.hidden = !note.page;
    if (note.page) a.href = note.page;
    paper.toggleAttribute('data-stop', !!stop);
    if (stop) this.hint('');
    $('guide').hidden = !stop;
    $('paper-close').hidden = !!stop;
    if (again) return;
    paper.scrollTop = 0;
    paper.style.animation = 'none';
    void paper.offsetWidth;
    paper.style.animation = '';
  }
  get reading(): boolean {
    return this.note !== null;
  }

  hint(text: string, seconds = 9): void {
    clearTimeout(this.hinting);
    $('hint').textContent = text;
    if (text) this.hinting = window.setTimeout(() => this.hint(''), seconds * 1000);
  }

  /** Something that can only be done here. */
  offer(text: string | null, act: (() => void) | null = null): void {
    this.offered = act;
    if ((text ?? '') === this.said) return;
    this.said = text ?? '';
    $('offer').hidden = !text;
    $('offer').textContent = this.said;
  }

  /** What the needle in a car shows, or null without one. */
  pace(kmh: number | null): void {
    const p = $('pace');
    p.hidden = kmh === null;
    if (kmh === null) return;
    const text = String(Math.round(kmh));
    if (p.firstElementChild!.textContent !== text) p.firstElementChild!.textContent = text;
    p.lastElementChild!.textContent = this.text().kmh;
  }

  stick(s: Stick | null): void {
    const ring = $('ring');
    ring.hidden = !s;
    if (!s) return;
    ring.style.transform = `translate(${s.x}px, ${s.y}px)`;
    (ring.firstElementChild as HTMLElement).style.transform = `translate(${s.dx}px, ${s.dy}px)`;
  }

  /** The list of places; `only` one part of it: somebody stands at the door of the metro. */
  where(only: keyof Lists | null = null): void {
    const t = this.text();
    const { places, rides, metro } = this.lists;
    this.dialog.querySelector('h2')!.textContent = only === 'metro' ? t.metroAsk : t.where;
    this.dialog.querySelector('#tour small')!.textContent = t.tourAbout(places.length);
    $('tour').hidden = only !== null;
    const names: Record<keyof Lists, string[]> = { places: places.map((p) => p[this.tongue()][0]), rides: rides.map((r) => nameIn(r, this.tongue())), metro: metro.map((m) => nameIn(m, this.tongue())) };
    for (const part of this.dialog.querySelectorAll<HTMLElement>('[data-part]')) {
      const list = part.dataset.part as keyof Lists;
      part.hidden = (only !== null && only !== list) || !names[list].length;
      part.querySelector('h3')!.hidden = only !== null;
      part.querySelector('ul')!.replaceChildren(
        ...names[list].map((name, i) => {
          const li = document.createElement('li');
          const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
          Object.assign(b.dataset, { list, no: i });
          li.append(b);
          return li;
        }),
      );
    }
    this.dialog.showModal();
    this.dialog.querySelector('.scroll')!.scrollTop = 0;
  }

  /** The dark between two stations. */
  tunnel(station: Names | null): void {
    document.getElementById('tunnel')?.remove();
    if (!station) return;
    const box = Object.assign(document.createElement('div'), { id: 'tunnel' });
    box.setAttribute('role', 'status');
    box.append(Object.assign(document.createElement('b'), { textContent: `Келесі станция: «${station.kk}»`, lang: 'kk' }));
    if (this.tongue() !== 'kk') box.append(Object.assign(document.createElement('span'), { textContent: this.text().station(nameIn(station, this.tongue())) }));
    document.body.append(box);
  }
}
