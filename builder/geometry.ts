/** Plane geometry on flat rings: [x0, y0, x1, y1, …], not closed. */
export type Ring = number[];

/** Signed area, positive when the ring runs counter-clockwise. */
export function area(ring: ArrayLike<number>): number {
  let sum = 0;
  const n = ring.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) sum += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  return sum / 2;
}

export function centroid(ring: ArrayLike<number>): [number, number] {
  let sum = 0;
  let x = 0;
  let y = 0;
  const n = ring.length;
  const [ox, oy] = [ring[0], ring[1]];
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const ax = ring[j] - ox;
    const ay = ring[j + 1] - oy;
    const bx = ring[i] - ox;
    const by = ring[i + 1] - oy;
    const c = ax * by - bx * ay;
    sum += c;
    x += (ax + bx) * c;
    y += (ay + by) * c;
  }
  if (Math.abs(sum) < 1e-9) return [ox, oy];
  return [ox + x / (3 * sum), oy + y / (3 * sum)];
}

/** Even-odd test. */
export function inside(ring: ArrayLike<number>, x: number, y: number): boolean {
  let hit = false;
  const n = ring.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const yi = ring[i + 1];
    const yj = ring[j + 1];
    if (yi > y !== yj > y && x < ((ring[j] - ring[i]) * (y - yi)) / (yj - yi) + ring[i]) hit = !hit;
  }
  return hit;
}

/**
 * Drops the closing point, repeated points and points that lie on a straight wall
 * (closer than 7 cm to it), then turns the ring to `sign` (1 counter-clockwise).
 * Returns null when fewer than three corners are left.
 */
export function tidy(points: ArrayLike<number>, sign: 1 | -1, tolerance = 0.07): Ring | null {
  let ring: Ring = [];
  for (let i = 0; i < points.length; i += 2) {
    const n = ring.length;
    if (n && Math.hypot(points[i] - ring[n - 2], points[i + 1] - ring[n - 1]) < 0.05) continue;
    ring.push(points[i], points[i + 1]);
  }
  while (ring.length > 2 && Math.hypot(ring[0] - ring[ring.length - 2], ring[1] - ring[ring.length - 1]) < 0.05) ring.length -= 2;
  for (let again = true; again && ring.length >= 8; ) {
    again = false;
    for (let i = 0; i < ring.length && ring.length >= 8; i += 2) {
      const n = ring.length;
      const [ax, ay] = [ring[(i + n - 2) % n], ring[(i + n - 1) % n]];
      const [bx, by] = [ring[(i + 2) % n], ring[(i + 3) % n]];
      const length = Math.hypot(bx - ax, by - ay);
      const off = length < 1e-6 ? 0 : Math.abs((bx - ax) * (ring[i + 1] - ay) - (by - ay) * (ring[i] - ax)) / length;
      if (off < tolerance) {
        ring.splice(i, 2);
        again = true;
        i -= 2;
      }
    }
  }
  if (ring.length < 6) return null;
  const a = area(ring);
  if (a === 0) return null;
  if (a > 0 !== sign > 0) {
    const flipped: Ring = [];
    for (let i = ring.length - 2; i >= 0; i -= 2) flipped.push(ring[i], ring[i + 1]);
    ring = flipped;
  }
  return ring;
}

/** Douglas-Peucker on a polyline. */
export function simplify(points: number[], tolerance: number): number[] {
  const n = points.length / 2;
  if (n < 3) return points;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay, bx, by] = [points[2 * a], points[2 * a + 1], points[2 * b], points[2 * b + 1]];
    const length = Math.hypot(bx - ax, by - ay);
    let worst = 0;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = [points[2 * i], points[2 * i + 1]];
      const d = length < 1e-6 ? Math.hypot(px - ax, py - ay) : Math.abs((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / length;
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (worst > tolerance) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(points[2 * i], points[2 * i + 1]);
  return out;
}

/** Sutherland-Hodgman against a convex counter-clockwise window. */
export function clip(ring: Ring, window: Ring): Ring {
  let out = ring;
  for (let i = 0, j = window.length - 2; i < window.length && out.length; j = i, i += 2) {
    const [ax, ay, bx, by] = [window[j], window[j + 1], window[i], window[i + 1]];
    const side = (x: number, y: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    const next: Ring = [];
    for (let k = 0, p = out.length - 2; k < out.length; p = k, k += 2) {
      const sp = side(out[p], out[p + 1]);
      const sk = side(out[k], out[k + 1]);
      if (sp >= 0 !== sk >= 0) {
        const t = sp / (sp - sk);
        next.push(out[p] + (out[k] - out[p]) * t, out[p + 1] + (out[k + 1] - out[p + 1]) * t);
      }
      if (sk >= 0) next.push(out[k], out[k + 1]);
    }
    out = next;
  }
  return out;
}
