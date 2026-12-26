"""Hotel Kazakhstan (1977): an elliptic 26-storey tower with saw-tooth loggias and a golden crown on a low golden podium.

Plan from OpenStreetMap building parts, made symmetric; levels solved from two photos (see SOURCES.md).
The front (-Y) looks west, to Dostyk avenue. Every loggia is glazed on its south side, as in reality.
"""
import math
from kit import Geo, TAU, offset, ngon

ID = 'hotel_kazakhstan'
META = dict(name_kk='«Қазақстан» қонақүйі', name_ru='Гостиница «Казахстан»', name_en='Hotel Kazakhstan',
            lat=43.2449021, lon=76.9577058, rotation_deg=-85.0, height_m=102.0,
            osm_ids=['relation/19439823'] + [f'way/{i}' for i in (
                1420967947, 1420996586, 1420996587, *range(1420996589, 1420996607), 1420996619, *range(1420996629, 1420996638),
                1453073669, 1453073670, 1453073671, 1453073694, 1453073695, 1453073696, 1453073697, 1453073704, 1453073705, *range(1453073706, 1453073711),
                *range(1453073715, 1453073737), 1453906179, 1453906180, 1453906181)])
COLOURS = {'wall': '#d8ccb4', 'wall2': '#cdbf99', 'floodlit': ('#cdbf99', 0, .75, '#f4ecca', .24), 'trim': '#e9e1c6', 'stone': '#b9ae9c', 'roof': '#5b574f', 'base': '#8d8375',
           'frame': '#587684', 'gold': ('#d19a52', .35, .42, '#ff9a3c', .22), 'crown': ('#e0cc92', .25, .45, '#ff9d33', .62), 'crown_dim': ('#d6c088', .25, .45, '#ff8a22', .26),
           'soffit': '#8f6a35', 'led': ('#fff3d0', 0, .5, '#ffe9b8', 5.0)}
SMOOTH = 30
SHOTS = {
    'front': dict(az=0, el=0, shift=True), 'side': dict(az=90, el=0, shift=True), 'quarter': dict(az=38, el=9), 'night': dict(az=-42, el=4, night=True),
    'close': dict(az=-13, el=-8, target=(0, -8, 78), dist=88, lens=48, size=(960, 760)),
    'photo': dict(az=-13, el=0, target=(-4, 0, 56), dist=138, lens=60, size=(800, 1113), shift=True),
    'south': dict(az=97, el=-20, target=(18, 0, 84), dist=120, lens=95, size=(900, 1100)),
    'drone': dict(az=213, el=9, target=(0, 0, 50), dist=250, lens=70, size=(1200, 1200), sun=-75),
    'crown': dict(az=-52, el=33, target=(0, 0, 94), dist=75, lens=42, size=(1100, 780)),
    'entry': dict(az=-35, el=1, target=(-4, -34, 7), dist=62, lens=38, size=(1200, 700)),
    'teeth': dict(az=20, el=-10, target=(2, -13, 80), dist=52, lens=60, size=(900, 900)),
    'nightclose': dict(az=-32, el=-12, target=(0, -8, 62), dist=110, lens=36, size=(760, 1100), night=True),
}

FLOOR = 3.25
FLOORS = 21                                     # loggia floors: 18 open ones and 3 behind curved balconies
Z_ROOF = 9.0                                    # podium roof
Z_0 = 11.25                                     # floor of the lowest loggia
Z_L = Z_0 + FLOOR * FLOORS                      # 79.5: top slab of the loggias
Z_REST, Z_BAND, Z_TOP = Z_L + 3.6, Z_L + 7.2, Z_L + 10.6   # restaurant sill, parapet band
Z_VALLEY, Z_PETAL, Z_TIP = 97.4, 100.4, 102.0
SET, OUT = 1.9, .35                             # restaurant glass set back, parapet pushed out
SKIRT = -2.0
RIDGES = [-16.65 + 3.7 * i for i in range(10)]
PIER_IN, PIER_OUT, END_IN, SLOT = (18.25, 9.9), (24.8, 7.5), (23.35, 3.3), (21.6, 2.3)
env = lambda x: 15.25 - .0098 * x * x           # curve the ridges stand on
ridge = lambda i: (RIDGES[i], -env(RIDGES[i]))
valley = lambda i: (RIDGES[i] + 1.85, -env(RIDGES[i] + 1.85) + 2.05)


def zigzag(grow=0.0):
    """West side of the plan from the north pier to the south pier, optionally pushed outwards."""
    pts = [(-PIER_IN[0], -PIER_IN[1])]
    for i in range(10):
        pts.append(ridge(i))
        if i < 9:
            pts.append(valley(i))
    pts.append((PIER_IN[0], -PIER_IN[1]))
    return [(x, y - grow) for x, y in pts]


def outline(grow=0.0):
    """Closed plan of the upper bands, counter-clockwise, starting on the west side."""
    w = [(-PIER_OUT[0], -PIER_OUT[1])] + zigzag() + [(PIER_OUT[0], -PIER_OUT[1])]
    s = [(END_IN[0], -END_IN[1]), (SLOT[0], -SLOT[1]), (SLOT[0], SLOT[1]), (END_IN[0], END_IN[1])]
    e = [(PIER_OUT[0], PIER_OUT[1])] + [(x, -y) for x, y in zigzag()][::-1] + [(-PIER_OUT[0], PIER_OUT[1])]
    n = [(-x, y) for x, y in s][::-1]
    p = w + s + e + n
    return offset(p, grow) if grow else p


def lerp(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def loggias(g, hi):
    """West face; the east one is its mirror image."""
    z2 = lambda p, z: (p[0], p[1], z)
    q = lambda a, b, z0, z1, m: g.face([z2(a, z0), z2(b, z0), z2(b, z1), z2(a, z1)], m)
    zz = zigzag()
    # solid flanks of the teeth run through all floors
    for i in range(10):
        a = zz[0] if i == 0 else valley(i - 1)
        q(a, ridge(i), Z_0, Z_L, 'floodlit')
    for f in range(FLOORS):
        z = Z_0 + f * FLOOR
        for i in range(10):
            r, v = ridge(i), (valley(i) if i < 9 else zz[-1])
            nxt = ridge(i + 1) if i < 9 else None
            # glazed flank: blue spandrel, two lights, blue frame; it stands a little behind the slab edge
            a, b = lerp(r, v, .07), v
            q(r, a, z, z + FLOOR, 'trim')
            q(a, b, z, z + .95, 'frame')
            q(a, b, z + 2.95, z + FLOOR, 'frame')
            for t0, t1 in ((0, .06), (.47, .53), (.94, 1)):
                q(lerp(a, b, t0), lerp(a, b, t1), z + .95, z + 2.95, 'frame')
            lit = g.rnd.random() < .42; m = 'window_lit' if lit else 'glass'; rr = g.rnd.random(); h = f / FLOORS
            for t0, t1 in ((.06, .47), (.53, .94)):
                p0, p1 = lerp(a, b, t0), lerp(a, b, t1)
                g.face([z2(p0, z + .95), z2(p1, z + .95), z2(p1, z + 2.95), z2(p0, z + 2.95)], m, [(rr, h)] * 4)
            # triangular floor slab between two ridges
            if nxt:
                e = .16
                r2, n2 = (r[0], r[1] - e), (nxt[0], nxt[1] - e)
                g.face([z2(r2, z + .12), z2(n2, z + .12), z2(v, z + .12)], 'stone')
                g.face([z2(v, z - .12), z2(n2, z - .12), z2(r2, z - .12)], 'base')
                q(r2, n2, z - .12, z + .12, 'trim')
                if g.rnd.random() < (.3 if hi else .14) and f > 2:            # air conditioners on the slabs
                    c = lerp(lerp(r, nxt, .3 + .4 * g.rnd.random()), v, .22)
                    g.box(c[0] - .38, c[1] - .16, z + .12, c[0] + .38, c[1] + .16, z + .68, 'white', faces='nsewt')
    for i in range(10):                                                      # posts on the ridges
        r = ridge(i)
        g.box(r[0] - .09, r[1] - .17, Z_0, r[0] + .09, r[1] + .03, Z_L, 'trim', faces='sew')
    # top slab, blind zigzag storey, glazed restaurant storey
    for a, b in zip(zz, zz[1:]):
        q(a, b, Z_L, Z_REST, 'floodlit')
    for i in range(9):
        r, v, n = ridge(i), valley(i), ridge(i + 1)
        g.face([z2(v, Z_L), z2(n, Z_L), z2(r, Z_L)], 'base')
    inner = [(x, y + SET) for x, y in zz]
    g.loft([[z2(p, Z_REST) for p in zz], [z2(p, Z_REST) for p in inner]], 'stone', closed=False)
    for a, b in zip(inner, inner[1:]):
        rr, lit = g.rnd.random(), g.rnd.random() < .8
        c, d = lerp(a, b, .08), lerp(a, b, .92)
        q(a, c, Z_REST, Z_BAND, 'trim'); q(d, b, Z_REST, Z_BAND, 'trim')
        q(c, d, Z_REST, Z_REST + .25, 'frame')
        g.face([z2(c, Z_REST + .25), z2(d, Z_REST + .25), z2(d, Z_REST + 1.7), z2(c, Z_REST + 1.7)], 'window_lit' if lit else 'glass', [(rr, .9)] * 4)
        q(c, d, Z_REST + 1.7, Z_REST + 1.85, 'trim')
        g.face([z2(c, Z_REST + 1.85), z2(d, Z_REST + 1.85), z2(d, Z_BAND), z2(c, Z_BAND)], 'window_lit' if lit else 'glass', [(rr, .9)] * 4)
    # the three lowest floors stand behind smooth curved balconies
    n = 28
    arc = [(-23.2 + 46.4 * i / n, -16.7 + .0139 * (-23.2 + 46.4 * i / n) ** 2) for i in range(n + 1)]
    back = [(x, y + .28) for x, y in arc]
    for k in range(3):
        z = Z_0 + k * FLOOR
        g.loft([[(*p, z - .3) for p in arc], [(*p, z + 1.05) for p in arc], [(*p, z + 1.05) for p in back], [(*p, z + .1) for p in back]], 'stone', closed=False)
        # floor of the balcony reaches the teeth
        for i in range(n):
            a, b = arc[i], arc[i + 1]
            ya, yb = [-9.0 if abs(x) < 18.2 else -9.9 + (abs(x) - 18.25) * .366 for x in (a[0], b[0])]
            g.face([(a[0], ya, z - .3), (b[0], yb, z - .3), (*b, z - .3), (*a, z - .3)], 'stone')
            g.face([(*back[i], z + .1), (*back[i + 1], z + .1), (b[0], yb, z + .1), (a[0], ya, z + .1)], 'stone')
    # recessed strip of small windows between the podium roof and the balconies
    a, b = (-18.2, -9.6), (18.2, -9.6); k = 24; w = 36.4 / k
    g.facade(a, b, Z_ROOF - .3, Z_0 - .3, [(j * w + .3, (j + 1) * w - .3) for j in range(k)], [(Z_ROOF + .5, Z_0 - .75)], 'dark', .15, .3)


def pier(g, hi):
    """One of the four limestone end blocks: the south-west one, others are mirrored."""
    a, b, c, d = (PIER_IN[0], -PIER_IN[1]), (PIER_OUT[0], -PIER_OUT[1]), (END_IN[0], -END_IN[1]), (SLOT[0], -SLOT[1])
    rows = [(Z_0 + f * FLOOR + 1.2, Z_0 + f * FLOOR + 2.35) for f in range(FLOORS)] + [(Z_0 - 6.3, Z_0 - 5.0)]
    g.facade(a, b, SKIRT, Z_REST - .25, [(1.75, 3.05), (3.85, 5.15)], rows, 'wall', .3, .4, 'stone', Z_0, Z_L)
    q = lambda p, r, z0, z1, m: g.face([(*p, z0), (*r, z0), (*r, z1), (*p, z1)], m)
    # end face, rounded into the slot
    mid = lerp(c, d, .45)
    q(b, c, SKIRT, Z_REST - .25, 'wall'); q(c, mid, SKIRT, Z_REST - .25, 'wall'); q(mid, d, SKIRT, Z_REST - .25, 'wall')
    g.face([(*p, Z_REST - .25) for p in (a, b, c, mid, d, (SLOT[0], 0), (PIER_IN[0], 0))], 'stone')
    # restaurant storey, set back on a ledge
    i0, i1, i2, i3 = (17.6, -8.0), (22.6, -6.2), (21.7, -3.3), (21.0, -2.3)
    for p, r, k in ((i0, i1, 3), (i1, i2, 2), (i2, i3, 1)):
        g.facade(p, r, Z_REST - .25, Z_BAND, [(math.dist(p, r) * (j + .08) / k, math.dist(p, r) * (j + .92) / k) for j in range(k)], [(Z_REST + .2, Z_REST + 1.7), (Z_REST + 1.85, Z_BAND + .2)], 'trim', .08, .8, 'soffit', Z_0, Z_TOP)


def slot(g):
    """Narrow end: dark windows and golden panels in the recess, a round pilaster in front."""
    x = SLOT[0]
    for s in (-1, 1):
        y0, y1 = sorted((s * 1.35, s * SLOT[1]))
        for f in range(-3, FLOORS + 1):
            z = Z_0 + f * FLOOR
            t = min(z + FLOOR, Z_REST - .25)
            if t <= z + 1:
                continue
            g.face([(x - .25, y0, z + 1.5), (x - .25, y1, z + 1.5), (x - .25, y1, t), (x - .25, y0, t)], 'window_lit' if g.rnd.random() < .5 else 'glass', [(g.rnd.random(), f / FLOORS)] * 4)
            g.box(x - .25, y0, z, x + .12, y1, z + 1.5, 'gold', faces='et')
            g.face([(x + .12, (y0 + y1) / 2 - .3, z + .75), (x + .17, (y0 + y1) / 2, z + .4), (x + .12, (y0 + y1) / 2 + .3, z + .75), (x + .17, (y0 + y1) / 2, z + 1.1)], 'trim')
        g.face([(x - .25, y0, Z_REST - .25), (x - .25, y1, Z_REST - .25), (x - .25, y1, Z_BAND), (x - .25, y0, Z_BAND)], 'window_lit', [(g.rnd.random(), .9)] * 4)
    n = 14
    R = lambda r, z: [(x + .45 + r * math.cos(TAU * i / n), r * math.sin(TAU * i / n), z) for i in range(n)]
    g.loft([R(1.5, SKIRT), R(1.5, Z_TOP + 2.45), R(1.25, Z_TOP + 2.6)], 'wall', None, 'stone')


def band(g, hi):
    """Heavy parapet over the restaurant: it follows the teeth and sails out over the piers."""
    o, soff = outline(OUT), outline(-2.0)
    R = lambda p, z: [(*q, z) for q in p]
    g.loft([R(soff, Z_BAND + .3), R(o, Z_BAND)], 'soffit')
    g.loft([R(o, Z_BAND), R(o, Z_TOP - .12), R(offset(o, .06), Z_TOP - .12), R(offset(o, .06), Z_TOP), R(offset(o, -.35), Z_TOP)], ['floodlit', 'led', 'led', 'trim'])
    inner = offset(o, -.35)
    g.loft([R(inner, Z_TOP), R(inner, Z_TOP - .9)], 'wall2')
    # terrace floor under the crown
    g.face(R(inner, Z_TOP - .9), 'roof')
    # light line under the restaurant windows
    for s in (1, -1):
        zz = [(x, y * s) for x, y in zigzag(.05)]
        for a, b in zip(zz, zz[1:]):
            q = [(*a, Z_REST - .02), (*b, Z_REST - .02), (*b, Z_REST + .10), (*a, Z_REST + .10)]
            g.face(q if s > 0 else q[::-1], 'led')


def crown(g, hi):
    """24 folded petals of vertical tubes, a mast on every ridge, narrow dark strips with white rings between them."""
    N, a, b = 24, 19.1, 10.95
    M = 2400
    P = [(a * math.cos(TAU * i / M), b * math.sin(TAU * i / M)) for i in range(M + 1)]
    S = [0.0]
    for p, q in zip(P, P[1:]):
        S.append(S[-1] + math.dist(p, q))

    def at(s):
        s, lo, up = s % S[-1], 0, M
        while up - lo > 1:
            m = (lo + up) // 2
            lo, up = (m, up) if S[m] <= s else (lo, m)
        return lerp(P[lo], P[up], (s - S[lo]) / (S[up] - S[lo]))

    step = S[-1] / N; half = step * .5 - .30; slats = 7 if hi else 6; z0 = Z_TOP - .9; roof = Z_TOP + 3.2
    for k in range(N):
        c = (k + .5) * step
        o = at(c); t0, t1 = at(c - .01), at(c + .01); tx, ty = t1[0] - t0[0], t1[1] - t0[1]; L = math.hypot(tx, ty); nx, ny = ty / L, -tx / L
        tip = (o[0] + nx * 1.15, o[1] + ny * 1.15)
        for s in (-1, 1):
            base = at(c + s * half)
            for j in range(slats):
                u0, u1 = j / slats, (j + 1) / slats                        # 0 = valley edge, 1 = ridge
                zt = Z_VALLEY + (Z_PETAL - Z_VALLEY) * ((j + .5) / (slats - .5)) ** 1.9
                p0, p1 = lerp(base, tip, u0), lerp(base, tip, u1); m = lerp(p0, p1, .5); m = (m[0] + nx * .15, m[1] + ny * .15)
                for q, slot_ in (([(*p0, z0), (*m, z0), (*m, zt), (*p0, zt)], 'crown'), ([(*m, z0), (*p1, z0), (*p1, zt), (*m, zt)], 'crown_dim')):
                    g.face(q if s < 0 else q[::-1], slot_)
        # strip between petals
        e0, e1 = at(c + half - .02), at(c + step - half + .02)
        g.face([(*e0, z0), (*e1, z0), (*e1, Z_VALLEY + .05), (*e0, Z_VALLEY + .05)], 'dark')
        L = math.dist(e0, e1); tx, ty = (e1[0] - e0[0]) / L, (e1[1] - e0[1]) / L; m = lerp(e0, e1, .5); m = (m[0] + ty * .06, m[1] - tx * .06)
        rings, r = (13 if hi else 9), .21
        for j in range(rings):
            zc = z0 + .7 + (Z_VALLEY - z0 - 1.0) * j / (rings - 1); n = 8 if hi else 6
            D = lambda rr: [(m[0] + tx * rr * math.cos(TAU * i / n), m[1] + ty * rr * math.cos(TAU * i / n), zc + rr * math.sin(TAU * i / n)) for i in range(n)]
            if hi:
                g.loft([D(r + .03), D(r - .07)], 'white')
            else:
                g.face(D(r), 'white')
        # mast with a small tulip lantern
        x, y = tip
        g.box(x - .10, y - .10, z0, x + .10, y + .10, Z_TIP - .95, 'crown', faces='nsew')
        g.loft([[(x + r * math.cos(TAU * i / 6), y + r * math.sin(TAU * i / 6), z) for i in range(6)] for r, z in ((.09, Z_TIP - 1.15), (.26, Z_TIP - .9), (.30, Z_TIP - .35), (.16, Z_TIP - .3), (.04, Z_TIP))], ['crown', 'crown_dim', 'crown', 'crown'])
    # flat roof inside, low boxes on it
    E = lambda z: [(*at(i * S[-1] / 48), z) for i in range(48)]
    g.face(E(roof), 'roof')
    g.loft([E(Z_TOP - .9), E(roof)], 'dark')
    for x, y, w, d in ((-8, 0, 7, 4), (1, -1, 7, 5), (9, 1, 6, 3.6)):
        g.cbox(x - w / 2, y - d / 2, roof, x + w / 2, y + d / 2, roof + .8, 'base', .1, bottom=False)


def drum(g, x, y, r, h, n=16):
    """Golden rooflight on the podium."""
    R = lambda k, z: [(x + k * math.cos(TAU * i / n), y + k * math.sin(TAU * i / n), z) for i in range(n)]
    g.loft([R(r * .93, Z_ROOF), R(r, Z_ROOF + .5), R(r, Z_ROOF + h), R(r * .86, Z_ROOF + h), R(r * .86, Z_ROOF + h - .25)], ['gold', 'gold', 'trim', 'gold'], None, 'glass')


def podium(g, hi):
    c = lambda pts: [(x + 23.65, y - .1) for x, y in pts]
    # main roof slab with its golden fascia (outline from OSM, tower cut out where the slab ends at its north side)
    roof = c([(-42.86, -34.6), (-7.0, -35.2), (12.33, -34.81), (32.19, -34.35), (28.87, -4.46), (28.84, 7.09), (31.6, 33.8), (-58.3, 34.0), (-58.25, 28.87), (-41.9, 19.9), (-41.95, 9.2), (-42.2, -9.9)])
    z = lambda p, h: [(*q, h) for q in p]
    f0, f1 = 7.1, 9.55
    # fascia: three rows of golden scales in the real one, here three shallow folds
    o = roof; h = (f1 - f0) / 3
    folds = [z(offset(o, e), f0 + h * (k + t)) for k in range(3) for t, e in ((.08, 0), (.55, .16))] + [z(o, f1)]
    g.loft([z(offset(o, -.7), f0), z(offset(o, -.02), f0)] + folds + [z(offset(o, -.35), f1), z(offset(o, -.35), Z_ROOF)], ['soffit'] + ['gold'] * 7 + ['trim', 'gold'])
    g.face(z(offset(o, -.35), Z_ROOF), 'roof')
    # soffit and walls below, set back
    g.face(z(offset(o, -.7), f0)[::-1], 'soffit')
    wall = offset(o, -3.2); n = len(wall)
    for i in range(n):
        a, b = wall[i], wall[(i + 1) % n]; L = math.dist(a, b)
        if L < 1:
            continue
        south = min(a[0], b[0]) > 45
        west = max(a[1], b[1]) < -28
        k = max(1, round(L / 3.4)); w = L / k
        if south or west:                                                    # glazed fronts
            g.facade(a, b, SKIRT, f0, [(j * w + .14, (j + 1) * w - .14) for j in range(k)], [(.5, 3.3), (3.9, 6.8)], 'frame', .1, .85)
        else:
            g.facade(a, b, SKIRT, f0, [(j * w + .9, (j + 1) * w - .9) for j in range(k)], [(4.2, 6.2)], 'stone', .3, .5, 'base')
    # terrace floor between the two storeys and its stone parapet on the south and west
    t0, t1 = 3.35, 3.8
    for a, b in ((wall[2], wall[3]), (wall[3], wall[4]), (wall[4], wall[5]), (wall[5], wall[6]), (wall[11], wall[0])):
        L = math.dist(a, b); dx, dy = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nx, ny = dy, -dx
        P = lambda u, e, h: (a[0] + dx * u + nx * e, a[1] + dy * u + ny * e, h)
        g.loft([[P(0, 0, t0), P(L, 0, t0)], [P(0, 2.6, t0), P(L, 2.6, t0)], [P(0, 2.6, t1 + .9), P(L, 2.6, t1 + .9)], [P(0, 2.35, t1 + .9), P(L, 2.35, t1 + .9)], [P(0, 2.35, t1), P(L, 2.35, t1)], [P(0, 0, t1), P(L, 0, t1)]], 'stone', closed=False)
        k = max(1, round(L / 7))
        for j in range(k + 1):
            x, y, _ = P(min(L - .4, max(.4, L * j / k)), 2.0, 0)
            g.box(x - .3, y - .3, SKIRT, x + .3, y + .3, f0, 'trim', faces='nsew')
    # west entrance: the scalloped golden canopy on columns, curved glass wall behind it
    fins = [(x + 23.65, y - .1) for x, y in ((-41.2, -41.6), (-35.3, -42.9), (-29.7, -43.6), (-24.0, -43.65), (-17.9, -43.1), (-12.3, -42.3), (-6.5, -40.9))]
    cz0, cz1 = 7.0, 10.9
    line = []
    for a, b in zip(fins, fins[1:]):
        L = math.dist(a, b); dx, dy = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nx, ny = -dy, dx     # inwards (towards +y)
        m = 9
        for j in range(m):
            t = j / m; dep = 2.7 * (1 - abs(2 * t - 1) ** 5)
            line.append((a[0] + (b[0] - a[0]) * t + nx * dep, a[1] + (b[1] - a[1]) * t + ny * dep))
    line.append(fins[-1])
    g.loft([[(*p, cz0) for p in line], [(p[0], p[1] - .35, cz1) for p in line]], 'gold', closed=False)
    g.loft([[(p[0], p[1] - .35, cz1) for p in line], [(p[0], p[1] - .45, cz1 + .14) for p in line], [(p[0], p[1] + .1, cz1 + .14) for p in line], [(p[0], p[1] + .1, Z_ROOF) for p in line]], ['led', 'gold', 'gold'], closed=False)
    back = -34.6
    g.face([(line[0][0], back, Z_ROOF)][::-1] + [(*p, Z_ROOF) for p in line] + [(line[-1][0], back, Z_ROOF)], 'roof')
    g.face(([(line[0][0], back, cz0)] + [(*p, cz0) for p in line] + [(line[-1][0], back, cz0)])[::-1], 'soffit')
    for x, s in ((line[0][0], -1), (line[-1][0], 1)):
        y = line[0][1] if s < 0 else line[-1][1]
        q = [(x, y, cz0), (x, back, cz0), (x, back, cz1), (x, y - .35, cz1)]
        g.face(q if s > 0 else q[::-1], 'gold')
    for a in fins[1:-1]:                                                     # flat concrete columns
        x, y = a[0], a[1] + 5.2
        g.cbox(x - .38, y - .6, SKIRT, x + .38, y + .6, cz0, 'stone', .08, bottom=False)
    ax = [(x + 23.65, y - .1) for x, y in ((-39.37, -33.3), (-36.18, -34.6), (-29.62, -35.6), (-22.24, -35.8), (-13.8, -35.4), (-7.5, -34.2))]
    for a, b in zip(ax, ax[1:]):
        L = math.dist(a, b); k = max(1, round(L / 2.2)); w = L / k
        g.facade(a, b, SKIRT, cz0, [(j * w + .1, (j + 1) * w - .1) for j in range(k)], [(.2, 3.1), (3.4, 6.7)], 'frame', .08, .95)
    # steps in front
    for k in range(4):
        g.box(-17.2 - k * .45, fins[2][1] - 1.5 - k * .45, SKIRT, 17.0 + k * .45, -35.2, .62 - k * .155, 'stone', faces='sewt')
    # rooflights: the golden sun on the south side and six small drums
    (sx, sy), r = SUN, 6.2
    drum(g, sx, sy, r, 1.7, 24)
    for i in range(12):
        a = TAU * i / 12; w = .16
        ca, sa = math.cos(a), math.sin(a)
        P = lambda rr, s, h: (sx + ca * rr - sa * s, sy + sa * rr + ca * s, h)
        pr = [(1.2, 1.9), (r + 1.9, 3.6), (r + 1.9, .9), (r, .3)]
        for s in (-1, 1):
            q = [P(rr, s * w, Z_ROOF + h) for rr, h in pr]
            g.face(q[::-1] if s > 0 else q, 'gold')
        g.face([P(1.2, -w, Z_ROOF + 1.9), P(r + 1.9, -w, Z_ROOF + 3.6), P(r + 1.9, w, Z_ROOF + 3.6), P(1.2, w, Z_ROOF + 1.9)][::-1], 'trim')
        g.face([P(r + 1.9, -w, Z_ROOF + 3.6), P(r + 1.9, -w, Z_ROOF + .9), P(r + 1.9, w, Z_ROOF + .9), P(r + 1.9, w, Z_ROOF + 3.6)][::-1], 'trim')
        a2 = a + TAU / 24; b0, b1 = a2 - TAU / 60, a2 + TAU / 60
        g.face([(sx + 1.3 * math.cos(a2), sy + 1.3 * math.sin(a2), Z_ROOF + 2.05), (sx + r * math.cos(b0), sy + r * math.sin(b0), Z_ROOF + 1.95), (sx + r * math.cos(b1), sy + r * math.sin(b1), Z_ROOF + 1.95)], 'red')
    for x, y in DRUMS:
        drum(g, x, y, 2.7, 2.1, 14)


# rooflights in the model's axes (centres of OSM ways 1453073710 and 1453073706-9, 1453073734-6)
SUN = None
DRUMS = []


def place():
    global SUN
    th = math.radians(-META['rotation_deg']); c, s = math.cos(th), math.sin(th)
    f = lambda x, y: (round((x + 1.96) * c - (y - 23.57) * s, 2), round((x + 1.96) * s + (y - 23.57) * c, 2))
    SUN = f(1.0, -11.6)
    DRUMS[:] = [f(*p) for p in ((21.15, 1.25), (30.4, -12.9), (-27.45, -18.6), (-22.2, -4.3), (21.6, 29.6), (-33.0, 34.85), (27.7, 18.1))]


def build(hi=False):
    place()
    g = Geo(26)
    for s in (1, -1):
        with g.at(sy=s):
            loggias(g, hi)
    for sx in (1, -1):
        with g.at(sx=sx):
            slot(g)
            for sy in (1, -1):
                with g.at(sy=sy):
                    pier(g, hi)
    band(g, hi)
    crown(g, hi)
    podium(g, hi)
    return g
