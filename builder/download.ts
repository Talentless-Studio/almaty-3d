import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { USER_AGENT } from './config.ts';

const headers = { 'User-Agent': USER_AGENT };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fetches with real retries: 5 attempts, 2 to 32 seconds apart, honouring Retry-After. */
async function get(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    let why: string;
    let wait = 2 ** attempt * 1000;
    try {
      const res = await fetch(url, { headers });
      if (res.ok) return res;
      why = `HTTP ${res.status}`;
      if (res.status < 500 && res.status !== 429) throw Object.assign(new Error(`${url}: ${why}`), { fatal: true });
      wait = Math.max(wait, Number(res.headers.get('retry-after') ?? 0) * 1000);
    } catch (e) {
      if ((e as { fatal?: boolean }).fatal) throw e;
      why = String(e);
    }
    if (attempt === 5) throw new Error(`${url}: ${why} after ${attempt} attempts`);
    console.warn(`  ${why}, again in ${wait / 1000} s: ${url}`);
    await sleep(wait);
  }
}

/** Downloads once; later calls use the cached file. */
export async function cached(url: string, path: string): Promise<string> {
  if (existsSync(path) && statSync(path).size > 0) return path;
  mkdirSync(dirname(path), { recursive: true });
  const res = await get(url);
  const part = `${path}.part`;
  if (res.body) await pipeline(Readable.fromWeb(res.body as never), createWriteStream(part));
  else writeFileSync(part, new Uint8Array(await res.arrayBuffer()));
  renameSync(part, path);
  return path;
}

/** Runs jobs with a small fixed number of connections. */
export async function pool<T>(jobs: (() => Promise<T>)[], size: number): Promise<T[]> {
  const out: T[] = new Array(jobs.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < jobs.length) {
        const i = next++;
        out[i] = await jobs[i]();
      }
    }),
  );
  return out;
}

export async function md5(path: string): Promise<string> {
  const hash = createHash('md5');
  await pipeline(createReadStream(path), hash);
  return hash.digest('hex');
}
