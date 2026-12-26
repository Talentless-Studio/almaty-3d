import type { Job } from './worker.ts';

/** Promises over the worker. */
export class Crew {
  private worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  private waiting = new Map<number, { resolve: (v: never) => void; reject: (e: Error) => void }>();
  private next = 1;

  constructor() {
    this.worker.onmessage = (e: MessageEvent<{ id: number; result?: never; error?: string }>) => {
      const w = this.waiting.get(e.data.id);
      this.waiting.delete(e.data.id);
      if (e.data.error) w?.reject(new Error(e.data.error));
      else w?.resolve(e.data.result as never);
    };
    this.worker.onerror = (e) => {
      for (const w of this.waiting.values()) w.reject(new Error(e.message || 'the worker did not start'));
      this.waiting.clear();
    };
  }

  do<T>(job: Job): Promise<T> {
    const id = this.next++;
    return new Promise<T>((resolve, reject) => {
      this.waiting.set(id, { resolve: resolve as (v: never) => void, reject });
      this.worker.postMessage({ id, job }, 'from' in job && typeof job.from !== 'string' ? [job.from] : []);
    });
  }
}
