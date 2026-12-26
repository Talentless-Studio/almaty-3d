"""Palace of the Republic (1970, refaced in 2010-2011): a glass hall under a huge roof whose front leans out over the square.

The roof outline is the OpenStreetMap one; everything else was measured on photos solved together with it (see SOURCES.md).
The front (-Y) looks west, to the square and Dostyk avenue. The visor is a mat of silver slats and golden blocks.
"""
import math
from kit import Geo, TAU

ID = 'palace_republic'
META = dict(name_kk='Республика сарайы', name_ru='Дворец Республики', name_en='Palace of the Republic',
            lat=43.2432332, lon=76.959397, rotation_deg=-83.9, height_m=24.3, osm_ids=['way/53280121'])
COLOURS = {'trim': ('#e6e7e6', .05, .42, '#ffd39a', .55), 'wall2': ('#b3b7b9', .05, .45, '#ffc684', .24), 'gold': ('#cf983a', .20, .42, '#b8721e', .24),
           'dark': ('#3a322b', 0, .8, None, 0), 'soffit': ('#a3a7a9', .05, .55, '#ffd8a6', .36), 'wall': ('#e9e5da', 0, .75, '#ffe0b0', .34),
           'glass': ('#33899a', .25, .10, None, 0), 'window_lit': ('#3b93a4', .20, .12, '#cfe2ff', .80), 'frame': ('#24363c', .2, .5, None, 0),
           'stone': '#9a806f', 'base': '#8f8a84', 'roof': '#939fa7', 'white': '#e4e4df', 'door': '#7a4a2c', 'metal': ('#8c959b', .3, .5, None, 0)}
SMOOTH = 25
SHOTS = {
    'front': dict(az=0, el=0, shift=True, size=(1400, 520), zoom=.86), 'side': dict(az=90, el=2, size=(1400, 520), zoom=.97),
    'quarter': dict(az=-37, el=1, z=1.7, target=(-6, -20, 9), dist=108, lens=30, size=(1200, 760)),
    'top': dict(size=(700, 760)), 'night': dict(az=-37, el=1, z=1.7, target=(-6, -20, 9), dist=108, lens=30, size=(1200, 760), night=True),
    'close': dict(az=-32, el=-14, z=1.6, target=(-19, -54, 12), dist=44, lens=30, size=(960, 760), sun=60),
    'drone': dict(az=35, el=16, target=(6, -22, 8), dist=150, lens=42, size=(1200, 760)),
    'back': dict(az=145, el=20, target=(0, 0, 8), dist=190, lens=50, size=(1200, 700)),
    # the cameras of the reference photos
    'po': dict(az=-25.3, el=0, z=1.6, target=(-11.4, -51.8, 13.0), dist=60, lens=25.9, size=(1500, 870), shift=True),
    'ps': dict(az=131.3, el=0, z=2, target=(44, -52, 14), dist=10, lens=16, size=(1200, 800)),
    'pf': dict(az=-2.8, el=0, z=1.6, target=(0, -59.65, 14.6), dist=96, lens=31.9, size=(1800, 1029)),
}

HW, HD = 44.15, 59.65                           # half width and half depth of the roof
VISOR = [(-59.65, 19.2), (-58.3, 18.1), (-56.6, 16.6), (-54.7, 14.95), (-53.9, 14.35), (-53.2, 14.08), (-52.5, 14.0)]   # (y, z) from the lip down
Z_SOF = 14.0
PITCH = .41                                     # slat to slat
ROWS = (5, 11, 3)                               # plain slats, rows of the golden mat, slats of the bend
MAT_X = 41.6                                    # the mat runs from -MAT_X to MAT_X: 56 golden columns, 55 silver ones between
END = 43.1                                      # slats stop here, a flat ribbed strip closes the visor
BAND = 15.15                                    # top of the ribbed side band
ROOF = [(-59.0, 19.3), (-55, 19.15), (-50, 19.65), (-45, 19.45), (-37, 20.45), (-29.5, 21.2), (-24, 20.9), (-19, 20.4), (-9, 20.3), (0, 20.6), (10, 21.0),
        (20, 20.5), (30, 19.9), (45, 19.5), (50, 19.65), (55, 19.15), (59.0, 19.3)]
GX, GY, GZ = 38.66, 48.4, (5.0, 5.87, 8.65, 9.5, 12.29, 13.04)      # upper glass box and its horizontal bars
LX, LY = 36.5, 47.0                             # recessed lower storey
Z_POD = 2.57
SKIRT = -2.0
BLOCK = (-30.5, -14.0, 30.5, 54.0, 24.3)        # raised hall with a white parapet


def path(s):
    """Point (y, z) and outward normal of the visor at arc length s from its lip; goes on into the flat soffit."""
    for a, b in zip(VISOR, VISOR[1:]):
        L = math.dist(a, b)
        if s <= L:
            d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
            return (a[0] + d[0] * s, a[1] + d[1] * s), (d[1], -d[0])
        s -= L
    return (VISOR[-1][0] + s, Z_SOF), (0.0, -1.0)


LENGTH = sum(math.dist(a, b) for a, b in zip(VISOR, VISOR[1:]))


def on(s, h):
    (y, z), (n, m) = path(s)
    return (y + n * h, z + m * h)


def strip(g, x0, x1, s0, h0, s1, h1, mat):
    """Strip across the visor between two arc lengths, h = height over the visor surface."""
    p, q = on(s0, h0), on(s1, h1)
    g.face([(x0, *q), (x1, *q), (x1, *p), (x0, *p)], mat)


def slat(g, x0, x1, s, mats, caps=False, lift=0.0):
    a, b, c = (s + .03, .03 + lift), (s + .19, .16 + lift), (s + .34, .04 + lift)
    strip(g, x0, x1, *a, *b, mats[0])
    strip(g, x0, x1, *b, *c, mats[1])
    if caps:
        A, B, C = on(*a), on(*b), on(*c)
        g.face([(x0, *A), (x0, *C), (x0, *B)][::-1], mats[1]); g.face([(x1, *A), (x1, *C), (x1, *B)], mats[1])


def visor(g, hi, mat):
    """One of the two leaning ends, the front one with the golden mat."""
    n0, n1, n2 = ROWS; rows = n0 + n1 + n2
    # lip
    y0, z0 = VISOR[0]
    g.face([(-HW, y0, z0), (HW, y0, z0), (HW, y0 - .02, z0 + .22), (-HW, y0 - .02, z0 + .22)], 'trim')
    g.face([(-HW, y0 - .02, z0 + .22), (HW, y0 - .02, z0 + .22), (HW, -59.0, ROOF[0][1]), (-HW, -59.0, ROOF[0][1])], 'trim')
    # dark ground behind the slats
    knots = [0.0]
    for a, b in zip(VISOR, VISOR[1:]):
        knots.append(knots[-1] + math.dist(a, b))
    knots = [k for k in knots if k < rows * PITCH] + [rows * PITCH]
    for a, b in zip(knots, knots[1:]):
        strip(g, -HW, HW, a, -.05, b, -.05, 'dark')
    for r in range(rows):
        s = r * PITCH
        for sx in (-1, 1):                                                   # flat strip at the ends
            x0, x1 = sorted((sx * END, sx * (HW - .01)))
            strip(g, x0, x1, s + .03, .03, s + .34, .03, 'wall2')
        if mat and n0 <= r < n0 + n1:
            for sx in (-1, 1):
                x0, x1 = sorted((sx * MAT_X, sx * END))
                slat(g, x0, x1, s, ('trim', 'wall2'), True)
        else:
            slat(g, -END, END, s, ('trim', 'wall2'), True)
    if not mat:
        return
    p = 2 * MAT_X / (56 * 2 / 3 + 55 / 3); w = p * 2 / 3; top = n0 * PITCH
    for k in range(56):
        x = -MAT_X + k * p; x0, x1 = x + .03, x + w - .03
        for r in range(n1 - 1):                                              # golden blocks sit half a row lower than the silver ones
            slat(g, x0, x1, top + (r + .5) * PITCH, ('gold', 'gold'), hi, -.03)
        strip(g, x0, x1, top + .02, -.02, top + .18, -.02, 'gold'); strip(g, x0, x1, top + (n1 - .5) * PITCH + .02, -.02, top + n1 * PITCH - .03, -.02, 'gold')
        if k < 55:
            for r in range(n1):
                slat(g, x + w + .02, x + p - .02, top + r * PITCH, ('trim', 'wall2'), hi)


def soffit(g, hi):
    """Slats of the underside: across the whole front, then on both sides of the hall; half of the building."""
    pitch = PITCH if hi else 2 * PITCH; line = .09 if hi else .13
    s0 = sum(ROWS) * PITCH; y0 = path(s0)[0][0]
    front, inner = -GY + .5, GX - .55
    knots = [s0] + [k for k in (LENGTH,) if k > s0]
    def run(x0, x1, a, b):
        """a, b = arc lengths."""
        n = max(1, round((b - a) / pitch)); w = (b - a) / n
        for i in range(n):
            t = a + i * w
            strip(g, x0, x1, t, 0, t + w - line, 0, 'soffit')
            if hi:
                strip(g, x0, x1, t + w - line, -.06, t + w, -.06, 'dark')
                strip(g, x0, x1, t + w - line, 0, t + w - line, -.06, 'wall2'); strip(g, x0, x1, t + w, -.06, t + w, 0, 'wall2')
            else:
                strip(g, x0, x1, t + w - line, 0, t + w, 0, 'dark')
    at = lambda y: LENGTH + y - VISOR[-1][0]
    if len(knots) > 1:
        strip(g, -HW, HW, knots[0], 0, knots[1], 0, 'soffit')
    run(-HW, HW, LENGTH, at(front))
    for sx in (-1, 1):
        x0, x1 = sorted((sx * inner, sx * HW))
        run(x0, x1, at(front), at(0))
    return y0


def band(g, hi):
    """Ribbed band on the +X side: runs up along the end of the visor to its lip; quarter of the building."""
    pitch, line = (.45, .10) if hi else (.9, .17)
    def pair(s):
        (y, z), (n, m) = path(s); t = min(1.18, .12 + s * .42)
        o = (y + n * .10, z + m * .10); i = (y - n * t, z - m * t)
        return o, (i[0], min(i[1], max(BAND, i[1]))) if s < LENGTH else (y, BAND)
    total = LENGTH - VISOR[-1][0]; n = round(total / pitch); w = total / n; inner = []
    q = lambda a, b, m: g.face([(HW, *a[0]), (HW, *b[0]), (HW, *b[1]), (HW, *a[1])], m)
    for k in range(n):
        s = k * w; a, b, c = pair(s), pair(s + w - line), pair(s + w)
        q(a, b, 'trim'); q(b, c, 'dark' if k < n - 1 else 'trim')
        inner += [a[1], c[1]] if k == n - 1 else [a[1]]
    # ledge between the band and the wall behind it
    for a, b in zip(inner, inner[1:]):
        g.face([(HW, *a), (HW, *b), (HW - .3, *b), (HW - .3, *a)], 'trim')
    return inner


def roof_z(y):
    y = max(-59.0, min(59.0, y))
    for (a, za), (b, zb) in zip(ROOF, ROOF[1:]):
        if a <= y <= b:
            return za + (zb - za) * (y - a) / (b - a)
    return ROOF[-1][1]


def side_x(y):
    """Edge of the roof surface: a little inside the band, meeting the lip at both ends."""
    d = HD - abs(y)
    return HW - .02 - min(1.0, max(0.0, d - .6) / 4.0) * 2.1


def cladding(g, inner, sy):
    """Light sheeting between the ribbed band and the folded edge of the roof (+X side)."""
    ys = [p[0] for p in inner] + [y * sy for y, _ in ROOF if y * sy <= 0]
    def low(y):
        for a, b in zip(inner, inner[1:]):
            if a[0] <= y <= b[0] and b[0] > a[0]:
                return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0])
        return inner[-1][1]
    joints = {-47.6 + 5.6 * k for k in range(9)}
    folds = {v * sy for v, _ in ROOF if v * sy <= 0}
    keep = sorted({y for y in ys if y >= -59.0 and (y < -48 or y in folds)} | joints | {0.0})
    for a, b in zip(keep, keep[1:]):
        za, zb = low(a), low(b); ta, tb = roof_z(a * sy), roof_z(b * sy)
        P = lambda y, z, t: (HW - .3 + (side_x(y) - HW + .3) * t, y, z)
        joint = .09 if b in joints else 0
        m = b - joint
        zm, tm = low(m), roof_z(m * sy)
        g.face([P(a, za, 0), P(m, zm, 0), P(m, tm, 1), P(a, ta, 1)], 'white')
        if joint:
            g.face([P(m, zm, 0), P(b, zb, 0), P(b, tb, 1), P(m, tm, 1)], 'metal')


def roof(g, hi):
    x0, y0, x1, y1, zt = BLOCK
    rows = []
    for (a, za), (b, zb) in zip(ROOF, ROOF[1:]):
        rows.append((a, za, b, zb))
    gut = {-55, -45, -19, 45, 55}
    for a, za, b, zb in rows:
        a2, b2 = (a + .13 if a in gut else a), (b - .13 if b in gut else b)
        z = lambda y: za + (zb - za) * (y - a) / (b - a)
        def quad(p, q, m):
            if y0 <= (p + q) / 2 <= y1:                                      # the raised hall stands here
                for s in (-1, 1):
                    xa, xb = sorted((s * 30.5, s * side_x(p))); xc, xd = sorted((s * 30.5, s * side_x(q)))
                    g.face([(xa, p, z(p)), (xb, p, z(p)), (xd, q, z(q)), (xc, q, z(q))], m)
            else:
                g.face([(-side_x(p), p, z(p)), (side_x(p), p, z(p)), (side_x(q), q, z(q)), (-side_x(q), q, z(q))], m)
        cuts = sorted({a2, b2} | {y for y in (y0, y1) if a2 < y < b2})
        for p, q in zip(cuts, cuts[1:]):
            quad(p, q, 'roof')
        if a2 > a: quad(a, a2, 'dark')
        if b2 < b: quad(b2, b, 'dark')
    # low brick firebreak across the folds
    ys = [-55, -50, -45, -37, -29.5, -24, -19, -14]
    for a, b in zip(ys, ys[1:]):
        za, zb = roof_z(a), roof_z(b); x = -3.9
        g.face([(x + .2, a, za), (x + .2, b, zb), (x + .2, b, zb + .35), (x + .2, a, za + .35)], 'stone')
        g.face([(x - .2, b, zb), (x - .2, a, za), (x - .2, a, za + .35), (x - .2, b, zb + .35)], 'stone')
        g.face([(x - .2, a, za + .35), (x + .2, a, za + .35), (x + .2, b, zb + .35), (x - .2, b, zb + .35)], 'stone')
    n = 8 if hi else 6
    for x, y in ((-40, -50.6), (-20.3, -50.7), (-2.7, -52.3), (15.3, -50.1), (38.5, -49.1), (-34.9, -23.3), (-15.6, -21.9), (3.4, -19.5), (22.5, -21.5), (36.5, -8), (36.5, 14), (36.5, 38), (-36.5, 6), (-36.5, 30)):
        z = roof_z(y) - .1
        g.revolve([(.55, z), (.55, z + .35), (.95, z + .38), (.95, z + .62)], n, 'stone', x, y, cap1='stone')
    # raised hall
    t, floor = .3, zt - .8
    g.box(x0, y0, 19.0, x1, y1, zt, 'white', faces='nsew')
    g.face([(x0, y0, zt), (x1, y0, zt), (x1 - t, y0 + t, zt), (x0 + t, y0 + t, zt)], 'white'); g.face([(x1, y0, zt), (x1, y1, zt), (x1 - t, y1 - t, zt), (x1 - t, y0 + t, zt)], 'white')
    g.face([(x1, y1, zt), (x0, y1, zt), (x0 + t, y1 - t, zt), (x1 - t, y1 - t, zt)], 'white'); g.face([(x0, y1, zt), (x0, y0, zt), (x0 + t, y0 + t, zt), (x0 + t, y1 - t, zt)], 'white')
    a, b, c, d = x0 + t, y0 + t, x1 - t, y1 - t
    g.face([(a, b, floor), (c, b, floor), (c, b, zt), (a, b, zt)][::-1], 'white'); g.face([(c, b, floor), (c, d, floor), (c, d, zt), (c, b, zt)][::-1], 'white')
    g.face([(c, d, floor), (a, d, floor), (a, d, zt), (c, d, zt)][::-1], 'white'); g.face([(a, d, floor), (a, b, floor), (a, b, zt), (a, d, zt)][::-1], 'white')
    g.face([(a, b, floor), (c, b, floor), (c, d, floor), (a, d, floor)], 'roof')
    for k in range(1, 5):                                                    # joints of the parapet
        x = x0 + (x1 - x0) * k / 5
        g.box(x - .06, y0 - .04, 20.4, x + .06, y0, zt, 'metal', faces='sew')
    for x, y in ((-.5, -5), (.5, 10), (20.4, -4.4), (21.6, 10.4)):           # louvred ventilation houses
        g.box(x - 1.5, y - 1.5, floor, x + 1.5, y + 1.5, floor + 1.9, 'metal', faces='nsew')
        r = lambda h, k: [(x - k, y - k, h), (x + k, y - k, h), (x + k, y + k, h), (x - k, y + k, h)]
        g.loft([r(floor + 1.9, 1.5), r(floor + 1.95, 2.1), r(floor + 2.1, 2.1), r(floor + 3.0, .25)], ['metal', 'roof', 'roof'], None, 'roof')
    for x in (0, 21):
        g.box(x - .45, -2.9, floor, x + .45, 8.4, floor + .7, 'door', faces='ewt')
    for y in (-7.7, -3.3, 1.2, 5.6, 10):
        g.box(-28.6, y - 1.2, floor, -26.6, y + 1.2, floor + .55, 'glass', faces='nsewt')


def wall_glass(g, hi, along, n, rows, lit, z0, z1):
    """Curtain wall: `along(u, z, e)` maps metres along the wall, height and depth to a point; rows = (z0, z1, share of lit panes)."""
    L, P = along; w = L / n; b = .045
    q = lambda u0, u1, a, c, m, e=0.0, uv=None: g.face([P(u0, a, e), P(u1, a, e), P(u1, c, e), P(u0, c, e)], m, uv)
    e = -.05 if hi else 0.0
    z = z0
    for a, c, p in rows:
        q(0, L, z, a + b, 'frame')
        lights = [g.rnd.random() for _ in range(n)]
        for k in range(n):
            u0, u1 = k * w, (k + 1) * w; r = lights[k]
            m = 'window_lit' if g.rnd.random() < p * lit else 'glass'
            q(u0 + b, u1 - b, a + b, c - b, m, e, [(r, (a + c) / 2 / 14)] * 4)
            q(u0, u0 + b, a + b, c - b, 'frame'); q(u1 - b, u1, a + b, c - b, 'frame')
        z = c - b
    q(0, L, z, z1, 'frame')


def line(x0, y0, x1, y1):
    """Wall frame for wall_glass: outside is on the right hand when walking from the first point to the second."""
    L = math.dist((x0, y0), (x1, y1)); dx, dy = (x1 - x0) / L, (y1 - y0) / L
    return L, lambda u, z, e=0.0: (x0 + dx * u + dy * e, y0 + dy * u - dx * e, z)


def hall(g, hi):
    z = GZ
    up = [(z[0], z[1], 0), (z[1], z[2], .95), (z[2], z[3], 0), (z[3], z[4], .95), (z[4], z[5], .9)]
    side_to = -30.3
    # upper box: front and the glazed parts of both sides
    wall_glass(g, hi, line(-GX, -GY, GX, -GY), 38, up, 1, z[0] - .04, z[5] + .04)
    wall_glass(g, hi, line(GX, -GY, GX, side_to), 9, up, 1, z[0] - .04, z[5] + .04)
    wall_glass(g, hi, line(-GX, side_to, -GX, -GY), 9, up, 1, z[0] - .04, z[5] + .04)
    x, y = GX, GY
    top = z[5] + .04
    # strip under the ceiling, set back
    i = .55
    pts = [(-x, side_to), (-x, -y), (x, -y), (x, side_to)]; ins = [(-x + i, side_to), (-x + i, -y + i), (x - i, -y + i), (x - i, side_to)]
    g.loft([[(*p, top) for p in pts], [(*p, top) for p in ins], [(*p, Z_SOF + .06) for p in ins]], ['frame', 'glass'], closed=False)
    # underside of the box with a white edge
    g.loft([[(*p, z[0] - .42) for p in ((-LX, side_to), (-LX, -LY), (LX, -LY), (LX, side_to))], [(*p, z[0] - .22) for p in pts], [(*p, z[0] - .04) for p in pts]], ['base', 'white'], closed=False)
    # lower storey: glass between stone piers
    lo = [(Z_POD, z[0] - .42, .85)]
    wall_glass(g, hi, line(-LX, -LY, LX, -LY), 36, lo, 1, Z_POD, z[0] - .42)
    for s in (1, -1):
        a = (LX, -LY, LX, side_to) if s > 0 else (-LX, side_to, -LX, -LY)
        wall_glass(g, hi, line(*a), 8, lo, 1, Z_POD, z[0] - .42)
        for k in range(4):
            y0 = -46.6 + 5.85 * k if k else -47.05
            g.box(*sorted((s * (LX - .1), s * (LX + .55)))[:1], y0, Z_POD, *sorted((s * (LX - .1), s * (LX + .55)))[1:], y0 + 1.05, z[0] - .42, 'wall', faces='nsew')
        x0, x1 = sorted((s * (LX - .75), s * (LX + .05)))
        g.box(x0, -LY - .12, Z_POD, x1, -LY + .1, z[0] - .42, 'wall', faces='sew')
    # white double doors
    for x0 in (-16.39, -10.18, -4.23, 1.95, 8.06, 14.23):
        y0, w, h, t = -LY - .09, 2.05, 1.78, .13
        for a, b, c, d in ((x0, x0 + t, 0, h), (x0 + w - t, x0 + w, 0, h), (x0 + w / 2 - .11, x0 + w / 2 + .11, 0, h), (x0, x0 + w, h, h + .16)):
            g.box(a, y0, Z_POD + c, b, y0 + .09, Z_POD + d, 'white', faces='sew' + ('t' if c else ''))
    # side walls behind the side columns, then the rear
    for s in (1, -1):
        with g.at(sx=s):
            q = lambda y0, y1, a, b, m, xx=GX: g.face([(xx, y0, a), (xx, y1, a), (xx, y1, b), (xx, y0, b)], m)
            q(side_to, -19.4, z[0] - .42, Z_SOF, 'glass'); g.face([(GX, side_to, z[0] - .42), (GX, -19.4, z[0] - .42), (LX, -19.4, z[0] - .42), (LX, side_to, z[0] - .42)][::-1], 'base')
            q(side_to, -19.4, Z_POD, z[0] - .42, 'wall', LX)
            g.face([(GX, side_to, z[0] - .42), (GX, side_to, Z_SOF), (GX - .55, side_to, Z_SOF), (GX - .55, side_to, z[0] - .42)], 'frame')
            g.box(GX, -30.4, 5.2, GX + .85, -22.3, 9.9, 'wall')              # stone tablet hanging on the glass
            q(-15.2, -8.0, SKIRT, Z_SOF, 'white')
            wall_glass(g, hi, line(GX, -8.0, GX, 14.0), 11, [(Z_POD, z[0], .8), (z[0], z[2], .8), (z[2], z[3], 0), (z[3], z[5], .7)], 1, Z_POD, Z_SOF)
            q(-8.0, 14.0, SKIRT, Z_POD, 'stone')
            g.box(GX, -1.5, 5.6, GX + 4.6, 8.5, 6.0, 'white')                # canopy of the side entrance
            for y in (-1.1, 7.7):
                g.box(GX + 4.0, y, SKIRT, GX + 4.4, y + .4, 5.6, 'white', faces='nsew')
            g.facade((GX, 14.0), (GX, 47.0), SKIRT, Z_SOF, [(1.2 + k * 3.1, 3.9 + k * 3.1) for k in range(10)], [(3.6, 5.2), (8.6, 11.2)], 'white', .3, .45, 'base', 0, 14)
            g.face([(GX, -19.4, Z_POD), (GX, -15.2, Z_POD), (GX, -15.2, Z_SOF), (GX, -19.4, Z_SOF)], 'wall')
    g.facade((GX, 47.0), (-GX, 47.0), SKIRT, Z_SOF, [(2.0 + k * 4.08, 4.9 + k * 4.08) for k in range(18)], [(.4, 3.1), (5.4, 7.2), (9.4, 11.4)], 'white', .3, .35, 'base', 0, 14)


def column(g, x0, x1, y0, y1, out, hi, front=True):
    """Stone pier with a recessed panel on its faces and a flat flaring head. out = (left, right) overhang of the head."""
    zs, zc, c = 12.3, 13.0, .22
    ring = lambda a, b, k0, k1, m, z: [(a + m, b, z), (k0 - m, b, z), (k0, b + m, z), (k0, k1, z), (a, k1, z), (a, b + m, z)]
    base = ring(x0, y0, x1, y1, c, Z_POD - .02)
    # panels: front, right, left
    pts = [(p[0], p[1]) for p in base]
    g.loft([[(*p, Z_POD - .02) for p in pts], [(*p, zs) for p in pts]], [['', 'wall', '', None, '', 'wall']] if False else [[None, 'wall', None, None, None, 'wall']])
    for a, b in ((pts[0], pts[1]), (pts[2], pts[3]), (pts[4], pts[5])):
        L = math.dist(a, b); dx, dy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        P = lambda u, z, e=0.0: (a[0] + dx * u - dy * e, a[1] + dy * u + dx * e, z)
        m, za, zb, e = min(.42, L * .22), Z_POD + .5, zs - .45, .10
        o = [(0, Z_POD - .02), (L, Z_POD - .02), (L, zs), (0, zs)]; i = [(m, za), (L - m, za), (L - m, zb), (m, zb)]
        for k in range(4):
            j = (k + 1) % 4
            g.face([P(*o[k]), P(*o[j]), P(*i[j]), P(*i[k])], 'wall'); g.face([P(*i[k]), P(*i[j]), P(*i[j], e), P(*i[k], e)], 'wall')
        if hi:                                                               # courses of the stone facing
            n = 17; h = (zb - za) / n
            for k in range(n):
                g.face([P(m, za + k * h, e), P(L - m, za + k * h, e), P(L - m, za + (k + 1) * h - .035, e), P(m, za + (k + 1) * h - .035, e)], 'wall')
                g.face([P(m, za + (k + 1) * h - .035, e), P(L - m, za + (k + 1) * h - .035, e), P(L - m, za + (k + 1) * h, e), P(m, za + (k + 1) * h, e)], 'base')
        else:
            g.face([P(*i[0], e), P(*i[1], e), P(*i[2], e), P(*i[3], e)], 'wall')
    # head
    l, r = out; f = 1.2
    q0 = [(x0, y0, zs), (x1, y0, zs), (x1, y1, zs), (x0, y1, zs)]
    head = lambda z, k=0.0: [(x0 - l - k, y0 - f - k, z), (x1 + r + k, y0 - f - k, z), (x1 + r + k, y1, z), (x0 - l - k, y1, z)]
    g.loft([q0, head(zc - .22), head(zc)], ['wall', 'wall'], None, 'wall')


def columns(g, hi):
    y0, y1 = -50.36, -GY + .02
    for s in (1, -1):
        with g.at(sx=s):
            column(g, 28.0, 30.78, y0, y1, (.70, 1.28), hi)
            column(g, 23.8, 26.52, y0, y1, (1.28, .70), hi)
            g.box(24.4, -50.2, 13.0, 30.2, -47.9, Z_SOF + .04, 'glass', faces='sew')
            # between the two: beams and dark slots
            for a, b, m, y in ((Z_POD, 5.03, 'glass', -48.9), (5.03, 5.65, 'wall', -50.0), (5.65, 8.5, 'glass', -48.9), (8.5, 9.3, 'wall', -50.0), (9.3, 13.0, 'glass', -48.9)):
                g.box(26.52, y, a, 28.0, y1, b, m, faces='s' if m == 'glass' else 'stb')
            # wide round-nosed pier in the middle of the side
            n = 10 if hi else 7
            nose = lambda r, x1, a, b, z: [(GX - .02, a, z)] + [(x1 - r + r * math.sin(t), a + r - r * math.cos(t), z) for t in [math.pi / 2 * k / (n - 1) for k in range(n)]] + [(x1 - r + r * math.cos(t), b - r + r * math.sin(t), z) for t in [math.pi / 2 * k / (n - 1) for k in range(n)]] + [(GX - .02, b, z)]
            g.loft([nose(1.5, 41.4, -19.4, -15.2, SKIRT), nose(1.5, 41.4, -19.4, -15.2, 12.2)], 'wall', closed=False)
            g.loft([nose(1.5, 41.4, -19.4, -15.2, 12.2), nose(.5, 42.6, -20.7, -13.9, 12.8), nose(.5, 42.6, -20.7, -13.9, 13.0)], 'wall', None, 'wall', closed=False)
            g.box(GX - .4, -18.6, 13.0, 40.6, -16.0, Z_SOF + .04, 'dark', faces='nse')
    g.box(24.42, y0 - .06, 5.9, 25.42, y0 + .02, 6.75, 'gold', faces='sewtb')                       # plaque on the right-hand pier


def railing(g, x0, y0, x1, y1, z, hi, step=1.25):
    """Low granite parapet with square openings along a straight line."""
    L = math.dist((x0, y0), (x1, y1)); n = max(1, round(L / (step if hi else step * 2))); dx, dy = (x1 - x0) / L, (y1 - y0) / L; t = .19
    R = lambda u, e, h: (x0 + dx * u - dy * e, y0 + dy * u + dx * e, h)
    def bar(u0, u1, a, b, w, ends=True):
        c = [(u0, -w), (u1, -w), (u1, w), (u0, w)]
        for k in range(4):
            j = (k + 1) % 4
            if ends or k in (0, 2):
                g.face([R(*c[k], a), R(*c[j], a), R(*c[j], b), R(*c[k], b)], 'stone')
        g.face([R(*p, b) for p in c], 'stone')
        g.face([R(*p, a) for p in c][::-1], 'stone')
    bar(-t, L + t, z + .42, z + .62, t)
    for k in range(n + 1):
        u = L * k / n; w = .26 if hi else .34
        for a, b in (((u - w / 2, -t + .03), (u + w / 2, -t + .03)), ((u + w / 2, t - .03), (u - w / 2, t - .03)), ((u + w / 2, -t + .03), (u + w / 2, t - .03)), ((u - w / 2, t - .03), (u - w / 2, -t + .03))):
            g.face([R(*a, z - .02), R(*b, z - .02), R(*b, z + .42), R(*a, z + .42)], 'stone')


def podium(g, hi):
    X, Y0, Y1 = 47.0, -58.5, 53.0; z = Z_POD
    top = lambda x0, y0, x1, y1, m='base': g.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], m)
    px, py = (21.6, 33.9), (-57.4, -51.7)                                    # light wells at the feet of the paired piers
    top(-X, py[1], X, -LY + 1)
    for a, b in ((-X, -px[1]), (-px[0], px[0]), (px[1], X)):
        top(a, py[0], b, py[1])
    top(-X, Y0, X, py[0])
    for s in (-1, 1):
        a, b = sorted((s * px[0], s * px[1]))
        g.face([(a, py[0], .6), (b, py[0], .6), (b, py[1], .6), (a, py[1], .6)], 'dark')
        for p, q in (((a, py[0]), (b, py[0])), ((b, py[0]), (b, py[1])), ((b, py[1]), (a, py[1])), ((a, py[1]), (a, py[0]))):
            g.face([(*p, .6), (*q, .6), (*q, z), (*p, z)][::-1], 'stone')
            railing(g, *p, *q, z, hi)
        with g.at(sx=s):
            top(LX - .5, -LY + 1, X, Y1)
            g.face([(X, Y0, SKIRT), (X, Y1, SKIRT), (X, Y1, z), (X, Y0, z)], 'stone')
            railing(g, X - .25, Y0 + .3, X - .25, Y1 - 6, z, hi, 1.6)
            g.face([(X, Y1, SKIRT), (LX, Y1, SKIRT), (LX, Y1, z), (X, Y1, z)], 'stone')
    top(-LX, 47, LX, Y1); g.face([(LX, Y1, SKIRT), (-LX, Y1, SKIRT), (-LX, Y1, z), (LX, Y1, z)], 'stone')
    # front stairs; wide benches of granite stand in them before the paired piers
    n = 17 if hi else 9; run = 8.6; h, d = z / n, run / (n - 1)
    spans = [(-43.0, -34.2), (-21.3, 21.3), (34.2, 43.0)]
    for x0, x1 in spans:
        for k in range(n):
            y = Y0 - run + k * d
            g.face([(x0, y, k * h if k else SKIRT), (x1, y, k * h if k else SKIRT), (x1, y, (k + 1) * h), (x0, y, (k + 1) * h)], 'stone')
            if k < n - 1:
                g.face([(x0, y, (k + 1) * h), (x1, y, (k + 1) * h), (x1, y + d, (k + 1) * h), (x0, y + d, (k + 1) * h)], 'stone')
    m = 5; H, D = z / m, (run + .5) / m
    for s in (-1, 1):
        a, b = sorted((s * 21.3, s * 34.2))
        for k in range(m):
            y = Y0 - run - .5 + k * D; y2 = Y0 if k == m - 1 else y + D
            g.box(a, y, SKIRT if k == 0 else k * H, b, Y0, (k + 1) * H, 'stone', faces='sew')
            if k < m - 1:
                g.face([(a, y, (k + 1) * H), (b, y, (k + 1) * H), (b, y2, (k + 1) * H), (a, y2, (k + 1) * H)], 'stone')
            if 0 < k < m - 1:                                                # wooden seats
                c = (a + b) / 2
                for u, v in ((a + .8, c - .7), (c + .7, b - .8)):
                    g.box(u, y + .06, (k + 1) * H, v, y + .72, (k + 1) * H + .1, 'door', faces='sewt')
        with g.at(sx=s):                                                     # cheeks of the stairs
            c0, c1 = 43.0, 44.2
            lo, up = (Y0 - run - .8, .35), (Y0 - .2, z + .45)
            for x, f in ((c0, -1), (c1, 1)):
                q = [(x, lo[0], SKIRT), (x, Y0 + 1.4, SKIRT), (x, Y0 + 1.4, up[1]), (x, *up), (x, *lo)]
                g.face(q if f > 0 else q[::-1], 'stone')
            g.face([(c0, *lo), (c1, *lo), (c1, *up), (c0, *up)], 'stone'); g.face([(c0, *up), (c1, *up), (c1, Y0 + 1.4, up[1]), (c0, Y0 + 1.4, up[1])], 'stone')
            g.face([(c0, lo[0], SKIRT), (c1, lo[0], SKIRT), (c1, *lo), (c0, *lo)], 'stone'); g.face([(c1, Y0 + 1.4, z), (c0, Y0 + 1.4, z), (c0, Y0 + 1.4, up[1]), (c1, Y0 + 1.4, up[1])], 'stone')
            g.face([(c1, Y0, SKIRT), (X, Y0, SKIRT), (X, Y0, z), (c1, Y0, z)], 'stone')


def build(hi=False):
    g = Geo(70)
    for rot, mat in ((0, True), (180, False)):
        with g.at(rot=rot):
            visor(g, hi, mat); soffit(g, hi)
    for sx in (1, -1):
        for sy in (1, -1):
            with g.at(sx=sx, sy=sy):
                inner = band(g, hi)
                cladding(g, inner, sy)
    roof(g, hi)
    hall(g, hi)
    columns(g, hi)
    podium(g, hi)
    return g
