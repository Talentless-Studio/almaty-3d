"""Almaty-2 railway station (1939, A. Galkin and M. Kudryavtsev; the marble facing is from 1977) with the monument to Abylai Khan (2000) on its square.

Front (-Y) = south, the square and Abylai Khan avenue; +Y = the tracks. x is counted from the axis of the portal.
Plan and heights measured on six photos and an aerial tile solved together (see SOURCES.md). The building is written in the measured
frame: z = 0 is the pavement at the portal, W the wall of the wings, P the axis of the portal columns; `build` moves it onto the map.
"""
import math
from kit import Geo, TAU

ID = 'almaty2_station'
META = dict(name_kk='Алматы-2 теміржол вокзалы', name_ru='Вокзал Алматы-2', name_en='Almaty-2 railway station',
            lat=43.2737662, lon=76.9390778, rotation_deg=4.6, height_m=16.5,
            osm_ids=[f'way/{i}' for i in (142743485, 1383257686, 1383257687, 1383257688, 1383257689, 1383257690, 1248266563)])
COLOURS = {
    'wall': '#cac6be', 'wall2': '#b3b3b2', 'white': '#d8d3c9', 'stone': '#8f9396', 'trim': '#c6c0b4', 'base': '#76766a', 'concrete': '#89887a',
    'gold': ('#80602f', .45, .48, None, 0), 'soffit': ('#4b3a22', .35, .60, None, 0), 'dark': ('#2a2b2e', .1, .55, None, 0), 'frame': ('#d8d2c2', 0, .60, None, 0),
    'glass': '#2b363e', 'window_lit': ('#303c45', .1, .22, '#ffc873', 1.5), 'door': '#4b2c1d', 'blue': ('#1b73b9', 0, .50, '#2c8be0', .55), 'metal': ('#8c9298', .4, .50, None, 0),
    'roof': ('#8f9190', .2, .60, None, 0), 'red': ('#74403a', .1, .65, None, 0), 'led': ('#39309a', 0, .40, '#8f86ff', 1.3),
    'crown': '#a28a78', 'crown_dim': '#6f5f56', 'green': ('#33393c', .55, .50, None, 0), 'ground': ('#8b857b', 0, 1, None, 0)}
SMOOTH = 35.5
HAS_HI = False
TERRAIN = True                                           # the sheet stands on the ground of the map: the square rises by 2 m towards the monument
SHOTS = {
    'front': dict(az=0, el=0, z=2.3, target=(0, -15, 8.6), dist=46, lens=33, shift=True, size=(1240, 800)),
    'side': dict(az=-38, el=0, z=2.2, target=(-24, -13, 7.6), dist=44, lens=28, shift=True, size=(1240, 800)),
    'quarter': dict(az=30, el=20, target=(20, -24, 2), dist=196, lens=38, size=(1240, 800)),
    'top': dict(az=0, el=89.9, size=(1100, 800)),
    'night': dict(az=-22, el=0, z=2.6, target=(0, -15, 8.2), dist=52, lens=30, shift=True, night=True, size=(1240, 800)),
    'close': dict(az=0, el=0, z=2.1, target=(0, -14, 5.7), dist=17, lens=22, shift=True, size=(1000, 800)),
    'statue': dict(az=8, el=0, z=3.9, target=(1.1, -89.5, 9.4), dist=25, lens=34, shift=True, size=(800, 1000)),
    'wing': dict(az=28, el=0, z=2.0, target=(30, -12, 6.4), dist=26, lens=22, shift=True, size=(1240, 800)),
    'bay': dict(az=24, el=0, z=2.0, target=(58, -15, 5.2), dist=26, lens=26, shift=True, size=(1240, 800)),
    'tracks': dict(az=160, el=0, z=2.0, target=(0, 14, 8), dist=60, lens=26, shift=True, size=(1240, 800)),
}

W, P = -10.6, -13.95                                     # wall of the wings; axis of the portal columns (y)
E, S, R = P - .47, P - .95, -9.8                         # face of the entablature, front of the socle, wall of the recess
V = P + .25                                              # wall behind the portal columns
FOOT = -2.4                                              # all walls end 2 m under the ground
MARBLE, GREY, ROUGH = ('wall', 'wall', 'white', 'wall2', 'wall'), ('wall2', 'wall2', 'wall', 'stone'), ('base', 'concrete', 'base')


# -- small parts, all in a frame where the wall runs along +x and looks to -y ----------------------------------------------
def quad(g, x0, z0, x1, z1, m, y=0.0, uv=None):
    g.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], m, uv)


def stones(g, x0, x1, z0, z1, L, H, y=0.0, holes=(), mats=MARBLE, gap=.025, back='wall2', wide=(0, 0)):
    """Facing with real openings: courses of slabs of uneven length and tone with open joints between them. holes = [(x0, x1, z0, z1)]; back = None: a wall stands behind it;
    wide = how far the layer behind the joints goes past the ends: in inner corners the lit windows would shine through the joints otherwise."""
    r, e = g.rnd, gap / 2; lv = sorted({z0, z1} | {v for h in holes for v in h[2:] if z0 < v < z1})
    for a, b in zip(lv, lv[1:]):
        m = (a + b) / 2; cut = [x0] + [v for h in sorted(holes) if h[2] < m < h[3] for v in h[:2]] + [x1]; n = max(1, round((b - a) / H)); t = (b - a) / n
        for p, q in zip(cut[::2], cut[1::2]):
            if q - p < .02:
                continue
            k = max(1, round((q - p) / L)); w = (q - p) / k
            if n * k > 1 and back:
                quad(g, p - wide[0] * (p == x0), a, q + wide[1] * (q == x1), b, back, y + .04)
            for j in range(n):
                s = .5 if j % 2 and k > 1 else 0; c = [p] + [p + (i + s + r.uniform(-.2, .2)) * w for i in range(0 if s else 1, k)] + [q]
                for i, (u, v) in enumerate(zip(c, c[1:])):
                    quad(g, u + (e if i else 0), a + j * t + (e if j else 0), v - (e if i < len(c) - 2 else 0), a + (j + 1) * t - (e if j < n - 1 else 0), r.choice(mats), y)


def rock(g, x0, x1, n, z0=0.0, z1=.98, y=0.0, rows=4, d=.055):
    """Rock-faced granite: every block bulges out to a point of its own."""
    r, t, w = g.rnd, (z1 - z0) / rows, (x1 - x0) / n; quad(g, x0, z0, x1, z1, 'stone', y + .02)
    for j in range(rows):
        s = .5 if j % 2 else 0; c = [x0] + [x0 + (i + s + r.uniform(-.12, .12)) * w for i in range(0 if s else 1, n)] + [x1]
        for a, b in zip(c, c[1:]):
            q = [(a + .015, y, z0 + j * t + .012), (b - .015, y, z0 + j * t + .012), (b - .015, y, z0 + (j + 1) * t - .012), (a + .015, y, z0 + (j + 1) * t - .012)]
            m = (a + (b - a) * r.uniform(.35, .65), y - d * r.uniform(.7, 1.2), z0 + (j + r.uniform(.4, .65)) * t); k = r.choice(ROUGH)
            for i in range(4):
                g.face([q[i], q[(i + 1) % 4], m], k)


def strip(g, a, ya, b, yb, m):
    """Skin between two outlines that run from the left foot over the top to the right foot (a outside or in front); m may change from piece to piece."""
    for i in range(len(a) - 1):
        g.face([(a[i][0], ya, a[i][1]), (b[i][0], yb, b[i][1]), (b[i + 1][0], yb, b[i + 1][1]), (a[i + 1][0], ya, a[i + 1][1])], m if isinstance(m, str) else m[i % len(m)])


def openoff(line, d):
    """Offset of an open polyline to its right-hand (outer) side."""
    out = []
    for i, p in enumerate(line):
        n = []
        for q, r in ((line[i - 1] if i else None, p), (p, line[i + 1] if i < len(line) - 1 else None)):
            if q and r:
                L = math.dist(q, r); n.append(((r[1] - q[1]) / L, -(r[0] - q[0]) / L))
        m = n[0] if len(n) == 1 else (n[0][0] + n[1][0], n[0][1] + n[1][1])
        k = 1 if len(n) == 1 else 1 / max(.35, m[0] * n[0][0] + m[1] * n[0][1])
        out.append((p[0] + m[0] * d * k, p[1] + m[1] * d * k))
    return out


def sweep(g, path, section, mats):
    """Moulding along a plan path (outside on the right hand); section = [(out, z)]."""
    g.loft([[(*p, z) for p in openoff(path, o)] for o, z in section], mats, closed=False)


def stop(g, x, y, section, m, f=1):
    """End of a moulding that runs along y and stands out to +x; it looks to +y (f = 1) or to -y."""
    g.face([(x + o, y, z) for o, z in section][::-f], m)


def bar(g, pts, w, y, m):
    """Flat line of width w along points in the plane of the wall."""
    a, b = openoff(pts, w / 2), openoff(pts, -w / 2)
    for i in range(len(pts) - 1):
        g.face([(x, y, z) for x, z in (a[i], a[i + 1], b[i + 1], b[i])], m)


def ring4(g, x0, x1, z0, z1, w, y, m):
    """Flat frame round an opening."""
    o, i = [(x0 - w, z0 - w), (x1 + w, z0 - w), (x1 + w, z1 + w), (x0 - w, z1 + w)], [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    for k in range(4):
        n = (k + 1) % 4; g.face([(x, y, z) for x, z in (o[k], o[n], i[n], i[k])], m)


def win(g, x0, x1, z0, z1, y, d=.24, bars=(), mid=True, lit=.5, t=.07):
    """Window in an opening of the wall: jambs, sill, glass, cream frame; bars = transoms, mid = post between the two leaves under the lowest of them."""
    o = [(x0, z0), (x0, z1), (x1, z1), (x1, z0)]; strip(g, o, y, o, y + d, 'wall2'); g.face([(x0, y, z0), (x1, y, z0), (x1, y + d, z0), (x0, y + d, z0)], 'white')
    r, e, m = g.rnd.random(), y + d - .035, (x0 + x1) / 2; quad(g, x0, z0, x1, z1, 'window_lit' if g.rnd.random() < lit else 'glass', y + d, [(r, .4)] * 4)
    for a, b, c, f in [] if not t else [(x0, z0, x0 + t, z1), (x1 - t, z0, x1, z1), (x0 + t, z0, x1 - t, z0 + t), (x0 + t, z1 - t, x1 - t, z1)] + [(x0 + t, z - t / 2, x1 - t, z + t / 2) for z in bars]:
        quad(g, a, b, c, f, 'frame', e)
    if mid:
        quad(g, m - t * .7, z0 + t, m + t * .7, (min(bars) - t / 2) if bars else z1 - t, 'frame', e)


def flat(g, x0, x1, z0, z1, y, bar_=None, lit=.4, m='frame'):
    """Plain window of the back: glass just in front of the wall and a bar."""
    r = g.rnd.random(); quad(g, x0, z0, x1, z1, 'window_lit' if g.rnd.random() < lit else 'glass', y - .03, [(r, .4)] * 4)
    if bar_:
        quad(g, x0, bar_ - .05, x1, bar_ + .05, m, y - .06)


def arc(r, a0, a1, n):
    return [(r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def dentils(g, x0, x1, n, y, z0, z1, d, w, sides=True, bottom=False):
    for i in range(n):
        x = x0 + (x1 - x0) * (i + .5) / n; a, b = x - w / 2, x + w / 2
        quad(g, a, z0, b, z1, 'white', y - d)
        if sides:
            g.face([(a, y, z0), (a, y - d, z0), (a, y - d, z1), (a, y, z1)], 'white'); g.face([(b, y - d, z0), (b, y, z0), (b, y, z1), (b, y - d, z1)], 'white')
        if bottom:
            g.face([(a, y, z0), (b, y, z0), (b, y - d, z0), (a, y - d, z0)], 'trim')


# -- portal ------------------------------------------------------------------------------------------------------------------
def column(g, x):
    """Faceted three-quarter column: striped foot of black and white marble, bronze Corinthian capital."""
    with g.at(x, P):
        A = [math.radians(-212 + 244 / 7 * i) for i in range(8)]; ring = lambda r, z: [(r * math.cos(a), r * math.sin(a), z) for a in A]
        g.loft([ring(r, z) for r, z in ((.70, 1.02), (.70, 1.16), (.61, 1.28), (.61, 1.35), (.55, 1.46), (.55, 1.54))], ['dark', 'white', 'dark', 'white', 'dark'], closed=False)
        for a, b in ((1.54, 5.2), (5.2, 8.70)):
            f = lambda z: .535 - .055 * (z - 1.54) / 7.2
            g.loft([ring(f(a), a), ring(f(b), b)], [[g.rnd.choice(('white', 'white', 'wall')) for _ in A]], closed=False)
        g.loft([ring(r, z) for r, z in ((.505, 8.70), (.505, 8.80), (.45, 8.82), (.56, 9.78))], ['dark', 'gold', 'gold'], closed=False)
        T = lambda a, r, z: (r * math.cos(a), r * math.sin(a), z)
        for a0, n, z0, z1, r0, w, o in ((-180, 5, 8.80, 9.17, .47, .30, .13), (-157.5, 4, 9.10, 9.50, .50, .30, .14)):                 # two rows of leaves that bend outwards
            for i in range(n):
                a = math.radians(a0 + 45 * i); L, R_ = a - w, a + w
                g.face([T(L * 1, r0, z0), T(R_, r0, z0), T(R_, r0 + .05, z1 - .10), T(L, r0 + .05, z1 - .10)], 'gold'); g.face([T(L, r0 + .05, z1 - .10), T(R_, r0 + .05, z1 - .10), T(a, r0 + o, z1)], 'gold')
        for s in (-1, 1):                                                    # volutes under the corners
            with g.at(s * .47, -.47, 9.64, rot=s * 45):
                c = [(.16 * math.cos(TAU * (k + .5) / 5), .16 * math.sin(TAU * (k + .5) / 5)) for k in range(5)]
                for k in range(5):
                    p, q = c[k], c[(k + 1) % 5]; g.face([(-.07, p[0], p[1]), (-.07, q[0], q[1]), (.07, q[0], q[1]), (.07, p[0], p[1])], 'gold')
                g.face([(-.07, *p) for p in c][::-1], 'gold'); g.face([(.07, *p) for p in c], 'gold')
        k = .60; o = [(-k, .30), (-k, -k), (0, -k + .10), (k, -k), (k, .30)]
        g.loft([[(u * .94, v * .94, 9.78) for u, v in o], [(*p, 9.93) for p in o]], 'gold', closed=False); g.face([(u * .94, v * .94, 9.78) for u, v in o][::-1], 'gold')


def pier(g):
    """Right pier of the portal: granite socle, four columns in pairs, two windows between them."""
    x0, x1 = 4.95, 13.27
    rock(g, x0, x1, 10, y=S); quad(g, x0, FOOT, x1, 0, 'base', S)
    with g.at(x0, 0, rot=-90):                                               # side towards the doors: local x = -world y
        rock(g, -R, -S, 5); quad(g, -R, FOOT, -S, 0, 'base')
    with g.at(x1, 0, rot=90):
        stones(g, S, W, 0, .98, 1.5, .49, mats=ROUGH, back='stone', wide=(0, .25)); quad(g, S, FOOT, W, 0, 'base')
    sweep(g, [(x0, R), (x0, S), (x1, S), (x1, W)], [(0, .98), (.05, .98), (.05, 1.05), (-.38, 1.05)], ['trim', 'white', 'trim'])
    g.cap([(x0 + .38, S + .38), (x1 - .38, S + .38), (x1 - .38, V), (x0 + .38, V)], 1.05, 'trim')
    for x in (5.83, 7.24, 10.94, 12.36):
        column(g, x)
    a, b, c, h = 7.75, 10.45, 9.09, .72; hi, lo = (c - h, c + h, 4.92, 7.18), (c - .69, c + .69, 1.12, 3.05)
    stones(g, a, b, 1.05, 8.70, .85, .52, V, [hi, lo], wide=(.25, .25)); stones(g, a, b, 8.81, 9.93, 1.4, .56, V, wide=(.25, .25))
    for p, q in ((5.2, a), (b, 12.91)):                                      # between and behind the coupled columns
        for z0, z1 in ((1.05, 3.4), (3.4, 6.1), (6.1, 8.70), (8.81, 9.93)):
            quad(g, p, z0, q, z1, g.rnd.choice(('wall2', 'wall', 'wall2')), V)
    quad(g, 5.2, 8.66, 12.91, 8.81, 'dark', V - .03)
    win(g, *hi, V, bars=(6.45,)); win(g, *lo, V, bars=(2.36,), lit=.7)
    ring4(g, *hi, .19, V - .05, 'white'); ring4(g, *[v + d for v, d in zip(hi, (-.19, .19, -.19, .19))], .10, V - .02, 'wall'); ring4(g, *lo, .13, V - .04, 'white')
    for p, q in ((6.3, 6.8), (a, b), (11.4, 11.9)):                          # string course under the upper window
        sweep(g, [(p, V), (q, V)], [(0, 3.92), (.10, 3.95), (.10, 4.02), (.20, 4.06), (.20, 4.33), (0, 4.36)], ['trim', 'trim', 'wall2', 'wall2', 'dark'])
    for x in (8.17, 10.01):                                                  # little half columns by the lower one
        A = [(x + .15 * math.cos(math.radians(-180 + 60 * i)), V + .15 * math.sin(math.radians(-180 + 60 * i))) for i in range(4)]
        g.loft([[(x + (u - x) * k, V + (v - V) * k, z) for u, v in A] for k, z in ((1.45, 1.05), (1.4, 1.20), (1.05, 1.36), (.95, 3.95))], ['dark', 'white', 'white'], closed=False)
    with g.at(5.2, 0, rot=-90):                                              # inner side of the pier
        stones(g, -R, -V, 1.05, 8.70, 1.9, .96, mats=GREY[:3], wide=(.3, 0)); quad(g, -R, 8.65, -V, 8.77, 'dark', -.03); quad(g, -R, 8.77, -V, 10.18, 'soffit')
    with g.at(12.91, 0, rot=90):
        stones(g, V, W, 1.05, 9.93, 1.7, 1.27, wide=(0, .3))


CORNICE = [(0, 11.28), (.06, 11.30), (.06, 11.50), (.32, 11.72), (.32, 11.92), (.90, 11.95), (.90, 12.09), (1.02, 12.12), (1.27, 12.25), (1.27, 12.29), (-.02, 12.42)]
CORN_M = ['trim', 'trim', 'trim', 'stone', 'trim', 'white', 'trim', 'trim', 'dark', 'roof']


def entablature(g, front=True):
    h = 12.91; path = [(-h, W), (-h, E), (h, E), (h, W)]
    for s in (-1, 1):                                                        # soffit over the columns
        g.face([(s * 5.2, E, 9.93), (s * 5.2, V, 9.93), (s * h, V, 9.93), (s * h, E, 9.93)][::s], 'trim') if front else None
    sweep(g, path, [(0, 9.93), (0, 10.22), (.05, 10.24), (.05, 10.50), (.09, 10.51), (.09, 10.57), (.13, 10.58), (.13, 10.78), (0, 10.81)],
          ['white', 'stone', 'wall', 'stone', 'stone', 'stone', 'white', 'stone'])
    stones(g, -h, h, 10.81, 11.28, 1.5, .235, E, mats=('wall2', 'stone', 'wall2', 'stone', 'wall')) if front else quad(g, -h, 10.81, h, 11.28, 'wall2', E)
    for s in (-1, 1):
        with g.at(s * h, 0, rot=90 * s):
            stones(g, *((E, W) if s > 0 else (-W, -E)), 10.81, 11.28, 1.9, .47, mats=GREY, wide=(0, .25)[::s])
            dentils(g, *((E - .3, W) if s > 0 else (-W, -E + .3)), 6, -.32, 11.74, 11.90, .30, .32, bottom=front)
    sweep(g, path, CORNICE, CORN_M); dentils(g, -h - .3, h + .3, 43 if front else 30, E - .32, 11.74, 11.90, .32, .30, bottom=front)


def attic(g):
    A = E + .18; h = 12.63; pil = [(12.02, h), (10.67, 11.26), (6.94, 7.56), (5.56, 6.18)]
    stones(g, -h - .2, h + .2, 12.38, 13.02, 1.5, .32, E, mats=GREY[:3] + ('wall',)); g.cap([(-h - .2, E), (h + .2, E), (h + .2, A), (-h - .2, A)], 13.02, 'white')
    stones(g, -5.06, 5.06, 13.36, 15.56, 1.25, .35, A + .05, mats=GREY); ring4(g, -5.0, 5.0, 13.42, 15.50, .30, A, 'white')
    for s in (-1, 1):
        with g.at(sx=s):
            for x in (11.64, 6.56):                                          # blocks under the statues, niches behind them
                g.box(x - .47, E - .27, 12.38, x + .47, E, 13.06, 'wall2', top='white', faces='sewt'); quad(g, x - .38, 13.02, x + .38, 16.0, 'wall2', A + .22)
                for u, f in ((-.38, 1), (.38, -1)):
                    g.face([(x + u, A, 13.02), (x + u, A + .22, 13.02), (x + u, A + .22, 16.0), (x + u, A, 16.0)][::f], 'stone')
            for a, b in pil:
                quad(g, a, 13.02, b, 15.72, g.rnd.choice(('white', 'wall')), A - .10); g.box(a - .05, A - .17, 13.02, b + .05, A - .10, 13.17, 'white', faces='set')
                for u, f in ((a, 1), (b, -1)):
                    if u < h: g.face([(u, A, 13.02), (u, A - .10, 13.02), (u, A - .10, 15.72), (u, A, 15.72)][::f], 'wall2')
            stones(g, 7.80, 10.43, 13.36, 15.56, 1.25, .35, A + .05, mats=GREY); ring4(g, 7.86, 10.37, 13.42, 15.50, .30, A, 'wall')
            quad(g, 5.30, 13.02, 5.56, 15.90, 'wall', A); quad(g, 0, 13.02, 5.30, 13.12, 'white', A); quad(g, 7.56, 13.02, 10.67, 13.12, 'white', A)
            with g.at(h, 0, rot=90):
                stones(g, A - .10, A + 2.2, 12.38, 15.72, 1.3, .84)
    sweep(g, [(-h, A + 2.2), (-h, A - .10), (h, A - .10), (h, A + 2.2)], [(0, 15.70), (.06, 15.72), (.10, 15.86), (.28, 16.02), (.28, 16.06), (-.24, 16.08), (-.24, 16.48), (-.20, 16.48), (-.20, 16.51), (-.62, 16.51), (-.62, 15.6)],
          ['trim', 'white', 'trim', 'dark', 'trim', 'wall', 'dark', 'dark', 'metal', 'trim'])
    g.face([(h, A + 2.2, 11.6), (-h, A + 2.2, 11.6), (-h, A + 2.2, 16.0), (h, A + 2.2, 16.0)], 'trim'); g.cap([(-h, A + .5), (h, A + .5), (h, A + 2.2), (-h, A + 2.2)], 16.0, 'roof')
    for s in (1, -1):
        with g.at(sx=s):
            stop(g, h, A + 2.2, [(.06, 15.72), (.28, 16.04), (-.22, 16.5), (-.62, 16.5), (-.62, 16.0)], 'trim')
    for s in (-1, 1):                                                        # white antennas at the ends of the sign
        g.box(s * 12.2 - .16, A + .5, 16.7, s * 12.2 + .16, A + .72, 18.9, 'white', faces='nsewtb'); g.tube((s * 12.0, A + .8, 16.0), (s * 12.0, A + .8, 19.0), .04, 4, 'metal')


def recess(g):
    """Deep opening between the piers: thermal window over two doors, a bronze relief under the ceiling."""
    zc, N = 4.43, 12; C = lambda r, n=N: [(-x, zc + z) for x, z in arc(r, 0, 180, n)]; lite = ('wall', 'white', 'wall2', 'wall', 'white')
    rows = [(4.96, R - .02), (4.96, R - .14), (4.56, R - .14), (4.50, R - .05), (4.22, R - .05), (4.16, R + .06), (3.92, R + .06), (3.66, R + .30)]; mats = ['stone', lite, 'stone', lite, 'stone', 'white', lite]
    for (a, ya), (b, yb), m in zip(rows, rows[1:], mats):
        strip(g, C(a), ya, C(b), yb, m)
    q = C(3.66); g.face([(x, R + .30, z) for x, z in q[::-1]], 'window_lit', [(.35, .6)] * len(q))
    for i in range(1, 8):
        a = math.radians(22.5 * i); bar(g, [(1.35 * math.cos(a), zc + 1.35 * math.sin(a)), (3.72 * math.cos(a), zc + 3.72 * math.sin(a))], .14, R + .26, 'frame')
    bar(g, C(2.35, 8), .10, R + .24, 'frame'); quad(g, -3.66, zc, 3.66, zc + .10, 'frame', R + .27)
    rows = [(1.45, R + .30), (1.45, R + .08), (1.18, R + .06), (1.13, R + .14), (.90, R + .14), (.84, R + .20)]
    for (a, ya), (b, yb), m in zip(rows, rows[1:], ['wall2', lite, 'stone', lite, 'stone']):
        strip(g, C(a, 8), ya, C(b, 8), yb, m)
    q = C(.84, 8); g.face([(x, R + .20, z) for x, z in q[::-1]], 'wall2')
    X = lambda z: math.sqrt(max(0, 4.96 ** 2 - (z - zc) ** 2)); lv = [zc + 4.27 * i / 8 for i in range(9)]              # grey courses beside the arch
    for s in (-1, 1):
        with g.at(sx=s):
            g.face([(x, R + .02, z) for x, z in ((4.6, zc), (5.2, zc), (5.2, 8.95), (1.71, 8.95), (3.25, 7.68), (4.25, 6.19))], 'stone')
            for i, (a, b) in enumerate(zip(lv, lv[1:])):
                xa, xb = X(a), X(b); c = [xa, 5.2] if 5.2 - xa < 1.2 else [xa, xa + (5.2 - xa) * g.rnd.uniform(.35, .65), 5.2]
                for k, (u, v) in enumerate(zip(c, c[1:])):
                    g.face([(u + (.03 if k else 0), R, a), (v, R, a), (v, R, b - .03), ((u + .03) if k else xb, R, b - .03)], g.rnd.choice(GREY))
    quad(g, -5.2, 8.67, 5.2, 8.77, 'dark', R - .03); relief(g)
    y = E + 1.0; g.face([(-5.2, E, 9.93), (-5.2, y, 9.93), (5.2, y, 9.93), (5.2, E, 9.93)], 'trim'); quad(g, -5.2, 9.93, 5.2, 10.18, 'wall2', y); g.face([(-5.2, y, 10.18), (-5.2, R, 10.18), (5.2, R, 10.18), (5.2, y, 10.18)], 'trim')
    # impost and the wall with the doors
    sweep(g, [(-5.2, R), (5.2, R)], [(0, 3.98), (.10, 4.0), (.10, 4.08), (.30, 4.12), (.30, 4.40), (0, 4.43)], ['trim', 'trim', 'dark', 'wall2', 'stone'])
    D = (1.84, 3.88); stones(g, -5.2, 5.2, .20, 3.98, 1.2, .62, R, [(-D[1], -D[0], .1, 2.89), (*D, .1, 2.89)], mats=('wall', 'wall', 'white', 'wall2'), wide=(.25, .25))
    for a, b in ((-5.2, -D[1]), (-D[0], D[0]), (D[1], 5.2)):
        quad(g, a, FOOT, b, .20, 'dark', R)
    for s in (-1, 1):
        with g.at(sx=s):
            g.box(.86, R - .20, .20, 1.70, R, 3.98, 'white', faces='sew'); g.box(.80, R - .26, .20, 1.76, R - .20, .56, 'wall', faces='sewt'); g.box(.80, R - .26, 3.76, 1.76, R - .20, 3.98, 'wall', faces='sewb')
            quad(g, 1.04, .60, 1.50, 3.72, 'gold', R - .22)
            for k in range(7):                                               # interlaced ornament of the bronze strip
                z = .82 + k * .447; g.face([(1.27 + .19 * math.cos(TAU * i / 6), R - .245, z + .19 * math.sin(TAU * i / 6)) for i in range(6)], 'soffit'); g.face([(1.27 + .10 * math.cos(TAU * i / 4), R - .265, z + .10 * math.sin(TAU * i / 4)) for i in range(4)], 'gold')
            g.box(4.20, R - .15, .20, 4.72, R, 3.98, 'wall', faces='sew')
            a, b = D; o = [(a, 0), (a, 2.89), (b, 2.89), (b, 0)]; strip(g, o, R, o, R + .35, 'white'); y = R + .35; quad(g, a, FOOT, b, 0, 'base', R)
            quad(g, a, 0, b, 2.89, 'window_lit', y, [(.2, .2)] * 4)
            for u, w in ((a, .10), (b - .10, .10), ((a + b) / 2 - .06, .12)):
                quad(g, u, 0, u + w, 2.89, 'door', y - .04)
            for z0, z1 in ((0, .42), (2.28, 2.42), (2.79, 2.89), (1.02, 1.12)):
                quad(g, a + .10, z0, b - .10, z1, 'door', y - .035)
            for u, k in ((a, -1), (b, 1)):                                   # leaves open towards the square
                g.face([(u, R - .92, .03), (u, R, .03), (u, R, 2.42), (u, R - .92, 2.42)][::-k], 'door'); g.face([(u, R - .92, .03), (u + k * .05, R, .03), (u + k * .05, R, 2.42), (u, R - .92, 2.42)][::k], 'door'); g.face([(u - k * .03, R - .78, 1.05), (u - k * .03, R - .16, 1.05), (u - k * .03, R - .16, 2.28), (u - k * .03, R - .78, 2.28)][::-k], 'glass')
            quad(g, 2.50, 3.05, 3.22, 3.30, 'blue', R - .04)
    quad(g, -.72, 1.02, .72, 3.12, 'dark', R - .10); quad(g, -.66, 1.09, .66, 3.05, 'led', R - .13)
    for u, k in ((-.72, 1), (.72, -1)):
        g.face([(u, R, 1.02), (u, R - .10, 1.02), (u, R - .10, 3.12), (u, R, 3.12)][::k], 'dark')


def relief(g):
    """Bronze frieze: a wreath in the middle, a procession of people and horses on both sides."""
    y = R - .02; quad(g, -5.2, 8.77, 5.2, 10.18, 'soffit', y); e = y - .06; hex_ = lambda x, z, a, b, n=6, t=0: [(x + a * math.cos(TAU * i / n + t), e, z + b * math.sin(TAU * i / n + t)) for i in range(n)]
    bar(g, [(.48 * math.cos(TAU * i / 8), 9.36 + .46 * math.sin(TAU * i / 8)) for i in range(9)], .13, e, 'gold'); g.face(hex_(0, 9.36, .20, .20), 'gold')
    x = .95
    while x < 5.0:
        for s in (-1, 1):
            k = g.rnd.random(); u = x + g.rnd.uniform(-.06, .06)
            with g.at(sx=s):
                if k < .62:                                                  # walking figure
                    h = g.rnd.uniform(.88, 1.0); g.face([(u - .13, e, 8.80), (u - .04, e, 8.80), (u + .02, e, 8.80 + .4 * h), (u + .10, e, 8.80), (u + .18, e, 8.82), (u + .13, e, 8.80 + .8 * h), (u - .12, e, 8.80 + .8 * h)], 'gold'); g.face(hex_(u + .01, 8.80 + .90 * h, .07, .09, 5), 'gold')
                else:                                                        # horse
                    g.face([(u - .30, e, 9.12), (u + .22, e, 9.10), (u + .40, e, 9.62), (u + .50, e, 9.50), (u + .44, e, 9.72), (u + .30, e, 9.74), (u + .16, e, 9.40), (u - .30, e, 9.42)][::1], 'gold')
                    for v in (-.26, .14):
                        quad(g, u + v, 8.80, u + v + .08, 9.12, 'gold', e)
        x += .52


# -- figures -----------------------------------------------------------------------------------------------------------------
def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def unit(a): L = math.sqrt(dot(a, a)) or 1; return (a[0] / L, a[1] / L, a[2] / L)


def limb(g, path, mat, n=8, ends=(1, 1), side=(1, 0, 0)):
    """Skin over elliptic rings. path = [(x, h, z, rx, ry)]: h = forward (towards -y), rx = half size along `side`, ry = across it; ends = closed tips."""
    Q = [(x, -h, z) for x, h, z, *_ in path]; rings = []; k = len(Q)
    for i in range(k):
        d = unit(sub(Q[min(i + 1, k - 1)], Q[max(i - 1, 0)])); s = side if abs(dot(d, side)) < .95 else (0, 1, 0)
        u = unit(tuple(s[j] - d[j] * dot(s, d) for j in range(3))); w = cross(d, u); rx, ry = path[i][3], path[i][4] if len(path[i]) > 4 else path[i][3]
        rings.append([tuple(Q[i][j] + u[j] * rx * math.cos(TAU * m / n) + w[j] * ry * math.sin(TAU * m / n) for j in range(3)) for m in range(n)])
    g.loft(rings, mat, mat if ends[0] else None, mat if ends[1] else None)


def statue(g, kind):
    """Bronze figure of the attic, 2.3 m: soldier, reaper, partisan, commander."""
    B = 'gold'; coat = kind in (0, 3); n = 6
    if coat:
        limb(g, [(0, .0, .32, .40, .28), (0, .0, .75, .33, .23), (0, 0, 1.18, .27, .20), (0, 0, 1.62, .37, .22), (0, 0, 1.84, .20, .15)], B, n)
    elif kind == 1:
        limb(g, [(-.02, 0, .10, .30, .22), (0, 0, .70, .30, .22), (0, 0, 1.18, .22, .18), (0, 0, 1.60, .31, .21), (0, 0, 1.82, .16, .14)], B, n)
    else:
        limb(g, [(0, 0, .98, .28, .19), (0, 0, 1.25, .28, .20), (0, 0, 1.62, .37, .22), (0, 0, 1.84, .19, .15)], B, n)
    for s in (-1, 1):
        if kind != 1:
            limb(g, [(s * .13, .04, 0, .10, .16), (s * .15, 0, .40 if coat else 1.02, .12 if coat else .16, .13)], B, 4, (0, 0))
    limb(g, [(0, .03, 1.82, .09), (0, .05, 1.94, .13), (0, .05, 2.08, .13), (0, .03, 2.18, .07)], B, 6, (0, 0))
    if kind == 2:                                                            # hat with a brim
        limb(g, [(0, .04, 2.07, .22, .23), (0, .03, 2.13, .13, .14), (0, .03, 2.24, .09, .10)], B, 7)
    elif kind == 1:                                                          # hair, sickle, sheaf
        limb(g, [(0, -.06, 1.60, .10, .06), (0, -.06, 2.0, .15, .12), (0, 0, 2.21, .08, .10)], B, 6); limb(g, [(-.30, .10, .05, .10), (-.28, .14, .60, .06), (-.30, .16, 1.10, .15)], B, 5)
        for a, b in zip((-60, 0, 60, 120), (0, 60, 120, 180)):
            P_ = lambda t, r: (.42 + r * math.cos(math.radians(t)), -.24, 1.62 + r * math.sin(math.radians(t))); g.face([P_(a, .13), P_(a, .20), P_(b, .20), P_(b, .13)], B)
    else:
        limb(g, [(0, .04, 2.08, .15, .16), (0, .03, 2.18, .14, .15), (0, .02, 2.28, .05 if kind == 3 else .11, .05)], B, 6)
    hands = {0: ((-.12, 1.10), (.06, 1.14)), 1: ((-.32, 1.02), (.26, 1.38)), 2: ((-.20, .98), (.42, .82)), 3: ((-.06, 1.12), (.10, 1.12))}[kind]
    for s, (hx, hz) in zip((-1, 1), hands):
        limb(g, [(s * .36, 0, 1.66, .11, .12), (s * .45, .04, 1.30, .10, .11), (hx, .26 if abs(hx) < .3 else .08, hz, .06, .07)], B, 4, (0, 1))
    if kind == 0:
        g.tube((-.03, -.30, .02), (-.05, -.30, 1.20), .045, 4, B)
    elif kind == 3:
        g.tube((.22, -.28, .02), (.04, -.30, 1.15), .035, 4, B)
    elif kind == 2:
        g.tube((-.30, -.20, .75), (-.40, -.10, 2.05), .05, 4, B, caps=True); g.face([(.22, -.20, 1.70), (.22, -.20, .85), (.50, -.05, .85), (.50, -.05, 1.62)], B)


def statues(g):
    for x, k in ((-11.64, 0), (-6.56, 1), (6.56, 2), (11.64, 3)):
        with g.at(x, E - .02, 13.06):
            statue(g, k)


# -- wings -------------------------------------------------------------------------------------------------------------------
def beside(g):
    """Wall between the portal and the colonnade: two windows, a blind panel, a rain pipe."""
    a, b, c0, c1 = 12.9, 17.3, 13.97, 15.42; hi, lo = (c0, c1, 4.90, 7.10), (c0, c1, .98, 3.30)
    stones(g, 13.27, b, 0, .98, 1.3, .49, W - .03, mats=ROUGH, back='stone'); quad(g, 13.27, FOOT, b, 0, 'base', W - .03)
    stones(g, a, b, .98, 10.55, 1.35, .72, W, [hi, lo]); win(g, *hi, W, bars=(6.42,), lit=.6); win(g, *lo, W, bars=(2.55,), lit=.7)
    ring4(g, *hi, .20, W - .05, 'wall'); ring4(g, *lo[:2], 1.10, 3.30, .16, W - .05, 'wall'); ring4(g, 14.05, 15.35, 8.55, 10.0, .20, W - .05, 'white')
    for x in (17.02, 17.22):
        g.tube((x, W - .16, -.1), (x, W - .16, 10.3), .07, 4, 'metal')
    g.box(16.85, W - .34, 10.3, 17.40, W, 10.5, 'metal', faces='sewb')


COL = 17.67                                              # first pilaster of the colonnade, 3.02 m between the axes
PLACES = [(COL + 3.02 * i) for i in range(10)]


def scroll(g, x, y, w, back):
    """Bronze Ionic cap: a flat bar with a scroll at each end."""
    g.box(x - w, y - .10, 7.18, x + w, y + back, 7.33, 'gold', faces='sewbt')
    for s in (-1, 1):
        g.face([(x + s * w + .16 * math.cos(TAU * i / 6), y - .14, 7.13 + .16 * math.sin(TAU * i / 6)) for i in range(6)], 'gold')


def wing(g, left):
    """Colonnade of the right half (the left one is its mirror image)."""
    x0, x1, y = COL - .47, PLACES[-1] + .47, W - .15; hole = []
    A = [math.radians(-198 + 36 * i) for i in range(7)]
    for i, x in enumerate(PLACES):
        if i in (0, 9):                                                      # flat pilasters at both ends
            g.box(x - .44, W - .20, FOOT, x + .44, W, 7.05, 'white', faces='sew'); g.box(x - .52, W - .28, FOOT, x + .52, W - .20, .32, 'white', faces='sewt'); quad(g, x - .47, .33, x + .47, .39, 'dark', W - .23); scroll(g, x, W - .20, .40, .2)
            continue
        ring = lambda r, z: [(x + r * math.cos(a), y + r * math.sin(a), z) for a in A]
        g.loft([ring(r, z) for r, z in ((.62, FOOT), (.60, .30), (.49, .38))], ['white', 'dark'], closed=False)
        g.loft([ring(.475, .38), ring(.43, 7.18)], [[g.rnd.choice(('white', 'white', 'wall')) for _ in A]], closed=False); scroll(g, x, y - .28, .42, .6)
    for i in range(9):
        c = PLACES[i] + 1.51; a, b = c - .72, c + .72; hole.append((a, b, 1.60, 5.40)); win(g, a, b, 1.60, 5.40, W, d=.30, bars=(2.05, 3.50, 4.93), mid=False, lit=.65)
        flat(g, c - .78, c + .78, 6.50, 7.05, W, lit=.3)
        stones(g, PLACES[i] + .40, PLACES[i + 1] - .40, 0, 1.60, 1.1, .75, W - .02, mats=ROUGH, back='stone', wide=(.3, .3))
        for u, v in ((PLACES[i], a), (b, PLACES[i + 1])):                    # white jambs, grey stone over the window
            quad(g, u, 1.60, v, 5.40, 'wall', W)
        stones(g, PLACES[i], PLACES[i + 1], 5.40, 7.36, 3.1, 1.0, W, mats=('wall', 'wall2'))
    quad(g, x0, FOOT, x1, 0, 'base', W)
    sweep(g, [(x0, W), (x0, W - .38), (x1, W - .38), (x1, W)], [(-.38, 7.36), (0, 7.36), (0, 7.60), (.05, 7.62), (.05, 7.86), (.16, 7.98), (.16, 8.05), (-.38, 8.10)], ['trim', 'white', 'stone', 'wall', 'trim', 'white', 'trim'])
    sq = [(PLACES[i] + 1.01, PLACES[i] + 2.01, 8.62, 9.70) for i in range(0, 9, 2)] + ([(46.7, 47.7, 8.62, 9.70)] if left else [])
    stones(g, x0 + .10, 50.2, 8.05, 10.55, 2.2, .85, W, sq)
    for h in sq:
        win(g, *h, W, d=.2, mid=False, lit=.25, t=0); ring4(g, *h, .20, W - .04, 'white')
    hi, lo = (46.5, 48.0, 4.74, 6.77), (46.5, 48.0, 1.32, 3.21)              # last bay before the round one
    stones(g, x1 - .06, 50.2, .98, 8.05, 1.7, .90, W, [hi, lo], wide=(.25, 0)); stones(g, x1, 50.2, 0, .98, 1.3, .49, W - .02, mats=ROUGH, back='stone', wide=(.25, 0)); quad(g, x1, FOOT, 50.2, 0, 'base', W)
    for h, z in ((hi, 5.25), (lo, 1.70)):
        win(g, *h, W, bars=(z,), mid=False, lit=.5); ring4(g, *h, .16, W - .04, 'white')
    top = [(12.9, W), (50.2, W), (50.2, 12.4)]                               # string, frieze, cornice and parapet run on over everything
    sweep(g, top, [(0, 10.55), (.10, 10.58), (.10, 10.68), (0, 10.70)], ['stone', 'white', 'stone']); stones(g, 12.9, 50.2, 10.70, 11.40, 1.9, .70, W, mats=GREY, wide=(.25, 0))
    with g.at(50.2, 0, rot=90):
        stones(g, W, 12.4, 8.3, 11.40, 4.0, 1.55); quad(g, W, FOOT, 12.4, 8.3, 'wall2')
    sec = [(0, 11.40), (.10, 11.42), (.10, 11.55), (.28, 11.68), (.28, 11.84), (.80, 11.87), (.80, 12.0), (1.15, 12.26), (1.15, 12.30), (-.05, 12.42), (-.05, 13.06), (-.55, 13.06), (-.55, 11.3)]
    stop(g, 50.2, 12.4, sec, 'trim'); sweep(g, top, sec,
          ['trim', 'trim', 'trim', 'stone', 'trim', 'white', 'trim', 'dark', 'roof', 'wall', 'roof', 'trim'])
    dentils(g, 14.3, 50.4, 44, W - .28, 11.70, 11.83, .28, .36, sides=False)


# -- the round bays and what stands beside them --------------------------------------------------------------------------------
def rounded(g, east):
    """Half-round bay of the right half: six pilasters, five tall windows, a cornice and a parapet over them."""
    cx, cy, r = 55.45, W, 6.0; T = lambda a, k=0.0: (cx + (r + k) * math.cos(math.radians(a)), cy + (r + k) * math.sin(math.radians(a)))
    c = [270 + 25.7 * k for k in range(-3, 4)]; p = [270 + 25.7 * (k + .5) for k in range(-3, 3)]; h = 5.2
    for k, a in enumerate(c):                                                # flat wall pieces between the pilasters
        a0, a1 = a - 12.85 + h, a + 12.85 - h
        if k == 0: a0 = 180
        if k == 6: a1 = 360
        A, B = T(a0), T(a1); L = math.dist(A, B)
        with g.at(*A, rot=math.degrees(math.atan2(B[1] - A[1], B[0] - A[0]))):
            u, v = .06, L - .06
            if k in (0, 6):                                                  # by the wall of the wing a door (east) or a narrow window, plain on the far side
                u, v = (.1, .95); L += .11 if k else 0
            z0 = 0 if k == 0 and east else 1.08
            if k == 6:
                stones(g, 0, L, 1.08, 8.06, 1.6, 1.4, wide=(.1, .1))
            else:
                stones(g, 0, L, 1.08, 8.06, 1.6, .9, 0, [(u, v, z0, 5.27)], wide=(.1, .1))
                win(g, u, v, z0, 5.27, 0, bars=(1.63, 3.2, 4.8), mid=False, lit=.6)
                if z0 == 0:
                    quad(g, u + .07, .05, v - .07, 2.35, 'red', .19)
            stones(g, 0, L, 0, 1.08, .85, .54, -.02, [(u, v, -1, 1.08)] if z0 == 0 else (), mats=ROUGH, back='stone', wide=(.06, .06)); quad(g, 0, FOOT, L, 0, 'base')
    for a in p:
        A, B = T(a - h), T(a + h); L = math.dist(A, B)
        with g.at(*A, rot=math.degrees(math.atan2(B[1] - A[1], B[0] - A[0]))):
            quad(g, 0, 7.50, L, 8.06, 'wall'); g.box(0, -.20, FOOT, L, 0, 7.40, 'white', faces='sew'); g.box(-.06, -.28, FOOT, L + .06, -.20, .22, 'white', faces='sewt'); quad(g, -.03, .30, L + .03, .36, 'dark', -.23)
            g.box(-.04, -.30, 7.40, L + .04, 0, 7.55, 'gold', faces='sewbt')
            for u in (-.04, L + .04):
                g.face([(u + .13 * math.cos(TAU * i / 6), -.32, 7.42 + .13 * math.sin(TAU * i / 6)) for i in range(6)], 'gold')
    n = 11
    sec = [(0, 7.95), (.10, 7.98), (.10, 8.10), (0, 8.12), (0, 8.68), (.35, 8.86), (.35, 8.98), (1.02, 9.06), (1.08, 9.36), (.22, 9.46), (.22, 10.30), (-.28, 10.30), (-.28, 9.35)]
    stop(g, cx + r, cy, sec, 'trim'); g.loft([[(*T(180 + 180 * i / n, o), z) for i in range(n + 1)] for o, z in sec],
          ['trim', 'white', 'trim', 'wall', 'trim', 'stone', 'trim', 'white', 'roof', 'wall', 'roof', 'trim'], closed=False)
    g.face([(x, y, 9.35) for x, y in [T(180 + 180 * i / n, -.28) for i in range(n + 1)]] + [(61.45, cy, 9.35), (61.45, -4.6, 9.35), (50.2, -4.6, 9.35)], 'roof')


def ends(g, east):
    """Low wing behind the bay and the one-storey strip at the end."""
    y1 = 13.4; a, b = 61.45, 67.1; F = W + .10
    g.face([(50.2, -4.6, 9.35), (61.45, -4.6, 9.35), (61.45, y1, 8.7), (50.2, y1, 8.7)], 'roof')
    with g.at(61.45, 0, rot=90):                                             # outer side of the low wing, seen over the strip
        quad(g, W, 5.9, -4.6, 9.35, 'wall'); g.face([(-4.6, 0, 5.9), (y1, 0, 5.9), (y1, 0, 8.7), (-4.6, 0, 9.35)], 'wall2')
    hole = [] if east else [(62.6, 63.75, 1.45, 2.95), (65.0, 66.1, 1.45, 2.95)]
    stones(g, a, b, .83, 4.25, 1.7, .69, F, hole, wide=(.25, 0)); stones(g, a, b, 0, .83, 1.2, .41, F - .02, mats=ROUGH, back='stone', wide=(.25, 0)); quad(g, a, FOOT, b, 0, 'base', F)
    for h in hole:
        win(g, *h, F, lit=.5)
    path = [(a, F), (b, F), (b, y1 if not east else 5.7)]
    sweep(g, path, [(0, 4.25), (.12, 4.30), (.12, 4.45), (.55, 4.52), (.62, 4.78), (0, 4.86), (0, 6.44), (.05, 6.44), (.05, 6.50), (-.40, 6.50), (-.40, 5.9)], ['trim', 'stone', 'trim', 'white', 'roof', 'wall', 'dark', 'dark', 'metal', 'trim'])
    g.cap([(a, F + .4), (b - .4, F + .4), (b - .4, y1), (a, y1)] if not east else [(a, F + .4), (b - .4, F + .4), (b - .4, 5.7), (b, 5.7), (b, y1), (a, y1)], 5.9, 'roof')
    if east:
        quad(g, b, 5.9, b - .4, 6.5, 'wall', 5.7)
    else:
        stop(g, b, y1, [(0, 4.25), (.12, 4.30), (.12, 4.45), (.55, 4.52), (.62, 4.78), (0, 4.86)], 'white')
    with g.at(b, 0, rot=90):
        e = y1 if not east else 5.7; stones(g, F, e, .83, 4.25, 3.6, 1.2, wide=(0, .25 if east else 0)); quad(g, F, FOOT, e, .83, 'base')
        for y in (-6.5, -2.0, 2.5):
            flat(g, y, y + 1.1, 1.5, 3.0, 0, 2.5)
    x0 = 50.2; g.face([(x0, y1, FOOT), (x0, 12.4, FOOT), (x0, 12.4, 8.74), (x0, y1, 8.7)], 'wall2'); g.face([(b, y1, FOOT), (x0, y1, FOOT), (x0, y1, 5.9)] + ([] if east else [(b - .4, y1, 5.9), (b - .4, y1, 6.5)]) + [(b, y1, 5.9 if east else 6.5)], 'wall'); g.face([(61.45, y1, 5.9), (x0, y1, 5.9), (x0, y1, 8.7), (61.45, y1, 8.7)], 'wall2')
    with g.at(0, y1, rot=180):
        for x in (-59.6, -56.2, -52.8):
            flat(g, x, x + 1.4, 1.6, 4.6, 0, 3.6)
        g.box(-61.6, -.3, 8.4, -50.2, 0, 8.7, 'trim', faces='sewtb')


def pavilion(g):
    """East end: a corridor with a hipped metal roof and an open porch of four columns."""
    y0, y1, a, b, c = 5.7, 13.9, 67.1, 84.2, 94.5; f = 1.95; m = (y0 + y1) / 2
    hole = [(x, x + 1.25, 1.2, 3.0) for x in (69.6, 74.4, 79.2)]
    stones(g, a, b, .95, 3.92, 2.8, 1.1, y0, hole, wide=(.25, 0)); stones(g, a, b, 0, .95, 2.1, .48, y0 - .02, mats=ROUGH, back='stone', wide=(.25, .25)); quad(g, a, FOOT, b, 0, 'base', y0)
    for h in hole:
        win(g, *h, y0, bars=(2.5,), lit=.4)
    stones(g, b, c, .95, 3.92, 3.4, 1.0, y0, [(87.6, 88.7, .95, 3.0)]); quad(g, b, FOOT, c, .95, 'base', y0); quad(g, 87.5, .90, 88.8, 3.1, 'door', y0 + .06)                      # wall inside the porch
    for x in (84.9, 87.5, 90.9, 93.6):
        A = [(math.cos(TAU * i / 8), math.sin(TAU * i / 8)) for i in range(8)]
        g.box(x - .52, f + .05, FOOT, x + .52, f + 1.09, .10, 'wall', faces='nsewt'); g.loft([[(x + r * u, f + .57 + r * v, z) for u, v in A] for r, z in ((.50, .10), (.39, .32), (.33, 3.76), (.44, 3.92))], ['trim', 'white', 'trim'])
    g.face([(b, y0, 3.92), (c, y0, 3.92), (c, f, 3.92), (b, f, 3.92)], 'trim')
    path = [(a, y0), (b, y0), (b, f), (c, f), (c, y1), (a, y1)]
    sweep(g, path, [(0, 3.92), (0, 4.35), (.10, 4.40), (.10, 4.58), (.48, 4.64), (.55, 4.92), (0, 5.02), (0, 5.50), (.06, 5.50), (.06, 5.60), (0, 5.60)], ['white', 'trim', 'stone', 'trim', 'white', 'roof', 'wall', 'trim', 'white', 'roof'])
    g.face([(a, y, z) for y, z in ((13.4, FOOT), (13.4, 5.60), (y1, 5.60), (y1, 5.02), (y1 + .55, 4.92), (y1 + .48, 4.64), (y1 + .10, 4.58), (y1 + .10, 4.40), (y1, 4.35), (y1, FOOT))], 'wall2')
    with g.at(c, 0, rot=90):
        quad(g, y0, FOOT, y1, 3.92, 'wall2'); flat(g, 8.6, 9.8, 1.3, 3.0, 0, 2.5)
    with g.at(0, y1, rot=180):
        quad(g, -c, FOOT, -a, 3.92, 'wall2')
        for x in (-92, -87, -82, -77, -72):
            flat(g, x, x + 1.2, 1.3, 3.0, 0)
    z, k, t = 5.60, (b + c) / 2, 8.1; q = m + 0                              # roofs: ridge along the corridor, across the pavilion a hip
    M, N_ = (k, f + 4.2, t), (k, y1 - 4.2, t); J = (k, q, t)
    g.face([(a, y0, z), (b, y0, z), J, (a, q, t)], 'metal'); g.face([(c, y1, z), (a, y1, z), (a, q, t), J, N_], 'metal'); g.face([(b, y0, z), (b, f, z), M, J], 'metal')
    g.face([(b, f, z), (c, f, z), M], 'metal'); g.face([(c, f, z), (c, y1, z), N_, J, M], 'metal'); g.face([(a, y0, z), (a, q, t), (a, y1, z)], 'wall')


# -- the side of the tracks and the roofs ----------------------------------------------------------------------------------------
def back(g):
    """Rear side, kept plain: it is seen on one oblique photo and from above only."""
    B, H, Q, h = 15.2, 13.4, 12.4, 12.4
    with g.at(rot=180):                                                      # local front looks to the tracks
        for s in (-1, 1):
            with g.at(sx=s):
                stones(g, 6.5, 12.9, .9, 9.93, 3.0, 1.7, -B, [(9.0, 10.2, 1.4, 3.4), (9.0, 10.2, 4.9, 7.4)]); quad(g, 6.5, FOOT, 12.9, .9, 'base', -B)
                for z0, z1, z in ((1.4, 3.4, 2.7), (4.9, 7.4, 6.6)):
                    win(g, 9.0, 10.2, z0, z1, -B, bars=(z,), lit=.4)
                for x in (7.15, 12.25):                                      # pilasters with bronze capitals
                    g.box(x - .5, -B - .16, .9, x + .5, -B, 8.8, 'white', faces='sew'); g.loft([[(x - k, -B, z), (x - k, -B - k + .34, z), (x + k, -B - k + .34, z), (x + k, -B, z)] for k, z in ((.50, 8.8), (.54, 9.4), (.72, 9.93))], 'gold', closed=False)
                g.face([(6.5, -B + 3.2, FOOT), (6.5, -B, FOOT), (6.5, -B, 9.93), (6.5, -B + 3.2, 9.93)], 'wall2')
                with g.at(12.9, 0, rot=90):
                    quad(g, -B, FOOT, -H, 9.93, 'wall2')
                quad(g, 12.9, FOOT, 18.3, 11.4, 'wall', -H); flat(g, 14.6, 16.0, 4.9, 7.1, -H); flat(g, 14.6, 16.0, 1.2, 3.3, -H)
                with g.at(18.3, 0, rot=90):
                    quad(g, -H, FOOT, -Q, 11.4, 'wall2')
                quad(g, 18.3, FOOT, 50.2, 0, 'base', -Q); quad(g, 18.3, 0, 50.2, 9.6, 'wall', -Q)                     # rear of a wing: pilasters and tall windows
                for i in range(10):
                    x = 19.6 + 3.3 * i; g.box(x - .35, -Q - .15, FOOT, x + .35, -Q, 7.3, 'white', faces='sew'); quad(g, x - .42, 7.3, x + .42, 7.55, 'gold', -Q - .17)
                    if i < 9:
                        flat(g, x + .95, x + 2.35, 1.6, 5.4, -Q, 3.5, .5); flat(g, x + .95, x + 2.35, 6.3, 7.1, -Q, None, .3)
                sweep(g, [(18.3, -Q), (50.2, -Q)], [(0, 7.62), (.30, 7.66), (.30, 8.2), (0, 8.25)], ['trim', 'white', 'trim'])
                sweep(g, [(12.9, -H), (18.3, -H), (18.3, -Q - .02)], [(0, 11.4)] + CORNICE[3:9] + [(1.27, 12.29), (0, 12.42), (0, 13.1), (-.4, 13.1)], CORN_M[2:8] + ['dark', 'roof', 'wall', 'roof'])
                g.face([(50.2, -Q - o, z) for o, z in ((0, 9.6), (.28, 9.85), (.28, 10.0), (.85, 10.05), (1.0, 10.35), (0, 10.5))][::-1], 'trim')
                sweep(g, [(18.3, -Q), (50.2, -Q)], [(0, 9.6), (.28, 9.85), (.28, 10.0), (.85, 10.05), (1.0, 10.35), (0, 10.5), (0, 11.1), (-.5, 10.7)], ['trim', 'stone', 'trim', 'white', 'roof', 'wall', 'roof'])
                quad(g, 17.9, 11.3, 12.9, 13.1, 'trim', -H + .4); quad(g, 12.3, 12.4, 12.9, 12.95, 'trim', -H + .4); g.cap([(12.3, -B + .01), (12.89, -B + .01), (12.89, -H + .4), (12.3, -H + .4)], 12.41, 'roof'); g.face([(o + h, -B + 2.4, z) for o, z in ((-.7, 11.5), (-.7, 17.0), (-.3, 17.0), (-.12, 16.1), (-.12, 12.4))], 'wall')      # inner side of the parapet, end of the attic
        y = -B + 3.2; quad(g, -6.5, FOOT, 6.5, 9.93, 'wall2', y)
        for x in (-5.0, -1.4, 2.2):
            flat(g, x, x + 2.8, 4.6, 8.6, y, 6.6, .9); flat(g, x + .4, x + 2.4, 0, 2.9, y, 2.3, .9, 'door')
        g.face([(-6.5, -B, 9.93), (-6.5, y, 9.93), (6.5, y, 9.93), (6.5, -B, 9.93)], 'trim')
        h = 12.9; path = [(-h, -H), (-h, -B), (h, -B), (h, -H)]
        sweep(g, path, [(0, 9.93), (0, 10.4), (.08, 10.42), (.08, 10.8), (0, 10.82), (.06, 11.30)], ['white', 'stone', 'wall', 'stone', 'wall2']); sweep(g, path, CORNICE[1:], CORN_M[1:])
        h = 12.4; path = [(-h, -B + 2.4), (-h, -B + .1), (h, -B + .1), (h, -B + 2.4)]                                  # attic without statues
        sweep(g, path, [(.11, 12.40), (0, 13.05), (-.12, 13.05), (-.12, 15.95), (.18, 16.2), (.18, 16.26), (-.3, 16.28), (-.3, 17.0), (-.7, 17.0), (-.7, 11.5)], ['wall2', 'white', 'wall', 'trim', 'dark', 'trim', 'wall', 'metal', 'trim'])
        stones(g, -11.2, 11.2, 13.5, 15.6, 3.2, .7, -B + .18, mats=GREY[:3], back=None)


def roofs(g):
    y0, y1, k, f, a = E + 2.4, 13.0, 12.63, W + .55, 11.75; h = lambda x: 17.1 - 5.7 * x / 17.35
    g.face([(-3.35, y0, 16.0), (3.35, y0, 16.0), (0, y0, 17.1)], 'trim')
    for s in (1, -1):
        with g.at(sx=s):
            g.face([(0, y0, 17.1), (k, y0, h(k)), (k, f, h(k)), (17.35, f, 11.4), (17.35, y1, 11.4), (a, y1, h(a)), (a, 14.45, h(a)), (0, 14.45, 17.1)], 'red'); g.face([(k, y0, 12.3), (k, f, 12.3), (k, f, h(k)), (k, y0, h(k))], 'trim')                          # the hall
            g.box(17.35, f, 10.6, 18.26, 12.42, 13.1, 'trim', top='roof', faces='ewt'); g.box(17.35, 12.42, 11.3, 17.9, 13.0, 13.1, 'trim', top='roof', faces='wt')      # fire wall between the hall and the wing
            x = 18.2
            while x < 49.6:                                                  # rusty and grey strips of the metal roof
                for m, w in (('roof', g.rnd.uniform(.9, 2.0)), ('red', g.rnd.uniform(.5, 1.5))):
                    n = min(49.65, x + w); g.face([(x, f, 12.5), (n, f, 12.5), (n, 11.9, 10.7), (x, 11.9, 10.7)], m) if n - x > .01 else None; x = n
            g.box(49.65, f, 10.6, 50.15, 12.4, 11.3, 'trim', faces='w'); g.face([(50.2, 12.4, 11.1), (49.65, 12.4, 11.1), (49.65, 12.4, 11.3), (50.2, 12.4, 11.4)], 'trim')
            for y in (-6.0, 6.0):
                g.box(8.5, y - .3, 13.4, 9.1, y + .3, 16.4, 'wall2', faces='nsewt')


# -- letters on the roof -----------------------------------------------------------------------------------------------------------
def sq(*r):
    return [[(a, c), (b, c), (b, d), (a, d)] for a, b, c, d in r]


def band(o, i):
    return [[o[k], o[k + 1], i[k + 1], i[k]] for k in range(len(o) - 1)]


def disc(w):
    O, I = ([(w / 2 + a * math.cos(TAU * (k + .5) / 8), .5 + b * math.sin(TAU * (k + .5) / 8)) for k in range(9)] for a, b in ((w * .54, .54), (w * .54 - .22, .34)))
    return band(O, I)


def arms(x):
    """Right arms of К and Ж from the stem at x."""
    return [[(x, .42), (x + .47, 1), (x + .24, 1), (x, .66)], [(x + .12, .57), (x + .27, 0), (x + .52, 0), (x + .23, .70)]]


mir = lambda P, w: [[(w - x, z) for x, z in p][::-1] for p in P]
BOWL = band([(.21, .60), (.52, .60), (.70, .46), (.70, .15), (.52, 0), (.21, 0)], [(.21, .43), (.44, .43), (.49, .38), (.49, .22), (.44, .17), (.21, .17)])
THREE = [(.02, .78), (.10, .95), (.32, 1.0), (.58, .96), (.69, .76), (.55, .52), (.72, .28), (.58, .04), (.32, 0), (.08, .05), (0, .24)]
THREE_I = [(.22, .74), (.26, .81), (.34, .83), (.45, .80), (.47, .72), (.28, .52), (.49, .29), (.45, .20), (.33, .17), (.24, .20), (.21, .28)]
GLYPH = {                                                # letters of height 1: (width, polygons)
    'А': (.92, [[(0, 0), (.23, 0), (.46, .76), (.46, 1), (.34, 1)], [(.46, .76), (.69, 0), (.92, 0), (.58, 1), (.46, 1)], [(.29, .20), (.63, .20), (.58, .37), (.34, .37)]]),
    'Л': (.90, [[(0, 0), (.22, 0), (.40, .82), (.18, .82)]] + sq((.68, .90, 0, .82), (.18, .90, .82, 1))),
    'М': (1.02, sq((0, .20, 0, 1), (.82, 1.02, 0, 1)) + [[(.20, 1), (.20, .58), (.42, 0), (.51, 0), (.51, .32)], [(.51, .32), (.51, 0), (.60, 0), (.82, .58), (.82, 1)]]),
    'Т': (.82, sq((0, .82, .82, 1), (.30, .52, 0, .82))), 'Ы': (1.10, sq((0, .21, 0, 1), (.88, 1.10, 0, 1)) + BOWL), 'І': (.22, sq((0, .22, 0, 1))), '-': (.40, sq((0, .40, .34, .52))),
    'Е': (.74, sq((0, .21, 0, 1), (.21, .74, 0, .18), (.21, .68, .42, .59), (.21, .73, .82, 1))), 'Н': (.86, sq((0, .21, 0, 1), (.65, .86, 0, 1), (.21, .65, .41, .59))),
    'Р': (.78, sq((0, .21, 0, 1)) + [[(x + .06 if x > .4 else x, 1 - z) for x, z in p][::-1] for p in BOWL]), 'О': (1.0, disc(1.0)),
    'Ж': (1.22, sq((.50, .72, 0, 1)) + arms(.72) + mir(arms(.72), 1.22)), 'К': (.75, sq((0, .21, 0, 1)) + arms(.21)), 'З': (.72, band(THREE, THREE_I)),
    'В': (.80, sq((0, .21, 0, 1)) + band([(.21, 1), (.56, 1), (.74, .80), (.62, .53)], [(.21, .83), (.46, .83), (.52, .76), (.46, .61)]) + band([(.62, .53), (.80, .27), (.60, 0), (.21, 0)], [(.46, .43), (.57, .30), (.48, .17), (.21, .17)]) + sq((.21, .50, .43, .61))),
    'Д': (1.0, sq((0, 1.0, 0, .18), (0, .19, -.18, 0), (.81, 1.0, -.18, 0), (.68, .89, .18, .82), (.20, .89, .82, 1)) + [[(.10, .18), (.32, .18), (.42, .82), (.20, .82)]]),
    'Й': (.88, sq((0, .21, 0, 1), (.67, .88, 0, 1), (.26, .62, 1.10, 1.22)) + [[(.21, 0), (.21, .32), (.67, 1), (.67, .68)][::-1]]),
    '2': (.70, sq((0, .70, 0, .18)) + band([(.02, .68), (.10, .92), (.34, 1.0), (.58, .93), (.68, .72), (.58, .48), (.28, .18)], [(.23, .70), (.27, .80), (.35, .83), (.43, .79), (.46, .70), (.37, .54), (0, .18)]))}


def sign(g, text, x0, x1, z, h, y):
    """Flat blue letters between x0 and x1, on a light frame of pipes."""
    gap, sp = .16, .46; w = sum(sp if c == ' ' else GLYPH[c][0] + gap for c in text) - gap; k = (x1 - x0) / w; x = x0
    for c in text:
        if c == ' ':
            x += sp * k; continue
        for p in GLYPH[c][1]:
            q = [(x + u * k, y, z + v * h) for u, v in p]; g.face(q if sum(a[0] * b[2] - b[0] * a[2] for a, b in zip(q, q[1:] + q[:1])) > 0 else q[::-1], 'blue')
        x += (GLYPH[c][0] + gap) * k
    for v in (.12, .80):
        quad(g, x0 - .1, z + v * h, x1 + .1, z + v * h + .05, 'metal', y + .06)


def signs(g):
    y = E + .55
    sign(g, 'АЛМАТЫ 2 ТЕМІРЖОЛ ВОКЗАЛЫ', -8.4, 8.2, 18.05, .76, y); sign(g, 'ЖЕЛЕЗНОДОРОЖНЫЙ ВОКЗАЛ АЛМАТЫ 2', -11.0, 10.45, 17.17, .74, y); sign(g, 'АЛМАТЫ-2 ВОКЗАЛЫ', 24.5, 42.5, 13.62, 1.25, W + 1.0)
    for i in range(9):
        x = -10.8 + 2.65 * i; quad(g, x, 16.3, x + .05, 18.7 if abs(x) < 8.5 else 17.9, 'metal', y + .08)
    for i in range(7):
        x = 25.2 + 2.75 * i; quad(g, x, 12.6, x + .07, 14.5, 'metal', W + 1.08)


# -- monument to Abylai Khan -------------------------------------------------------------------------------------------------------
def khan(g):
    """Bronze rider on a granite pedestal, 14.5 m; the horse walks to the south-east. z = 0 is the foot of the steps."""
    G, D = 'crown', 'crown_dim'; oct_ = lambda r, z, k=.4142: [(x, y, z) for x, y in ((k * r, -r), (r, -k * r), (r, k * r), (k * r, r), (-k * r, r), (-r, k * r), (-r, -k * r), (-k * r, -r))]
    g.loft([oct_(5.2, -2.2), oct_(5.2, .14), oct_(4.82, .14), oct_(4.82, .27), oct_(4.45, .27), oct_(4.45, .41), oct_(3.3, .41)], [D, G, D, G, D, G])
    star = [(1.42, -3.41), (2.75, -3.41), (3.41, -2.75), (3.41, -1.42), (4.27, -.66), (4.27, .66)]; star = [(x * c - y * s, x * s + y * c) for c, s in ((1, 0), (0, 1), (-1, 0), (0, -1)) for x, y in star]
    g.loft([[(*p, z) for p in star] for z in (.41, 1.43)], D); g.cap(star, 1.43, G)
    dia = lambda r, c, z: [(x, y, z) for x, y in ((c, -r), (r, -c), (r, c), (c, r), (-c, r), (-r, c), (-r, -c), (-c, -r))]                                      # square on its corner, corners cut
    g.loft([dia(a, c, z) for a, c, z in ((2.95, .62, 1.43), (2.95, .62, 1.87), (2.68, .56, 1.87), (2.68, .56, 2.02), (2.0, .49, 2.02), (2.0, .49, 5.94))], [D, G, D, G, D])
    for z in (2.98, 3.98, 4.98):                                             # joints of the granite slabs
        for i in (0, 2, 4, 6):
            p, q = dia(2.02, .49, z)[i][:2], dia(2.02, .49, z)[i + 1][:2]; g.face([(*p, z), (*q, z), (*q, z + .035), (*p, z + .035)], 'dark')
    for q in range(4):                                                       # carved corner columns
        with g.at(0, 0, rot=90 * q), g.at(0, -2.16):
            g.box(-.40, -.40, 2.02, .40, .2, 2.12, G, faces='sewt'); A = [math.radians(-205 + 46 * i) for i in range(6)]; C = lambda r, z: [(r * math.cos(a), r * math.sin(a), z) for a in A]
            g.loft([C(r, z) for r, z in ((.26, 2.12), (.225, 2.26), (.215, 4.50), (.29, 4.62), (.18, 4.76), (.27, 4.98), (.19, 5.12), (.29, 5.36), (.24, 5.62))], [G, G, G, D, G, D, G, G], closed=False)
            g.box(-.31, -.31, 5.62, .31, .2, 5.78, G, faces='sewb'); g.loft([C(.20, 5.78), C(.33, 5.95)], G, closed=False)
    g.loft([dia(a, c, z) for a, c, z in ((2.0, .49, 5.94), (2.45, .36, 5.94), (2.48, .37, 6.08), (2.74, .40, 6.16), (2.76, .40, 6.26), (2.96, .42, 6.37), (2.96, .42, 6.42), (1.2, .3, 6.45))], [G] * 6 + [D])
    blk = lambda l, w, c, z: [(x, y, z) for x, y in ((w - c, -l), (w, c - l), (w, l - c), (w - c, l), (c - w, l), (-w, l - c), (-w, c - l), (c - w, -l))]                # long block with cut corners, its short side to the front
    with g.at(rot=45):
        g.loft([blk(l, w, c, z) for l, w, c, z in ((2.28, 1.29, .73, 6.42), (2.28, 1.29, .73, 6.90), (1.97, .98, .60, 7.20), (1.95, .96, .60, 7.82), (2.10, 1.11, .66, 7.90), (2.24, 1.25, .71, 7.98), (2.24, 1.25, .71, 8.12))], G, None, G)
        g.loft([blk(1.95, .88, .55, 8.12), blk(1.95, .88, .55, 8.48)], 'green', None, 'green')
        with g.at(.24, -(2.0 + .49) / math.sqrt(2) - .03, 4.52):             # bronze plaque on the south-east side
            o = [(-.60, 0), (.60, 0), (.68, .10), (.62, .74), (-.62, .74), (-.68, .10)]; g.face([(x, -.04, z) for x, z in o], 'green'); strip(g, o[3:] + o[:1], -.04, o[3:] + o[:1], .06, 'green')
            for x in (-.14, .14):
                g.face([(x + .13 * math.cos(TAU * i / 6), -.05, .84 + .13 * math.sin(TAU * i / 6)) for i in range(6)], 'green')
            g.face([(-.09, -.06, .90), (.09, -.06, .90), (0, -.06, 1.24)], 'green')
            for z in (.30, .43, .55):
                quad(g, -.36, z, .36, z + .035, 'metal', -.07)
    with g.at(0, 0, 8.48, rot=48.7):
        rider(g)


def rider(g):
    """Coordinates (left, forward, up) come from three photos and the drone's view solved together."""
    B = 'green'
    limb(g, [(0, -1.40, 2.66, .18, .34), (0, -1.14, 2.56, .47, .64), (0, -.50, 2.50, .58, .74), (0, .35, 2.40, .56, .70), (0, 1.10, 2.42, .57, .74), (0, 1.72, 2.50, .54, .78), (0, 2.20, 2.58, .41, .57), (0, 2.52, 2.62, .07, .10)], B, 8)
    limb(g, [(0, 1.62, 2.90, .36, .72), (-.06, 1.94, 3.42, .29, .54), (-.18, 2.12, 3.90, .24, .43), (-.34, 2.22, 4.34, .19, .30), (-.46, 2.22, 4.64, .10, .15)], B, 7, (0, 1))                 # neck
    limb(g, [(-.36, 2.22, 4.62, .13, .13), (-.56, 2.33, 4.44, .20, .27), (-.78, 2.41, 4.14, .16, .22), (-.96, 2.47, 3.86, .115, .145), (-1.08, 2.50, 3.67, .11, .12)], B, 7, side=(.31, -.95, 0))      # head, turned to the right
    for a, b, c, d in ((-.42, 2.10, -.66, 2.22), (-.40, 2.36, -.50, 2.48)):
        limb(g, [(a, b, 4.60, .06, .05), ((a + c) / 2, (b + d) / 2, 4.76, .06, .04), (c, d, 4.92, .012, .012)], B, 4, (0, 1))
    limb(g, [(.06, 1.30, 3.30, .05, .12), (.04, 1.52, 3.85, .06, .17), (-.08, 1.72, 4.40, .06, .15), (-.28, 1.98, 4.74, .05, .09)], B, 4)                          # mane
    for pts in (((.30, 1.90, 2.20, .25, .30), (.28, 2.32, 1.96, .17, .20), (.18, 2.74, 1.55, .12, .14), (.17, 2.60, 1.20, .085, .09), (.15, 2.40, .92, .115, .125), (.08, 2.20, .78, .17, .17), (.02, 2.12, .50, .13, .13)),
                ((-.34, 1.50, 2.15, .25, .32), (-.42, 1.43, 1.62, .15, .18), (-.50, 1.33, 1.22, .115, .13), (-.44, 1.26, .74, .085, .095), (-.40, 1.20, .34, .11, .12), (-.44, 1.42, 0, .17, .21)),
                ((-.32, -.84, 2.15, .28, .48), (-.36, -1.04, 1.66, .20, .33), (-.35, -1.56, 1.27, .11, .14), (-.32, -1.62, .86, .09, .10), (-.31, -1.68, .42, .11, .12), (-.41, -1.44, 0, .17, .21)),
                ((.32, -.55, 2.15, .28, .48), (.42, -.40, 1.64, .20, .32), (.48, -.76, 1.13, .11, .14), (.42, -.46, .68, .09, .10), (.34, -.16, .30, .11, .12), (.28, .06, 0, .17, .21))):
        limb(g, pts, B, 5, (0, 1))
    limb(g, [(0, -1.10, 3.12, .12, .14), (-.05, -1.42, 3.32, .17, .14), (-.12, -1.80, 2.92, .24, .22), (-.20, -1.92, 2.30, .28, .29), (-.32, -1.98, 1.68, .32, .33), (-.50, -2.16, 1.12, .24, .24), (-.84, -2.68, .52, .06, .06)], B, 6)      # tail
    # the khan: long coat over the saddle, wide right sleeve, tall hat with a brim
    limb(g, [(0, .42, 2.98, .52, .52), (0, .46, 3.40, .46, .42), (0, .48, 3.72, .41, .34), (0, .50, 4.22, .52, .37), (0, .50, 4.56, .43, .27), (0, .50, 4.76, .15, .15)], B, 8, (0, 1))
    limb(g, [(0, .51, 4.70, .13, .14), (0, .56, 4.94, .205, .22), (0, .54, 5.24, .19, .20)], B, 7, (0, 0)); limb(g, [(0, .76, 5.0, .10, .06), (0, .76, 4.72, .04, .03)], B, 4)
    limb(g, [(0, .50, 5.18, .20, .21), (0, .50, 5.34, .41, .42), (0, .50, 5.41, .39, .40), (0, .50, 5.40, .22, .23), (0, .50, 5.86, .21, .22), (0, .50, 5.99, .04, .04)], B, 8)
    for s in (-1, 1):
        limb(g, [(s * .28, .52, 3.16, .28, .28), (s * .72, 1.04, 3.05, .19, .22), (s * .86, 1.06, 2.50, .15, .21), (s * .90, .96, 2.06, .10, .14), (s * .96, 1.22, 1.90, .07, .07)], B, 6)
        limb(g, [(s * .44, .30, 3.24, .17, .40), (s * .68, .30, 2.60, .09, .44), (s * .76, .28, 1.92, .06, .48)], B, 5, (0, 0))                                          # skirts of the coat on the flanks
    A = lambda t, z, a, b: (-.36 - .846 * t, .48 + .533 * t, z, a, b)        # right arm: t metres from the shoulder
    limb(g, [A(0, 4.32, .38, .22), A(.55, 4.36, .37, .22), A(1.10, 4.48, .26, .18), A(1.45, 4.62, .12, .12)], B, 6, side=(0, 0, 1)); limb(g, [A(1.40, 4.68, .07, .06), A(1.75, 4.72, .08, .06)], B, 4)
    limb(g, [A(1.70, 4.70, .03, .03), A(2.18, 4.64, .03, .03)], B, 4, (0, 0)); limb(g, [A(2.12, 4.65, .05, .05), A(2.22, 4.64, .10, .10), A(2.32, 4.63, .05, .05)], B, 5)
    limb(g, [(.42, .50, 4.40, .15, .17), (.62, .56, 3.90, .13, .14), (.36, 1.10, 3.60, .08, .09)], B, 5, (0, 1)); limb(g, [(-.20, -.10, 3.30, .035, .035), (-.12, -1.06, 3.44, .05, .05)], B, 4)      # left arm; hilt of the sword


def build(hi=False):
    g = Geo(11)
    with g.at(0, -.9, .28):
        for s in (1, -1):
            with g.at(sx=s):
                pier(g); beside(g); wing(g, s < 0); rounded(g, s > 0); ends(g, s > 0)
        recess(g); entablature(g); attic(g); statues(g); pavilion(g); back(g); roofs(g); signs(g)
    with g.at(1.07, -89.5, 1.95, rot=-2):                                    # the monument follows the square, the station stands 2 degrees off it
        khan(g)
    return g
