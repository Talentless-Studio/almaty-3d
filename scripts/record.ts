/**
 * Draws a camera move frame by frame and writes a film, or one picture if the name ends with .jpg.
 * Needs ffmpeg, a running `npm run preview` (or `npm run dev`) and a browser with a debugging port, see tab.ts.
 *
 *   node scripts/record.ts out.mp4 "43.2572,76.928,9000,176,13@0;43.238,76.9455,900,180,22@6" --size 1080x1920 --fps 60
 *   node scripts/record.ts night.jpg "43.2246,76.9492,7000,176,13" --size 1600x900 --over 2
 *
 * The keys are described in web/src/shot.ts. --over 2 draws twice as large and scales down.
 */
import { spawn } from 'node:child_process';
import { parseArgs } from 'node:util';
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
  },
});
const [out, keys] = positionals;
if (!out || !keys) {
  console.error('node scripts/record.ts out.mp4 "lat,lon,distance,heading,tilt@second;…" [--size 1080x1920] [--fps 60] [--over 2] [--crf 14] [--port 9222] [--page URL]');
  process.exit(1);
}
const fps = Number(values.fps);
const [width, height] = values.size.split('x').map(Number);
const over = Number(values.over);
const still = /\.(jpe?g|png|webp)$/i.test(out);
const scale = over === 1 ? '' : `scale=${width}:${height}:flags=lanczos,`;
const output = still
  ? ['-vf', `${scale}format=yuvj444p`, '-frames:v', '1', '-q:v', '2']
  : ['-vf', `${scale}scale=out_color_matrix=bt709:out_range=tv,format=yuv420p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', values.crf, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart'];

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
}
