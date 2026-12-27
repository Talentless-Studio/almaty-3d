"""Monument to Abay (1960, sculptor Kh. Nauryzbaev, architect I. Belotserkovsky) on Abay square: bronze figure on a plinth of rock-faced
pink Kurday granite, a stepped platform in front of the Palace of the Republic.

Front (-Y) = west, Dostyk avenue; the palace stands behind the back (+Y). x runs to the right of a viewer in front, z = 0 is the pavement.
Plinth, joints of the blocks, steps, plaque and the figure are measured on six photos solved together (see SOURCES.md); the scale is the
published 13.7 m from the pavement to the top of the head.
"""
import math
from kit import Geo, TAU

ID = 'abay_monument'
META = dict(name_kk='Абай ескерткіші', name_ru='Памятник Абаю Кунанбаеву', name_en='Monument to Abay Qunanbaiuly',
            lat=43.2431128, lon=76.9574977, rotation_deg=275.1, height_m=13.7, osm_ids=['way/1263428387'])
WARM = '#ff9438'                                         # floodlights at the foot of the front and the sides (2024)
COLOURS = {
    'wall': ('#b98d74', 0, .88, WARM, .30), 'wall2': ('#ab7e65', 0, .90, WARM, .27), 'stone': ('#c59c83', 0, .86, WARM, .33), 'soffit': ('#986c55', 0, .92, WARM, .23),
    'red': '#93705c', 'concrete': ('#b99a84', 0, .92, WARM, .20),
    'trim': ('#c1a28a', 0, .82, WARM, .05), 'crown': ('#ae907a', 0, .86, WARM, .04),
    'green': ('#454a45', .45, .52, '#dba04c', .11), 'frame': ('#454a45', .45, .52, '#e8b368', .20), 'door': ('#454a45', .45, .52, '#d2984a', .075), 'roof': ('#454a45', .45, .52, '#c98f45', .035), 'dark': ('#1b1e1c', .2, .75, '#c98f45', .025), 'gold': ('#78654a', .45, .48, '#ffdf9e', .45), 'metal': ('#3b3426', .4, .55, None, 0), 'ground': ('#8d8880', 0, 1, None, 0)}
SMOOTH = 52
HAS_HI = False
TERRAIN = True
SHOTS = {
    'front': dict(az=0, el=0, z=1.75, target=(0, 0, 6.6), dist=25, lens=34, shift=True, size=(800, 1000)),
    'side': dict(az=46, el=0, z=1.75, target=(0, -1, 6.6), dist=24, lens=34, shift=True, size=(800, 1000)),
    'quarter': dict(az=-36, el=0, z=1.75, target=(0, -1, 6.6), dist=19, lens=26, shift=True, size=(800, 1000)),
    'top': dict(az=0, el=89.9, target=(0, 0, 0), dist=60, lens=80, size=(900, 900)),
    'night': dict(az=0, el=0, z=1.7, target=(0, 0, 6.6), dist=30, lens=42, shift=True, night=True, size=(800, 1000)),
    'close': dict(az=12, el=0, z=1.7, target=(0, -3, 3.4), dist=9.5, lens=22, shift=True, size=(900, 900)),
}

# -- plinth: joints between the eight courses, top to bottom ----------------------------------------------------------------
Z = (7.06, 6.32, 5.50, 4.715, 3.92, 3.10, 2.27, 1.45, .65)
W = (1.53, 1.63, 1.79, 1.93, 2.09, 2.35, 2.51, 2.75, 2.94)       # half width
B = (-.60, .03, .58, 1.12, 1.63, 2.02, 2.52, 2.80, 3.42)         # back edge; the front is upright at y = -F
F = 3.30
FRONT = ((-1.27, -.62, .22, 1.09), (-1.10, -.48, .36, 1.17), (-1.46, -.67, .81, 1.47), (-.87, -.45, .63, 1.03), (-1.26, -.43, .62, 1.86), (-1.51, -.71, .20, 1.50), (-2.13, -.62, .54, 2.08), (-1.99, -.28, .86, 1.68))
SOUTH = ((-2.80, -2.06, -1.65, -.78), (-2.64, -2.0, -1.4, -.52), (-2.57, -2.1, -1.47, -.75, .16), (-2.95, -1.83, -1.45, -.88, -.08, .57), (-2.16, -1.16, -.39, .34, 1.38), (-2.55, -1.55, -.85, -.26, .61, 1.66), (-2.28, -1.65, -.43, .18, 1.24, 2.0), (-2.70, -1.89, -.87, .15, 1.03, 2.07))
NORTH = ((-2.80, -2.39, -1.57, -.60), (-2.65, -2.03, -1.25, -.61, 0), (-2.43, -1.60, -.72, -.15, .66), (-2.90, -1.57, -.72, .08, 1.08), (-2.80, -2.0, -1.30, -.38, .30, 1.30), (-3.0, -2.2, -1.15, -.50, .66, 1.55), (-2.38, -1.60, -.90, -.30, .55, 1.50), (-2.70, -1.90, -1.07, -.10, .90, 2.0))
BACK = ((-.55, .50), (-.75, .10, .80), (-.95, -.10, .85), (-1.10, -.25, .60, 1.25), (-1.30, -.45, .30, 1.20), (-1.50, -.60, .35, 1.30), (-1.60, -.75, .10, .95, 1.75), (-1.90, -1.0, 0, 1.05, 2.0))
ROUGH = {('s', 0, 3): .10, ('s', 1, 0): .10, ('s', 1, 1): .09, ('s', 2, 5): .10, ('s', 4, 0): .13, ('s', 4, 1): .12, ('s', 4, 4): .20, ('s', 5, 0): .10, ('s', 5, 6): .13, ('s', 6, 0): .17, ('s', 6, 2): .19, ('s', 7, 3): .11, ('s', 7, 4): .14, ('s', 7, 6): .10,
         ('n', 2, 2): .16, ('n', 3, 1): .15, ('n', 4, 2): .15, ('n', 4, 5): .10, ('n', 6, 0): .17, ('n', 7, 1): .14, ('n', 7, 0): .10, ('f', 4, 4): .10, ('f', 6, 1): .09, ('f', 6, 2): .07, ('f', 7, 1): .09}


def lerp(T, z):
    for k in range(8):
        if z >= Z[k + 1] or k == 7:
            return T[k + 1] + (T[k] - T[k + 1]) * (z - Z[k + 1]) / (Z[k] - Z[k + 1])


def plinth(g):
    """Rock-faced blocks between thin joints: the front nearly flush, the sides rough; a facet that looks down is a tone darker, one that looks up a tone lighter."""
    r = g.rnd; REC, GAP, TONES = .03, .011, ('stone', 'wall', 'wall2', 'soffit')
    at = {'f': lambda s, z, d: (s, -F - d, z), 's': lambda s, z, d: (lerp(W, z) + d, s, z + d * .2), 'n': lambda s, z, d: (-lerp(W, z) - d, -s, z + d * .2), 'b': lambda s, z, d: (-s, lerp(B, z) + d * .85, z + d * .5)}
    corner = {}                                          # arris points per course: joint above, two on the arris, joint below
    for sx in (-1, 1):
        for c in range(8):
            up, lo = Z[c] - .06, Z[c + 1] + .05; e = lambda: r.uniform(-.02, .04)
            J = lambda k, y: (sx * (W[k] - REC), y, Z[k])
            corner['f', sx, c] = [J(c, -F + REC), (sx * (lerp(W, up) + e()), -F - .01 - e(), up), (sx * (lerp(W, lo) + e()), -F - .01 - e(), lo), J(c + 1, -F + REC)]
            u2, l2 = Z[c] - .17, Z[c + 1] + .19
            corner['b', sx, c] = [J(c, B[c] - REC), (sx * (lerp(W, u2) + .3 * e()), lerp(B, u2) + .17 + e(), u2), (sx * (lerp(W, l2) + .3 * e()), lerp(B, l2) + .16 + e(), l2), J(c + 1, B[c + 1] - REC)]
    for side, cuts, left, right, tones, dep, edge in (('f', FRONT, ('f', -1), ('f', 1), (0, 1, 1, 1, 2), (.008, .04), .032), ('s', SOUTH, ('f', 1), ('b', 1), (1, 2, 1, 2, 1, 0), (.03, .11), .075),
                                                      ('n', [[-s for s in c][::-1] for c in NORTH], ('b', -1), ('f', -1), (1, 2, 1, 2, 1, 0), (.03, .11), .075), ('b', BACK, ('b', 1), ('b', -1), (1, 2, 1), (.04, .10), .09)):
        P = at[side]; N, H = {'f': ((0, -1, 0), (1, 0)), 's': ((1, 0, .2), (0, 1)), 'n': ((-1, 0, .2), (0, -1)), 'b': ((0, .85, .5), (-1, 0))}[side]
        for c in range(8):
            a, b = corner[(*left, c)], corner[(*right, c)]; J = cuts[c]; n = len(J); zu, zl = Z[c], Z[c + 1]
            g.face([a[3], b[3], b[0], a[0]], 'concrete' if side != 'b' else 'red')               # mortar behind the open joints
            hang = .10 if side == 'b' else 0
            for i in range(n + 1):
                if side == 'f' and c in (2, 3) and i == 2:
                    if c == 2:                           # block over the plaque, flat
                        x0, x1 = J[1] + .015, J[2] - .015; g.face([P(x0, 5.10, .02), P(x1, 5.10, .02), P(x1, zu - .015, .02), P(x0, zu - .015, .02)], 'wall2'); g.face([P(x0, zu - .015, .02), P(x1, zu - .015, .02), P(x1, zu, -REC), P(x0, zu, -REC)], 'wall2')
                        for q, w in ((J[1], 1), (J[2], -1)): g.face([P(q, 4.73, -REC), P(q, zu, -REC), P(q + w * .015, zu - .015, .02), P(q + w * .015, 4.73, .02)][::-w], 'wall2')
                        g.face([P(J[1] + .015, zl + .015, .02), P(-.44, zl + .015, .02), P(-.44, 5.11, .02), P(J[1] + .015, 5.11, .02)], 'wall2'); g.face([P(.61, zl + .015, .02), P(J[2] - .015, zl + .015, .02), P(J[2] - .015, 5.11, .02), P(.61, 5.11, .02)], 'wall2')
                    continue
                k = ROUGH.get((side, c, i), 0); lo, hi = dep; D = [r.uniform(lo, hi) + k * r.uniform(.2, .8) for _ in range(4)]
                t = tones[(i * 2 + c * 3 + r.randrange(2)) % len(tones)]; e = lambda s=.4: edge * (1 + r.uniform(-s, s))
                if i: L = [P(J[i - 1] + GAP, zu - GAP, -REC), P(J[i - 1] + e(), zu - e() - hang, D[0] + hang), P(J[i - 1] + e(), zl + e() + hang * .8, D[1] + hang), P(J[i - 1] + GAP, zl + GAP, -REC)]
                else: L = a
                if i < n: R = [P(J[i] - GAP, zu - GAP, -REC), P(J[i] - e(), zu - e() - hang, D[2] + hang), P(J[i] - e(), zl + e() + hang * .8, D[3] + hang), P(J[i] - GAP, zl + GAP, -REC)]
                else: R = b
                tone = lambda d: TONES[max(0, min(3, t + d))]
                g.face([L[1], R[1], R[0], L[0]], tone(-1 if side in 'sn' else 0)); g.face([L[3], R[3], R[2], L[2]], tone(1))        # edges of the block
                if i: g.face([L[3], L[2], L[1], L[0]], tone(0 if side == 'f' else 1))
                if i < n: g.face([R[0], R[1], R[2], R[3]], tone(0))
                if side == 'b': g.face([L[2], R[2], R[1], L[1]], tone(0)); continue
                q = lambda f, h, d: tuple((L[2][j] * (1 - f) + R[2][j] * f) * (1 - h) + (L[1][j] * (1 - f) + R[1][j] * f) * h + N[j] * d for j in range(3))
                bulge = lambda: r.uniform(-.01, .035) + (r.uniform(0, .05) if side != 'f' else 0) + k * r.uniform(.4, .9); off = lambda: r.choice((r.uniform(.10, .38), r.uniform(.10, .38), r.uniform(.55, .88)))
                w = abs((R[1][0] - L[1][0]) * H[0] + (R[1][1] - L[1][1]) * H[1])
                if w > .62: h = off(); U = q(r.uniform(.12, .42), h, bulge()); V = q(r.uniform(.56, .90), h + r.uniform(-.1, .1) if side == 'f' else off(), bulge()); parts = ([L[2], R[2], V, U], [R[2], R[1], V], [R[1], L[1], U, V], [L[1], L[2], U])
                else: U = q(r.uniform(.12, .88), off(), bulge()); parts = ([L[2], R[2], U], [R[2], R[1], U], [R[1], L[1], U], [L[1], L[2], U])
                for p in parts:
                    m = sub(unit(cross(sub(p[1], p[0]), sub(p[2], p[0]))), unit(N)); m = m[2] - m[1] * .5 if side != 'f' else m[2] * .6
                    g.face(p, tone(1 if m < -.15 else -1 if m > .24 else 0))
    t = [corner['f', -1, 0][0], corner['f', 1, 0][0], corner['b', 1, 0][0], corner['b', -1, 0][0]]; g.face(t, 'wall')


# -- platform ----------------------------------------------------------------------------------------------------------------
RISE = .115
SX, SY = (3.98, 4.47, 4.96, 5.45, 5.95), (-7.70, -8.16, -8.63, -9.10, -9.64)
XB, YB, YE = 5.74, -5.15, 6.32


def platform(g):
    T, S = 'trim', 'crown'; z = lambda i: (4 - i) * RISE
    for i in range(5):
        x, y, a, b = SX[i], SY[i], z(i), z(i + 1) if i < 4 else -2.0
        for p, q in (((-x, YB), (-x, y)), ((-x, y), (x, y)), ((x, y), (x, YB))):
            g.face([(*p, b), (*q, b), (*q, a), (*p, a)], S)
        if i:
            u, v = SX[i - 1], SY[i - 1]
            for p in ([(-x, y), (x, y), (u, v), (-u, v)], [(x, y), (x, YB), (u, YB), (u, v)], [(-x, YB), (-x, y), (-u, v), (-u, YB)]):
                g.face([(*c, a) for c in p], T)
    for i in range(4):                                                       # joints of the granite steps, front
        for k in range(7):
            x = -4.35 + 1.45 * k + (.55 if i % 2 else -.05); y = SY[i] - .02
            if abs(x) < SX[i] - .3: g.face([(x - .012, y, z(i + 1)), (x + .012, y, z(i + 1)), (x + .012, y, z(i)), (x - .012, y, z(i))], 'red')
    a, e = z(0), .02; g.face([(-SX[0], SY[0], a), (SX[0], SY[0], a), (SX[0], YB - e, a), (-SX[0], YB - e, a)], T); g.face([(-XB - e, YB - e, a), (XB + e, YB - e, a), (XB + e, YE + e, a), (-XB - e, YE + e, a)], T)
    for p, q in (((-XB, YB), (-SX[0], YB)), ((SX[0], YB), (XB, YB)), ((XB, YB), (XB, YE)), ((XB, YE), (-XB, YE)), ((-XB, YE), (-XB, YB))):
        g.face([(*p, -2.0), (*q, -2.0), (*q, a - .23), (*p, a - .23)], S)
        n = (q[1] - p[1], p[0] - q[0]); k = math.hypot(*n); n = (n[0] / k * e, n[1] / k * e); P, Q = (p[0] + n[0] + n[1], p[1] + n[1] - n[0]), (q[0] + n[0] - n[1], q[1] + n[1] + n[0])
        g.face([(*P, a - .23), (*Q, a - .23), (*Q, a), (*P, a)], T); g.face([(*p, a - .23), (*q, a - .23), (*Q, a - .23), (*P, a - .23)], S)
    for x in (-2.4, 0, 2.4):                                                 # joints of the paving slabs in front of the plinth
        g.face([(x - .012, SY[0], a + .012), (x + .012, SY[0], a + .012), (x + .012, -3.55, a + .012), (x - .012, -3.55, a + .012)], S)
    for y in (-6.6, -5.15, -4.3):
        g.face([(-XB if y > -5.2 else -SX[0], y - .012, a + .012), (XB if y > -5.2 else SX[0], y - .012, a + .012), (XB if y > -5.2 else SX[0], y + .012, a + .012), (-XB if y > -5.2 else -SX[0], y + .012, a + .012)], S)
    g.box(-3.19, -3.545, a, 3.19, 3.545, .65, T, faces='nsewt')


# -- plaque ------------------------------------------------------------------------------------------------------------------
GLYPH = {                                                # cells of 2 cm, 6 high: width, bars 'x0 z0 x1 z1' or four corners counter-clockwise
    'А': (3, '0 0 1 0 2 6 1 6,2 0 3 0 2 6 1 6,1 1 2 2'), 'А ': (5, '0 0 1 0 3 6 2 6,4 0 5 0 3 6 2 6,1 1 4 2'), 'Б': (4, '0 0 1 6,1 5 4 6,1 3 3 4,1 0 3 1,3 0 4 4'), 'Й': (4, '0 0 1 6,3 0 4 6,1 0 3 4 3 6 1 2,1 7 3 8'),
    'И': (4, '0 0 1 6,3 0 4 6,1 0 3 4 3 6 1 2'), 'Р': (4, '0 0 1 6,1 5 3 6,1 3 3 4,3 3 4 6'), 'Һ': (3, '0 0 1 6,1 3 2 4,2 0 3 4'), 'М': (6, '0 0 1 6,5 0 6 6,1 4 3 1 3 3 1 6,3 1 5 4 5 6 3 3'),
    'Қ': (4, '0 0 1 6,1 3 2 3 4 6 3 6,3 0 4 0 2 3 1 3,3 -1 4 0'), 'Ұ': (3, '1 0 2 3,1 3 2 3 1 6 0 6,1 3 2 3 3 6 2 6,0 1 1 2,2 1 3 2'), 'Н': (4, '0 0 1 6,3 0 4 6,1 3 3 4'), 'Е': (4, '0 0 1 6,1 5 4 6,1 3 3 4,1 0 4 1'),
    'В': (4, '0 0 1 6,1 5 3 6,1 3 3 4,1 0 3 1,3 4 4 5,3 1 4 3'), '(': (2, '0 1 1 5,1 5 2 6,1 0 2 1'), ')': (2, '1 1 2 5,0 5 1 6,0 0 1 1'), '1': (2, '1 0 2 6,0 4 1 5'), '8': (3, '0 0 1 6,2 0 3 6,1 5 2 6,1 3 2 4,1 0 2 1'),
    '4': (3, '2 0 3 6,0 2 1 6,0 1 2 2'), '5': (3, '0 3 1 6,1 5 3 6,1 3 3 4,2 1 3 3,0 0 2 1'), '9': (3, '0 3 1 6,1 5 2 6,1 3 2 4,2 1 3 6,0 0 2 1'), '0': (3, '0 0 1 6,2 0 3 6,1 5 2 6,1 0 2 1'), '-': (2, '0 3 2 4')}


def plaque(g):
    """The browser rounds positions to 2 cm along the axes of the map, so the letters are drawn in cells of that grid."""
    x0, x1, z0, z1, y = -.453, .623, 3.90, 5.195, -F - .06; q = lambda a, b, c, d, y, m: g.face([(a, y, c), (b, y, c), (b, y, d), (a, y, d)], m)
    t = math.radians(META['rotation_deg']); s, c = math.sin(t), math.cos(t); yl = y - .036; cell = lambda i, r: ((.02 * i - yl * c) / s, yl, .02 * r)      # column i from the right, row r from the ground
    g.box(x0, y, z0, x1, -F + .04, z1, 'metal', faces='sewtb'); q(x0 + .035, x1 - .035, z0 + .035, z1 - .035, y - .02, 'gold')
    mid = round(((x0 + x1) / 2 * s + yl * c) / .02)
    for text, z, h, gap in ((('А ', 'Б', 'А ', 'Й'), 4.78, 6, 3), ('(ИБРАҺИМ)', 4.58, 5, 1), ('ҚҰНАНБАЕВ', 4.38, 6, 1), ('1845-1904', 4.16, 5, 1)):
        k = mid + (sum(GLYPH[w][0] + gap for w in text) - gap) // 2; r0 = round(z / .02); C = lambda i, r: cell(k - i, r0 + r - (h < 6 and r > 2))      # the lower lines leave out one row
        for w in text:
            for bar in GLYPH[w][1].split(','):
                n = [int(i) for i in bar.split()]
                g.face([C(*p) for p in (zip(n[::2], n[1::2]) if len(n) > 4 else ((n[0], n[1]), (n[2], n[1]), (n[2], n[3]), (n[0], n[3])))], 'metal')
            k -= GLYPH[w][0] + gap


# -- figure ------------------------------------------------------------------------------------------------------------------
def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def unit(a): L = math.sqrt(dot(a, a)) or 1; return (a[0] / L, a[1] / L, a[2] / L)
def pts(s): return [(float(a), -float(b), float(c)) for a, b, c in (p.split() for p in s.split(','))]       # 'x h z, ...': h = metres in front of the plinth's axis


def limb(g, path, mat, n=8, ends=(1, 1), side=(1, 0, 0)):
    """Skin over elliptic rings. path = [(x, h, z, rx, ry)]: rx = half size along `side`, ry = across it; ends = closed tips."""
    Q = [(x, -h, z) for x, h, z, *_ in path]; rings = []; k = len(Q)
    for i in range(k):
        d = unit(sub(Q[min(i + 1, k - 1)], Q[max(i - 1, 0)])); s = side
        u = unit(tuple(s[j] - d[j] * dot(s, d) for j in range(3))); w = cross(d, u); rx, ry = path[i][3], path[i][4] if len(path[i]) > 4 else path[i][3]
        rings.append([tuple(Q[i][j] + u[j] * rx * math.cos(TAU * (m + .5) / n) + w[j] * ry * math.sin(TAU * (m + .5) / n) for j in range(3)) for m in range(n)])
    g.loft(rings, mat, mat if ends[0] else None, mat if ends[1] else None)


def leg(g, rings, mat, n=8):
    """Trouser leg: rings (x, h, z, half length, half width, turn of the foot in degrees)."""
    R = []
    for x, h, z, a, b, t in rings:
        c, s = math.cos(math.radians(t)), math.sin(math.radians(t))
        R.append([(x + s * a * math.sin(q) + c * b * math.cos(q), -(h - c * a * math.sin(q)) + s * b * math.cos(q), z) for q in (TAU * (i + .5) / n for i in range(n))])
    g.loft(R, mat)


def cloth(g, cols, mat, dark=(), back=()):
    """Sheet over columns of points (counter-clockwise from above, bottom to top); dark = strips between two columns that lie in a deep fold, back = strips without floodlight."""
    for i in range(len(cols) - 1):
        for j in range(len(cols[i]) - 1):
            q = []
            for p in (cols[i][j], cols[i + 1][j], cols[i + 1][j + 1], cols[i][j + 1]):
                if p not in q: q.append(p)
            if len(q) > 2: g.face(q, 'dark' if i in dark else 'roof' if i in back else mat)


def fold(g, path, w, h, mat, axis=(0, -2.1)):
    """Crease standing out of a cloth: a small tent along a line."""
    P = path; k = len(P); R = []
    for i in range(k):
        t = unit(sub(P[min(i + 1, k - 1)], P[max(i - 1, 0)])); n = (P[i][0] - axis[0], P[i][1] - axis[1], 0); n = unit(tuple(n[j] - t[j] * dot(n, t) for j in range(3))); s = cross(t, n); e = 0 if i in (0, k - 1) else 1
        R.append([tuple(P[i][j] + s[j] * w * (.4 + .6 * e) * a + n[j] * (h * e if a == 0 else -.03) for j in range(3)) for a in (-1, 0, 1)])
    for a, b in zip(R, R[1:]):
        g.face([a[0], a[1], b[1], b[0]], mat); g.face([a[1], a[2], b[2], b[1]], mat)


# chapan thrown over the shoulders, column by column from the left front edge round the back to the right side; rows: hem, 9.3, 10.3, under
# the edge of the cape, edge of the cape, 12.05, 12.46, 12.66, collar
CHAPAN = [pts(s) for s in (
    '.78 2.34 8.43, .79 2.42 9.3, .79 2.50 10.3, .74 2.62 11.2, .62 2.76 11.65, .48 2.80 12.05, .27 2.60 12.45, .24 2.46 12.62, .22 2.36 12.72',
    '.88 2.52 8.42, .87 2.54 9.3, .84 2.55 10.3, .80 2.62 11.2, .70 2.70 11.65, .57 2.69 12.05, .37 2.50 12.47, .31 2.39 12.64, .27 2.31 12.74',
    '1.02 2.66 8.43, .98 2.65 9.3, .91 2.62 10.3, .88 2.62 11.2, .80 2.74 11.65, .66 2.71 12.05, .48 2.55 12.48, .41 2.41 12.66, .32 2.29 12.75',
    '1.09 2.46 8.40, 1.04 2.46 9.3, .97 2.44 10.3, .94 2.45 11.2, .90 2.55 11.65, .83 2.58 12.05, .72 2.36 12.49, .57 2.31 12.67, .37 2.25 12.76',
    '1.15 2.22 8.41, 1.09 2.24 9.3, 1.01 2.28 10.3, .95 2.34 11.2, .93 2.48 11.65, .91 2.50 12.05, .83 2.32 12.47, .66 2.27 12.65, .38 2.23 12.76',
    '1.27 2.24 8.38, 1.20 2.28 9.3, 1.10 2.34 10.3, 1.00 2.34 11.2, .98 2.38 11.65, .99 2.40 12.05, .94 2.27 12.45, .75 2.23 12.63, .40 2.21 12.76',
    '1.17 2.03 8.27, 1.10 2.07 9.3, .98 2.15 10.3, .90 2.18 11.2, .93 2.18 11.65, 1.00 2.20 12.05, .92 2.17 12.42, .75 2.14 12.60, .40 2.14 12.76',
    '1.08 1.82 8.39, 1.03 1.88 9.3, .92 2.0 10.3, .85 2.0 11.2, .88 1.98 11.65, .93 2.0 12.05, .85 2.05 12.44, .70 2.06 12.62, .37 2.09 12.76',
    '.86 1.55 8.58, .85 1.63 9.3, .76 1.80 10.3, .70 1.83 11.2, .70 1.82 11.65, .74 1.84 12.05, .70 1.93 12.46, .56 1.97 12.62, .31 2.04 12.75',
    '.55 1.28 8.68, .66 1.46 9.3, .63 1.67 10.3, .52 1.72 11.2, .50 1.72 11.65, .52 1.76 12.05, .50 1.90 12.46, .42 1.95 12.62, .25 2.0 12.75',
    '.47 1.45 7.9, .54 1.60 9.3, .50 1.80 10.3, .42 1.80 11.2, .40 1.80 11.65, .40 1.88 12.05, .40 1.96 12.46, .34 1.96 12.62, .20 2.0 12.75',
    '.42 1.20 7.6, .44 1.28 9.3, .38 1.50 10.3, .33 1.56 11.2, .32 1.62 11.65, .32 1.79 12.05, .32 1.92 12.46, .26 1.95 12.62, .16 1.99 12.75',
    '0 1.10 7.45, .05 1.19 9.3, 0 1.34 10.3, -.02 1.44 11.2, -.02 1.52 11.65, -.02 1.70 12.05, 0 1.90 12.46, 0 1.95 12.62, 0 1.98 12.75',
    '-.5 1.04 7.5, -.45 1.24 9.3, -.45 1.41 10.3, -.45 1.50 11.2, -.45 1.56 11.65, -.45 1.66 12.05, -.38 1.89 12.46, -.30 1.96 12.62, -.14 2.0 12.75',
    '-1.02 1.10 7.30, -1.06 1.33 9.3, -1.10 1.50 10.3, -1.10 1.60 11.2, -1.05 1.66 11.65, -.95 1.72 12.05, -.72 1.92 12.46, -.55 2.0 12.63, -.24 2.06 12.76',
    '-1.26 1.52 7.33, -1.20 1.62 9.3, -1.23 1.72 10.3, -1.22 1.72 10.62, -1.23 1.76 10.75, -1.14 1.86 11.6, -.93 2.04 12.42, -.72 2.10 12.63, -.28 2.14 12.77',
    '-1.26 1.86 8.03, -1.18 1.80 9.3, -1.16 1.86 10.3, -1.13 1.90 10.72, -1.23 2.05 10.80, -1.17 2.22 11.5, -1.05 2.33 12.18, -.76 2.24 12.60, -.32 2.22 12.77',
    '-1.24 2.10 7.97, -1.17 1.94 9.3, -1.10 1.92 10.3, -1.02 2.02 10.95, -1.07 2.30 11.05, -1.06 2.42 11.55, -.95 2.46 12.10, -.72 2.36 12.56, -.33 2.30 12.76',
    '-1.05 2.02 7.98, -1.04 1.98 9.3, -1.03 2.0 10.3, -.88 2.15 11.2, -.86 2.44 11.3, -.84 2.52 11.7, -.76 2.50 12.15, -.62 2.44 12.51, -.33 2.37 12.74',
    '-.93 2.0 7.96, -1.0 2.15 9.3, -.98 2.13 10.3, -.77 2.28 11.5, -.73 2.56 11.6, -.73 2.55 12.0, -.66 2.50 12.3, -.53 2.47 12.51, -.32 2.42 12.71',
    '-.72 2.06 7.86, -.95 2.29 9.3, -.93 2.27 10.3, -.67 2.35 11.85, -.62 2.52 11.92, -.62 2.49 12.2, -.56 2.50 12.4, -.46 2.50 12.53, -.30 2.46 12.68')]
# right front panel with its folds, from the deep fold at the side to the lapel; rows: hem, 9.3, 10.3, 11.2, 11.7
PANEL = [pts(s) for s in (
    '-.91 2.26 8.3, -.95 2.29 9.3, -.93 2.27 10.3, -.82 2.26 11.2, -.70 2.34 11.7',
    '-.88 2.0 8.3, -.89 2.0 9.3, -.87 2.04 10.3, -.78 2.18 11.2, -.68 2.36 11.7',
    '-.82 2.58 8.34, -.81 2.61 9.3, -.78 2.67 10.3, -.71 2.69 11.2, -.64 2.63 11.7',
    '-.64 2.46 8.36, -.63 2.50 9.3, -.62 2.58 10.3, -.61 2.61 11.2, -.59 2.58 11.7',
    '-.58 2.69 8.37, -.565 2.73 9.3, -.56 2.74 10.3, -.55 2.74 11.2, -.555 2.69 11.7',
    '-.37 2.65 8.39, -.38 2.67 9.3, -.43 2.68 10.3, -.485 2.67 11.2, -.52 2.65 11.7',
    '-.17 2.63 8.42, -.19 2.68 9.3, -.30 2.81 10.3, -.42 2.81 11.2, -.49 2.73 11.7',
    '-.11 2.53 8.43, -.12 2.56 9.3, -.24 2.71 10.3, -.38 2.74 11.2, -.47 2.69 11.7',
    '-.04 2.72 8.44, -.05 2.73 9.3, -.18 2.89 10.3, -.35 2.91 11.2, -.45 2.78 11.7',
    '.13 2.68 8.46, .12 2.67 9.3, -.07 2.92 10.3, -.30 2.93 11.2, -.41 2.79 11.7')]


def figure(g):
    """Abay walks: right foot in front, a book in the bent left arm, the right hand holds the skirt of the chapan."""
    M, B, D = 'green', 'frame', 'door'; ZP = 7.27            # bronze: chapan, what the floodlights hit full, the legs in the shade of the skirts
    g.box(-1.08, -3.013, 7.06, 1.118, -.83, ZP, M, faces='nsewt')
    cloth(g, CHAPAN, M, dark=(9, 10), back=range(6, 14)); cloth(g, PANEL, M, dark=(0, 1))
    top = pts('-.42 2.62 12.40')[0]
    for a, b in zip(PANEL, PANEL[1:]): g.face([a[-1], b[-1], top], M)
    fold(g, pts('-.58 2.42 12.42, -.66 2.52 12.2, -.76 2.58 11.95, -.86 2.55 11.68, -1.0 2.46 11.38, -1.14 2.24 11.1, -1.22 2.08 10.9'), .06, .05, M)
    # lapel and collar edge on the right side, skirt of the chapan gathered in the hand
    g.face(pts('-1.26 1.80 7.60, -1.22 2.10 7.55, -1.24 2.09 7.97, -1.26 1.84 8.03'), M); g.face(pts('-1.22 2.10 7.55, -.95 2.12 7.70, -.93 2.0 7.96, -1.05 2.02 7.98, -1.24 2.09 7.97'), M); g.face(pts('-.95 2.12 7.70, -.70 2.08 7.84, -.72 2.05 7.88, -.93 2.0 7.96'), M)
    g.face(pts('-1.26 1.52 7.33, -1.24 1.98 7.30, -1.22 2.08 7.55, -1.26 1.80 7.60'), M); g.face(pts('-1.26 1.52 7.33, -1.26 1.80 7.60, -1.26 1.86 8.03'), M)
    for C in (CHAPAN[:10], PANEL[1:]):
        for a, b in zip(C, C[1:]): i = [tuple(p[0][j] + (.0, .16, .05)[j] for j in range(3)) for p in (a, b)] if C is not CHAPAN and C[0] is PANEL[1] else [(p[0][0] * .84, p[0][1] * .985 + (.10 if p[0][1] < -2.2 else -.10), p[0][2] + .05) for p in (a, b)]; g.face([a[0], i[0], i[1], b[0]], 'dark')
    limb(g, [(-1.0, 1.95, 11.2, .15, .17), (-1.06, 1.97, 10.75, .16, .18), (-1.08, 1.98, 10.42, .16, .19)], M, 8); limb(g, [(-1.08, 1.98, 10.46, .09, .13), (-1.10, 2.0, 10.2, .085, .15), (-1.12, 2.03, 9.96, .05, .09)], M, 6)
    # vest with its neck and the hem, trousers, shoes
    V = lambda x, h, z, a, b, dz=0: [(x + a * math.sin(t), -h - b * math.cos(t), z + dz * math.sin(t)) for t in (math.radians(-104 + 26 * i) for i in range(9))]
    N = [(.36 * math.sin(t), -2.30 - .40 * math.cos(t), 12.66 - .30 * max(0, math.cos(t)) ** 2) for t in (math.radians(-104 + 26 * i) for i in range(9))]
    g.loft([V(.15, 2.18, 10.30, .60, .64, .08), V(.15, 2.20, 10.34, .65, .72, .08), V(.10, 2.20, 11.2, .66, .76), V(.08, 2.22, 11.9, .60, .66), N], ['dark', B, B, B], closed=False)
    leg(g, [(-.04, 2.30, 10.42, .42, .40, -4), (-.08, 2.36, 9.4, .37, .32, -6), (-.12, 2.40, 8.5, .33, .26, -10), (-.13, 2.42, 8.0, .35, .25, -10), (-.14, 2.42, 7.64, .36, .26, -10)][::-1], D)
    leg(g, [(.42, 2.16, 10.42, .44, .42, 0), (.50, 2.05, 9.5, .42, .34, 5), (.54, 1.80, 8.85, .43, .33, 10), (.54, 1.59, 8.35, .39, .30, 14), (.53, 1.47, 7.95, .40, .31, 16), (.54, 1.36, 7.62, .37, .27, 16)][::-1], D)
    for q in ('.14 2.54 10.0, .38 2.42 9.3, .62 2.14 8.7, .70 1.80 8.3', '.20 2.44 9.3, .36 2.16 8.6, .50 1.96 8.1, .58 1.74 7.75'): fold(g, pts(q), .055, .05, D, axis=(.3, -1.6))
    fold(g, pts('-.03 2.74 12.30, -.03 2.88 11.9, -.03 2.96 11.2, -.02 2.91 10.36'), .05, .035, B)
    for x, h, a, l in ((-.20, 2.86, -10, .5), (.77, 1.74, 16, .92)):                   # toe, turn, length
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); R = lambda t, w, z: [(x - s * t + c * u, -(h - c * t) + s * u, z) for u in (-w, w)]
        S = [R(0, .08, ZP) + R(.02, .06, 7.34)[::-1], R(.14, .17, ZP) + R(.16, .13, 7.44)[::-1], R(.45, .16, ZP) + R(.42, .12, 7.58)[::-1], R(l, .12, ZP) + R(l, .10, 7.52)[::-1]]
        g.loft(S[::-1], M, M, M)
    # left sleeve with the book, hand
    limb(g, [(.56, 2.20, 12.42, .27, .24), (.85, 2.16, 12.12, .32, .27), (.94, 2.12, 11.80, .33, .30), (.98, 2.08, 11.42, .37, .32), (.97, 2.30, 11.12, .36, .36), (.92, 2.58, 11.0, .25, .34), (.85, 2.88, 10.87, .15, .28)], M, 9, (1, 0))
    for q in ('.90 2.52 11.30, 1.05 2.46 11.52, 1.20 2.30 11.70, 1.26 2.12 11.80', '.88 2.45 11.42, .98 2.42 11.72, 1.08 2.34 11.95', '.96 2.62 11.22, 1.14 2.52 11.34, 1.28 2.32 11.45'): fold(g, pts(q), .05, .045, M, axis=(.93, -2.15))
    g.face([(.85 + .12 * math.cos(TAU * i / 8), -2.86 - .02 * math.sin(TAU * i / 8), 10.87 + .24 * math.sin(TAU * i / 8)) for i in range(8)], 'dark')
    limb(g, [(.84, 2.76, 10.95, .08, .12), (.76, 3.04, 11.0, .08, .13), (.71, 3.16, 11.05, .05, .09)], M, 6)
    u, w = (.316, .949), (.949, -.316); bk = lambda s, t, z: (.66 + u[0] * s + w[0] * t, -3.10 + u[1] * s + w[1] * t, z)
    for q in ([bk(0, .06, 11.02), bk(.8, .06, 11.05), bk(.8, .06, 11.57), bk(0, .06, 11.49)], [bk(.8, -.06, 11.05), bk(0, -.06, 11.02), bk(0, -.06, 11.49), bk(.8, -.06, 11.57)], [bk(0, -.06, 11.02), bk(0, .06, 11.02), bk(0, .06, 11.49), bk(0, -.06, 11.49)], [bk(0, .06, 11.49), bk(.8, .06, 11.57), bk(.8, -.06, 11.57), bk(0, -.06, 11.49)]):
        g.face(q, M)
    limb(g, [(.84, 2.88, 11.14, .04, .10), (.76, 3.13, 11.15, .05, .11), (.63, 3.15, 11.17, .04, .10), (.58, 3.02, 11.2, .03, .08)], M, 5, side=(0, 0, 1))
    head(g, B)


def head(g, M):
    """Broad face with a pointed beard and a skullcap, turned a little to his left."""
    limb(g, [(-.0, 2.24, 12.40, .36, .30), (-.01, 2.28, 12.70, .33, .27), (-.02, 2.36, 12.90, .25, .27)], M, 8, (0, 0))
    with g.at(-.02, -2.51, 0, rot=13):
        E = lambda w, f, b, z, y=0, tilt=0: [((w * math.copysign(abs(math.cos(t)) ** .85, math.cos(t))), y + (-f if math.sin(t) < 0 else b) * abs(math.sin(t)) ** .9, z - tilt * math.sin(t)) for t in (TAU * (i + .5) / 10 for i in range(10))]
        g.loft([E(.13, .26, .08, 12.50), E(.21, .32, .20, 12.62), E(.30, .365, .33, 12.82), E(.35, .385, .39, 13.02), E(.355, .375, .41, 13.18), E(.35, .365, .41, 13.32, 0, .05), E(.36, .375, .42, 13.32, 0, .05), E(.335, .32, .39, 13.45, 0, .03), E(.24, .21, .29, 13.58), E(.10, .07, .13, 13.635)], M, M, M)
        for s in (-1, 1):                                                    # ears, brows, eyes
            g.loft([[(s * .34, .02, 13.04), (s * .34, .13, 13.07), (s * .34, .15, 13.26), (s * .34, .02, 13.28)][::s], [(s * .40, .07, 13.06), (s * .39, .13, 13.09), (s * .42, .16, 13.24), (s * .41, .06, 13.27)][::s]], M, None, M)
            g.face([(s * .05, -.40, 13.20), (s * .25, -.29, 13.20), (s * .26, -.30, 13.25), (s * .04, -.425, 13.25)][::s], M); g.face([(s * .07, -.385, 13.15), (s * .21, -.325, 13.145), (s * .24, -.285, 13.20), (s * .06, -.40, 13.20)][::s], 'dark')
        nose = [(-.035, -.375, 13.20), (.035, -.375, 13.20), (.075, -.385, 12.94), (0, -.475, 12.96), (-.075, -.385, 12.94)]
        for f in ((0, 4, 3), (0, 3, 1), (1, 3, 2), (4, 2, 3)): g.face([nose[i] for i in f], M)
        for s in (-1, 1): g.face([(0, -.40, 12.90), (0, -.45, 12.84), (s * .13, -.405, 12.80), (s * .13, -.36, 12.87)][::s], M); g.face([(s * .13, -.36, 12.87), (s * .13, -.405, 12.80), (s * .24, -.27, 12.66), (s * .24, -.24, 12.74)][::s], M); g.face([(0, -.45, 12.84), (0, -.40, 12.79), (s * .13, -.34, 12.75), (s * .13, -.405, 12.80)][::s], M)
        ring = lambda w, f, b, z: [(-w, -b, z), (-w * .6, -f * .9, z), (0, -f, z), (w * .6, -f * .9, z), (w, -b, z), (0, -b + .06, z)]
        g.loft([ring(.21, .41, .18, 12.76), ring(.18, .435, .21, 12.66), ring(.11, .45, .28, 12.55), ring(.03, .44, .37, 12.44)][::-1], M, M, M)


def build(hi=False):
    g = Geo(7)
    with g.at(0, 0, .06):                                # the square slopes by 2 cm/m on the map: the lowest slab stays visible
        platform(g); plinth(g); plaque(g); figure(g)
    return g
