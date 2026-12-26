"""Almaty TV tower on Kok-Tobe: a stepped sixteen-sided steel shaft in aluminium cladding, two decks, a red and white mast.

Levels are the ones printed on the lighting drawing АЛ.2696.КМ (see SOURCES.md); deck profiles are measured on photos.
The cladding between 44 m and 161 m is a real LED facade: slot `led`, UV = (angle 0..1, height 0..1). Above it the
shaft is lit by floodlights at night: slot `floodlit`, same UV over 161..253 m.
"""
import math
from kit import Geo, TAU, ngon, offset

ID = 'koktobe_tower'
META = dict(name_kk='Көктөбе телемұнарасы', name_ru='Телебашня Кок-Тобе', name_en='Kok-Tobe TV Tower',
            lat=43.2287058, lon=76.9763148, rotation_deg=0.0, height_m=371.5,
            osm_ids=['relation/7717096', 'way/539144120', 'way/539144118'] + [f'way/{i}' for i in (*range(1369180473, 1369180491), *range(1462264276, 1462264280))])
COLOURS = {'wall': '#cfcaba', 'roof': '#8a4038', 'base': '#8f897c', 'dark': '#4a3b36', 'red': '#c4472c'}

SHOTS = {
    'front': dict(az=0, el=0, shift=True), 'side': dict(az=90, el=0, shift=True),
    'decks': dict(az=-90, el=0, target=(0, 0, 212), dist=420, lens=150, size=(640, 1240), shift=True),
    'below': dict(az=-70, el=-38, target=(0, 0, 205), dist=300, lens=62, size=(760, 1020)),
    'base': dict(az=-90, el=3, target=(0, 0, 22), dist=230, lens=75, size=(1040, 760)),
    'close': dict(az=-60, el=2, target=(0, 0, 178), dist=75, lens=50, size=(1000, 760)),
    'foot': dict(az=-50, el=8, target=(0, 0, 10), dist=110, lens=45, size=(1100, 700)),
    'nightclose': dict(az=-60, el=-4, target=(0, 0, 200), dist=190, lens=50, size=(760, 1020), night=True),
}
SMOOTH = 15                      # facets of the sixteen-sided plan stay flat
N = 16
SKIRT = -6.0                     # the site slopes: walls go down under the ground
R_FOOT, R_BASE, R_LOW, R_UP = 9.4, 9.1, 6.6, 4.85
L_BASE, L_CANOPY, L_R1, L_R2 = 39.067, 43.988, 126.620, 161.336
L_DECK1, L_DECK1_FLOOR, L_DECK1_TOP = 173.530, 178.180, 181.080
L_R3, L_R4, L_DECK2 = 214.656, 230.670, 253.000
L_M1, L_M2, L_M3, L_TOP, TIP = 286.770, 315.1, 345.5, 367.0, 371.5
A0 = TAU / N / 2                 # a facet looks at each compass point


def ang(i):
    return A0 + TAU * i / N


def p(r, a, z):
    return (r * math.cos(a), r * math.sin(a), z)


def facet(i, r, t, z):
    """Point on facet i, t = 0..1 between its corners."""
    a, b = p(r, ang(i), z), p(r, ang(i + 1), z)
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def shaft(g, z0, z1, r0, r1, mat='wall', step=None, z_uv=(0, 1), groove=.05):
    """Panels with a dark V groove on every corner; `step` cuts the panels into storeys (hi version)."""
    n = max(1, round((z1 - z0) / step)) if step else 1
    gap = .10 if step else 0
    for k in range(n):
        a, b = z0 + (z1 - z0) * k / n, z0 + (z1 - z0) * (k + 1) / n
        ra, rb = r0 + (r1 - r0) * k / n, r0 + (r1 - r0) * (k + 1) / n
        c = b - (gap if k < n - 1 else 0)
        for i in range(N):
            va, vb = [(z - z_uv[0]) / (z_uv[1] - z_uv[0]) for z in (a, c)]
            u0, u1 = (i + .5) / N, (i + 1.5) / N
            g.face([facet(i, ra, groove, a), facet(i, ra, 1 - groove, a), facet(i, rb, 1 - groove, c), facet(i, rb, groove, c)], mat,
                   [(u0, va), (u1, va), (u1, vb), (u0, vb)] if mat in ('led', 'floodlit') else None)
            if gap and k < n - 1:
                g.face([facet(i, rb, groove, c), facet(i, rb, 1 - groove, c), facet(i, rb, 1 - groove, b), facet(i, rb, groove, b)], 'dark')
            ga, gb = p(ra - .32, ang(i + 1), a), p(rb - .32, ang(i + 1), b)
            g.face([facet(i, ra, 1 - groove, a), ga, gb, facet(i, rb, 1 - groove, b)], 'dark')
            g.face([ga, facet(i + 1, ra, groove, a), facet(i + 1, rb, groove, b), gb], 'dark')


def ring_poly(r, z):
    return [p(r, ang(i), z) for i in range(N)]


def glazed(g, z0, z1, r, lit=.55, panes=2):
    """Strip of windows round the shaft."""
    for i in range(N):
        g.face([facet(i, r, 0, z0), facet(i, r, 1, z0), facet(i, r, 1, z0 + .35), facet(i, r, 0, z0 + .35)], 'dark')
        g.face([facet(i, r, 0, z1 - .35), facet(i, r, 1, z1 - .35), facet(i, r, 1, z1), facet(i, r, 0, z1)], 'dark')
        for k in range(panes):
            t0, t1 = k / panes, (k + 1) / panes
            m = .07
            g.pane([facet(i, r, t0 + m, z0 + .35), facet(i, r, t1 - m, z0 + .35), facet(i, r, t1 - m, z1 - .35), facet(i, r, t0 + m, z1 - .35)], lit, z0 / TIP)
            for a, b in ((t0, t0 + m), (t1 - m, t1)):
                g.face([facet(i, r, a, z0 + .35), facet(i, r, b, z0 + .35), facet(i, r, b, z1 - .35), facet(i, r, a, z1 - .35)], 'dark')


def platform(g, z, r_in, r_out, thick=.35, rail=1.15, braces=0.0, lights=8, posts=N, lamp='floodlight', top='dark'):
    """Service gallery: plate, railing, brackets under it, floodlights on it."""
    R = lambda r, h: ring_poly(r, h)
    g.loft([R(r_in, z - thick), R(r_out, z - thick), R(r_out, z), R(r_in, z)], ['dark', 'dark', top])
    if rail:
        for h in (rail, rail * .5):
            rr = [p(r_out - .08, ang(i), z + h) for i in range(N)]
            for i in range(N):
                g.beam(rr[i], rr[(i + 1) % N], .09, .09, 'dark')
        for i in range(posts):
            a = ang(i)
            g.beam(p(r_out - .08, a, z), p(r_out - .08, a, z + rail), .10, .10, 'dark')
    if braces:
        for i in range(N):
            a = ang(i); w = .09 / r_out
            for s in (1, -1):
                q = [p(r_in, a + s * w, z - thick), p(r_out - .2, a + s * w, z - thick), p(r_in, a + s * w, z - thick - braces)]
                g.face(q if s < 0 else q[::-1], 'dark')
            g.face([p(r_in, a - w, z - thick - braces), p(r_out - .2, a - w, z - thick), p(r_out - .2, a + w, z - thick), p(r_in, a + w, z - thick - braces)][::-1], 'dark')
    for i in range(lights):
        a = TAU * (i + .5) / lights
        c = p(r_out - .75, a, z)
        with g.at(*c, rot=math.degrees(a)):
            g.box(-.35, -.45, .15, .35, .45, .75, 'dark', top=lamp, faces='nsewt')


def lattice(g, z0, z1, r0, r1, xs=2, t=.22):
    """Dark glazed band with crossed trusses in front."""
    for i in range(N):
        g.pane([facet(i, r0 - .35, 0, z0), facet(i, r0 - .35, 1, z0), facet(i, r1 - .35, 1, z1), facet(i, r1 - .35, 0, z1)], .5, z0 / TIP)
        n = (math.cos(ang(i + .5)), math.sin(ang(i + .5)))
        def strip(a, b, w):
            """Flat bar lying on the facet, 0.2 m proud of the glass."""
            d = [b[k] - a[k] for k in range(3)]; L = math.sqrt(sum(x * x for x in d)); d = [x / L for x in d]
            s = (n[1] * d[2], -n[0] * d[2], n[0] * d[1] - n[1] * d[0])
            q = [tuple(a[k] - s[k] * w for k in range(3)), tuple(a[k] + s[k] * w for k in range(3)), tuple(b[k] + s[k] * w for k in range(3)), tuple(b[k] - s[k] * w for k in range(3))]
            v = [q[1][k] - q[0][k] for k in range(3)], [q[3][k] - q[0][k] for k in range(3)]
            c = v[0][0] * v[1][1] * 0 + (v[0][1] * v[1][2] - v[0][2] * v[1][1]) * n[0] + (v[0][2] * v[1][0] - v[0][0] * v[1][2]) * n[1]
            g.face(q if c > 0 else q[::-1], 'roof')
        for k in range(xs):
            a, b = k / xs, (k + 1) / xs
            e = -.06
            strip(facet(i, r0 + e, a, z0), facet(i, r1 + e, b, z1), t)
            strip(facet(i, r0 + e + .03, b, z0), facet(i, r1 + e + .03, a, z1), t)
            strip(facet(i, r0 + e + .05, a, z0), facet(i, r1 + e + .05, a, z1), t * .7)


def dish(g, r, a, z, d=1.6, up=0.05):
    """Microwave dish looking outwards."""
    c = p(r, a, z)
    with g.at(*c, rot=math.degrees(a)):
        n = 10
        R = lambda k, x: [(x, k * math.cos(TAU * j / n), k * math.sin(TAU * j / n)) for j in range(n)]
        g.loft([R(d * .18, 0), R(d * .5, .38), R(d * .5, .55)], 'white', 'white', 'white')
        g.box(-.8, -.08, -.08, 0, .08, .08, 'dark', faces='nstb')


def footing(g, hi):
    """The three-storey building under the shaft (footprint from OpenStreetMap, heights from the drawing)."""
    dx, dy = -.39, .47
    m = lambda pts: [(x + dx, y + dy) for x, y in pts]
    south = m([(-22.35, -35.0), (22.95, -35.4), (22.99, -20.35), (23.02, -14.32), (27.85, -14.36), (27.67, 11.14), (23.14, 11.17), (23.24, 32.5), (-22.36, 32.8), (-22.36, 11.89), (-26.85, 11.82), (-27.17, -13.46), (-22.35, -13.39)])
    body = south
    # ground floor: glazed, set back under the solid band of the first floor
    g.prism(offset(body, .15), SKIRT, 0.35, 'base', 'base')
    n = len(body)
    inner = offset(body, -1.1)
    for i in range(n):
        a, b = inner[i], inner[(i + 1) % n]; L = math.dist(a, b)
        k = max(1, round(L / 3.0)); w = L / k
        g.facade(a, b, .35, 4.05, [(j * w + .28, (j + 1) * w - .28) for j in range(k)], [(.75, 3.75)], 'wall', .3, .35, 'dark')
        # upper strip of narrow windows
        a2, b2 = body[i], body[(i + 1) % n]; L = math.dist(a2, b2)
        k = max(1, round(L / 1.5)); w = L / k
        g.facade(a2, b2, 6.86, 9.1, [(j * w + .32, (j + 1) * w - .32) for j in range(k)], [(7.15, 8.75)], 'wall', .28, .3, 'dark')
    lo, up = offset(body, -.5), offset(body, .55)
    g.loft([[(*q, 4.05) for q in inner], [(*q, 4.05) for q in lo], [(*q, 6.55) for q in up], [(*q, 6.86) for q in up], [(*q, 6.86) for q in body]], ['dark', 'wall', 'wall', 'base'])
    # sloping buttresses on the corners of the wings
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        x, y = 22.6 * sx + dx, (33.6 if sy > 0 else -34.0) * 1 + dy
        g.loft([[(x - 1.0 * 1, y + 3.2 * sy - .6, SKIRT), (x + 1.0, y + 3.2 * sy - .6, SKIRT), (x + 1.0, y + 3.2 * sy + .6, SKIRT), (x - 1.0, y + 3.2 * sy + .6, SKIRT)],
                [(x - .8, y + .3 * sy - .6, 9.3), (x + .8, y + .3 * sy - .6, 9.3), (x + .8, y + .3 * sy + .6, 9.3), (x - .8, y + .3 * sy + .6, 9.3)]], 'wall', None, 'wall')
    # wing roofs rise from the eaves to the round upper floor
    eave, ridge = offset(body, 1.2), offset(body, -8.5)
    g.loft([[(*q, 9.1) for q in body], [(*q, 9.0) for q in eave], [(*q, 9.35) for q in eave], [(*q, 11.6) for q in ridge]], ['wall', 'roof', 'roof'], None, 'roof')
    # round upper floor with its own wide roof
    r = 21.2
    for i in range(N):
        a, b = facet(i, r, 0, 0)[:2], facet(i, r, 1, 0)[:2]; L = math.dist(a, b)
        g.facade(a, b, 10.4, 15.0, [(L * k / 3 + .45, L * (k + 1) / 3 - .45) for k in range(3)], [(12.0, 14.1)], 'wall', .3, .45, 'dark')
    g.loft([ring_poly(r, 15.0), ring_poly(23.0, 14.85), ring_poly(23.0, 15.25), ring_poly(R_FOOT - .6, 17.1)], ['dark', 'roof', 'roof'])
    platform(g, 15.35, 20.6, 22.2, .1, 1.0, lights=0)
    # covered passage to the east
    y0, y1 = -3.7 + dy, 7.9 + dy
    w = 33.0 / 11
    g.facade((27.2 + dx, y0), (60.7 + dx, y0), 0.35, 5.2, [(j * w + .5, (j + 1) * w - .3) for j in range(11)], [(1.6, 4.3)], 'wall', .25, .35)
    g.facade((60.7 + dx, y1), (27.2 + dx, y1), 0.35, 5.2, [(j * w + .5, (j + 1) * w - .3) for j in range(11)], [(1.6, 4.3)], 'wall', .25, .35)
    g.facade((60.7 + dx, y0), (60.7 + dx, y1), 0.35, 5.2, [(4.3, 7.3)], [(.36, 3.6)], 'wall', .3, 0)
    g.box(27.2 + dx, y0 - .1, SKIRT, 60.8 + dx, y1 + .1, .35, 'base', faces='nset')
    ym = (y0 + y1) / 2
    e = .7
    g.loft([[(27.0 + dx, y0 - e, 5.1), (27.0 + dx, ym, 7.2), (27.0 + dx, y1 + e, 5.1)][::-1], [(61.4 + dx, y0 - e, 5.1), (61.4 + dx, ym, 7.2), (61.4 + dx, y1 + e, 5.1)][::-1]], 'metal', 'metal', 'wall')


def build(hi=False):
    g = Geo(7)
    step = 7.35 if hi else None
    footing(g, hi)
    # base of the shaft, flared at the foot
    shaft(g, 8.0, 20.0, R_FOOT, R_BASE, step=step)
    shaft(g, 20.0, L_BASE - .5, R_BASE, R_BASE, step=step)
    g.loft([ring_poly(R_BASE, L_BASE - .5), ring_poly(R_BASE + .15, L_BASE)], 'dark')
    platform(g, L_BASE, R_LOW - .2, 10.1, .4, 1.15, lights=16)
    glazed(g, L_BASE, 42.9, R_LOW - .15, .5)
    # canopy at 44 m
    g.loft([ring_poly(R_LOW - .2, 42.9), ring_poly(10.6, 42.75), ring_poly(10.6, 43.05), ring_poly(8.2, 43.9), ring_poly(R_LOW - .2, 43.98)], ['dark', 'roof', 'roof', 'roof'])
    platform(g, L_CANOPY + .1, R_LOW - .2, 9.1, .12, 1.1, lights=0)
    # LED facade 44..161 m with the glazed service floor over the ring at 126.6 m
    led = (L_CANOPY, L_R2)
    shaft(g, L_CANOPY, L_R1, R_LOW, R_LOW, 'led', step, led)
    platform(g, L_R1, R_LOW - .2, 9.2, .4, 1.15, 2.2)
    glazed(g, L_R1, 133.4, R_LOW - .06, .6)
    shaft(g, 133.4, L_R2, R_LOW, R_LOW, 'led', step, led)
    platform(g, L_R2, R_LOW - .2, 9.0, .4, 1.15, 1.2, lights=16)
    shaft(g, L_R2, 171.2, R_LOW, R_LOW, 'floodlit', None, (L_R2, L_DECK2))
    # lower deck (measured on the long-lens photo, floors from the drawing)
    R = ring_poly
    g.loft([R(R_LOW - .1, 170.6), R(11.9, 171.9), R(12.45, 172.1), R(12.9, 174.7), R(12.55, 174.8)], ['dark', 'dark', 'wall', 'dark'])
    lattice(g, 174.8, 177.6, 12.9, 13.1)
    g.loft([R(12.75, 177.6), R(13.15, 177.7), R(13.45, 180.55), R(13.0, 180.65), R(12.0, 180.65)], ['dark', 'wall', 'wall', 'dark'])
    for i in range(N):                                                    # open gallery: recessed windows, posts, rail
        for k in range(4):
            g.pane([facet(i, 12.0, k / 4 + .03, 180.65), facet(i, 12.0, (k + 1) / 4 - .03, 180.65), facet(i, 12.0, (k + 1) / 4 - .03, 183.1), facet(i, 12.0, k / 4 + .03, 183.1)], .7, .49)
            g.beam(facet(i, 12.95, k / 4, 180.6), facet(i, 12.95, k / 4, 183.2), .16, .16, 'white')
        g.beam(p(12.95, ang(i), 181.7), p(12.95, ang(i + 1), 181.7), .1, .12, 'white')
        g.face([facet(i, 11.9, 0, 180.65), facet(i, 11.9, 1, 180.65), facet(i, 11.9, 1, 183.1), facet(i, 11.9, 0, 183.1)], 'dark')
    g.loft([R(11.9, 183.1), R(13.7, 183.05), R(13.75, 183.45), R(8.6, 184.9), R(R_UP - .2, 185.1)], ['dark', 'roof', 'roof', 'roof'])
    platform(g, 185.0, 7.4, 8.8, .12, 1.0, lights=16)
    # upper shaft
    shaft(g, 185.0, L_R3, R_UP, R_UP, 'floodlit', step, (L_R2, L_DECK2))
    platform(g, L_R3, R_UP - .2, 7.6, .4, 1.15, 2.0, lights=16)
    glazed(g, L_R3, 219.6, R_UP - .05, .5)
    shaft(g, 219.6, L_R4, R_UP, R_UP, 'floodlit', step, (L_R2, L_DECK2))
    platform(g, L_R4, R_UP - .2, 7.6, .4, 1.15, 2.0, lights=16)
    glazed(g, L_R4, 234.0, R_UP - .05, .5)
    shaft(g, 234.0, 237.9, R_UP, R_UP, 'floodlit', None, (L_R2, L_DECK2))
    # upper deck
    g.loft([R(R_UP - .1, 237.4), R(8.7, 238.7), R(9.15, 238.9), R(9.55, 241.4), R(9.25, 241.5)], ['dark', 'dark', 'wall', 'dark'])
    lattice(g, 241.5, 244.3, 9.6, 9.75)
    g.loft([R(9.4, 244.3), R(9.8, 244.4), R(10.0, 248.2), R(9.6, 248.3)], ['dark', 'wall', 'dark'])
    lattice(g, 248.3, 250.9, 10.0, 10.1)
    g.loft([R(9.7, 250.9), R(10.25, 251.0), R(10.4, 252.4), R(9.6, L_DECK2), R(1.2, L_DECK2 + .25)], ['dark', 'wall', 'wall', 'roof'])
    platform(g, L_DECK2 + .1, 8.6, 9.7, .1, 1.1, lights=8)
    # mast: red and white bands, platforms at 286.8, 315.1 and 345.5 m
    bands, z, k = [], L_DECK2 + .1, 0
    for z1, r0, r1, count in ((L_M1, 1.75, 1.35, 6), (L_M2, 1.35, 1.15, 5), (L_M3, 1.0, .82, 5), (L_TOP, .5, .42, 3)):
        for j in range(count):
            za, zb = z + (z1 - z) * j / count, z + (z1 - z) * (j + 1) / count
            ra, rb = r0 + (r1 - r0) * j / count, r0 + (r1 - r0) * (j + 1) / count
            g.revolve([(ra, za), (rb, zb)], 10, 'red' if k % 2 == 0 else 'white'); k += 1
        z = z1
    for zz, r, rin in ((L_M1, 3.4, 1.3), (L_M2, 2.9, 1.0), (L_M3, 2.0, .7)):
        n = 10
        C = lambda k_, h: [(k_ * math.cos(TAU * j / n), k_ * math.sin(TAU * j / n), h) for j in range(n)]
        g.loft([C(rin * .6, zz - .9), C(r, zz - .25), C(r, zz), C(rin * .5, zz)], ['dark', 'red', 'dark'])
        for h in (.55, 1.1):
            q = C(r - .06, zz + h)
            for j in range(n):
                g.beam(q[j], q[(j + 1) % n], .09, .09, 'red')
        for j in range(n):
            q = C(r - .06, 0)[j]
            g.beam((q[0], q[1], zz), (q[0], q[1], zz + 1.1), .09, .09, 'red')
        for j in range(3):
            a = TAU * j / 3 + .4
            with g.at((r - .1) * math.cos(a), (r - .1) * math.sin(a), zz + 1.1):
                g.revolve([(.32, 0), (.32, .5), (.12, .75)], 6, 'beacon', cap1='beacon')
    g.revolve([(.4, L_TOP - .9), (1.7, L_TOP - .2), (1.8, L_TOP + .25), (.5, L_TOP + .3)], 8, ['dark', 'red', 'red'])
    for j in range(4):
        a = TAU * j / 4 + .4
        with g.at(1.5 * math.cos(a), 1.5 * math.sin(a), L_TOP + .3):
            g.revolve([(.3, 0), (.3, .45), (.1, .7)], 6, 'beacon', cap1='beacon')
    g.revolve([(.38, L_TOP + .3), (.2, L_TOP + 2.0), (.05, TIP)], 6, ['red', 'metal'])
    # antenna truss on the north-west side of the upper shaft, dishes on the galleries
    a = math.radians(150)
    for s in (-1, 1):
        for rr in (R_UP + .5, R_UP + 1.7):
            b = a + s * 1.15 / rr
            g.beam(p(rr, b, 186), p(rr, b, 229.5), .22, .22, 'dark')
    for k in range(14 if hi else 9):
        z = 187 + k * (42 / (14 if hi else 9)); dz = 42 / (14 if hi else 9)
        q = [p(R_UP + 1.7, a + s * 1.15 / (R_UP + 1.7), 0) for s in (-1, 1)]
        g.beam((q[0][0], q[0][1], z), (q[1][0], q[1][1], z + dz), .14, .14, 'dark'); g.beam((q[1][0], q[1][1], z), (q[0][0], q[0][1], z + dz), .14, .14, 'dark')
        g.beam((q[0][0], q[0][1], z), (q[1][0], q[1][1], z), .16, .3, 'metal')
    for r, deg, z, d in ((9.6, 205, 40.9, 2.8), (9.6, 168, 40.7, 1.6), (9.2, 190, 45.7, 2.4), (9.2, 20, 45.5, 1.8), (9.1, 175, 162.9, 1.5), (9.1, 250, 162.8, 1.3), (9.1, 40, 162.8, 1.6),
                         (7.8, 160, 216.2, 1.7), (7.8, 200, 216.0, 1.3), (7.8, 95, 216.1, 1.5), (7.8, 320, 216.0, 1.6), (7.8, 170, 232.2, 1.6), (7.8, 130, 232.1, 1.3), (7.8, 280, 232.2, 1.5)):
        dish(g, r, math.radians(deg), z, d)
    for deg in (15, 100, 190, 285):                                       # whip antennas on the decks
        g.beam(p(8.4, math.radians(deg), 185), p(8.4, math.radians(deg), 190.5), .16, .16, 'metal')
        g.beam(p(9.3, math.radians(deg + 25), 253), p(9.3, math.radians(deg + 25), 256.4), .16, .16, 'metal')
    return g
