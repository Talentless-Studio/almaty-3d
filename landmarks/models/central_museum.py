"""Central State Museum of Kazakhstan (1985): a long pale stone box with eight octagonal towers under blue domes, a big blue
octagonal dome in the middle, walls folded into wedges with pointed arches, a projecting entrance block with a glazed portal.

Plan from OpenStreetMap, heights and depths from three photos solved together with that plan (see SOURCES.md). The front (-Y)
looks west to Nazarbayev Avenue. Levels below count from the terrace in front of the doors; LIFT puts it above the ground.
"""
import math
from kit import Geo, ngon

ID = 'central_museum'
LIFT = 1.3                                                      # terrace above the ground at the origin
META = dict(name_kk='Қазақстан Республикасының Мемлекеттік орталық музейі', name_ru='Центральный государственный музей Казахстана',
            name_en='Central State Museum of Kazakhstan', lat=43.23588, lon=76.950724, rotation_deg=-85.1, height_m=34.4,
            osm_ids=['way/444574821'] + [f'way/{i}' for i in range(1368115110, 1368115119)])
WARM, SKY = '#ffc873', '#2f55ff'
COLOURS = {'wall': ('#cbbfa5', 0, .85, WARM, .19), 'trim': ('#d5cab4', 0, .75, WARM, .40), 'wall2': ('#b8ab90', 0, .85, WARM, .48), 'concrete': ('#8f887a', 0, .9, WARM, .06),
           'base': ('#6c5447', 0, .9, None, 0), 'stone': ('#8e7365', 0, .85, None, 0), 'white': ('#d9d5c8', 0, .7, WARM, .3), 'dark': ('#1f2226', 0, .7, None, 0), 'paving': ('#a99a8c', 0, .9, None, 0),
           'roof': ('#1597b8', .15, .45, SKY, .55), 'blue': ('#5fb3c9', .05, .7, SKY, .03), 'frame': ('#6f6a60', .3, .5, None, 0), 'gold': ('#c4963c', .7, .35, '#ffb84d', .2),
           'led': ('#2b93b6', .1, .5, '#fff1cf', 2.6), 'flag': ('#18b4cf', 0, .7, None, 0), 'ground': ('#7c8b52', 0, 1, None, 0), 'metal': ('#c9cdd0', .5, .4, None, 0)}
SMOOTH = 16
DARK = .05                                                      # share of lit panes in the strip windows: the night photos show them dark, only the portal glows
TERRAIN = True                                                  # the sheet shows it on the slope of the map
SHOTS = {
    'front': dict(az=0, el=0, z=4, target=(0, -20, 17.5), dist=150, lens=46, shift=True, size=(1300, 560)),
    'side': dict(az=-90, el=0, z=4, target=(-50, 2, 17.5), dist=120, lens=62, shift=True, size=(900, 560)),
    'quarter': dict(az=-34, el=15, target=(-4, -8, 11), dist=150, lens=42, size=(1200, 640)),
    'top': dict(target=(0, 0, 0), dist=230, lens=62, size=(1000, 640)),
    'night': dict(az=9, el=2.5, target=(0, -20, 15), dist=92, lens=34, size=(1150, 640), night=True),
    'close': dict(az=-10, el=0, z=2.2, target=(0, -20, 14.5), dist=46, lens=26, shift=True, size=(1000, 720), sun=-30),
    'corner': dict(az=-52, el=0, z=1.6, target=(-46, -14, 12), dist=44, lens=24, shift=True, size=(1100, 720), sun=-20),
    'air': dict(az=-27, el=11, target=(-4, -4, 13), dist=130, lens=48, size=(1100, 700), sun=30),
    'back': dict(az=150, el=20, target=(0, 6, 9), dist=150, lens=40, size=(1100, 640), sun=170),
}

# -- parameters, metres ------------------------------------------------------------------------------------------------------
T1, T2, YF, YB = 17.9, 54.3, -16.4, 20.2                        # axes of the towers
CH = .85                                                        # chamfer of the attic, its end is hidden in the tower
OUT = 2.45                                                      # attic of the wings in front of the tower axis
YE, XE, XC = -22.9, 12.15, 15.95                                # entrance block: attic front, its corners, end of the chamfer
Z_TOP, Z_TOOTH1, Z_TOOTH0, Z_BOT = 17.97, 15.30, 14.98, 14.16   # attic: top, notched band, bottom edge
SLOPE = .36                                                     # soffit falls and plinth rises by this much per metre of depth
D0, DS, DG = .9, .38, 2.4                                       # depth of the pier tips behind the attic, of one step, of the glass
OPEN = [(2.85, 12.80), (2.50, 12.63), (2.14, 12.45), (1.78, 12.28)]        # stepped arch: half width and springing of each step
RISE = .59                                                      # slope of the arches
LEDGE0, LEDGE1, SILL = 11.22, 11.58, 1.45                       # ledges on the piers, foot of the strip windows
PANEL, PZ_TIP, PZ_SIDE, PZ_TOP = 1.2, 11.37, 12.0, 12.71        # wedge under an arch: half width, three heights of its sloping cap
BARS = [3.24, 4.12, 5.02, 6.35, 7.65, 8.56, 9.76, 11.02]        # transoms of the strip windows
A_SHAFT, A_FASCIA = (3.72, 3.58), 4.10                          # towers: half width of the shaft (foot, head) and of the crown
DOME = [(19.1, 18.83), (19.1, 20.40), (15.3, 24.60), (10.9, 27.25), (7.45, 28.85)]          # big dome along its hips: radius, height
DOME_Y = 1.6                                                    # centre of the dome: the middle between the two rows of towers
RING = [(7.47, 28.95), (6.9, 29.89)]; LANTERN = [(4.93, 30.3), (4.19, 31.5), (0, 33.1)]; Z_POLE = 38.85
CP = [(12.1, .9), (13.2, 3.0), (14.3, 4.98)]                    # entrance corner: tip of the pier, end of its outer flank, end of the glazing at the tower
SOF = lambda d: Z_BOT - SLOPE * d                               # underside of the attic at depth d
APR = lambda d: .51 + SLOPE * (d - .6)                          # sloping top of the granite plinth


def clip(p, k=SLOPE, z0=Z_BOT):
    """cut a polygon by the soffit plane z <= z0 - k*y"""
    out = []
    for a, b in zip(p, p[1:] + p[:1]):
        u, v = z0 - k * a[1] - a[2], z0 - k * b[1] - b[2]
        if u >= -1e-9: out.append(a)
        if (u > 1e-9 and v < -1e-9) or (u < -1e-9 and v > 1e-9):
            t = u / (u - v); out.append(tuple(i + (j - i) * t for i, j in zip(a, b)))
    return out


def face(g, p, mat, s=1):
    if len(p) > 2: g.face(p if s > 0 else p[::-1], mat)


def bar(g, a, b, w, mat='frame'):
    """flat bar on the plane y = const between two points"""
    L = math.hypot(b[0] - a[0], b[2] - a[2]); n = (-(b[2] - a[2]) / L * w / 2, (b[0] - a[0]) / L * w / 2)
    p = [(a[0] - n[0], a[1], a[2] - n[1]), (b[0] - n[0], b[1], b[2] - n[1]), (b[0] + n[0], b[1], b[2] + n[1]), (a[0] + n[0], a[1], a[2] + n[1])]
    g.face(p, mat)


# -- the folded wall -----------------------------------------------------------------------------------------------------------
def arch(g, x, half=0, hi=False, inner=None):
    """Stepped arch round the axis x. half = +1/-1 builds one side only; inner = the glass reaches in to this distance."""
    for s in ((1, -1) if not half else (half,)):
        P = lambda h, d, z: (x + s * h, d, z)
        for i, (w, k) in enumerate(OPEN):
            d, e, a = D0 + i * DS, (D0 + (i + 1) * DS) if i < 3 else DG, k + w * RISE
            if i:
                w0, k0 = OPEN[i - 1]
                face(g, clip([P(w, d, LEDGE1), P(w0, d, LEDGE1), P(w0, d, k0), P(0, d, k0 + w0 * RISE), P(0, d, a), P(w, d, k)]), 'trim', s)
            face(g, [P(w, d, LEDGE1), P(w, d, k), P(w, e, k), P(w, e, LEDGE1)], 'wall2', s)
            face(g, clip([P(w, d, k), P(0, d, a), P(0, e, a), P(w, e, k)]), 'wall2', s)
            h = lambda t: w - (SOF(t) - k) / RISE                                                      # the soffit seen inside this step
            q0, q1 = h(d), h(e); f = e if q1 >= 0 else d + (e - d) * q0 / (q0 - q1); q1 = max(q1, 0)
            if q0 > 0: face(g, [P(0, d, SOF(d)), P(0, f, SOF(f)), P(q1, f, SOF(f)), P(q0, d, SOF(d))][:4 if q1 > 1e-6 else None], 'wall2', s)
        # glass: strip, transom, upper light
        w, k = OPEN[3]; c = PANEL if inner is None else inner; levels = [SILL] + BARS[2::3] + [LEDGE0]
        for z0, z1 in zip(levels, levels[1:]):
            p = [P(c, DG, z0), P(w, DG, z0), P(w, DG, z1), P(c, DG, z1)]; g.pane(p if s > 0 else p[::-1], DARK, z0 / 14)
        for z in BARS: bar(g, *sorted((P(c, DG - .07, z), P(w, DG - .07, z))), .09)
        bar(g, P(c + .05, DG - .07, SILL), P(c + .05, DG - .07, LEDGE0), .08); bar(g, P(w - .05, DG - .07, SILL), P(w - .05, DG - .07, LEDGE0), .08)
        face(g, [P(c, DG - .16, LEDGE0), P(w, DG - .16, LEDGE0), P(w, DG - .16, LEDGE1), P(c, DG - .16, LEDGE1)], 'trim', s)
        face(g, [P(c, DG, LEDGE0), P(w, DG, LEDGE0), P(w, DG - .16, LEDGE0), P(c, DG - .16, LEDGE0)], 'trim', s)
        face(g, [P(c, DG - .16, LEDGE1), P(w, DG - .16, LEDGE1), P(w, DG, LEDGE1), P(c, DG, LEDGE1)], 'trim', s)
        face(g, [P(c, DG, APR(DG)), P(w, DG, APR(DG)), P(w, DG, SILL), P(c, DG, SILL)], 'stone', s)
        top = lambda h: k + (w - h) * RISE
        if inner is None:
            p = [P(c, DG, LEDGE1), P(w, DG, LEDGE1), P(w, DG, k), P(c, DG, PZ_SIDE)]; g.pane(p if s > 0 else p[::-1], DARK, .8)
            for h0, h1 in ((c, .6), (.6, 0)):
                f = lambda h: PZ_TOP - h * (PZ_TOP - PZ_SIDE) / PANEL; o = lambda h: w if h == c else h
                p = [P(h0, DG, f(h0)), P(o(h0), DG, top(o(h0))), P(h1, DG, top(h1)), P(h1, DG, f(h1))]; g.pane(p if s > 0 else p[::-1], DARK, .9)
            bar(g, P(c, DG - .07, PZ_SIDE), P(w, DG - .07, k), .1); bar(g, P(.6, DG - .07, PZ_TOP - .3), P(.75, DG - .07, top(.75)), .1); bar(g, P(c, DG - .07, PZ_SIDE + .04), P(0, DG - .07, PZ_TOP + .04), .09)
        else:
            p = [P(c, DG, LEDGE1), P(w, DG, LEDGE1), P(w, DG, k), P(c, DG, top(c))]; g.pane(p if s > 0 else p[::-1], DARK, .8)
            bar(g, P(c, DG - .07, k), P(w, DG - .07, k), .1)
            p = clip([P(0, DG, LEDGE1), P(c, DG, LEDGE1), P(c, DG, top(c)), P(0, DG, top(0))]); g.pane(p if s > 0 else p[::-1], DARK, .9)
            bar(g, P(.75, DG - .07, k - .1), P(.75, DG - .07, top(.75)), .1)
    if not half:
        g.box(x - .1, DG - .2, PZ_TOP - .06, x + .1, DG, 13.3, 'concrete', faces='sew')
        panel(g, x)


def panel(g, x):
    """wedge that stands in an arch, with its sloping cap"""
    t, l, r, a = (x, D0, PZ_TIP), (x - PANEL, DG, PZ_SIDE), (x + PANEL, DG, PZ_SIDE), (x, DG, PZ_TOP)
    g.face([(l[0], DG, APR(DG)), (x, D0, APR(D0)), t, l], 'trim'); g.face([(x, D0, APR(D0)), (r[0], DG, APR(DG)), r, t], 'trim')
    g.face([l, t, a], 'concrete'); g.face([t, r, a], 'concrete')


def pier(g, x, sides=(1, -1), hi=False):
    """wedge between two arches: tip, two flanks, ledges and the wall over it up to the soffit"""
    b = 3 - OPEN[3][0]; t = .1; w0, k0 = OPEN[0]; q = 3 - (w0 - (SOF(D0) - k0) / RISE); e = 3 - w0
    g.face([(x - t, D0, APR(D0)), (x + t, D0, APR(D0)), (x + t, D0, LEDGE1), (x - t, D0, LEDGE1)], 'trim')
    top = [(x + (e if 1 in sides else t), D0, LEDGE1)] + ([(x + e, D0, k0), (x + q, D0, SOF(D0))] if 1 in sides else [(x + t, D0, SOF(D0))])
    bot = ([(x - q, D0, SOF(D0)), (x - e, D0, k0)] if -1 in sides else [(x - t, D0, SOF(D0))]) + [(x - (e if -1 in sides else t), D0, LEDGE1)]
    g.face(top + bot, 'trim')
    for s in sides:
        P = lambda h, d, z: (x + s * h, d, z)
        face(g, [P(t, D0, APR(D0)), P(b, DG, APR(DG)), P(b, DG, LEDGE1), P(t, D0, LEDGE1)], 'trim', s)
        for z0, z1 in (((LEDGE0, LEDGE0 + .09), (LEDGE1 - .09, LEDGE1)) if hi else ((LEDGE0, LEDGE1),)):                # ledges stick out over the flank
            o = .13; A, B, C, D = P(t, D0 - .02, z0), P(b + .02, DG - .1, z0), P(b + .02, DG - .1 - o, z0), P(t + .16, D0 - .02, z0)
            up = lambda p: (p[0], p[1], z1)
            face(g, [D, C, up(C), up(D)], 'wall', s); face(g, [A, B, C, D][::-1], 'wall', -s if False else s); face(g, [up(A), up(D), up(C), up(B)], 'wall', s); face(g, [C, B, up(B), up(C)], 'wall', s)


def attic(g, x0, x1, hi=False, wall='wall'):
    """straight piece of the attic on the plane y = 0 from x0 to x1: fascia, notched band, field, flashing"""
    f = .06; n = max(1, round((x1 - x0) / .48)); w = (x1 - x0) / n
    g.face([(x0, f, Z_BOT), (x1, f, Z_BOT), (x1, f, Z_TOOTH0), (x0, f, Z_TOOTH0)], wall)
    for i in range(n):
        a, b, c, m = x0 + w * i, x0 + w * (i + 1), x0 + w * (i + .5), .1 * w
        A, B, C, E = (a + m, f, Z_TOOTH1), (b - m, f, Z_TOOTH1), (c, f, Z_TOOTH0), (c, f + .24, Z_TOOTH1)
        g.face([A, C, E], 'wall2'); g.face([C, B, E], 'wall2')
        g.face([(a, f, Z_TOOTH0), C, A, (a, f, Z_TOOTH1)], wall); g.face([C, (b, f, Z_TOOTH0), (b, f, Z_TOOTH1), B], wall)
    g.face([(x0, f + .24, Z_TOOTH1), (x1, f + .24, Z_TOOTH1), (x1, 0, Z_TOOTH1), (x0, 0, Z_TOOTH1)], 'wall2')
    g.face([(x0, 0, Z_TOOTH1), (x1, 0, Z_TOOTH1), (x1, 0, Z_TOP - .1), (x0, 0, Z_TOP - .1)], wall)
    g.face([(x0, -.05, Z_TOP - .1), (x1, -.05, Z_TOP - .1), (x1, -.05, Z_TOP + .04), (x0, -.05, Z_TOP + .04)], 'led')
    g.face([(x0, 0, Z_TOP - .1), (x1, 0, Z_TOP - .1), (x1, -.05, Z_TOP - .1), (x0, -.05, Z_TOP - .1)], 'led')
    g.face([(x0, -.05, Z_TOP + .04), (x1, -.05, Z_TOP + .04), (x1, .25, Z_TOP + .04), (x0, .25, Z_TOP + .04)], 'roof')


def attic_at(g, p, q, hi=False):
    """the same piece between two plan points (outside on the right of p -> q)"""
    L = math.dist(p, q)
    with g.at(p[0], p[1], 0, math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))): attic(g, 0, L, hi)


def wing(g, hi=False):
    """36 m between two tower axes: five piers, four full arches and a half one next to each tower. Local: attic plane y = 0."""
    a, c = 14.2, CH
    attic(g, -a, a, hi)
    attic_at(g, (-a - c, c), (-a, 0)); attic_at(g, (a, 0), (a + c, c))
    g.face([(-a - .4, D0, SOF(D0)), (a + .4, D0, SOF(D0)), (a, .06, SOF(.06)), (-a, .06, SOF(.06))][::-1], 'wall2')
    g.face([(-a, .06, SOF(.06)), (-a - c, c, Z_BOT), (-a - .4, D0, SOF(D0))], 'wall2'); g.face([(a, .06, SOF(.06)), (a + .4, D0, SOF(D0)), (a + c, c, Z_BOT)], 'wall2')
    for x in (-12, -6, 0, 6, 12): pier(g, x, hi=hi)
    for x in (-9, -3, 3, 9): arch(g, x, hi=hi)
    arch(g, -15, 1, hi, inner=.3); arch(g, 15, -1, hi, inner=.3)
    plinth(g, -15, 15)


def plinth(g, x0, x1):
    d = .6; z = APR(d)
    g.face([(x0, d, z), (x1, d, z), (x1, DG, APR(DG)), (x0, DG, APR(DG))], 'stone'); g.face([(x0, d, z - .12), (x1, d, z - .12), (x1, d, z), (x0, d, z)], 'stone')
    g.face([(x0, d + .05, -6), (x1, d + .05, -6), (x1, d + .05, z - .12), (x0, d + .05, z - .12)], 'base')


# -- entrance block --------------------------------------------------------------------------------------------------------------
def entrance(g, hi=False):
    """Local: attic plane y = 0, axis x = 0."""
    k = XC - XE
    attic(g, -XE, XE, hi); attic_at(g, (-XC, k), (-XE, 0)); attic_at(g, (XE, 0), (XC, k))
    g.face([(-CP[0][0], D0, SOF(D0)), (CP[0][0], D0, SOF(D0)), (XE, .06, SOF(.06)), (-XE, .06, SOF(.06))][::-1], 'wall2')
    g.face([(-3, D0, SOF(D0)), (3, D0, SOF(D0)), (3, DG + .1, SOF(DG + .1)), (-3, DG + .1, SOF(DG + .1))], 'wall2')
    for s in (1, -1):
        pier(g, 6 * s, hi=hi); pier(g, 12 * s, (-s,), hi); arch(g, 9 * s, hi=hi); arch(g, 3 * s, s, hi, inner=1.0)
        plinth(g, *sorted((4.3 * s, 12.4 * s)))
        face(g, [(4.3 * s, .6, 0), (4.3 * s, .6, APR(.6)), (4.3 * s, DG, APR(DG)), (4.3 * s, DG, 0)], 'stone', s)       # its end beside the portal
        # corner pier: outer flank E-D, glazing D-C back to the side of the tower, soffit of the chamfer over both
        S = lambda x, d: Z_BOT - SLOPE * max(0, d - (x - XE)) / math.sqrt(2)
        A, B, (E, D, C) = (XE, .06), (XC + .3, k + .3), CP
        V = lambda p, z=None: (s * p[0], p[1], S(*p) if z is None else z)
        face(g, [V(A, SOF(.06)), V(E, SOF(D0)), V(D)], 'wall2', s); face(g, [V(A, SOF(.06)), V(D), V(C), V(B)], 'wall2', s)
        face(g, [V(E, APR(D0)), V(D, APR(DG)), V(D), V(E, SOF(D0))], 'trim', s)
        n = lambda p, o: (p[0] + .87 * o, p[1] - .49 * o)       # towards the outside
        for z0, z1 in ((SILL, 4.66), (4.66, 7.99), (7.99, 10.34), (10.34, 12.9)):
            p = [V(D, z0), V(C, z0), V(C, z1), V(D, z1)]; g.pane(p if s > 0 else p[::-1], DARK, z0 / 14)
        for z in (3.78, 4.66, 5.92, 7.13, 7.99, 9.13, 10.34, 11.67): face(g, [V(n(D, .07), z - .05), V(n(C, .07), z - .05), V(n(C, .07), z + .05), V(n(D, .07), z + .05)], 'frame', s)
        face(g, [V(n(D, .12), 12.9), V(n(C, .12), 12.9), V(n(C, .12), 14.1), V(n(D, .12), 14.1)], 'concrete', s); face(g, [V(n(D, .12), 12.9), V(D, 12.9), V(C, 12.9), V(n(C, .12), 12.9)], 'concrete', s)
        face(g, [V(D, APR(DG)), V(C, APR(DG)), V(C, SILL), V(D, SILL)], 'stone', s)
        lo, up = [(12.4, .6), n(D, .3), n(C, .3)], [(E, APR(D0)), (D, APR(DG)), (C, APR(DG))]; z = APR(.6)     # granite plinth under them
        for i in (0, 1):
            (p, zp), (q, zq) = up[i], up[i + 1]
            face(g, [V(lo[i], z), V(lo[i + 1], z), V(q, zq)], 'stone', s); face(g, [V(lo[i], z), V(q, zq), V(p, zp)], 'stone', s)
            face(g, [V(lo[i], z - .12), V(lo[i + 1], z - .12), V(lo[i + 1], z), V(lo[i], z)], 'stone', s)
            face(g, [V(n(lo[i], -.05), -6), V(n(lo[i + 1], -.05), -6), V(n(lo[i + 1], -.05), z - .12), V(n(lo[i], -.05), z - .12)], 'base', s)
        x = 4.2 - (SOF(DG) - 11.93) / RISE; face(g, [(s * x, DG, SOF(DG)), (s * 3, DG, 12.5), (s * 3, DG, SOF(DG))], 'dark', s)     # hole over the gable of the portal
    portal(g, hi)


def portal(g, hi=False):
    F, G_, wo, ko, wi, ki, wg, kg = 1.9, 3.95, 4.2, 11.93, 3.45, 11.66, 2.18, 10.97
    ag = 12.07; ao, ai = ko + wo * RISE, ki + wi * RISE
    for s in (1, -1):
        P = lambda x, d, z: (s * x, d, z)
        face(g, clip([P(wi, F, 0), P(wo, F, 0), P(wo, F, ko), P(0, F, ao), P(0, F, ai), P(wi, F, ki)]), 'trim', s)
        face(g, [P(wo, F, 0), P(wo, DG + .3, 0), P(wo, DG + .3, ko), P(wo, F, ko)], 'trim', s); face(g, clip([P(wo, F, ko), P(wo, DG + .3, ko), P(0, DG + .3, ao), P(0, F, ao)]), 'trim', s)
        face(g, [P(wi, F, 0), P(wi, F, ki), P(wg, G_, kg), P(wg, G_, 0)], 'trim', s)
        # the splay above the springing is slightly twisted: two triangles
        a, b, c, d = P(wi, F, ki), P(0, F, ai), P(0, G_, ag), P(wg, G_, kg)
        face(g, clip([a, b, c]), 'wall2', s); face(g, clip([a, c, d]), 'wall2', s)
    h = wi - (SOF(F) - ki) / RISE; t = (ai - SOF(F)) / ((ai - ag) / (G_ - F) - SLOPE); d = F + t
    g.face([(-h, F, SOF(F)), (0, d, SOF(d)), (h, F, SOF(F))][::1], 'wall2')
    # glass and its pattern
    z = [4.15, 4.91, 6.26, 7.39, 8.17, 9.47]; X = [-wg, -1.68, -.97, -.2, .2, .97, 1.68, wg]
    for i in range(0, 5, 2):
        for x0, x1 in ((-wg, -.97), (-.97, .2), (.2, 1.68), (1.68, wg)): g.pane([(x0, G_, z[i]), (x1, G_, z[i]), (x1, G_, z[min(i + 2, 5)]), (x0, G_, z[min(i + 2, 5)])], .75, .3 + i * .1)
    for s in (1, -1):
        p = [(0, G_, z[5]), (s * wg, G_, z[5]), (s * wg, G_, kg), (0, G_, ag)]; g.pane(p if s > 0 else p[::-1], .75, .9)
        q = G_ - .07; B, C, D, E, K, M = (s * 1.68, q, 10.69), (0, q, 11.49), (0, q, 10.68), (0, q, 9.82), (s * .97, q, 10.18), (s * .2, q, 9.71)
        for u, v in ((B, C), (K, D), (B, K), (K, M), (M, E), ((s * wg, q, kg), B), ((s * wg, q, kg - .03), (0, q, ag - .03)), ((s * .85, q, 11.09), (s * 1.0, q, 11.55)), (B, (B[0], q, z[0])), (K, (K[0], q, z[0])), (M, (M[0], q, z[0])), ((s * (wg - .03), q, kg), (s * (wg - .03), q, z[0]))): bar(g, u, v, .075)
    bar(g, (0, G_ - .07, 9.82), (0, G_ - .07, ag), .075)
    for v in z[1:]: bar(g, (-wg, G_ - .08, v), (wg, G_ - .08, v), .075)
    # lintel, sign, doors
    g.box(-2.36, G_ - .42, 3.39, 2.36, G_ + .02, 4.12, 'white', faces='sewtb'); y = G_ - .02
    g.face([(-wg, y, 2.78), (wg, y, 2.78), (wg, y, 3.39), (-wg, y, 3.39)], 'dark'); g.face([(-.62, y, 0), (.62, y, 0), (.62, y, 2.78), (-.62, y, 2.78)], 'dark')
    p = [(-.42, y - .05, .1), (.42, y - .05, .1), (.42, y - .05, 2.6), (-.42, y - .05, 2.6)]; g.face(p, 'window_lit', [(.02, .1)] * 4)
    for s in (1, -1):
        for x in (1.0, 1.78):
            x *= s; g.box(x - .37, y - .1, .03, x + .37, y + .02, 2.75, 'gold', faces='sew')
            if hi:
                for z0, z1 in ((.12, .42), (.5, 2.66)): g.face([(x - .28, y - .12, z0), (x + .28, y - .12, z0), (x + .28, y - .12, z1), (x - .28, y - .12, z1)], 'dark')
                for z0 in (.8, 1.25, 1.7, 2.15): g.face([(x, y - .14, z0 - .2), (x + .2, y - .14, z0), (x, y - .14, z0 + .2), (x - .2, y - .14, z0)], 'gold')
                g.face([(x - .2, y - .14, .2), (x + .2, y - .14, .2), (x + .2, y - .14, .34), (x - .2, y - .14, .34)], 'gold')
    if hi:                                                      # two lines of raised letters stand for the name in Kazakh and Russian
        for x0 in (-1.95, .55):
            for r in range(3):
                for c in range(9): g.face([(x0 + c * .155, y - .03, 2.88 + r * .16), (x0 + c * .155 + .1, y - .03, 2.88 + r * .16), (x0 + c * .155 + .1, y - .03, 2.98 + r * .16), (x0 + c * .155, y - .03, 2.98 + r * .16)], 'gold')


# -- towers -----------------------------------------------------------------------------------------------------------------------
def octa(a, z, a0=math.pi / 8):
    r = a / math.cos(math.pi / 8); return [(r * math.cos(a0 + i * math.pi / 4), r * math.sin(a0 + i * math.pi / 4), z) for i in range(8)]


def seams(g, levels, n, w, h, mat='roof', margin=0.0, skip=()):
    """standing seams on the facets of an octagonal roof: levels = rings of 8 points, n lines inside every facet, `margin` = share kept free at the ends"""
    from mathutils import Vector
    for k in range(8):
        if k in skip: continue
        rows = []
        for r in levels:
            a, b = Vector(r[k]), Vector(r[(k + 1) % 8]); rows.append((a, b))
        for i in range(n):
            t = margin + (1 - 2 * margin) * (i + 1) / (n + 1); pts = [a.lerp(b, t) for a, b in rows]; e = (rows[0][1] - rows[0][0]).normalized(); T = []
            for j in range(len(pts)):
                d = (pts[min(j + 1, len(pts) - 1)] - pts[max(j - 1, 0)]).normalized(); T.append(pts[j] + e.cross(d) * h)
            for j in range(len(pts) - 1):
                g.face([pts[j] - e * w, T[j], T[j + 1], pts[j + 1] - e * w], mat); g.face([T[j], pts[j] + e * w, pts[j + 1] + e * w, T[j + 1]], mat)


def tower(g, windows, hi=False):
    """windows = numbers of the facets with a strip window (0 = +X side, 2 = back, 4 = -X side, 6 = front)"""
    a0, a1 = A_SHAFT; z0, z1 = .75, 18.2
    lo, up = octa(a0, z0), octa(a1, z1)
    g.loft([octa(a0 + .32, -6), octa(a0 + .32, z0 - .2), octa(a0 + .02, z0)], ['base', 'stone'])
    tiers = [z0, 4.64, 8.13, 11.64, 15.07, z1] if hi else [z0, z1]
    A = lambda z: a0 + (a1 - a0) * (z - z0) / (z1 - z0)
    for k in range(8):
        with g.at(0, 0, 0, k * 45 + 90):                        # local: this facet looks to -Y
            T = math.tan(math.pi / 8)
            for t0, t1 in zip(tiers, tiers[1:]):
                P = lambda x, z, d=0.0: (x if abs(x) < 1.4 else math.copysign(A(z) * T, x), -A(z) + d, z)
                q = .05 if hi and t0 > z0 else 0
                if q: g.face([(P(-9, t0)[0], -A(t0) + .05, t0 - .04), (P(9, t0)[0], -A(t0) + .05, t0 - .04), (P(9, t0)[0], -A(t0) + .05, t0 + .04), (P(-9, t0)[0], -A(t0) + .05, t0 + .04)], 'dark')
                b0, b1 = t0 + (.04 if q else 0), t1 - (.04 if hi and t1 < z1 else 0)
                if k not in windows:
                    g.face([P(-9, b0), P(9, b0), P(9, b1), P(-9, b1)], 'wall'); continue
                s, w0, w1 = .23, 1.5, 15.86
                for x0, x1, m in ((-9, -.55, 'wall'), (.55, 9, 'wall'), (-.55, -s, 'trim'), (s, .55, 'trim')): g.face([P(x0, b0), P(x1, b0), P(x1, b1), P(x0, b1)], m)
                if b0 < w0: g.face([P(-s, b0), P(s, b0), P(s, w0), P(-s, w0)], 'trim')
                if b1 > w1: g.face([P(-s, w1), P(s, w1), P(s, b1), P(-s, b1)], 'trim')
                e0, e1 = max(b0, w0), min(b1, w1); D = .3
                for x in (-s, s): face(g, [P(x, e0), P(x, e0, D), P(x, e1, D), P(x, e1)], 'trim', -1 if x > 0 else 1)
            if k in windows:
                s, D = .23, .3; P = lambda x, z, d=0.0: (x, -A(z) + d, z)
                g.face([P(-s, w1, D), P(s, w1, D), P(s, w1), P(-s, w1)], 'trim'); g.face([P(-s, w0), P(s, w0), P(s, w0, D), P(-s, w0, D)], 'trim')
                Z = [1.5, 2.9, 4.2, 5.45, 6.75, 7.5, 8.7, 9.96, 11.33, 12.75, 13.93, 15.06, 15.86]
                for i in range(0, 12, 3): g.pane([P(-s, Z[i], D), P(s, Z[i], D), P(s, Z[i + 3], D), P(-s, Z[i + 3], D)], DARK, i / 12)
                for v in Z[1:-1]: g.face([P(-s, v - .05, D - .07), P(s, v - .05, D - .07), P(s, v + .05, D - .07), P(-s, v + .05, D - .07)], 'frame')
            # teeth of the crown
            n = 7 if hi else 5; W = 2 * a1 * T; w = W / n; zb, zt = 18.2, 18.55
            for i in range(n):
                x0, x1, c = -W / 2 + w * i, -W / 2 + w * (i + 1), -W / 2 + w * (i + .5); y0, y1 = -a1, -A_FASCIA + .08
                L, R, C, Lt, Rt, Ct = (x0, y0, zb), (x1, y0, zb), (c, y1, zb + .1), (x0, y0, zt), (x1, y0, zt), (c, y1, zt)
                g.face([L, C, Ct, Lt], 'trim'); g.face([C, R, Rt, Ct], 'trim'); g.face([L, R, C], 'trim')
    f, r = octa(A_FASCIA, 0), octa(3.5, 0); Z = lambda p, z: [(x, y, z) for x, y, _ in p]
    g.loft([octa(a1 - .02, 18.55), octa(A_FASCIA, 18.55), octa(A_FASCIA, 18.87), octa(3.5, 18.9), octa(3.5, 19.3), octa(3.86, 19.3), octa(3.86, 19.42)], ['wall2', 'wall', 'wall', 'dark', 'led', 'led'])
    R = [octa(3.85, 19.42), octa(3.77, 20.33), octa(3.25, 21.6), octa(1.3, 22.72)]
    g.loft(R, 'roof'); g.loft([octa(1.42, 22.70), octa(1.42, 22.86), octa(.2, 22.96)], 'roof', None, 'roof')
    seams(g, R, 3 if hi else 2, .05, .07); 
    from mathutils import Vector
    if hi: g.tube((.6, .3, 22.9), (.6, .3, 24.4), .025, 4, 'metal')


# -- roof, dome ------------------------------------------------------------------------------------------------------------------
def outline():
    a, c = 14.2, CH; yf, yb, xs, ym, hs = YF - OUT, YB + OUT, T2 + OUT, (YF + YB) / 2, 14.2
    P = [(-36 - a, yf), (-36 + a, yf), (-36 + a + c, yf + c), (-XC, YE + XC - XE), (-XE, YE), (XE, YE), (XC, YE + XC - XE), (36 - a - c, yf + c), (36 - a, yf), (36 + a, yf), (36 + a + c, yf + c)]
    P += [(xs - c, ym - hs - c), (xs, ym - hs), (xs, ym + hs), (xs - c, ym + hs + c), (36 + a + c, yb - c), (36 + a, yb), (36 - a, yb), (36 - a - c, yb - c), (a + c, yb - c), (a, yb), (-a, yb), (-a - c, yb - c)]
    return P + [(-36 + a + c, yb - c), (-36 + a, yb), (-36 - a, yb), (-36 - a - c, yb - c), (-xs + c, ym + hs + c), (-xs, ym + hs), (-xs, ym - hs), (-xs + c, ym - hs - c), (-36 - a - c, yf + c)]


def dome(g, hi=False):
    A = [-math.pi / 2 + i * math.pi / 4 for i in range(8)]; c = .6; sw = [2.15, 2.15, 1.85, 1.45, 1.1]
    from mathutils import Vector
    H = [[Vector((r * math.cos(t), r * math.sin(t), z)) for t in A] for r, z in DOME]
    n_mid, strips = [], []
    for k in range(8):
        e = (H[0][(k + 1) % 8] - H[0][k]).normalized(); n = Vector((e.y, -e.x, 0))
        L = [(H[j][k], H[j][k] + e * sw[j], H[j][k] + e * sw[j] - n * c, H[j][(k + 1) % 8] - e * sw[j] - n * c, H[j][(k + 1) % 8] - e * sw[j], H[j][(k + 1) % 8]) for j in range(5)]
        for j in range(4):
            for i in range(5): g.face([tuple(p) for p in (L[j][i], L[j][i + 1], L[j + 1][i + 1], L[j + 1][i])], 'roof')
        # seams: on the recessed panel and on both halves of the raised strips
        def rib(p):
            T = []
            for j in range(5):
                d = (p[min(j + 1, 4)] - p[max(j - 1, 0)]).normalized(); T.append(p[j] + e.cross(d) * .1)
            w = e * .06
            for j in range(4): g.face([tuple(v) for v in (p[j] - w, T[j], T[j + 1], p[j + 1] - w)], 'roof'); g.face([tuple(v) for v in (T[j], p[j] + w, p[j + 1] + w, T[j + 1])], 'roof')
        N = 11 if hi else 8
        for i in range(N): rib([l[2].lerp(l[3], (i + 1) / (N + 1)) for l in L])
        for a, b in ((0, 1), (4, 5)):
            for t in ((1 / 3, 2 / 3) if hi else (.5,)): rib([l[a].lerp(l[b], t) for l in L])
    O = lambda r, z: [(r * math.cos(t), r * math.sin(t), z) for t in A]
    g.loft([O(20.3, Z_TOP), O(18.4, 18.38), O(17.7, 18.38), O(17.7, 18.83), O(19.1, 18.83)], ['blue', 'blue', 'dark', 'dark'])
    g.loft([O(6.9, 28.2), O(6.9, 28.95), O(*RING[0]), O(*RING[1]), O(*LANTERN[0])], ['roof', 'roof', 'roof', 'blue'])
    seams(g, [O(*RING[0]), O(*RING[1])], 5, .04, .07)
    b, t, top = O(*LANTERN[0]), O(*LANTERN[1]), LANTERN[2][1]
    for k in range(8):
        p, q, r, s, a = Vector(b[k]), Vector(b[(k + 1) % 8]), Vector(t[(k + 1) % 8]), Vector(t[k]), Vector((0, 0, top)); m = lambda u, v: u.lerp(v, .5)
        g.pane([tuple(p), tuple(q), tuple(r), tuple(s)], 0, .9); g.pane([tuple(s), tuple(r), tuple(a)], 0, 1)
        e = (q - p).normalized()
        def line(u, v, w=.05, h=.06):
            d = (v - u).normalized(); nn = (r - s).cross(a - s).normalized() if u.z > 31.4 else (q - p).cross(s - p).normalized(); x = d.cross(nn) * w; T = nn * h
            g.face([tuple(o) for o in (u + x, v + x, v + T, u + T)], 'metal'); g.face([tuple(o) for o in (u + T, v + T, v - x, u - x)], 'metal')
        line(p, s); line(m(p, q), m(s, r)); line(s, r); line(s, a); line(m(s, a), m(r, a)); line(m(s, a), m(s, r)); line(m(s, r), m(r, a))
    g.tube((0, 0, top - .1), (0, 0, Z_POLE), .09, 5, 'metal', .05)
    F = [(.06, 0), (.95, .16), (1.85, -.1), (2.7, .12)]                                                 # flag in a light wind
    for (x0, y0), (x1, y1) in zip(F, F[1:]):
        p = [(x0, y0, Z_POLE - 1.55 - .1 * x0), (x1, y1, Z_POLE - 1.55 - .1 * x1), (x1, y1, Z_POLE - .1 - .1 * x1), (x0, y0, Z_POLE - .1 - .1 * x0)]; g.face(p, 'flag'); g.face(p[::-1], 'flag')
    if hi:                                                      # railing on the ring
        R = [Vector(p) for p in O(6.8, 30.95)]
        for k in range(8):
            g.tube(R[k], R[(k + 1) % 8], .03, 4, 'roof')
            for i in range(4): u = R[k].lerp(R[(k + 1) % 8], i / 4); g.tube(u - Vector((0, 0, .9)), u, .025, 4, 'roof')


def rail(g, p, q):
    """blue handrail on the roof edge"""
    from mathutils import Vector
    a, b = Vector((*p, Z_TOP + .95)), Vector((*q, Z_TOP + .95)); n = max(1, round((b - a).length / 2.4)); g.tube(a, b, .035, 4, 'roof')
    for i in range(n + 1): u = a.lerp(b, i / n); g.tube(u - Vector((0, 0, .95)), u, .025, 4, 'roof')


# -- terrace, steps, bank ----------------------------------------------------------------------------------------------------------
def terrace(g, hi=False):
    x, y0, y1, y2, y3, y4 = 13.4, YE + .5, -31.35, -33.35, -37.05, -39.6; z1, z2 = -1.01, -1.87
    prof = [(y0, 0), (y1, 0)]
    for ya, yb, za, zb, n in ((y1, y2, 0, z1, 7), (y3, y4, z1, z2, 6)):
        if ya == y3: prof.append((y3, z1))
        for i in range(n):
            z = za + (zb - za) * (i + 1) / n; prof.append((ya + (yb - ya) * i / (n - 1), z))
            if i < n - 1: prof.append((ya + (yb - ya) * (i + 1) / (n - 1), z))
    prof.append((y4, -6)); g.face([(-4.3, y0, 0), (4.3, y0, 0), (4.3, YE + 4, 0), (-4.3, YE + 4, 0)], 'paving')
    for (a, za), (b, zb) in zip(prof, prof[1:]): g.face([(-x, b, zb), (x, b, zb), (x, a, za), (-x, a, za)], 'base' if a == b else 'paving' if a - b > 1 else 'stone')
    for s in (1, -1):                                           # low walls beside the steps
        X = sorted((s * x, s * (x + .55))); path = [(y0 - 1, .3), (y1 - .2, .3), (y2 - .3, z1 + .35), (y3 - .2, z1 + .35), (y4 - .4, z2 + .4)]
        for (a, za), (b, zb) in zip(path, path[1:]):
            g.face([(X[0], b, zb), (X[1], b, zb), (X[1], a, za), (X[0], a, za)], 'stone')
            for xx, m in ((X[1], 1), (X[0], -1)): face(g, [(xx, b, -6), (xx, a, -6), (xx, a, za), (xx, b, zb)], 'base', m)
        g.face([(X[0], path[-1][0], -6), (X[1], path[-1][0], -6), (X[1], path[-1][0], path[-1][1]), (X[0], path[-1][0], path[-1][1])], 'base')


def bank(g):
    """Grass bank under the building: the site was levelled, the slope of the city goes on below it (about 4 m at the north end)."""
    gnd = lambda x, y: .0435 * x + .0150 * y - LIFT             # plane through the elevation grid of the map
    I = [(-14.0, -39.6, -2.0), (-14.0, -33.4, -1.1), (-14.0, -31.0, -.12), (-22, -24.5, -.12), (-59.5, -23.5, .02), (-61, -21, .02), (-61, 24, .02), (-59, 26, .02), (59, 26, .02), (61, 24, .02), (61, -21, .02), (59.5, -23.5, .02), (22, -24.5, -.12), (14.0, -31.0, -.12), (14.0, -33.4, -1.1), (14.0, -39.6, -2.0)]
    N = [(-1, -.2), (-1, 0), (-.9, -.5), (-.3, -1), (-.5, -1), (-1, -.5), (-1, .5), (-.5, 1), (.5, 1), (1, .5), (1, -.5), (.5, -1), (.3, -1), (.9, -.5), (1, 0), (1, -.2)]
    O = []
    for (x, y, z), (u, v) in zip(I, N):
        L = math.hypot(u, v); u, v, s = u / L, v / L, .6
        while s < 26 and z - s / 4 > gnd(x + u * s, y + v * s) - .35: s += .25
        O.append((x + u * s, y + v * s, z - s / 4))
    for i in range(len(I) - 1): g.face([I[i], O[i], O[i + 1], I[i + 1]], 'ground')
    B = [(-14.0, -22.6), (-21, -17.5), (-53, -17.5), (-56, -14), (-56, 17), (-53, 21), (53, 21), (56, 17), (56, -14), (53, -17.5), (21, -17.5), (14.0, -22.6)]; J = I[2:14]
    for i in range(11): g.face([(*B[i], J[i][2]), J[i], J[i + 1], (*B[i + 1], J[i + 1][2])], 'ground')


def build(hi=False):
    g = Geo(85); ym = (YF + YB) / 2
    with g.at(0, 0, LIFT):
        for x in (-36, 36):
            with g.at(x, YF - OUT): wing(g, hi)
        for x in (-36, 0, 36):
            with g.at(x, YB + OUT, 0, 180): wing(g, hi)
        with g.at(T2 + OUT, ym, 0, 90): wing(g, hi)
        with g.at(-T2 - OUT, ym, 0, -90): wing(g, hi)
        with g.at(0, YE): entrance(g, hi)
        for x, f in ((-T2, {6, 4}), (-T1, {6}), (T1, {6}), (T2, {6, 0})):
            with g.at(x, YF): tower(g, f, hi)
        for x, f in ((-T2, {2, 4}), (-T1, {2}), (T1, {2}), (T2, {2, 0})):
            with g.at(x, YB): tower(g, f, hi)
        P = outline(); g.face([(x, y, Z_TOP) for x, y in P], 'blue')
        for s in (1, -1): g.box(*sorted((30.2 * s, 42.5 * s))[:1], -4.2, Z_TOP, sorted((30.2 * s, 42.5 * s))[1], 9.0, Z_TOP + 1.15, 'roof', 'blue', faces='snewt')
        with g.at(0, DOME_Y): dome(g, hi)
        terrace(g, hi); bank(g)
        if hi:
            Q = lambda p, d=.35: p
            for a, b in ((0, 1), (4, 5), (8, 9), (12, 13), (16, 17), (20, 21), (24, 25), (28, 29)): rail(g, P[a], P[b])
            rail(g, P[3], P[4]); rail(g, P[5], P[6])
    return g


HAS_HI = True
