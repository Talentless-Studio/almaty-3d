"""National Academy of Sciences (architect A. Shchusev, opened in 1957): a tall front block with a deep pointed arch between two
towers, a loggia over it and a flared white attic, three-storey wings with pilasters, end pavilions with doorways of their own.

Heights and depths were measured on five photos solved together with the OSM plan (see SOURCES.md).
Shown as it is since the restoration of 2023-2026: light yellow walls, white trim, orange metal roofs, a row of flags on both sides
of the drive and the name of the complex, "Gylym Ordasy", on the right one. The front (-Y) looks north, to Shevchenko street.
"""
import math
from kit import Geo, TAU

ID = 'academy_of_sciences'
YF, LIFT = -79.85, -1.20                                        # wall of the front block; terrace before the door, both from the origin
META = dict(name_kk='Ұлттық ғылым академиясы', name_ru='Академия наук Казахстана', name_en='National Academy of Sciences of Kazakhstan',
            lat=43.245830, lon=76.953155, rotation_deg=-174.33, height_m=31.8,
            osm_ids=['relation/19894300'] + [f'way/{i}' for i in (*range(1454393222, 1454393229), 1454393235, 1454393236)])
WARM = '#ffcf8a'
COLOURS = {'wall': ('#deb062', 0, .85, WARM, .16), 'wall2': ('#d09a48', 0, .85, WARM, .20), 'trim': ('#e0e0dc', 0, .70, WARM, .34), 'cornice': ('#b6b8b3', 0, .80, WARM, .16),
           'base': ('#8f887d', 0, .80, None, 0), 'stone': ('#aaa59e', 0, .85, None, 0), 'stone2': ('#94806f', 0, .85, None, 0), 'red': ('#9a604f', 0, .60, None, 0), 'roof': ('#d94d25', .1, .55, None, 0), 'ground': ('#6f7a58', 0, 1, None, 0),
           'frame': ('#6b4321', 0, .60, None, 0), 'door': ('#9c5f22', 0, .50, '#ff9a4a', .08), 'gold': ('#7d6a40', .5, .45, WARM, .10), 'blue': ('#1b93ad', 0, .60, None, 0), 'yellow': ('#e6c62e', 0, .60, None, 0), 'sign': ('#1d4c8c', 0, .50, None, 0),
           'metal': ('#b3b7b8', .4, .45, None, 0), 'dark': ('#2b2a28', 0, .80, None, 0), 'floodlight': ('#f3f1ea', 0, .40, '#ffe6b0', 3.0), 'window_lit': ('#3b4247', .10, .25, '#ffc46b', 2.0)}
SMOOTH = 30
TERRAIN = True                                                  # the sheet shows it on the slope of the map
SHOTS = {
    'front': dict(az=0, el=0, z=-2, target=(0, YF, 14.0), dist=88, lens=52, shift=True, size=(960, 860)),
    'side': dict(az=38, el=0, z=-2, target=(22, -64, 12.5), dist=84, lens=30, shift=True, size=(1100, 760), sun=20),
    'quarter': dict(az=-24, el=24, target=(4, -34, 4), dist=175, lens=36, size=(1200, 700)),
    'top': dict(target=(0, -3, 0), dist=300, lens=54, size=(960, 940)),
    'night': dict(az=24, el=0, z=-2.2, target=(0, YF, 13.5), dist=70, lens=34, shift=True, size=(960, 760), night=True),
    'close': dict(az=-14, el=0, z=-2.2, target=(0, YF, 9.5), dist=26, lens=20, shift=True, size=(900, 900), sun=50),
    'street': dict(az=-44, el=0, z=-1, target=(-2, YF + 8, 13), dist=70, lens=30, shift=True, size=(1100, 800), sun=-20),
    'door': dict(az=0, el=0, z=-1, target=(0, YF, 5.2), dist=15, lens=24, shift=True, size=(900, 900), sun=35),
    'pavilion': dict(az=30, el=0, z=1, target=(66, -58, 10), dist=42, lens=26, shift=True, size=(1000, 760), sun=-30),
    'south': dict(az=165, el=0, z=8, target=(0, 70, 17), dist=70, lens=28, shift=True, size=(1100, 760), sun=40),
}

# -- parameters, metres; z counts from the terrace before the door, y from the wall of the front block ------------------------
XT, XI, YR = 15.0, 7.8, 1.28                                    # front block: outer and inner face of the towers, depth of the wall between them
Z_PL, Z_B0, Z_B1 = 2.12, 16.65, 17.84                           # plinth, belt
Z_E0, Z_E1 = 22.26, 24.81                                       # entablature of the towers
Z_L0, Z_L1, Z_AT, Z_AE, Z_TOP = 18.28, 22.08, 25.55, 28.06, 29.28         # loggia floor and ceiling, foot of the flared attic, its eaves, parapet
W1, W2, W3, W4 = (3.1, 5.69), (7.87, 10.43), (12.35, 14.75), (19.5, 21.9)  # window rows
CAP = (13.77, 15.15)                                            # capitals of the pilasters
BAY, BAY1, NB = 3.93, 4.3, 7                                    # side front: spacing of the windows, first one, number
YW, YW2, Z_W0, Z_W1, Z_WR = 29.45, 42.6, 16.8, 18.15, 20.7      # wings: front, rear, cornice, ridge
WBAY, WBAY1 = 4.03, 17.2                                        # windows of the wings
XP0, XP1, YP, YE = 56.8, 74.0, 16.1, 142.0                      # end pavilions and the long side wings behind them
Z_P0, Z_P1, Z_PQ = 16.64, 19.8, 21.26                           # cornice and parapet of the pavilions
XS, YS0, YS1 = 11.3, 114.6, 149.8                               # middle wing; south block, front and rear
HW = .73                                                        # half width of a window
XV = XP0 - 1.6 + (Z_WR - Z_W1) * (66.6 - XP0) / (Z_WR + .3 - Z_W1)  # where the ridge of a wing runs into the roof of the side wing

ENT = [(0, 0), (.12, 0), (.12, .26), (.20, .31), (.14, .37), (.14, .58), (.30, .66), (.62, .86), (.80, .88), (.80, 1)]
BELT = [(0, Z_B0), (.05, Z_B0), (.05, 17.12), (.11, 17.12), (.11, 17.46), (.17, 17.46), (.17, Z_B1 - .02), (-.5, Z_B1 + .06)]
BELTM = ['wall', 'wall'] + ['trim'] * 5
PLINTH = [(.10, -7), (.10, 1.76), (.17, 1.86), (.17, 2.10), (-.5, 2.2)]   # its top runs in under the bays
CORN = [(0, 0), (.10, .02), (.10, .16), (.24, .48), (.34, .50), (.34, .56), (.66, .88), (.70, 1)]      # cornice of the wings


def scaled(p, z0, z1, k=1.0): return [(o * k, z0 + (z1 - z0) * t) for o, t in p]


# -- helpers ------------------------------------------------------------------------------------------------------------------
def sweep(g, path, prof, mat='trim'):
    """Moulding along a plan polyline, outside on the right hand; prof = [(out, z)] from the bottom up, mat = slot or one per step."""
    n = len(path); d = []
    for a, b in zip(path, path[1:]):
        L = math.dist(a, b); d.append(((b[1] - a[1]) / L, -(b[0] - a[0]) / L))
    m = []
    for i in range(n):
        p, q = d[max(0, i - 1)], d[min(n - 2, i)]; k = 1 + p[0] * q[0] + p[1] * q[1]; m.append(((p[0] + q[0]) / k, (p[1] + q[1]) / k))
    at = lambda i, o, z: (path[i][0] + m[i][0] * o, path[i][1] + m[i][1] * o, z)
    for j, ((o0, z0), (o1, z1)) in enumerate(zip(prof, prof[1:])):
        for i in range(n - 1): g.face([at(i, o0, z0), at(i + 1, o0, z0), at(i + 1, o1, z1), at(i, o1, z1)], mat if isinstance(mat, str) else mat[j])


def wall(g, x0, x1, z0, z1, y, holes=(), mat='wall', joints=(), t=.04):
    """Flat wall that looks to -y. hole = (x0, x1, z0, z1) or with a slot that fills it in the same plane; joints = heights of thin dark lines."""
    js = [z for z in joints if z0 + .1 < z < z1 - .1]
    zs = sorted({z0, z1, *(z for h in holes for z in h[2:4] if z0 < z < z1), *(z + s * t / 2 for z in js for s in (1, -1))})
    for a, b in zip(zs, zs[1:]):
        c = (a + b) / 2; x = x0; m = 'wall2' if any(abs(c - z) < t / 2 for z in js) else mat
        for h in sorted(h for h in holes if h[2] < c < h[3]):
            if h[0] - x > 1e-3: g.face([(x, y, a), (h[0], y, a), (h[0], y, b), (x, y, b)], m)
            x = h[1]
        if x1 - x > 1e-3: g.face([(x, y, a), (x1, y, a), (x1, y, b), (x, y, b)], m)
    for h in holes:
        if len(h) > 4: g.face([(h[0], y, h[2]), (h[1], y, h[2]), (h[1], y, h[3]), (h[0], y, h[3])], h[4])


def reveal(g, x0, x1, z0, z1, y0, y1, mat='wall', sides='lrtb'):
    """inner faces of an opening between the planes y0 and y1"""
    if 'b' in sides: g.face([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], mat)
    if 't' in sides: g.face([(x0, y1, z1), (x1, y1, z1), (x1, y0, z1), (x0, y0, z1)], mat)
    if 'l' in sides: g.face([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], mat)
    if 'r' in sides: g.face([(x1, y1, z0), (x1, y0, z0), (x1, y0, z1), (x1, y1, z1)], mat)


def window(g, x0, x1, z0, z1, y, bars=2, d=.2, lit=.30, mat='wall'):
    """Opening with a brown casement of 3 x 4 panes (bars=2). Plainer ones lean: the glass meets the wall at the sill, with two bars (1), one (.5) or none (0)."""
    y1 = y + d; yb = y1 if bars > 1 else y; P = lambda x, z, o=0: (x, yb + (y1 - yb) * (z - z0) / (z1 - z0) - o, z)
    if bars > 1: reveal(g, x0, x1, z0, z1, y, y1, mat)
    else: reveal(g, x0, x1, z0, z1, y, y1, mat, 't'); g.face([(x0, y, z0), P(x0, z1), (x0, y, z1)], 'frame'); g.face([P(x1, z1), (x1, y, z0), (x1, y, z1)], 'frame')
    g.pane([P(x0, z0), P(x1, z0), P(x1, z1), P(x0, z1)], lit, (z0 + 2) / 28)
    q = lambda a, b, c, e: g.face([P(a, c, .05), P(b, c, .05), P(b, e, .05), P(a, e, .05)], 'frame')
    w, h = x1 - x0, z1 - z0; t = .045
    if bars:
        for k in (1, 2) if bars >= 1 else (1.5,): q(x0 + w * k / 3 - t, x0 + w * k / 3 + t, z0, z1)
    if bars > 1:
        for k in (.24, .60, .78): q(x0, x1, z0 + h * k - t, z0 + h * k + t)
        for a, b, c, e in ((x0, x0 + .07, z0, z1), (x1 - .07, x1, z0, z1), (x0, x1, z0, z0 + .07), (x0, x1, z1 - .07, z1)): q(a, b, c, e)


def plaque(g, x, z, y, r=.36, d=.05, faces='sewtb'): g.box(x - r, y - d, z - r, x + r, y, z + r, 'trim', faces=faces)


def leaves(g, x0, x1, z0, z1, y0, y1, n, d=.05, mat='trim'):
    """a row of n carved leaves: low pyramids on a face that leans from (y0, z0) to (y1, z1)"""
    w = (x1 - x0) / n; zm, ym = (z0 + z1) / 2, (y0 + y1) / 2 - d
    for i in range(n):
        a, c, b = x0 + w * (i + .12), x0 + w * (i + .5), x0 + w * (i + .88); p, q, r, s, o = (a, (y0 + y1) / 2 - .004, zm), (c, y0 - .004, z0), (b, (y0 + y1) / 2 - .004, zm), (c, y1 - .004, z1), (c, ym, zm)
        for u, v in ((p, q), (q, r), (r, s), (s, p)): g.face([u, v, o], mat)


def zigzag(g, x0, x1, z0, z1, y0, y1, n, mat='cornice'):
    """carved band seen from far below: n flat triangles, their feet in the plane y0, the points in y1"""
    w = (x1 - x0) / n
    for i in range(n): a = x0 + w * i; g.face([(a + w * .08, y0, z0), (a + w * .92, y0, z0), (a + w * .5, y1, z1)], mat)


# -- pilasters and bays ---------------------------------------------------------------------------------------------------------
def pilaster(g, x0, x1, y, z0, z1, depth, cap=5, joints=(), carved=0, sides='lr', end=False):
    """Flat pier in front of the bays, white capital under the frieze."""
    wall(g, x0, x1, z0, CAP[0], y, joints=joints); wall(g, x0, x1, CAP[1], z1, y)
    for x, s in ((x0, 'l'), (x1, 'r')):
        if s in sides: g.face([(x, y + depth, z0), (x, y, z0), (x, y, CAP[1]), (x, y + depth, CAP[1])][::1 if s == 'l' else -1], 'wall')
    P = ([(x0, y + depth)] if 'l' in sides else []) + [(x0, y), (x1, y)] + ([(x1, y + depth)] if 'r' in sides else [])
    a, b = CAP; pr = [(0, a), (.07, a + .08), (.03, a + .24), (.13, a + .88), (.24, a + .95), (.24, b), (0, b + .02)]
    pr = pr if cap > 4 else [pr[0], *pr[3:]]; sweep(g, P, pr)
    if end: g.face([(x0, y - o, z) for o, z in pr], 'trim')                                                           # left end of the capital, seen from the front
    if carved: leaves(g, x0, x1, a + .28, a + .84, y - .04, y - .115, carved, .06)


def bay(g, xc, x0, x1, y, z0, z1, rows, bars, panels=True, joints=(), lit=.30, deep=.3):
    """Wall between two pilasters with its windows, plaque and the white panels under them."""
    H = [(xc - HW, xc + HW, *r) for r in rows]; P = []
    if panels: P = [(x0, x1, Z_PL + .04, W1[0] - .1, 'trim')] + ([(x0, x1, 6.98, 7.57, 'trim')] if panels > 1 else [])
    wall(g, x0, x1, z0, z1, y, H + P, joints=joints)
    for r in rows: window(g, xc - HW, xc + HW, *r, y, bars, lit=lit)
    if panels:
        plaque(g, xc, 11.35, y, .36, .05, 'sewtb' if panels > 1 else 'sb')
        if panels > 1:                                                                                                # blind arcade under the lowest window
            n = 7; w = (x1 - x0) / n
            for i in range(n): g.face([(x0 + w * (i + .25), y - .05, Z_PL + .08), (x0 + w * (i + .75), y - .05, Z_PL + .08), (x0 + w * (i + .5), y - .05, 2.86)], 'cornice')
    g.face([(x0, y, z1), (x1, y, z1), (x1, y - deep, z1), (x0, y - deep, z1)], 'wall')


# -- front block ------------------------------------------------------------------------------------------------------------------
JOINTS = [2.95 + .79 * i for i in range(17)]


def tower(g):
    """Right tower, front and inner side (the left one is mirrored)."""
    c = 11.45; F = (c - 1.11, c + 1.11, 6.79, 15.16); f = .12
    wall(g, XI, XT, Z_PL, Z_B0, 0, [F], joints=JOINTS); reveal(g, *F, 0, f)
    wall(g, F[0], F[1], F[2], F[3], f, [(c - HW, c + HW, *W2), (c - HW, c + HW, *W3)])
    for r in (W2, W3): window(g, c - HW, c + HW, *r, f)
    plaque(g, c, 11.35, f); g.box(F[0], -.05, 7.11, F[1], f, 7.80, 'trim', faces='stb')
    for k in range(3): g.box(F[0] + .02, -.09, 7.2 + .19 * k, F[1] - .02, -.05, 7.29 + .19 * k, 'trim', faces='stb')
    wall(g, XI, XT, Z_B1, Z_E0, 0)
    g.face([(XI, 3.65, Z_L0), (XI, 0, Z_L0), (XI, 0, Z_L1), (XI, 3.65, Z_L1)], 'wall')                                # inner side
    for z0, z1 in ((Z_PL, Z_B0), (Z_B1, Z_L0), (Z_L1, Z_E0)): g.face([(XI, YR, z0), (XI, 0, z0), (XI, 0, z1), (XI, YR, z1)], 'wall')
    # white star with eight points
    z = 19.86; S = [(math.cos(TAU * i / 16 + TAU / 4), math.sin(TAU * i / 16 + TAU / 4)) for i in range(16)]
    R = lambda k, y, r0=1.27, r1=.93: [(c + x * k * (r1 if i % 2 else r0), y, z + v * k * (r1 if i % 2 else r0)) for i, (x, v) in enumerate(S)]
    O = lambda r, y: [(c + r * math.cos(TAU * (i + .5) / 8), y, z + r * math.sin(TAU * (i + .5) / 8)) for i in range(8)]
    def ring(p, q, m='trim'):
        for i in range(len(p)): g.face([p[i], p[(i + 1) % len(p)], q[(i + 1) % len(p)], q[i]], m)
    ring(R(1, 0), R(1, -.07)); g.face(R(1, -.07), 'trim'); ring(O(.70, -.075), O(.64, -.14)); ring(O(.64, -.14), O(.52, -.14)); ring(O(.52, -.14), O(.47, -.09), 'cornice'); g.face(O(.47, -.09), 'trim')
    for i in range(0, 16, 2):                                                                                         # carving of the points
        a, b = S[i], S[(i + 1) % 16]; g.face([(c + a[0] * .74, -.076, z + a[1] * .74), (c + a[0] * 1.10, -.12, z + a[1] * 1.10), (c + b[0] * .84, -.076, z + b[1] * .84)], 'cornice')


# outer edge of the white round moulding of the arch, right half, from the ground to the point (measured)
ARC = [(4.95, 0), (4.95, 11.3), (4.89, 12.2), (4.72, 12.98), (4.42, 13.7), (3.98, 14.33), (3.42, 14.86), (2.74, 15.3), (1.95, 15.64), (1.0, 15.92), (0, 16.12)]


def arc(d):
    """the curve moved by d towards the axis"""
    N = [((q[1] - p[1]) / math.dist(p, q), -(q[0] - p[0]) / math.dist(p, q)) for p, q in zip(ARC, ARC[1:])]; out = []
    for i, p in enumerate(ARC):
        a, b = N[max(0, i - 1)], N[min(len(N) - 1, i)]
        if i == len(ARC) - 1: b = (-a[0], a[1])
        k = 1 + a[0] * b[0] + a[1] * b[1]; out.append((max(0, p[0] - (a[0] + b[0]) / k * d), p[1] - (a[1] + b[1]) / k * d if i else 0))
    return out


ARCH = [(-.50, 1.85), (-.42, 1.77), (-.30, 1.80), (-.25, 1.95), (-.18, 1.86), (-.06, 1.88), (0, 2.14), (.09, 1.93), (.30, 1.83), (.51, 1.93), (.60, 2.14), (.60, 2.36), (.80, 2.40), (.99, 2.52), (.99, 3.65)]
ARCHM = ['wall'] * 6 + ['trim'] * 4 + ['wall2', 'wall', 'wall', 'wall2']


def arch(g):
    """Right half of the wall between the towers: two stepped planes, carved corner, mouldings of the arch, back wall of the niche."""
    x1, x2, zt = 6.82, 5.58, 16.6
    for a, b, y, y2 in ((x1, XI, YR, 1.55), (x2, x1, 1.55, 1.85)):
        wall(g, a, b, Z_PL, zt, y, joints=JOINTS[:-1:2]); g.face([(a, y, Z_PL), (a, y2, Z_PL), (a, y2, zt), (a, y, zt)][::-1], 'wall')
    wall(g, 0, XI, zt, Z_B0, YR); g.face([(0, 1.85, zt), (x1, 1.85, zt), (x1, YR, zt), (0, YR, zt)], 'wall2')
    sweep(g, [(x2, 1.85), (x2, 1.55), (x1, 1.55), (x1, YR), (XI, YR)], [(.06, 0), (.06, 1.9), (0, 2.16)], 'base')
    A, B = arc(-.50), arc(-.92); xe, ze = x2 - .13, 16.45
    S = [p for p in B if p[0] < xe and p[1] < ze]
    def cut(p, q, k, v): t = (v - p[k]) / (q[k] - p[k]); return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
    i0, i1 = B.index(S[0]), B.index(S[-1]); lo = cut(B[i0 - 1], B[i0], 0, xe) if i0 else (xe, 12.0); hi_ = cut(B[i1], B[i1 + 1], 1, ze); S = [lo] + S + [hi_]
    F = lambda P, y, m: g.face([(x, y, z) for x, z in P], m)
    F([A[0], (x2, 0), (x2, lo[1])] + S + [(hi_[0], zt), (0, zt)] + A[1:][::-1], 1.85, 'wall')
    F([lo, (x2, lo[1]), (x2, zt), (hi_[0], zt), hi_, (xe, ze)], 1.85, 'wall')
    F([(xe, ze)] + S[::-1], 1.85, 'trim')
    # carving of the corner: a medallion and curling leaves
    cx, cz, n = xe - .86, ze - .84, 10
    for r0, r1, y0, y1 in ((.70, .64, 1.846, 1.79), (.64, .54, 1.79, 1.79), (.54, .50, 1.79, 1.84)):
        for i in range(n):
            a, b = TAU * i / n, TAU * (i + 1) / n; P = lambda r, t, y: (cx + r * math.cos(t), y, cz + r * math.sin(t)); g.face([P(r0, a, y0), P(r0, b, y0), P(r1, b, y1), P(r1, a, y1)], 'trim' if y0 != 1.79 or y1 == 1.79 else 'cornice')
    for x, z, r, t in ((cx, cz, .42, .6), (cx, cz, .42, 2.2), (xe - 1.85, ze - .28, .33, .35), (xe - 2.35, ze - .22, .26, .2), (xe - 1.62, ze - .62, .24, .9), (xe - .26, ze - 1.85, .33, 1.25), (xe - .2, ze - 2.35, .26, 1.4), (xe - .58, ze - 1.62, .24, .7)):
        c, s = math.cos(t), math.sin(t); Q = [(x + r * (c * a - s * b), 1.846, z + r * (s * a + c * b)) for a, b in ((-1, 0), (0, -.42), (1, 0), (0, .42))]
        for i in range(4): g.face([Q[i], Q[(i + 1) % 4], (x, 1.77, z)], 'trim')
    C = [arc(d) for d, _ in ARCH]
    for j, (a, b) in enumerate(zip(ARCH, ARCH[1:])):
        for i in range(len(ARC) - 1):
            p, q, r, s = C[j][i], C[j][i + 1], C[j + 1][i + 1], C[j + 1][i]; g.face([(p[0], a[1], p[1]), (q[0], a[1], q[1]), (r[0], b[1], r[1]), (s[0], b[1], s[1])], ARCHM[j])
    I = C[-1]; F([(2.6, Z_PL), (I[0][0], Z_PL)] + I[1:] + [(0, 8.3), (2.6, 8.3)], 3.65, 'wall2')
    g.box(2.6, 3.58, 0, I[0][0], 3.65, Z_PL, 'base', faces='st')


def portal(g):
    """White carved doorway inside the arch."""
    wide = 2.75; ztop = 6.55
    X = lambda e: 2.5 - e; Z = lambda e: 6.30 - e
    P = [(0, 3.0), (0, 3.07), (.16, 3.07), (.16, 3.14), (.30, 3.14), (.42, 3.26), (.90, 3.36), (.96, 3.30), (1.04, 3.42), (1.50, 3.46), (1.50, 4.1)]
    for x0, x1 in ((-wide, -X(0)), (X(0), wide)): g.face([(x0, 3.0, .5), (x1, 3.0, .5), (x1, 3.0, ztop), (x0, 3.0, ztop)], 'trim')
    g.face([(-X(0), 3.0, Z(0)), (X(0), 3.0, Z(0)), (X(0), 3.0, ztop), (-X(0), 3.0, ztop)], 'trim')
    for s in (1, -1): x = s * wide; g.face([(x, 3.0, .5), (x, 3.65, .5), (x, 3.65, ztop), (x, 3.0, ztop)][::s], 'trim')
    for (a, y0), (b, y1) in zip(P, P[1:]):
        for s in (1, -1): g.face([(s * X(b), y1, .5), (s * X(a), y0, .5), (s * X(a), y0, Z(a)), (s * X(b), y1, Z(b))][::s], 'trim')
        g.face([(-X(a), y0, Z(a)), (-X(b), y1, Z(b)), (X(b), y1, Z(b)), (X(a), y0, Z(a))], 'trim')
    for s in (1, -1):                                                                                                  # carved band: leaves up the jambs and along the lintel
        for k in range(13):
            z = .85 + .40 * k; c = s * X(.66); r, h = .17, .17; Q = [(c - r, 3.31 + .035 * s, z), (c, 3.31, z - h), (c + r, 3.31 - .035 * s, z), (c, 3.31, z + h)]
            for i in range(4): g.face([Q[i], Q[(i + 1) % 4], (c, 3.22, z)], 'trim')
        x0, x1 = sorted((s * 1.04, s * 2.9)); g.box(x0, 2.92, 0, x1, 4.1, .5, 'base', faces='sewt')
    for k in range(9):
        c = -1.6 + .40 * k; z = Z(.66); Q = [(c - .17, 3.31, z), (c, 3.29, z - .17), (c + .17, 3.31, z), (c, 3.33, z + .17)]
        for i in range(4): g.face([Q[i], Q[(i + 1) % 4], (c, 3.22, z)], 'trim')
    # frieze, cove and the stepped top with a gable
    path = [(-wide, 3.65), (-wide, 3.0), (wide, 3.0), (wide, 3.65)]
    sweep(g, path, [(0, ztop), (.07, 6.60), (.07, 7.06), (.03, 7.12), (.03, 7.34), (.10, 7.38), (.32, 7.78), (.35, 7.80)]); leaves(g, -2.7, 2.7, 6.63, 7.03, 2.93, 2.93, 11, .05)
    T = [(3.1, 8.48), (2.35, 8.48), (2.33, 8.33), (1.56, 8.33), (1.36, 8.62), (.95, 8.62), (0, 9.15)]; T = T + [(-x, z) for x, z in T[-2::-1]]; y0, y1 = 2.65, 3.65
    g.face([(-3.1, y0, 7.8), (3.1, y0, 7.8)] + [(x, y0, z) for x, z in T], 'trim')
    for (xa, za), (xb, zb) in zip(T, T[1:]): g.face([(xa, y0, za), (xa, y1, za), (xb, y1, zb), (xb, y0, zb)], 'trim')
    for s in (1, -1): x = s * 3.1; g.face([(x, y0, 7.8), (x, y1, 7.8), (x, y1, 8.48), (x, y0, 8.48)][::s], 'trim')
    # window over the door, two wooden leaves
    y = 4.05; g.face([(-1, y, 3.25), (1, y, 3.25), (1, y, 3.75), (-1, y, 3.75)], 'trim'); g.face([(-1, y, 4.71), (1, y, 4.71), (1, y, 4.8), (-1, y, 4.8)], 'trim')
    for k in range(3): x = -1 + 2 * k / 3; g.pane([(x + .05, y, 3.75), (x + .62, y, 3.75), (x + .62, y, 4.71), (x + .05, y, 4.71)], .95, .2)
    for x in (-1, -.355, .312, .95): g.box(x, y - .06, 3.75, x + (.05 if abs(x) > .9 else .09), y, 4.71, 'frame', faces='sew')
    for s in (1, -1):
        x0, x1 = sorted((s * .015, s * 1.0)); g.box(x0, y - .06, .02, x1, y, 3.25, 'door', faces='sew'); c = (x0 + x1) / 2
        for z0, z1 in ((.2, .75), (.9, 1.95), (2.1, 3.1)): g.box(c - .33, y - .10, z0, c + .33, y - .06, z1, 'door', faces='sewtb')
        g.box(s * .12 - .02, y - .16, 1.0, s * .12 + .02, y - .10, 1.6, 'gold', faces='sew')


def plates(g):
    """Blue name plates on both sides of the arch."""
    for s in (1, -1): g.box(s * 6.08 - .43, 1.50, 3.55, s * 6.08 + .43, 1.55, 4.13, 'sign', faces='sewtb')


def emblem(g):
    """State emblem of dark bronze, simplified on purpose: rim, dark field, two winged horses as plain curls, blue centre in a ring."""
    zc, y = 11.5, 3.65; n = 12; P = lambda r, i, d: (r * math.cos(TAU * i / n), y - d, zc + r * math.sin(TAU * i / n))
    for r0, r1, d0, d1 in ((1.08, 1.04, 0, .12), (1.04, .92, .12, .14), (.92, .88, .14, .07), (.34, .32, .07, .15), (.32, .23, .15, .15)):
        for i in range(n): g.face([P(r0, i, d0), P(r0, i + 1, d0), P(r1, i + 1, d1), P(r1, i, d1)], 'gold')
    for i in range(n): g.face([P(.34, i, .07), P(.88, i, .07), P(.88, i + 1, .07), P(.34, i + 1, .07)], 'dark')
    g.face([P(.23, i, .15) for i in range(n)], 'blue')
    for s in (1, -1):
        H = [(.18, -.58), (.60, -.58), (.82, -.05), (.62, .30), (.74, .62), (.42, .74), (.38, .32), (.48, -.05), (.30, -.38)]; g.face([(s * x, y - .13, zc + z) for x, z in H][::s], 'gold')


def loggia(g):
    """Gallery over the arch: eight square columns, balustrade, windows behind."""
    y0, y1, yb = YR, YR + .56, 3.65; xs = [-7.27, -5.2, -3.12, -1.04, 1.04, 3.12, 5.2, 7.27]; h = .28
    wall(g, -XI, XI, Z_B1, Z_L0, y0 + .02); g.face([(-XI, y0 + .02, Z_L0), (XI, y0 + .02, Z_L0), (XI, yb, Z_L0), (-XI, yb, Z_L0)], 'stone')
    g.face([(-XI, yb, Z_L1), (XI, yb, Z_L1), (XI, 1.1, Z_L1), (-XI, 1.1, Z_L1)], 'trim')
    H = []
    for i in range(7):
        c = (xs[i] + xs[i + 1]) / 2; end = i in (0, 6); w = .43 if end else .55; H.append((c - w, c + w, Z_L0 + .1, 20.72 if end else 21.38))
    wall(g, -XI, XI, Z_L0, Z_L1, yb, H, 'wall2')
    for a in H:
        reveal(g, *a, yb, yb + .15, 'wall2', 'lrt'); g.pane([(a[0], yb + .15, a[2]), (a[1], yb + .15, a[2]), (a[1], yb + .15, a[3]), (a[0], yb + .15, a[3])], .55, .75)
        for u, v, p, q in ((a[0], a[1], a[3] - .1, a[3]), (a[0], a[0] + .09, a[2], a[3]), (a[1] - .09, a[1], a[2], a[3]), (a[0], a[1], 20.42, 20.54)): g.face([(u, yb + .1, p), (v, yb + .1, p), (v, yb + .1, q), (u, yb + .1, q)], 'frame')
    for x in xs:
        a, b = x - h, x + h; path = [(a, y1), (a, y0), (b, y0), (b, y1), (a, y1)]
        g.box(a, y0, Z_L0, b, y1, 21.25, 'wall', faces='sewn')
        R = lambda o, z: [(a - o, y0 - o, z), (b + o, y0 - o, z), (b + o, y1 + o, z), (a - o, y1 + o, z)]
        g.loft([R(.20, Z_L0), R(.20, Z_L0 + .28), R(.06, Z_L0 + .40)], 'trim', cap0='trim', cap1='trim')
        g.loft([R(.05, 21.25), R(.03, 21.40), R(.18, 21.88), R(.18, Z_L1)], 'trim', cap0='trim')
        leaves(g, a, b, 21.44, 21.84, y0 - .035, y0 - .16, 2, .05)
    for a, b in zip(xs, xs[1:]):
        a, b = a + h, b - h; ym = y0 + .22
        g.box(a, ym - .14, 19.10, b, ym + .14, 19.29, 'trim', faces='snb', top='trim'); g.face([(a, ym - .14, 19.29), (b, ym - .14, 19.29), (b, ym + .14, 19.29), (a, ym + .14, 19.29)], 'trim')
        g.box(a, ym - .12, Z_L0, b, ym + .12, Z_L0 + .12, 'trim', faces='st')
        for k in range(5):
            c = a + (b - a) * (k + .5) / 5; r0, r1 = .045, .085
            g.face([(c - r0, ym, Z_L0 + .12), (c + r0, ym, Z_L0 + .12), (c + r1, ym, Z_L0 + .36), (c + r0, ym, 19.10), (c - r0, ym, 19.10), (c - r1, ym, Z_L0 + .36)], 'trim')


FONT = {
    'А': [[(0, 0), (.3, 1), (.6, 0)], [(.1, .33), (.5, .33)]], 'К': [[(0, 0), (0, 1)], [(.5, 1), (.04, .5), (.5, 0)]], 'Қ': [[(0, 0), (0, 1)], [(.5, 1), (.04, .5), (.5, 0), (.5, -.16)]],
    'З': [[(0, .86), (.14, 1), (.36, 1), (.5, .86), (.5, .64), (.34, .52), (.5, .38), (.5, .14), (.36, 0), (.14, 0), (0, .14)]], 'С': [[(.5, .84), (.36, 1), (.14, 1), (0, .84), (0, .16), (.14, 0), (.36, 0), (.5, .16)]],
    'Р': [[(0, 0), (0, 1), (.36, 1), (.5, .87), (.5, .6), (.36, .47), (.03, .47)]], 'Ғ': [[(0, 0), (0, 1), (.45, 1)], [(-.12, .5), (.24, .5)]], 'Ы': [[(0, 1), (0, 0), (.24, 0), (.35, .12), (.35, .4), (.24, .52), (.03, .52)], [(.52, 0), (.52, 1)]],
    'Л': [[(0, 0), (.26, 1), (.52, 0)]], 'М': [[(0, 0), (0, 1), (.3, .35), (.6, 1), (.6, 0)]], 'Д': [[(0, 0), (.3, 1), (.6, 0), (.03, 0)]], 'Е': [[(.42, 1), (0, 1), (0, 0), (.42, 0)], [(.03, .52), (.34, .52)]],
    'И': [[(0, 1), (0, 0), (.48, 1), (.48, 0)]], 'Й': [[(0, 1), (0, 0), (.48, 1), (.48, 0)], [(.13, 1.13), (.35, 1.13)]], 'Я': [[(.48, 0), (.48, 1), (.12, 1), (0, .87), (0, .6), (.12, .5), (.45, .5)], [(.2, .5), (0, 0)]],
    'Н': [[(0, 0), (0, 1)], [(.46, 0), (.46, 1)], [(.03, .5), (.43, .5)]], 'У': [[(0, 1), (.27, .42)], [(.5, 1), (.12, 0)]], 'Х': [[(0, 0), (.5, 1)], [(0, 1), (.5, 0)]], 'О': [[(.14, 0), (0, .16), (0, .84), (.14, 1), (.4, 1), (.54, .84), (.54, .16), (.4, 0), (.14, 0)]]}


def text(g, s, x0, x1, z, h, y, t=.055):
    """Raised letters of the inscription as single strokes."""
    w = []; x = 0
    for c in s:
        if c == ' ': x += .62; continue
        w.append((x, c)); x += max(p[0] for l in FONT[c] for p in l) + .22
    k = (x1 - x0) / (x - .22)
    for u, c in w:
        for l in FONT[c]:
            for (xa, za), (xb, zb) in zip(l, l[1:]):
                a, b = (x0 + (u + xa) * k, z + za * h), (x0 + (u + xb) * k, z + zb * h); L = math.dist(a, b); nx, nz = -(b[1] - a[1]) / L * t / 2, (b[0] - a[0]) / L * t / 2
                g.face([(a[0] - nx, y, a[1] - nz), (b[0] - nx, y, b[1] - nz), (b[0] + nx, y, b[1] + nz), (a[0] + nx, y, a[1] + nz)], 'gold')


def attic(g):
    """White wall with the inscription and the flared cornice over it, parapet, flagpole."""
    y, xa, yb = 1.1, 10.94, 11.0
    wall(g, -XI, XI, Z_L1, 23.12, y, mat='trim'); g.box(-XI, y - .07, 23.12, XI, y, 23.34, 'trim', faces='stb'); wall(g, -XI, XI, 23.34, Z_E1, y, mat='trim')
    for s in (1, -1): x0, x1 = sorted((s * XI, s * xa)); wall(g, x0, x1, Z_E1 - .3, Z_AT, y, mat='trim')
    wall(g, -XI, XI, Z_E1, Z_AT, y, mat='trim')
    text(g, 'ҚАЗАҚ ССР ҒЫЛЫМ АКАДЕМИЯСЫ', -4.15, 4.2, 24.52, .54, y - .03); text(g, 'АКАДЕМИЯ НАУК КАЗАХСКОЙ ССР', -4.15, 4.2, 23.78, .54, y - .03)
    path = [(-xa, yb), (-xa, y), (xa, y), (xa, yb)]
    sweep(g, path, [(0, Z_AT), (.06, Z_AT + .04), (.06, 25.80), (.10, 25.84), (.42, 26.80), (.50, 26.82), (.50, 26.93), (.74, 27.55), (.82, 27.60), (.84, Z_AE)])
    n = 28; w = 2 * xa / n
    leaves(g, -xa, xa, 25.98, 26.76, y - .13, y - .40, n, .07)
    for i in range(n - 1):                                                                                             # smaller leaves between the palmettes, hanging down
        c = -xa + w * (i + 1); g.face([(c - .13, y - .39, 26.72), (c, y - .20, 26.08), (c, y - .36, 26.42)], 'cornice'); g.face([(c, y - .20, 26.08), (c + .13, y - .39, 26.72), (c, y - .36, 26.42)], 'cornice')
    with g.at(xa, y, 0, 90): zigzag(g, yb - y, .1, 26.72, 26.02, -.41, -.19, 12, 'trim')
    with g.at(-xa, y, 0, 90, 1, -1): zigzag(g, yb - y, .1, 26.72, 26.02, -.41, -.19, 12, 'trim')
    q = 10.75; e = xa + .84; P = [(-q, yb), (-q, 1.6), (q, 1.6), (q, yb)]                                              # orange ledge and white parapet
    for (a, b), (c, d) in zip(zip([(-e, yb), (-e, .26), (e, .26), (e, yb)], [(-e, .26), (e, .26), (e, yb)]), zip(P, P[1:])): g.face([(*a, Z_AE), (*b, Z_AE), (*d, 28.3), (*c, 28.3)], 'roof')
    sweep(g, P, [(0, 28.3), (0, Z_TOP - .08), (.06, Z_TOP - .08), (.06, Z_TOP), (-.35, Z_TOP), (-.35, 28.4)], ['trim', 'roof', 'roof', 'roof', 'trim'])
    g.tube((0, 3, 28.6), (0, 3, 38.1), .09, 6, 'metal', .05, True)
    f = [(.07, 3), (1.5, 2.75), (3.1, 3.1)]
    for (xa, ya), (xb, yb), h0, h1 in zip(f, f[1:], (0, .12), (.12, .06)): c = [(xa, ya, 35.7 - h0), (xb, yb, 35.7 - h1), (xb, yb, 37.35 - h1), (xa, ya, 37.35 - h0)]; g.face(c, 'blue'); g.face([(x, y + .02, z) for x, y, z in c][::-1], 'blue')
    K = [(1.4, 36.1), (1.8, 36.45), (1.4, 36.8), (1.0, 36.45)]; g.face([(x, 2.70, z) for x, z in K], 'yellow'); g.face([(x, 2.92, z) for x, z in K][::-1], 'yellow')


def roofs(g):
    """Hipped orange roof of the front block, the attic with its own low hip stands in it."""
    e, y0, yr, k = XT + .8, -.8, 36.3, .30; z = lambda d: Z_E1 + k * d; xa, ya, yb = 10.94, 1.1, 11.0; zr = z(e); xi = XI - .8; q, zd = 10.45, 28.6
    for s in (1, -1):
        F = lambda P, m='roof': g.face([(s * a, b, c) for a, b, c in P][::s], m)
        F([(e, y0, z(0)), (e, .3, z(0)), (e + D, .3, z(0)), (e + D, yr, z(0)), (0, yr - e, zr), (0, yb, zr), (xa, yb, z(e - xa)), (xa, y0 + e - xa, z(e - xa))])                 # side slope
        F([(xi, y0, z(0)), (e, y0, z(0)), (xa, y0 + e - xa, z(e - xa)), (xa, ya, z(ya - y0)), (xi + ya - y0, ya, z(ya - y0))]); F([(xi, ya, z(0)), (xi, y0, z(0)), (xi + ya - y0, ya, z(ya - y0))])      # over the tower, hipped to the recess too
        F([(e + D, yr, z(0)), (0, yr, z(0)), (0, yr - e, zr)])
        F([(0, 1.9, zd), (q, 1.9, zd), (0, 8.5, zr)]); F([(q, 1.9, zd), (q, yb, zd), (0, yb, zr), (0, 8.5, zr)]); F([(xa, yb, z(e - xa)), (0, yb, zr), (q, yb, zd), (xa, yb, zd)], 'trim')


D = .35                                                         # the side fronts stand out by this much beside the front tower


def side(g):
    """Long side of the front block: x = depth from the front, y = into the wall."""
    joints = JOINTS[:14:2]
    wall(g, 0, 1.1, Z_PL, Z_B0, 0, joints=JOINTS[::2]); wall(g, 0, 1.1, Z_B1, Z_E0, 0)
    for z0, z1 in ((Z_PL, Z_B0), (Z_B1, Z_E0)): g.face([(1.1, 0, z0), (1.1, -D, z0), (1.1, -D, z1), (1.1, 0, z1)], 'wall')
    g.tube((1.02, -.09, -.5), (1.02, -.09, Z_E0), .07, 5, 'trim')                                                     # down-pipe
    ws = [BAY1 + BAY * i for i in range(NB)]; bw = 1.08; X = [1.1] + [v for c in ws for v in (c - bw, c + bw)] + [YW]
    for i in range(0, len(X), 2): pilaster(g, X[i], X[i + 1], -D, Z_PL, Z_B0 if i < 7 else Z_W0, .5, joints=joints if i < 4 else (), carved=4 if i < 6 else 0, sides='lr'[0 if i else 1:2 if i < 2 * NB else 1], end=not i)
    for i, c in enumerate(ws):
        bay(g, c, c - bw, c + bw, -D + .5, Z_PL, CAP[1], (W1, W2, W3), 2 if i < 3 else 0, 2 if i < 3 else 1, deep=.5)
        wall(g, c - bw, c + bw, CAP[1], Z_B0 if i < 3 else Z_W0, -D)
    # top storey: three recesses, then flush windows behind the roof of the wing
    zt = Z_E0 - .12; R = [(c - bw, c + bw, Z_B1, zt) for c in ws[:3]]; T = [(c - HW, c + HW, *W4) for c in ws[3:] + [ws[-1] + BAY]]
    wall(g, 1.1, 35.4, Z_B1, Z_E0, -D, R + T)
    for r in R: reveal(g, *r, -D, -D + .5, 'wall', 'lrt')
    for c in ws[:3]: wall(g, c - bw, c + bw, Z_B1, zt, -D + .5, [(c - HW, c + HW, *W4)]); window(g, c - HW, c + HW, *W4, -D + .5)
    for t in T: window(g, *t, -D, 0)


def shells(g):
    """Mouldings that run round one half of the front block."""
    P = [(XI, YR), (XI, 0), (XT, 0), (XT, 1.1), (XT + D, 1.1)]
    sweep(g, P + [(XT + D, 35.5), (0, 35.5)], scaled(ENT, Z_E0, Z_E1)); sweep(g, [(0, YR)] + P + [(XT + D, U_END)], BELT, BELTM); sweep(g, P + [(XT + D, YW)], PLINTH, 'base')
    c = scaled(CORN, Z_W0, Z_W1, .8); sweep(g, [(XT + D, U_END), (XT + D, YW + .4)], c + [(0, Z_W1 + .35)], ['trim'] * 7 + ['roof'])
    g.face([(XT + D, U_END, Z_W0)] + [(XT + D + o, U_END, z) for o, z in c] + [(XT + D, U_END, Z_W1 + .35)], 'trim')
    g.face([(XT + D, 35.4, Z_W1), (0, 35.4, Z_W1), (0, 35.4, Z_E0), (XT + D, 35.4, Z_E0)], 'wall')


U_END = 15.1


# -- wings and pavilions -------------------------------------------------------------------------------------------------------------
def chimney(g, x, y, z, h=1.3, w=.45): g.box(x - w, y - w * .8, z - .8, x + w, y + w * .8, z + h, 'cornice', 'roof', faces='nsewt')


def wing(g):
    """Right wing between the front block and the pavilion."""
    x0, x1 = XT + D, XP0; ws = [WBAY1 + .15 + WBAY * i for i in range(10)]; bw = 1.12; X = [x0] + [v for c in ws for v in (c - bw, c + bw)] + [x1]; d = .3
    for i in range(0, len(X), 2):
        if X[i + 1] - X[i] > .3: pilaster(g, X[i], X[i + 1], YW, Z_PL, Z_W0, d, cap=4, sides='lr'[0 if i else 1:2 if i < 20 else 1])
    for i, c in enumerate(ws):
        bay(g, c, c - bw, c + bw, YW + d, Z_PL, CAP[1], (W1, W2, W3), 1, 1); wall(g, c - bw, c + bw, CAP[1], Z_W0, YW)
    B = [(c - .75, c + .75, .1, 1.35) for c in ws]; y = YW - .12
    wall(g, x0, x1, -7, 1.8, y, B, 'base'); sweep(g, [(x0, y), (x1, y)], [(0, 1.8), (.07, 1.88), (.07, 2.09), (-.42, 2.2)], 'base')
    for b in B: window(g, *b, y, 0, .3, .15, 'base')
    sweep(g, [(x0, YW), (x1, YW)], scaled(CORN, Z_W0, Z_W1)); zigzag(g, x0, x1, Z_W0 + .23, Z_W0 + .60, YW - .13, YW - .26, 42)
    # roof with a dormer and chimneys, plain court side
    xv = XV; ym = (YW + YW2) / 2; e = .7
    g.face([(x0, YW - e, Z_W1), (XP0 - .9, YW - e, Z_W1), (xv, ym, Z_WR), (x0, ym, Z_WR)], 'roof'); g.face([(XS, ym, Z_WR), (xv, ym, Z_WR), (XP0 - .9, YW2 + e, Z_W1), (XS, YW2 + e, Z_W1)], 'roof')
    dormer(g, 35.0, YW + 1.2, Z_W1 + .65); chimney(g, 41.5, YW + 3.2, 19.6); chimney(g, 25.5, ym + 1, 20.2)
    court(g, (XP0 - .9, YW2), (XS, YW2), Z_W1, 4)


def dormer(g, x, y, z, w=.8, h=1.0):
    g.face([(x - w, y, z), (x + w, y, z), (x + w, y, z + h), (x - w, y, z + h)], 'trim'); g.pane([(x - .45, y - .03, z + .2), (x + .45, y - .03, z + .2), (x + .45, y - .03, z + .8), (x - .45, y - .03, z + .8)], .1, .8, dark='dark')
    b = y + 3.4; g.face([(x - w - .02, y - .04, z + h), (x + w + .02, y - .04, z + h), (x + w * .6, b, z + h + .15), (x - w * .6, b, z + h + .15)], 'roof')
    for s in (1, -1): g.face([(x + s * w, y, z), (x + s * w * .6, b, z + h), (x + s * w, y, z + h)][::s], 'trim')


def court(g, a, b, z1, n, z0=-4, rows=(W1, W2, W3), lit=.30):
    """Plain wall of a courtyard or of the back, seen from the air: n columns of panes stand 12 cm before it."""
    L = math.dist(a, b); dx, dy = (b[0] - a[0]) / L, (b[1] - a[1]) / L; P = lambda u, z, o=0: (a[0] + dx * u + dy * o, a[1] + dy * u - dx * o, z)
    a_, b_ = a, b; b = min(1.0, .2 * L / n)
    g.face([P(0, z0), P(L, z0), P(L, z1), P(0, z1)], 'wall')
    for i in range(n):
        for r in rows:
            u = L * (i + .5) / n; g.pane([P(u - b, r[0], .12), P(u + b, r[0], .12), P(u + b, r[1], .12), P(u - b, r[1], .12)], lit, (r[0] + 2) / 28)


def doorway(g, x, y, z, k=.70):
    """The small white doorway of a pavilion: the same shape as the main one, plainer."""
    with g.at(x, y, z):
        a, h, d = 2.05, 6.0, .35; q = lambda p, r, t=0: g.box(p[0], -d + t, p[1], r[0], 0, r[1], 'trim', faces='sewt')
        for s in (1, -1):
            for u0, u1, t in ((1.55, a, 0), (1.15, 1.55, .12), (.9, 1.15, .24)): x0, x1 = sorted((s * u0, s * u1)); g.box(x0, -d + t, 0, x1, .35, h - (a - u1) - .02, 'trim', faces='sew')
        for i, (u, t) in enumerate(((a, 0), (1.55, .12), (1.15, .24))): z1 = h - (a - u); z0 = h - (a - (1.55, 1.15, .9)[i]); g.face([(-u, -d + t, z0), (u, -d + t, z0), (u, -d + t, z1), (-u, -d + t, z1)], 'trim'); w = (1.55, 1.15, .9)[i]; g.face([(-w, .35, z0), (w, .35, z0), (w, -d + t, z0), (-w, -d + t, z0)], 'trim')
        sweep(g, [(-a, 0), (-a, -d), (a, -d), (a, 0)], [(0, h), (.05, h + .03), (.05, h + .3), (.02, h + .34), (.45, h + .72)]); leaves(g, -a, a, h + .04, h + .3, -d - .05, -d - .05, 7, .04)
        T = [(2.5, h + 1.2), (1.75, h + 1.2), (1.7, h + 1.1), (1.2, h + 1.1), (1.0, h + 1.3), (.75, h + 1.3), (0, h + 1.75)]; T = T + [(-u, v) for u, v in T[-2::-1]]; y0 = -d - .45
        g.face([(-2.5, y0, h + .72), (2.5, y0, h + .72)] + [(u, y0, v) for u, v in T], 'trim')
        for (xa, za), (xb, zb) in zip(T, T[1:]): g.face([(xa, y0, za), (xa, 0, za), (xb, 0, zb), (xb, y0, zb)], 'trim')
        for s in (1, -1): u = s * 2.5; g.face([(u, y0, h + .72), (u, 0, h + .72), (u, 0, h + 1.2), (u, y0, h + 1.2)][::s], 'trim')
        g.pane([(-.9, .35, 3.5), (.9, .35, 3.5), (.9, .35, 4.85), (-.9, .35, 4.85)], .8, .2); g.box(-.9, .25, 3.3, .9, .35, 3.5, 'frame', faces='st'); g.box(-.06, .27, 3.5, .06, .35, 4.85, 'frame', faces='sew')
        for s in (1, -1): x0, x1 = sorted((s * .02, s * .9)); g.box(x0, .25, 0, x1, .35, 3.3, 'door', faces='sew'); c = (x0 + x1) / 2; g.box(c - .28, .2, .3, c + .28, .25, 1.4, 'door', faces='st'); g.box(c - .28, .2, 1.6, c + .28, .25, 3.0, 'door', faces='st')


def pavilion(g):
    """Right end pavilion: a blank front with a stepped recess, doorway, terrace of its own; its inner side carries on the pilasters."""
    c, h1, h2 = 65.6, 3.57, 3.2; zt = Z_P0; zf = 1.64
    H = (c - h1, c + h1, zf, 15.1); H2 = (c - h2, c + h2, zf, 14.3); y1, y2 = YP + .28, YP + .55
    wall(g, XP0, XP1, zf, zt, YP, [H, (XP0, H[0], 14.0, 15.15, 'trim'), (H[1], XP1, 14.0, 15.15, 'trim')], joints=JOINTS[:14:2]); reveal(g, *H, YP, y1, 'wall', 'lrt')
    wall(g, H[0], H[1], zf, H[3], y1, [H2]); reveal(g, *H2, y1, y2, 'wall', 'lrt'); wall(g, H2[0], H2[1], zf, H2[3], y2, [(c - .9, c + .9, zf, zf + 4.85)])
    for a, b in ((XP0, H[0]), (H[1], XP1)): g.box(a - (.1 if a == XP0 else 0), YP - .1, -7, b + (.1 if b == XP1 else 0), YP, 2.16, 'base', faces='sewt')
    g.box(H[0], y1 - .1, -1, H2[0], y1, 2.16, 'base', faces='st'); g.box(H2[1], y1 - .1, -1, H[1], y1, 2.16, 'base', faces='st')
    K = [(c - 1.0, 12.72), (c, 10.65), (c + 1.0, 12.72), (c + .45, 13.2), (c, 13.45), (c - .45, 13.2)]; n = len(K)                          # white kite
    for i in range(n): p, q = K[i], K[(i + 1) % n]; g.face([(p[0], y2, p[1]), (q[0], y2, q[1]), (c + (q[0] - c) * .8, y2 - .09, 12.5 + (q[1] - 12.5) * .8), (c + (p[0] - c) * .8, y2 - .09, 12.5 + (p[1] - 12.5) * .8)], 'trim')
    g.face([(c + (p[0] - c) * .8, y2 - .09, 12.5 + (p[1] - 12.5) * .8) for p in K], 'trim')
    doorway(g, c, y2, zf)
    # inner side
    d = .3; ws = [19.0, 22.95, 26.9]; bw = 1.08; X = [0] + [v - YP for w in ws for v in (w - bw, w + bw)] + [YW - YP + .3]
    with g.at(XP0, YP, 0, 90, 1, -1):
        for i in range(0, 8, 2): pilaster(g, X[i], X[i + 1], 0, Z_PL, zt, d, cap=4, sides='lr'[0 if i else 1:2 if i < 6 else 1], end=not i)
        for w in ws: u = w - YP; bay(g, u, u - bw, u + bw, d, Z_PL, CAP[1], (W1, W2, W3), 1, 1); wall(g, u - bw, u + bw, CAP[1], zt, 0)
        sweep(g, [(0, 0), (YW - YP, 0)], [(.1, -7), (.1, 1.8), (.17, 1.88), (.17, 2.10), (-.3, 2.2)], 'base')
    # cornice and parapet; outer side runs on along the side wing
    yb = 31.0; path = [(XP0, yb), (XP0, YP), (XP1, YP), (XP1, yb)]
    sweep(g, path, scaled(ENT, Z_P0, Z_P1, 1.05)); zigzag(g, XP0, XP1, Z_P0 + 1.24, Z_P0 + 1.76, YP - .18, YP - .18, 18)
    e = .84; q = .25; I = [(XP0 + q, yb), (XP0 + q, YP + q), (XP1 - q, YP + q), (XP1 - q, yb)]; O = [(XP0 - e, yb), (XP0 - e, YP - e), (XP1 + e, YP - e), (XP1 + e, yb)]
    for i in range(3): g.face([(*O[i], Z_P1), (*O[i + 1], Z_P1), (*I[i + 1], Z_P1 + .25), (*I[i], Z_P1 + .25)], 'roof')
    sweep(g, I, [(0, Z_P1 + .25), (0, Z_PQ), (-.3, Z_PQ), (-.3, Z_P1 + .4)], ['trim', 'roof', 'trim'])
    for xo, xi, m in ((XP0 - e, XP0 + q, 1), (XP1 + e, XP1 - q, -1)):
        q_ = [(xi, yb, Z_W1 - .5), (xo, yb, Z_W1 - .5), (xo, yb, Z_P1), (xi, yb, Z_P1 + .25)][::m]; g.face(q_, 'trim'); g.face([(x, y - .02, z) for x, y, z in q_[::-1]], 'trim')
        g.face([(xi + .3 * m, yb, Z_P1 + .25), (xi, yb, Z_P1 + .25), (xi, yb, Z_PQ), (xi + .3 * m, yb, Z_PQ)][::m], 'trim')
    z = Z_P1 + .5; xm = (XP0 + XP1) / 2; g.face([(XP0 + q, YP + q, z), (XP1 - q, YP + q, z), (xm, YP + 8, 21.7)], 'roof'); g.face([(XP1 - q, YP + q, z), (XP1 - q, yb, z), (xm, yb, 21.7), (xm, YP + 8, 21.7)], 'roof'); g.face([(XP0 + q, yb, z), (XP0 + q, YP + q, z), (xm, YP + 8, 21.7), (xm, yb, 21.7)], 'roof')
    g.face([(XP1 - q, yb, 17.6), (XP0 + q, yb, 17.6), (XP0 + q, yb, z), (xm, yb, 21.7), (XP1 - q, yb, z)], 'trim')                                    # its back over the roof of the side wing
    chimney(g, 69.5, 24, 21.4); chimney(g, 60.5, 27.5, 21.3)
    # terrace before the doorway: two levels with low walls and steps, it ends in the slope of the ground
    ya, yb_ = 10.6, -.6; zl = .5; X0, X1 = XP0 + .4, XP1 - .4; w = .45; h = 3.2
    g.box(X0, ya, -7, X1, YP + .95, zf, 'stone2', faces='ewt'); g.box(X0, yb_, -7, X1, ya, zl, 'stone2', faces='sewt')
    for k in range(6): g.box(c - h, ya - .36 * (6 - k), zl, c + h, ya - .36 * (5 - k), zl + (zf - zl) * (k + 1) / 7, 'base', 'stone', faces='st')
    g.face([(c - h, ya, zl + (zf - zl) * 6 / 7), (c + h, ya, zl + (zf - zl) * 6 / 7), (c + h, ya, zf), (c - h, ya, zf)], 'base')
    for k in range(18): g.box(c - h, yb_ - .34 * (k + 1), zl - 3.2, c + h, yb_ - .34 * k, zl - .165 * (k + 1), 'base', 'stone', faces='st')
    for s in (1, -1):
        x0, x1 = sorted((s * h, s * (h + .5))); g.box(c + x0, ya - 2.3, zl, c + x1, ya + w, zf + .1, 'base', 'stone', faces='nsewt')                 # cheeks of the steps
        P = [(yb_ + w, zl + .3), (yb_, zl + .3), (yb_ - 6.3, zl - 2.7), (yb_ - 6.3, -7), (yb_ + w, -7)]
        for x, m in ((c + x0, -1), (c + x1, 1)): g.face([(x, u, v) for u, v in P][::m], 'base')
        for (u0, v0), (u1, v1) in zip(P[:4], P[1:4]): g.face([(c + x0, u1, v1), (c + x1, u1, v1), (c + x1, u0, v0), (c + x0, u0, v0)], 'stone')
        a, b = sorted((s * (h + .5), s * (XP1 - .4 - c))); o = (XP1 + XP0) / 2 - c if s < 0 else 0
        a, b = (c + a, X1) if s > 0 else (X0, c + b)
        g.box(a, ya, zf - 1.2, b, ya + w, zf + .4, 'base', 'stone', faces='nst'); g.box(a, yb_, zl, b, yb_ + w, zl + .4, 'base', 'stone', faces='nst')
        x0, x1 = (X1 - w, X1 + .04) if s > 0 else (X0 - .04, X0 + w); g.box(x0, ya, zf, x1, YP - .1, zf + .4, 'base', 'stone', faces='sewt'); g.box(x0, yb_ - .04, zl, x1, ya, zl + .4, 'base', 'stone', faces='sewt')
        lamp(g, c + s * 5.4, yb_ + 1.6, zl, .8, False)


def side_wing(g):
    """Long outer wing: the street front repeats the rhythm of the wings (estimated), the court side is plain."""
    a, b = 70.5, 79.85; xr = XP1 - 5.3; hx = 2.4; zc = Z_W0
    def street(y0, y1, n, z1, bars):
        m = (y1 - y0) / n; f = lambda u: m * (u + .5)
        with g.at(XP1, y0, 0, 90):
            wall(g, 0, y1 - y0, Z_PL, z1, 0, [(f(i) - HW, f(i) + HW, *r) for i in range(n) for r in (W1, W2, W3)])
            for i in range(n):
                for r in (W1, W2, W3): window(g, f(i) - HW, f(i) + HW, *r, 0, bars)
            for i in range(n + 1): g.box(max(0, m * i - .85), -.13, CAP[0], min(y1 - y0, m * i + .85), 0, CAP[1], 'trim', faces='sbew')
            sweep(g, [(0, 0), (y1 - y0, 0)], [(.1, -7), (.1, 1.9), (0, 2.18)], 'base')
    street(YP, 31.0, 4, Z_P0, 1); street(31.0, a, 10, zc, .5); court(g, (XP1, b), (XP1, YE), zc, 16)
    # passage to the court
    wall_ = lambda p, q, z0, z1: g.face([(*p, z0), (*q, z0), (*q, z1), (*p, z1)], 'wall')
    wall_((XP1, a), (xr, a), -7, zc); wall_((xr, b), (XP1, b), -7, zc)
    ym = (a + b) / 2; g.facade((xr, a), (xr, b), 5.6, zc, [(ym - a - 1.5, ym - a + 1.5)], [W2, W3], 'wall', .22, .3); wall_((xr, a), (xr, ym - hx), -7, 5.6); wall_((xr, ym + hx), (xr, b), -7, 5.6)
    g.box(xr, ym - hx - .4, 5.6, xr + .25, ym + hx + .4, 6.2, 'trim', faces='sentb')
    x = XP0 - .9; g.face([(xr, ym - hx, -7), (x, ym - hx, -7), (x, ym - hx, 5.6), (xr, ym - hx, 5.6)], 'wall2'); g.face([(xr, ym + hx, -7), (x, ym + hx, -7), (x, ym + hx, 5.6), (xr, ym + hx, 5.6)][::-1], 'wall2'); g.face([(xr, ym - hx, 5.6), (xr, ym + hx, 5.6), (x, ym + hx, 5.6), (x, ym - hx, 5.6)][::-1], 'wall2')
    # court side
    court(g, (x, YE - 19.0), (x, ym + hx), Z_W1, 3); court(g, (x, ym - hx), (x, YW2), Z_W1, 3); g.face([(x, ym + hx, 5.6), (x, ym - hx, 5.6), (x, ym - hx, Z_W1), (x, ym + hx, Z_W1)], 'wall')
    # cornice and roof
    sweep(g, [(XP1, 31.0), (XP1, a), (xr, a), (xr, b), (XP1, b), (XP1, YE), (XP0 - .9, YE), (XP0 - .9, YE - 4.0), (14.2, YE - 4.0)], scaled(CORN[:1] + CORN[2:4] + CORN[6:], Z_W0, Z_W1))
    e = .7; xo, xi, xm, zr, z = XP1 + e, x - e, 65.0, Z_WR + .3, Z_W1; g.face([(xo, 31, z), (xo, a + e, z), (xm, a + e, zr), (xm, 31, zr)], 'roof'); g.face([(xo, b - e, z), (xo, YE + e, z), (xm, YE - 8, zr), (xm, b - e, zr)], 'roof')
    g.face([(xr + e, a + e, z), (xr + e, b - e, z), (xm, b - e, zr), (xm, a + e, zr)], 'roof'); g.face([(xo, YE + e, z), (xi, YE + e, z), (xm, YE - 8, zr)], 'roof')
    for ya, s in ((a + e, 1), (b - e, -1)): g.face([(xr + e, ya, z), (xo, ya, z), (xm, ya, zr)][::-s], 'roof')
    g.face([(xi, 31, z), (xm, 31, zr), (xm, YE - 8, zr), (xi, YE + e, z)], 'roof')
    for y in (52, 98, 112): chimney(g, xm + 1.5, y, 20.8, 1.2)
    for y in (60, 90, 120):
        with g.at(XP1, y, 0, 90): dormer(g, 0, 1.4, Z_W1 + .55)


def rear_wing(g):
    """Rear wing on the south street with a gated passage beside the south block."""
    x0, x1, y0, y1 = 14.2, XP0 - .9, YE - 19.0, YE - 4.0; n = 7
    court(g, (x0 - 3, y0), (x1, y0), Z_W1, 4)
    B = 4.6; court(g, (x1, y1), (x0, y1), Z_W0, n, -1, (W2, W3))
    g.box(x0 + .8, y1, B, x0 + 4.6, y1 + .06, B + 3.3, 'dark', faces='en'); g.box(x0 + .5, y1, B + 3.3, x0 + 4.9, y1 + .3, B + 4.0, 'trim', faces='enwtb')
    ym = (y0 + y1) / 2; e = .7; xv = XV
    g.face([(XS, y0 - e, Z_W1), (x1, y0 - e, Z_W1), (xv, ym, Z_WR), (XS, ym, Z_WR)], 'roof'); g.face([(XS, ym, Z_WR), (xv, ym, Z_WR), (x1, y1 + e, Z_W1), (XS, y1 + e, Z_W1)], 'roof')
    g.face([(x1, YE, -1), (x1, y1, -1), (x1, y1, Z_W1), (x1, YE, Z_W1)], 'wall'); court(g, (XP1, YE), (x1, YE), Z_W0, 4, rows=(W2, W3)); chimney(g, 30, ym + 1, 20.2)


def spine(g):
    """Half of the middle wing with the hall."""
    z, zr = 23.6, 26.6; e = .6; court(g, (XS, YW2), (XS, YE - 19.0), z, 10, rows=(W1, W2, W3, W4)); g.face([(XS, YW2 - 7, 17), (XS, YW2, 17), (XS, YW2, z), (XS, YW2 - 7, z)], 'wall'); sweep(g, [(XS, YW2 - 7), (XS, YS0)], [(0, z - .9), (.12, z - .85), (.12, z - .4), (e, z)])
    g.face([(XS + e, YW2 - 7, z), (XS + e, YS0, z), (0, YS0, zr), (0, YW2 + 1, zr)], 'roof'); g.face([(0, YW2 - 7, z), (XS + e, YW2 - 7, z), (0, YW2 + 1, zr)], 'roof'); chimney(g, 5, 74, 25.4, 1.0)


def south(g):
    """South block: a paler copy of the front with a glazed arch at street level (its street front is known from one photo)."""
    xt, xi = 14.2, 7.4; B = 4.6; zb0, zb1, z0, z1 = 17.6, 18.8, 23.2, 26.3; L = YS1 - YS0
    with g.at(0, YS1, 0, 180):                                                                                          # frame of its own front: y goes into the block
        for s in (1, -1):
            a, b = sorted((s * xi, s * xt)); c = s * 10.8; q = [B + 2.0 + 2.1 * i for i in range(4)]
            wall(g, a, b, B, zb0, 0, [(c - .95, c + .95, B + 1.0, 15.6)]); wall(g, a, b, zb1, z0, 0); wall(g, c - .95, c + .95, B + 1.0, 15.6, 0, [(c - .55, c + .55, z, z + 1.7) for z in q], 'trim')
            for z in q: window(g, c - .55, c + .55, z, z + 1.7, 0, 0, .15, .3, 'trim')
            g.face([(s * xi, 3.2, B), (s * xi, 0, B), (s * xi, 0, z0), (s * xi, 3.2, z0)][::s], 'wall'); g.face([(s * xi, 1.2, -1), (s * xi, 0, -1), (s * xi, 0, B), (s * xi, 1.2, B)][::s], 'base'); g.box(a - .1, -.1, -1, b + .1, 0, B + .9, 'base', faces='sewt')
            g.box(*sorted((s * 8.3, s * 10.4))[:1], 1.0, z1 - .1, sorted((s * 8.3, s * 10.4))[1], 13.5, 28.9, 'trim', 'metal', faces='nsewt')
        R = 4.3; zs = B + 7.6; A = [(R, B), (R, zs)] + [(R * math.cos(t), zs + 3.6 * math.sin(t)) for t in (.35, .75, 1.15)] + [(0, zs + 3.95)]; A = A + [(-x, z) for x, z in A[-2::-1]]
        g.face([(-xi, 1.2, B)] + [(x, 1.2, z) for x, z in A[::-1]] + [(xi, 1.2, B), (xi, 1.2, zb0), (-xi, 1.2, zb0)], 'trim')
        wall(g, -xi, xi, -1, B, 1.2, mat='base')
        for p, r in zip(A, A[1:]): g.face([(p[0], 1.2, p[1]), (r[0], 1.2, r[1]), (r[0], 2.4, r[1]), (p[0], 2.4, p[1])], 'trim')
        g.face([(x, 2.4, z) for x, z in A], 'window_lit', [(.5, .2)] * len(A))
        for x in (-2.6, -1.0, 1.0, 2.6): g.face([(x - .06, 2.3, B), (x + .06, 2.3, B), (x + .06, 2.3, zs + 2.4), (x - .06, 2.3, zs + 2.4)], 'frame')
        for z in (B + 5.0, zs): g.face([(-R, 2.32, z - .07), (R, 2.32, z - .07), (R, 2.32, z + .07), (-R, 2.32, z + .07)], 'frame')
        g.box(-1.9, 1.5, B, 1.9, 2.4, B + 3.6, 'trim', faces='sewt'); g.box(-1.0, 1.42, B, 1.0, 1.5, B + 2.6, 'door', faces='sewt')
        g.face([(-xi, 3.2, zb1), (xi, 3.2, zb1), (xi, 3.2, z0), (-xi, 3.2, z0)], 'wall2'); g.face([(-xi, 1.2, zb1), (xi, 1.2, zb1), (xi, 3.2, zb1), (-xi, 3.2, zb1)], 'stone'); g.face([(-xi, 3.2, z0), (xi, 3.2, z0), (xi, 0, z0), (-xi, 0, z0)], 'trim')
        for c in (-5.2, -2.6, 0, 2.6, 5.2): g.pane([(c - .6, 3.05, zb1 + .2), (c + .6, 3.05, zb1 + .2), (c + .6, 3.05, 22.0), (c - .6, 3.05, 22.0)], .4, .8)
        for i in range(8): c = -xi + .4 + (2 * xi - .8) * i / 7; g.box(c - .25, 1.2, zb1, c + .25, 1.7, 22.5, 'wall', faces='sew'); g.box(c - .4, 1.1, 22.5, c + .4, 1.8, z0, 'trim', faces='sewb')
        g.box(-xi, 1.25, zb1, xi, 1.45, zb1 + .95, 'trim', faces='snt')
        P = [(-xt, L), (-xt, 0), (-xi, 0), (-xi, 1.2), (xi, 1.2), (xi, 0), (xt, 0), (xt, L)]; sweep(g, P, [(0, zb0), (.16, zb0 + .5), (.16, zb1), (0, zb1 + .02)])
        P = [(-xt, L), (-xt, 0), (xt, 0), (xt, L), (-xt, L)]; sweep(g, P, [(0, z0), (.12, z0), (.16, z0 + 1.6), (.7, z1 - .3), (.7, z1), (0, z1 - .1)]); Z = z1 - .1
        g.face([(-xt, L, Z), (-xt, 0, Z), (xt, 0, Z), (xt, L, Z)], 'metal'); g.box(-8.3, 1.0, Z, 8.3, 2.2, 28.9, 'trim', 'metal', faces='nst')
        for i in range(4): g.box(-5.6, 17.5 + 4.2 * i, Z, 5.6, 19.3 + 4.2 * i, Z + .5, 'metal', 'glass', faces='nsewt')
    for s in (1, -1):                                                                                                    # side walls with tall strips of glass
        a, b = (s * xt, YS0), (s * xt, YS1); court(g, *((a, b) if s > 0 else (b, a)), z0, 6, -1, [(8.0, 11.5), (12.0, 15.6)])
    g.face([(-xt, YS0, 17), (xt, YS0, 17), (xt, YS0, z0), (-xt, YS0, z0)], 'wall')


# -- forecourt ---------------------------------------------------------------------------------------------------------------------
def lamp(g, x, y, z, k=1.0, fine=True):
    """Lamp of the terraces: red granite steps, white column, a crown of five globes."""
    n = 7 if fine else 5; m = 5 if fine else 4
    with g.at(x, y, z, 0, k, k, k):
        if fine: g.cbox(-1.1, -1.1, 0, 1.1, 1.1, .30, 'red', .08, bottom=False); g.cbox(-.73, -.73, .30, .73, .73, 1.0, 'red', .16, bottom=False); g.box(-.32, -.32, 1.0, .32, .32, 1.33, 'base', faces='nsew'); g.cbox(-.3, -.3, 1.33, .3, .3, 1.78, 'trim', .08, bottom=False)
        else: g.box(-.73, -.73, 0, .73, .73, 1.0, 'red', faces='nsewt'); g.box(-.3, -.3, 1.0, .3, .3, 1.78, 'trim', faces='nsewt')
        g.revolve([(.15, 1.78), (.11, 3.62)], n, 'trim'); g.revolve([(.11, 3.62), (.36, 3.74), (.36, 3.84), (.06, 4.2)] if fine else [(.11, 3.62), (.36, 3.84), (.06, 4.2)], n, 'dark')
        for i in range(5):
            a = TAU * (i + .5) / 4; cx, cy, cz = (.30 * math.cos(a), .30 * math.sin(a), 4.08) if i < 4 else (0, 0, 4.36); r = .16
            g.revolve([(0, cz - r), (r * .87, cz - r * .5), (r * .87, cz + r * .5), (0, cz + r)] if fine else [(0, cz - r), (r, cz), (0, cz + r)], m, 'floodlight', cx, cy)


def forecourt(g):
    """Terrace, two flights of steps, the drive between them and the lamps. The ends sink into the slope of the ground."""
    yt, yl, yf = -2.7, -5.1, -11.6; zl, zf = -1.2, -1.62; w = 7.6                                                          # upper flight, drive (falls to the street), top of the lower flight
    g.face([(-w, yt, 0), (w, yt, 0), (w, 1.85, 0), (-w, 1.85, 0)], 'stone2'); g.face([(-5.6, 1.85, 0), (5.6, 1.85, 0), (5.6, 4.1, 0), (-5.6, 4.1, 0)], 'stone2')
    for k in range(7): g.box(-w, yl + .343 * k, zl - .12, w, yl + .343 * (k + 1), zl * (7 - k) / 8, 'base', 'stone', faces='st')
    g.face([(-w, yt, zl / 8), (w, yt, zl / 8), (w, yt, 0), (-w, yt, 0)], 'base')
    for s in (1, -1):                                                                                                    # granite terraces before the towers, planters on them
        x0, x1 = sorted((s * w, s * 14.9)); y0, y1 = -5.0, -.1; r = .5
        g.box(x0, y0, -7, x1, y1, .02, 'base', faces='sew'); g.box(x0 - .06, y0 - .06, .02, x1 + .06, y0 + r, .2, 'stone', faces='nsewtb'); g.box(x0 - .06, y0 + r, .02, x0 + r, y1, .2, 'stone', faces='ewtb'); g.box(x1 - r, y0 + r, .02, x1 + .06, y1, .2, 'stone', faces='ewtb'); g.face([(x0 + r, y0 + r, .06), (x1 - r, y0 + r, .06), (x1 - r, y1, .06), (x0 + r, y1, .06)], 'stone2')
        for x in (x0 + .3, x1 - .3): g.revolve([(.16, .2), (.10, .34), (.28, .60), (.28, .72)], 5, 'gold', x, y0 + .25, cap1='ground')
        # lamp on its granite block beside the lower steps
        c = s * 11.5; g.box(c - 2.35, -14.05, -7, c + 2.35, -9.0, zf + .06, 'base', 'stone', faces='nsewt'); g.box(c - 1.8, -13.1, zf + .06, c + 1.8, -9.6, -.88, 'base', 'stone', faces='nsewt'); lamp(g, c, -11.35, -.88, 1.03)
        # low walls along the drive
        x0, x1 = sorted((s * 13.85, s * 21.4)); g.box(x0, yf - .5, -7, x1, yf, zf + .22, 'base', 'stone', faces='nsewt')
    # drive: grey paving, asphalt ramps on both sides
    P = [(-21.4, yf, zf), (21.4, yf, zf), (21.4, yl + 1.0, zl), (15.0, yl + 3, zl), (-15.0, yl + 3, zl), (-21.4, yl + 1.0, zl)]; g.face([P[0], P[1], P[2], P[5]], 'stone'); g.face([P[5], P[2], P[3], P[4]], 'stone')
    g.face([(-9.15, yf, zf - .16), (9.15, yf, zf - .16), (9.15, yf, zf), (-9.15, yf, zf)], 'base')
    for k in range(7): g.box(-9.15, yf - .32 * (k + 1), -6, 9.15, yf - .32 * k, zf - .15 * (k + 1), 'base', 'stone', faces='st' if k < 6 else 'sewt')
    F = lambda s, m, *P: g.face([(s * x, y, z) for x, y, z in P][::s], m)
    for s in (1, -1):
        a, b, c, d, e, f, h, i = (21.4, yl + 1.0, zl), (21.4, yf - .5, zf), (26.2, -17.6, -2.82), (37.2, -17.2, -2.95), (36.2, -12.0, -2.6), (32.0, -8.0, -2.15), (27.0, -5.3, -1.8), (22.9, -4.6, -1.45)
        for P in ((a, b, h, i), (b, f, h), (b, c, f), (c, e, f), (c, d, e), (b, (21.4, -17.0, -2.80), c)): F(s, 'ground', *P)
        F(s, 'ground', (15.0, yl + 3, zl), a, i, (23.0, 22.0, -1.36), (15.2, 22.0, -1.36)); F(s, 'ground', i, (27.0, -1.6, -2.25), (27.0, 22.0, -1.62), (23.0, 22.0, -1.36))             # beside the tower
        curve(g, s)
    sign(g)


# front edge of the curved wall beside the drive, right side; the paved path behind it, the lawn that falls to the ground of the map
EDGE = [(22.9, -5.8), (25.9, -6.1), (28.8, -7.0), (31.8, -8.9), (34.2, -11.2), (35.2, -12.3)]
PATH = [(23.0, -2.6), (26.8, -2.9), (30.3, -4.1), (33.7, -6.5), (36.6, -9.8), (38.3, -13.3)]
LAWN = [(23.0, 1.4, -2.2), (28.4, .9, -2.24), (33.0, -.9, -2.36), (37.0, -4.0, -2.54), (40.5, -8.2, -2.74), (42.4, -13.3, -2.94)]
POLES = [(25.4, -4.5), (27.6, -4.75), (29.7, -5.55), (31.7, -6.7), (33.4, -8.2), (35.0, -9.85), (36.3, -11.9)]


def curve(g, s):
    """Curved granite wall with a row of seven upright flags behind it."""
    z, zb = -1.35, -1.7; F = lambda m, *P: g.face([(s * x, y, h) for x, y, h in P][::s], m)
    for (a, b), (c, d), (e, f) in zip(zip(EDGE, EDGE[1:]), zip(PATH, PATH[1:]), zip(LAWN, LAWN[1:])):
        F('base', (*a, -7), (*b, -7), (*b, z), (*a, z)); F('stone', (*a, z), (*b, z), (*d, z - .04), (*c, z - .04)); F('ground', (*c, z - .04), (*d, z - .04), f, e)
    B = [EDGE[-1], (36.9, -16.5), (39.9, -16.5), (39.9, -13.3)]
    for a, b in zip(B, B[1:]): F('base', (*a, -7), (*b, -7), (*b, zb), (*a, zb))
    F('stone', *[(*p, zb) for p in B]); F('base', (*EDGE[-1], zb), (39.9, -13.3, zb), (*PATH[-1], z - .04), (*EDGE[-1], z))
    for x, y in POLES:
        x *= s; g.tube((x, y, z - .1), (x, y, 7.15), .045, 3, 'metal')
        a, b = x + s * .06, x + s * 1.16; m = x + s * .60; Q = [(a, 4.98), (b, 4.93), (b, 7.02), (a, 7.08)]; K = [(m, 5.74), (m + .25, 6.0), (m, 6.26), (m - .25, 6.0)]
        g.face([(u, y, v) for u, v in Q][::s], 'blue'); g.face([(u, y + .04, v) for u, v in Q][::-s], 'blue'); g.face([(u, y - .04, v) for u, v in K], 'yellow'); g.face([(u, y + .08, v) for u, v in K][::-1], 'yellow')


BLOCK = {'Ғ': ([(0, 0), (0, 1), (.62, 1)], [(-.12, .5), (.5, .5)]), 'Ы': ([(0, 1), (0, 0), (.46, 0), (.46, .55), (.08, .55)], [(.8, 0), (.8, 1)]), 'Л': ([(0, 0), (.24, 1), (.70, 1), (.70, 0)],), 'М': ([(0, 0), (0, 1), (.42, .3), (.84, 1), (.84, 0)],),
         'О': ([(.4, 0), (0, .24), (0, .76), (.4, 1), (.8, .76), (.8, .24), (.4, 0)],), 'Р': ([(0, 0), (0, 1), (.6, 1), (.6, .42), (.08, .42)],), 'Д': ([(-.02, -.08), (.0, .08), (.84, .08), (.86, -.08)], [(.12, .16), (.3, 1), (.7, 1), (.7, .16)]),
         'А': ([(0, 0), (.38, 1), (.76, 0)], [(.2, .3), (.56, .3)]), 'С': ([(.70, .84), (.38, 1), (0, .76), (0, .24), (.38, 0), (.70, .16)],)}


def sign(g):
    """Letters of the sign, 1.1 m high, terracotta red, on a rail along the right wall."""
    z, h, t = -.86, 1.12, .25
    for word, P in (('ҒЫЛЫМ', [(23.3, -4.95), (26.2, -5.25), (29.2, -6.35)]), ('ОРДАСЫ', [(30.1, -6.8), (32.9, -8.75), (35.4, -11.1)])):
        w = [max(p[0] for l in BLOCK[c] for p in l) for c in word]; L = [math.dist(a, b) for a, b in zip(P, P[1:])]; total = sum(w) + .30 * (len(w) - 1); k = sum(L) / total; u = 0
        for c, v in zip(word, w):
            m = (u + v / 2) * k; i = 0 if m < L[0] else 1; m -= L[0] * i; a, b = P[i], P[i + 1]; d = ((b[0] - a[0]) / L[i], (b[1] - a[1]) / L[i])
            with g.at(a[0] + d[0] * (m - v / 2 * k), a[1] + d[1] * (m - v / 2 * k), 0, math.degrees(math.atan2(d[1], d[0]))):
                for l in BLOCK[c]:
                    for (xa, za), (xb, zb) in zip(l, l[1:]):
                        n = math.dist((xa * k, za * h), (xb * k, zb * h)); ex, ez = (xb - xa) * k / n, (zb - za) * h / n; q = [(xa * k - ez * t / 2, z + za * h + ex * t / 2), (xa * k + ez * t / 2, z + za * h - ex * t / 2), (xb * k + ez * t / 2, z + zb * h - ex * t / 2), (xb * k - ez * t / 2, z + zb * h + ex * t / 2)]
                        g.face([(x, -.05, y) for x, y in q], 'red'); g.face([(x, .05, y) for x, y in q][::-1], 'red')
            u += v + .30
        for a, b in zip(P, P[1:]):
            n = (.06 * (b[1] - a[1]) / math.dist(a, b), -.06 * (b[0] - a[0]) / math.dist(a, b)); A, B, C = [[(p[0] + n[0] * k, p[1] + n[1] * k, h_) for p in (a, b)] for k, h_ in ((1, z - .16), (1, z - .06), (-1, z - .06))]
            g.face([A[0], A[1], B[1], B[0]], 'metal'); g.face([B[0], B[1], C[1], C[0]], 'metal')
            for x, y in (a, b): g.face([(x - .04, y, -1.4), (x + .04, y, -1.4), (x + .04, y, z - .1), (x - .04, y, z - .1)], 'metal')


def build(hi=False):
    g = Geo(57)
    with g.at(0, YF, LIFT):
        for m in (1, -1):
            with g.at(0, 0, 0, 0, m):
                tower(g); arch(g); shells(g); wing(g); pavilion(g); side_wing(g); rear_wing(g); spine(g)
                with g.at(XT, 0, 0, 90): side(g)
        portal(g); plates(g); emblem(g); loggia(g); attic(g); roofs(g); south(g); forecourt(g)
    return g


HAS_HI = False
