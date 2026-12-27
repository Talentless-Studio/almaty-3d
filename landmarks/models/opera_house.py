"""Abay Opera House (1941, N. Kruglov, N. Prostakov and T. Basenov): a yellow box with a deep loggia behind square white piers, a gilded
frieze, a lace crest of ram's horns on the roof, eighteen window axes on each long side and a stage tower under a green roof.

Levels and plan come from five photos solved together with the OSM plan (see SOURCES.md); z counts from the paving of the
terrace, x from the axis, y from the centre of the OSM outline. The front (-Y) looks north, to the fountain on Kabanbai Batyr.
"""
import math
from kit import Geo, TAU, offset

ID = 'opera_house'
LIFT = -1.85                                                    # the terrace is cut into the slope: paving under the ground of the origin
TERRAIN = True                                                  # the check sheet stands on the real slope (4 %)
META = dict(name_kk='Абай атындағы опера және балет театры', name_ru='Театр оперы и балета имени Абая', name_en='Abay Opera House',
            lat=43.2486427, lon=76.9457881, rotation_deg=-174.749, height_m=32.6,
            osm_ids=['relation/6609239'] + [f'way/{i}' for i in range(1459045482, 1459045492)])
WARM, WHITE = '#fff0da', '#fff9ef'                               # light inside the loggia, light on the piers and cornices
COLOURS = {'ground': ('#8d8780', 0, .95, None, 0),
           'wall': ('#e2bd7c', 0, .85, '#ffe092', .34), 'wall3': ('#e2bd7c', 0, .85, None, 0), 'wall2': ('#8f7142', 0, .90, '#c09a50', .10), 'trim': ('#dbd9d2', 0, .65, WHITE, .46), 'floodlit': ('#e2e3e1', 0, .60, WHITE, .66), 'amber': ('#e2bd7c', 0, .85, '#ffe1aa', .52),
           'soffit': ('#b5afa1', 0, .85, WARM, .30), 'gold': ('#c2962f', .22, .62, '#ffd070', .34), 'bronze': ('#a07a2a', .22, .62, '#e0b050', .20), 'brass': ('#6a501e', .20, .62, '#c09a40', .07), 'crown': ('#bdbab2', 0, .70, '#ffb244', .95),
           'base': ('#7f7974', 0, .90, WARM, .06), 'stone': ('#8a6154', 0, .85, None, 0), 'concrete': ('#a79a8d', 0, .95, None, 0), 'roof': ('#2a7a59', .10, .55, None, 0),
           'dark': ('#2b221b', 0, .70, None, 0), 'glass': ('#2a3037', .15, .22, None, 0), 'curtain': ('#8b9294', .10, .30, WARM, .08), 'window_lit': ('#3a4047', .10, .30, '#ffc46b', 1.6), 'door': ('#b5aa9f', 0, .60, WARM, .18),
           'white': ('#ecece9', 0, .55, '#ffffff', .75), 'metal': ('#d3d5d2', .05, .55, None, 0), 'blue': ('#00a3bd', 0, .60, '#20c4dc', .22), 'red': ('#b3222c', 0, .60, '#ff4a4a', .25)}
SMOOTH = 24
SHOTS = {
    'front': dict(az=0, el=0, z=-1.2, target=(0, -60, 11.5), dist=62, lens=36, shift=True, size=(1300, 800), sun=40),
    'side': dict(az=-90, el=0, z=2.6, target=(0, -9, 11), dist=125, lens=29, shift=True, size=(1300, 480), sun=40),
    'quarter': dict(az=-32, el=0, z=-1.2, target=(-2, -52, 11), dist=52, lens=27, shift=True, size=(1200, 800), sun=70),
    'top': dict(target=(0, -8, 0), dist=250, lens=66, size=(820, 1000)),
    'night': dict(az=-24, el=0, z=-1, target=(0, -50, 12), dist=66, lens=32, shift=True, size=(1200, 760), night=True),
    'close': dict(az=8, el=0, z=0, target=(1.5, -58, 8.4), dist=18, lens=20, shift=True, size=(1100, 1000), sun=35),
    'west': dict(az=52, el=0, z=0, target=(14, -44, 10), dist=48, lens=26, shift=True, size=(1200, 760), sun=30),
    'air': dict(az=28, el=20, target=(4, -18, 8), dist=135, lens=36, size=(1200, 760)),
}

# -- parameters, metres --------------------------------------------------------------------------------------------------
HP, YP = 16.69, -60.45                                          # portico: half width and front of its wall
HB, YB, YR = 24.8, -53.85, 28.4                                 # body: half width, front, rear
HC, YC0, YC1 = 25.87, -50.7, -40.2                              # corner bays
HU, YU0, YU1 = 18.3, -54.07, -50.18                             # upper volume behind the portico
XL, YM = 11.38, -60.33                                          # loggia: half width; front of the middle of the entablature
COLS = (2.185, 6.55); DOORS = (0, 4.38, 8.76); BAY = (0, 4.37, 8.8)
W0, PITCH = -35.45, 3.34                                        # window axes of the long sides
ZB, ZF, ZL = -.2, 5.9, 15.23                                    # foot of the walls, floor and ceiling of the loggia
Z_EAVE, Z_EDGE, Z_CREST = 16.47, 19.42, 20.58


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


def mould(g, path, prof, closed=False, swap=None):
    """Sweep a profile [(out, z, slot of the step that begins here)] along a plan path with the outside on its right hand."""
    P = [(offset(path, p[0]) if closed else shift(path, p[0])) for p in prof]; n = len(path)
    for j in range(len(prof) - 1):
        z0, z1, m = prof[j][1], prof[j + 1][1], prof[j][2]
        for i in range(n if closed else n - 1):
            k = (i + 1) % n; s = m[i] if isinstance(m, (list, tuple)) else m
            if s: g.face([(*P[j][i], z0), (*P[j][k], z0), (*P[j + 1][k], z1), (*P[j + 1][i], z1)], (swap or {}).get(s, s))


def F(g, x0, x1, z0, z1, y, mat, uv=None): g.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], mat, uv)                # looks to -y
def E(g, y0, y1, z0, z1, x, mat, s=1): g.face([(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)][::s], mat)                    # looks to +x (s = -1: to -x)
def T(g, x0, x1, y0, y1, z, mat, s=1): g.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)][::s], mat)                    # looks up (s = -1: down)
def V(g, pts, y, mat): g.face([(x, y, z) for x, z in pts], mat)                                                                  # flat shape in a front plane
def tip(g, ring, p, mat):                                                                                                        # fan from a ring (counter-clockwise seen from the point) to the point
    for a, b in zip(ring, ring[1:] + ring[:1]): g.face([a, b, p], mat)


def ring(g, x0, x1, z0, z1, t, y, mat):
    """flat rectangular frame"""
    o, i = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)], [(x0 + t, z0 + t), (x1 - t, z0 + t), (x1 - t, z1 - t), (x0 + t, z1 - t)]
    for k in range(4): V(g, [o[k], o[(k + 1) % 4], i[(k + 1) % 4], i[k]], y, mat)


def arch(hw, zs, za, n):
    """pointed arch from the left springing to the right one, 2n + 1 points"""
    h = za - zs; c = (h * h - hw * hw) / (2 * hw); R = hw + c; a = math.atan2(h, c)
    L = [(c - R * math.cos(a * i / n), zs + R * math.sin(a * i / n)) for i in range(n + 1)]
    return L + [(-x, z) for x, z in L[-2::-1]]


def rustic(o, z0=ZB, joints=(1.90, 2.70, 3.49)):
    """ground floor: granite plinth, courses with joints, moulding, belt with its dark drip"""
    p = [(o + .11, ZB, 'base'), (o + .11, 1.05, 'base'), (o, 1.12, 'wall')]
    for z in joints: p += [(o, z - .04, 'wall2'), (o - .04, z, 'wall'), (o, z + .02, 'wall')]
    p += [(o, 4.30, 'wall'), (o + .06, 4.36, 'wall'), (o + .06, 4.50, 'wall'), (o, 4.54, 'wall'), (o, 5.48, 'wall'), (o + .05, 5.54, 'wall'), (o + .10, 5.76, 'dark'), (o + .14, 5.78, 'dark'), (o + .14, 5.86, 'dark'), (0, ZF, None)]
    return [q for q in p if q[1] >= z0]


# -- portico -----------------------------------------------------------------------------------------------------------------
def column(g, x, y, clip=None):
    """Square tapered pier of the loggia; clip = how far it reaches to the right when it leans on a pylon."""
    r = lambda h, z: [(x - h, y - h, z), (x + (h if clip is None else clip), y - h, z), (x + (h if clip is None else clip), y + h, z), (x - h, y + h, z)]
    m = [None, None, None, None] if clip is None else [0, None, 0, 0]                                     # the cut lies on the side wall of the loggia
    def skin(prof):
        for (h0, z0, s), (h1, z1, _) in zip(prof, prof[1:]):
            g.loft([r(h0, z0), r(h1, z1)], [[s if v is not None or clip is None else None for v in m]])
    skin([(.765, ZF - .035, 'floodlit'), (.765, 6.11, 'gold'), (.81, 6.12, 'gold'), (.81, 6.21, 'gold'), (.665, 6.24, 'floodlit'), (.59, 6.76, 'brass'), (.62, 6.78, 'gold'), (.62, 7.10, 'floodlit'), (.585, 7.12, None)])
    for a, (c, w) in ((0, (0, 1.16)), (90, (0, 1.16)), (-90, (0, 1.16))) if clip is None else ((0, (-.16, .84)), (-90, (0, 1.16))):   # white tulips on the gilded strip
        with g.at(x, y, 0, a):
            for i in range(4): u = c - w / 2 + w * (i + .5) / 4; V(g, [(u - .13, 6.83), (u + .13, 6.83), (u, 7.06)], -.68, 'floodlit')
    c = .07
    if clip is None:
        o = lambda h, z: [(x - h + c, y - h, z), (x + h - c, y - h, z), (x + h, y - h + c, z), (x + h, y + h - c, z), (x + h - c, y + h, z), (x - h + c, y + h, z), (x - h, y + h - c, z), (x - h, y - h + c, z)]
        g.loft([o(.585, 7.12), o(.53, 14.15)], 'floodlit')
    else: skin([(.585, 7.12, 'floodlit'), (.53, 14.15, None)])
    skin([(.53, 14.15, 'gold'), (.57, 14.17, 'gold'), (.57, 14.22, 'bronze'), (.60, 14.62, 'bronze'), (.70, 14.88, 'gold'), (.70, 14.98, 'floodlit'), (.66, 15.0, 'floodlit'), (.76, 15.17, 'floodlit'), (.76, ZL, None)])
    for a in (0, 90, -90) if clip is None else (0, -90):                                                  # three leaves on each face, a dark one inside
        with g.at(x, y, 0, a):
            for i in ((-1, 0, 1) if clip is None or a else (-1, 0)):
                u = i * .36 + (.04 if clip is not None and not a else 0)
                g.face([(u - .15, -.63, 14.24), (u + .15, -.63, 14.24), (u + .13, -.67, 14.55), (u, -.72, 14.84), (u - .13, -.67, 14.55)], 'gold'); g.face([(u - .08, -.69, 14.28), (u + .08, -.69, 14.28), (u, -.74, 14.66)], 'brass')
    if clip is not None:                                                                                  # it stands out before the pylon: that side is closed
        for a, b, z0, z1, mt in ((.77, .77, ZF - .035, 6.24, 'floodlit'), (.665, .59, 6.24, 6.9, 'floodlit'), (.59, .53, 6.9, 14.15, 'floodlit'), (.54, .76, 14.15, ZL, 'bronze')): g.face([(x + clip, y - a, z0), (x + clip, YP, z0), (x + clip, YP, z1), (x + clip, y - b, z1)], mt)
    for sx in (-1, 1) if clip is None else (-1,):                                                         # leaves at the corners
        with g.at(x, y, 0, 0, sx): g.loft([[(.55, -.55, 14.42), (.60, -.60, 14.42), (.60, -.54, 14.42)], [(.56, -.76, 14.72), (.78, -.78, 14.72), (.76, -.56, 14.72)], [(.60, -.70, 14.96), (.72, -.72, 14.96), (.70, -.60, 14.96)]], 'gold', 'gold')


def window(g, c, z0, z1, hw, y, arched=False):
    """curtained glass and black bars of a foyer window"""
    F(g, c - hw, c + hw, z0, z1, y, 'curtain'); y -= .05; b = .07; x = .36
    ring(g, c - hw, c + hw, z0, z1, b, y, 'dark')
    if arched:
        zm = z0 + .82
        for s in (-1, 1): F(g, c + s * x - .035, c + s * x + .035, z0 + b, zm, y, 'dark'); F(g, *sorted((c + s * (x + .035), c + s * (hw - b))), zm - .07, zm, y, 'dark')
        n = 4; o = [(c + (x + .035) * math.cos(math.pi * i / n), zm + (x + .10) * math.sin(math.pi * i / n)) for i in range(n + 1)]; i_ = [(c + (x - .035) * math.cos(math.pi * i / n), zm + (x + .03) * math.sin(math.pi * i / n)) for i in range(n + 1)]
        for k in range(n): V(g, [i_[k], o[k], o[k + 1], i_[k + 1]], y, 'dark')
        F(g, c - .035, c + .035, zm + x + .08, z1 - b, y, 'dark')
    else:
        zm = z0 + (z1 - z0) * .68
        for s in (-1, 1): F(g, c + s * x - .035, c + s * x + .035, z0 + b, z1 - b, y, 'dark')
        F(g, c - hw + b, c + hw - b, zm - .035, zm + .035, y - .02, 'dark')


def loggia(g):
    y = YB; xs = [s * c for c in BAY for s in ((1, -1) if c else (1,))]
    T(g, -XL, XL, YP, y, ZF, 'concrete'); T(g, -XL, XL, YM, y, ZL, 'soffit', -1)
    for s in (1, -1): E(g, YP, y, ZF, ZL, -s * XL, 'amber', s)                                            # the same plaster, lit from inside the loggia
    for x in COLS:                                                                                        # beams of the ceiling
        for s in (1, -1): g.box(s * x - .3, YM + .4, ZL - .22, s * x + .3, y, ZL, 'soffit', faces='ewb')
    rows = [(6.9, 9.48), (11.58, 13.29)]; cuts = sorted(xs); z = ZF
    for z0, z1 in rows + [(ZL, ZL)]:                                                                      # back wall round the windows
        F(g, -XL, XL, z, z0, y, 'amber'); z = z1
        if z0 == ZL: break
        for a, b in zip([-XL] + [c + .69 for c in cuts], [c - .69 for c in cuts] + [XL]): F(g, a, b, z0, z1, y, 'amber')
        for c in cuts:
            for s in (1, -1): E(g, y, y + .16, z0, z1, c - s * .69, 'trim', s)
            T(g, c - .69, c + .69, y, y + .16, z1, 'trim', -1); window(g, c, z0, z1, .69, y + .16, z0 > 10)
    for c in cuts:
        with g.at(c, y):
            A, B = [arch(h, 13.23, a, 4) for h, a in ((1.26, 15.07), (1.10, 14.86))]; C, D = [arch(h, 13.23, a, 3) for h, a in ((.95, 14.72), (.80, 14.50))]
            for o, i, zf in ((A, B, 5.95), (C, D, 9.75)):                                                 # white bands along the pointed arch
                o, i = [(o[0][0], zf)] + o + [(o[-1][0], zf)], [(i[0][0], zf)] + i + [(i[-1][0], zf)]
                for k in range(len(o) - 1): V(g, [i[k + 1], o[k + 1], o[k], i[k]], -.06, 'trim')
            for k in range(11):                                                                           # ornament between them
                z = 7.3 + .56 * k
                for s in (1, -1): V(g, [(s * .965, z), (s * 1.085, z + .16), (s * .965, z + .32)][::s], -.05, 'trim')
            for x, z in ((.93, 14.08), (.60, 14.50), (.22, 14.77)):
                for s in (1, -1): V(g, [(s * x - .09, z - .08), (s * x + .09, z - .08), (s * x, z + .11)], -.05, 'trim')
            for p in ([(0, 13.42), (.09, 13.75), (0, 14.38), (-.09, 13.75)], [(.06, 13.46), (.52, 13.44), (.46, 13.66), (.14, 13.62)], [(.10, 13.72), (.40, 13.76), (.28, 13.98), (.08, 13.9)]):
                V(g, p, -.05, 'trim')
                if p[0][0]: V(g, [(-x, z) for x, z in p][::-1], -.05, 'trim')
            F(g, -.86, .86, 11.42, 11.56, -.06, 'trim'); F(g, -.86, .86, 9.60, 9.73, -.06, 'trim')        # panel between the windows: a lozenge and corners
            o, i = [(0, 9.86), (.70, 10.58), (0, 11.30), (-.70, 10.58)], [(0, 10.06), (.50, 10.58), (0, 11.10), (-.50, 10.58)]
            for k in range(4): V(g, [o[k], o[(k + 1) % 4], i[(k + 1) % 4], i[k]], -.05, 'trim')
            V(g, [(0, 10.32), (.26, 10.58), (0, 10.84), (-.26, 10.58)], -.05, 'trim')
            for sx in (1, -1):
                for zc, sz in ((11.32, -1), (9.84, 1)): V(g, [(sx * .74, zc), (sx * .74, zc + sz * .5), (sx * .26, zc)][::sx * sz], -.05, 'trim')
            for s in (1, -1): F(g, *sorted((s * .71, s * .86)), 5.95, 9.60, -.06, 'trim')
    for s in (1, -1):                                                                                     # pilasters of the back wall
        for x0, x1 in [(s * c - .5, s * c + .5) for c in COLS] + [tuple(sorted((s * 10.42, s * XL)))]:
            g.box(x0 - .1, y - .4, ZF, x1 + .1, y, 6.75, 'floodlit', faces='sewt'); g.box(x0, y - .3, 6.75, x1, y, 14.15, 'floodlit', faces='sew')
            mould(g, [(x0, y), (x0, y - .3), (x1, y - .3), (x1, y)], [(0, 14.15, 'bronze'), (.05, 14.6, 'bronze'), (.15, 14.9, 'gold'), (.15, 14.98, 'floodlit'), (.2, 15.17, 'floodlit'), (.2, ZL, None)])


def balustrade(g, c):
    y0, y1 = YP + .03, YP + .23
    g.box(c - 1.30, y0 - .05, 6.76, c + 1.30, y1 + .05, 6.86, 'floodlit', faces='snewtb'); g.box(c - 1.24, y0, ZF, c + 1.24, y1, 6.02, 'floodlit', faces='st')
    for s in (1, -1):
        p = [(s * .99, 6.02), (s * 1.32, 6.02), (s * 1.24, 6.76), (s * .99, 6.76)][::s]; V(g, [(c + x, z) for x, z in p], y0, 'floodlit'); E(g, y0, y1, 6.02, 6.76, c + s * .99, 'floodlit', -s)
        g.box(c + s * .36 - .10, y0, 6.02, c + s * .36 + .10, y1, 6.76, 'floodlit', faces='sew')
    for u in (-.725, 0, .725):                                                                            # gilded lattice: ring and cross
        u += c; o, i = [(u, 6.04), (u + .25, 6.39), (u, 6.74), (u - .25, 6.39)], [(u, 6.16), (u + .16, 6.39), (u, 6.62), (u - .16, 6.39)]
        for k in range(4): V(g, [o[k], o[(k + 1) % 4], i[(k + 1) % 4], i[k]], y0 + .1, 'gold')
        F(g, u - .25, u + .25, 6.36, 6.42, y0 + .12, 'gold'); F(g, u - .03, u + .03, 6.02, 6.76, y0 + .12, 'gold')
        for s in (1, -1):
            for z, k in ((6.03, 1), (6.75, -1)): V(g, [(u + s * .25, z), (u + s * .25, z + .2 * k), (u + s * .11, z)][::s * k], y0 + .1, 'gold')


def letters(g, text, x, z, h, y, mat):
    """capital letters of straight strokes"""
    S = {'К': [(0, 0, 0, 1), (0, .5, .6, 1), (0, .5, .6, 0)], 'А': [(0, 0, .32, 1), (.64, 0, .32, 1), (.14, .32, .5, .32)], 'С': [(.6, .9, .1, .9), (.05, .95, .05, .05), (.1, .1, .6, .1)]}
    for ch in text:
        for x0, z0, x1, z1 in S[ch]:
            dx, dz = (x1 - x0) * h, (z1 - z0) * h; L = math.hypot(dx, dz); nx, nz = -dz / L * .02, dx / L * .02; a, b = (x + x0 * h, z + z0 * h), (x + x1 * h, z + z1 * h)
            V(g, [(a[0] - nx, a[1] - nz), (b[0] - nx, b[1] - nz), (b[0] + nx, b[1] + nz), (a[0] + nx, a[1] + nz)], y, mat)
        x += h * .92


def door(g, c, x0, x1, ticket=False):
    """One bay of the ground floor: wall set back between two piers, carved door case, two glazed leaves with a gilded grille."""
    yf, yr = YP - .15, YP + .25
    mould(g, [(x0, YP), (x1, YP)], [(.15, 4.53, 'wall'), (.15, 5.48, 'wall')] + rustic(.21, 5.5)); T(g, x0, x1, yf, yr, 4.53, 'wall', -1)      # the belt runs straight on over piers and doors
    with g.at(c, yr):
        a, b = x0 - c, x1 - c
        F(g, a, -1.225, .9, 4.53, 0, 'wall'); F(g, 1.225, b, .9, 4.53, 0, 'wall'); F(g, -1.225, 1.225, 3.56, 4.53, 0, 'wall')
        for p, q in ((a, -.93), (.93, b)): F(g, p, q, ZB, .86, -.10, 'base'); T(g, p, q, -.10, 0, .9, 'base'); F(g, p, q, .86, .9, -.10, 'base')
        for s in (1, -1): E(g, -.10, .26, ZB, .9, -s * .93, 'base', s)
        U = [(1.225, 3.56, 0, 'trim'), (1.225, 3.56, -.08, 'trim'), (1.16, 3.495, -.08, 'soffit'), (.98, 3.31, -.04, 'trim'), (.93, 3.26, -.08, None)]
        for (h0, t0, d0, m), (h1, t1, d1, _) in zip(U, U[1:]):
            g.face([(-h0, d0, .9), (-h1, d1, .9), (-h1, d1, t1), (-h0, d0, t0)], m); g.face([(h1, d1, .9), (h0, d0, .9), (h0, d0, t0), (h1, d1, t1)], m); g.face([(-h1, d1, t1), (h1, d1, t1), (h0, d0, t0), (-h0, d0, t0)], m)
        for k in range(8):
            z = .98 + .29 * k
            for s in (1, -1): V(g, [(s * 1.0, z), (s * 1.14, z + .13), (s * 1.0, z + .26)][::s], -.10, 'trim')
        for k in range(7): u = -.84 + .28 * k; V(g, [(u - .12, 3.33), (u + .12, 3.33), (u, 3.47)], -.10, 'trim')
        F(g, -.95, .95, 2.72, 3.28, -.055, 'trim'); T(g, -.93, .93, -.055, .26, 2.72, 'trim', -1)
        for s in (1, -1): E(g, -.08, .26, .9, 2.72, -s * .93, 'trim', s)
        if ticket: letters(g, 'КАССА', -.52, 2.88, .22, -.11, 'gold')
        for s in (1, -1):
            p, q = sorted((0, s * .93)); m = (p + q) / 2; F(g, p, q, ZB, 2.72, .26, 'door')
            w = .30; g.pane([(m - w, .22, 1.12), (m + w, .22, 1.12), (m + w, .22, 2.58), (m - w, .22, 2.58)], .5, .1)
            ring(g, m - w - .04, m + w + .04, 1.08, 2.62, .04, .20, 'trim'); ring(g, m - w - .02, m + w + .02, .16, .80, .06, .22, 'trim'); F(g, m - w - .02, m + w + .02, .88, 1.0, .22, 'trim')
            o, i = [(m, 1.62), (m + .15, 1.85), (m, 2.08), (m - .15, 1.85)], [(m, 1.68), (m + .11, 1.85), (m, 2.02), (m - .11, 1.85)]      # grille: curls from the corners to a ring
            for k in range(4): V(g, [o[k], o[(k + 1) % 4], i[(k + 1) % 4], i[k]], .18, 'gold')
            for t in (1, -1):
                for zc, zm, ze in ((1.85, 2.30, 2.55), (1.85, 1.40, 1.15)):
                    P = [(m + t * .06, zc + (.14 if ze > zc else -.14)), (m + t * .25, zm), (m + t * .05, ze)]
                    for (xa, za), (xb, zb) in zip(P, P[1:]): V(g, [(xa - .018, za), (xa + .018, za), (xb + .018, zb), (xb - .018, zb)][::1 if zb > za else -1], .18, 'gold')
            F(g, *sorted((s * .05, s * .09)), 1.0, 1.45, .14, 'gold')
        g.revolve([(.05, 3.78), (.11, 3.92), (.10, 4.10), (.16, 4.12), (.02, 4.20)], 5, ['metal', 'white', 'metal', 'metal'], 0, -.24); E(g, -.24, 0, 3.80, 3.90, 0, 'metal')                 # lamp on its arm


def ground_front(g):
    b = [2.99, 5.80, 7.40, 10.24]; yf, yr = YP - .21, YP + .25
    for x0, x1, s0, s1 in [(1.37, 2.99, 1, 1), (5.80, 7.40, 1, 1), (10.24, 11.10, 1, 0)]:
        for s in (1, -1):
            with g.at(sx=s):
                mould(g, [(x0, YP), (x1, YP)], rustic(.21), swap={'wall': 'floodlit', 'wall2': 'soffit'})
                for x, t, on in ((x0, -1, s0), (x1, 1, s1)):
                    if on: E(g, yf - .11, yr, ZB, 1.08, x, 'base', t); E(g, yf, yr, 1.08, 4.53, x, 'floodlit', t)
                    E(g, yf, yf + .06, 4.53, 5.6, x, 'floodlit', t); g.face([(x, yf, 4.30), (x, yf - .06, 4.36), (x, yf - .06, 4.50), (x, yf, 4.54)][::-t], 'floodlit')
                    if not on:                                                                            # the pier stands 6 cm before the pylon: plinth, wall, belt
                        E(g, yf - .11, yf - .05, ZB, 1.08, x, 'base', t); E(g, yf, yf + .10, 1.08, 4.53, x, 'floodlit', t)
                        g.face([(x, yf - .05, 5.54), (x, yf + .01, 5.54), (x, yf - .08, 5.86), (x, yf - .14, 5.86)][::t], 'floodlit')
    door(g, 0, -1.37, 1.37)
    for s in (1, -1):
        door(g, s * DOORS[1], *sorted((s * b[0], s * b[1]))); door(g, s * DOORS[2], *sorted((s * b[2], s * b[3])), ticket=s < 0)


def aedicule(g, c):
    """White frame with two pilasters on a pylon."""
    with g.at(c, YP):
        for s in (1, -1):
            u = s * 1.6; w = .37
            g.box(u - .56, -.30, ZF - .035, u + .56, 0, 6.50, 'floodlit', faces='sewt')
            g.loft([[(u - a, 0, z), (u - a, -d, z), (u + a, -d, z), (u + a, 0, z)] for a, d, z in ((.53, .27, 6.50), (.42, .22, 6.72), (w, .18, 6.90), (w, .18, 13.0))], 'floodlit', closed=False)
            mould(g, [(u - w, 0), (u - w, -.18), (u + w, -.18), (u + w, 0)], [(0, 13.0, 'floodlit'), (.05, 13.02, 'floodlit'), (.05, 13.12, 'floodlit'), (.11, 13.32, 'floodlit'), (.11, 13.42, None)])                                 # the entablature lies flush on the capitals
        mould(g, [(-2.03, 0), (-2.03, -.24), (2.03, -.24), (2.03, 0)], [(-.24, 13.42, 'trim'), (.05, 13.42, 'trim'), (.05, 13.50, 'gold'), (0, 13.52, 'gold'), (0, 13.80, 'trim'), (.06, 13.82, 'trim'), (.20, 14.04, 'trim'), (.20, 14.15, 'trim'), (-.24, 14.20, None)])
        for i in range(9): V(g, [(-1.84 + .41 * i, 13.56), (-1.64 + .41 * i, 13.56), (-1.74 + .41 * i, 13.76)], -.31, 'brass')
        o, m, i = (1.06, 6.92, 13.0), (.98, 7.0, 12.92), (.80, 7.16, 12.76)
        R = lambda t, d: [(-t[0], d, t[1]), (t[0], d, t[1]), (t[0], d, t[2]), (-t[0], d, t[2])]
        for p, q in ((R(o, 0), R(o, -.10)), (R(o, -.10), R(m, -.14)), (R(m, -.14), R(i, -.04))):
            for k in range(4): g.face([p[k], p[(k + 1) % 4], q[(k + 1) % 4], q[k]], 'trim')
        F(g, -1.04, 1.04, 5.93, 6.50, -.05, 'trim'); F(g, -.91, .91, 6.02, 6.39, -.10, 'brass')
        for k in range(6): u = -.76 + .304 * k; V(g, [(u, 6.05), (u + .13, 6.205), (u, 6.36), (u - .13, 6.205)], -.14, 'gold')


# -- entablature ---------------------------------------------------------------------------------------------------------------
Q = [(-HU, YU1), (-HU, YU0), (-HP, YU0), (-HP, YP), (HP, YP), (HP, YU0), (HU, YU0), (HU, YU1)]                    # plan of the upper volume
PQ = Q[:4] + [(-XL, YP), (-XL, YM), (XL, YM), (XL, YP)] + Q[4:]                                                 # with the middle set back
BAND = [(-HP, YB)] + PQ[3:9] + [(HP, YB)]


def entablature(g):
    gilt = lambda m: ['trim'] + [m] * 5 + ['trim']                                                        # white on the sides, gilded in front
    mould(g, BAND, [(0, ZL, 'trim'), (0, 15.40, 'trim'), (.05, 15.42, 'trim'), (.05, 15.47, gilt('brass')), (.11, 15.51, gilt('bronze')), (.11, 15.59, 'trim'), (.06, 15.61, gilt('gold')), (.06, 15.86, 'trim'), (.08, 15.90, gilt('gold')),
                    (.18, 16.20, gilt('gold')), (.22, 16.22, gilt('gold')), (.22, 16.30, 'trim'), (0, 16.36, None)])
    for a, b, y, n in ((-HP, -XL, YP, 12), (-XL, XL, YM, 50), (XL, HP, YP, 12)):                          # palmettes between white calyxes, white scrolls, dashes
        w = (b - a) / n
        for i in range(n):
            u = a + w * (i + .5)
            g.face([(u - .09, y - .13, 15.92), (u + .09, y - .13, 15.92), (u, y - .20, 16.13)], 'brass')
            if i: g.face([(u - w / 2, y - .13, 15.90), (u - w / 2 + .07, y - .18, 16.05), (u - w / 2, y - .24, 16.21), (u - w / 2 - .07, y - .18, 16.05)], 'trim')
            V(g, [(u - .21, 15.62), (u + .21, 15.62), (u, 15.84)], y - .10, 'trim')
            if i % 2: F(g, u - .26, u + .26, 15.29, 15.34, y - .06, 'bronze')
    side = ['wall'] * 3 + ['trim'] * 2 + ['gold'] + ['trim'] * 2 + ['wall'] * 4
    mould(g, PQ, [(0, 16.34, side), (0, 18.02, 'gold'), (.07, 18.05, 'gold'), (.07, 18.13, 'soffit'), (.28, 18.48, 'trim'), (.40, 18.50, 'trim'), (.42, 18.60, 'trim'), (.50, 18.62, 'trim'), (.52, 18.88, 'trim'),
                 (.62, 18.90, 'trim'), (.64, 18.97, 'trim'), (1.08, 19.26, 'trim'), (1.18, 19.28, 'trim'), (1.18, 19.37, 'dark'), (1.21, 19.38, 'dark'), (1.21, Z_EDGE, None)], True)
    for a, b, y, n in ((-HP, -XL, YP, 12), (-XL, XL, YM, 50), (XL, HP, YP, 12)):                          # carved leaves under the cornice
        w = (b - a) / n
        for i in range(n) if n < 50 else range(1, n - 1):
            u = a + w * (i + .5); g.face([(u, y - .17, 18.16), (u + .19, y - .42, 18.48), (u - .19, y - .42, 18.48)], 'trim')
    # strip of roof, carved moulding, crest, flat roof inside
    ends = lambda d: (lambda q: q[:4] + [(-XL, q[3][1])] * 2 + [(XL, q[3][1])] * 2 + q[4:])(offset(Q, d))
    R = lambda p, z: [(*c, z) for c in p]
    g.loft([R(offset(PQ, 1.21), Z_EDGE), R(ends(-.03), 20.06)], 'roof')
    mould(g, Q, [(-.03, 20.06, 'roof'), (-.03, 20.16, 'crown'), (.02, 20.18, 'crown'), (-.10, 20.26, 'crown'), (-.08, 20.44, 'crown'), (.02, 20.50, 'crown'), (.02, 20.57, 'crown'), (-.34, Z_CREST, None)], True)
    for i in range(36): u = -HP + .46 + .927 * i; V(g, [(u - .30, 20.24), (u, 20.04), (u + .30, 20.24)], YP - .06, 'crown')              # leaves under the moulding
    P = offset(Q, -.32); g.cap(offset(Q, -.34), Z_CREST - .02, 'roof')
    for a, b in zip(P, P[1:]): crest(g, a, b)
    for s in (1, -1):                                                                                     # gilded plaques on the white blocks
        with g.at(s * 14.09, YP):
            F(g, -1.31, 1.31, 16.67, 17.68, -.04, 'gold'); zc = 17.175
            for k in range(-2, 3):                                                                        # white gaps make it lace
                u = .52 * k; V(g, [(u, zc - .07), (u + .15, zc), (u, zc + .07), (u - .15, zc)], -.08, 'trim')
                for t in (1, -1): V(g, [(u - .11, zc + t * .515), (u, zc + t * .36), (u + .11, zc + t * .515)][::t], -.08, 'trim')
            for k in range(-2, 2):
                for t in (1, -1): u = .52 * k + .26; z = zc + t * .25; V(g, [(u - .10, z), (u, z - .10), (u + .10, z), (u, z + .10)], -.08, 'trim')
            for s2 in (1, -1): V(g, [(s2 * 1.32, zc - .16), (s2 * 1.32, zc + .16), (s2 * 1.18, zc)][::s2], -.08, 'trim')


def crest(g, a, b):
    """Lace of ram's horns along the roof, one flat plate."""
    L = math.dist(a, b); n = max(1, round(L / .93)); w = L / n; dx, dy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    def q(u, pts): g.face([(a[0] + dx * (u + x), a[1] + dy * (u + x), Z_CREST + z) for x, z in pts], 'crown')
    q(0, [(0, -.02), (L, -.02), (L, .08), (0, .08)])
    for i in range(n):
        u = w * (i + .5); q(u, [(-.12, .08), (.12, .08), (.075, .59), (-.075, .59)]); q(u, [(0, .72), (.12, .86), (0, 1.02), (-.12, .86)])
        for s in (1, -1):                                                                                 # a horn: foot, belly, tip that turns outwards
            for p in ([(0, .57), (.22, .59), (.16, .74), (0, .70)], [(.22, .59), (.37, .75), (.22, .88), (.16, .74)], [(.37, .75), (.44, 1.01), (.27, 1.09), (.22, .88)]): q(u, [(s * x, z) for x, z in p][::s])
        if i:                                                                                             # palmette with two curls between the horns
            u = w * i; q(u, [(0, .30), (.13, .47), (0, .67), (-.13, .47)])
            for s in (1, -1): q(u, [(s * x, z) for x, z in ((.02, .08), (.25, .13), (.24, .38), (.07, .33))][::s])


def frieze(g):
    """Gilded relief by N. Tsivchinsky, simplified: 34 figures in five groups between ornamental trees; u from the left end, v from the foot."""
    B = 'brass'
    def quad(p, d=.05, m=B): g.face([(u, -d, v) for u, v in p], m)
    def ridge(a, b, r, d=.10, m=B):                                                                       # arm or pole
        L = math.dist(a, b); nu, nv = -(b[1] - a[1]) / L * r, (b[0] - a[0]) / L * r
        g.face([(a[0] - nu, -d, a[1] - nv), (b[0] - nu, -d, b[1] - nv), (b[0] + nu, -d, b[1] + nv), (a[0] + nu, -d, a[1] + nv)], m)
    def head(u, v, r=.10):
        P = [(u + r * .85 * math.sin(TAU * i / 6), -.05, v - r * 1.15 * math.cos(TAU * i / 6)) for i in range(6)]
        for i in range(6): g.face([P[i], P[(i + 1) % 6], (u, -.11, v)], B if i < 3 else 'bronze')
    def body(u, top, foot, w, kind):
        """head, torso with bent arms, skirt / coat / two legs; the half turned from the sun is darker"""
        zs, zw = top - .27, foot + (top - foot) * .50; head(u, top - .11); c = -.11; w *= .9
        for s, m, arm in ((1, B, -.06), (-1, 'bronze', -.11)):
            K = lambda *p, mat=m: g.face([(u + s * x, d, z) for x, d, z in p][::s], mat)
            K((0, c, zw), (w * .28, -.04, zw), (w * .44, -.04, zs), (0, c, zs + .07)); K((w * .30, arm, zw + .04), (w * .74, arm, zs - .30), (w * .46, arm, zs + .01))
            if kind == 's': K((0, c - .03, foot + .03), (w * .72, -.04, foot + .03), (w * .28, -.04, zw), (0, c, zw))
            elif kind == 'c': K((0, c, foot + .26), (w * .54, -.04, foot + .26), (w * .30, -.04, zw), (0, c, zw)); K((w * .08, -.08, foot), (w * .34, -.05, foot), (w * .34, -.05, foot + .26), (w * .08, -.08, foot + .26))
            else: K((w * .20, -.06, foot), (w * .54, -.04, foot), (w * .32, -.04, zw), (0, c, zw))
    def tree(u, sides=(1, -1)):
        quad([(u - .14, .02), (u + .14, .02), (u + .05, .55), (u - .05, .55)]); quad([(u - .05, .55), (u + .05, .55), (u + .12, 1.0), (u - .12, 1.0)])
        quad([(u, .96), (u + .18, 1.24), (u, 1.56), (u - .18, 1.24)], .08); quad([(u, 1.08), (u + .09, 1.24), (u, 1.42), (u - .09, 1.24)], .12, 'gold')
        for s in sides:
            for p in ([(.04, .62), (.10, .54), (.50, 1.06), (.40, 1.14)], [(.40, 1.14), (.38, .90), (.52, .66), (.66, .98)], [(.05, .30), (.28, .04), (.50, .34), (.32, .58)], [(.22, 1.30), (.60, 1.24), (.96, 1.36), (.60, 1.48)]):
                q = [(u + s * x, z) for x, z in p]; quad(q if (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]) > 0 else q[::-1], .06 if s > 0 else .11, 'bronze' if s < 0 else B)
            q = [(u + s * x, z) for x, z in ((.46, 1.02), (.56, .94), (.50, .80))]; quad(q if s < 0 else q[::-1], .16, 'gold'); q = [(u + s * x, z) for x, z in ((.28, .20), (.40, .34), (.30, .46))]; quad(q if s > 0 else q[::-1], .16, 'gold')
    with g.at(-XL, YM, 16.42):
        tree(.25, (1,)); tree(4.95); tree(9.33); tree(13.65); tree(18.10); tree(22.50, (-1,))
        for f in ((1.54, 1.52, .62, .62, 'c'), (1.86, 1.12, 0, .46, 's'), (2.51, 1.58, 0, .58, 'm'), (2.99, 1.57, 0, .56, 'm'), (3.48, 1.56, .1, .44, 'm'), (3.80, 1.58, 0, .72, 'c'),                                       # defenders of the steppe
                  (5.80, 1.10, 0, .42, 'm'), (6.26, 1.55, 0, .50, 's'), (6.62, 1.54, .2, .40, 's'), (7.05, 1.58, 0, .60, 'm'), (7.40, 1.55, 0, .48, 's'), (7.70, 1.54, .1, .44, 'c'), (8.08, 1.42, 0, .50, 'm'),                   # the new life
                  (10.52, 1.50, 0, .62, 's'), (10.92, 1.54, 0, .50, 's'), (11.55, 1.54, 0, .72, 'c'), (11.99, 1.52, 0, .42, 'm'), (12.30, 1.54, .3, .44, 'm'), (12.32, .92, 0, .34, 's'), (12.74, 1.50, 0, .60, 's'),             # singer with a dombra
                  (14.60, 1.28, 0, .52, 's'), (15.29, 1.54, .3, .50, 'c'), (15.94, 1.55, 0, .60, 's'), (16.78, 1.54, .3, .58, 's'), (17.22, .98, 0, .46, 's'),                                                                      # harvest
                  (19.00, 1.14, 0, .58, 's'), (19.44, 1.55, 0, .54, 'm'), (19.95, 1.50, .1, .44, 'c'), (20.24, 1.55, 0, .56, 'm'), (20.56, 1.50, .2, .40, 'c'), (21.00, 1.52, 0, .52, 'c'), (21.32, 1.42, 0, .46, 'c')):       # soldiers
            body(*f)
        head(.98, .50, .12); quad([(1.05, .30), (2.0, .34), (1.95, .60), (1.10, .62)], .16); quad([(1.0, .02), (1.9, .02), (1.85, .22), (1.2, .24)], .08)                          # the fallen
        ridge((2.40, 1.32), (1.50, 1.55), .05); ridge((2.09, .50), (2.07, 1.58), .02); ridge((3.00, .80), (3.44, .25), .035, .15); ridge((3.58, .02), (4.08, 1.52), .025, .17)
        quad([(4.02, 1.32), (4.22, 1.36), (4.18, 1.56), (4.06, 1.52)], .15); quad([(4.22, .12), (4.42, .36), (4.24, .60), (4.10, .36)], .07)
        ridge((6.98, .82), (7.66, 1.12), .04, .17); quad([(6.46, .44), (6.72, .48), (6.70, .72), (6.44, .68)], .16); ridge((8.18, 1.02), (8.58, .86), .04)
        for a, b, h in ((8.17, 8.78, .20), (8.30, 8.78, .39), (8.50, 8.78, .58)): F(g, a, b, h - .18, h - .01, -.10, B)
        quad([(9.95, .75), (10.35, .95), (10.40, 1.16), (10.05, 1.02)], .07); quad([(10.98, 1.10), (11.20, 1.12), (11.22, 1.46), (10.98, 1.44)], .15); quad([(9.95, .04), (10.4, .04), (10.45, .5), (10.05, .42)], .09)
        ridge((11.38, .80), (12.20, 1.08), .035, .19); quad([(11.30, .72), (11.55, .74), (11.56, .92), (11.34, .92)], .18); ridge((12.52, .96), (12.80, .94), .05, .18); quad([(12.9, .04), (13.25, .1), (13.0, .7), (12.85, .7)], .09)
        quad([(14.18, .46), (14.52, .42), (14.60, .72), (14.26, .78)], .16); quad([(14.12, .02), (14.70, .02), (14.66, .24), (14.16, .24)], .13); quad([(15.0, .50), (15.24, .44), (15.32, .90), (15.0, .92)], .17)
        quad([(15.46, 1.10), (15.62, 1.02), (16.02, 1.44), (15.70, 1.52)], .16); quad([(16.02, 1.44), (16.34, .92), (16.50, 1.05), (16.30, 1.50)], .16); quad([(16.40, .46), (16.72, .42), (16.86, .94), (16.44, .92)], .17)
        for u in (15.42, 16.92): quad([(u - .22, .12), (u, .02), (u + .22, .12), (u, .32)], .14)
        ridge((18.98, .52), (19.72, 1.36), .035, .18); quad([(18.62, .56), (18.98, .50), (18.96, .92), (18.66, .88)], .15); ridge((20.05, .98), (20.86, 1.12), .06, .17); ridge((20.90, .80), (21.66, 1.12), .03, .17); ridge((21.66, .2), (21.86, .92), .02)


# -- body --------------------------------------------------------------------------------------------------------------------
CORNICE = [(0, 15.30, 'trim'), (.08, 15.32, 'trim'), (.10, 15.44, 'trim'), (.24, 15.64, 'trim'), (.26, 15.72, 'trim'), (.44, 15.74, 'trim'), (.46, 15.98, 'trim'), (.54, 16.02, 'trim'), (.76, 16.28, 'trim'), (.82, 16.30, 'trim'), (.82, 16.40, 'dark'), (.85, 16.41, 'dark'), (.85, Z_EAVE, None)]


def capital(g, x0, x1, d, z0, z1):
    """white leafy capital of a pilaster that stands d out of a wall at y = 0"""
    mould(g, [(x0, 0), (x0, -d), (x1, -d), (x1, 0)], [(.05, z0, 'trim'), (.02, z0 + .06, 'soffit'), (.08, z1 - .18, 'trim'), (.13, z1 - .14, 'trim'), (.13, z1, None)])
    w = (x1 - x0) / 3
    for k in range(3): u = x0 + w * (k + .5); g.face([(u - w * .42, -d - .06, z0 + .08), (u + w * .42, -d - .06, z0 + .08), (u, -d - .14, z1 - .22)], 'trim')


def flank(g):
    """One long side: x right along the wall (the y of the plan), y = depth behind the wall of the body."""
    a, z = -40.2, ZF; ks = range(18); ax = [W0 + PITCH * k for k in ks]
    mid = ax[7] + PITCH / 2
    for u0, u1, axes, rows, hw in ((a, mid, ax[:8], ((6.50, 8.97), (11.48, 14.10)), .56), (mid, YR, ax[8:], ((6.50, 8.10), (9.68, 11.35), (12.72, 14.10)), .53)):
        z = ZF
        for r0, r1 in rows + ((15.30, 15.30),):
            F(g, u0, u1, z, r0, 0, 'wall'); z = r1
            if r0 == r1: break
            for p, q in zip([u0] + [c + hw for c in axes], [c - hw for c in axes] + [u1]): F(g, p, q, r0, r1, 0, 'wall')
            for c in axes:
                for s in (1, -1): E(g, 0, .14, r0, r1, c - s * hw, 'wall', s)
                T(g, c - hw, c + hw, 0, .14, r1, 'wall', -1)
                lit, h = g.rnd.random(), (r0 + r1) / 32; m = 'window_lit' if g.rnd.random() < .34 else 'glass'
                for p, q in ((c - hw, c - .04), (c + .04, c + hw)): F(g, p, q, r0, r1, .14, m, [(lit, h)] * 4)
                F(g, c - .04, c + .04, r0, r1, .14, 'dark')
    for c in ax[:8]:                                                                                      # white cases of the tall windows
        for s in (1, -1): x0, x1 = sorted((c + s * .56, c + s * .88)); F(g, x0, x1, 6.45, 9.42, -.08, 'trim'); E(g, -.08, 0, 6.45, 9.42, c + s * .88, 'trim', s)
        F(g, c - .56, c + .56, 8.97, 9.42, -.08, 'trim')
        g.box(c - 1.02, -.24, 9.42, c + 1.02, 0, 9.76, 'trim', faces='sewb'); g.box(c - .95, -.16, 6.30, c + .95, 0, 6.45, 'trim', faces='sewb')
    for c in ax:                                                                                          # pilasters
        x0, x1 = c + PITCH / 2 - .6, c + PITCH / 2 + .6; g.box(x0, -.18, ZF, x1, 0, 13.34, 'floodlit', faces='sew'); capital(g, x0, x1, .18, 13.34, 14.35)
    # ground floor: piers and deep slots
    P = [(a, 0), (YR, 0)]; prof = rustic(.15); mould(g, P, [(.26, ZB, 'base'), (.26, 1.05, 'base'), (.15, 1.12, None)]); mould(g, P, [q for q in prof if q[1] >= 4.30] )
    hw, d = .80, .15; edges = [(p, q) for p, q in zip([a] + [c + hw for c in ax], [c - hw for c in ax] + [YR])]
    for p, q in edges:
        z = 1.12
        for j in (1.90, 2.70, 3.49):
            if j > 2 or p < 0: F(g, p, q, z, j - .04, -.15, 'wall'); F(g, p, q, j - .04, j + .02, -.15, 'wall2'); z = j + .02     # the lowest joint goes under the slope at the back
        F(g, p, q, z, 4.30, -.15, 'wall')
    for k, c in enumerate(ax):
        for s in (1, -1): E(g, -.15, d, 1.12, 4.30, c - s * hw, 'wall', s)
        T(g, c - hw, c + hw, -.15, d, 4.30, 'wall', -1); T(g, c - hw, c + hw, -.15, d, 1.12, 'base')
        w, z0, z1 = (.48, 1.9, 4.2) if k < 4 else (.5, 3.0, 4.2)
        for q in ((c - hw, c - w, 1.12, 4.30), (c + w, c + hw, 1.12, 4.30), (c - w, c + w, 1.12, z0), (c - w, c + w, z1, 4.30)): F(g, *q, d, 'wall')
        g.pane([(c - w - .28, d + .06, z0 - .1), (c + w + .28, d + .06, z0 - .1), (c + w + .28, d + .06, z1 + .06), (c - w - .28, d + .06, z1 + .06)], .3, .15); F(g, c - .03, c + .03, z0, z1, d, 'dark')
        if k in (4, 5, 8): F(g, c - .5, c + .5, 1.12, 2.75, d - .05, 'dark'); V(g, [(c - .24, 5.05), (c, 4.75), (c + .24, 5.05), (c, 5.32)], -.2, 'trim')           # doors under small cartouches


def corner(g):
    """Corner bay with the tall gridded window, x along the side, y = depth behind its wall."""
    a, b, w0, w1, z0, z1 = YC0, YC1, -47.5, -43.9, 6.65, 13.35
    for q in ((a, w0, ZF, 15.3), (w1, b, ZF, 15.3), (w0, w1, ZF, z0), (w0, w1, z1, 15.3)): F(g, *q, 0, 'wall')
    for x, s in ((w0, 1), (w1, -1)): E(g, 0, .2, z0, z1, x, 'wall', s)
    T(g, w0, w1, 0, .2, z1, 'wall', -1)
    X, n = (w0, w0 + .85, w1 - .85, w1), 9; h = (z1 - z0) / n
    for i in range(3):
        for j in range(3): g.pane([(X[i], .2, z0 + 3 * h * j), (X[i + 1], .2, z0 + 3 * h * j), (X[i + 1], .2, z0 + 3 * h * (j + 1)), (X[i], .2, z0 + 3 * h * (j + 1))], .25, .3 + .1 * j, dark='curtain')
    for x in X: F(g, max(w0, x - .05), min(w1, x + .05), z0, z1, .14, 'dark')
    for j in range(n + 1): F(g, w0, w1, max(z0, z0 + h * j - .04), min(z1, z0 + h * j + .04), .10, 'dark')
    for x0, x1 in ((-48.9, -47.8), (-44.3, -43.1), (-41.9, -40.8)):
        g.box(x0, -.2, ZF, x1, 0, 13.1, 'floodlit', faces='sew'); capital(g, x0, x1, .2, 13.1, 14.05)
    # pilaster wrapped round the corner
    mould(g, [(a, .75), (a, 0), (-49.95, 0)], [(.2, ZF, 'floodlit'), (.2, 13.1, 'trim'), (.25, 13.1, 'trim'), (.22, 13.16, 'trim'), (.28, 13.87, 'trim'), (.33, 13.91, 'trim'), (.33, 14.05, 'trim'), (0, 14.05, None)])
    E(g, -.2, 0, ZF, 14.05, -49.95, 'floodlit')
    # recess with the side door
    p, q, d, c = -47.35, -44.35, .35, -45.75
    for x, s in ((p, 1), (q, -1)): E(g, -.15, d, 1.1, 4.4, x, 'wall', s); E(g, -.26, d, ZB, 1.1, x, 'base', s)
    T(g, p, q, -.15, d, 4.4, 'wall', -1); mould(g, [(p, 0), (q, 0)], [(.15, 4.4, 'wall')] + rustic(.15, 4.5))
    F(g, p, c - 1.0, ZB, 4.4, d, 'wall'); F(g, c + 1.0, q, ZB, 4.4, d, 'wall'); F(g, c - 1.0, c + 1.0, 3.42, 4.4, d, 'wall')
    for x0, x1, z0, z1 in ((c - 1.0, c - .65, ZB, 3.42), (c + .65, c + 1.0, ZB, 3.42), (c - .65, c + .65, 2.66, 3.42)): F(g, x0, x1, z0, z1, d - .08, 'trim')
    F(g, c - 1.1, c + 1.1, ZB, 3.5, d + .1, 'glass'); F(g, c - .04, c + .04, ZB, 2.66, d + .05, 'door'); g.box(c - 1.12, d - .22, 3.42, c + 1.12, d, 3.56, 'trim', faces='sewtb')
    V(g, [(c - .28, 5.0), (c, 4.72), (c + .28, 5.0), (c, 5.3)], -.2, 'trim')


def body(g):
    for s in (1, -1):
        with g.at(sx=s):
            F(g, HP, HB, ZF, 15.3, YB, 'wall'); E(g, YB, YC0, ZF, 15.3, HB, 'wall'); F(g, HB, HC, ZF, 15.3, YC0, 'wall'); g.face([(x, YC1, z) for x, z in ((HC + .15, 1.12), (HB, 1.12), (HB, 15.3), (HC, 15.3), (HC, 5.75), (HC + .15, 5.75))], 'wall'); g.face([(HC + .26, YC1, ZB), (HB, YC1, ZB), (HB, YC1, 1.12), (HC + .26, YC1, 1.12)], 'base')
            F(g, XL, HP, ZF, ZL, YP, 'wall'); E(g, YP, YB, ZF, ZL, HP, 'wall')                            # pylon
            aedicule(g, 14.04)
            mould(g, [(11.10, YP), (HP, YP), (HP, YB), (HB, YB), (HB, YC0), (HC, YC0), (HC, -47.35)], rustic(.15)); mould(g, [(HC, -44.35), (HC, YC1)], rustic(.15))
            with g.at(HB + .15, 0, 0, 90): ring(g, -52.55, -51.5, 1.85, 3.45, .07, -.08, 'wall2'); g.pane([(-52.48, -.05, 1.92), (-51.57, -.05, 1.92), (-51.57, -.05, 3.38), (-52.48, -.05, 3.38)], .3, .1)
            with g.at(HC, 0, 0, 90): corner(g)
            with g.at(HB, 0, 0, 90): flank(g)
            mould(g, [(HP, YB), (HB, YB), (HB, YC0), (HC, YC0), (HC, YC1), (HB, YC1), (HB, YR), (0, YR)], [(o, z, [m] * 6 + ['metal' if m == 'trim' else m]) for o, z, m in CORNICE])     # no lamps at the back
            g.face([(HB + .15, YR, ZB), (0, YR, ZB), (0, YR, 15.3), (HB, YR, 15.3), (HB, YR, 5.75), (HB + .15, YR, 5.75)], 'wall3')
            rail(g, [(HU + .4, YB - .45), (HB + .4, YB - .45), (HB + .4, YC0 - .4), (HC + .45, YC0 - .4), (HC + .45, YC1 + .4), (HB + .45, YC1 + .4)], 1.4); rail(g, [(HB + .45, YC1 + .4), (HB + .45, YR + .3)], 0)


def banners(g):
    """Playbills on the walls beside the portico, there on every photo from the pavement; the bill changes, so the text is only strokes."""
    x0, x1, z0, z1, y = 18.7, 23.4, 6.1, 15.0, YB - .10
    F(g, -x1, -x0, z0 + .5, z1, y, 'trim'); F(g, -x1, -x0, z0, z0 + .5, y, 'red')                         # white list of the month: red dates, dark titles
    for z, w in ((13.85, 3.1), (13.35, 2.0)): F(g, .9 - x1, .9 - x1 + w, z, z + .28, y - .06, 'red')
    for i, w in enumerate((3.0, 1.5, 1.9, 2.3, 2.7, 1.6, 1.7, 2.8, 3.1)): z = 12.55 - .68 * i; F(g, .35 - x1, .72 - x1, z, z + .40, y - .06, 'red'); F(g, 1.05 - x1, 1.05 - x1 + w, z + .06, z + .27, y - .06, 'dark')
    F(g, x0, x1, z0 + .5, z1, y, 'dark'); F(g, x0, x1, z0, z0 + .5, y, 'blue')                            # dark bill of a festival with a row of dancers
    for z, w, m in ((14.05, 3.6, 'soffit'), (13.0, 2.2, 'gold'), (12.5, 3.1, 'soffit'), (12.1, 2.6, 'soffit'), (11.2, 2.2, 'gold'), (10.7, 3.3, 'soffit'), (10.3, 2.4, 'soffit'), (9.4, 2.2, 'gold'), (8.9, 3.0, 'soffit')): F(g, 21.05 - w / 2, 21.05 + w / 2, z, z + (.42 if z > 14 else .22), y - .06, m)
    for i in range(6): u = 19.3 + .7 * i; V(g, [(u - .32, 7.0), (u + .32, 7.0), (u + .07, 8.02), (u - .07, 8.02)], y - .06, 'soffit'); V(g, [(u, 8.08), (u + .12, 8.21), (u, 8.36), (u - .12, 8.21)], y - .06, 'soffit')


def rail(g, path, lace):
    """light railing on the eaves, crossed bars where it is seen from the street"""
    z0, z1 = Z_EAVE + .06, Z_EAVE + .85
    for a, b in zip(path, path[1:]):
        L = math.dist(a, b); n = max(1, round(L / (lace or 4.6))); P = lambda u, z: (a[0] + (b[0] - a[0]) * u / L, a[1] + (b[1] - a[1]) * u / L, z)
        g.face([P(0, z1 - .05), P(L, z1 - .05), P(L, z1), P(0, z1)], 'metal')
        for i in range(n):
            u, v = L * i / n, L * (i + 1) / n; g.face([P(u, z0 - .2), P(u + .05, z0 - .2), P(u + .05, z1), P(u, z1)], 'metal')
            if lace: g.face([P(u, z0), P(u + .05, z0), P(v, z1), P(v - .05, z1)], 'metal'); g.face([P(v - .05, z0), P(v, z0), P(u + .05, z1), P(u, z1)], 'metal')


def roofs(g):
    f = ((0, 1), (4.5, .74), (11, .42), (18, .16)); e = HB + .85
    ridge = lambda y: 21.0 + (y + 50.5) * .02
    def row(y, x1=e, z1=Z_EAVE): return [(x, y, Z_EAVE + .1 + (ridge(y) - Z_EAVE - .1) * k) for x, k in f] + [(x1, y, z1)]
    A, B, C = row(-50.6), row(-36.7), row(-8.0)
    for s in (1, -1):
        with g.at(sx=s):
            for p, q in ((A, B), (B, C)):
                for i in range(4): g.face([p[i], p[i + 1], q[i + 1], q[i]], 'roof')
            g.face([(HP, YB - .85, Z_EAVE), (e, YB - .85, Z_EAVE), (e, -50.6, Z_EAVE), (HP, -50.6, A[3][2])], 'roof'); g.face([(e, YC0 - .85, Z_EAVE), (HC + .85, YC0 - .85, Z_EAVE), (HC + .85, YC1 + .85, Z_EAVE), (e, YC1 + .85, Z_EAVE)], 'roof')
            g.face([C[3], C[4], (e, YR + .85, Z_EAVE), (16, 15.8, 18.4)], 'roof'); g.face([(e, YR + .85, Z_EAVE), (0, YR + .85, Z_EAVE), (0, 15.8, 20.4), (16, 15.8, 18.4)], 'roof')
            # stage tower: gable between two corner blocks; no lamps reach it, so its slots do not glow
            x0, x1, y0, y1, yg, ze = 12.5, 17.5, -11.2, 15.8, -8.0, 26.1
            V(g, [(0, 18), (x0, 18), (x0, ze), (x0 + 1.5, ze), (x0 + 1.5, 27.03), (0, 30.1)], yg, 'wall3')
            F(g, x0, x1, 16.5, ze, y0, 'wall3'); E(g, y0, yg, 16.5, ze, x0, 'wall3', -1); E(g, y0, y1, 16.5, ze, x1, 'wall3'); g.face([(x1, y1, 16.5), (0, y1, 16.5), (0, y1, 30.1), (x1, y1, 26.26)], 'wall3')
            for z in (23.0, ze): mould(g, [(0, yg), (x0, yg), (x0, y0), (x1, y0), (x1, y1)] if z == ze else [(x0, yg), (x0, y0), (x1, y0), (x1, y1)], [(0, z - .35, 'metal'), (.28, z - .02, 'roof'), (.35, z, 'roof'), (.35, z + .1, 'roof'), (0, z + .25, None)])
            g.face([(0, yg - .5, 30.15), (x1 + .5, yg - .5, ze + .1), (x1 + .5, y1 + .4, ze + .1), (0, y1 + .4, 30.15)], 'roof'); g.face([(0, yg - .5, 29.9), (x1 + .5, yg - .5, ze - .1), (x1 + .5, yg - .5, ze + .1), (0, yg - .5, 30.15)], 'metal')
            g.face([(x0 - .4, y0 - .4, ze + .1), (x1 + .4, y0 - .4, ze + .1), (x1 - 1, yg - .5, ze + .85), (x0 + 1.5, yg - .5, ze + .85)], 'roof')
            g.face([(x1 + .4, y0 - .4, ze + .1), (x1 + .4, yg - .5, ze + .1), (x1 - 1, yg - .5, ze + .85)], 'roof'); g.face([(x0 - .4, yg - .5, ze + .1), (x0 - .4, y0 - .4, ze + .1), (x0 + 1.5, yg - .5, ze + .85)], 'roof')
            g.face([(0, -2.6, 32.6), (3.1, -2.6, 29.3), (3.1, 12, 29.3), (0, 12, 32.6)], 'roof'); g.face([(0, -2.4, 29.4), (2.9, -2.4, 29.4), (0, -2.4, 32.45)], 'roof'); g.face([(2.9, 11.8, 29.4), (0, 11.8, 29.4), (0, 11.8, 32.45)], 'roof')
            # dormer behind the crest
            g.face([(0, -57.4, 21.7), (1.5, -57.4, 20.9), (1.5, -48, 20.9), (0, -48, 21.7)], 'roof'); g.face([(0, -57.2, 20.5), (1.3, -57.2, 20.5), (1.3, -57.2, 20.95), (0, -57.2, 21.6)], 'dark'); E(g, -57.2, -48, 20.5, 20.95, 1.3, 'roof'); g.face([(1.5, -48, 20.7), (0, -48, 20.7), (0, -48, 21.7), (1.5, -48, 20.9)], 'roof')

    g.box(-5.4, -55.5, Z_CREST, -2.6, -54.6, 21.3, 'metal', faces='nt')
    g.tube((-.3, -58.5, 20.5), (-.3, -58.5, 27.0), .06, 5, 'metal', .035)
    n = 5; W = lambda i, z: (-.3 + .32 * i, -58.5 + .22 * math.sin(i * 1.3), z - .16 * i)
    for i in range(n): g.face([W(i, 25.5), W(i + 1, 25.5), W(i + 1, 26.8), W(i, 26.8)], 'blue')


def rear(g):
    """Service building behind the stage, seen from the north only; its south front is a guess. White plaster, dark at night: slot metal."""
    lo, hi, ze, zr = 41.3, 55.1, 11.65, 13.5
    for x0, x1, s in ((16.3, 41.2, 1), (16.6, 42.4, -1)):
        with g.at(sx=s):
            ax = [20.55 + 3.77 * i for i in range(6)]
            E(g, lo, hi, ZB, ze + .08, x1, 'metal'); E(g, lo, hi, 7, ze + .08, x0, 'metal', -1)
            for x, t in ((x1, 1), (x0, -1)): g.face([(x, lo - .5, ze + .08), (x, hi + .5, ze + .08), (x, (lo + hi) / 2, zr)][::t], 'metal')      # gables
            for rot, y in ((0, lo), (180, hi)):
                with g.at(0, y, 0, rot, 1 if not rot else -1):
                    z = ZB
                    for z0, z1 in ((5.3, 7.0), (7.98, 9.94), (ze, ze)):
                        F(g, x0, x1, z, z0, 0, 'metal'); z = z1
                        if z0 == ze: break
                        for p, q in zip([x0] + [c + .6 for c in ax], [c - .6 for c in ax] + [x1]): F(g, p, q, z0, z1, 0, 'metal')
                        for c in ax:
                            g.pane([(c - 1.1, .12, z0 - .3), (c + 1.1, .12, z0 - .3), (c + 1.1, .12, z1 + .3), (c - 1.1, .12, z1 + .3)], .12, z0 / 20)      # wider than its opening: no slit from the side
                            if z0 > 7:
                                for t in (1, -1): V(g, [(c + t * .6, z1 - .5), (c + t * .6, z1), (c, z1), (c + t * .42, z1 - .14)][::t], 0, 'metal')
                    mould(g, [(x0, 0), (x1, 0)], [(0, 5.05, 'wall3'), (.1, 5.08, 'wall3'), (.1, 5.2, 'wall3'), (0, 5.24, None)]); mould(g, [(x0 - .3, 0), (x1 + .3, 0)], [(0, ze - .4, 'metal'), (.5, ze, 'dark'), (.5, ze + .08, None)])
            m = (lo + hi) / 2
            g.face([(x0 - .3, lo - .5, ze + .08), (x1 + .5, lo - .5, ze + .08), (x1 + .5, m, zr), (x0 - .3, m, zr)], 'roof'); g.face([(x1 + .5, hi + .5, ze + .08), (x0 - .3, hi + .5, ze + .08), (x0 - .3, m, zr), (x1 + .5, m, zr)], 'roof')
            g.box(12.4, YR, 3, 16.0, 44.2, 7, 'metal', 'metal', faces='ewt')                              # bridge to the stage
    g.box(-16.6, 44.2, ZB, 16.3, 54.9, 10, 'metal', 'roof', faces='snt')


# -- terrace -----------------------------------------------------------------------------------------------------------------
def clock_lamp(g, x, y):
    """Cast-iron lamp post with four lanterns, a clock and an eagle on a pedestal of pink granite."""
    with g.at(x, y, .25):
        for h, z0, z1 in ((1.05, -.25, .18), (.88, .18, .34), (.78, .34, .92), (.68, .92, 1.04)): g.box(-h, -h, z0, h, h, z1, 'stone', faces='snewt')
        g.revolve([(.54, 1.04), (.36, 1.24), (.28, 1.80), (.31, 1.82), (.31, 1.92), (.22, 2.16), (.20, 2.28), (.12, 4.10), (.14, 4.12), (.14, 4.28), (.11, 4.30), (.27, 4.58), (.09, 4.66), (.10, 4.92), (.10, 5.04), (.06, 5.10), (.06, 5.90)], 6,
                  ['metal', 'metal', 'gold', 'gold', 'gold', 'metal', 'metal', 'gold', 'gold', 'gold', 'metal', 'gold', 'metal', 'gold', 'metal', 'metal'], a0=TAU / 12)
        for k in range(4):
            with g.at(0, 0, 0, 45 + 90 * k):
                for p, q in (((.08, 5.25), (.32, 5.05)), ((.32, 5.05), (.60, 5.16))): g.tube((p[0], 0, p[1]), (q[0], 0, q[1]), .035, 3, 'gold')
                with g.at(.60, 0): g.revolve([(.05, 5.12), (.08, 5.24), (.15, 5.64), (.19, 5.66), (.08, 5.80)], 4, ['gold', 'curtain', 'gold', 'gold'], a0=TAU / 8); tip(g, [(a * .057, b * .057, 5.80) for a, b in ((1, 1), (-1, 1), (-1, -1), (1, -1))], (0, 0, 5.98), 'gold')
        g.cbox(-.33, -.33, 5.92, .33, .33, 6.56, 'metal', .08, bottom=True)
        for k in range(4):                                                                                # four dials
            with g.at(0, 0, 0, 90 * k):
                for r, d, m in ((.33, .39, 'gold'), (.28, .45, 'metal')): V(g, [(r * math.cos(TAU * i / 10), 6.24 + r * math.sin(TAU * i / 10)) for i in range(10)], -d, m)
                V(g, [(-.02, 6.22), (.20, 6.27), (.20, 6.30), (-.02, 6.26)], -.50, 'dark'); V(g, [(-.015, 6.24), (.05, 6.02), (.08, 6.03), (.015, 6.25)], -.50, 'dark')
        g.tube((0, 0, 6.56), (0, 0, 6.68), .08, 3, 'gold')
        g.loft([[(-.05, -.10, 6.66), (.05, -.10, 6.66), (.05, .06, 6.66), (-.05, .06, 6.66)], [(-.07, -.05, 6.78), (.07, -.05, 6.78), (.06, .14, 6.80), (-.06, .14, 6.80)], [(-.02, -.16, 6.92), (.02, -.16, 6.92), (.02, -.08, 6.94), (-.02, -.08, 6.94)]], 'brass', cap1='brass')
        for s in (1, -1):                                                                                 # eagle
            for p in ([(.05, -.02, 6.80), (.05, .14, 6.80), (.22, .16, 6.90), (.20, -.04, 6.92)], [(.20, -.04, 6.92), (.22, .16, 6.90), (.42, .14, 7.10), (.36, 0, 7.10)]): g.face([(s * a, b, c) for a, b, c in p][::s], 'brass')


def poster(g, c, y):
    """White stand with the bill of the week."""
    for s in (1, -1): u = c + s * 1.15; g.box(u - .16, y - .16, 0, u + .16, y + .16, .25, 'white', faces='snewt'); g.box(u - .12, y - .12, .25, u + .12, y + .12, 1.95, 'white', faces='snew')
    mould(g, [(c - 1.32, y + .16), (c - 1.32, y - .16), (c + 1.32, y - .16), (c + 1.32, y + .16)], [(-.1, 1.95, 'white'), (0, 1.95, 'white'), (0, 2.18, 'white'), (.12, 2.32, 'white'), (.12, 2.38, 'white'), (-.16, 2.42, None)], True); T(g, c - 1.22, c + 1.22, y - .06, y + .06, 1.95, 'white', -1)
    g.box(c - 1.03, y - .05, .42, c + 1.03, y + .05, 1.66, 'white', faces='sntb')
    for d, s in ((-.08, 1), (.08, -1)):
        with g.at(c, y, 0, 0 if s > 0 else 180): F(g, -.94, .94, .50, 1.58, -.11, 'soffit'); F(g, -.66, .66, 1.10, 1.36, -.17, 'red'); F(g, -.42, .42, .74, 1.0, -.17, 'red')


def terrace(g):
    hw, y0, y1, xs, ys = 36.1, -73.5, -30.0, 10.8, -72.3; b = -3.2
    T(g, -hw, hw, ys, y1, 0, 'concrete')
    for s in (1, -1):
        with g.at(sx=s):
            T(g, xs, hw, y0, ys, 0, 'concrete')
            mould(g, [(xs, ys), (xs, y0), (hw, y0), (hw, y1)][1:], [(0, b, 'base'), (0, -.14, 'stone'), (.06, -.13, 'stone'), (.06, .03, 'stone'), (-.75, .04, None)])

            g.box(xs - .4, -73.62, b, 15.0, -69.7, .25, 'base', 'stone', faces='snewt'); clock_lamp(g, 12.75, -71.7); poster(g, 17.05, -72.4)
    n, t, r = 7, .315, .155
    for k in range(n):
        y = ys - t * k; F(g, -xs, xs, -r * (k + 1), -r * k, y, 'stone')
        if k < n - 1: T(g, -xs, xs, y - t, y, -r * (k + 1), 'stone')
    F(g, -xs, xs, b, -r * n, ys - t * (n - 1), 'stone')


def build(hi=False):
    g = Geo(41)
    with g.at(z=LIFT):
        loggia(g); ground_front(g); entablature(g); frieze(g); body(g); banners(g); roofs(g); rear(g); terrace(g)
        for x in COLS:
            for s in (1, -1): column(g, s * x, YP + .43)
        for s in (1, -1):
            with g.at(sx=s): column(g, 11.10, YP + .43, clip=.28)
        for c in (0, -BAY[1], BAY[1], -BAY[2], BAY[2]): balustrade(g, c)
    for i, (f, m) in enumerate(zip(g.f, g.m)):                                                            # UV of the white piers: v = 0 at the lamps, 1 at the top, so a shader can fade the light upwards
        if m == 'floodlit':
            z = [g.v[j][2] - LIFT for j in f]; a, b = (0, ZF) if sum(z) / len(z) < ZF else (ZF, ZL); g.uv[i] = [(0, min(1, max(0, (h - a) / (b - a)))) for h in z]
    return g


HAS_HI = False
