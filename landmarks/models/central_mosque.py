"""Central Mosque of Almaty, 1999: white marble, five minarets, gilded domes (blue until 2011) on a granite terrace.

Front (-Y) = east, the portal and the main stairs; +X = north, the park; +Y = west, the mihrab with its own dome.
Plan and heights measured on seven photos whose cameras were solved together (see SOURCES.md).
z = 0 is the paving at the foot of the main stairs. All levels below are counted from the terrace floor, FLOOR above it.
"""
import math
from kit import Geo, TAU

ID = 'central_mosque'
META = dict(name_kk='Алматы орталық мешіті', name_ru='Центральная мечеть Алматы', name_en='Central Mosque of Almaty',
            lat=43.2683148, lon=76.9530894, rotation_deg=94.7, height_m=47,
            osm_ids=[f'way/{i}' for i in (1458254422, 26990209, 1348168867, 1368462454, 1368462453, 1348168871, 1368462449, 1368462450, 1368462451,
                                          1368462452, 1458254421, 1458254423)])
COLD, WARM = '#dfe8ff', '#ff9a3c'
COLOURS = {
    'wall': ('#cccecd', 0, .66, COLD, .16), 'wall2': ('#c2c5c5', 0, .66, COLD, .155), 'white': ('#d9dad6', 0, .64, COLD, .175), 'stone': ('#a4a9aa', 0, .75, COLD, .06),
    'floodlit': ('#cccecd', 0, .66, COLD, .50), 'led': ('#cfd1d0', 0, .66, COLD, 1.1), 'metal': ('#c9b78f', 0, .70, COLD, .12), 'frame': ('#d2cdc2', 0, .65, WARM, .52), 'trim': ('#dbd6ca', 0, .65, WARM, .60),
    'soffit': ('#b89c6c', 0, .75, '#ff8a3a', .42), 'blue': ('#3474b2', 0, .55, '#6aa6ff', .06), 'green': ('#2b8683', 0, .55, '#4fd0c0', .08), 'gold': ('#cf9d2b', .75, .27, '#ff8c2e', .12),
    'crown': ('#d9ab3c', .75, .27, '#ff9236', .14), 'crown_dim': ('#4c5158', 0, .80, '#ffd58a', 1.1), 'roof': '#4f8fb4', 'dark': '#4b4d50', 'glass': '#27353f',
    'window_lit': ('#2c3a44', .1, .22, '#ffc26a', 1.5), 'base': '#70594e', 'red': '#4d3c35', 'concrete': '#958980', 'door': '#6a3f24', 'ground': '#46603a'}
SMOOTH = 34
HAS_HI = False
SHOTS = {
    'front': dict(az=0, el=0, z=1.7, target=(-4, -31, 21), dist=74, lens=33, shift=True, size=(1100, 1000)),
    'side': dict(az=62, el=0, z=2.6, target=(0, -8, 17), dist=88, lens=38, shift=True, size=(1240, 900)),
    'quarter': dict(az=34, el=24, target=(-3, -5, 17), dist=205, lens=70, size=(1240, 900)),
    'top': dict(az=0, el=89.9, size=(760, 1000)),
    'night': dict(az=36, el=0, z=1.7, target=(0, -26, 17), dist=66, lens=30, shift=True, night=True, size=(1100, 1000)),
    'close': dict(az=16, el=0, z=1.7, target=(1, -31, 9), dist=24, lens=24, shift=True, size=(1000, 1000)),
    'arcade': dict(az=78, el=0, z=3.1, target=(18, -10, 6), dist=17, lens=22, shift=True, size=(1240, 800)),
    'stairs': dict(az=-24, el=0, z=1.7, target=(-3, -36, 7), dist=17, lens=20, shift=True, size=(1000, 1000)),
    'niche': dict(az=4, el=0, z=3.1, target=(0, -27, 6), dist=14, lens=20, shift=True, size=(1000, 1000)),
    'west': dict(az=212, el=0, z=2.0, target=(0, 20, 16), dist=62, lens=30, shift=True, size=(1100, 900)),
}

FLOOR = 1.45                                             # terrace floor over the ground at the origin
FOOT = -2.05 - FLOOR                                     # all walls end 2 m under the ground
WX, WY = 18.2, 25.15                                     # wall faces
AX, AY, AR = 17.97, 24.46, 1.85                          # corner minarets: axes and radius of the round tower
Z_TOR, Z_FRZ, Z_PAR, Z_TOP, Z_ROOF = 9.0, 9.45, 10.25, 13.1, 11.75
JX, JY = AX - math.sqrt(AR ** 2 - (WY - AY) ** 2), AY - math.sqrt(AR ** 2 - (WX - AX) ** 2)      # where the walls run into the towers
OCT = 2.7                                                # inradius of the octagon under a corner minaret
HALF = OCT * math.tan(math.pi / 8)                       # half of its side
KX, KY = AX - HALF - (AY + OCT - WY - 1), AY - HALF - (AX + OCT - WX - 1)                        # where the parapet meets it
MIH = [(6.6, WY), (6.6, 27.8), (3.4, 31.3)]              # mihrab projection, right half
PX, PY, PB, PZ, PLOW = 7.25, 31.67, 29.5, 17.35, 14.0    # portal: half width, front, back of the high part, its top, top of the low part
DY = 12.5                                                # centre of the main dome
TX, TY = -26.51, -34.54                                  # tall minaret
MARBLE = ('wall', 'wall', 'wall2', 'white')


# -- small parts, all in a local frame where the wall runs along +x and looks to -y ---------------------------------------
def quad(g, x0, z0, x1, z1, m, y=0.0, uv=None):
    g.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], m, uv)


def slabs(g, x0, x1, z0, z1, dx, dz, y=0.0, mats=MARBLE, gap=.03, wide=(0, 0), up=0):
    """Marble facing: staggered slabs in slightly different tones, the joints between them show a darker layer behind (wide, up = how far it goes past the ends and the top: beside other walls the lit windows would shine through the joints otherwise)."""
    nz = max(1, round((z1 - z0) / dz)); h = (z1 - z0) / nz; nx = max(1, round((x1 - x0) / dx)); w = (x1 - x0) / nx; e = gap / 2
    for j in range(nz):
        b = [x0] + [x0 + (i + (.5 if j % 2 else 0)) * w for i in range(1 - j % 2, nx)] + [x1]
        for i in range(len(b) - 1):
            quad(g, b[i] + (e if i else 0), z0 + j * h + (e if j else 0), b[i + 1] - (e if i < len(b) - 2 else 0), z0 + (j + 1) * h - (e if j < nz - 1 else 0), g.rnd.choice(mats), y)
    if nz > 1 or nx > 1:
        quad(g, x0 - wide[0], z0, x1 + wide[1], z1 + up, 'stone', y + .05)


def ogive(hw, rise, r, n, d=0.0):
    """Pointed arch from the left springing over the top to the right one: arcs of radius r, then straight lines. d = offset outwards."""
    c = hw - r; a = math.atan2(rise, -c) - math.acos(min(1, r / math.hypot(c, rise)))
    R = [(c + (r + d) * math.cos(a * i / n), (r + d) * math.sin(a * i / n)) for i in range(n + 1)] + [(0.0, (r + d + c * math.cos(a)) / math.sin(a))]
    return [(-x, z) for x, z in R] + R[-2::-1]


def door(c, z0, zs, hw, rise, r, n, d=0.0):
    """Outline of an arched opening with its jambs."""
    return [(c - hw - d, z0)] + [(c + x, zs + z) for x, z in ogive(hw, rise, r, n, d)] + [(c + hw + d, z0)]


def strip(g, a, ya, b, yb, m):
    """Skin between two outlines that run from the left foot over the top to the right foot (a outside or in front)."""
    for i in range(len(a) - 1):
        g.face([(a[i][0], ya, a[i][1]), (b[i][0], yb, b[i][1]), (b[i + 1][0], yb, b[i + 1][1]), (a[i + 1][0], ya, a[i + 1][1])], m)


def fill(g, line, y, m, uv=None):
    g.face([(x, y, z) for x, z in line[::-1]], m, uv)


def over(g, tops, x0, x1, zs, z1, m, y=0.0, f=1):
    """Wall above a row of arches: tops = [(centre, outline from springing to springing)]; f = -1 looks the other way."""
    line, prev = [(x0, zs)], x0
    for c, t in tops:
        k = len(t) // 2
        g.face([(x, y, z) for x, z in line + t[:k + 1] + [(c, z1), (prev, z1)]][::f], m); line, prev = t[k:], c
    g.face([(x, y, z) for x, z in line + [(x1, zs), (x1, z1), (prev, z1)]][::f], m)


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


def bar(g, pts, w, y, m):
    """Flat line of width w along points in the plane of the wall."""
    a, b = openoff(pts, w / 2), openoff(pts, -w / 2)
    for i in range(len(pts) - 1):
        g.face([(x, y, z) for x, z in (a[i], a[i + 1], b[i + 1], b[i])], m)


def lozenge(g, x, z, rx, rz, y, m):
    g.face([(x - rx, y, z), (x, y, z - rz), (x + rx, y, z), (x, y, z + rz)], m)


def curl(x, z, r, a0, turn, n, inner=.25):
    """A scroll that starts on its rim at angle a0 (degrees) and winds into the middle."""
    P = [(r * (1 - (1 - inner) * i / n), math.radians(a0 + turn * i / n)) for i in range(n + 1)]
    return [(x + q * math.cos(a), z + q * math.sin(a)) for q, a in P]


# -- the hall ----------------------------------------------------------------------------------------------------------------
def mosaic(g, c, y):
    """Tall window of blue mosaic with an ochre net, and the small panel under it."""
    hw, z0, zs, rise = .885, 1.96, 6.1, 1.1; e = y - .03; net = 'metal'
    fill(g, door(c, z0, zs, hw, rise, .72, 2), y, 'blue')
    for x in (-.80, 0, .80):
        quad(g, c + x - .035, z0 + .05, c + x + .035, zs + (.75 if x == 0 else .10), net, e)
    for x in (-.53, -.27, .27, .53):
        quad(g, c + x - .02, z0 + .05, c + x + .02, zs + .35, 'white', e)
    for k in range(8):
        z = z0 + .22 + k * .55
        quad(g, c - .76, z - .035, c + .76, z + .035, net, e - .02); lozenge(g, c, z, .17, .19, e - .04, net)
        if k % 2:
            lozenge(g, c - .80, z, .09, .17, e - .04, net); lozenge(g, c + .80, z, .09, .17, e - .04, net)
    quad(g, c - hw, .80, c + hw, 1.60, 'blue', y)
    lozenge(g, c, 1.2, .42, .30, e, net); lozenge(g, c, 1.2, .24, .17, e - .03, 'white')
    for s in (-1, 1):
        lozenge(g, c + s * .66, 1.2, .16, .30, e, net)


def bay(g, a, b, c, fine):
    """Wall panel set back a little, with a mosaic window."""
    d, zt = .15, 7.9; hw, zs = .885, 6.1; o = [(a, FOOT), (a, zt), (b, zt), (b, FOOT)]
    strip(g, o, 0, o, d, 'stone')
    over(g, [(c, door(c, zs, zs, hw, 1.1, .72, 2)[1:-1])], a, b, zs, zt, 'wall', d)
    for u0, u1 in ((a, c - hw), (c + hw, b)):
        slabs(g, u0, u1, 0, zs, .6, 1.52 if fine else zs, d, wide=(.25, .25), up=.1)
    quad(g, a, FOOT, b, 0, 'wall2', d); quad(g, c - hw, 0, c + hw, .80, 'wall', d); quad(g, c - hw, 1.60, c + hw, 1.96, 'white', d)
    mosaic(g, c, d)


def end_wall(g, x0, fine):
    """Right half of the east or west wall between the portal (or the mihrab) and the corner tower."""
    for a, b, c in ((8.6, 10.9, 9.75), (12.32, 14.64, 13.48)):
        bay(g, a, b, c, fine)
    for a, b in ((x0, 8.6), (10.9, 12.32), (14.64, JX)):
        slabs(g, a, b, 0, 7.9, 1.0 if fine else 1.8, .66 if fine else 1.13, wide=(.5 * (a == x0), .25 * (b == JX))); quad(g, a, FOOT, b, 0, 'wall2')
    slabs(g, x0, JX, 7.9, Z_TOR, 1.7, .55 if fine else 1.1, mats=('floodlit',), wide=(.5, .25), up=.1)


ARCH = [(-20.87, 1.10), (-15.5, 1.425), (-9.5, 1.425), (-3.56, 1.425), (3.56, 1.425), (9.5, 1.425), (15.5, 1.425), (20.87, 1.10)]
STEPS = ([(.50, 0), (.50, .12), (.32, .12), (.32, .26), (.15, .26), (.15, .40), (0, .40), (0, .95)], ['stone', 'wall', 'stone', 'wall', 'stone', 'wall', 'stone'])
PLAIN = ([(.50, 0), (.27, .20), (0, .42), (0, .95)], ['wall', 'wall2', 'stone'])


def glazing(g, c, hw, line, fine, leaf):
    """Dark glass in a white frame: a net of squares and crosses in the middle, a door below."""
    y, w = .95, .52; zb, zt = 2.75, 7.05; r = g.rnd.random(); e = y - .035
    fill(g, line, y, 'window_lit' if r < .85 else 'glass', [(r * .8, .3)] * len(line))
    for s in (-1, 1):
        quad(g, c + s * w - .03, 0, c + s * w + .03, zt - .25, 'white', e)
        for z in (2.75, 4.60, 6.45) if fine else (2.75,):
            a, b = (c - hw, c - w - .03) if s < 0 else (c + w + .03, c + hw); quad(g, a, z - .025, b, z + .025, 'white', e)
    bar(g, [(c - w, zt - .25), (c, zt + .12), (c + w, zt - .25)], .06, e, 'white')
    n = 7 if fine else 4; h = (zt - .25 - zb) / n
    for k in range(n):
        z = zb + k * h; m = z + h / 2
        quad(g, c - w + .03, z - .025, c + w - .03, z + .025, 'white', e)
        if k % 2 or not fine:
            lozenge(g, c, m, .20, .20, e, 'white'); quad(g, c - w + .03, m - .025, c - .17, m + .025, 'white', e); quad(g, c + .17, m - .025, c + w - .03, m + .025, 'white', e)
        else:
            bar(g, [(c - w + .03, z + .03), (c + w - .03, z + h - .03)], .05, e, 'white'); bar(g, [(c - w + .03, z + h - .03), (c + w - .03, z + .03)], .05, e, 'white')
    if leaf:                                                                 # the doors
        quad(g, c - .03, 0, c + .03, zb, 'white', e); quad(g, c - w + .03, 0, c + w - .03, .32, 'white', e); quad(g, c - w + .03, 1.02, c + w - .03, 1.10, 'white', e)


def long_wall(g, fine):
    """The side of the hall with its eight arches (fine = the side towards the park)."""
    zs, rise, n = 6.5, 1.15, 2; sec, mats = STEPS if fine else PLAIN; edge = [-JY]; quad(g, -JY, FOOT, JY, 0, 'wall2')
    for c, hw in ARCH:
        L = [door(c, 0, zs, hw, rise, .60 * hw, n, d) for d, _ in sec]
        for (_, y), (_, v), a, b, m in zip(sec, sec[1:], L, L[1:], mats):
            strip(g, a, y, b, v, m)
        glazing(g, c, hw, L[-1], fine, c in (9.5, 15.5) or not fine and c == -3.56); edge += [c - hw - .5, c + hw + .5]
    for a, b in zip(edge[::2], (edge + [JY])[1::2]):
        slabs(g, a, b, 0, zs, 1.05, .72 if fine else 1.3, wide=tuple(.25 if abs(v) == JY else 0 if fine else .06 for v in (a, b)), up=.1)
    over(g, [(c, door(c, zs, zs, hw, rise, .60 * hw, n, .5)[1:-1]) for c, hw in ARCH], -JY, JY, zs, Z_TOR, 'floodlit')


CORNICE = [(0, Z_TOR), (.22, Z_TOR + .07), (.22, Z_TOR + .34), (.06, Z_FRZ), (.06, Z_PAR)]
PARAPET = [(.06, Z_PAR), (1.0, Z_PAR), (1.0, 10.45), (1.0, Z_TOP), (.55, Z_TOP), (.55, Z_ROOF)]


def hall(g):
    for y, rot, x0 in ((-WY, 0, PX), (WY, 180, MIH[0][0])):
        for s in (1, -1):
            with g.at(0, y, rot=rot), g.at(sx=s):
                end_wall(g, x0, y < 0)
    for s in (1, -1):
        with g.at(s * WX, 0, rot=90 * s):
            long_wall(g, s > 0)
    back = MIH + [(-x, y) for x, y in MIH[::-1]]
    for low, high in (([(-JX, -WY), (-PX, -WY)], [(-KX, -WY), (-PX, -WY)]), ([(PX, -WY), (JX, -WY)], [(PX, -WY), (KX, -WY)]), ([(WX, -JY), (WX, JY)], [(WX, -KY), (WX, KY)]),
                      ([(JX, WY)] + back + [(-JX, WY)], [(KX, WY)] + back + [(-KX, WY)]), ([(-WX, JY), (-WX, -JY)], [(-WX, KY), (-WX, -KY)])):
        sweep(g, low, CORNICE, ['white', 'white', 'stone', 'wall'])
        sweep(g, high, PARAPET, ['stone', 'led', 'floodlit', 'white', 'wall2'])
        for z in (11.2, 12.15):                                        # joints between the courses
            sweep(g, high, [(1.03, z - .025), (1.03, z + .025)], 'stone')
    g.cap([(WX + .55, -WY - .55), (WX + .55, WY + .55), (7.15, WY + .55), (7.15, 28.0), (3.65, 31.85), (-3.65, 31.85), (-7.15, 28.0), (-7.15, WY + .55), (-WX - .55, WY + .55), (-WX - .55, -WY - .55)], Z_ROOF, 'roof')
    for x in (-13.3, 13.3):
        g.box(x - .10, -22.5, Z_ROOF, x + .10, 24.0, Z_ROOF + .12, 'dark', faces='ewt')
    for (x0, y0), (x1, y1) in zip(back, back[1:]):                           # walls of the mihrab with blind panels
        L = math.dist((x0, y0), (x1, y1)); w = 1.55
        with g.at(x0, y0, rot=math.degrees(math.atan2(y1 - y0, x1 - x0))):
            if L < 3:
                quad(g, 0, FOOT, L, Z_TOR, 'wall'); continue
            c = [L / 2 - w * .72, L / 2 + w * .72]; e = [0] + [v for u in c for v in (u - w / 2, u + w / 2)] + [L]
            for a, b in zip(e[::2], e[1::2]):
                slabs(g, a, b, .6, 7.9, 1.6, 2.4, wide=(.045 * (a == 0), .045 * (b == L)), up=.1)
            quad(g, 0, FOOT, L, .6, 'wall2'); quad(g, 0, 7.9, L, Z_TOR, 'floodlit')
            for u in c:
                a, b = [[(u - q, .6), (u - q, t), (u + q, t), (u + q, .6)] for q, t in ((w / 2, 7.9), (w / 2 - .28, 7.6))]
                g.face([(a[0][0], 0, .6), (a[3][0], 0, .6), (a[3][0], .2, .6), (a[0][0], .2, .6)], 'white'); strip(g, a, 0, a, .10, 'stone'); strip(g, a, .10, b, .10, 'wall'); strip(g, b, .10, b, .20, 'stone'); fill(g, b, .20, 'white')


# -- minarets ----------------------------------------------------------------------------------------------------------------
def lantern(g, r, z0, zi, zs, za, z1, hw):
    """Eight pointed openings round a dark core that glows at night."""
    al = math.asin(hw / r); P = lambda t, k, z: (k * math.cos(t), k * math.sin(t), z)
    for i in range(8):
        t = TAU * (i + .5) / 8; a, b = t - al, t + al; n = t + TAU / 8 - al; m = r * math.cos(al); c, s = math.cos(t) * .26, math.sin(t) * .26
        g.face([P(b, r, z0), P(n, r, z0), P(n, r, z1), P(b, r, z1)], 'wall'); g.face([P(a, r, z0), P(b, r, z0), P(b, r, zi), P(a, r, zi)], 'wall')
        g.face([P(a, r, zs), P(t, m, za), P(t, m, z1), P(a, r, z1)], 'wall'); g.face([P(t, m, za), P(b, r, zs), P(b, r, z1), P(t, m, z1)], 'wall')
        for u, z0_, z1_ in ((a, zi, zs), (b, zs, zi)):                         # jambs
            p, q = P(u, r, z0_), P(u, r, z1_); g.face([p, (p[0] - c, p[1] - s, p[2]), (q[0] - c, q[1] - s, q[2]), q], 'stone')
    g.revolve([(r * .80, z0), (r * .60, z1)], 8, 'crown_dim', a0=math.pi / 8)


def scales(g, prof, n, rows):
    """Gilded dome of rhombic plates; prof = [(radius, z)] from the bottom to the top (radius 0)."""
    Y = [0.0]
    for p, q in zip(prof, prof[1:]):
        Y.append(Y[-1] + math.dist(p, q))

    def at(s):
        for p, q, a, b in zip(prof, prof[1:], Y, Y[1:]):
            if s <= b + 1e-9:
                t = (s - a) / (b - a); return p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t
        return prof[-1]
    lv = [at(Y[-1] * (1 - (1 - j / rows) ** 1.12)) for j in range(rows + 1)]
    V = lambda j, i: (lv[j][0] * math.cos(TAU * (i + .5 * (j % 2)) / n), lv[j][0] * math.sin(TAU * (i + .5 * (j % 2)) / n), lv[j][1])
    shine = set()                                                            # single plates that catch the light, never two side by side
    for i in range(n):
        g.face([V(0, i), V(0, i + 1), V(1, i)], 'gold')
    for j in range(rows - 1):                                                # plate between levels j and j + 2
        for i in range(n):
            k = i + j % 2
            if g.rnd.random() < .45 and not {(j - 1, k % n), (j - 1, (k - 1) % n)} & shine:
                shine.add((j, i))
            g.face([V(j, i), V(j + 1, k), V(j + 2, i), V(j + 1, k - 1)], 'crown' if (j, i) in shine else 'gold')


def corner(g):
    """North-east corner tower and minaret (the others are mirrored)."""
    a0, a1, n = math.pi + math.asin((WY - AY) / AR), TAU + math.acos((WX - AX) / AR), 9
    ring = lambda r, z: [(AX + r * math.cos(a0 + (a1 - a0) * i / n), -AY + r * math.sin(a0 + (a1 - a0) * i / n), z) for i in range(n + 1)]
    g.loft([ring(AR, z) for z in (FOOT, 0, 1.5, 3.2, 5.4, 8.25)], ['wall2', 'wall', 'wall2', 'white', 'wall2'], closed=False)
    g.loft([ring(r, z) for r, z in ((AR, 8.25), (1.93, 8.25), (1.93, 9.0), (2.18, 9.15), (2.18, 9.5), (1.97, 9.72), (1.97, Z_PAR))], ['stone', 'floodlit', 'white', 'white', 'stone', 'wall'], closed=False)
    k = HALF; O = [(AX - k, -AY - OCT), (AX + k, -AY - OCT), (AX + OCT, -AY - k), (AX + OCT, -AY + k), (AX + k, -AY + OCT), (AX - k, -AY + OCT), (AX - OCT, -AY + k), (AX - OCT, -AY - k)]
    out, inner = [(KX, -WY - 1)] + O[:4] + [(WX + 1, -KY)], [(WX + 1, -KY)] + O[4:] + [(KX, -WY - 1)]
    g.face([(x, y, Z_PAR) for x, y in (out + [(WX + .06, -KY)] + [p[:2] for p in ring(1.97, 0)][::-1] + [(KX, -WY - .06)])[::-1]], 'stone')
    for z0, z1, m in ((Z_PAR, 10.45, 'led'), (10.45, 13.15, 'floodlit')):
        g.loft([[(*p, z0) for p in out], [(*p, z1) for p in out]], m, closed=False)
    for z in (11.2, 12.15):
        sweep(g, out, [(.03, z - .025), (.03, z + .025)], 'stone')
    g.loft([[(*p, Z_ROOF) for p in inner], [(*p, 13.15) for p in inner]], 'wall', closed=False); g.cap(out[1:-1] + inner[1:-1], 13.15, 'white')
    with g.at(AX, -AY):
        g.revolve([(1.53, 13.15), (1.53, 16.6), (1.77, 16.87), (1.77, 17.65), (2.30, 18.55), (2.30, 19.05), (1.36, 19.1)], 14, ['wall', 'stone', 'wall', 'wall2', 'floodlit', 'white'])
        lantern(g, 1.36, 19.1, 19.6, 20.9, 21.3, 21.55, .325)
        g.revolve([(1.36, 21.55), (1.80, 22.1), (2.09, 22.75), (2.09, 23.3), (1.64, 23.35)], 14, ['white', 'wall2', 'floodlit', 'white'])
        scales(g, [(1.64, 23.35), (1.67, 23.9), (1.55, 24.55), (1.20, 25.25), (.62, 25.75), (0, 25.95)], 12, 5)


def tall(g):
    """The 47 m minaret at the south-east corner."""
    with g.at(TX, TY):
        g.revolve([(3.05, FOOT), (3.05, -.08), (2.95, .04), (2.72, .04), (2.72, .42), (2.37, .42)], 16, ['base', 'base', 'base', 'white', 'white'])
        g.revolve([(2.37, z) for z in (.42, 1.9, 3.6, 5.6, 8.0, 10.9)], 16, ['wall', 'wall2', 'white', 'wall2', 'wall'])
        g.revolve([(2.37, 10.9), (2.47, 11.15), (2.47, 11.9), (3.14, 12.9), (3.18, 13.5), (3.08, 13.85), (2.2, 13.75)], 16, ['stone', 'wall', 'wall2', 'floodlit', 'white', 'dark'])
        for a, b, m in (((2.2, 13.75), (2.1, 23.5), ('wall2', 'wall')), ((2.06, 26.4), (2.0, 33.0), ('wall2', 'wall'))):
            g.revolve([a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), b], 14, m)
        g.revolve([(2.1, 23.5), (2.23, 23.75), (2.23, 24.4), (2.92, 25.45), (2.92, 26.0), (2.85, 26.5), (2.06, 26.4)], 14, ['stone', 'wall', 'wall2', 'floodlit', 'white', 'dark'])
        g.revolve([(2.0, 33.0), (2.15, 33.25), (2.15, 33.9), (2.92, 35.05), (2.92, 35.7), (2.85, 36.1), (1.77, 36.1)], 14, ['stone', 'wall', 'wall2', 'floodlit', 'white', 'dark'])
        lantern(g, 1.77, 36.1, 36.9, 39.5, 40.1, 40.7, .40)
        g.revolve([(1.77, 40.7), (2.5, 41.9), (2.55, 42.5), (2.45, 43.0), (1.92, 43.05)], 14, ['wall2', 'floodlit', 'white', 'roof'])
        scales(g, [(1.92, 43.05), (1.97, 43.8), (1.80, 44.7), (1.35, 45.5), (.70, 46.05), (0, 46.3)], 12, 5)
        g.revolve([(.07, 46.2), (.07, 46.6), (.24, 46.8), (.07, 47.0), (.02, 47.8)], 5, 'gold')


def link(g):
    """Open two-storey gallery between the corner and the tall minaret: one looks through its arches."""
    a, b = (-24.42, -32.96), (-20.70, -23.07); D = math.dist(a, b) + .6; L, w, t, H = D + 1.2, 2.2, .45, 7.1; C = [D - u for u in (8.42, 5.54, 2.59)]
    with g.at(*a, rot=math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))), g.at(-.6):
        for side in (0, 1):
            with (g.at(L, w, rot=180) if side else g.at()):
                cs = [L - c for c in C][::-1] if side else C; n = 1 if side else 2
                for z0, zs, hw, rise, r, z1, m in ((0, 1.70, .86, .82, .55, 3.45, 'wall'), (3.45, 4.62, .97, .95, .62, H, 'white')):
                    x = [0] + [v for c in cs for v in (c - hw, c + hw)] + [L]; tops = [(c, door(c, zs, zs, hw, rise, r, n)[1:-1]) for c in cs]
                    for p, q in zip(x[::2], x[1::2]):
                        quad(g, p, z0, q, zs, 'wall'); quad(g, q, z0, p, zs, 'stone', t)
                    over(g, tops, 0, L, zs, z1 - (.35 if z0 else 0), m); over(g, tops, 0, L, zs, z1, 'stone', t, -1)
                    for c in cs:
                        o = door(c, z0, zs, hw, rise, r, n); strip(g, o, 0, o, t, 'trim')
                        if z0:                                               # sill and rail
                            g.face([(c - hw, 0, z0), (c + hw, 0, z0), (c + hw, t, z0), (c - hw, t, z0)], 'white'); quad(g, c - hw, z0 + .38, c + hw, z0 + .45, 'white', .10)
                quad(g, 0, FOOT, L, 0, 'base'); quad(g, 0, H - .35, L, H, 'floodlit'); g.face([(0, 0, H), (L, 0, H), (L, t, H), (0, t, H)], 'white')
                for z in (2.75, 3.21, 5.81, 6.27):                           # joints of the slabs
                    quad(g, 0, z, L, z + .04, 'stone', -.03)
        for z, m in ((3.25, 'stone'), (6.10, 'stone')):                      # ceilings, floor and roof
            g.face([(0, t, z), (0, w - t, z), (L, w - t, z), (L, t, z)], m)
        g.cap([(0, t), (L, t), (L, w - t), (0, w - t)], 3.45, 'concrete'); g.cap([(0, t), (L, t), (L, w - t), (0, w - t)], 6.3, 'dark')
        with g.at(L, 0, rot=90):                                             # blank wall between its outer corner and the hall
            quad(g, -2.3, FOOT, w, 0, 'base'); quad(g, -2.3, 0, w, H, 'wall'); quad(g, w, 0, -2.3, H, 'stone', .3); g.face([(-2.3, 0, H), (w, 0, H), (w, .3, H), (-2.3, .3, H)], 'white')
            for z in (.55, 1.01, 1.47, 1.93, 2.39, 2.75, 3.21, 3.67, 4.13, 4.59, 5.05, 5.51, 5.81, 6.27):
                quad(g, -2.3, z, w, z + .04, 'stone', -.03)


# -- domes -------------------------------------------------------------------------------------------------------------------
def pane(g, o, y, lit):
    r = g.rnd.random(); fill(g, o, y, 'window_lit' if g.rnd.random() < lit else 'glass', [(r, .5)] * len(o))


def dome(g):
    k = 10.1 / math.cos(math.pi / 8); O = [(k * math.cos(TAU * (i + .5) / 8), k * math.sin(TAU * (i + .5) / 8)) for i in range(8)]; n = 28
    with g.at(0, DY):
        g.prism(O, Z_ROOF, 16.9, 'white', top='wall2')
        for a, b in zip(O, O[1:] + O[:1]):
            L = math.dist(a, b)
            with g.at(*a, rot=math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))):
                for u in (-2.2, 0, 2.2):
                    pane(g, door(L / 2 + u, 13.7, 15.15, .72, .85, .5, 1), -.03, .5)
        g.revolve([(9.86, 16.9), (9.86, 20.7)], n, 'soffit'); 
        R = [[((r - (e if i % 2 else 0)) * math.cos(TAU * i / 2 / n), (r - (e if i % 2 else 0)) * math.sin(TAU * i / 2 / n), z) for i in range(2 * n)] for r, z, e in ((10.02, 20.5, .16), (10.42, 21.3, 10.42 * (1 - math.cos(math.pi / n))))]; g.loft(R, 'green')
        g.revolve([(10.42, 21.3), (10.42, 21.6), (9.98, 21.62)], n, 'green')
        for i in range(n):                                                   # two rows of white ornament on the drum in place of the inscription
            with g.at(rot=360 * (i + .5) / n + 90):
                y = -9.86 * math.cos(math.pi / n) - .035; h = 9.86 * math.sin(math.pi / n); e = (i * 7) % 3
                quad(g, -h, 18.90, h, 18.99, 'white', y); quad(g, -h, 17.60, h * .8, 17.70, 'white', y); lozenge(g, h * .30, 19.35, .16, .30, y, 'white')
                quad(g, -h * .55, 18.99, -h * .45, 19.75 + .12 * e, 'white', y); lozenge(g, h * (.05 + .2 * e) - .35, 18.02, .26, .20, y, 'white')
        scales(g, [(10.1, 21.6), (10.2, 23.0), (10.18, 24.9), (9.85, 27.05), (8.67, 29.6), (6.8, 31.75), (4.4, 33.55), (2.1, 34.85), (.9, 35.5), (0, 36.0)], 26, 12)
        g.revolve([(.14, 35.7), (.12, 36.3), (.30, 36.55), (.10, 36.95), (.22, 37.15), (.05, 37.6)], 6, 'gold')
        R, S = ([(cx + r * math.cos(t), cz + r * math.sin(t)) for t in [math.radians(a + d * i / 8) for i in range(9)]] for cx, cz, r, a, d in ((0, 38.1, .55, -205, 250), (.15, 38.18, .43, -196, 232)))
        S[0], S[-1] = R[0], R[-1]
        for y, f in ((-.05, 1), (.05, -1)):
            for i in range(8):
                g.face([(p[0], y, p[1]) for p in (R[i], R[i + 1], S[i + 1], S[i])[::f]], 'gold')
    with g.at(0, 27.5):                                                      # the drum and the dome of the mihrab
        n = 14; g.revolve([(3.32, Z_ROOF), (3.32, 14.9), (3.32, 17.15), (3.42, 17.2), (3.30, 17.42)], n, ['wall', 'wall2', 'white', 'white'])
        for a in (22.5, 67.5, 112.5, 157.5):
            with g.at(rot=a + 90):
                o = door(0, 13.6, 15.2, .55, .60, .38, 2); k = len(o) // 2; u = (g.rnd.random(), .5); m = 'window_lit' if g.rnd.random() < .6 else 'glass'
                for q in (o[:k + 1] + [(0, 13.6)], [(0, 13.6)] + o[k:]):     # two halves that follow the round wall
                    g.face([(x, -math.sqrt(3.36 ** 2 - x * x), z) for x, z in q[::-1]], m, [u] * len(q))
        scales(g, [(3.36, 17.4), (3.42, 18.35), (3.30, 19.2), (2.85, 20.15), (2.10, 20.95), (1.25, 21.6), (.55, 22.15), (.18, 22.5), (0, 22.75)], 14, 8)


def nave(g):
    """Four dark cross vaults with glazed sides over the middle aisle."""
    zs, zx, zt, X, D, m = 12.76, 14.4, 16.5, 3.95, 3.025, 4; A = [(math.cos(math.pi * i / m), math.sin(math.pi * i / m)) for i in range(m + 1)]
    for k in range(4):
        for side in range(4):
            a, b, top = (X, D, zx) if side % 2 == 0 else (D, X, 15.9)         # a = distance of the arch from the centre, b = half its width
            with g.at(0, -24.6 + D + 2 * D * k, rot=90 * side):
                o = [(a, -b * c, zs + (top - zs) * s) for c, s in A]; q = [(a * .52, -b * .52 * c, zs + (top - zs) * s + (zt - zs - (top - zs) * s) * .74) for c, s in A]
                for i in range(m):
                    g.face([o[i], o[i + 1], q[i + 1], q[i]], 'dark'); g.face([q[i], q[i + 1], (0, 0, zt)], 'dark')
                if side % 2 == 0:
                    g.face([(a, -b, Z_ROOF), (a, b, Z_ROOF)] + o[::-1], 'window_lit', [(.5, .6)] * (m + 3))
    for s, y in ((-1, -24.6), (1, -.4)):
        g.face([(s * X, y, Z_ROOF), (-s * X, y, Z_ROOF)] + [(-s * X * c, y, zs + (15.9 - zs) * v) for c, v in A], 'wall2')


# -- portal ------------------------------------------------------------------------------------------------------------------
KEEL = [(3.385, 9.05), (3.36, 9.5), (3.28, 10.0), (3.05, 10.55), (2.68, 11.05), (2.15, 11.55), (1.25, 12.25), (0, 13.1)]        # keel arch, right half
COLUMN = [(.0, 1.03), (.09, .87), (.28, .72), (.52, .64), (.76, .72), (.95, .87), (1.015, 1.12), (1.0, 1.35)]                   # (inwards from the arch line, depth): the round column and the roll above it
NICHE = [(2.45, 2.27), (2.40, 3.77), (2.20, 4.42), (1.88, 4.92), (1.32, 5.45), (.66, 5.77), (0, 5.87)]
SCROLLS = [(2.72, 12.78, .40, 100, 300), (1.78, 12.98, .27, 200, -290), (2.98, 11.88, .30, 60, 300), (2.20, 12.27, .28, 20, -300), (1.05, 13.10, .17, 180, -260), (3.17, 11.13, .15, 90, 270), (2.66, 11.42, .20, 100, -280)]


def vine(g, L, put, y):
    """Our own scroll in place of the inscription: two waves that cross, curls and leaves between them. put(s, t) = point of the wall."""
    n = round(L / .95); h = L / n
    for f in (1, -1):
        bar(g, [put(i * h / 3, f * .30 * math.sin(math.pi * i / 3)) for i in range(3 * n + 1)], .05, y, 'white')
    for i in range(n):
        bar(g, [put((i + .5) * h + u, v) for u, v in curl(0, 0, .19, 200 + 180 * (i % 2), 280, 4, .25)], .05, y, 'white')
        for t in (-.36, .36):
            q = [put(i * h + (.17 if i else .2), t), put(i * h, t - .10), put(i * h - (.17 if i else -.02), t), put(i * h, t + .10)]
            g.face([(x, y, z) for x, z in (q if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1])) > 0 else q[::-1])], 'white')


def portal(g):
    D = 1.03; zi = 15.0; frame = ('white', 'white', 'wall')
    with g.at(0, -PY):
        for s in (1, -1):
            with g.at(sx=s):
                slabs(g, 5.05, PX, 0, 1.1, .55, 1.1); quad(g, 5.05, FOOT, PX, 0, 'wall2')                                  # front plane: foot, plain edges, carved band
                slabs(g, 5.05, 5.50, 1.1, 15.2, 1, 1.57, wide=(0, .25), up=.1); slabs(g, 6.67, PX, 1.1, 16.45, 1, 1.55, wide=(.25, 0), up=.05); quad(g, 6.62, 1.1, 6.67, 16.45, 'stone')
                for k in range(9):
                    z0 = 1.1 + k * 14.1 / 9; z1 = z0 + 14.1 / 9; zm, xm, y = (z0 + z1) / 2, 6.06, -.035
                    quad(g, 5.50, z0, 6.62, z1 - .04, 'wall2'); quad(g, 5.50, z1 - .04, 6.62, z1, 'stone')
                    o, i_ = ([(xm - a, zm), (xm, zm - b), (xm + a, zm), (xm, zm + b)] for a, b in ((.38, .52), (.28, .38)))
                    for j in range(4):
                        t = (j + 1) % 4; g.face([(o[j][0], y, o[j][1]), (o[t][0], y, o[t][1]), (i_[t][0], y, i_[t][1]), (i_[j][0], y, i_[j][1])], 'white')
                    for a in (-1, 1):
                        for b in (-1, 1):
                            bar(g, [(xm + a * .50, zm + b * .70), (xm + a * .22, zm + b * .30)], .07, y, 'white')
                g.face([(5.05, 0, zi), (5.05, D, zi), (5.05, D, FOOT), (5.05, 0, FOOT)], 'stone')                          # reveal
                slabs(g, 3.385, 5.05, 0, 1.1, .55, 1.1, D); quad(g, 3.385, FOOT, 5.05, 0, 'wall2', D)                      # inner plane: foot, frame, blue band, spandrel
                slabs(g, 3.385, 3.85, 1.1, 9.05, 1, .8, D, frame, wide=(.25, .25)); slabs(g, 3.41, 3.85, 9.05, 13.35, 1, .86, D, frame, wide=(.25, .25), up=.1)
                quad(g, 3.85, 1.1, 5.05, 13.85, 'blue', D); quad(g, 3.85, 13.85, 5.05, zi, 'blue', D); quad(g, 0, 13.35, 3.85, 13.85, 'white', D)
                g.face([(x, D, z) for x, z in [(3.41, 9.05), (3.41, 13.35), (0, 13.35)] + KEEL[::-1]], 'blue')
                e = D - .035
                for x in (3.93, 4.92):
                    quad(g, x, 1.18, x + .045, 14.92 if x > 4 else 13.93, 'white', e)
                quad(g, 3.975, 1.18, 4.92, 1.225, 'white', e); quad(g, 0, 13.93, 3.975, 13.975, 'white', e); quad(g, 0, 14.875, 4.92, 14.92, 'white', e)
                vine(g, 12.6, lambda s, t: (4.45 + t, 1.35 + s), e)
                for x, z, r, a0, turn in SCROLLS:
                    bar(g, curl(x, z, r, a0, turn, 6), .055, e, 'white')
                bar(g, [(3.28, 10.75), (3.33, 11.7), (3.27, 12.6), (2.85, 13.24)], .05, e, 'white'); bar(g, [(2.40, 13.25), (1.95, 12.62), (1.42, 12.86), (.55, 13.27)], .05, e, 'white')
        quad(g, -3.85, 13.85, 3.85, zi, 'blue', D); vine(g, 9.4, lambda s, t: (-4.7 + s, 14.42 + t), D - .035)
        g.face([(-5.05, 0, zi), (-5.05, D, zi), (5.05, D, zi), (5.05, 0, zi)], 'stone')
        quad(g, -5.05, zi, 5.05, 15.2, 'wall'); u = [-6.62 + 13.24 * i / 10 for i in range(11)]
        for i in range(10):                                                  # veined slabs over the opening
            quad(g, u[i], 15.2, u[i + 1] - .03, 16.45, 'wall2' if i % 2 else 'wall'); quad(g, u[i + 1] - .03, 15.2, u[i + 1], 16.45, 'stone')
        quad(g, -PX, 16.45, PX, 16.50, 'stone'); slabs(g, -PX, PX, 16.50, PZ, 1.6, .43, mats=('floodlit',))
        half = [(3.385 - d, y) for d, y in COLUMN] + NICHE; path = [(-x, y) for x, y in half] + half[-2::-1]; N = len(path)
        lv = [0, 1.0, 2.0, 3.0, 4.0, 5.1, 6.2, 7.3, 8.35]                    # niche: columns, ring, roll of the arch, conch
        for j, (z0, z1) in enumerate(zip(lv, lv[1:])):
            for i in range(N - 1):
                m = ('wall', 'white')[j % 2] if i < 7 or i >= N - 8 else g.rnd.choice(('frame', 'frame', 'trim'))
                g.face([(*path[i], z0), (*path[i + 1], z0), (*path[i + 1], z1), (*path[i], z1)], m)
        sweep(g, path, [(0, 8.35), (.08, 8.35), (.09, 9.0), (0, 9.05)], ['stone', 'white', 'white'])
        arch = [(-x, z) for x, z in KEEL] + KEEL[-2::-1]; rows = [(openoff(arch, d), y) for d, y in COLUMN]
        for (a, ya), (b, yb) in zip(rows, rows[1:]):
            strip(g, a, ya, b, yb, 'trim')
        inner, y0 = rows[-1]; right = inner[len(inner) // 2:][::-1]; w0 = right[0][0]
        P = [(-2.40, y0)] + [(-x, y) for x, y in NICHE] + NICHE[-2::-1] + [(2.40, y0)]
        g.loft([[(x * w / 2.40, y0 + (y - y0) * (w / w0) ** .8, z) for x, y in P] for w, z in right], 'trim', closed=False)
        entrance(g)
    flanks(g)


def entrance(g):
    """Mosaic frame and brown doors at the back of the niche."""
    y, w = 4.95, 1.6; hw, zs, rise, r = 1.10, 4.0, 1.0, .75
    o = door(0, 0, zs, hw, rise, r, 2); p = door(0, 0, zs, hw, rise, r, 2, .20); q = p[1:-1]
    g.box(-w, y, 0, w, 5.6, 6.2, 'blue', faces='ewt')
    strip(g, p, y - .03, o, y - .03, 'roof'); strip(g, o, y - .03, o, y + .35, 'blue')
    for s in (-1, 1):
        quad(g, *((-w, 0, -hw - .2, zs) if s < 0 else (hw + .2, 0, w, zs)), 'blue', y)
    over(g, [(0, q)], -w, w, zs, 6.2, 'blue', y)
    fill(g, o[1:-1], y + .30, 'blue'); quad(g, -hw, 3.86, hw, 4.02, 'white', y + .22); quad(g, -hw, 0, hw, 3.9, 'door', y + .30); quad(g, -.03, 0, .03, 3.86, 'dark', y + .27)
    for s in (-1, 1):
        for a, b in ((.25, 1.35), (1.55, 2.55), (2.75, 3.65)):
            quad(g, s * .55 - .36, a, s * .55 + .36, b, 'soffit', y + .27); quad(g, s * .55 - .29, a + .07, s * .55 + .29, b - .07, 'door', y + .24)
        lozenge(g, s * .12, 1.7, .04, .16, y + .20, 'gold')
        for x, z, k, a, t in ((1.25, 5.12, .20, 60, 300), (.72, 5.45, .13, 200, -280)):
            bar(g, [(s * u, v) for u, v in curl(x, z, k, a, t, 5)], .05, y - .035, 'white')
    for z in (5.62, 6.08):
        quad(g, -w + .08, z - .02, w - .08, z + .02, 'white', y - .035)
    for i in range(9):
        lozenge(g, -1.28 + .32 * i, 5.85, .11, .13, y - .035, 'white')
    for i in range(7):
        lozenge(g, -.78 + .26 * i, 4.22, .10, .14, y + .26, 'roof')


def flanks(g):
    """Sides of the portal with three small windows each, its top and its back."""
    a, b, c0, c1 = -PY, -WY, -28.45, -27.70
    for s in (1, -1):
        with g.at(sx=s), g.at(PX, 0, rot=90):                                # local x = world Y
            quad(g, a, FOOT, b, 0, 'wall2'); slabs(g, a, c0, 0, PLOW, 1.6, 1.4); slabs(g, c1, b, 0, PLOW, 1.3, 1.4); quad(g, b, 0, b + .25, Z_ROOF - .1, 'stone', .05); slabs(g, a, -PB, PLOW, PZ, 1.1, 1.12); z = 0
            for z0, z1 in ((.60, 1.95), (3.40, 4.75), (6.25, 7.60)):
                quad(g, c0, z, c1, z0, 'wall')
                if z:                                                        # the layer behind the joints runs on between the windows
                    quad(g, c0, z, c1, z0, 'stone', .05)
                z = z1; o, i_ = ([(c0 + q, z0), (c0 + q, z1 - q), (c1 - q, z1 - q), (c1 - q, z0)] for q in (0, .08))
                strip(g, o, 0, o, .14, 'stone'); strip(g, o, .14, i_, .14, 'white'); pane(g, i_, .14, .5)
                if z0 < 1:
                    g.face([(c0, 0, z0), (c1, 0, z0), (c1, .14, z0), (c0, .14, z0)], 'white')
            quad(g, c0, z, c1, PLOW, 'wall'); quad(g, c0, z, c1, PLOW, 'stone', .05)
    X = PX - .45; g.cap([(-PX, -PY), (PX, -PY), (X, -PY + .5), (-X, -PY + .5)], PZ, 'white'); g.cap([(-X, -PY + .5), (X, -PY + .5), (X, -PB), (-X, -PB)], PZ, 'roof')
    for s in (1, -1):
        with g.at(sx=s):
            g.cap([(PX, -PY), (PX, -PB), (X, -PB), (X, -PY + .5)], PZ, 'white')
    g.face([(PX, -PB, PLOW), (-PX, -PB, PLOW), (-PX, -PB, PZ), (PX, -PB, PZ)], 'wall'); g.cap([(-PX, -PB), (PX, -PB), (PX, -WY), (-PX, -WY)], PLOW, 'roof')
    g.face([(PX, -WY, Z_ROOF), (-PX, -WY, Z_ROOF), (-PX, -WY, PLOW), (PX, -WY, PLOW)], 'wall')


# -- terrace -----------------------------------------------------------------------------------------------------------------
COPING = [(-.10, FOOT), (-.10, -.84), (-.10, -.80), (-.10, .22), (0, .22), (0, .36), (-.60, .36), (-.60, 0)]


def flight(g, x0, x1, y, n, h, t, splay=(0, 0), sides=0):
    """Steps going down towards -y from the edge at y; sides = first step whose ends stand free."""
    for k in range(n):
        a, b = x0 - splay[0] * t * k, x1 + splay[1] * t * k; c, d = a - splay[0] * t, b + splay[1] * t; v = y - t * k; q = -h * k
        quad(g, a, q - h, b, q - (0 if sides else .035), 'base', v)
        if not sides:
            quad(g, a, q - .035, b, q, 'concrete', v)
        g.face([(c, v - t, q - h), (d, v - t, q - h), (b, v, q - h), (a, v, q - h)], 'concrete')
    if 0 < sides < n:
        for x, f in ((x0, -1), (x1, 1)):
            g.face(([(x, y - t * sides, FOOT)] + [(x, y - t * (k + j), -h * (k + 1)) for k in range(sides, n) for j in (0, 1)] + [(x, y - t * n, FOOT)])[::f], 'base')


def terrace(g):
    A = [(5.0, -36.1), (8.0, -40.1), (11.2, -40.1), (11.2, -36.2), (15.4, -32.8), (25.5, -32.6), (24.95, 8.2)]
    B = [(24.75, 16.9), (24.5, 31.6), (10.2, 31.6), (8.2, 34.2), (-8.2, 34.2), (-10.2, 31.6), (-26.0, 31.6), (-26.0, 16.9)]
    C = [(-25.9, 8.2), (-25.9, -22.3), (-29.3, -31.9), (-27.6, -33.5)]
    D = [(-25.0, -35.7), (-23.9, -36.6), (-22.4, -34.6), (-13.9, -34.6), (-11.9, -36.2), (-11.9, -40.1), (-8.9, -40.1), (-5.8, -36.1)]
    for p in (A, B, C, D):
        sweep(g, p, COPING, ['base', 'red', 'base', 'red', 'base', 'base', 'base']) if p in (A, D) else sweep(g, p, COPING[:1] + COPING[3:], ['base', 'red', 'base', 'base', 'base'])
    notch = lambda x, d: [(x, 8.2), (x - d, 8.2), (x - d, 11.1), (x, 11.1), (x, 14.2), (x - d, 14.2), (x - d, 16.9), (x, 16.9)]
    g.cap([(-5.8, -36.1), (5.0, -36.1), (11.1, -36.2), (15.4, -32.7), (25.4, -32.5)] + notch(24.8, 2.8) + [(24.4, 31.5), (10.2, 31.5), (8.2, 34.1), (-8.2, 34.1), (-10.2, 31.5), (-25.9, 31.5)] + notch(-25.8, -2.4)[::-1]
          + [(-25.8, -22.3), (-29.2, -31.9), (-26.5, -34.5), (-23.9, -36.5), (-22.4, -34.5), (-13.9, -34.5), (-11.9, -36.1)], 0, 'concrete')
    for x, y, xi in ((24.95, 8.2, 22.0), (24.75, 16.9, 22.0), (-26.0, 16.9, -23.4), (-25.9, 8.2, -23.4)):                    # its walls beside the side stairs, with the end of the coping
        s = 1 if x > 0 else -1
        g.face([(u, y, z) for u, z in ((x - .1 * s, FOOT), (x - .1 * s, .22), (x, .22), (x, .36), (x - .6 * s, .36), (x - .6 * s, 0), (xi, 0), (xi, FOOT))][::s if y > 12 else -s], 'base')
    for x0, x1, soil in ((5.35, 11.1, [(5.7, -36.4), (8.2, -39.6), (10.7, -39.6), (10.7, -36.4)]), (-11.8, -6.15, [(-11.4, -36.4), (-11.4, -39.6), (-9.1, -39.6), (-6.6, -36.4)])):
        g.box(x0, -36.4, 0, x1, -35.55, .36, 'base', faces='nsewt'); g.cap(soil, .26, 'ground')                            # planters beside the main stairs
    flight(g, -5.8, 5.0, -36.1, 13, .145, .37, splay=(3.1 / 4, 3 / 4))
    for x0, x1, s, n in ((22.0, 24.9, 1, 15), (-26.0, -23.4, -1, 5)):         # side stairs with a planter between two flights
        for y0, y1 in ((8.2, 11.1), (14.2, 16.9)):
            with g.at(x0 if s > 0 else x1, 0, rot=90 * s):
                flight(g, *((y0, y1) if s > 0 else (-y1, -y0)), 0, n, .157, .32, sides=8)
        g.box(x0, 11.1, FOOT, x1, 14.2, .36, 'base', faces='nsewt'); g.cap([(x0 + .5, 11.6), (x1 - .5, 11.6), (x1 - .5, 13.7), (x0 + .5, 13.7)], .40, 'ground')


def build(hi=False):
    g = Geo(5)
    with g.at(z=FLOOR):
        terrace(g); hall(g); portal(g); tall(g); link(g); nave(g); dome(g)
        for sx in (1, -1):
            for sy in (1, -1):
                with g.at(sx=sx, sy=sy):
                    corner(g)
    return g
