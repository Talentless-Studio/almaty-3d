/** Everything heavy happens here: downloading, unpacking, building geometry. */
import { serve } from './crew.ts';
import { type GroundData, groundLight, groundMesh, meshOver, readGround, sunShade, type Vec3 } from './ground.ts';
import { load, type Source } from './load.ts';
import { readMark } from './marks.ts';
import { buildLand, buildStrips } from './strips.ts';
import { buildTile } from './tiles.ts';

export type Job =
  | { kind: 'start'; firstVertex: boolean; detail: number; moon: Vec3; sun: Vec3 }
  | { kind: 'hide'; ids: number[] }
  | { kind: 'mark'; from: Source }
  | { kind: 'ground'; from: Source }
  | { kind: 'shade'; sun: Vec3 }
  | { kind: 'strips'; from: Source }
  | { kind: 'land'; from: Source }
  | { kind: 'tile'; from: Source };

let grounded: (g: GroundData) => void;
/** Roads and houses wait for the ground, whatever arrives first. */
const ground = new Promise<GroundData>((done) => (grounded = done));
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
      const m = readMark(await load(job.from));
      return [m, [m.spot.buffer, m.normal.buffer, m.uv.buffer, m.index.buffer]];
    }
    case 'ground': {
      const g = readGround(await load(job.from));
      grounded(g);
      // fine where people live, coarser towards the far ridges; the roads know the same factor (glsl.ts)
      const allowed = (x: number, y: number) => setup.detail * Math.min(1 + Math.hypot(Math.max(-17000 - x, x - 17000, 0), Math.max(-9000 - y, y - 19000, 0)) / 900, 14);
      const mesh = groundMesh(g, allowed);
      const light = groundLight(g, setup.moon);
      const shade = sunShade(g, setup.sun);
      const over = meshOver(g, mesh);
      const copy = { ...g, z: g.z.slice(), over };
      return [{ ground: copy, mesh, light, shade }, [copy.z.buffer, over.buffer, mesh.vertices.buffer, mesh.index.buffer, light.buffer, shade.buffer]];
    }
    case 'shade': {
      const shade = sunShade(await ground, job.sun);
      return [shade, [shade.buffer]];
    }
    case 'strips': {
      const [bytes, g] = await Promise.all([load(job.from), ground]);
      const blocks = buildStrips(bytes, g);
      return [blocks, blocks.flatMap((b) => [b.place.buffer, b.run.buffer, b.side.buffer, b.index.buffer])];
    }
    case 'land': {
      const land = buildLand(await load(job.from));
      return [land, [land.points.buffer, land.index.buffer]];
    }
    case 'tile': {
      const [bytes, g] = await Promise.all([load(job.from), ground]);
      const t = buildTile(bytes, g, hidden, setup.firstVertex);
      return [t, [t.boxes.buffer, t.walls.buffer, t.wallIndex.buffer, t.spots.buffer, t.ids.buffer]];
    }
  }
}

serve(run);
