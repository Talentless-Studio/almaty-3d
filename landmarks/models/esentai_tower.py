"""Esentai Tower (SOM, 2008; offices below, The Ritz-Carlton above): two glass slabs side by side, cut off at a slant.

Every long side is broken once along a leaning crease, and the seam between the slabs leans too. All corners, creases and
levels were solved from five photos together with the OpenStreetMap plan (see SOURCES.md).
The front (-Y) looks north-east, to the city, with the glass lobby at its foot; +Y is the Al-Farabi side.
"""
import math
from kit import Geo, TAU

ID = 'esentai_tower'
META = dict(name_kk='Есентай мұнарасы', name_ru='Есентай Тауэр (The Ritz-Carlton)', name_en='Esentai Tower (The Ritz-Carlton)',
            lat=43.2190672, lon=76.9292255, rotation_deg=132.7, height_m=162.0,
            osm_ids=['way/1458250144'] + [f'way/{i}' for i in range(1458250132, 1458250141)] + ['way/1458250142'])
COLOURS = {'wall': ('#6c97ab', .25, .16, '#2c4a63', .10), 'wall2': ('#9dbecb', .10, .25, None, 0), 'glass': ('#3c6578', .30, .12, None, 0),
           'window_lit': ('#446d80', .25, .14, '#ffd59a', 1.3), 'trim': ('#e3e9ea', .05, .40, None, 0), 'base': ('#887a6c', .30, .50, None, 0), 'metal2': ('#d3cfc8', .30, .45, None, 0),
           'white': ('#e9e7e1', 0, .6, None, 0), 'led': ('#eef4f8', 0, .5, '#dbe8ff', 3.2), 'dark': '#23292d', 'roof': '#8d9296', 'stone': '#cfc8bb',
           'frame': ('#4d5a5f', .3, .45, None, 0), 'green': ('#5f7f78', .25, .15, '#ffdca8', .30), 'metal': ('#c3cacd', .5, .4, None, 0)}
SMOOTH = 5                                      # the creases are flat angles, they must stay sharp
SHOTS = {
    'front': dict(az=0, el=0, z=60, target=(0, 0, 83), dist=400, lens=115, shift=True, size=(640, 1000)), 'side': dict(az=-90, el=0, z=60, target=(0, -28, 83), dist=400, lens=115, shift=True, size=(640, 1000)),
    'quarter': dict(az=-19.5, el=0, z=43.6, target=(1, 0, 81), dist=245, lens=59, size=(760, 1000), shift=True), 'top': dict(size=(760, 1000)),
    'night': dict(az=-142, el=0, z=2, target=(-3, 0, 83), dist=205, lens=54, size=(700, 1000), night=True, shift=True),
    'close': dict(az=-142, el=0, z=1.6, target=(-3, 2, 83), dist=205, lens=54, size=(700, 1000), shift=True, sun=-40),
    'drone': dict(az=-7, el=0, z=142, target=(-1, -14, 122), dist=108, lens=28, size=(1100, 850)),
    'lobby': dict(az=-55, el=8, target=(8, -48, 6), dist=88, lens=36, size=(1200, 700)),
    'sw': dict(az=172, el=4, target=(0, 0, 78), dist=330, lens=55, size=(700, 1000)),
}

H_CREASE = 160.0                                # leaning lines are given by their points at z = 160 and z = 0
C, E, S, W, A = (-27.35, -14.01), (26.86, -14.86), (-26.01, 14.03), (26.49, 14.83), (27.14, 2.08)
D = ((3.06, -18.64), (-7.41, -14.83))           # crease of the city side
K = ((9.6, 18.4), (2.8, 14.75))                 # crease of the Al-Farabi side
B = ((-25.6, 6.27), (-26.5, -7.8))              # seam of the two slabs on the south-east end
STEP = 1.5                                      # the lower slab stands out of the tall one by this much at both ends
Z_BASE, Z_B0, Z_B1, Z_WIN, Z_LOW = 6.9, 65.4, 73.2, 143.2, 111.7        # glass starts, service floors, last window rows
OFFICE, HOTEL = 14, 20                          # storeys below and above the service floors
MODULE = 1.5
TOP = lambda x, y: 155.54 - .157 * x - .155 * y
LOW = lambda x, y: 121.5 - .07 * x - .20 * y


def lean(line, z):
    t = z / H_CREASE
    return (line[1][0] + (line[0][0] - line[1][0]) * t, line[1][1] + (line[0][1] - line[1][1]) * t)


FIX = lambda p: (lambda z: p)
LEAN = lambda line, dx=0.0, dy=0.0: (lambda z: (lean(line, z)[0] + dx, lean(line, z)[1] + dy))


def floors(z_top):
    f = [(Z_BASE + (Z_B0 - Z_BASE) * i / OFFICE, (Z_B0 - Z_BASE) / OFFICE) for i in range(OFFICE)]
    n = round((z_top - Z_B1) / 3.5)
    return f + [(Z_B1 + 3.5 * i, 3.5) for i in range(n)]


class Skin:
    """Glass between two edges (functions of height). Outside is on the right hand when going from the first to the second."""

    def __init__(s, g, hi, p, q, roof, anchor='p', belt=None, z_win=Z_WIN, holes=(), z0=Z_BASE):
        s.g, s.hi, s.p, s.q, s.roof, s.anchor, s.belt, s.z_win, s.holes, s.z0 = g, hi, p, q, roof, anchor, belt, z_win, holes, z0      # belt = slot of the louvres

    def length(s, z):
        return math.dist(s.p(z), s.q(z))

    def at(s, u, z, e=0.0):
        """u = metres from the anchored edge, e = outwards."""
        a, b = s.p(z), s.q(z); L = math.dist(a, b); d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        t = u if s.anchor == 'p' else L - u
        return (a[0] + d[0] * t + d[1] * e, a[1] + d[1] * t - d[0] * e, z)

    def quad(s, u0, u1, z0, z1, mat, uv=None, u2=None, u3=None, e=0.0):
        """u0, u1 at the lower edge, u2, u3 (default the same) at the upper one."""
        u2, u3 = u0 if u2 is None else u2, u1 if u3 is None else u3
        P = [s.at(u0, z0, e), s.at(u1, z0, e), s.at(u3, z1, e), s.at(u2, z1, e)]
        s.g.face(P if s.anchor == 'p' else P[::-1], mat, uv)

    def strip(s, z0, z1, mat, a=0.0):
        s.quad(a, s.length(z0), z0, z1, mat, None, a, s.length(z1))

    def row(s, z, h):
        g = s.g; w0, w1 = z + h * .30, z + h * .94; L = min(s.length(w0), s.length(w1)); m = MODULE
        s.strip(z, w0, 'wall')
        u, k = 0.0, 0
        hole = next(((a, b) for a, b, c, d in s.holes if c <= z + .1 < d), None)
        while (k + 1) * m < L - .12:
            a, b = k * m + .26, (k + 1) * m - .20; k += 1
            if hole and a < hole[1] and b > hole[0]:
                continue
            r = g.rnd.random()
            if r < .07:                                                      # blank panel
                continue
            s.quad(u, a, w0, w1, 'wall')
            v = g.rnd.random(); mat = 'window_lit' if v < .42 else ('wall2' if v > .90 else 'glass')
            s.quad(a, b, w0, w1, mat, [(g.rnd.random(), z / 160)] * 4); u = b
        s.quad(u, s.length(w0), w0, w1, 'wall', None, u, s.length(w1))
        s.strip(w1, z + h, 'wall')

    def build(s):
        g = s.g
        for z, h in floors(s.z_win):
            s.row(z, h)
        if s.belt:                                                           # louvres of the service floors
            n = 6 if s.hi else 3; h = (Z_B1 - Z_B0) / n
            for i in range(n):
                s.strip(Z_B0 + i * h, Z_B0 + (i + 1) * h - .14, s.belt); s.strip(Z_B0 + (i + 1) * h - .14, Z_B0 + (i + 1) * h, 'frame')
        else:
            s.strip(Z_B0, (Z_B0 + Z_B1) / 2, 'wall'); s.strip((Z_B0 + Z_B1) / 2, Z_B1, 'wall')
        # blank glass up to the slanted edge
        z = s.z_win
        a, b = s.p(z), s.q(z); za = zb = z
        for _ in range(4):
            a, b = s.p(za), s.q(zb); za, zb = s.roof(*a), s.roof(*b)
        P = [(*s.p(z), z), (*s.q(z), z), (*b, zb), (*a, za)]
        g.face(P, 'wall')
        s.edge = [(*a, za), (*b, zb)]
        g.beam((*a, za), (*b, zb), .35, .30, 'trim')
        # fins
        L0 = max(s.length(s.z0), s.length(min(za, zb))); m = MODULE; k = 1; d, w = (.34, .06) if s.hi else (.32, .11)
        while k * m < L0 - .2:
            u = k * m; k += 1
            ok = [z for z in (s.z0 + .5 * i for i in range(330)) if s.length(z) > u + .15 and z < s.roof(*s.at(u, z)[:2]) + .25]
            if len(ok) < 6:
                continue
            lo, up = ok[0], ok[-1]
            n = max(1, round((up - lo) / 45)); zs = [lo + (up - lo) * i / n for i in range(n + 1)]
            cut = [(a, b, c, d_) for a, b, c, d_ in s.holes if a < u < b]
            for i in range(n):
                segs = [(zs[i], zs[i + 1])]
                for a, b, c, d_ in cut:
                    segs = [x for p, q in segs for x in ((p, min(q, c)), (max(p, d_), q)) if x[1] - x[0] > .2]
                for z0, z1 in segs:
                    A0, B0, T0 = s.at(u - w, z0), s.at(u + w, z0), s.at(u, z0, d); A1, B1, T1 = s.at(u - w, z1), s.at(u + w, z1), s.at(u, z1, d)
                    q1, q2 = [A0, T0, T1, A1], [T0, B0, B1, T1]
                    for q in (q1, q2):
                        g.face(q if s.anchor == 'p' else q[::-1], 'trim')
        return s


def loggias(g, sk, u0, u1, z0, n, hi, frame=False):
    """Open balconies: a recess with floor slabs, posts and glass rails. u1 may change with height: u1(z)."""
    f = 3.5; dep = 1.9
    for i in range(n):
        z = z0 + i * f; a, b = u0, u1(z + 1.7); P = lambda u, zz, e=0.0: sk.at(u, zz, e)
        flip = sk.anchor != 'p'
        q = lambda *p, m, uv=None: g.face(list(p)[::-1] if flip else list(p), m, uv)
        q(P(a, z, -dep), P(b, z, -dep), P(b, z + f, -dep), P(a, z + f, -dep), m='window_lit' if g.rnd.random() < .5 else 'glass', uv=[(g.rnd.random(), z / 160)] * 4)
        q(P(a, z), P(a, z, -dep), P(a, z + f, -dep), P(a, z + f), m='white'); q(P(b, z, -dep), P(b, z), P(b, z + f), P(b, z + f, -dep), m='white')
        q(P(a, z), P(b, z), P(b, z, -dep), P(a, z, -dep), m='frame')
        # slab nose that sticks out a little, glass rail on it
        for zz, h, e, m in ((z - .25, .45, .55, 'metal'), (z + .2, .95, .5, 'wall2')):
            q(P(a, zz, e), P(b, zz, e), P(b, zz + h, e), P(a, zz + h, e), m=m)
            q(P(a, zz + h, e), P(b, zz + h, e), P(b, zz + h, 0), P(a, zz + h, 0), m=m)
            q(P(a, zz, 0), P(b, zz, 0), P(b, zz, e), P(a, zz, e), m=m)
            q(P(a, zz, 0), P(a, zz, e), P(a, zz + h, e), P(a, zz + h, 0), m=m); q(P(b, zz, e), P(b, zz, 0), P(b, zz + h, 0), P(b, zz + h, e), m=m)
        for k in range(1, 4 if frame else 1):                                # posts of the wide loggias
            u = a + (b - a) * k / 4
            q(P(u - .2, z, -.1), P(u + .2, z, -.1), P(u + .2, z + f, -.1), P(u - .2, z + f, -.1), m='metal')
    z = z0 + n * f; b = u1(z)
    q = lambda *p, m: g.face(list(p)[::-1] if sk.anchor != 'p' else list(p), m)
    q(sk.at(u0, z, -dep), sk.at(b, z, -dep), sk.at(b, z), sk.at(u0, z), m='white')
    h = 3.0 if frame else .9
    q(sk.at(u0 - .1, z - (0 if frame else .5), .3), sk.at(b + .1, z - (0 if frame else .5), .3), sk.at(b + .1, z + h - .5, .3), sk.at(u0 - .1, z + h - .5, .3), m='white')


class Holed(Skin):
    """Skin with a bay cut out next to the anchored edge: rows are split at u0 and u1(z)."""

    def __init__(s, *a, bay=None, **k):
        super().__init__(*a, **k); s.bay = bay                               # (u0, u1(z), z0, z1)
        s.holes = [(bay[0], bay[1](bay[3]) + .3, bay[2] - .1, bay[3])]

    def row(s, z, h):
        u0, u1, z0, z1 = s.bay
        if not (z0 - .1 <= z < z1 - .1):
            s.holes, keep = [], s.holes
            super().row(z, h); s.holes = keep
            return
        b = u1(z + h / 2); m = MODULE; w0, w1 = z + h * .30, z + h * .94; g = s.g
        s.quad(0, u0, z, z + h, 'wall')
        s.quad(b, s.length(z), z, w0, 'wall', None, b, s.length(w0)); s.quad(b, s.length(w1), w1, z + h, 'wall', None, b, s.length(z + h))
        L = min(s.length(w0), s.length(w1)); k = math.ceil((b + .1) / m); u = b
        while (k + 1) * m < L - .12:
            a, c = k * m + .26, (k + 1) * m - .20; k += 1
            if g.rnd.random() < .07:
                continue
            s.quad(u, a, w0, w1, 'wall')
            v = g.rnd.random(); s.quad(a, c, w0, w1, 'window_lit' if v < .42 else ('wall2' if v > .90 else 'glass'), [(g.rnd.random(), z / 160)] * 4); u = c
        s.quad(u, s.length(w0), w0, w1, 'wall', None, u, s.length(w1))


def roofs(g, hi, tall, low):
    """Slanted parapets with a flat roof sunk behind them."""
    for ring, fn, sink in ((tall, TOP, 5.5), (low, LOW, 3.0)):
        n = len(ring); c = (sum(p[0] for p in ring) / n, sum(p[1] for p in ring) / n)
        inner = [(p[0] + (c[0] - p[0]) * .035, p[1] + (c[1] - p[1]) * .10) for p in ring]
        z = min(fn(*p) for p in ring) - (sink if fn is TOP else 1.0)
        g.loft([[(*p, fn(*p)) for p in ring], [(*p, fn(*p)) for p in inner], [(*p, z) for p in inner]], ['trim', 'frame'])
        g.face([(*p, z) for p in inner], 'roof')
        if fn is TOP:                                                        # plant and two masts
            for x, y, w, d, h in ((-9, -4, 16, 9, 3.2), (9, -5, 12, 8, 2.6)):
                g.cbox(x - w / 2, y - d / 2, z, x + w / 2, y + d / 2, z + h, 'metal', .15, bottom=False)
            for x, y, h in ((-1.5, -1, 170.2), (1.0, -1.6, 167.5)):
                g.tube((x, y, z), (x, y, h), .16, 5, 'metal', .06)


def seam(g, hi):
    """White return walls where the lower slab stands out, and the light line on them."""
    n = 6; zs = [0 + 121.5 * i / n for i in range(n + 1)]
    out = lambda z: lean(B, z)
    for a, b in zip(zs, zs[1:]):
        p, q = out(a), out(b); o = lambda c, dx: (c[0] - dx, c[1])
        # face of the step looks to -Y (towards the tall slab)
        g.face([(*o(p, STEP + .35), a), (*o(p, -.4), a), (*o(q, -.4), b), (*o(q, STEP + .35), b)], 'white')
        g.face([(p[0] - STEP - .35, p[1] + .38, a), (p[0] - STEP - .35, p[1], a), (q[0] - STEP - .35, q[1], b), (q[0] - STEP - .35, q[1] + .38, b)], 'led')
        g.face([(p[0] - STEP + .1, p[1] + .38, a), (p[0] - STEP - .35, p[1] + .38, a), (q[0] - STEP - .35, q[1] + .38, b), (q[0] - STEP + .1, q[1] + .38, b)], 'white')
    # the same line runs on along the edge of the tall slab
    zs = [121.5 + (158.6 - 121.5) * i / 2 for i in range(3)]
    for a, b in zip(zs, zs[1:]):
        p, q = out(a), out(b)
        g.face([(p[0] - .22, p[1] + .30, a), (p[0] - .22, p[1] - .12, a), (q[0] - .22, q[1] - .12, b), (q[0] - .22, q[1] + .30, b)], 'led')
        g.face([(p[0] - .22, p[1] - .12, a), (p[0] + .1, p[1] - .12, a), (q[0] + .1, q[1] - .12, b), (q[0] - .22, q[1] - .12, b)], 'white')
        g.face([(p[0] + .3, p[1] + .30, a), (p[0] - .22, p[1] + .30, a), (q[0] - .22, q[1] + .30, b), (q[0] + .3, q[1] + .30, b)], 'white')
    x = A[0]                                                                 # the other end
    g.face([(x, A[1], 0), (x + STEP, A[1], 0), (x + STEP, A[1], LOW(x, A[1])), (x, A[1], LOW(x, A[1]))], 'white')
    # stone blade along the crease of the Al-Farabi side, spreading into a foot
    prof = [(2.0, 6.2), (12, 5.0), (24, 3.6), (40, 2.0), (60, 1.35), (90, 1.2), (116.6, 1.0)]
    for (z0, d0), (z1, d1) in zip(prof, prof[1:]):
        p, q = lean(K, z0), lean(K, z1); w0, w1 = .30 + d0 * .05, .30 + d1 * .05
        a = [(p[0] - w0, p[1] - .3, z0), (p[0] + w0, p[1] - .3, z0), (p[0] + .16, p[1] + d0, z0), (p[0] - .16, p[1] + d0, z0)]
        b = [(q[0] - w1, q[1] - .3, z1), (q[0] + w1, q[1] - .3, z1), (q[0] + .16, q[1] + d1, z1), (q[0] - .16, q[1] + d1, z1)]
        for i in (1, 2, 3):
            j = (i + 1) % 4
            g.face([a[i], a[j], b[j], b[i]], 'white')
    p = lean(K, prof[-1][0]); d = prof[-1][1]; z = prof[-1][0]
    g.face([(p[0] - .35, p[1] - .3, z), (p[0] + .35, p[1] - .3, z), (p[0] + .16, p[1] + d, z), (p[0] - .16, p[1] + d, z)], 'white')


def ground(g, hi):
    """Recessed entrance storey, stone piers at the corners, the two canopies."""
    z = Z_BASE
    ring = [C, lean(B, 0), (lean(B, 0)[0] - STEP, lean(B, 0)[1]), (S[0] - 1.0, S[1]), lean(K, 0), (W[0] + 1.0, W[1]), (A[0] + STEP, A[1]), A, E, lean(D, 0)]
    ring = ring[::-1] if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) < 0 else ring
    n = len(ring); c = (0, 0)
    ins = [(p[0] * .93, p[1] * .88) for p in ring]
    g.face([(*p, z) for p in ring][::-1], 'white')
    for i in range(n):
        a, b = ins[i], ins[(i + 1) % n]; L = math.dist(a, b)
        if L < 3:
            g.face([(*a, -2), (*b, -2), (*b, z), (*a, z)], 'stone'); continue
        k = max(1, round(L / 3)); w = L / k
        g.facade(a, b, -2, z, [(j * w + .12, (j + 1) * w - .12) for j in range(k)], [(.15, 3.2), (3.45, z - .3)], 'frame', .06 if hi else 0, .55, dark='glass')
    for x, y in (C, S, W, E, lean(K, 0)):                                     # piers
        px, py = x * .965, y * .94
        g.cbox(px - .8, py - .8, -2, px + .8, py + .8, z, 'stone', .15, bottom=False)
    # thin roof round the corner towards the avenue
    t0, t1 = 6.0, 6.5
    pl = [(lean(K, 0)[0] - 1, S[1] + .2), (lean(K, 0)[0] - 1, S[1] + 5.6), (S[0] - 6.5, S[1] + 7.2), (S[0] - 7.5, S[1] - 14), (S[0] - 1, S[1] - 14), (S[0] - 1, S[1] + .2)]
    pl = pl if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pl, pl[1:] + pl[:1])) > 0 else pl[::-1]
    g.prism(pl, t0, t1, 'white', 'metal', 'white')
    for x, y in ((S[0] - 5.4, S[1] + 5.6), (S[0] + 9, S[1] + 5), (S[0] + 20, S[1] + 4.8), (S[0] - 6.2, S[1] - 6)):
        g.tube((x, y, -2), (x, y, t0), .16, 6, 'metal')


def lobby(g, hi):
    """Glass hall on the city side: its long wall leans outwards, the roof rises away from the tower."""
    base = [(-1.8, -17.6), (7.6, -78.4), (29.6, -75.6), (25.6, -14.9)]        # OSM, from the tower to the north-east
    top = [(-2.6, -17.2, 9.4), (4.4, -80.2, 14.2), (29.9, -76.6, 13.2), (25.6, -14.9, 11.6)]
    lerp = lambda a, b, t: tuple(x + (y - x) * t for x, y in zip(a, b))
    P = lambda s, t: lerp(lerp((*base[0], 0), (*base[1], 0), s), lerp(top[0], top[1], s), t)      # leaning wall
    n = 20
    # a diagonal divides it: below the glass stands upright, above it leans and carries a dark pattern
    diag = lambda s: max(0.0, .92 - 1.05 * s)
    rows = 5
    foot = [(*p, -2.0) for p in base]
    for i in range(n):
        s0, s1 = i / n, (i + 1) / n
        d0, d1 = diag(s0), diag(s1)
        if d0 > 0:
            f = [P(s0, 0), P(s1, 0), P(s1, d1), P(s0, d0)] if d1 > 0 else [P(s0, 0), P(s1, 0), P(s0, d0)]
            g.face(f, 'window_lit', [(g.rnd.random(), .05)] * len(f))
        up0, up1 = max(d0, 1e-3), max(d1, 1e-3)
        for j in range(rows):
            a0, a1 = up0 + (1 - up0) * j / rows, up0 + (1 - up0) * (j + 1) / rows; b0, b1 = up1 + (1 - up1) * j / rows, up1 + (1 - up1) * (j + 1) / rows
            g.face([P(s0, a0), P(s1, b0), P(s1, b1), P(s0, a1)], 'green')
    nrm = outward(base[0], base[1])
    out = lambda p, e: (p[0] + nrm[0] * e, p[1] + nrm[1] * e, p[2])
    lines = [(lambda s, j=j: P(s, max(diag(s), 1e-3) + (1 - max(diag(s), 1e-3)) * j / rows)) for j in range(1, rows)]
    for f in lines + [lambda s: P(s, max(diag(s), 0.0))]:
        for i in range(4):
            g.beam(out(f(i / 4), .10), out(f((i + 1) / 4), .10), .10, .14, 'trim')
    g.face([foot[0], foot[1], (*base[1], 0), (*base[0], 0)], 'stone')
    # the end wall and the far wall
    for (a, b, ta, tb, k) in ((base[1], base[2], top[1], top[2], 14), (base[2], base[3], top[2], top[3], 26)):
        Q = lambda s, t: lerp(lerp((*a, 0), (*b, 0), s), lerp(ta, tb, s), t)
        for i in range(k):
            s0, s1 = i / k, (i + 1) / k; e = .09 / k * 1.5
            m = 'window_lit' if g.rnd.random() < .7 else 'glass'
            g.face([Q(s1 - e, .04), Q(s0 + e, .04), Q(s0 + e, .96), Q(s1 - e, .96)][::-1], m, [(g.rnd.random(), .05)] * 4)
            g.face([Q(s0, .04), Q(s0 + e, .04), Q(s0 + e, .96), Q(s0, .96)], 'metal'); g.face([Q(s1 - e, .04), Q(s1, .04), Q(s1, .96), Q(s1 - e, .96)], 'metal')
        g.face([Q(0, .96), Q(1, .96), Q(1, 1), Q(0, 1)], 'frame'); g.face([Q(0, 0), Q(1, 0), Q(1, .04), Q(0, .04)], 'frame')
        g.face([(*a, -2), (*b, -2), (*b, 0), (*a, 0)], 'stone')
    # roof: bright panels with dark rooflight slots across
    R = lambda s, t: lerp(lerp(top[0], top[1], s), lerp(top[3], top[2], s), t)
    U = lambda s, t, h: (lambda p: (p[0], p[1], p[2] + h))(R(s, t))
    g.face([R(0, 0), R(1, 0), R(1, .10), R(0, .10)], 'metal')
    g.face([R(0, .10), R(.06, .10), R(.06, 1), R(0, 1)], 'metal')
    for k in range(4):
        a = .06 + .235 * k; b = a + .205; c = a + .235
        g.face([R(a, .10), R(b, .10), R(b, 1), R(a, 1)], 'white')
        g.face([R(b, .10), R(c, .10), R(c, 1), R(b, 1)], 'glass')
    rim = [(p[0], p[1], p[2]) for p in top]
    for a, b in zip(rim, rim[1:]):
        g.beam((a[0], a[1], a[2] - .05), (b[0], b[1], b[2] - .05), .4, .4, 'frame')
    # driveway canopy beside it: glass on a dark spine, three pale leaning piers
    c = [(-16.6, -20.4), (-15.6, -57.4), (-4.6, -56.4), (-4.2, -21.4)]
    z0, z1 = 4.7, 4.95
    cp = lambda s, t, z: (*[lerp(lerp(c[0], c[1], s), lerp(c[3], c[2], s), t)[i] for i in (0, 1)], z)
    k = 12
    for i in range(k):
        s0, s1 = i / k, (i + 1) / k; m = s0 + (s1 - s0) * .55
        for a, b, mat in ((s0, m, 'metal'), (m, s1, 'wall2')):
            g.face([cp(a, 0, z1), cp(b, 0, z1), cp(b, 1, z1), cp(a, 1, z1)], mat); g.face([cp(a, 0, z0), cp(b, 0, z0), cp(b, 1, z0), cp(a, 1, z0)][::-1], mat)
    for a, b in (((0, 0), (1, 0)), ((1, 0), (1, 1)), ((1, 1), (0, 1)), ((0, 1), (0, 0))):
        g.face([cp(*a, z0), cp(*b, z0), cp(*b, z1), cp(*a, z1)], 'trim')
    g.beam(cp(0, .55, z0 - .2), cp(1, .55, z0 - .2), .3, .4, 'frame')
    for s in (.2, .5, .8):
        x, y, _ = cp(s, .55, 0)
        g.loft([[(x - .9, y - .35, -2), (x + .9, y - .35, -2), (x + .9, y + .35, -2), (x - .9, y + .35, -2)], [(x - .35, y - .2, z0 - .4), (x + .25, y - .2, z0 - .4), (x + .25, y + .2, z0 - .4), (x - .35, y + .2, z0 - .4)]], 'white')


def outward(a, b):
    """Horizontal normal of the leaning wall, pointing away from the hall."""
    L = math.dist(a, b); d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    return (d[1], -d[0]) if d[1] < 0 else (-d[1], d[0])


def build(hi=False):
    g = Geo(36)
    bay = lambda z: 3.3 + (z - 73.6) * .0745
    # -- tall slab, city side: C..D and D..E (going from E to C the outside is on the right hand when y < 0 looks out)
    left = Holed(g, hi, FIX(C), LEAN(D), TOP, 'p', bay=(1.0, bay, Z_WIN - 7 * 3.5, Z_WIN)).build()
    Skin(g, hi, LEAN(D), FIX(E), TOP, 'q', belt='base').build()
    loggias(g, left, 1.0, bay, Z_WIN - 7 * 3.5, 7, hi)
    # thin shadow line that carries the leaning edge of the balconies down
    a, b = left.at(bay(118.7) + .05, 118.7, .1), left.at(bay(76), 76, .1); a2, b2 = left.at(bay(118.7) + .32, 118.7, .1), left.at(bay(76) + .2, 76, .1)
    g.face([b, b2, a2, a], 'frame')
    # -- south-east end: the tall slab, then the lower one, STEP further out
    Skin(g, hi, LEAN(B), FIX(C), TOP, 'q').build()
    s1 = (S[0] - 1.0, S[1])
    Skin(g, hi, FIX(s1), LEAN(B, -STEP), LOW, 'p', belt='base', z_win=Z_LOW).build()
    # -- Al-Farabi side of the lower slab, broken at K
    w1 = (W[0] + 1.0, W[1])
    Skin(g, hi, FIX(w1), LEAN(K), LOW, 'p', z_win=Z_LOW).build()
    Skin(g, hi, LEAN(K), FIX(s1), LOW, 'q', belt='metal2', z_win=Z_LOW).build()
    # -- north-west end
    Skin(g, hi, FIX(E), FIX(A), TOP, 'p').build()
    Skin(g, hi, FIX((A[0] + STEP, A[1])), FIX(w1), LOW, 'q', z_win=Z_LOW).build()
    # -- Al-Farabi side of the tall slab, above the lower one
    upper(g, hi)
    tall = [C, (lean(D, 158)), E, A, lean(B, 158.6)]
    low = [(lean(B, 122.5)[0] - STEP, lean(B, 122.5)[1]), (A[0] + STEP, A[1]), w1, lean(K, 117.3), s1]
    roofs(g, hi, tall, low)
    seam(g, hi)
    ground(g, hi)
    lobby(g, hi)
    return g


def upper(g, hi):
    """Upper wall of the tall slab over the roof of the lower one, with a block of loggias at its far end."""
    p, q = FIX(A), LEAN(B)
    sk = Skin(g, hi, p, q, TOP, 'p')
    z0 = 115.2                                                               # hidden behind the parapet of the lower slab
    first = 118.7
    bay = (1.2, lambda z: 16.2, first, first + 6 * 3.5)
    sk = Holed(g, hi, p, q, TOP, 'p', bay=bay, z0=z0)
    sk.strip(z0, first, 'wall')
    for i in range(7):
        sk.row(first + 3.5 * i, 3.5)
    a, b = p(Z_WIN), q(Z_WIN); zb = 158.6; b2 = q(zb)
    za = TOP(*a); zb = TOP(*b2)
    g.face([(*a, Z_WIN), (*b, Z_WIN), (*b2, zb), (*a, za)], 'wall')
    g.beam((*a, za), (*b2, zb), .35, .30, 'trim')
    loggias(g, sk, 1.2, bay[1], first, 6, hi, True)
    # fins
    L = sk.length(140); k = 1; d, w = (.34, .06) if hi else (.32, .11)
    while k * MODULE < L - .3:
        u = k * MODULE; k += 1
        x, y, _ = sk.at(u, 150); top = TOP(x, y)
        segs = [(z0, top)] if not (bay[0] < u < 16.4) else [(z0, first - .3), (first + 21 + 2.6, top)]
        for lo, up in segs:
            A0, B0, T0 = sk.at(u - w, lo), sk.at(u + w, lo), sk.at(u, lo, d); A1, B1, T1 = sk.at(u - w, up), sk.at(u + w, up), sk.at(u, up, d)
            g.face([A0, T0, T1, A1], 'trim'); g.face([T0, B0, B1, T1], 'trim')
