/**
 * The sheet about everything that is hidden: search for it, or be shown around. The same one over the
 * map and over the street. Knows the page and the words, not the scene.
 */
import type { Egg, Eggs, Kind, Wonder } from '../eggs.ts';
import { APPLE } from './icons.ts';
import { type Deed, DEEDS, type Text, type Tongue } from './text.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const SHEET = `
<h2 id="eggs-title" data-t="eggsTitle"></h2>
<div class="scroll">
  <p id="eggs-lead"></p>
  <div class="ways">
    <button class="plate" id="eggs-seek" type="button"><b data-t="seek"></b><small></small></button>
    <button class="plate white" id="eggs-show" type="button"><b data-t="showAll"></b><small></small></button>
  </div>
  <p class="row"><button class="word" id="eggs-map" type="button"></button></p>
  <h3></h3>
  <ul id="eggs-wonders"></ul>
  <details data-kind="story"><summary></summary><ul class="two"></ul></details>
  <details data-kind="fact"><summary></summary><ul class="two"></ul></details>
  <details data-kind="joke"><summary></summary><ul class="two"></ul></details>
  <h3 data-t="more"></h3>
  <ul class="two" id="eggs-more"></ul>
</div>
<p class="row"><button class="plate white" id="eggs-close" type="button" data-t="close"></button><button class="word" id="eggs-invite" type="button" data-t="invite"></button></p>`;

export interface Wishes {
  /** out into the street, with the compass */
  seek: () => void;
  /** one of them and then the rest, or all from the beginning */
  show: (id: string | null) => void;
  /** all of them over the map, or no longer */
  map: (on: boolean) => void;
  /** a link to all this for a friend */
  invite: () => void;
  /** something else one can do here */
  act: (deed: Deed) => void;
  /** the words on new buttons */
  speak: () => void;
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => Object.assign(document.createElement(tag), { textContent: text, className });
const button = (className = '') => Object.assign(document.createElement('button'), { type: 'button', className });

export class Hunt {
  private dialog = document.createElement('dialog');
  private eggs: Eggs;
  private text: () => Text;
  private tongue: () => Tongue;
  private hinting = 0;
  private hint = -1;
  /** all of them hang over the map now */
  mapped = false;
  /** nothing changes by itself: one riddle has to do */
  calm = false;

  constructor(eggs: Eggs, text: () => Text, tongue: () => Tongue, wishes: Wishes) {
    [this.eggs, this.text, this.tongue] = [eggs, text, tongue];
    const { dialog } = this;
    dialog.id = 'eggs';
    dialog.setAttribute('aria-labelledby', 'eggs-title');
    dialog.innerHTML = SHEET;
    document.body.append(dialog);
    const close = (then: () => void) => () => {
      dialog.close();
      then();
    };
    $('eggs-close').onclick = () => dialog.close();
    $('eggs-seek').onclick = close(wishes.seek);
    $('eggs-show').onclick = close(() => wishes.show(null));
    $('eggs-map').onclick = close(() => wishes.map(!this.mapped));
    $('eggs-invite').onclick = wishes.invite;
    dialog.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('li button');
      if (e.target !== dialog && !b) return;
      dialog.close();
      if (b?.dataset.egg) wishes.show(b.dataset.egg);
      else if (b?.dataset.deed) wishes.act(b.dataset.deed as Deed);
    };
    $('eggs-now').onclick = $('tease').onclick = () => void this.open();
    wishes.speak();
  }

  async open(): Promise<void> {
    this.dialog.showModal();
    this.write();
    this.dialog.querySelector('.scroll')!.scrollTop = 0;
    await this.eggs.load();
    this.write();
  }

  private write(): void {
    const { eggs, dialog } = this;
    const t = this.text();
    const { notes, wonders } = eggs.written;
    const [found, all] = eggs.count();
    $('eggs-lead').textContent = all ? t.eggsLead(notes.length, wonders.length) : '';
    $('eggs-seek').querySelector('small')!.textContent = t.seekAbout(found, all);
    $('eggs-show').querySelector('small')!.textContent = all ? t.showAbout(all) : '';
    $('eggs-map').textContent = this.mapped ? t.offMap : t.onMap(all);
    $('eggs-map').hidden = $('eggs-invite').hidden = !all;
    const count = (kind: Kind) => {
      const [n, of] = eggs.count(kind);
      return n ? `${n} / ${of}` : String(of);
    };
    const head = (box: Element, kind: Kind) => box.replaceChildren(t.hidden[kind], ' ', make('small', count(kind)));
    head(dialog.querySelector('h3')!, 'wonder');
    $('eggs-wonders').replaceChildren(...wonders.map((w) => this.wonder(w, t)));
    for (const box of dialog.querySelectorAll<HTMLElement>('details')) {
      const kind = box.dataset.kind as Kind;
      head(box.querySelector('summary')!, kind);
      box.querySelector('ul')!.replaceChildren(...notes.filter((n) => n.kind === kind).map((n) => this.note(n)));
    }
    $('eggs-more').replaceChildren(
      ...DEEDS.map((deed) => {
        const li = make('li');
        const b = button();
        const [name, about] = t.deeds[deed];
        b.dataset.deed = deed;
        b.append(make('b', name), make('small', about));
        li.append(b);
        return li;
      }),
    );
  }

  /** What has not been found is a riddle; whoever gives up may have it shown. */
  private wonder(w: Wonder, t: Text): HTMLLIElement {
    const li = make('li');
    const words = make('p');
    if (this.eggs.found.has(w.id)) {
      words.innerHTML = APPLE;
      words.append(make('b', w[this.tongue()][0]));
    } else words.append(w.riddle[this.tongue()]);
    const b = button('word');
    b.textContent = t.showOne;
    b.setAttribute('aria-label', `${t.showOne}: ${words.textContent}`);
    b.dataset.egg = w.id;
    li.append(words, b);
    return li;
  }

  private note(n: Egg): HTMLLIElement {
    const li = make('li');
    const b = button();
    if (this.eggs.found.has(n.id)) b.innerHTML = APPLE;
    b.append(n[this.tongue()][0]);
    b.dataset.egg = n.id;
    li.append(b);
    return li;
  }

  /** One riddle after another on the first picture, for as long as nobody has started. When the apples hang over the map, what they are for. */
  tease(on: boolean): void {
    clearInterval(this.hinting);
    const line = $('tease');
    line.hidden = !on && !this.mapped;
    line.toggleAttribute('data-stays', this.mapped);
    if (this.mapped) {
      line.innerHTML = APPLE;
      line.append(make('span', this.text().pins));
      return;
    }
    if (!on) return;
    void this.eggs.load().then(({ wonders }) => {
      const left = wonders.filter((w) => !this.eggs.found.has(w.id));
      if (!left.length || this.mapped) return;
      this.hint = Math.floor(Math.random() * left.length);
      const next = () => {
        if (document.hidden) return;
        const w = left[this.hint++ % left.length];
        line.innerHTML = APPLE;
        line.append(make('span', w.riddle[this.tongue()]));
        line.style.animation = 'none';
        void line.offsetWidth;
        line.style.animation = '';
      };
      next();
      clearInterval(this.hinting);
      if (!this.calm) this.hinting = window.setInterval(next, 7000);
    });
  }
}
