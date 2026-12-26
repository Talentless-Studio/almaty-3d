/** A number on its way to another one. */
export class Slide {
  value: number;
  private from: number;
  private to: number;
  private start = 0;
  private seconds = 0;

  constructor(value: number) {
    this.value = this.from = this.to = value;
  }

  go(to: number, seconds: number, from = this.value): void {
    this.from = from;
    this.to = to;
    this.seconds = seconds;
    this.start = -1;
    if (!seconds) this.value = to;
  }

  get target(): number {
    return this.to;
  }

  get running(): boolean {
    return this.value !== this.to;
  }

  step(now: number): number {
    if (this.running) {
      if (this.start < 0) this.start = now;
      const t = Math.min((now - this.start) / this.seconds, 1);
      this.value = t >= 1 ? this.to : this.from + (this.to - this.from) * t * t * (3 - 2 * t);
    }
    return this.value;
  }
}
