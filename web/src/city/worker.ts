/** Everything heavy happens here: downloading, unpacking, building geometry. */
import { type GroundData, groundLight, groundMesh, readGround, type Vec3 } from './ground.ts';
import { load } from './load.ts';
import { readMark } from './marks.ts';
import { buildLand, buildStrips } from './strips.ts';
import { buildTile } from './tiles.ts';

export type Job =
  | { kind: 'start'; firstVertex: boolean; detail: number; moon: Vec3; sun: Vec3 }
  | { kind: 'hide'; ids: number[] }
  | { kind: 'mark'; url: string }
  | { kind: 'ground'; url: string }
  | { kind: 'strips'; url: string }
  | { kind: 'land'; url: string }
  | { kind: 'tile'; url: string };

let ground: Promise<GroundData>;
let setup: Extract<Job, { kind: 'start' }>;
let hidden = new Set<number>();

async function run(job: Job): Promise<[unknown, Transferable[]]> {
  switch (job.kind) {
    case 'start':
      setup = job;
      return [null, []];
    case 'hide':
      hidden = new Set(job.ids);
      return [null, []];
    case 'mark': {
      const m = readMark(await load(job.url));
      return [m, [m.spot.buffer, m.normal.buffer, m.uv.buffer, m.index.buffer]];
    }
    case 'ground': {
      ground = load(job.url).then(readGround);
      const g = await ground;
      // fine where people live, coarser towards the far ridges
      const allowed = (x: number, y: number) => setup.detail * Math.min(1 + Math.hypot(Math.max(-17000 - x, x - 17000, 0), Math.max(-9000 - y, y - 19000, 0)) / 900, 14);
      const mesh = groundMesh(g, allowed);
      const light = groundLight(g, setup.moon, setup.sun);
      const copy = { ...g, z: g.z.slice() };
      return [{ ground: copy, mesh, light }, [copy.z.buffer, mesh.vertices.buffer, mesh.index.buffer, light.buffer]];
    }
    case 'strips': {
      const [bytes, g] = await Promise.all([load(job.url), ground]);
      const blocks = buildStrips(bytes, g);
      return [blocks, blocks.flatMap((b) => [b.place.buffer, b.run.buffer, b.side.buffer, b.index.buffer])];
    }
    case 'land': {
      const land = buildLand(await load(job.url));
      return [land, [land.points.buffer, land.index.buffer]];
    }
    case 'tile': {
      const [bytes, g] = await Promise.all([load(job.url), ground]);
      const t = buildTile(bytes, g, hidden, setup.firstVertex);
      return [t, [t.boxes.buffer, t.walls.buffer, t.wallIndex.buffer, t.spots.buffer, t.ids.buffer]];
    }
  }
}

self.onmessage = async (e: MessageEvent<{ id: number; job: Job }>) => {
  const { id, job } = e.data;
  try {
    const [result, transfer] = await run(job);
    self.postMessage({ id, result }, { transfer });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
