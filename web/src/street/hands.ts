/** Fingers, mouse and keys of somebody who is down there, whatever carries them. */
import { meant } from '../keys.ts';

export interface Stick {
  /** where the thumb came down and how far it went, pixels */
  x: number;
  y: number;
  dx: number;
  dy: number;
}

const KEYS = /^(Arrow(Up|Down|Left|Right)|Key[WASDQERF]|Shift(Left|Right)|Space)$/;
/** Pixels from the middle of the stick to its edge. */
const REACH = 52;

export class Hands {
  on = false;
  readonly keys = new Set<string>();
  /** -1..1 to the right and forward */
  stick = { x: 0, y: 0 };
  /** how much closer the eyes look, 1..4 */
  zoom = 1;
  /** nobody walks: the thumb on the left looks around like the other one */
  still = false;
  /** set on every touch, click or key */
  onInput = () => {};
  /** a short tap, in 0..1 of the canvas */
  onTap = (_x: number, _y: number) => {};
  /** the thumb on the left half of a phone, or null when it is gone */
  onStick = (_s: Stick | null) => {};
  /** a key that does something once */
  onKey = (_code: string): boolean => false;
  private dragged = { x: 0, y: 0 };
  private canvas: HTMLCanvasElement;
  private held = new Map<number, { x: number; y: number; ox: number; oy: number; time: number; far: number; role: 'look' | 'stick' }>();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.listen();
  }

  get busy(): boolean {
    return this.keys.size > 0 || this.held.size > 0;
  }

  /** Degrees the picture was dragged to the right and down since the last call. */
  look(): { x: number; y: number } {
    const d = this.dragged;
    this.dragged = { x: 0, y: 0 };
    return d;
  }

  has(...codes: string[]): boolean {
    return codes.some((c) => this.keys.has(c));
  }

  rest(): void {
    this.keys.clear();
    this.held.clear();
    this.stick = { x: 0, y: 0 };
    this.dragged = { x: 0, y: 0 };
    this.zoom = 1;
    this.onStick(null);
  }

  private listen(): void {
    const { canvas, held } = this;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.on) return;
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId);
      const left = !this.still && e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.4 && ![...held.values()].some((h) => h.role === 'stick');
      held.set(e.pointerId, { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, time: e.timeStamp, far: 0, role: left ? 'stick' : 'look' });
      this.onInput();
    });
    canvas.addEventListener('pointermove', (e) => {
      const h = held.get(e.pointerId);
      if (!h || !this.on) return;
      const [dx, dy] = [e.clientX - h.x, e.clientY - h.y];
      [h.x, h.y] = [e.clientX, e.clientY];
      h.far = Math.max(h.far, Math.hypot(h.x - h.ox, h.y - h.oy));
      if (h.role === 'stick') {
        const [sx, sy] = [(h.x - h.ox) / REACH, (h.y - h.oy) / REACH];
        const long = Math.max(Math.hypot(sx, sy), 1);
        this.stick = { x: sx / long, y: -sy / long };
        this.onStick({ x: h.ox, y: h.oy, dx: (sx / long) * REACH, dy: (sy / long) * REACH });
      } else {
        // the picture sticks to the finger
        const k = ((70 / innerHeight) * (e.pointerType === 'touch' ? 1.5 : 1.15)) / this.zoom;
        this.dragged.x += dx * k;
        this.dragged.y += dy * k;
      }
      this.onInput();
    });
    const end = (e: PointerEvent) => {
      const h = held.get(e.pointerId);
      if (!held.delete(e.pointerId) || !h) return;
      if (h.role === 'stick') {
        this.stick = { x: 0, y: 0 };
        this.onStick(null);
      }
      if (this.on && e.type === 'pointerup' && h.far < 8 && e.timeStamp - h.time < 350) {
        const r = canvas.getBoundingClientRect();
        this.onTap((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.on) return;
        const d = Math.min(Math.max(e.deltaY * (e.deltaMode === 1 ? 18 : 1), -120), 120);
        this.zoom = Math.min(Math.max(this.zoom * Math.exp(-d * 0.0018), 1), 4);
        this.onInput();
      },
      { passive: true },
    );
    window.addEventListener('keydown', (e) => {
      if (!this.on || !meant(e, canvas)) return;
      if (KEYS.test(e.code)) {
        e.preventDefault();
        // a word to the guide is not a hand on the picture
        if (!e.repeat && this.onKey(e.code)) return;
        this.keys.add(e.code);
        this.onInput();
      } else if (!e.repeat) this.onKey(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }
}
