"""Nurly Tau business centre (Bazis-A, 2004-2014, the fourth tower later): four groups of blue glass like a mountain ridge.

Every block of the plan is the same shape in another size: three arms at 120 degrees with gabled ends, folded roofs between
them. A tower has arms in two steps and a tall faceted pyramid, beside it stands a lower three-armed block, and from there
three stepped gables lead down to two low blocks at the avenues. Centres, angles and sizes are fitted to the OpenStreetMap
parts, all heights were solved from seven photos together (see SOURCES.md).
The front (-Y) looks south, to Al-Farabi avenue. The site falls 14 m from south to north: foundations go deep.
"""
import math
from kit import Geo

ID = 'nurly_tau'
_PARTS = [i for i in range(1455765194, 1455765245) if i != 1455765231] + [1455812381, 1455812382]
META = dict(name_kk='«Нұрлы Тау» бизнес орталығы', name_ru='Бизнес-центр «Нурлы Тау»', name_en='Nurly Tau business centre',
            lat=43.230379, lon=76.945906, rotation_deg=5.7, height_m=126.8, osm_ids=[f'way/{i}' for i in _PARTS])
HAS_HI = False
TERRAIN = True                                  # the sheet shows the slope of the map under it
SMOOTH = 5                                      # folded glass: every edge stays sharp
COLOURS = {'wall': ('#4d84ab', .25, .16, '#1d3a52', .05), 'glass': ('#28506c', .30, .12, None, 0), 'pale': ('#a3c6d8', .15, .22, None, 0),
           'window_lit': ('#3d6f90', .25, .16, '#ffd08a', 1.5), 'pyramid': ('#6c828e', .25, .18, None, 0), 'roof': ('#566c7c', .2, .40, None, 0),
           'lattice': ('#6c96b2', .15, .30, None, 0), 'trim': ('#dbe3e4', .05, .45, None, 0), 'edge': ('#a3b8c2', .10, .40, None, 0),
           'led': ('#a3b8c2', .10, .40, '#ffbf5c', 2.6), 'base': ('#86685a', .10, .45, None, 0), 'panel': ('#a8937f', .05, .70, None, 0),
           'canopy': ('#5f9cc8', .2, .20, None, 0), 'lobby': ('#2c4454', .2, .18, '#ffd9a0', .05), 'shop': ('#56707a', .2, .25, '#ffd9a0', .55), 'ground': ('#8b9080', 0, 1, None, 0)}
SHOTS = {
    'front': dict(az=0, el=0, z=30, target=(0, 0, 58), dist=560, lens=58, shift=True, size=(1100, 720)),
    'side': dict(az=-90, el=0, z=25, target=(0, 0, 50), dist=620, lens=50, shift=True, size=(1200, 640)),
    'quarter': dict(az=-24, el=14, target=(0, 5, 52), dist=520, lens=50, size=(1100, 780)),
    'top': dict(size=(820, 1000)),
    'night': dict(az=40, el=12, target=(10, 0, 58), dist=470, lens=52, size=(1100, 780), night=True, sun=10),
    'close': dict(az=38, el=0, z=9.9, target=(83, -140, 17), dist=52, lens=26, shift=True, size=(1100, 800)),
    'walk': dict(az=-47, el=0, z=7.7, target=(-62, -140, 16), dist=46, lens=26, shift=True, size=(1100, 800)),
    'sw': dict(az=-26, el=3, target=(-12, -20, 56), dist=372, lens=35, size=(1150, 800)),
}


def ground(x, y):
    """Map ground under the group (east, north), fitted within half a metre."""
    return .07 + .0131 * x - .0338 * y - 1.09e-5 * y * y


# -- shared design: metres above the foot of the south-west tower; each group stands higher or lower by its own amount ---------
UP = 8.8                                        # from the zero of the photo solution to the ground at the origin
TOWER = dict(R=29.85, step=19.4, core=8.54, hw=9.39, ins=1.57, jog=4.7, L=74.6, E=78.2, G=81.3, L2=85.4, E2=88.1, G2=91.5, tip=113.7)
NODE = dict(R=22.76, hw=8.04, side=8.09, ins=2.1, L=55.4, E=63.4, G=66.6)
LOW = dict(R=23.2, hw=10.29, side=8.84, ins=2.95, L=20.0, E=22.0, G=26.4)          # the end blocks
MID = dict(R=14.87, hw=10.24, side=0.0, ins=2.95, L=31.0, E=32.7, G=37.1)
CHAIN = ((41.0, 43.4, 48.1), (37.1, 39.5, 44.4), (33.7, 36.1, 40.7))
BAND = (7.2, 9.1)                               # brown granite over the portals of the low blocks
BAND_T = (7.4, 9.2)                             # the same on the towers
CORNICE = 12.4                                  # light line round the foot of the towers


def frame(c, deg):
    """Arm frame: a = metres out along the arm, b = to its left seen from the centre."""
    t = math.radians(deg); u = (math.cos(t), math.sin(t))
    return lambda a, b, z=0.0: (c[0] + u[0] * a - u[1] * b, c[1] + u[1] * a + u[0] * b, z)


def wall(g, p, q, z0, z1, mat, uv=None, e=0.0):
    """Upright quad from p to q, outside on the right hand; e = metres in front of the plane."""
    L = math.dist(p[:2], q[:2]); n = ((q[1] - p[1]) / L * e, (p[0] - q[0]) / L * e)
    a, b = (p[0] + n[0], p[1] + n[1]), (q[0] + n[0], q[1] + n[1])
    g.face([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], mat, uv)


def mirror(g, p, q, z0, z1, d):
    """Wall of a tower: dark lobby up to the granite beam, mirror glass over it."""
    a = BAND_T[0] + d + UP
    if z0 < a:
        wall(g, p, q, z0, a, 'lobby')
    wall(g, p, q, max(z0, a), z1, 'wall')


def along(p, q, u):
    t = u / math.dist(p[:2], q[:2]); return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)


def panes(g, p, q, z0, z1, share, h=3.0, lit=.78, top=130.0):
    """Offices behind the mirror: single stretches of window on some storeys, 5 cm in front of the glass."""
    L = math.dist(p[:2], q[:2]); n = int((z1 - z0) / h)
    for i in range(n):
        if g.rnd.random() > share:
            continue
        w = min(L - .7, g.rnd.uniform(1.5, 5.5)); u = g.rnd.uniform(.35, L - w - .35); z = z0 + i * h + .7; r = g.rnd.random()
        m = 'window_lit' if r < lit else ('glass' if r < lit + .14 else 'pale')
        wall(g, along(p, q, u), along(p, q, u + (w if r < lit else 1.5)), z, z + 1.7, m, [(g.rnd.random(), max(0, z) / top)] * 4, .05)


def rows(g, p, q, z0, z1, n, lit=.32, cut=True):
    """Low blocks: a dark window row on every storey of the pale lattice."""
    L = math.dist(p[:2], q[:2]); h = (z1 - z0) / n; k = 2 if cut and L > 12 else 1
    for i in range(n):
        for j in range(k):
            a, b = L * j / k + .25, L * (j + 1) / k - .25; z = z0 + i * h
            wall(g, along(p, q, a), along(p, q, b), z + h * .12, z + h * .62, 'window_lit' if g.rnd.random() < lit else 'glass', [(g.rnd.random(), max(0, z) / 130)] * 4, .05)


def mullions(g, p, q, z0, z1, step=3.3, skip=0.0, peak=None):
    """White uprights of the low blocks, the first one on the corner. skip = half width of the bay in the middle,
    peak = (half width, eaves, ridge): over an end wall they run on into the gable."""
    L = math.dist(p[:2], q[:2]); n = max(1, round(L / step))
    for i in range(n):
        u = L * i / n; b = abs(u - L / 2)
        if b >= skip:
            top = peak[2] - (peak[2] - peak[1]) * b / peak[0] - .4 if peak and b < peak[0] else z1
            wall(g, along(p, q, u), along(p, q, u + .16), z0, top, 'trim', None, .10)


def gable(g, P, R, w, z0, E, G, mat, edge):
    """End wall of an arm with its pointed top and light rakes."""
    g.face([P(R, -w, z0), P(R, w, z0), P(R, w, E), P(R, 0, G), P(R, -w, E)], mat)
    for a, b, za, zb in ((-w, 0, E, G), (0, w, G, E)):
        g.face([P(R + .06, a, za - .38), P(R + .06, b, zb - .38), P(R + .06, b, zb + .05), P(R + .06, a, za + .05)], edge)


def bay(g, P, R, w, out, z0, z1, drop, apex=0.0, cap='canopy', hangs=False):
    """Glass bay, V-shaped in plan, with a slanted top."""
    a, t, b = (lambda z: P(R, -w / 2, z)), (lambda z: P(R + out, 0, z)), (lambda z: P(R, w / 2, z))
    g.face([a(z0), t(z0), t(z1 - drop), a(z1)], 'pale'); g.face([t(z0), b(z0), b(z1), t(z1 - drop)], 'glass')
    if apex:
        c = P(R + .05, 0, z1 + apex)
        g.face([a(z1), t(z1 - drop), c], 'pale'); g.face([t(z1 - drop), b(z1), c], cap)
    else:
        g.face([a(z1), t(z1 - drop), b(z1)], cap)
    if hangs:
        g.face([a(z0), b(z0), t(z0)], 'glass')


def lantern(g, P, R, w, out, zb, z0, z1, gz):
    """Glass house with a pointed top over an entrance, under every bay of the low blocks."""
    p, q = (lambda b, z: P(R + out, b, z)), (lambda b, z: P(R, b, z)); a = w / 2
    g.face([p(-a, zb), p(a, zb), p(a, z0), p(0, z1), p(-a, z0)], 'shop'); g.face([q(-a, zb), p(-a, zb), p(-a, z0), q(-a, z0)], 'glass')
    g.face([p(a, zb), q(a, zb), q(a, z0), p(a, z0)], 'glass'); g.face([p(-a, z0), p(0, z1), q(0, z1), q(-a, z0)], 'canopy'); g.face([p(0, z1), p(a, z0), q(a, z0), q(0, z1)], 'canopy')
    wall(g, p(-1.05, 0), p(1.05, 0), zb, gz + 2.7, 'lobby', None, .05)


def roof(g, P, u0, R, w, E, G, mat='roof'):
    """Two slopes of an arm from u0 out to the gable."""
    g.face([P(u0, -w, E), P(R, -w, E), P(R, 0, G), P(u0, 0, G)], mat); g.face([P(u0, 0, G), P(R, 0, G), P(R, w, E), P(u0, w, E)], mat)


def eaves(g, p, q, z, mat, h=.32):
    wall(g, p, q, z - h, z, mat, None, .06)


# -- granite of the ground storeys ---------------------------------------------------------------------------------------------
def band(g, p, q, z0, z1, piers, zb, out=.45, x0=0.0, x1=0.0):
    """Beam over the portals and its piers; x0, x1 = how far it runs past the corners."""
    L = math.dist(p[:2], q[:2]); A = lambda u: along(p, q, u); a, b = A(-x0), A(L + x1)
    wall(g, a, b, z0, z1, 'base', None, out)
    n = ((q[1] - p[1]) / L, (p[0] - q[0]) / L); o = lambda c, e, z: (c[0] + n[0] * e, c[1] + n[1] * e, z)
    g.face([o(a, .02, z0), o(b, .02, z0), o(b, out, z0), o(a, out, z0)], 'base'); g.face([o(a, out, z1), o(b, out, z1), o(b, .02, z1), o(a, .02, z1)], 'base')
    for u0, u1 in piers:
        c, d = A(u0), A(u1)
        wall(g, c, d, zb, z0, 'base', None, out)
        g.face([o(c, .02, zb), o(c, out, zb), o(c, out, z0), o(c, .02, z0)], 'base'); g.face([o(d, out, zb), o(d, .02, zb), o(d, .02, z0), o(d, out, z0)], 'base')


def corner(g, p, c, q, zb, h0, h1, la=4.6, lb=4.6, out=1.7, band=2.4):
    """Two-storey shop box round the outer corner c of walls p-c and c-q, under a slanted glass canopy."""
    La, Lb = math.dist(p[:2], c[:2]), math.dist(c[:2], q[:2]); la, lb = min(la, La - .5), min(lb, Lb - .5)
    na, nb = ((c[1] - p[1]) / La, (p[0] - c[0]) / La), ((q[1] - c[1]) / Lb, (c[0] - q[0]) / Lb)
    a, b = along(p, c, La - la), along(c, q, lb); O = lambda s, n, z, e=out: (s[0] + n[0] * e, s[1] + n[1] * e, z)
    k = out / max(.4, 1 + na[0] * nb[0] + na[1] * nb[1]); m = lambda z: (c[0] + (na[0] + nb[0]) * k, c[1] + (na[1] + nb[1]) * k, z)
    I = lambda s, z: (s[0], s[1], z)
    for s, t in ((O(a, na, 0), m(0)), (m(0), O(b, nb, 0))):
        wall(g, s, t, zb, h0, 'shop'); wall(g, s, t, h0 - band - 1.1, h0 - band, 'panel', None, .06)
    g.face([O(a, na, h0), m(h0), I(c, h1), I(a, h1)], 'canopy'); g.face([m(h0), O(b, nb, h0), I(b, h1), I(c, h1)], 'canopy')
    g.face([I(a, zb), O(a, na, zb), O(a, na, h0), I(a, h1)], 'base'); g.face([O(b, nb, zb), I(b, zb), I(b, h1), O(b, nb, h0)], 'base')


# -- blocks --------------------------------------------------------------------------------------------------------------------
def star(g, c, deg, S, d, mat='wall', edge='edge', skip=(), starts={}, foot=None, bays=(), gaps=(), share=.19, hip=None):
    """Three-armed block with a folded roof: three level ridges meet in the middle. skip = arms that lean on a neighbour,
    starts = {arm: height from which its end wall is seen}, foot = shop storeys, bays = arms with a glass bay, gaps = same between arms."""
    R, hw, side, ins = S['R'], S['hw'], S['side'], S['ins']; L, E, G = (S[k] + d + UP for k in 'LEG'); w = hw - ins; r = R - side
    D = r * .5 + hw * math.sqrt(.75) - (ins if side else ins * math.sqrt(.75)); gi = (D - w * math.sqrt(.75)) / .5           # attic corner beside the gap
    F = [frame(c, deg + 120 * k) for k in range(3)]; C = (c[0], c[1], G); low = mat == 'lattice'
    zb = min(ground(*F[k](R, b)[:2]) for k in range(3) for b in (-hw, hw)) - 3; f1 = (foot or BAND_T)[1] + d + UP
    for k in range(3):
        P, N = F[k], F[(k + 1) % 3]; seen = k not in skip
        g1, e1, e2, g2, n1 = P(r, -hw), P(R, -hw), P(R, hw), P(r, hw), N(r, -hw)
        i1, j1, j2, i2, m1 = P(gi, -w), P(R, -w), P(R, w), P(gi, w), N(gi, -w)
        walls = ([(g1, e1, i1, j1)] if side else []) + ([(e2, g2, j2, i2)] if side else []) + [(g2, n1, i2, m1)]
        for p, q, a, b in walls:                                             # main walls, ledge, attic
            if low:
                wall(g, p, q, zb, f1, 'lobby'); wall(g, p, q, f1, L, mat); eaves(g, p, q, L, 'trim', .35)
            else:
                mirror(g, p, q, zb, L, d); eaves(g, p, q, CORNICE + d + UP, 'trim', .45)
            g.face([(*p[:2], L), (*q[:2], L), (*b[:2], L), (*a[:2], L)], 'roof')
            wall(g, a, b, L, E, 'pale' if low else mat); eaves(g, a, b, E, edge)
        if seen or k in starts:
            if low and seen:
                wall(g, e1, e2, zb, f1, 'lobby'); wall(g, e1, e2, f1, L, mat)
            elif low:
                wall(g, e1, e2, starts[k], L, mat); rows(g, e1, e2, L - 7.4, L - .4, 2); mullions(g, e1, e2, starts[k], L, peak=(w, E, G))
            else:
                mirror(g, e1, e2, zb if seen else starts[k], L, d)
            gable(g, P, R, w, L, E, G, mat, edge)
        g.face([P(gi, -w, E), P(R, -w, E), P(R, 0, G), C], 'roof'); g.face([C, P(R, 0, G), P(R, w, E), P(gi, w, E)], 'roof')
        g.face([(*i2[:2], E), (*m1[:2], E), C], 'roof')
        glaze(g, S, P, k, (g1, e1, e2, g2, n1), zb, L, d, low, seen, bays, gaps, foot, share)
    if hip:                                                                  # square turret in the corner between two arms
        k, a, q, E1, G1 = hip; P = frame(c, deg + 60 + 120 * k); E1 += d + UP; top = P(a, 0, G1 + d + UP); V = [P(a - q, 0), P(a, -q), P(a + q, 0), P(a, q)]
        for i in range(4):
            u, v = V[i], V[(i + 1) % 4]; out = i in (1, 2)
            wall(g, u, v, f1 if out else S['E'] + d + UP, E1, mat); eaves(g, u, v, E1, edge); g.face([(*u[:2], E1), (*v[:2], E1), top], 'roof')
            if out:
                wall(g, u, v, zb, f1, 'lobby'); wall(g, u, v, foot[0] + d + UP, f1, 'base', None, .3); rows(g, u, v, f1, E1 - .4, 5, cut=False)


def glaze(g, S, P, k, pts, zb, L, d, low, seen, bays, gaps, foot, share):
    """What lies on the walls of one arm: windows, bays, granite."""
    g1, e1, e2, g2, n1 = pts; R, hw, side = S['R'], S['hw'], S['side']; W = 2 * hw
    f0, f1 = (v + d + UP for v in (foot or BAND_T)); mid = along(g2, n1, math.dist(g2[:2], n1[:2]) / 2); LG = math.dist(g2[:2], n1[:2])
    walls = ([(g1, e1), (e2, g2)] if side else []) + ([(e1, e2)] if seen else []) + [(g2, n1)]
    if low:
        n = max(3, round((L - f1) / 3.65))
        for p, q in walls:
            end, gap = (p, q) == (e1, e2), (p, q) == (g2, n1)
            rows(g, p, q, f1, L - .4, n, cut=end)
            mullions(g, p, q, f1, L, skip=2.3 if end and k in bays or gap and k in gaps else 0, peak=(hw - S['ins'], S['E'] + d + UP, S['G'] + d + UP) if end else None)
    else:
        for p, q in walls:
            panes(g, p, q, f1 + 5, L, share)
        wall(g, along(g2, n1, LG * .5 - 1.1), along(g2, n1, LG * .5 + 1.1), f1 + 4, L - 12, 'glass', None, .07)          # dark recess between the arms
        for u0, u1, z0, z1 in ((0, LG, f0, f1), (LG / 2 - 4.7, LG / 2 - 3.1, zb, f0), (LG / 2 + 3.1, LG / 2 + 4.7, zb, f0)):
            wall(g, along(g2, n1, u0), along(g2, n1, u1), z0, z1, 'base', None, .2)
    if k in bays and low:
        bay(g, P, R, 5.4, 2.1, f1 - .6, L - .1, 1.7, 3.0, hangs=True); lantern(g, P, R, 3.2, 2.3, zb, f0 - .7, f1 + .3, ground(*P(R, 0)[:2]))
    elif k in bays:
        bay(g, P, R, 4.4, 1.3, zb, L + 7, 1.7)
    if k in gaps:
        Q = frame(mid, math.degrees(math.atan2(n1[1] - g2[1], n1[0] - g2[0])) - 90)
        bay(g, Q, 0, 5.0, 1.7, f1 - .6, L - .1, 1.7, hangs=True); lantern(g, Q, 0, 3.0, 1.9, zb, f0 - .7, f1 + .3, ground(*mid))
    if foot:
        gz = ground(*P(R, 0)[:2])
        if seen:
            band(g, e1, e2, f0, f1, [(W / 2 - 4.6, W / 2 - 3.0), (W / 2 + 3.0, W / 2 + 4.6)], zb, x0=.45, x1=.45)
            if side:
                band(g, g1, e1, f0, f1, [(.2, 1.7)], zb); band(g, e2, g2, f0, f1, [(side - 1.7, side - .2)], zb)
                corner(g, g1, e1, e2, zb, gz + 6.6, gz + 8.4); corner(g, e1, e2, g2, zb, gz + 6.6, gz + 8.4)
        elif side:
            band(g, g1, e1, f0, f1, [], zb); band(g, e2, g2, f0, f1, [], zb)
        band(g, g2, n1, f0, f1, [(LG / 2 - 4.7, LG / 2 - 3.1), (LG / 2 + 3.1, LG / 2 + 4.7)] if k in gaps else [], zb)


def tower(g, c, deg, d, edge='edge', starts={}, share=.17):
    T = TOWER; R, st, r, hw, ins = T['R'], T['step'], T['core'], T['hw'], T['ins']; w = hw - ins; J = R - T['jog']
    L, E, G, L2, E2, G2, tip = (T[k] + d + UP for k in ('L', 'E', 'G', 'L2', 'E2', 'G2', 'tip')); c3 = math.sqrt(.75)
    gi = (r * .5 + hw * c3 - ins - w * c3) / .5; F = [frame(c, deg + 120 * k) for k in range(3)]; A = (c[0], c[1], tip)
    up = 14.4                                                                # the pyramid sits on the arms up to here
    ur = up * (tip - G2) / (tip - E2)
    zb = min(ground(*F[k](R, b)[:2]) for k in range(3) for b in (-hw, hw)) - 3; f0, f1 = BAND_T[0] + d + UP, BAND_T[1] + d + UP
    for k in range(3):
        P, N = F[k], F[(k + 1) % 3]; hid = k in starts; z0 = starts.get(k, zb)
        for s in (-1, 1):                                                    # the two long sides of the arm
            V = (lambda a, b, z=0.0, s=s: P(a, s * b, z)); W = (lambda a, b, *q, s=s, **o: wall(g, *((a, b) if s < 0 else (b, a)), *q, **o))
            M = (lambda a, b, z0, z1, s=s: mirror(g, *((a, b) if s < 0 else (b, a)), z0, z1, d)); Fc = lambda pts, m, s=s: g.face(pts if s < 0 else pts[::-1], m)
            M(V(r, hw), V(st, hw), zb, L2); M(V(st, hw), V(J, hw), zb, L); M(V(J, w), V(R, w), zb, E)
            W(V(J, hw), V(J, w), zb, L, 'glass'); W(V(st, w), V(J, w), L, E, 'wall'); W(V(gi, w), V(st, w), L2, E2, 'wall')
            Fc([V(st, hw, L), V(J, hw, L), V(J, w, L), V(st, w, L)], 'roof'); Fc([V(r, hw, L2), V(st, hw, L2), V(st, w, L2), V(gi, w, L2)], 'roof')
            W(V(st, w), V(R, w), E - .32, E, edge, e=.06); W(V(up, w), V(st, w), E2 - .32, E2, edge, e=.06)
            W(V(J + .1, w), V(J + 1.5, w), zb, L - 2, 'glass', e=.07)        # dark joint
            for a, b, z in ((r, st, L2), (st, J, L)):
                q = (V(a, hw), V(b, hw)); q = q if s < 0 else q[::-1]
                panes(g, *q, f1 + 5, z, share)
            Fc([V(gi, w, E2), V(up, w, E2), A], 'pyramid')
        # ends of the two steps
        wall(g, P(st, -hw), P(st, hw), L - .5, L2, 'wall'); gable(g, P, st, w, L2, E2, G2, 'wall', edge)
        mirror(g, P(R, -w), P(R, w), z0, L, d); gable(g, P, R, w, L, E, G, 'wall', edge)
        roof(g, P, st, R, w, E, G)
        g.face([P(up, -w, E2), P(st, -w, E2), P(st, 0, G2), P(ur, 0, G2)], 'roof'); g.face([P(ur, 0, G2), P(st, 0, G2), P(st, w, E2), P(up, w, E2)], 'roof')
        g.face([P(up, -w, E2), P(ur, 0, G2), P(up, w, E2), A], 'pyramid')
        bay(g, P, st, 2.8, 1.0, G - 1, E2 - 1.2, 1.2, 1.6); bay(g, P, R, 3.0, 1.0, z0, E - .3, 1.3)
        for b0, b1 in ((-w, -1.6), (1.6, w)):
            panes(g, P(R, b0), P(R, b1), max(z0, f1 + 5), E, share)
        # the wall between two arms: stair windows, drum, the narrow facet of the pyramid
        a, b, i, j = P(r, hw), N(r, -hw), P(gi, w), N(gi, -w); LG = math.dist(a[:2], b[:2])
        mirror(g, a, b, zb, L2, d); wall(g, i, j, L2, E2, 'wall'); g.face([(*a[:2], L2), (*b[:2], L2), (*j[:2], L2), (*i[:2], L2)], 'roof')
        g.face([(*i[:2], E2), (*j[:2], E2), A], 'pyramid')
        for n in range(4):
            z = f1 + 8 + n * 16.4
            wall(g, along(a, b, LG * .5 - .2), along(a, b, LG * .5 + 1.5), z, z + .9, 'window_lit', [(g.rnd.random(), z / 130)] * 4, .05)
        # light ribs of the pyramid
        for s in (-1, 1):
            t = .20; o = P(up + .25, s * (w + .18), E2 + .1); top = (A[0], A[1], A[2] + .5)
            g.face([P(up + t, s * (w - t), E2 + .2), o, top][::s], edge); g.face([o, P(up - t, s * (w + t), E2 + .2), top][::s], edge)
        # granite at the foot
        if not hid:
            gz = ground(*P(R, 0)[:2]); p, q = P(R, -w), P(R, w)
            band(g, p, q, f0, f1, [(w - 3.4, w - 2.0), (w + 2.0, w + 3.4)], zb, x0=.45, x1=.45)
            corner(g, P(J, -w), p, q, zb, gz + 6.8, gz + 8.8, 4.2, 4.6); corner(g, p, q, P(J, w), zb, gz + 6.8, gz + 8.8, 4.6, 4.2)
        for p, q in ((P(r, -hw), P(J, -hw)), (P(J, hw), P(r, hw)), (a, b)):
            eaves(g, p, q, CORNICE + d + UP, 'trim', .45); wall(g, p, q, f0, f1, 'base', None, .2)
    g.revolve([(1.15, tip - 3.0), (.12, tip + .5)], 4, edge, c[0], c[1], math.radians(deg))
    g.tube((c[0], c[1], tip + .4), (c[0], c[1], tip + 2.6), .10, 3, 'trim', .05)


def chain(g, top, lines, deg, d):
    """Three stepped gables from the tall block down to the avenue; lines = middles of their low ends."""
    hw, ins = 10.1, 3.3; w = hw - ins; pts = [top, *lines]; f0, f1 = BAND[0] + d + UP, BAND[1] + d + UP; last = None
    for i, (L, E, G) in enumerate(CHAIN):
        L, E, G = L + d + UP, E + d + UP, G + d + UP; P = frame(pts[i], deg); u = math.dist(pts[i], pts[i + 1]) + (.35 if i == 2 else 0)
        zb = min(ground(*P(u, 0)[:2]), ground(*P(0, 0)[:2])) - 3
        last = last or {s: P(0, s * hw) for s in (-1, 1)}                     # a step begins at the very corners of the one before
        if not i:
            wall(g, last[1], last[-1], zb, L, 'lattice')
        for s in (-1, 1):
            p, q, a, b = last[s], P(u, s * hw), P(0, s * w), P(u, s * w); last[s] = q
            if s > 0:
                p, q, a, b = q, p, b, a
            wall(g, p, q, zb, f1, 'lobby'); wall(g, p, q, f1, L, 'lattice'); wall(g, a, b, L, E, 'pale'); eaves(g, a, b, E, 'trim'); eaves(g, p, q, L, 'trim', .3)
            g.face([(*p[:2], L), (*q[:2], L), (*b[:2], L), (*a[:2], L)], 'roof')
            rows(g, p, q, f1, L - .5, round((L - f1) / 3.65), .3, False); mullions(g, p, q, f1, L)
            wall(g, p, q, f0, f1, 'base', None, .3); wall(g, along(p, q, u / 2 - .8), along(p, q, u / 2 + .8), zb, f0, 'base', None, .3)
        low = (CHAIN[i + 1][0] if i < 2 else MID['L']) + d + UP
        wall(g, P(u, -hw), P(u, hw), low - .4, L, 'lattice'); gable(g, P, u, w, L, E, G, 'lattice', 'trim'); roof(g, P, 0, u, w, E, G)


# -- the four groups: centre, angle of the first arm, height against the south-west one -------------------------------------------
def build(hi=False):
    g = Geo(77)
    with g.at(rot=-META['rotation_deg']):
        z = lambda v, d=0.0: v + d + UP
        ends = dict(mat='lattice', edge='trim', foot=BAND)
        # south-west: arms north, west-south-west, east-south-east (the last one meets the lower block)
        tower(g, (-71.80, -18.61), 95.41, 0.0, starts={2: z(55)})
        star(g, (-24.46, -40.21), 35.95, NODE, 0.0, skip=(1, 2), starts={2: z(40)})
        chain(g, (-22.1, -62.8), ((-20.5, -76.6), (-19.2, -89.5), (-17.8, -102.5)), -84.3, 0.0)
        star(g, (-15.95, -117.40), 96.42, MID, 0.0, skip=(0, 1), starts={1: z(19.8)}, bays=(2,), gaps=(1, 2), **ends)
        star(g, (-46.53, -139.53), 35.62, LOW, 0.0, skip=(0,), bays=(1, 2), gaps=(0, 1, 2), **ends)
        # south-east, with light lines along its edges at night
        tower(g, (93.36, -2.29), 96.06, -1.85, 'led', starts={1: z(55, -1.85)})
        star(g, (51.27, -32.83), 35.53, NODE, -1.85, edge='led', skip=(0, 2), starts={2: z(40, -1.85)})
        chain(g, (53.4, -55.3), ((54.6, -69.3), (55.9, -82.2), (57.2, -95.2)), -84.6, -.5)
        star(g, (58.34, -110.16), 95.05, MID, -.5, skip=(0, 2), starts={2: z(19.8, -.5)}, bays=(1,), gaps=(1, 2), **ends)
        star(g, (92.72, -125.80), 35.84, LOW, -.5, skip=(1,), bays=(0, 2), gaps=(1, 2), hip=(0, 10.4, 9.8, 26.3, 29.2), **ends)
        # north-east: a tower and its lower block only
        tower(g, (84.11, 80.47), 37.04, 3.6, starts={1: z(51.8, 3.6)})
        star(g, (36.44, 100.78), 98.19, NODE, .3, skip=(2,), bays=(0,))
        # north-west, the youngest tower
        tower(g, (-78.67, 62.71), 36.05, 4.3, starts={0: z(51.8, 4.3)})
        star(g, (-36.60, 93.25), 95.53, NODE, 1.0, skip=(0, 1), starts={0: z(25, 1.0)})
        chain(g, (-38.7, 115.7), ((-40.0, 129.7), (-41.3, 142.6), (-42.5, 155.7)), 95.7, -13.7)
        star(g, (-43.67, 170.58), 35.05, MID, -13.7, skip=(1, 2), starts={1: z(19.8, -13.7)}, bays=(0,), gaps=(0, 1), **ends)
        star(g, (-78.05, 186.22), 95.84, LOW, -13.7, skip=(2,), bays=(0, 1), gaps=(0, 1, 2), **ends)
    return g
