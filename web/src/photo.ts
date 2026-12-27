/** A picture to send: what is on the screen, with the plate of the nearest house in its corner. */
const FONT = 'Overpass, "Helvetica Neue", Arial, sans-serif';

/** Call right after the picture has been drawn: a moment later the canvas is empty. */
export function picture(from: HTMLCanvasElement, title: string, small: string): Promise<Blob | null> {
  const to = document.createElement('canvas');
  [to.width, to.height] = [from.width, from.height];
  const c = to.getContext('2d')!;
  c.drawImage(from, 0, 0);
  const u = Math.min(to.width, to.height) / 100;
  const place = (text: string, size: number, weight: number, most: number) => {
    c.font = `${weight} ${size}px ${FONT}`;
    const wide = c.measureText(text).width;
    if (wide > most) c.font = `${weight} ${(size * most) / wide}px ${FONT}`;
    return Math.min(wide, most);
  };
  const most = to.width - 14 * u;
  const wide = Math.max(place(title, 4.4 * u, 800, most), 22 * u) + 6 * u;
  const [x, y, h] = [3 * u, to.height - 13.2 * u, 10.2 * u];
  const box = (inset: number, r: number) => {
    c.beginPath();
    c.roundRect(x + inset, y + inset, wide - 2 * inset, h - 2 * inset, r);
  };
  c.shadowColor = 'rgb(2 6 16 / 0.45)';
  c.shadowBlur = 2 * u;
  c.shadowOffsetY = 0.6 * u;
  const enamel = c.createLinearGradient(0, y, 0, y + h);
  enamel.addColorStop(0, '#2459ae');
  enamel.addColorStop(0.35, '#1b4b9b');
  enamel.addColorStop(1, '#17428a');
  c.fillStyle = enamel;
  box(0, 1.1 * u);
  c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = '#fff';
  c.lineWidth = 0.28 * u;
  box(0.6 * u, 0.7 * u);
  c.stroke();
  c.fillStyle = '#fff';
  c.textBaseline = 'alphabetic';
  place(title, 4.4 * u, 800, most);
  c.fillText(title, x + 3 * u, y + 5.3 * u);
  place(small, 2.1 * u, 600, most);
  c.fillText(small, x + 3 * u, y + 8.2 * u);
  return new Promise((done) => to.toBlob(done, 'image/jpeg', 0.93));
}

/** To another app on a phone, to the downloads everywhere else. */
export async function give(blob: Blob, name: string, text: string, url: string): Promise<void> {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: `${text} ${url}` });
      return;
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
    }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
