"""Kazakh drama theatre named after Mukhtar Auezov, Abay avenue (1980-81): a marble box that hangs between tall fins, its panels lean out
to the top and carry a relief of tiles, bronze groups under them, balconies, an open entrance floor, granite terraces, the seated Auezov.

Everything was measured on eight photos solved together with the OSM plan (see SOURCES.md). Shown as it stood before the reconstruction
that began in 2024. The front (-Y) looks south, to the square on Abay avenue.
"""
import math
from kit import Geo, TAU

ID = 'auezov_theatre'
X0, Y0, LIFT = .305, -54.72, 2.70                               # middle of the front edge; landing under the front fins above the ground at the origin
META = dict(name_kk='Мұхтар Әуезов атындағы Қазақ ұлттық драма театры', name_ru='Казахский драматический театр имени Мухтара Ауэзова', name_en='Auezov Kazakh National Drama Theatre',
            lat=43.241670, lon=76.917893, rotation_deg=4.96, height_m=36.3, osm_ids=['way/42650899', 'way/1311709585'])
COOL, WARM, DIM = '#bcd6ff', '#ffa851', '#c79a63'                 # floodlights on the relief, lamps of the open floor, light of the street
M1, M2 = '#cbc3b4', '#bdb6a9'                                   # two shades of the same marble
COLOURS = {'wall': (M1, 0, .70, DIM, .09), 'marble': (M2, 0, .70, DIM, .09), 'fin': ('#d2cabb', 0, .70, DIM, .08), 'wall2': ('#918b81', 0, .80, COOL, .12),
           'led': (M1, 0, .70, COOL, .95), 'floodlit': (M1, 0, .70, COOL, .60), 'tile': (M1, 0, .70, COOL, .36), 'led2': (M2, 0, .70, COOL, .95), 'floodlit2': (M2, 0, .70, COOL, .52),
           'trim': ('#cdcdc9', .1, .55, None, 0), 'gold': ('#93763f', .33, .50, '#a89878', .10), 'dark': ('#35312c', 0, .80, None, 0), 'metal': ('#47413a', .35, .48, None, 0), 'board': ('#a9c4ae', 0, .60, '#a6f0b8', 1.6),
           'soffit': ('#b0a293', 0, .82, WARM, .45), 'door': ('#7f4a26', 0, .50, WARM, .24), 'base': ('#57544f', 0, .60, None, 0), 'stone': ('#988a7c', 0, .87, None, 0),
           'roof': ('#b5403a', 0, .75, None, 0), 'blue': ('#1f9fb8', 0, .60, None, 0), 'floodlight': ('#e6dfc6', 0, .35, '#ffd9a0', 2.6), 'window_lit': ('#38434b', .10, .25, '#ffb45e', 1.1),
           'glass': ('#2b3a45', .25, .16, None, 0), 'ground': ('#8b8074', 0, 1, None, 0)}
# The page holds 24 slots for a model, so at the end of build() names that look the same become one.
ONE = {'fin2': 'fin', 'white': 'trim', 'white2': 'trim', 'steel': 'trim', 'concrete': 'marble', 'frame': 'gold', 'bronze': 'metal', 'panel': 'door', 'pier': 'soffit', 'red': 'stone', 'stone2': 'stone', 'tile2': 'floodlit2'}
APART = ('fin2', 'white2')                                      # these keep a sharp edge beside fin and white: a millimetre away they are not welded to them
SMOOTH = 52                                                     # rounds the bronze and the bowls
TERRAIN = True                                                  # the sheet shows it on the slope of the map
SHOTS = {
    'front': dict(az=0, el=0, z=2.9, target=(0, Y0, 11.6), dist=62, lens=30, shift=True, size=(1200, 760), sun=48),
    'side': dict(az=-52, el=0, z=2.9, target=(-22, -50, 12.0), dist=44, lens=24, shift=True, size=(1100, 820), sun=20),
    'quarter': dict(az=30, el=24, target=(0, -14, 6), dist=135, lens=36, size=(1200, 760)),
    'top': dict(target=(0, -4, 0), dist=260, lens=52, size=(960, 1100)),
    'night': dict(az=-14, el=0, z=2.9, target=(0, Y0, 11.0), dist=60, lens=30, shift=True, size=(1200, 700), night=True),
    'night2': dict(az=44, el=0, z=2.9, target=(14, Y0 + 6, 11.0), dist=58, lens=28, shift=True, size=(1200, 760), night=True),
    'close': dict(az=-34, el=0, z=2.6, target=(-8, Y0, 8.6), dist=27, lens=22, shift=True, size=(1100, 900), sun=60),
    'door': dict(az=16, el=0, z=2.9, target=(6, Y0, 6.4), dist=19, lens=24, shift=True, size=(1000, 860), sun=20),
    'statue': dict(az=-24, el=0, z=2.7, target=(0, Y0 - 12, 5.0), dist=11.5, lens=28, shift=True, size=(860, 960), sun=50),
    'stand': dict(az=0, el=0, z=2.98, target=(-7.53, Y0, 12.4), dist=35.1, lens=20, shift=True, size=(1300, 860), sun=30),
    'east': dict(az=70, el=0, z=2.7, target=(30, -20, 10), dist=64, lens=26, shift=True, size=(1200, 700), sun=-20),
}

# -- parameters, metres. Frame of the measurements: x along the front from its middle, y into the building, z from the landing under the fins --------
S, G, W, HB, FH = 7.86, 1.18, 31.70, 2.75, .81                  # spacing of the fins, fin axis to panel, half width of the building, half width of a panel, of a fin
YF, YP, ZC0, ZC1, ZF, ZP = .26, 2.02, 18.97, 19.37, 15.54, 7.37 # fascia and foot of the panels, coping, fold, foot of the panels
ZN, YB, YG, YU = 15.66, 3.8, 9.5, 6.2                           # end of the channel in a fin, back of the fins, glass of the entrance floor, of the first floor
ZU, ZS, ZT = .78, 3.72, 5.68                                    # entrance floor, its ceiling, top of the balconies
SIDE = (11.55, 19.59, 27.63)                                    # fins of the sides
L = math.hypot(YP - YF, ZF - ZP); SY, CZ = (YP - YF) / L, (ZF - ZP) / L
P, CUT = 1.81, .32                                              # height of a tile, of its cut corners


def yf(z): return .87 - .0345 * z if z < ZN else .33 - .0211 * (z - ZN)                                               # front of a fin


def q(x, t, d=0.0): return (x, YF + t * SY - d * CZ, ZF - t * CZ - d * SY)                                             # panel: t metres down from the fold, d out of it


def clip(poly, f):
    """Part of a polygon where f(p) >= 0."""
    out = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        u, v = f(a), f(b)
        if u >= 0: out.append(a)
        if (u > 0) != (v > 0) and abs(u - v) > 1e-9 and u * v < 0: k = u / (u - v); out.append(tuple(i + (j - i) * k for i, j in zip(a, b)))
    return out


def flat(poly):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(poly, poly[1:] + poly[:1]))) < 2e-3 if len(poly) > 2 else True


# -- the hanging panels ------------------------------------------------------------------------------------------------------------------------
def tone(g): return 'marble' if g.rnd.random() < .34 else 'wall'


def panel(g, x0, x1, n, lo=0, hi=0, fine=0):
    """Panel with n columns between x0 and x1: plain slabs over the fold, relief tiles under it; lo, hi = 1 for a mitred end at a corner.
    fine = 2: tiles cut at all four corners, 1: only at the lower ones, 0: only the joints (far end of the sides)."""
    w = (x1 - x0) / n; fs = [lambda p: p[1], lambda p: L - p[1]]
    if lo: fs.append(lambda p: p[0] - x0 - SY * p[1])
    if hi: fs.append(lambda p: x1 - SY * p[1] - p[0])

    def put(poly, mat):
        for f in fs: poly = clip(poly, f) if len(poly) > 2 else poly
        if not flat(poly): g.face([q(*p) for p in poly], mat, [(.5, 1 - p[1] / L) for p in poly])
    a, b = x0 + lo * SY * L, x1 - hi * SY * L
    g.face([q(a, L, -.09), q(b, L, -.09), q(x1, 0, -.09), q(x0, 0, -.09)], 'wall2')                                    # bed of the tiles
    for i in range(n):
        a, b = x0 + i * w, x0 + (i + 1) * w; m = (a + b) / 2; e = .19 * w; z = ZF + 1.1 + 1.3 * g.rnd.random()
        for z0, z1 in ((ZF, z), (z, ZC0)) if fine > 1 else ((ZF, ZC0),): g.face([(a, YF, z0), (b, YF, z0), (b, YF, z1), (a, YF, z1)], tone(g))
        for k in range(-1, 5):
            h = (k + (.12 if i % 2 else .74)) * P; t0, t1 = h - P / 2, h + P / 2                                         # its joint; the ends of the tile are cut
            if t1 < .1 or t0 > L - .1: continue
            lit = ('tile', 'floodlit', 'led')[0 if h < .30 * L else 1 if h < .66 * L else 2] + ('2' if g.rnd.random() < .34 else '')                       # the lamps stand under the panel
            low = [(a, t1 - CUT, 0), (m - e, t1, 0), (m + e, t1, 0), (b, t1 - CUT, 0)] if fine else [(a, t1, 0), (b, t1, 0)]
            up = [(b, t0 + CUT, 0), (m + e, t0, 0), (m - e, t0, 0), (a, t0 + CUT, 0)] if fine > 1 else [(b, t0, 0), (a, t0, 0)]
            put(low + up, lit)
            if fine: put([(a, t1 - CUT, 0), (a, t1, -.085), (m - e, t1, 0)], 'wall2'); put([(m + e, t1, 0), (b, t1, -.085), (b, t1 - CUT, 0)], 'wall2'); put([(m - .12, t1, .035), (m + .12, t1, .035), (m, t1 - .15, .035)], 'dark')
            if fine > 1: put([(a, t0, -.085), (a, t0 + CUT, 0), (m - e, t0, 0)], lit); put([(m + e, t0, 0), (b, t0 + CUT, 0), (b, t0, -.085)], lit)
            for u0, u1, v0, v1, d in ((a, b, h - .03, h + .03, .035), (m - .18, m - .125, h - .5, h + .5, .055), (m + .125, m + .18, h - .5, h + .5, .055)):
                put([(u0, v1, d), (u1, v1, d), (u1, v0, d), (u0, v0, d)], 'dark')
    for i in range(n + 1):                                                                                             # brass strips
        c = min(max(x0 + i * w, x0 + .035), x1 - .035)
        if not (lo and i == 0 or hi and i == n): put([(c - .035, L, .075), (c + .035, L, .075), (c + .035, 0, .075), (c - .035, 0, .075)], 'gold')
        g.face([(c - .03, YF - .05, ZF), (c + .03, YF - .05, ZF), (c + .03, YF - .05, ZC0), (c - .03, YF - .05, ZC0)], 'gold')
    if lo: g.face([q(x0 + SY * L, L, .075), q(x0 + SY * L + .08, L, .075), q(x0 + .08, 0, .075), q(x0, 0, .075)], 'gold')
    if hi: g.face([q(x1 - SY * L - .08, L, .075), q(x1 - SY * L, L, .075), q(x1, 0, .075), q(x1 - .08, 0, .075)], 'gold')


def cheek(g, x, s):
    """End of a panel beside a fin, and the dark slot between the two, closed under the roof."""
    p = [(YP, ZP), (3.3, ZP), (3.0, ZC0), (YF, ZC0), (YF, ZF)]; g.face([(x, y, z) for y, z in p][::s], 'wall2')
    a, b = sorted((x, x + s * (G - FH))); g.face([(a, 3.3, ZP), (b, 3.3, ZP), (b, 3.0, ZC0), (a, 3.0, ZC0)], 'dark'); z = ZC0 - .08; g.face([(a, 3.05, z), (b, 3.05, z), (b, .3, z), (a, .3, z)], 'dark')


def coping(g, x0, x1): g.box(x0, .14, ZC0, x1, 1.0, ZC1, 'trim', faces='sewtb')


def cap(g, x):
    y = yf(ZC0); p = [(x + u, y + v) for u, v in ((-.92, .75), (-.92, .12), (-.72, -.1), (.72, -.1), (.92, .12), (.92, .75))]
    g.prism(p, ZC0 - .03, ZC1 - .02, 'trim', 'trim', 'trim', ['trim'] * 5 + [None])


def fin(g, x):
    """Front fin with chamfered edges; the channel in its face holds a light and ends under a small gable."""
    R = lambda z, p: [(x + u, yf(z) + v if v < 3 else v, z) for u, v in p]; zl = 3.5; A, C = R(-.4, ()), []
    side_, mid = [(-FH, YB), (-FH, .18), (-.66, 0), (-.28, 0)], [(-.28, 0), (-.17, .24), (0, .05), (.17, .24), (.28, 0)]; other = [(-u, v) for u, v in side_[::-1]]
    for part in (side_, other): g.loft([R(-.4, part), R(ZN, part), R(ZC0, part)], [['fin', 'fin2', 'fin']] * 2, closed=False)
    g.loft([R(-.4, mid), R(zl, mid), R(ZN, mid)], ['fin', 'led'], closed=False)
    y = yf(ZN); k = (x, y, ZN + .26); v = R(ZN, mid); g.face([v[0], k, v[4], (x + .28, yf(ZC0), ZC0), (x - .28, yf(ZC0), ZC0)], 'fin')
    for i in range(4): g.face([v[i], v[i + 1], k], 'wall2')
    cap(g, x); g.face([(x + FH, YB, 0), (x - FH, YB, 0), (x - FH, YB, ZP), (x + FH, YB, ZP)], 'pier')
    for s in (1, -1):                                                                                                 # some slabs of the marble are darker
        z = .5 + 1.5 * g.rnd.random(); a, b = sorted((s * .285, s * .655))
        while z < 14.6: h = .75 + .7 * g.rnd.random(); g.face([(x + u, yf(v) - .04, v) for u, v in ((a, z), (b, z), (b, z + h), (a, z + h))], tone(g)); z += h + .75 + 1.9 * g.rnd.random()


def side_fin(g, x):
    """Fin of the sides: plain, with a small lamp where the front ones have the gable."""
    p = [(-FH, YB), (-FH, .18), (-.66, 0), (.66, 0), (FH, .18), (FH, YB)]; R = lambda z: [(x + u, yf(z) + v if v < 3 else v, z) for u, v in p]
    g.loft([R(ZU - .4), R(ZN), R(ZC0)], [['fin', 'fin2', 'fin', 'fin2', 'fin']] * 2, closed=False); cap(g, x); y = yf(ZN) - .05; g.face([(x - .14, y, ZN), (x + .14, y, ZN), (x + .14, y, ZN + .28), (x - .14, y, ZN + .28)], 'dark')


BRONZE = [(-.62, 8.45, 7.10, .95, .13), (-.41, 9.30, 6.95, 1.10, .13), (-.19, 8.85, 7.22, .80, .10), (.02, 10.2, 7.02, 1.02, .15), (.24, 9.05, 7.28, .78, .10), (.44, 9.42, 6.92, 1.08, .13), (.65, 8.62, 7.08, .92, .12)]


def bronze(g, c, some=False):
    """Group of bronze bars under a panel: square bars set on edge, cut at a slant; nobody sees the sides that look at the wall."""
    for i, (u, z1, z0, yc, r) in enumerate(BRONZE):
        if some and i in (0, 2, 5): continue
        s = 1 if i % 2 else -1; pts = [(c + u - r, yc), (c + u, yc - r * 1.3), (c + u + r, yc), (c + u, yc + r * 1.3)]
        lo = [(*p, z0) for p in pts]; hi = [(px, py, z1 + (.10 * s if k == 0 else -.10 * s if k == 2 else 0)) for k, (px, py) in enumerate(pts)]
        g.loft([lo[:3], hi[:3]], 'metal', closed=False); g.face(hi, 'metal'); g.face(lo[::-1], 'metal')


# profile of a balcony: (y, z) from the ceiling of the entrance floor to the top of the parapet
BALC = [((1.70, ZS), (.75, 4.33), 'soffit'), ((.75, 4.33), (1.0, ZT), 'wall'), ((1.0, ZT), (.95, ZT + .02), 'trim'), ((.95, ZT + .02), (.95, ZT + .11), 'trim'), ((.95, ZT + .11), (1.28, ZT + .11), 'trim')]
BEND = [(3.2, ZS), (1.70, ZS), (.75, 4.33), (1.0, ZT), (3.2, ZT)]


def balcony(g, x0, x1):
    for (y0, z0), (y1, z1), m in BALC: g.face([(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], m)
    for x, s in ((x1, -1), (x0, 1)): g.face([(x, y, z) for y, z in BEND][::s], 'wall2')


def slab(g, x0, x1, y1=3.3): g.face([(x0, y1, ZP), (x1, y1, ZP), (x1, YP, ZP), (x0, YP, ZP)], 'wall2')               # underside of a panel


def bay(g, c, n=6, h=HB, fine=2):
    x0, x1 = c - h, c + h
    panel(g, x0, x1, n, fine=fine); coping(g, x0 - .05, x1 + .05); slab(g, x0, x1); cheek(g, x0, -1); cheek(g, x1, 1); balcony(g, x0 - .09, x1 + .09)
    bronze(g, c, fine < 2)


def glazing(g, x0, x1, y, z0, z1, n, lit=.8, h=.2, w=.05):
    """Glass wall that looks to -y with bronze-brown bars before it."""
    d = (x1 - x0) / n
    for i in range(n): a = x0 + d * i; g.pane([(a, y, z0), (a + d, y, z0), (a + d, y, z1), (a, y, z1)], lit, h)
    for i in range(n + 1): c = min(max(x0 + d * i, x0 + w), x1 - w); g.face([(c - w, y - .06, z0), (c + w, y - .06, z0), (c + w, y - .06, z1), (c - w, y - .06, z1)], 'frame')
    for z in (z0, z1 - .1): g.face([(x0, y - .10, z), (x1, y - .10, z), (x1, y - .10, z + .1), (x0, y - .10, z + .1)], 'frame')


def corner(g):
    """East front corner: panels that meet in a mitre, the balcony that runs round it."""
    xa, xc = 3.5 * S + G, W - YF; panel(g, xa, xc, 3, hi=1, fine=2); cheek(g, xa, -1); coping(g, xa - .05, W - .14)
    at = lambda p: [(28.72, p[0], p[1]), (W - p[0], p[0], p[1]), (W - p[0], 10.2, p[1])]
    for p, r, m in BALC:
        a, b = at(p), at(r)
        for i in (0, 1): g.face([a[i], a[i + 1], b[i + 1], b[i]], m)
    g.face([(28.72, y, z) for y, z in BEND], 'wall2'); g.face([(W - y, 10.2, z) for y, z in BEND][::-1], 'wall2')
    g.face([(28.4, 10.37, ZP), (W - YP, 10.37, ZP), (W - YP, YP, ZP), (28.4, YP, ZP)], 'soffit')


def side(g):
    """East side in its own frame: x = depth from the front, y = into the building."""
    panel(g, YF, SIDE[0] - G, 10, lo=1, fine=1); cheek(g, SIDE[0] - G, 1); coping(g, 1.0, SIDE[0] - G + .05)
    for c in SIDE: side_fin(g, c)
    for a, b in zip(SIDE, SIDE[1:]): bay(g, (a + b) / 2, 6, (b - a) / 2 - G, 1)
    a, b = SIDE[2] + G, 39.2; panel(g, a, b, 11); cheek(g, a, -1); slab(g, a, b); balcony(g, a - .09, b - .02)
    g.face([(b, y, z) for y, z in ((YF, ZF), (YP, ZP), (3.3, ZP), (3.3, -.3), (YF, -.3))], 'wall')                      # the plain wall beside the wide panel
    glazing(g, YU, b, 3.3, 4.7, ZP, 8, .2, .4); glazing(g, YG, b, 3.1, 1.56, ZS, 14); g.box(YG - .1, 2.95, ZU, b, 3.1, 1.56, 'base', faces='st')
    g.face([(YG, 3.3, ZS), (b, 3.3, ZS), (b, 1.7, ZS), (YG, 1.7, ZS)], 'soffit'); g.face([(YG, 1.7, ZS), (b, 1.7, ZS), (b, 1.7, 4.7), (YG, 1.7, 4.7)], 'soffit')
    # plain wall: a double row of slots, a groove with slots of its own, windows of the offices
    rows = [(.97, 4.45), (5.69, 7.95), (9.44, 11.49), (12.99, 15.94)]
    g.facade((b, YF), (51.6, YF), -3.4, ZC0, [(42.25 - b, 44.2 - b), (47.05 - b, 48.8 - b)], rows, 'wall', .7, .25, 'wall2')
    g.face([(51.6, YF + .8, -3.4), (52.9, YF + .8, -3.4), (52.9, YF + .8, ZC0), (51.6, YF + .8, ZC0)], 'wall2')
    for x, s in ((51.6, 1), (52.9, -1)): g.face([(x, YF, -3.4), (x, YF + .8, -3.4), (x, YF + .8, ZC0), (x, YF, ZC0)][::s], 'wall2')
    for z0, z1 in rows[:3]: g.pane([(51.8, YF + .72, z0), (52.7, YF + .72, z0), (52.7, YF + .72, z1), (51.8, YF + .72, z1)], .2, .4)
    x = 52.9; w = [(a - x, a + 2.2 - x) for a in (65.0, 67.7, 71.4, 74.1, 77.8)]
    g.facade((x, YF), (82.4, YF), -7, 11.9, w[2:], [(9.75, 11.6)], 'wall', 0, .4, h0=0, h1=20); g.facade((x, YF), (82.4, YF), 11.9, ZC0, w, [(13.2, 16.25)], 'wall', 0, .4, h0=0, h1=20)
    coping(g, SIDE[2] + G - .05, 82.4)


# -- entrance floor ----------------------------------------------------------------------------------------------------------------------------
def entrance(g):
    X = W - 3.1                                                                                                       # its side walls
    for s in (1, -1):
        a, b = sorted((s * 12.4, s * X)); glazing(g, a, b, YG, 1.56, ZS, 8); g.box(a, YG - .15, ZU, b, YG, 1.56, 'base', faces='ste' if s > 0 else 'stw')
        c = [(s * u, v) for u, v in ((10.4, YG), (11.05, 7.5), (12.4, 7.5), (12.4, YG))][::s]; g.prism(c, ZU, ZS, 'pier', mats=['pier'] * 3 + [None])       # piers
        g.box(s * 3.9 - .6, 8.05, ZU, s * 3.9 + .6, YG, ZS, 'pier', faces='sew')
        for a, b in ((4.5, 5.62), (9.74, 10.4), (1.95, 3.3)):
            u, v = sorted((s * a, s * b)); g.pane([(u, YG, ZU), (v, YG, ZU), (v, YG, ZS), (u, YG, ZS)], 1, .1)
            for c in (u + .05, v - .05): g.face([(c - .05, YG - .06, ZU), (c + .05, YG - .06, ZU), (c + .05, YG - .06, ZS), (c - .05, YG - .06, ZS)], 'frame')
    for c, w in ((0, 1.95), (7.68, 2.06), (-7.68, 2.06)):                                                             # doors, four leaves each
        g.pane([(c - w, YG, 2.98), (c + w, YG, 2.98), (c + w, YG, ZS), (c - w, YG, ZS)], 1, .15); d = w / 2
        g.face([(c - w, YG - .06, 2.90), (c + w, YG - .06, 2.90), (c + w, YG - .06, 3.02), (c - w, YG - .06, 3.02)], 'door')
        for i in range(4):
            a, b = c - w + d * i, c - w + d * (i + 1); g.face([(a, YG, ZU), (b, YG, ZU), (b, YG, 2.98), (a, YG, 2.98)], 'door')
            for z0, z1 in ((ZU + .18, 1.62), (1.78, 2.80)): g.face([(a + .16, YG - .05, z0), (b - .16, YG - .05, z0), (b - .16, YG - .05, z1), (a + .16, YG - .05, z1)], 'panel')
            u = b - .10 if i % 2 == 0 else a + .10; g.box(u - .035, YG - .16, 1.55, u + .035, YG - .06, 2.05, 'dark', faces='sew')
    # floor, ceilings, the glass of the first floor behind the balconies
    F = lambda x0, y0, x1, y1, z, m: g.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], m)
    C = lambda x0, y0, x1, y1, z, m: g.face([(x0, y1, z), (x1, y1, z), (x1, y0, z), (x0, y0, z)], m)
    F(-32.3, 3.06, 32.3, YG, ZU, 'stone'); C(-30, 1.7, 30, YG, ZS, 'soffit'); C(-28.4, 3.3, 28.4, YU, ZP, 'soffit'); F(-28.72, 1.7, 28.72, YU, 4.7, 'stone')
    g.face([(-28.72, 1.7, ZS), (28.72, 1.7, ZS), (28.72, 1.7, 4.7), (-28.72, 1.7, 4.7)], 'soffit')                         # edge of the first floor, seen beside the fins
    n = 14; d = 56.8 / n
    for i in range(n): a = -28.4 + d * i; g.pane([(a, YU, 4.7), (a + d, YU, 4.7), (a + d, YU, ZP), (a, YU, ZP)], .2, .4)
    for i in range(2 * n + 1): c = -28.35 + (56.7) * i / (2 * n); g.face([(c - .05, YU - .06, 4.7), (c + .05, YU - .06, 4.7), (c + .05, YU - .06, ZP), (c - .05, YU - .06, ZP)], 'frame')


FONT = {
    'А': [[(0, 0), (.3, 1), (.6, 0)], [(.1, .33), (.5, .33)]], 'К': [[(0, 0), (0, 1)], [(.5, 1), (.04, .5), (.5, 0)]], 'Қ': [[(0, 0), (0, 1)], [(.5, 1), (.04, .5), (.5, 0), (.5, -.16)]], 'Б': [[(.45, 1), (0, 1), (0, 0), (.45, 0), (.45, .55), (.04, .55)]],
    'З': [[(0, .9), (.4, 1), (.46, .6), (.2, .52), (.5, .42), (.44, 0), (0, .1)]], 'С': [[(.5, .9), (.25, 1), (0, .75), (0, .25), (.25, 0), (.5, .1)]], 'Р': [[(0, 0), (0, 1), (.5, .93), (.5, .52), (.03, .45)]], 'Ғ': [[(0, 0), (0, 1), (.45, 1)], [(-.12, .5), (.24, .5)]],
    'Г': [[(0, 0), (0, 1), (.45, 1)]], 'Ы': [[(0, 1), (0, 0), (.36, .04), (.36, .5), (.03, .52)], [(.54, 0), (.54, 1)]], 'Л': [[(0, 0), (.26, 1), (.52, 0)]], 'М': [[(0, 0), (0, 1), (.3, .35), (.6, 1), (.6, 0)]], 'Д': [[(0, 0), (.3, 1), (.6, 0), (.03, 0)]],
    'Е': [[(.42, 1), (0, 1), (0, 0), (.42, 0)], [(.03, .52), (.34, .52)]], 'И': [[(0, 1), (0, 0), (.48, 1), (.48, 0)]], 'Й': [[(0, 1), (0, 0), (.48, 1), (.48, 0)], [(.13, 1.13), (.35, 1.13)]], 'Н': [[(0, 0), (0, 1)], [(.46, 0), (.46, 1)], [(.03, .5), (.43, .5)]],
    'Ң': [[(0, 0), (0, 1)], [(.46, -.16), (.46, 1)], [(.03, .5), (.43, .5)]], 'У': [[(0, 1), (.27, .42)], [(.5, 1), (.12, 0)]], 'Ү': [[(0, 1), (.25, .45), (.5, 1)], [(.25, .45), (.25, 0)]], 'Ұ': [[(0, 1), (.25, .45), (.5, 1)], [(.25, .45), (.25, 0)], [(.08, .28), (.42, .28)]],
    'Х': [[(0, 0), (.5, 1)], [(0, 1), (.5, 0)]], 'О': [[(.27, 0), (0, .25), (0, .75), (.27, 1), (.54, .75), (.54, .25), (.27, 0)]], 'Т': [[(0, 1), (.5, 1)], [(.25, 0), (.25, .97)]], 'І': [[(.03, 0), (.03, 1)]], 'Ш': [[(0, 1), (0, 0), (.6, 0), (.6, 1)], [(.3, .04), (.3, 1)]],
    'Ә': [[(0, .9), (.27, 1), (.54, .75), (.54, .25), (.27, 0), (0, .25), (.03, .5), (.5, .5)]], 'В': [[(0, 0), (0, 1), (.44, .9), (.05, .53), (.5, .35), (.4, 0), (.03, 0)]], 'Ж': [[(0, 0), (.6, 1)], [(0, 1), (.6, 0)], [(.3, 0), (.3, 1)]], '-': [[(0, .5), (.3, .5)]],
    '0': [[(.24, 0), (0, .5), (.24, 1), (.48, .5), (.24, 0)]], '1': [[(0, .75), (.2, 1), (.2, 0)]], '2': [[(0, .85), (.25, 1), (.45, .75), (0, 0), (.48, 0)]], '3': [[(0, 1), (.45, 1), (.15, .58), (.48, .3), (.2, 0), (0, .08)]],
    '8': [[(.24, 0), (0, .25), (.45, .75), (.24, 1), (.03, .75), (.48, .25), (.24, 0)]], '9': [[(.05, 0), (.45, .5), (.45, .85), (.2, 1), (.03, .75), (.2, .5), (.44, .56)]]}


def text(g, s, x0, x1, z, h, y, mat, t=.05, k=None):
    """Raised letters as single strokes between x0 and x1; with k given they start at x0 and keep that width."""
    w = []; x = 0
    for c in s:
        if c == ' ': x += .5; continue
        w.append((x, c)); x += max(p[0] for l in FONT[c] for p in l) + .22
    k = k or (x1 - x0) / (x - .22)
    for u, c in w:
        for l in FONT[c]:
            for (xa, za), (xb, zb) in zip(l, l[1:]):
                a, b = (x0 + (u + xa) * k, z + za * h), (x0 + (u + xb) * k, z + zb * h); n = math.dist(a, b); nx, nz = -(b[1] - a[1]) / n * t / 2, (b[0] - a[0]) / n * t / 2
                g.face([(a[0] - nx, y, a[1] - nz), (b[0] - nx, y, b[1] - nz), (b[0] + nx, y, b[1] + nz), (a[0] + nx, y, a[1] + nz)], mat)


PLAYS = [('19', 'ЖҮРЕГІМНІҢ ИЕСІ'), ('21', 'ОТЫЗ ҰЛЫҢ БОЛҒАНША'), ('22', 'ҚАС-ҚАҒЫМ'), ('28', 'СҮЙІКТІ МЕНІҢ АҒАТАЙЫМ'), ('29', 'ТАҢСҰЛУ'), ('30', 'ТОМИРИС'), ('31', 'ҚОБЫЛАНДЫ')]


def boards(g):
    """Playbill boards on the balconies, with the plays of one photo."""
    for i, (day, play) in enumerate(PLAYS):
        c = (i - 3) * S; z = ZT + .11; g.box(c - 2.3, 1.0, z, c + 2.45, 1.14, z + .68, 'dark', faces='sewt')
        n = min(3.3, .30 * len(play)); text(g, day, c - 2.15, 0, z + .22, .32, .96, 'board', .045, .42); text(g, play, c + .35 - n / 2, c + .35 + n / 2, z + .24, .27, .96, 'board', .04)


# -- terraces, steps, lamps ------------------------------------------------------------------------------------------------------------------------
def lamp(g, x, y, z, fine=True):
    """Lamp of the terraces: tall white foot, a post, four cups of frosted glass with wide brims on a cross."""
    n = 6 if fine else 4; Q = lambda r, h, a=0, b=0, k=4: [(a + r * math.cos(TAU * (i + .5) / k), b + r * math.sin(TAU * (i + .5) / k), h) for i in range(k)]
    with g.at(x, y, z):
        g.loft([Q(.37, -.05), Q(.25, 1.30)], 'white', None, 'white'); g.tube((0, 0, 1.3), (0, 0, 4.05), .10, n - 1 if fine else 4, 'steel', .08)
        for u, v in ((.53, .035), (.035, .53)): g.box(-u, -v, 4.0, u, v, 4.09, 'steel', faces='snb' if u > v else 'ewb')
        for a, b in ((.53, 0), (-.53, 0), (0, .53), (0, -.53)):
            if fine: g.loft([Q(.05, 3.80, a, b, 3), Q(.05, 4.22, a, b, 3)], 'steel')
            g.loft([Q(.09, 4.20, a, b, n), Q(.17, 4.62, a, b, n)], 'floodlight'); g.loft([Q(.17, 4.62, a, b, n), Q(.25, 4.66, a, b, n)], 'steel', None, 'steel')


def ramp(g):
    """Steel ramp with rails over the steps of the east corner bay."""
    a, b, f = 30.15, 31.25, lambda y: .81 + (y - 3.06) * .388
    g.face([(a, 1.0, f(1.0)), (b, 1.0, f(1.0)), (b, 3.1, f(3.1)), (a, 3.1, f(3.1))], 'steel')
    for x in (a, b):
        for y in (1.3, 2.2, 3.05): g.tube((x, y, f(y)), (x, y, f(y) + .86), .03, 3, 'steel')
        for h in (.52, .86): g.tube((x, 1.1, f(1.1) + h), (x, 3.1, f(3.1) + h), .028, 3, 'steel')


def terraces(g):
    """Granite terraces with two flights of steps between them; behind them the yards of both sides fall to the ground of the map."""
    F = lambda x0, y0, x1, y1, z, m: g.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], m)
    xw, xe, XU, XL, YE = -25.35, 22.9, 42.6, 47.6, 46.0; zm, zb = -.75, -1.70; y1, y2, y3, y4 = -4.9, -6.9, -9.6, -12.8
    # steps to the entrance floor run round both corners; r = how far a step is from the top one
    for k in range(5):
        r, z = .4 * k, ZU * (5 - k) / 5; xs, ys = 32.3 + r, 3.06 - r; zl = z - ZU / 5; n = [(-xs, YE), (-xs, ys), (xs, ys), (xs, YE)]; o = [(-xs - .4, YE), (-xs - .4, ys - .4), (xs + .4, ys - .4), (xs + .4, YE)]
        for a, b in zip(n, n[1:]): g.face([(*a, zl), (*b, zl), (*b, z), (*a, z)], 'base')
        if k < 4:
            for a, b, c, d in zip(o, o[1:], n[1:], n): g.face([(*a, zl), (*b, zl), (*c, zl), (*d, zl)], 'stone')
    for s in (1, -1):
        a, b = sorted((s * 28.5, s * 32.3)); F(a, YG, b, YE + 4, ZU, 'stone')
        pr = [(32.3 + .4 * k, ZU * (5 - k - j) / 5) for k in range(5) for j in (0, 1)]; g.face([(s * u, YE, z) for u, z in [(32.3, 0)] + pr][::s], 'base'); g.face([(s * 32.3, YE, 0), (s * 32.3, YE + 4, -.3), (s * 32.3, YE + 4, ZU), (s * 32.3, YE, ZU)][::s], 'base')
        g.face([(s * 32.3, YE + 4, -.5), (s * 31.3, YE + 4, -.5), (s * 31.3, YE + 4, ZU), (s * 32.3, YE + 4, ZU)][::s], 'base')
    # upper level and its kerbs
    F(-XU, y1, XU, 1.46, 0, 'stone2')
    for x0, x1, s in ((-XU, xw, -1), (xe, XU, 1)):
        F(x0, y2, x1, y1, 0, 'stone2'); a, b = sorted((s * 33.9, s * XU)); F(a, 1.46, b, YE, 0, 'stone2')
        g.box(x0 - .04, y2 - .04, -.06, x1 + .04, y2 + .45, .14, 'base', faces='sewntb'); a, b = sorted((s * (XU + .04), s * (XU - .45))); g.box(a, y2 + .45, -.06, b, YE, .14, 'base', faces='ewt')
        a, b = (x1, x1 - .45) if s < 0 else (x0, x0 + .45); a, b = min(a, b), max(a, b); g.box(a, y2 + .45, -.06, b, y1, .14, 'base', faces='ewtn')
        g.box(x0, y2, zm - .1, x1, y1, -.06, 'base', faces='sew'); g.face([(s * XU, y1, zm), (s * XU, YE, zm), (s * XU, YE, -.06), (s * XU, y1, -.06)][::s], 'base')
        # lower level
        u, v = (x0 - (XL - XU), x1 + .2) if s < 0 else (x0 - .2, x1 + (XL - XU)); F(u, y4, v, y3, zm, 'stone2'); F(u, y3, v if s < 0 else XL, y2, zm, 'stone2') if s < 0 else F(xe - .2, y3, XL, y2, zm, 'stone2')
        a, b = sorted((s * XU, s * XL)); F(a, y2, b, YE, zm, 'stone2')
        g.box(u - .04, y4 - .04, zm - .06, v + .04, y4 + .45, zm + .1, 'base', faces='sewntb'); a, b = sorted((s * (XL + .04), s * (XL - .45))); g.box(a, y4 + .45, zm - .06, b, YE, zm + .1, 'base', faces='ewt')
        a, b = (v, v - .45) if s < 0 else (u, u + .45); a, b = min(a, b), max(a, b); g.box(a, y4 + .45, zm - .06, b, y3, zm + .1, 'base', faces='ewtn')
        g.box(u, y4, -3.6, v, YE, zm - .06, 'base', faces='sew' if s > 0 else 'sew')
        # the yard behind falls to the ground of the map
        ze = -3.7 if s < 0 else -4.0
        for a, b, z in ((31.3, XU, 0), (XU, XL, zm)): Q = [(a, YE, z), (b, YE, z), (b, 84, ze), (a, 84, ze)]; g.face([(s * x, y, h) for x, y, h in Q][::s], 'stone2')
        for x, z in ((XU, 0), (XL, zm)): g.face([(s * x, YE, -4.5), (s * x, 84, -4.5), (s * x, 84, ze), (s * x, YE, z)][::s], 'base')
    # two flights of steps between the terraces
    for k in range(5): y = y2 + .4 * k; g.box(xw, y, zm, xe, y + .4, zm + .15 * (k + 1), 'base', 'stone' if k < 4 else 'stone2', faces='st')
    F(xw + .2 - .2, y3, xe, y2, zm, 'stone2')
    d = (y3 - y4) / 6
    for k in range(7): y = y4 + d * k; g.box(xw + .2, y, zb - (1.2 if k == 0 else 0), xe - .2, y + (d if k < 6 else .01), zb + .95 * (k + 1) / 7, 'base', 'stone', faces='st' if k < 6 else 's')
    for x, y, z in ((23.65, -5.0, .14), (23.7, -10.25, -.65), (-26.3, -4.95, .14), (-26.2, -10.2, -.65)): lamp(g, x, y, z)
    for s in (1, -1):
        for x, y, z in ((40.0, 4.3, 0), (40.0, 22.3, 0), (45.6, 2.7, zm)): lamp(g, s * x, y, z, False)


# -- the monument ------------------------------------------------------------------------------------------------------------------------------------
def unit(a): n = math.sqrt(sum(i * i for i in a)) or 1; return tuple(i / n for i in a)
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def bar(g, p, q, w, h, mat):
    """Square bar from p to q: w sideways, h upright."""
    d = unit(tuple(b - a for a, b in zip(p, q))); u = unit((d[1], -d[0], 0)); t = cross(u, d)
    g.loft([[tuple(c[j] + u[j] * a * w / 2 + t[j] * b * h / 2 for j in range(3)) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))] for c in (p, q)], mat, mat, mat)


def limb(g, path, mat, n=8, ends=(.5, .5), side=(1, 0, 0)):
    """Skin over elliptic rings. path = [(x, y, z, rx, ry)]: rx = half size along `side`, ry = across it."""
    C = [p[:3] for p in path]; rings = []; k = len(C)
    for i in range(k):
        d = unit(tuple(b - a for a, b in zip(C[max(i - 1, 0)], C[min(i + 1, k - 1)]))); dt = sum(a * b for a, b in zip(d, side))
        s = side if abs(dt) < .95 else (0, 1, 0); dt = sum(a * b for a, b in zip(d, s)); u = unit(tuple(s[j] - d[j] * dt for j in range(3))); w = cross(d, u)
        ring = lambda c, a, b: [tuple(c[j] + u[j] * a * math.cos(TAU * m / n) + w[j] * b * math.sin(TAU * m / n) for j in range(3)) for m in range(n)]
        rx, ry = path[i][3], path[i][-1]
        if i == 0 and ends[0]: e = ends[0] * min(rx, ry); rings.append(ring(tuple(C[0][j] - d[j] * e for j in range(3)), rx * .55, ry * .55))
        rings.append(ring(C[i], rx, ry))
        if i == k - 1 and ends[1]: e = ends[1] * min(rx, ry); rings.append(ring(tuple(C[i][j] + d[j] * e for j in range(3)), rx * .55, ry * .55))
    g.loft(rings, mat, mat, mat)


def auezov(g):
    """Seated writer with a coat over his shoulders; origin on the bronze plate under the chair, he looks to -y."""
    B = 'bronze'; H = lambda x, h, z, rx, ry=None: (x, -h, z, rx, ry or rx)
    # chair
    g.box(-1.02, -.62, .62, 1.02, .85, 1.02, B, faces='sewb'); g.box(-1.0, .72, 0, 1.0, .95, 1.0, B, faces='sewn')
    for s in (1, -1):
        x = s * 1.08; bar(g, (x, .85, 1.72), (x, -.95, 1.78), .26, .16, B); g.box(x - .11, -.98, 1.70, x + .11, -.70, 1.98, B); g.loft([[(x + a * .11, -.72 + b * .13 + o, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, o in ((0, .10), (.8, -.05), (1.7, 0))], B)
    # coat, chest, legs; the left foot stands further out
    limb(g, [H(0, -.72, .30, 1.20, .30), H(0, -.64, 1.30, 1.32, .46), H(0, -.42, 2.10, 1.27, .52), H(0, -.24, 2.62, 1.10, .46), H(0, -.14, 2.86, .74, .36), H(0, -.08, 2.99, .36, .26)], B, 10, (0, 0))
    limb(g, [H(0, .05, 1.10, .74, .60), H(0, .10, 1.70, .68, .56), H(0, .06, 2.30, .78, .50), H(0, -.02, 2.74, .62, .38), H(0, .0, 3.0, .24, .24)], B, 8, (0, 0))
    for s, k, f in ((-1, 1.22, 1.46), (1, 1.40, 2.10)):
        limb(g, [H(s * .36, .05, 1.34, .36, .34), H(s * .46, k, 1.48, .34, .33), H(s * .43, k + (f - k) * .35, 1.12, .29, .31), H(s * .37, f, .06, .27, .36)], B, 7, (0, 0))
        limb(g, [H(s * .37, f, .13, .20, .15), H(s * .40, f + .55, .10, .19, .10)], B, 6, (0, .6))
        e = [(s * 1.02, -.35, 1.9), (s * 1.24, .30, .55), (s * 1.06, .62, .5), (s * .95, .1, 2.6)]; g.face(e, B); g.face([(x - .015, y, z) for x, y, z in e[::-1]], B)    # edge of the coat over the arm of the chair
    # right hand holds a book on the knee, the left one lies on the chair
    limb(g, [H(-.90, -.04, 2.50, .25), H(-1.10, .36, 1.98, .23), H(-.72, .92, 1.94, .18), H(-.42, 1.10, 1.98, .14, .10)], B, 7); bar(g, (-.36, -1.18, 1.76), (-.30, -1.02, 2.20), .40, .12, B)
    limb(g, [H(.90, -.04, 2.50, .25), H(1.16, .20, 1.98, .23), H(1.10, .72, 1.93, .17), H(1.06, .98, 1.92, .13, .09)], B, 7)
    for s in (1, -1):                                                                                                                 # opening of the jacket
        g.face([(s * .02, -.60, 2.12), (s * .07, -.59, 2.12), (s * .25, -.355, 2.90), (s * .19, -.345, 2.94)][::s], 'dark')
    # head: chin, cheeks, brow over the eyes, high forehead; the hair goes back in a wave
    h = [(.06, 2.92, .17, .18), (.12, 3.04, .17, .24), (.09, 3.16, .24, .29), (.05, 3.30, .27, .31), (.015, 3.40, .27, .295), (.035, 3.47, .28, .31), (.03, 3.62, .27, .30), (-.02, 3.76, .17, .19)]
    ring = lambda c, z, rx, ry, a0, n, d: [(rx * math.cos(a0 + d * i), -c + ry * math.sin(a0 + d * i), z) for i in range(n)]; D = math.radians
    g.loft([ring(*r, D(22.5), 8, D(45)) for r in h], B, None, B)
    for s in (1, -1): g.face([(0, -.45, 3.21), (s * .055, -.36, 3.21), (0, -.36, 3.46)][::s], B)                                                             # nose
    g.face([(-.055, -.36, 3.21), (.055, -.36, 3.21), (0, -.45, 3.21)][::-1], B); g.face([(-.075, -.368, 3.105), (.075, -.368, 3.105), (.075, -.372, 3.13), (-.075, -.372, 3.13)], 'dark')
    for s in (1, -1):                                                                                                                 # eyes in the shade of the brow
        for a, b in (((.035, -.312), (.105, -.312)), ((.105, -.312), (.175, -.245))): g.face([(s * a[0], a[1], 3.385), (s * b[0], b[1], 3.385), (s * b[0], b[1], 3.445), (s * a[0], a[1], 3.445)][::s], 'dark')
    low = [.24, .13, .03, 0, 0, .03, .13, .24]; hair = [[(x, y, z + (low[i] if z < 3.2 else 0)) for i, (x, y, z) in enumerate(ring(-.08, z, rx, ry, D(-20), 8, D(220 / 7)))] for z, rx, ry in ((3.10, .29, .27), (3.42, .365, .35), (3.64, .33, .33), (3.80, .17, .20))]
    g.loft(hair, B, closed=False); g.face(hair[-1], B); g.face([hair[1][0], hair[2][0], hair[3][0], hair[3][-1], hair[2][-1], hair[1][-1]], B)
    limb(g, [H(-.05, -.24, 3.62, .22, .16), H(-.07, -.38, 3.86, .20, .15), H(-.07, -.35, 4.02, .12, .10)], B, 6, (0, .5))


def monument(g):
    """Dark granite block with the seated figure on a stepped base of brown granite with stone bowls."""
    g.box(-3.43, -17.7, -2.6, 3.43, -12.5, -1.41, 'red', faces='sewt'); g.box(-3.0, -17.2, -1.41, 3.0, -12.5, -1.10, 'red', faces='sewt')
    g.box(-1.95, -13.1, -1.70, 1.95, -3.3, .16, 'base', faces='sewn'); g.box(-1.99, -13.14, .16, 1.99, -3.3, .27, 'stone', faces='sewntb')
    g.box(-1.4, -14.2, -1.10, 1.4, -13.1, -1.02, 'dark', faces='sew'); R = lambda o, z: [(-1.55 + o, -14.35 + o, z), (1.55 - o, -14.35 + o, z), (1.55 - o, -9.8, z), (-1.55 + o, -9.8, z)]
    g.loft([R(0, -1.02), R(.02, 1.42), R(.08, 1.48)], 'base', 'base', 'base'); g.box(-.56, -14.40, -.95, .56, -14.33, 1.42, 'base', faces='sewt')
    g.box(-1.30, -14.1, 1.48, 1.30, -10.1, 1.60, 'bronze', faces='sewnt')
    for s, w, z, h in (('МҰХТАР', .56, .62, .19), ('ОМАРХАНҰЛЫ', .94, .32, .19), ('ӘУЕЗОВ', .74, -.04, .25)): text(g, s, -w / 2, w / 2, z, h, -14.43, 'gold', .027)
    for x, y in ((-2.45, -16.6), (0, -16.65), (2.45, -16.6), (2.45, -14.4)): g.revolve([(.24, -1.12), (.26, -.98), (.63, -.78), (.63, -.68)], 7, 'stone', x, y, cap1='ground')
    with g.at(0, -11.35, 1.60): auezov(g)


# -- roof, stage tower, back -------------------------------------------------------------------------------------------------------------------------
def tower(g):
    """Stage tower: folded sheets, dark grooves between them."""
    x, y0, y1, z0, z1 = 13.6, 48.3, 76.6, 18.9, 34.6

    def wall(L_, n):
        d = L_ / n
        for i in range(n):
            u0, u1 = d * i + (.55 if i else 0), d * (i + 1) - (.35 if i < n - 1 else 0); m = 4; e = (u1 - u0) / m
            for k in range(m): g.face([(u0 + e * k, 0, z0), (u0 + e * (k + 1), 0, z0), (u0 + e * (k + 1), 0, z1), (u0 + e * k, 0, z1)], 'concrete' if k % 2 else 'white')
            if i < n - 1: v = d * (i + 1); g.face([(u1, 0, z0), (v, .45, z0), (v, .45, z1), (u1, 0, z1)], 'wall2'); g.face([(v, .45, z0), (v + .55, 0, z0), (v + .55, 0, z1), (v, .45, z1)], 'white2')
    with g.at(-x, y0): wall(2 * x, 5)
    with g.at(x, y0, 0, 90): wall(y1 - y0, 5)
    with g.at(-x, y1, 0, -90): wall(y1 - y0, 5)
    g.face([(x, y1, z0), (-x, y1, z0), (-x, y1, z1), (x, y1, z1)], 'white')
    q_ = .5; g.face([(-x + q_, y0 + q_, z1 - .5), (x - q_, y0 + q_, z1 - .5), (x - q_, y1 - q_, z1 - .5), (-x + q_, y1 - q_, z1 - .5)], 'roof')
    A, B = [(-x, y0), (x, y0), (x, y1), (-x, y1)], [(-x + q_, y0 + q_), (x - q_, y0 + q_), (x - q_, y1 - q_), (-x + q_, y1 - q_)]
    for i in range(4): j = (i + 1) % 4; g.face([(*A[i], z1), (*A[j], z1), (*B[j], z1), (*B[i], z1)], 'red'); g.face([(*B[i], z1), (*B[j], z1), (*B[j], z1 - .5), (*B[i], z1 - .5)], 'red')
    g.box(-3, 55, z1 - .5, 3, 60, z1 + 1.1, 'white', faces='nsewt'); g.box(-9, 64, z1 - .5, -5, 69, z1 + .7, 'white', faces='nsewt')


def back(g):
    """Roof, coping of the back, the rear volume that leans like the front (its fronts are known from drawings only)."""
    zr = ZC0 + .03; F = lambda x0, y0, x1, y1, z, m: g.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], m); xi, yi = W - 1.0, 1.0
    F(-xi, yi, xi, 82.4, zr, 'roof')
    for y in (17, 33, 45): g.box(-xi, y - .12, zr, xi, y + .12, zr + .12, 'red', faces='snt')
    for x in (-15.2, 0, 15.2): g.box(x - .12, yi, zr, x + .12, 45, zr + .10, 'red', faces='ewt')
    g.face([(xi, yi, zr), (-xi, yi, zr), (-xi, yi, ZC1), (xi, yi, ZC1)], 'trim')
    for s in (1, -1): g.face([(s * xi, yi, zr), (s * xi, 82.4, zr), (s * xi, 82.4, ZC1), (s * xi, yi, ZC1)][::-s], 'trim')
    xs = W - YF; g.box(-xs, 82.0, 17.6, xs, 82.4, ZC1, 'trim', faces='nst')
    for s in (1, -1): g.face([(s * xs, 82.4, -7), (s * 28.0, 82.4, -7), (s * 28.0, 82.4, 17.6), (s * xs, 82.4, 17.6)][::s], 'wall'); g.face([(s * 28.0, 82.4, -7), (s * 28.0, 86.2, -7), (s * 28.0, 86.2, 18), (s * 28.0, 82.4, 18)][::s], 'wall2')
    o = [(0, 18.5), (0, 15.4), (1.7, 7.4), (2.7, 7.2), (2.7, -7)]; R = lambda d, z: [(30.7 - d, 86.2, z), (30.7 - d, 110 - d, z), (-30.7 + d, 110 - d, z), (-30.7 + d, 86.2, z)]
    g.loft([R(*p) for p in o[::-1]], ['wall', 'soffit', 'wall', 'wall'], closed=False)
    for s in (1, -1): g.face([(s * (30.7 - d), 86.2, z) for d, z in o + [(2.7, 18.5)]][::-s], 'wall')
    F(-28.0, 82.4, 28.0, 86.2, 17.9, 'roof'); F(-30.7, 86.2, 30.7, 110, 17.9, 'roof'); g.loft([R(-.1, 18.1), R(-.1, 18.5), R(.7, 18.5), R(.7, 17.9)], 'trim', closed=False)
    t = lambda z: (15.4 - z) * 1.7 / 8.0
    for z in (8.1, 10.6, 13.1):                                                                                        # strips of glass on the leaning walls
        for s in (1, -1):
            for i in range(4): a = 88.6 + 4.6 * i; g.pane([(s * (30.7 - t(h) + .05), y, h) for y, h in ((a, z), (a + 3.4, z), (a + 3.4, z + 1.4), (a, z + 1.4))][::s], .4, z / 20)
        for i in range(8): a = 22.5 - 5.6 * i; g.pane([(x, 110 - t(h) + .05, h) for x, h in ((a, z), (a - 4.4, z), (a - 4.4, z + 1.4), (a, z + 1.4))], .4, z / 20)
    for s in (1, -1):                                                                                                    # skylights beside the tower
        for i in range(3):
            c = s * (17.6 + 4.2 * i); K = lambda r, z: [(c - r, 52 - r, z), (c + r, 52 - r, z), (c + r, 52 + r, z), (c - r, 52 + r, z)]
            g.loft([K(1.6, zr), K(1.6, zr + .9), K(.5, zr + 2.5)], ['white', ('glass', 'white', 'glass', 'white')], None, 'white')
    g.tube((.7, 2.9, zr), (.7, 2.9, 24.8), .06, 5, 'steel', .04)                                                       # flag
    f = [(.76, 2.9), (1.5, 2.72), (2.5, 2.98)]
    for (xa, ya), (xb, yb) in zip(f, f[1:]): c = [(xa, ya, 23.3), (xb, yb, 23.25), (xb, yb, 24.55), (xa, ya, 24.6)]; g.face(c, 'blue'); g.face([(a, b + .02, h) for a, b, h in c][::-1], 'blue')


def build(hi=False):
    g = Geo(80)
    with g.at(X0, Y0, LIFT):
        for i in range(8): fin(g, (i - 3.5) * S)
        for i in range(7): bay(g, (i - 3) * S)
        for m in (1, -1):
            with g.at(0, 0, 0, 0, m):
                corner(g)
                with g.at(W, 0, 0, 90): side(g)
        entrance(g); ramp(g); boards(g); terraces(g); monument(g); tower(g); back(g)
    for i, (f, m) in enumerate(zip(g.f, g.m)):
        if m in APART:
            for k in f: x, y, z = g.v[k]; g.v[k] = (x, y + .001, z)
        g.m[i] = ONE.get(m, m)
    return g


HAS_HI = False
