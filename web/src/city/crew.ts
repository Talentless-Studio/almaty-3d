/** Promises over a worker. */
export class Crew<Job extends { kind: string }> {
  private worker: Worker;
  private waiting = new Map<number, { resolve: (v: never) => void; reject: (e: Error) => void }>();
  private next = 1;

  constructor(worker: Worker) {
    this.worker = worker;
    worker.onmessage = (e: MessageEvent<{ id: number; result?: never; error?: string }>) => {
      const w = this.waiting.get(e.data.id);
      this.waiting.delete(e.data.id);
      if (e.data.error) w?.reject(new Error(e.data.error));
      else w?.resolve(e.data.result as never);
    };
    worker.onerror = (e) => {
      for (const w of this.waiting.values()) w.reject(new Error(e.message || 'the worker did not start'));
      this.waiting.clear();
    };
  }

  /** A file that has already arrived is handed over, everything else is copied. */
  do<T>(job: Job): Promise<T> {
    const id = this.next++;
    const { from } = job as { from?: unknown };
    return new Promise<T>((resolve, reject) => {
      this.waiting.set(id, { resolve: resolve as (v: never) => void, reject });
      this.worker.postMessage({ id, job }, from instanceof ArrayBuffer ? [from] : []);
    });
  }
}

/** The other end: runs the jobs of a crew and sends back what they made. */
export function serve<Job>(run: (job: Job) => Promise<[unknown, Transferable[]]>): void {
  self.onmessage = async (e: MessageEvent<{ id: number; job: Job }>) => {
    const { id, job } = e.data;
    try {
      const [result, transfer] = await run(job);
      self.postMessage({ id, result }, { transfer });
    } catch (error) {
      // whoever has asked will ask again: not with every picture
      await new Promise((r) => setTimeout(r, 1500));
      self.postMessage({ id, error: String(error) });
    }
  };
}
