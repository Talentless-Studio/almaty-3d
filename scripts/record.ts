/**
 * Draws a camera move frame by frame and writes a film, or one picture if the name ends with .jpg.
 * Needs ffmpeg, a running `npm run preview` (or `npm run dev`) and a browser with a debugging port, see tab.ts.
 *
 *   node scripts/record.ts out.mp4 "43.2572,76.928,9000,176,13@0;43.238,76.9455,900,180,22@6" --size 1080x1920 --fps 60
 *   node scripts/record.ts night.jpg "43.2246,76.9492,7000,176,13" --size 1600x900 --over 2
 *
 *   node scripts/record.ts walk.mp4 "43.2433,76.9575,900,180,22,t16,summer@0;43.2433,76.9575,2,100,4,walk,t16,summer@4;43.2433,76.9581,2,130,6,walk,t21,summer@9"
 *
 * The keys are described in web/src/shot.ts. --over 2 draws twice as large and scales down.
 *
 * Somebody asks for their house or street in a comment: the text of the comment is enough, the page finds the place.
 *
 *   node scripts/record.ts answer.jpg --find "жандосова 58"
 *   node scripts/record.ts answer.mp4 --find "жандосова 58" --plate kk --fps 30
 *
 * --plate ru, kk, en or no: the address plate; --pick 2: the second answer; --top 190: free pixels above the plate.
 */
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { answer } from './answer.ts';
import { openTab, until } from './tab.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    size: { type: 'string', default: '1080x1920' },
    fps: { type: 'string', default: '60' },
    over: { type: 'string', default: '1' },
    crf: { type: 'string', default: '14' },
    port: { type: 'string', default: '9222' },
    page: { type: 'string', default: 'http://127.0.0.1:5184/' },
    find: { type: 'string' },
    plate: { type: 'string', default: 'ru' },
    pick: { type: 'string', default: '1' },
    top: { type: 'string', default: '190' }, // TikTok and Instagram draw over the first 150
  },
});
const [out, written] = positionals;
if (!out || (!written && !values.find)) {
  console.error('node scripts/record.ts out.mp4 "lat,lon,distance,heading,tilt@second;…" [--size 1080x1920] [--fps 60] [--over 2] [--crf 14] [--port 9222] [--page URL]');
  console.error('node scripts/record.ts out.mp4 --find "street and number" [--plate ru|kk|en|no] [--pick 1] [--top 190]');
  process.exit(1);
}
const fps = Number(values.fps);
const [width, height] = values.size.split('x').map(Number);
const over = Number(values.over);
const still = /\.(jpe?g|png|webp)$/i.test(out);
const question = { text: values.find ?? '', plate: values.plate, pick: Number(values.pick), width, height, top: Number(values.top), port: Number(values.port), page: values.page };
const found = !values.find
  ? null
  : await answer(question).catch((e: Error) => {
      console.error(e.message);
      process.exit(1);
    });
const keys = found ? (still ? found.still : found.keys) : written;

// the picture, over it the line about OpenStreetMap, over that the plate, which comes when the house lights up
const layers = found ? [found.credit, ...(found.plate ? [found.plate] : [])] : [];
const steps = [`[0]scale=${width}:${height}:flags=lanczos,format=gbrp[v0]`];
layers.forEach((_, i) => {
  steps.push(`[${i + 1}]format=rgba${i && !still ? ',fade=in:st=2.4:d=0.35:alpha=1' : ''}[o${i}]`, `[v${i}][o${i}]overlay=format=gbrp:shortest=1[v${i + 1}]`);
});
steps.push(`[v${layers.length}]${still ? 'format=yuvj444p' : 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p'}[out]`);
const output = [
  ...layers.flatMap((file) => ['-framerate', String(fps), '-loop', '1', '-i', file]),
  ...['-filter_complex', steps.join(';'), '-map', '[out]'],
  ...(still ? ['-frames:v', '1', '-q:v', '2'] : ['-c:v', 'libx264', '-preset', 'medium', '-crf', values.crf, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart']),
];

const tab = await openTab(Number(values.port));
try {
  await tab.size(540, 960, 1);
  await tab.go(`${values.page}?shot=${encodeURIComponent(keys)}&size=${width * over}x${height * over}`);
  await until(tab, 'window.shot');
  await tab.run('shot.ready.then(() => 0)');
  const frames = still ? 1 : Math.round((await tab.run<number>('shot.seconds')) * fps) + 1;
  const film = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-', ...output, out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise<number | null>((done) => film.on('close', done));
  const started = Date.now();
  for (let i = 0; i < frames; i++) {
    const picture = Buffer.from(await tab.run<string>(`shot.grab(${i / fps})`), 'base64');
    if (!film.stdin.write(picture)) await new Promise((done) => film.stdin.once('drain', done));
  }
  film.stdin.end();
  if (await closed) throw new Error('ffmpeg could not write the film');
  console.log(`${out}: ${frames} frames, ${(frames / ((Date.now() - started) / 1000)).toFixed(1)} a second`);
} finally {
  await tab.close();
  if (found) rmSync(found.folder, { recursive: true });
}
