"""Kazakh-British Technical University, the former House of Government of the Kazakh SSR (begun 1938, finished 1957, B. Rubanenko
and Simonov): a portico of eight white octagonal columns with Soviet stars in the capitals between two stone pylons, a heavy
dark cornice, two wings of 105 m, a round hall in the courtyard.

Levels and plan come from eight photos solved together with the OSM plan (see SOURCES.md); z counts from the paving under the
portico, x from the axis, y from the centre of the OSM outline. The front (-Y) looks south, to Tole Bi and the Old Square.
"""
import math
from kit import Geo, TAU, offset

ID = 'kbtu'
LIFT = 3.3                                                      # the portico stands on a podium, the site falls 4 % to the north
TERRAIN = True
META = dict(name_kk='Қазақстан-Британ техникалық университеті (бұрынғы Үкімет үйі)', name_ru='КБТУ (бывший Дом правительства)', name_en='Kazakh-British Technical University (former House of Government)',
            lat=43.255659, lon=76.943143, rotation_deg=5.827, height_m=28.7,
            osm_ids=['relation/3206854', 'way/1458055607', 'way/1458055608', 'way/1458055747'])
LAMP, MOON = '#ffdc8c', '#fff3df'
COLOURS = {'ground': ('#8d8780', 0, .95, None, 0),
           'wall': ('#dac6a8', 0, .85, '#ffdcb0', .22), 'wall3': ('#dac6a8', 0, .85, None, 0), 'wall2': ('#756753', 0, .90, '#c9a888', .08), 'attic': ('#dcc9ac', 0, .85, MOON, .80), 'amber': ('#d4bf9f', 0, .85, '#fff0c8', .56), 'crown': ('#97866f', 0, .85, MOON, .22),
           'floodlit': ('#e6e0d6', 0, .60, MOON, .36), 'crown2': ('#97866f', 0, .85, None, 0), 'soffit': ('#a39278', 0, .90, LAMP, .16), 'gold': ('#d0982a', .25, .60, '#ffc04a', .35), 'base': ('#723d2f', 0, .75, None, 0),
           'stone': ('#b48b78', 0, .85, None, 0), 'concrete': ('#ab9b90', 0, .95, None, 0), 'roof': ('#6f463b', .10, .65, None, 0), 'metal': ('#d2d4d2', .05, .55, None, 0), 'dark': ('#27201d', .10, .60, None, 0),
           'glass': ('#2f3b44', .15, .20, None, 0), 'window_lit': ('#3c4a52', .10, .25, '#ffc870', 1.5), 'frame': ('#6a3a24', 0, .60, None, 0), 'door': ('#c5883a', 0, .50, LAMP, .20), 'white': ('#e6e4de', 0, .55, '#fff0d0', .78),
           'blue': ('#1fa6b8', 0, .60, '#1fa6b8', .25), 'seat': ('#40211d', 0, .70, None, 0), 'rough': ('#976453', 0, .95, None, 0)}
SMOOTH = 24
EYE = LIFT - .25                                                # a passer-by on the square
SHOTS = {
    'front': dict(az=0, el=0, z=EYE, target=(0, -50, 18), dist=62, lens=26, shift=True, size=(1300, 800), sun=40),
    'side': dict(az=90, el=0, z=EYE - 1, target=(50, 12, 10), dist=105, lens=32, shift=True, size=(1200, 520), sun=40),
    'quarter': dict(az=-40, el=0, z=EYE, target=(-8, -44, 14), dist=78, lens=27, shift=True, size=(1200, 800), sun=66),
    'top': dict(target=(0, 6, 0), dist=300, lens=62, size=(820, 1000)),
    'night': dict(az=-14, el=0, z=EYE, target=(0, -48, 17.5), dist=70, lens=26, shift=True, size=(1200, 760), night=True),
    'close': dict(az=16, el=0, z=LIFT + 1.6, target=(2.5, -46, 9.6), dist=17, lens=17, shift=True, size=(1100, 1000), sun=30),
    'rear': dict(az=152, el=0, z=0, target=(6, 60, 9), dist=70, lens=24, shift=True, size=(1200, 760), sun=-40),
    'west': dict(az=-90, el=0, z=EYE - 1.5, target=(-52, -14, 9), dist=34, lens=20, shift=True, size=(1200, 760), sun=50),
    'air': dict(az=30, el=30, target=(2, 2, 8), dist=170, lens=36, size=(1200, 760)),
}

# -- parameters, metres --------------------------------------------------------------------------------------------------
XP, XPI, YP, YPB = 29.56, 25.90, -50.36, -47.94                 # pylons: outer and inner half width, front, back
YA, YAB, YC, YW = -49.70, -47.86, -48.73, -43.20                # attic front, back of the architrave, axis of the columns, back wall
XS, YS, YSB = 35.43, -43.26, -29.0                              # shoulders beside the portico: half width, front; rear of the front block
XW, XI, YF, YR = 52.40, 36.36, -37.91, 66.63                    # wings: outer and inner half width, front, rear
XB, YN, YB = 9.47, 25.30, 49.36                                 # rear portico: half width; connecting wings: north wall; front of the rear portico
COL = (2.855, 8.565, 14.275, 19.985); BAY = (5.71, 11.42, 17.13); XG = 23.42
Z0, ZC = -6.0, 21.35                                            # foot of the walls, ceiling of the portico
ROWS = ((.97, 3.17), (4.83, 7.08), (8.82, 11.10), (12.78, 15.05))
WING = [(XS, YF), (XW, YF), (XW, YR), (XI, YR), (XI, YN), (XB, YN), (XB, YB), (0, YB)]                          # half of the outline behind the front block
PQ = [(-XS, YSB), (-XS, YS), (-XP, YS), (-XP, YP), (-XPI, YP), (-XPI, YA), (XPI, YA), (XPI, YP), (XP, YP), (XP, YS), (XS, YS), (XS, YSB)]
SIDE = [-34.3 + 4.056 * k for k in range(25)]


# -- helpers -----------------------------------------------------------------------------------------------------------------
def shift(path, d):
    """plan path moved to its right hand by d, mitred corners"""
    out, n = [], len(path)
    for i, q in enumerate(path):
        N = []
        for a, b in (path[i - 1:i + 1] if i else (), path[i:i + 2] if i < n - 1 else ()) if 0 < i < n - 1 else ((path[0:2],) if i == 0 else (path[n - 2:n],)):
            L = math.dist(a, b); N.append(((b[1] - a[1]) / L, (a[0] - b[0]) / L))
        m = N[0] if len(N) == 1 else (N[0][0] + N[1][0], N[0][1] + N[1][1])
        k = d / (m[0] * N[0][0] + m[1] * N[0][1]); out.append((q[0] + m[0] * k, q[1] + m[1] * k))
    return out


def mould(g, path, prof, closed=False):
    """Sweep a profile [(out, z, slot of the step that begins here)] along a plan path with the outside on its right hand; slot = None skips."""
    P = [(offset(path, p[0]) if closed else shift(path, p[0])) for p in prof]; n = len(path)
    for j in range(len(prof) - 1):
        z0, z1, m = prof[j][1], prof[j + 1][1], prof[j][2]
        for i in range(n if closed else n - 1):
            k = (i + 1) % n; s = m[i] if isinstance(m, (list, tuple)) else m
            if s: g.face([(*P[j][i], z0), (*P[j][k], z0), (*P[j + 1][k], z1), (*P[j + 1][i], z1)], s)


def F(g, x0, x1, z0, z1, y, mat, uv=None): g.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], mat, uv)                # looks to -y
def E(g, y0, y1, z0, z1, x, mat, s=1): g.face([(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)][::s], mat)                    # looks to +x (s = -1: to -x)
def T(g, x0, x1, y0, y1, z, mat, s=1): g.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)][::s], mat)                    # looks up (s = -1: down)
def V(g, pts, y, mat): g.face([(x, y, z) for x, z in pts], mat)                                                                  # flat shape in a front plane


def win(g, c, z0, z1, hw, y, bars=2, lit=.30):
    """window: pane, brown mullion and transom; bars = 3 puts a whole brown frame behind four panes"""
    r, h = g.rnd.random(), max(0, (z0 + z1) / 54); m = 'window_lit' if g.rnd.random() < lit else 'glass'; uv = [(r, h)] * 4; zt = z1 - (z1 - z0) * .29
    if bars == 3:
        F(g, c - hw, c + hw, z0, z1, y, 'frame'); b = .08
        for p, q in ((c - hw + b, c - .045), (c + .045, c + hw - b)): F(g, p, q, z0 + b, zt - .045, y - .04, m, uv); F(g, p, q, zt + .045, z1 - b, y - .04, m, uv)
        return
    F(g, c - hw, c + hw, z0, z1, y, m, uv)
    if bars: F(g, c - .055, c + .055, z0, z1, y - .05, 'frame')
    if bars > 1: F(g, c - hw, c + hw, zt - .05, zt + .05, y - .09, 'frame')


def strip(g, x0, x1, c, hw, rows, z0, z1, y, mat, d=.18, bars=(3, 3, 2, 2, 2)):
    """wall from x0 to x1 with one column of real openings"""
    F(g, x0, c - hw, z0, z1, y, mat); F(g, c + hw, x1, z0, z1, y, mat); z = z0
    for (a, b), n in zip(rows, bars):
        F(g, c - hw, c + hw, z, a, y, mat); z = b
        for s in (1, -1): E(g, y, y + d, a, b, c - s * hw, mat, s)
        T(g, c - hw, c + hw, y, y + d, b, mat, -1); win(g, c, a, b, hw, y + d, n)
    F(g, c - hw, c + hw, z, z1, y, mat)


def teeth(g, a, b, out, z0, z1, pitch, mat):
    """row of dentils along a wall from a to b (outside on the right hand), drawn as a saw"""
    L = math.dist(a, b); n = max(1, round(L / pitch)); dx, dy = (b[0] - a[0]) / L, (b[1] - a[1]) / L; P = lambda u, z: (a[0] + dx * u + dy * out, a[1] + dy * u - dx * out, z); w = L / n
    for i in range(n): g.face([P(w * (i + .15), z0), P(w * (i + .85), z0), P(w * (i + .5), z1)][::1 if z1 > z0 else -1], mat)


def tip(g, ring, p, mat):
    """fan from a ring (counter-clockwise seen from the point) to the point"""
    for a, b in zip(ring, ring[1:] + ring[:1]): g.face([a, b, p], mat)


def flight(g, x0, x1, y, z, n, rise, run, mat='stone'):
    """n risers that go down towards -y from the edge (y, z)"""
    for i in range(n):
        F(g, x0, x1, z - rise * (i + 1), z - rise * i, y - run * i, mat); T(g, x0, x1, y - run * (i + 1), y - run * i, z - rise * (i + 1), mat)
    return y - run * n, z - rise * n


# -- portico -----------------------------------------------------------------------------------------------------------------
STAR = [(.36 * (1 if i % 2 else .42) * math.sin(TAU * (i + 1) / 10), .36 * (1 if i % 2 else .42) * math.cos(TAU * (i + 1) / 10)) for i in range(10)][::-1]
SHAFT = [(2.77, .365, 'floodlit'), (2.77, .53, 'floodlit'), (1.97, .94, 'floodlit'), (2.19, 1.04, 'floodlit'), (1.88, 1.22, 'floodlit'), (1.83, 17.18, None)]
NECK = [(1.83, 17.18, 'wall'), (2.07, 17.33, 'crown'), (1.98, 18.34, 'wall2'), (2.14, 18.40, 'wall2'), (2.14, 18.80, None)]                 # a bright ring first
HEAD = [(2.48, 19.60, 'crown'), (2.48, 19.85, 'wall2'), (2.75, 20.02, 'crown'), (3.06, 20.25, 'crown'), (3.10, 20.69, None)]


def column(g, x, half=False):
    """White octagonal column on a red granite block; half = the one that leans on a pylon and looks to -x."""
    with g.at(x, YC):
        k = .5412
        def ring(w, z, sq=False):
            h, t = w / 2, w * .2071
            if half: h = min(h, 1.22); return [(.1, h, z), (-h, h, z), (-h, -h, z), (.1, -h, z)] if sq else [(.1, h, z), (-t, h, z), (-h, t, z), (-h, -t, z), (-t, -h, z), (.1, -h, z)]
            return [(-h, -h, z), (h, -h, z), (h, h, z), (-h, h, z)] if sq else [(w * k * math.cos(TAU * (i + .5) / 8), w * k * math.sin(TAU * (i + .5) / 8), z) for i in range(8)]
        for prof, sq in ((SHAFT, False), (NECK, False), (HEAD, True)): g.loft([ring(w, z, sq) for w, z, _ in prof], [m for *_, m in prof[:-1]], closed=not half)
        g.box(-1.435, -1.435, 0, .1 if half else 1.435, 1.435, .365, 'base', faces='nswt' if half else 'nsewt'); T(g, -1.24, .1 if half else 1.24, -1.24, 1.24, 19.60, 'crown', -1)
        g.box(-1.06, -1.06, 18.80, .1 if half else 1.06, 1.06, 19.60, 'crown', faces='nsw' if half else 'nsew')
        for a in (-90, 0) if half else (0, 90, -90):                                                      # star between two scrolls
            with g.at(rot=a):
                V(g, [(u, 19.17 + v) for u, v in STAR] if not (half and a == 0) else [(u - .5, 19.17 + v) for u, v in STAR], -1.12, 'attic')
                for s in ((1, -1) if not (half and a == 0) else (-1,)):                                   # scroll: a light disc, a dark coil, an eye
                    c, n = s * .93, 6 if a else 8; disc = lambda r, k, y, m: V(g, [(c + r * math.cos(TAU * (i + .5) / k), 19.21 + r * 1.08 * math.sin(TAU * (i + .5) / k)) for i in range(k)], y, m)
                    disc(.35, n, -1.33, 'attic')
                    if a: disc(.17, 4, -1.38, 'wall2')
                    else: disc(.23, 7, -1.38, 'wall2'); disc(.13, 4, -1.43, 'attic')
        for sx in (1, -1) if not half else (-1,):
            for sy in (1, -1):
                with g.at(sx=sx, sy=sy): g.box(.56, .56, 18.80, 1.29, 1.29, 19.60, 'crown', faces='newb' if sy < 0 else 'sewb')      # the rear pair shows its front under the abacus
        if not half: F(g, -.17, .17, .72, 1.02, -1.26, 'dark'); T(g, -.17, .17, -1.26, -1.0, 1.02, 'dark')                              # floodlight on the base
        else:                                                                                             # the cut side shows behind the back of the pylon
            for y0, y1, z0, z1, m in ((1.435, 1.435, 0, .365, 'base'), (1.22, .94, .365, 1.22, 'floodlit'), (.94, .915, 1.22, 17.25, 'floodlit'), (.93, 1.06, 17.25, 18.80, 'crown'), (1.06, 1.22, 18.80, 20.69, 'crown')):
                g.face([(.1, YPB - YC, z0), (.1, y0, z0), (.1, y1, z1), (.1, YPB - YC, z1)], m)


def bay(g, c):
    """One bay of the back wall between two antae: the wall steps back to the windows."""
    with g.at(c, YW):
        rows = ((1.01, 3.07), (4.86, 7.23), (8.80, 11.20), (12.83, 15.40), (17.85, 19.36))
        if c: strip(g, -1.13, 1.13, 0, .85, rows, 0, ZC, 0, 'amber', bars=(2, 3, 2, 2, 2))
        else: strip(g, -1.13, 1.13, 0, .85, rows[2:], 7.2, ZC, 0, 'amber', bars=(3, 2, 2))
        z = 0 if c else 7.2
        for s in (1, -1):
            for x0, x1, y in ((1.13, 1.45, -.12), (1.45, 1.985, -.24)): F(g, *sorted((s * x0, s * x1)), z, 17.0, y, 'amber'); E(g, y, y + .12, z, 17.0, s * x0, 'amber', -s)
            F(g, *sorted((s * 1.13, s * 1.985)), 17.4, ZC, 0, 'amber')
        g.box(-1.985, -.34, 17.0, 1.985, 0, 17.4, 'amber', faces='sb')
        for z in (8.52, 12.52): F(g, -1.0, 1.0, z, z + .20, -.06, 'wall2')
        if c:
            g.box(-1.985, -.32, 4.03, 1.985, 0, 4.21, 'amber', faces='sbt'); g.box(-1.0, -.44, .78, 1.0, 0, .98, 'amber', faces='sewtb'); g.box(-.8, -.26, 0, .8, 0, .78, 'amber', faces='sew')
            V(g, [(-.86, 3.10), (.86, 3.10), (1.08, 3.86), (-1.08, 3.86)], -.04, 'attic')                  # arch stones of the ground floor
            for u in (-.51, -.17, .17, .51): F(g, u - .02, u + .02, 1.01, 3.07, .04, 'dark')
            for z in (1.35, 2.75): F(g, -.85, .85, z, z + .04, .08, 'dark')


def anta(g, c, sign):
    with g.at(c, YW):
        g.box(-1.02, -.60, 0, 1.02, 0, .365, 'base', faces='sewt')
        mould(g, [(-.87, 0), (-.87, -.40), (.87, -.40), (.87, 0)], [(.13, .365, 'amber'), (.13, .55, 'amber'), (0, 1.12, 'amber'), (0, 17.25, 'crown'), (.08, 17.30, 'crown'), (.05, 18.70, 'crown'), (.30, 19.85, 'crown'), (.34, ZC, None)])
        if sign: F(g, -.40, .40, 1.30, 2.40, -.46, sign)                                                  # notice board


def portal(g):
    """White marble porch of the main door."""
    with g.at(0, YW):
        y, m = -.46, 'white'; A = [(-1.38, 0), (-1.38, 6.37), (0, 6.79), (1.38, 6.37), (1.38, 0)]
        for s in (1, -1):
            F(g, *sorted((s * 1.38, s * 2.0)), 0, 6.37, y, m); V(g, [(s * 1.38, 6.37), (s * 2.0, 6.37), (s * 2.0, 7.29), (0, 7.29), (0, 6.79)][::s], y, m); E(g, y, -.40, 0, 7.29, s * 2.0, m, s)
            g.box(*sorted((s * 1.78, s * 2.03))[:1], y - .09, 0, sorted((s * 1.78, s * 2.03))[1], y, 7.38, m, faces='sew')
            g.box(sorted((s * 1.45, s * 2.12))[0], y - .22, 0, sorted((s * 1.45, s * 2.12))[1], y - .09, .42, 'base', faces='sewt')
            F(g, *sorted((s * .89, s * 1.38)), 0, 6.2, y + .30, m); V(g, [(s * .89, 5.97), (0, 6.23), (0, 6.79), (s * 1.38, 6.37), (s * 1.38, 6.2), (s * .89, 6.2)][::-s], y + .30, m)
            E(g, y + .30, y + .42, 0, 5.97, s * .89, m, -s)
            for z in (.62, 1.45, 2.28): F(g, *sorted((s * .14, s * .74)), z, z + .66, y + .36, 'frame'); F(g, *sorted((s * .21, s * .67)), z + .07, z + .59, y + .31, 'door')
            F(g, *sorted((s * .12, s * .76)), 3.10, 3.60, y + .36, 'frame'); F(g, *sorted((s * .06, s * .84)), .04, .40, y + .36, 'gold'); F(g, *sorted((0, s * .03)), 0, 3.0, y + .36, 'frame')
            for k in range(3):                                                                            # lattice of the window over the door
                u = -.89 + .59 * k; a, b = (u, 4.77), (u + .59, 5.97); w = .03
                V(g, [(s * (a[0] - w), a[1]), (s * (a[0] + w), a[1]), (s * (b[0] + w), b[1]), (s * (b[0] - w), b[1])][::s], y + .36, 'frame')
        F(g, -1.98, 1.98, 7.29, 7.38, y - .09, m); T(g, -2.03, 2.03, y - .09, 0, 7.38, m); T(g, -1.78, 1.78, y - .09, y, 7.29, m, -1)
        for p, q in zip(A, A[1:]): g.face([(p[0], y, p[1]), (p[0], y + .30, p[1]), (q[0], y + .30, q[1]), (q[0], y, q[1])], m)
        V(g, [(-.89, 4.77), (.89, 4.77), (.89, 6.10), (0, 6.36), (-.89, 6.10)], y + .42, 'glass'); F(g, -.89, .89, 3.84, 4.77, y + .30, m); T(g, -.89, .89, y + .30, y + .42, 3.84, m, -1)
        g.box(-1.15, y + .10, 3.86, 1.15, y + .30, 4.12, m, faces='sewtb'); F(g, -.89, .89, 0, 3.84, y + .42, 'door')


def passage(g):
    """Right end of the back wall: pointed gateway to the courtyard, two triple windows, balcony (the left end is its mirror)."""
    m, c = 'amber', XG
    with g.at(c, YW):
        a, b, D = 20.855 - c, XP - c, YSB - YW; O = [(-2.2, 0), (-2.2, 7.26), (-1.6, 8.45), (-1.6, 10.2), (0, 11.02), (1.6, 10.2), (1.6, 8.45), (2.2, 7.26), (2.2, 0)]
        for s, e in ((-1, a), (1, b)):
            F(g, *sorted((e, s * 2.2)), 0, 7.26, 0, m); V(g, [(s * 2.2, 7.26), (e, 7.26), (e, 8.45), (s * 1.6, 8.45)][::s], 0, m); F(g, *sorted((e, s * 1.6)), 8.45, 10.2, 0, m)
            V(g, [(s * 1.6, 10.2), (e, 10.2), (e, 12.5), (0, 12.5), (0, 11.02)][::s], 0, m)
            V(g, [(s * 1.62, 10.22), (s * 2.25, 10.85), (0, 12.05), (0, 11.05)][::s], -.05, 'attic')       # arch stones
            F(g, *sorted((s * .015, s * 2.15)), .05, 2.95, .66, 'dark')                                   # iron gate: closed panels with copper bosses, a lattice on top
            for z in (2.92, 3.86): F(g, *sorted((s * .015, s * 2.15)), z, z + .08, .54, 'dark')
            for k in range(6): u = s * (.18 + .38 * k); F(g, u - .03, u + .03, 2.95, 4.2, .60, 'dark'); V(g, [(u - .10, 4.2), (u + .10, 4.2), (u, 4.66)], .60, 'dark')
            for u in (s * .62, s * 1.64):
                for z in (.52, 1.49, 2.46, 3.43): V(g, [(u - .13, z), (u, z - .13), (u + .13, z), (u, z + .13)], .49, 'stone')
        # a vaulted recess, its inner wall with a rosette and the low passage under it
        d, hw, h = 6.1, 1.85, 6.45; C = lambda r, k: (r * math.sin(TAU * k), 9.05 + r * math.cos(TAU * k))
        for p, q in zip(O, O[1:]): g.face([(p[0], 0, p[1]), (p[0], d, p[1]), (q[0], d, q[1]), (q[0], 0, q[1])], 'wall2')
        V(g, O[::-1] + [(-hw, 0), (-hw, h), (hw, h), (hw, 0)], d, 'wall2'); T(g, -2.2, 2.2, .04, D, 0, 'concrete'); T(g, -hw, hw, d, D, h, 'wall2', -1)
        for s in (1, -1): E(g, d, D, 0, h, s * hw, 'wall2', -s)
        V(g, [C(1.5, -i / 10) for i in range(10)], d - .06, 'dark'); V(g, [C(.80, -i / 8) for i in range(8)], d - .12, 'soffit')
        for i in range(8): V(g, [C(.15, i / 8), C(.50, i / 8 + .045), C(.70, i / 8), C(.50, i / 8 - .045)], d - .18, 'dark')
        lights = ((-1.61, .25), (0, .86), (1.59, .25)); z = 12.5; xs = [a] + [c_ + t * h for c_, h in lights for t in (-1, 1)] + [b]
        for i in range(0, 8, 2): F(g, xs[i], xs[i + 1], 12.5, ZC, 0, m)
        for r0, r1 in ((12.9, 15.7), (18.14, 19.76), (ZC, ZC)):
            for c_, h in lights: F(g, c_ - h, c_ + h, z, r0, 0, m)
            z = r1
            if r0 == r1: break
            for c_, h in lights:
                for s in (1, -1): E(g, 0, .18, r0, r1, c_ - s * h, m, s)
                T(g, c_ - h, c_ + h, 0, .18, r1, m, -1); win(g, c_, r0, r1, h, .18, 2 if h > .5 else 0)
        F(g, -1.95, 1.95, 12.50, 12.70, -.06, 'wall2')
        # balcony of the fourth floor in the open end of the portico
        x0, x1 = 26.25 - c, XP - c - .1; g.box(x0, -1.35, 11.05, x1, 0, 11.35, 'wall', faces='sewtb'); win(g, 4.3, 11.35, 14.0, .55, -.05, 3)
        for u in (x0 + .5, x1 - .5): g.box(u - .16, -1.0, 10.45, u + .16, 0, 11.05, 'wall', faces='sewb')
        for z in (11.42, 12.30): F(g, x0, x1, z, z + .06, -1.30, 'dark'); E(g, -1.30, 0, z, z + .06, x0, 'dark', -1); E(g, -1.30, 0, z, z + .06, x1, 'dark')
        for k in range(9): u = x0 + (x1 - x0) * k / 8; F(g, u - .02, u + .02, 11.35, 12.30, -1.26, 'dark')


def portico(g):
    T(g, -XP, XP, YAB, YW, ZC, 'soffit', -1); F(g, -XPI, XPI, 20.65, 21.6, YA, 'wall'); T(g, -XPI, XPI, YA, YAB, 20.65, 'soffit', -1); g.face([(XPI, YAB, 20.65), (-XPI, YAB, 20.65), (-XPI, YAB, ZC), (XPI, YAB, ZC)], 'soffit')
    for c in (0, *BAY, *(-b for b in BAY)): bay(g, c)
    portal(g)
    for s in (1, -1):
        for i, c in enumerate(COL):
            column(g, s * c); anta(g, s * c, 'frame' if i else None); g.box(s * c - .62, YAB, 20.75, s * c + .62, YW, ZC, 'soffit', faces='ewb')
        with g.at(sx=s):
            column(g, XPI, True); passage(g); E(g, YS, YW, 0, ZC, XP, 'wall', -1)
            g.box(XPI, YP, 1.18, XP, YPB, 21.6, 'wall', faces='snew'); mould(g, [(XPI, YP), (XP, YP), (XP, YPB), (XPI, YPB)], [(.25, 0, 'base'), (.25, .98, 'base'), (.10, 1.18, 'wall'), (0, 1.30, None)], True)
            g.box(XP - 1.25, YPB, 20.65, XP, YS, 21.6, 'wall', faces='ewb')                               # beam from the pylon to the shoulder
            for k in range(9): z = 2.9 + 2.06 * k; F(g, XPI, XP, z, z + .04, YP - .05, 'wall2'); g.face([(XP + .05, YP, z), (XP + .05, YPB, z), (XP + .05, YPB, z + .04), (XP + .05, YP, z + .04)], 'wall2')     # joints of the stone courses
    F(g, 26.9, 28.0, 2.98, 3.58, YP - .10, 'dark'); F(g, -3.13, -2.58, 3.01, 3.49, YW - .46, 'dark'); F(g, -3.10, -2.60, 2.03, 2.38, YW - .46, 'wall2')                            # plaques


# -- attic and main cornice ----------------------------------------------------------------------------------------------
def attic(g):
    n = [22.9, 17.13, 11.42, 5.71, 0]; cs = [-c for c in n] + n[:-1][::-1]; hw = lambda c: 1.95 if abs(c) > 20 else 1.535; x = -XPI
    for c in cs:
        h, y = hw(c), YA; F(g, x, c - h, 22.05, 24.52, y, 'attic'); x = c + h
        for s in (1, -1):
            V(g, [(c + s * h, 23.65), (c + s * h, 24.52), (c, 24.52), (c, 24.07)][::s], y, 'attic'); E(g, y, y + .2, 22.05, 23.65, c - s * h, 'attic', s)
            g.face([(c - s * h, y, 23.65), (c - s * h, y + .2, 23.65), (c, y + .2, 24.07), (c, y, 24.07)][::s], 'attic')
            F(g, *sorted((c + s * (h + .36), c + s * (h + .43))), 22.05, 24.24, y - .04, 'crown')
        V(g, [(c - h, 22.05), (c + h, 22.05), (c + h, 23.65), (c, 24.07), (c - h, 23.65)], y + .2, 'attic'); F(g, c - h - .43, c + h + .43, 24.24, 24.30, y - .04, 'crown')
    F(g, x, XPI, 22.05, 24.52, YA, 'attic')
    with g.at(0, YA - .05, 23.0):                                                                         # state emblem
        P = [(1.03 * math.cos(TAU * i / 12), 1.03 * math.sin(TAU * i / 12)) for i in range(12)]
        for a, b in zip(P, P[1:] + P[:1]): g.face([(a[0], .2, a[1]), (b[0], .2, b[1]), (b[0], -.1, b[1]), (a[0], -.1, a[1])], 'gold')
        V(g, P, -.1, 'gold'); V(g, [(.36 * math.cos(TAU * i / 8), .1 + .36 * math.sin(TAU * i / 8)) for i in range(8)], -.18, 'blue')
        for i in range(8): a = TAU * (i + .5) / 8; V(g, [(.36 * math.cos(a - .2), .1 + .36 * math.sin(a - .2)), (.36 * math.cos(a + .2), .1 + .36 * math.sin(a + .2)), (.62 * math.cos(a), .1 + .62 * math.sin(a))], -.14, 'door')
        for s in (1, -1): V(g, [(s * .50, -.35), (s * .82, .10), (s * .72, .52), (s * .58, .10)][::s], -.14, 'door')
        F(g, -.42, .42, -.86, -.66, -.14, 'blue')


def cornice(g):
    plain = ['attic'] * 5 + [None] + ['attic'] * 5
    mould(g, PQ, [(0, 21.60, 'wall2'), (.12, 21.64, 'wall2'), (.31, 21.95, 'wall2'), (.31, 22.03, 'wall2'), (0, 22.05, plain), (0, 24.52, 'crown'), (.12, 24.54, 'crown'), (.12, 24.86, 'crown'), (.28, 24.96, 'crown'), (.30, 25.10, 'wall2'),
                  (.30, 25.84, 'crown'), (1.12, 25.86, 'crown'), (1.14, 26.02, 'crown'), (1.34, 26.60, 'roof'), (1.40, 26.62, 'roof'), (1.40, 26.71, None)])
    run = {0: (.26, -.1), 1: (-.9, -.55), 2: (.55, -.1), 3: (-.9, .9), 5: (.75, -.75), 7: (-.9, .9), 8: (.1, -.55), 9: (.55, .9), 10: (.1, -.26)}     # where the modillions of a side begin and end
    for i, (a, b) in enumerate(zip(PQ, PQ[1:])):
        if i not in run: continue
        L = math.dist(a, b); u0, u1 = run[i][0], L + run[i][1]; n = max(1, round((u1 - u0) / (1.16 if i == 5 else 1.10))); w = (u1 - u0) / n; teeth(g, a, b, .17, 24.55, 24.84, .58, 'wall2')
        with g.at(*a, 0, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))):
            for k in range(n + 1):
                u = u0 + w * k; g.box(u - .2, -1.02, 25.14, u + .2, -.30, 25.84, 'attic', faces='sewb')
                if k < n and i in (1, 3, 5, 7, 9): u += w / 2; V(g, [(u, 25.24), (u + .22, 25.47), (u, 25.70), (u - .22, 25.47)], -.36, 'crown')
    out, h = shift(PQ, 1.40), 28.2; q = [(-33.6, YSB), (-33.6, -41.4), (-28, -41.4), (-28, -48.9), (-27, -48.9), (-26.3, -48.9)]; inn = q + [(-x, y) for x, y in q[::-1]]
    g.loft([[(*p, 26.71) for p in out], [(*p, h) for p in inn]], 'roof', closed=False)
    g.face([(-28, -48.9, h), (28, -48.9, h), (28, YSB, 25.4), (-28, YSB, 25.4)], 'roof'); z = 28.2 - 2.8 * 7.5 / 19.9
    for s in (1, -1):
        with g.at(sx=s):
            T(g, 28, 33.6, -41.4, YSB, h, 'roof'); g.face([(28, YSB, 25.4), (28, -41.4, z), (28, -41.4, h), (28, YSB, h)], 'roof'); g.face([(36.83, YSB, 26.71), (XS, YSB, 24.5), (28, YSB, 24.5), (28, YSB, h), (33.6, YSB, h)], 'wall2')
            for x, y in ((6.2, -34.0),): g.loft([[(x - 1.3, y - 2.2, 26.1), (x + 1.3, y - 2.2, 26.1), (x + 1.3, y + 2.2, 25.5), (x - 1.3, y + 2.2, 25.5)], [(x, y - 1.6, 27.5), (x + .01, y - 1.6, 27.5), (x + .01, y + 2.2, 27.5), (x, y + 2.2, 27.5)]], 'roof')
            for x, y in ((12.5, -40), (17.8, -34), (22.6, -36.5), (3.2, -38)): z1 = 28.2 - 2.8 * (y + 48.9) / 19.9; g.box(x - .3, y - .3, z1 - .2, x + .3, y + .3, z1 + .75, 'base', faces='nsewt')
            g.tube((27.4, -47.6, 28), (27.4, -47.6, 30.7), .07, 3, 'metal')                              # stub of the old corner flagpole
    # railing, flag
    path = [(-33.5, YSB), (-33.5, -41.5), (-28.1, -41.5), (-28.1, -48.8), (28.1, -48.8), (28.1, -41.5), (33.5, -41.5), (33.5, YSB)]
    for i, (a, b) in enumerate(zip(path, path[1:])):
        L = math.dist(a, b); n = round(L / 2.86); P = lambda u, z: (a[0] + (b[0] - a[0]) * u / L, a[1] + (b[1] - a[1]) * u / L, z)
        for z0, z1 in ((28.40, 28.45), (29.40, 29.47)): g.face([P(0, z0), P(L, z0), P(L, z1), P(0, z1)], 'metal')
        for k in range(n + 1):
            u = L * k / n; g.face([P(u - .045, h), P(u + .045, h), P(u + .045, 29.40), P(u - .045, 29.40)], 'metal')
            if i == 3:
                for s in (1, -1): g.face([P(u, 29.0), P(u + s * .34, 29.36), P(u + s * .27, 29.40), P(u, 29.09)], 'metal')
                if k < n:
                    for j in (1, 2): v = u + L / n * j / 3; g.face([P(v - .022, 28.45), P(v + .022, 28.45), P(v + .022, 29.40), P(v - .022, 29.40)], 'metal')
    g.tube((0, -48.5, 27.9), (0, -48.5, 41.0), .09, 5, 'metal', .05)
    W = [(.06, 0, 0), (.95, .22, -.12), (1.85, -.10, -.42), (2.75, .16, -.62)]
    for p, q in zip(W, W[1:]): g.face([(p[0], -48.5 + p[1], 38.9 + p[2]), (q[0], -48.5 + q[1], 38.9 + q[2]), (q[0], -48.5 + q[1], 40.7 + q[2]), (p[0], -48.5 + p[1], 40.7 + p[2])], 'blue')
    V(g, [(1.35 + .32 * math.cos(TAU * i / 6), 39.55 + .32 * math.sin(TAU * i / 6)) for i in range(6)], -48.62, 'gold')


# -- shoulders and wings ----------------------------------------------------------------------------------------------------
def shoulder(g):
    rows = ((1.10, 3.15), (4.83, 7.18), (8.92, 11.22), (12.94, 15.65), (18.10, 20.0)); path = [(XP, YS), (XS, YS), (XS, YF)]
    strip(g, XP, XS, 31.73, .705, rows, 1.0, 21.6, YS, 'wall', .2)
    with g.at(XS, 0, 0, 90): strip(g, YS, YF, -40.5, .6, rows, 1.0, 21.6, 0, 'wall', .2); F(g, YF, YSB, 20.4, 21.6, 0, 'attic')
    mould(g, path, [(.14, Z0, 'base'), (.14, 1.0, 'base'), (0, 1.10, None)])
    for z0, z1 in ((4.05, 4.64), (17.03, 17.64)): mould(g, path, [(0, z0, 'wall'), (.10, z0 + .08, 'wall'), (.14, z1 - .06, 'wall'), (0, z1, None)])
    g.box(30.6, YS - .4, .80, 32.86, YS, 1.0, 'wall', faces='sewtb')


def axes(g, us, a, b, rich=False, door=(), lit=False):
    """Window axes of a wing. Wall plane y = 0 looks to -y; every axis is a shallow slot with four windows, spandrels between them and a stepped hood."""
    hw, d, lo = .765, .20, .46; us = sorted(us); W, S, B = ('wall', 'soffit', 'wall3') if lit else ('wall3', 'concrete', 'wall3')      # lamps reach only the front, the balustrades stay in the shade of the piers
    for p, q in zip([a] + [u + hw for u in us], [u - hw for u in us] + [b]):
        F(g, p, q, lo, 15.05, 0, W); F(g, p, q, 14.06, 14.66, -.05, S)                         # carved frieze of the flat piers
        if rich:
            g.box(p, -.12, 14.72, q, 0, 15.05, W, faces='sb'); n = max(1, round((q - p) / .8)); w = (q - p) / n
            for i in range(n): x = p + w * (i + .5); V(g, [(x, 14.12), (x + .27, 14.36), (x, 14.60), (x - .27, 14.36)], -.10, 'wall2')
    for u in us:
        z = lo; rows = ROWS
        if u in door: z, rows = 4.62, ROWS[1:]
        for s in (1, -1): E(g, 0, d, z, 15.05, u - s * hw, W, s)
        T(g, u - hw, u + hw, 0, d, 15.05, W, -1)
        for r0, r1 in rows: F(g, u - hw, u + hw, z, r0, d, W); z = r1; win(g, u, r0, r1, hw, d, 3 if rich and r0 < 8 else 2 if rich or r0 < 8 and u < 30 else 1)
        F(g, u - hw, u + hw, 12.40, 12.62, d - .06, 'wall2')
        if rich:
            for k in range(3): w, z = .88 + .15 * k, 15.10 + .25 * k; g.box(u - w, -.06 * (k + 1), z, u + w, 0, z + .25, W, faces='sb')
            V(g, [(u + .30 * math.cos(TAU * i / 6), 3.98 + .30 * math.sin(TAU * i / 6)) for i in range(6)], d - .06, 'wall2')
            g.box(u - 1.05, -.52, .74, u + 1.05, 0, .90, B, faces='sewt'); F(g, u - 1.05, u + 1.05, -.22, -.06, -.50, B); F(g, u - 1.0, u + 1.0, -.10, .74, -.34, 'wall2')      # balustrade under the lowest window
            for k in range(7): v = u - .93 + .31 * k; F(g, v - .08, v + .08, -.06, .74, -.46, B)
        else: g.face([(u - .82, -.03, 15.12), (u + .82, -.03, 15.12), (u + 1.16, -.20, 15.84), (u - 1.16, -.20, 15.84)], W)
        if u not in door: win(g, u, -1.75, -.80, .8, -.18, 1, .15)


PLINTH = [(.14, Z0, 'base'), (.14, -.57, 'base'), (.24, -.55, 'wall'), (.24, -.22, 'wall'), (.09, -.14, 'wall'), (.09, .38, 'wall'), (0, .46, None)]


def plates(g, us, rows, y=-.05, hw=.75, bars=1):
    for u in us:
        for r0, r1 in rows: win(g, u, r0, r1, hw, y, bars)


def rails(g, path, z0, z1, pitch):
    """light railing: two bars and posts (none at the very end of the path)"""
    for a, b in zip(path, path[1:]):
        L = math.dist(a, b); n = round(L / pitch); P = lambda u, z: (a[0] + (b[0] - a[0]) * u / L, a[1] + (b[1] - a[1]) * u / L, z)
        for h in (z1 - .5, z1): g.face([P(0, h - .05), P(L, h - .05), P(L, h), P(0, h)], 'metal')
        for k in range(n): u = L * k / n; g.face([P(u - .04, z0), P(u + .04, z0), P(u + .04, z1), P(u - .04, z1)], 'metal')


def gate(g, c, hw, zs, za, z1, a, b, y, mat):
    """wall from a to b with a pointed gateway at c, looks to -y"""
    F(g, a, c - hw, z1[0], z1[1], y, mat); F(g, c + hw, b, z1[0], z1[1], y, mat)
    for s in (1, -1): V(g, [(c + s * hw, zs), (c + s * hw, z1[1]), (c, z1[1]), (c, za)][::s], y, mat)


def wing(g):
    """East half of everything behind the front block (the west half is its mirror)."""
    with g.at(0, YF): axes(g, (37.2, 41.1, 45.0, 48.9), XS, XW, True, lit=True); F(g, 42.75, 43.35, 17.63, 18.09, -.05, 'dark')
    with g.at(XW, 0, 0, 90): axes(g, SIDE, YF, YR, door=SIDE[5:8])
    with g.at(0, YR, 0, 180):
        axes(g, (-48.5, -44.5, -40.5), -XW, -XI, True)
        for u in (-46.5, -42.5): F(g, u - .3, u + .3, 17.63, 18.09, -.05, 'dark')
    K = ['crown'] + ['crown2'] * 6                                                                        # at night the lamps light the front only
    mould(g, WING, [(0, 15.05, ['wall'] + ['wall3'] * 4 + [None] * 2), (0, 16.91, 'wall2'), (.08, 16.95, 'wall2'), (.08, 17.17, None), (0, 17.17, ['attic'] + ['wall3'] * 6), (0, 18.90, K), (.12, 18.94, K), (.12, 19.42, K), (.38, 19.52, K),
                    (.42, 19.95, 'wall2'), (.74, 20.60, 'roof'), (.80, 20.62, 'roof'), (.80, 20.72, None)])
    for i, p in ((0, .62), (1, .95), (2, .80), (5, 1.2), (6, .62)): teeth(g, WING[i], WING[i + 1], .17, 19.38, 18.98, p, 'wall2')
    mould(g, WING[:5], [(o, z, ['wall'] + ['wall3'] * 3 if m == 'wall' else m) for o, z, m in PLINTH]); rails(g, shift(WING[:4], .45), 20.72, 21.75, 4.8); rails(g, shift(WING[4:], .45), 20.72, 21.75, 4.8)
    with g.at(XI, 0, 0, -90): F(g, -YR, -YN, .46, 15.05, 0, 'wall3'); plates(g, [-y for y in SIDE[16:]], ROWS, bars=0)     # side of the rear yard
    # connecting wing with its gateway
    c, hw = XG, 1.85; N = [(-hw, 0), (-hw, 6.85), (0, 7.80), (hw, 6.85), (hw, 0)]; top = ((13.70, 16.0),)
    with g.at(0, YN, 0, 180):
        gate(g, -c, hw, 6.85, 7.80, (-1.6, 15.05), -XI, -XB, 0, 'wall3'); plates(g, (-33.5, -30.3, -27.1, -19.8, -16.2, -12.6), ROWS); plates(g, (-c,), ROWS[2:])
        for t in (1.45, -1.45): plates(g, (-c + t,), ROWS[2:], hw=.3, bars=0)
    for p, q in zip(N, N[1:]):
        f = lambda v, y: (c + v[0], y, v[1] if v[1] else (-1.5 if y > 20 else -.05)); g.face([f(p, 14.4), f(p, YN), f(q, YN), f(q, 14.4)], 'wall2')
    g.face([(c - hw, 14.4, -.05), (c + hw, 14.4, -.05), (c + hw, YN, -1.5), (c - hw, YN, -1.5)], 'concrete')
    # courtyard: plain walls, flat windows, a terracotta band between those of the top floor, eaves at 17.5
    z0, z1, court = -.05, 17.4, tuple((5.9 + 3.92 * k, 8.2 + 3.92 * k) for k in range(3)); T(g, XB, XI, YSB, 14.4, z0, 'concrete'); E(g, 0, 14.4, z0, z1, 11.4, 'wall'); E(g, YSB, -18, z0, 16.9, XB, 'wall')
    with g.at(0, 14.4): gate(g, c, hw, 6.85, 7.80, (z0, z1), 11.4, XI, 0, 'wall'); F(g, 11.6, XI, 13.70, 16.0, -.05, 'stone'); plates(g, (14.4, 18.2, 27.5, 30.6, 33.8), court, -.10, bars=0); plates(g, (c,), court[1:], -.10, bars=0)
    with g.at(XI, 0, 0, -90): F(g, -14.4, -YSB, z0, z1, 0, 'wall'); F(g, -14.2, -YSB, 13.70, 16.0, -.05, 'stone'); plates(g, [-y for y in SIDE[2:12]], court, -.10, bars=0)
    with g.at(0, YSB, 0, 180): plates(g, (-33.2, -29.4, -18.6, -14.8, -11.2), court + ((17.9, 20.1),), bars=0)
    g.face([(x, YSB, z) for x, z in ((XI, z0), (c + hw, z0), (c + hw, 6.45), (c - hw, 6.45), (c - hw, z0), (XB, z0), (XB, 25.4), (28, 25.4), (28, 24.5), (XS, 24.5), (XS, 18.9), (XI, 18.9))], 'wall')      # with the end of the passage
    # roofs fall from the street to the courtyard, the rear part is flat
    o, i, z, e = XW + .8, XI - .4, 20.72, 17.4; y0, y1, yc = YF - .8, YN + .8, 14.0
    g.face([(XS, y0, z), (o, y0, z), (i, -21.5, e), (XS, YSB, 18.9)], 'roof'); g.face([(o, y0, z), (o, y1, z), (i, yc, e), (i, -21.5, e)], 'roof'); g.face([(o, y1, z), (XB, y1, z), (XB, yc, e), (i, yc, e)], 'roof')
    T(g, XI - .8, o, y1, YR + .8, z, 'roof')
    for x, y, h in ((49.5, -20, 19.4), (48, 6, 19.1), (26, 21, 18.9)): g.box(x - .55, y - .55, h, x + .55, y + .55, h + 1.7, 'base' if y > 0 else 'metal', faces='nsewt')


def hall(g):
    """Round assembly hall between the courtyards, its lantern and the roof of the block behind it."""
    n, y = 18, -6.8; g.revolve([(15, -.05), (15, 16.6), (15.9, 16.95), (8.4, 19.4), (8.4, 19.75), (8.4, 22.05), (8.9, 22.42)], n, ['wall', 'crown2', 'roof', 'metal', 'glass', 'metal'], 0, y)
    tip(g, [(8.9 * math.cos(TAU * k / n), y + 8.9 * math.sin(TAU * k / n), 22.42) for k in range(n)], (0, y, 25.24), 'roof')
    for k in range(n): a = TAU * k / n; g.tube((8.42 * math.cos(a), y + 8.42 * math.sin(a), 19.7), (8.42 * math.cos(a), y + 8.42 * math.sin(a), 22.1), .11, 3, 'metal') if k % 2 else None
    F(g, 0, .35, 19.3, 23.2, y - 9.0, 'metal'); F(g, -1.6, -1.25, 19.3, 23.2, y - 9.0, 'metal'); T(g, -XB, XB, YSB, -20, 16.95, 'roof')
    g.face([(XB, YSB, 16.9), (-XB, YSB, 16.9), (-XB, YSB, 25.4), (XB, YSB, 25.4)], 'wall')                # back wall of the front block above that roof
    e, z = XB + .8, 20.72
    for s in (1, -1):
        for f in ([(0, 1.7, 19.6), (11.8, 2.0, 16.9), (11.8, 14.0, 17.3), (XB, 18.6, 18.0), (0, 41.8, 20.5)], [(XB, 18.6, 18.0), (9.2, YB - .2, z), (0, 41.8, 20.5)]): g.face([(s * x, y_, h) for x, y_, h in f][::s], 'roof')
        E(g, 14.0, YN, 17.2, z, s * XB, 'wall3', -s); E(g, YN, YB - .2, 17.2, z, s * 9.25, 'wall3', -s); T(g, *sorted((s * 9.2, s * e)), YN, YB - .2, z, 'roof')
    g.face([(9.2, YB - .2, z), (-9.2, YB - .2, z), (0, 41.8, 20.5)], 'roof'); T(g, -e, e, YB - .2, YB + .8, z, 'roof')


def rear(g):
    """North portico: four octagonal columns before three doors with white surrounds."""
    fl, zt, yb = -1.35, 15.70, 43.4
    with g.at(0, 0, 0, 180):
        T(g, -XB, XB, -YB - .3, -yb, fl, 'concrete'); F(g, -XB, XB, -1.6, fl, -YB - .3, 'stone'); T(g, -XB, XB, -YB, -yb, zt, 'crown2', -1); F(g, -XB, XB, zt, 16.91, -YB, 'wall3')
        F(g, -XB, -8.565, fl, zt, -yb, 'wall3'); F(g, 8.565, XB, fl, zt, -yb, 'wall3')
        for u in (-5.71, 0, 5.71):
            strip(g, u - 2.855, u + 2.855, u, .85, ((fl, 1.85), (3.1, 8.2), (12.0, 14.3)), fl, zt, -yb, 'wall3', .3, (3, 3, 2))
            for s in (1, -1): x0, x1 = sorted((u + s * .85, u + s * 1.3)); g.box(x0, -yb - .14, fl, x1, -yb, 2.4, 'metal', faces='sew')
            F(g, u - .85, u + .85, 1.85, 2.4, -yb - .14, 'metal')
        for u in (-8.565, -2.855, 2.855, 8.565):
            with g.at(u, -YB + 1.25):
                R = lambda w, z: [(w * .5412 * math.cos(TAU * (i + .5) / 8), w * .5412 * math.sin(TAU * (i + .5) / 8), z) for i in range(8)]
                g.loft([R(2.0, fl), R(1.50, fl + .55), R(1.42, 13.6), R(1.62, 14.6), R(2.15, 15.25)], ['metal'] * 2 + ['crown2'] * 2); g.box(-1.12, -1.12, 15.25, 1.12, 1.12, zt, 'crown2', faces='nsewb')
    for s in (1, -1):
        with g.at(sx=s):
            E(g, yb, YB, zt, 16.91, XB, 'wall3')
            with g.at(XB, 0, 0, 90):
                for a, b, u in ((YN, 34.2, 31.6), (34.2, yb, 37.4)): strip(g, a, b, u, .8, ((2.9, 7.5), (11.1, 14.5)), -1.6, 16.91, 0, 'wall3', .25, (3, 2))
                g.box(40.6, -.25, -1.6, yb, 0, zt, 'wall3', faces='sewt')


# -- ground ---------------------------------------------------------------------------------------------------------------------
def terrace(g):
    """Platform, wide steps with benches, ramps to both sides."""
    T(g, -34, 34, -53.35, YS + .1, 0, 'stone'); y1, zl = -54.2, -.52
    for a, b in ((-25.3, -9.9), (-7.3, 7.3), (9.9, 25.3)): flight(g, a, b, -53.35, 0, 4, .13, .2125)
    T(g, -42, 42, -60.8, y1, zl, 'concrete'); y, z = flight(g, -10.5, 10.5, -60.8, zl, 7, .126, .386); T(g, -11.6, 11.6, -65.1, y, z, 'concrete'); F(g, -11.6, -10.5, -3, z, y, 'stone'); y, z = flight(g, -11.6, 11.6, -65.1, z, 4, .1375, .225); F(g, -11.6, 11.6, -3, z, y, 'stone')
    for s in (1, -1):
        with g.at(sx=s):
            g.box(7.3, y1, zl, 9.9, -53.35, .06, 'stone', faces='sewt'); g.box(25.3, y1, zl, 34, -53.35, .06, 'stone', faces='swet'); E(g, y1, YS, Z0, 0, 34, 'stone')
            g.revolve([(.34, .06), (.66, .50), (.62, .56)], 8, 'metal', 8.6, -53.8, cap1='dark')          # planters: white concrete, dark at night
            for x in (27.6, 31.2): g.box(x - .9, -52.9, 0, x + .9, -52.2, .5, 'metal', faces='nsewt')
            # benches of dark slats and granite boxes in three staggered rows
            for r, (y, z) in enumerate(((-60.8, zl), (-63.0, -1.0), (-65.2, -1.48))):
                F(g, 10.5 if r < 2 else 11.6, 33, z - .48, z, y, 'stone'); T(g, 10.5 if r < 1 else 11.6, 33, y - 2.2, y, z - .48, 'concrete')
                x = 10.9 + 1.7 * ((r * 2) % 3)
                for k, (w, m) in enumerate(((5.6, 'seat'), (2.0, 'stone'), (4.8, 'seat'), (1.8, 'stone'), (4.6, 'seat'))):
                    if x + w < 33: g.box(x, y - .95, z - .48, x + w, y, z + (.02 if m == 'seat' else .1), m, faces='sewt' if m == 'stone' else 'st' + ('w' if not k else 'e' if k == 4 else ''))
                    if m == 'stone': g.face([(x + w, y, z), (x, y, z), (x, y, z + .1), (x + w, y, z + .1)], m)
                    x += w
            F(g, 11.6, 33, -3, -1.96, -67.4, 'stone'); g.face([(33, y, z) for y, z in ((-67.4, Z0), (-60.8, Z0), (-60.8, -.70), (-63, -1), (-63, -1.48), (-65.2, -1.48), (-65.2, -1.96), (-67.4, -1.96))], 'stone')
            flight(g, 33, 35, -60.8, zl, 8, .18, .6)
            g.box(35, -67.2, -4, 41.6, -60.8, -.28, 'stone', faces='sewn', top='concrete'); T(g, 35.35, 41.25, -66.85, -61.15, -.24, 'seat'); T(g, 35, 41.6, -67.2, -60.8, -.28, 'stone')
            # ramp down to the side street
            x0, x1, zr = 42, 67, -2.25; g.face([(x0, -60.5, zl), (x1, -60.5, zr), (x1, y1, zr), (x0, y1, zl)], 'concrete')
            for a, b in ((-60.8, -60.5), (y1, y1 + .3)):
                for y, n in ((a, 1), (b, -1)): g.face([(x0, y, Z0), (x1, y, Z0), (x1, y, zr + .28), (x0, y, zl + .28)][::n], 'stone')
                g.face([(x0, a, zl + .28), (x1, a, zr + .28), (x1, b, zr + .28), (x0, b, zl + .28)], 'stone')
            g.box(34, y1, zl, x0, y1 + .3, zl + .28, 'stone', faces='snet'); g.box(x1, y1 - .4, Z0, x1 + 1.0, y1 + .7, zr + .75, 'stone', faces='nsewt')
            # three tiers of steps to the side door, two lamp posts
            with g.at(XW, 0, 0, 90):
                T(g, -16.75, .75, -2.2, 0, -.05, 'stone'); y, z = flight(g, -15.25, -.75, -2.2, -.05, 7, .15, .36); T(g, -19, 3.5, y - 1.4, y, z, 'stone'); y, z = flight(g, -19, 3.5, y - 1.4, z, 7, .15, .36); T(g, -23, 8, y - 1.4, y, z, 'stone'); flight(g, -23, 8, y - 1.4, z, 9, .15, .36)
                for t, c, w, z in ((0, -2.2, 18, -.05), (1, -6.12, 22.5, -1.10), (2, -10.04, 31, -2.15)):
                    a, b = ((-16.75, .75), (-19, 3.5), (-23, 8))[t]; y0 = (0, -4.72, -8.64)[t]
                    for x, s2 in ((a, -1), (b, 1)):
                        E(g, c, y0, Z0, z, x, 'stone', s2)
                        if t: g.face([(x, c - .36 * (7, 9)[t - 1], Z0), (x, c, Z0), (x, c, z - .15), (x, c - .36 * (7, 9)[t - 1], z - .15 * (8, 10)[t - 1])][::s2], 'stone')     # end of the steps
                for u in (-16, 0):
                    g.box(u - .75, -5.2, -1.4, u + .75, -2.2, .25, 'stone', faces='sewt'); g.revolve([(.20, .25), (.10, 2.3)], 5, 'white', u, -4.2)
                    for a in (0, 120, 240): x, yy = u + .42 * math.cos(math.radians(a)), -4.2 + .42 * math.sin(math.radians(a)); R = [(x + .24 * p, yy + .24 * q, 2.55) for p, q in ((1, 0), (0, 1), (-1, 0), (0, -1))]; tip(g, R, (x, yy, 2.85), 'white'); tip(g, R[::-1], (x, yy, 2.25), 'white')
                # doorway of dark red granite, two storeys high
                a, b, d = -15.5, -3.4, -.5; D = (-13.5, -9.45, -5.4); w = 1.15
                for p, q in zip([a] + [c + w for c in D], [c - w for c in D] + [b]): F(g, p, q, -.05, 3.6, d, 'base')
                F(g, a, b, 3.6, 4.6, d, 'base'); T(g, a, b, d, .2, 4.6, 'base'); E(g, d, 0, -.05, 4.6, b, 'base'); E(g, d, 0, -.05, 4.6, a, 'base', -1)
                for c in D:
                    for s2 in (1, -1): E(g, d, -.28, -.05, 3.6, c - s2 * w, 'base', s2)
                    T(g, c - w, c + w, d, -.28, 3.6, 'base', -1); win(g, c, -.05, 3.6, w, -.28, 3)


def yard(g):
    """Rear forecourt and gardens on their wall of rough red stone, the stairs down to the street."""
    z, zg, X, y1, zb = -1.5, -2.4, 60, 79.0, -6.2; xl, xr, ys = -20.4, 19.4, 72.8
    T(g, -XI, XI, YN, YR, z, 'concrete'); T(g, xl, xr, YR, ys, z, 'concrete')
    with g.at(0, 0, 0, 180):                                                                              # from here the street side looks to -y
        flight(g, -xr, -xl, -ys, z, 27, .15, .36)
        for a, b in ((-X, -xr), (-xl, X)):
            T(g, a, b, -y1, -YR, zg, 'concrete'); g.box(a, -y1 - .12, -2.77, b, -y1 + .5, -2.2, 'stone', faces='sntb' + ('w' if a == -X else 'e')); F(g, max(a, -XI), min(b, XI), zg, z, -YR, 'rough')
            L = b - a; n = round(L / 1.35); w = L / n                                                     # courses of big rough blocks, two tones
            for k, (h0, h1) in enumerate(((-3.55, -2.77), (-4.3, -3.55), (-5.1, -4.3), (zb, -5.1))): F(g, a, b, h0, h1 - .06, -y1, 'rough'); F(g, a, b, h1 - .06, h1, -y1, 'dark')
            for i in range(n):
                k = (i * 7) % 3; h = (-3.50, -4.25, -5.05)[k]; V(g, [(a + w * i + .06, h), (a + w * (i + 1) - .06, h), (a + w * (i + 1) - .06, h + .62), (a + w * i + .06, h + .62)], -y1 - .07, 'rough')
        for a, b in ((8.4, 11.6), (-10.9, -7.6)):
            for k in range(3): g.box(a, -ys - 3.24 * (k + 1), zb, b, -ys - 3.24 * k, z - 1.25 * k - .05, 'stone', faces='sewt')
        for x, s in ((-xr, 1), (-xl, -1)): E(g, -y1 - .12, -YR, zb, z, x, 'rough', s)
        F(g, -57.5, -52.6, zb, -3.28, -y1 - .12, 'stone'); F(g, -57, -53.1, zb, -3.7, -y1 - .17, 'dark')  # iron gate with rosettes
        for i in range(4):
            for k in range(3): u, v = -56.5 + .97 * i, -4.2 - .8 * k; V(g, [(u - .3, v), (u, v - .3), (u + .3, v), (u, v + .3)], -y1 - .22, 'metal')
    for s in (1, -1):
        with g.at(sx=s): E(g, YR - 6, y1, zb, -2.77, X, 'rough'); E(g, YR - 6, y1 - .5, -2.77, -2.2, X, 'rough'); T(g, XW, X, YR - 6, YR, zg, 'concrete'); F(g, XW, X, zb, zg, YR - 6, 'rough')


def build(hi=False):
    g = Geo(11)
    with g.at(z=LIFT):
        portico(g); attic(g); cornice(g); hall(g); rear(g); terrace(g); yard(g)
        for s in (1, -1):
            with g.at(sx=s): shoulder(g); wing(g)
    for i, (f, m) in enumerate(zip(g.f, g.m)):                                                            # UV of the columns: v = height 0..1, so a shader can fade the light upwards
        if m == 'floodlit': g.uv[i] = [(0, min(1, max(0, (g.v[j][2] - LIFT) / 17.25))) for j in f]
    return g


HAS_HI = False
