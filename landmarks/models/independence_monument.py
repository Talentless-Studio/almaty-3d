"""Independence Monument, Republic Square (1996): a stele shaped like a Mangystau kulpytas, the Golden Warrior on a winged
snow leopard on top, two children on foals, the Sage and the Mother, ten openwork bronze panels between granite pillars.

Levels were measured on a frontal photo whose camera was solved from the plan of the two towers behind the monument, the
layout on a drone photo (see SOURCES.md). The front (-Y) looks south, to the old Government House.
"""
import math
from kit import Geo, TAU, ngon

ID = 'independence_monument'
META = dict(name_kk='Тәуелсіздік монументі', name_ru='Монумент Независимости', name_en='Independence Monument',
            lat=43.2385565, lon=76.9454177, rotation_deg=4.7, height_m=33.5,
            osm_ids=['way/334078355', 'way/1457552927', 'way/1457552928', 'way/1457552929', 'way/1457552930', 'way/1457552931'])
COLOURS = {'wall': ('#9a8070', 0, .70, '#ff8f3c', .30), 'wall2': ('#8d7565', 0, .75, '#ff8f3c', .30), 'trim': ('#c4b09f', 0, .70, '#ffa050', .34),
           'base': ('#856959', 0, .30, None, 0), 'stone': ('#a59386', 0, .85, None, 0), 'concrete': ('#92827a', 0, .85, None, 0),
           'door': ('#97806f', 0, .75, None, 0), 'metal': ('#574d3f', .55, .46, '#ff7a2a', .06), 'dark': ('#48423a', .45, .55, None, 0),
           'gold': ('#d9ab3e', .85, .30, '#ffb040', .25), 'brass': ('#b7a873', .50, .42, '#ffb040', .08)}
SMOOTH = 41
SHOTS = {
    'front': dict(az=-4.5, el=0, z=2.7, target=(0, 0, 16.2), dist=64, lens=58, shift=True, size=(860, 1000)),
    'side': dict(az=-90, el=0, z=6, target=(0, 0, 16.6), dist=90, lens=80, shift=True, size=(640, 1000)),
    'quarter': dict(az=176, el=17, target=(0, -1, 6.5), dist=74, lens=42, size=(1200, 860)),
    'top': dict(target=(0, 0, 0), dist=120, lens=70, size=(1000, 1000)),
    'night': dict(az=22, el=0, z=2.0, target=(0, 0, 16.2), dist=60, lens=54, shift=True, size=(860, 1000), night=True),
    'close': dict(az=-90, el=0, z=31, target=(0, 0, 30.4), dist=18, lens=92, size=(900, 1000), sun=-50),
    'warrior': dict(az=0, el=0, z=30.5, target=(0, 0, 30.4), dist=16, lens=84, size=(900, 1000), sun=-40),
    'below': dict(az=-45, el=0, z=9, target=(0, 0, 29.6), dist=30, lens=125, size=(900, 1000)),
    'rider': dict(az=-52, el=0, z=1.8, target=(9.9, -8, 2.7), dist=11, lens=50, size=(900, 1000), sun=60),
    'wall': dict(az=-140, el=0, z=1.8, target=(-15.5, 9.5, 1.5), dist=12, lens=38, size=(1200, 760), sun=40),
    'mother': dict(az=-10, el=0, z=2.2, target=(8.5, 9.07, 2.7), dist=12, lens=55, size=(800, 900), sun=40),
    'sage': dict(az=10, el=0, z=2.2, target=(-8.5, 9.07, 2.7), dist=12, lens=55, size=(800, 900), sun=40),
}

# -- levels, metres above the pavement (measured, +-0.6 m at the top) ------------------------------------------------------
Z_PLAZA, Z_LOW, Z_TOP, Z_PLINTH = .12, .57, 1.05, 1.50          # square of the monument, second and third platform, foot of the stele
Z_SLAB = 27.9                                                   # top of the stele, the warrior stands on it
RIDER, SEAT = (9.9, -8.05), (8.5, 9.07)                         # statues, mirrored to the other side
WALL_R, WALL_A0, WALL_DA = 19.4, 1.8, 12.4                      # radius of the relief walls, first pillar and step in degrees


# -- sculpture helpers ------------------------------------------------------------------------------------------------------
def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def unit(a): L = math.sqrt(dot(a, a)) or 1; return (a[0] / L, a[1] / L, a[2] / L)


def limb(g, path, mat, n=10, ends=(.5, .5), side=(1, 0, 0)):
    """Skin over elliptic rings. path = [(x, y, z, rx, ry)]: rx = half size along `side`, ry = across it. `ends` = roundness of the tips."""
    P = [p[:3] for p in path]; rings = []; k = len(P)
    for i in range(k):
        d = unit(sub(P[min(i + 1, k - 1)], P[max(i - 1, 0)]))
        s = side if abs(dot(d, side)) < .95 else (0, 1, 0)
        u = unit(tuple(s[j] - d[j] * dot(s, d) for j in range(3))); w = cross(d, u)
        ring = lambda c, a, b: [tuple(c[j] + u[j] * a * math.cos(TAU * m / n) + w[j] * b * math.sin(TAU * m / n) for j in range(3)) for m in range(n)]
        rx, ry = path[i][3], path[i][4]
        if i == 0 and ends[0]:
            e = ends[0] * min(rx, ry); rings.append(ring(tuple(P[0][j] - d[j] * e for j in range(3)), rx * .55, ry * .55))
        rings.append(ring(P[i], rx, ry))
        if i == k - 1 and ends[1]:
            e = ends[1] * min(rx, ry); rings.append(ring(tuple(P[i][j] + d[j] * e for j in range(3)), rx * .55, ry * .55))
    g.loft(rings, mat, mat, mat)


def ball(g, c, rx, ry, rz, mat, n=10, m=4):
    pr = [(math.sin(math.pi * (i + .35) / (m + .7)), -math.cos(math.pi * (i + .35) / (m + .7))) for i in range(m + 1)]
    g.loft([[(c[0] + rx * r * math.cos(TAU * j / n), c[1] + ry * r * math.sin(TAU * j / n), c[2] + rz * h) for j in range(n)] for r, h in pr], mat, mat, mat)


def plate(g, out, t, mat, back=None):
    """Flat piece: `out` = outline in 3D (counter-clockwise from the front), t = thickness vector to the back."""
    b = [tuple(p[i] + t[i] for i in range(3)) for p in out]; n = len(out)
    g.face(out, mat); g.face(b[::-1], back or mat)
    for i in range(n):
        j = (i + 1) % n
        g.face([out[j], out[i], b[i], b[j]], mat)


def ribbon(g, at, pts, w, mat):
    """Inlaid line of width w along a polyline; at(u, v) = point on the stone."""
    n = len(pts); L, R = [], []
    for i in range(n):
        a, b = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]; dx, dy = b[0] - a[0], b[1] - a[1]; k = math.hypot(dx, dy) or 1
        nx, ny = -dy / k * w / 2, dx / k * w / 2; L.append((pts[i][0] + nx, pts[i][1] + ny)); R.append((pts[i][0] - nx, pts[i][1] - ny))
    for i in range(n - 1):
        g.face([at(*R[i]), at(*R[i + 1]), at(*L[i + 1]), at(*L[i])], mat)


# -- the Golden Warrior on the leopard ---------------------------------------------------------------------------------------
# h = forward (towards -Y), so y = -h; read off a level drone photo from the west (96.6 px per metre)
def warrior(g, hi):
    n = 14 if hi else 10; m = 10 if hi else 8; B = 'metal'
    H = lambda x, h, z, rx, ry=None: (x, -h, z, rx, ry or rx)
    g.loft([[(rx * f * math.cos(a), -h0 + ry * f * math.sin(a), z) for a, f in ((TAU * i / 12 + .2, (1.0, .88, 1.05, .93)[i % 4]) for i in range(12))]
            for z, rx, ry, h0 in ((0, .47, .63, .02), (.2, .45, .56, .02), (.42, .38, .45, .03), (.72, .30, .36, .05))], 'dark', None, 'dark')              # rock
    # leopard: body, neck, head
    limb(g, [H(0, -1.15, 1.03, .15), H(0, -1.0, 1.05, .26, .24), H(0, -.62, 1.0, .28, .27), H(0, -.15, .95, .30, .31), H(0, .35, .95, .345, .36), H(0, .72, 1.03, .35, .34), H(0, .93, 1.10, .24, .23)], B, n)
    limb(g, [H(0, .50, 1.10, .28), H(0, .76, 1.36, .235, .25), H(0, .86, 1.60, .20, .21), H(0, .90, 1.80, .15)], B, n)
    limb(g, [H(0, .68, 1.82, .16, .14), H(0, .82, 1.83, .20, .17), H(0, .94, 1.79, .175, .145), H(0, 1.04, 1.735, .125, .105), H(0, 1.15, 1.70, .115, .095), H(0, 1.19, 1.69, .08, .065)], B, n)
    limb(g, [H(0, .88, 1.66, .13, .07), H(0, 1.10, 1.565, .085, .04)], B, m)                       # open jaw
    for s in (-1, 1):
        limb(g, [H(s * .15, .76, 1.93, .065, .04), H(s * .18, .73, 2.05, .03, .02)], B, 6)        # ears
        # wing: arm up and out from the shoulder, three long pale feathers back
        limb(g, [H(s * .22, .66, 1.08, .09, .22), H(s * .40, .46, 1.34, .075, .20), H(s * .56, .20, 1.54, .06, .19), H(s * .63, .02, 1.60, .04, .17)], B, m)
        for k in range(3):
            up, lo = [], []
            for q in (0, .3, .65, 1):
                x, h, z = .61 + .34 * q, .12 - q * (.90 - .11 * k), 1.70 - .118 * k + .17 * q * q - .05 * q; w = .0585 * (1 - .12 * q)
                up.append((s * x, -h, z + w)); lo.append((s * x, -h, z - w))
            q = lo + up[::-1]
            plate(g, q if s > 0 else q[::-1], (-s * .05, 0, 0), 'brass')
    # legs: front pair stretched forward, hind pair back
    for x, pts in ((-.25, ((.62, .98, .19), (.92, .90, .145), (1.18, .93, .10), (1.33, .97, .115), (1.44, .96, .09))),
                   (.25, ((.62, .92, .19), (.95, .74, .145), (1.22, .62, .10), (1.38, .56, .115), (1.49, .53, .09))),
                   (-.19, ((-.84, .98, .23), (-1.12, .80, .17), (-1.38, .70, .10), (-1.56, .56, .088), (-1.70, .50, .115), (-1.80, .47, .085))),
                   (.19, ((-.84, .94, .23), (-1.08, .66, .17), (-1.34, .47, .10), (-1.50, .28, .088), (-1.63, .20, .115), (-1.73, .17, .085)))):
        limb(g, [H(x, h, z, r * .9, r) for h, z, r in pts], B, m)
    limb(g, [H(0, h, z, r) for h, z, r in ((-1.08, 1.12, .08), (-1.35, 1.16, .066), (-1.56, 1.20, .062), (-1.65, 1.32, .06), (-1.56, 1.45, .056), (-1.38, 1.47, .056), (-1.28, 1.54, .06), (-1.33, 1.63, .055))], B, 7)
    # warrior: legs, tunic, chest
    for s in (-1, 1):
        limb(g, [H(s * .17, .17, 1.24, .10, .15), H(s * .17, .03, 1.42, .12, .13), H(s * .17, .02, 1.78, .16, .17), H(s * .17, .08, 2.04, .145, .155), H(s * .18, .12, 2.18, .17, .18), H(s * .205, .16, 2.58, .22, .235), H(s * .19, .17, 2.90, .21, .23)], B, n)
        limb(g, [H(s * .17, .08, 2.00, .17, .18), H(s * .17, .09, 2.12, .17, .18)], B, n, (0, 0))      # tops of the boots
    limb(g, [H(0, .17, 2.72, .45, .32), H(0, .17, 2.95, .405, .295), H(0, .17, 3.12, .345, .25)], B, n, (0, 0))
    limb(g, [H(0, .17, 3.10, .34, .25), H(0, .18, 3.35, .40, .275), H(0, .19, 3.62, .51, .305), H(0, .18, 3.86, .58, .285), H(0, .16, 4.02, .42, .21), H(0, .15, 4.11, .17, .17)], B, n, (0, 0))
    limb(g, [H(0, .17, 3.08, .37, .275), H(0, .17, 3.20, .37, .275)], 'dark', n, (0, 0))
    for x, h in ((-.20, .405), (0, .445), (.20, .405)):                                               # gold plates of the belt
        g.box(x - .075, -h - .03, 3.09, x + .075, -h + .04, 3.19, 'gold', faces='sewtb')
    q = [(.17 * math.cos(TAU * i / 12), -.505, 3.74 + .17 * math.sin(TAU * i / 12)) for i in range(12)]
    plate(g, q, (0, .06, 0), 'gold')                                                                  # sun disc on the chest
    # face in the opening of the helmet, tall hat with a neck guard
    limb(g, [H(0, .25, 4.13, .085, .10), H(0, .27, 4.22, .115, .125), H(0, .27, 4.36, .135, .135), H(0, .24, 4.47, .13, .13)], B, n, (.3, .3))
    limb(g, [H(0, .405, 4.38, .022, .02), H(0, .425, 4.27, .036, .03)], B, 5)                         # nose
    limb(g, [H(0, .11, 4.08, .25, .21), H(0, .12, 4.24, .235, .205), H(0, .12, 4.44, .235, .22), H(0, .16, 4.53, .225, .25), H(0, .14, 4.78, .185, .195), H(0, .11, 5.06, .12, .13), H(0, .08, 5.30, .068, .072), H(0, .07, 5.42, .042)], 'dark', n, (0, 0))
    limb(g, [H(0, .07, 5.38, .058), H(0, .07, 5.45, .058)], 'gold', 8, (0, 0))
    limb(g, [H(0, .11, 5.50, .05, .05), H(0, .02, 5.53, .062, .058), H(0, -.10, 5.46, .045, .04)], 'gold', 8)       # figurine on the tip
    limb(g, [H(0, .02, 4.24, .20, .06), H(0, -.17, 4.18, .16, .07), H(0, -.36, 4.20, .10, .06), H(0, -.50, 4.17, .08, .055), H(0, -.60, 4.09, .065, .045)], 'dark', m)       # curled neck flap
    for x, h0, h1, z1, w in ((-.12, .36, .325, 5.06, .034), (-.045, .40, .355, 5.14, .034), (.045, .40, .355, 5.14, .034), (.12, .36, .325, 5.06, .034)):     # golden feathers
        plate(g, [(x - w, -h0, 4.62), (x + w, -h0, 4.62), (x * 1.3 + w * 1.2, -h1, 4.90), (x * 1.7, -h1 + .04, z1), (x * 1.3 - w * 1.2, -h1, 4.90)], (0, .03, 0), 'gold')
    plate(g, [(-.17, -.385, 4.49), (.17, -.385, 4.49), (.15, -.40, 4.58), (.05, -.42, 4.65), (-.05, -.42, 4.65), (-.15, -.40, 4.58)], (0, .06, 0), 'gold')
    # right arm with the falcon
    ball(g, (-.545, -.16, 3.87), .215, .24, .215, B, n, 4)
    limb(g, [H(-.56, .16, 3.90, .18, .19), H(-.605, .12, 3.62, .165, .175), H(-.64, .07, 3.35, .13, .14), H(-.59, .27, 3.20, .135, .13), H(-.51, .50, 3.14, .09, .095), H(-.49, .60, 3.12, .115, .115), H(-.485, .69, 3.12, .095, .10)], B, m)
    limb(g, [H(-.48, .60, 3.18, .06, .05), H(-.48, .61, 3.32, .105, .11), H(-.48, .62, 3.52, .14, .15), H(-.48, .63, 3.68, .105, .12), H(-.48, .645, 3.77, .07, .08), H(-.48, .66, 3.84, .065, .075)], B, m)
    limb(g, [H(-.48, .71, 3.83, .032), H(-.48, .78, 3.79, .012)], B, 5)
    limb(g, [H(-.48, .53, 3.38, .07, .035), H(-.48, .49, 3.10, .05, .02)], B, 6)                        # tail feathers
    # left arm with the bow, lowered back
    ball(g, (.545, -.14, 3.87), .215, .24, .215, B, n, 4)
    limb(g, [H(.56, .13, 3.90, .18, .19), H(.62, .02, 3.62, .165, .175), H(.67, -.13, 3.34, .13, .14), H(.70, -.29, 3.05, .13, .135), H(.71, -.43, 2.80, .09, .095), H(.71, -.50, 2.70, .11, .115), H(.71, -.54, 2.60, .085, .09)], B, m)
    q = [(.87, .23 + .18 * math.cos(TAU * i / 10), 3.18 + .21 * math.sin(TAU * i / 10)) for i in range(10)]
    plate(g, q, (-.06, 0, 0), 'dark')                                                                    # elbow guard
    limb(g, [H(x, h, z, r) for x, h, z, r in ((.92, -1.60, 3.43, .02), (.89, -1.45, 3.36, .046), (.83, -1.28, 3.08, .038), (.77, -1.08, 2.87, .04), (.72, -.76, 2.77, .046), (.71, -.50, 2.70, .048), (.71, -.26, 2.60, .046),
                                              (.71, -.05, 2.45, .04), (.71, .18, 2.36, .04), (.70, .40, 2.42, .038), (.70, .54, 2.50, .046), (.70, .68, 2.44, .02))], 'dark', 6)
    # quiver with three arrows on the back, short sword on the left hip
    limb(g, [H(.10, -.14, 3.18, .085, .065), H(.36, -.20, 4.10, .105, .075)], 'dark', 6, (.3, 0))
    for k in range(3):
        x = .33 + .085 * k; g.tube((x, .20, 4.05), (x + .07, .24, 4.40), .014, 4, 'dark')
        plate(g, [(x + .035, .22, 4.27), (x + .075, .23, 4.28), (x + .105, .245, 4.42), (x + .085, .25, 4.53), (x + .055, .245, 4.42)], (0, .02, 0), 'brass')
    limb(g, [H(.41, .16, 3.22, .035, .05), H(.43, .12, 2.95, .035, .055), H(.46, .05, 2.36, .025, .04)], 'dark', 6)


# -- the other bronzes --------------------------------------------------------------------------------------------------------
def rider(g, hi):
    """A naked child on a foal; origin on the top of the pedestal, looks to -Y."""
    n = 12 if hi else 8; m = 8 if hi else 5; B = 'metal'
    H = lambda x, h, z, rx, ry=None: (x, -h, z, rx, ry or rx)
    limb(g, [H(0, -.86, 1.80, .16, .20), H(0, -.70, 1.82, .25, .29), H(0, -.40, 1.78, .27, .33), H(0, 0, 1.72, .28, .37), H(0, .38, 1.80, .27, .40), H(0, .64, 1.80, .23, .33), H(0, .80, 1.78, .13, .20)], B, n)
    limb(g, [H(0, .42, 2.02, .16, .32), H(0, .62, 2.30, .125, .25), H(0, .74, 2.62, .10, .18), H(0, .80, 2.90, .085, .14)], B, n)          # neck
    limb(g, [H(0, .76, 2.98, .09, .12), H(0, .88, 2.93, .10, .145), H(0, 1.04, 2.78, .08, .11), H(0, 1.20, 2.62, .062, .075), H(0, 1.29, 2.54, .06, .065)], B, n)       # head
    limb(g, [H(0, .30, 2.20, .03, .10), H(0, .50, 2.52, .03, .10), H(0, .64, 2.85, .03, .08), H(0, .72, 3.06, .025, .05)], 'dark', 5)       # mane
    for s in (-1, 1):
        limb(g, [H(s * .065, .76, 3.04, .035, .03), H(s * .085, .74, 3.24, .01, .01)], B, 5)
    for x, pts in ((-.17, ((.60, 1.62, .16), (.72, 1.30, .105), (.90, .98, .075), (1.00, .55, .05), (1.06, .18, .05), (1.10, .06, .07), (1.12, 0, .075))),
                   (.17, ((.55, 1.62, .16), (.54, 1.25, .105), (.55, .88, .07), (.52, .48, .048), (.50, .17, .05), (.54, .06, .07), (.56, 0, .075))),
                   (-.17, ((-.62, 1.72, .22), (-.58, 1.32, .15), (-.74, .92, .085), (-.62, .50, .052), (-.52, .17, .052), (-.48, .06, .07), (-.46, 0, .075))),
                   (.17, ((-.64, 1.72, .22), (-.66, 1.32, .15), (-.88, .92, .085), (-.82, .50, .052), (-.76, .17, .052), (-.72, .06, .07), (-.70, 0, .075)))):
        limb(g, [H(x, h, z, r * .85, r) for h, z, r in pts], B, m, (.4, 0))
    limb(g, [H(0, -.86, 1.95, .05), H(0, -1.00, 1.80, .07), H(0, -1.04, 1.50, .08), H(0, -1.00, 1.16, .05)], 'dark', 6)
    # child
    limb(g, [H(0, .02, 2.05, .21, .20), H(0, .0, 2.28, .185, .155), H(0, -.03, 2.55, .22, .155), H(0, -.05, 2.75, .235, .14), H(0, -.04, 2.85, .13, .10), H(0, -.02, 2.95, .08, .08)], B, n)
    ball(g, (0, .02, 3.11), .145, .165, .19, B, n, 5)
    for s in (-1, 1):
        limb(g, [H(s * .15, .05, 2.16, .13, .13), H(s * .31, .24, 2.00, .115, .115), H(s * .34, .25, 1.72, .09, .095), H(s * .32, .17, 1.42, .06, .065), H(s * .32, .27, 1.34, .05, .04)], B, m)
    limb(g, [H(-.25, -.05, 2.74, .085), H(-.33, .00, 2.50, .07), H(-.29, .22, 2.40, .058), H(-.24, .42, 2.46, .055, .03)], B, m)
    limb(g, [H(.25, -.05, 2.74, .085), H(.34, -.03, 2.48, .07), H(.26, .16, 2.30, .058), H(.18, .30, 2.26, .055, .035)], B, m)


def sage(g, hi):
    """The Sage-Sky: an old man in a felt hat, sitting cross-legged."""
    n = 12 if hi else 10; m = 8 if hi else 6; B = 'metal'
    H = lambda x, h, z, rx, ry=None: (x, -h, z, rx, ry or rx)
    limb(g, [H(0, .05, .02, .74, .58), H(0, .08, .20, .84, .68), H(0, .05, .46, .70, .56), H(0, -.10, .78, .50, .42), H(0, -.10, 1.15, .50, .37), H(0, -.06, 1.50, .54, .34), H(0, -.02, 1.72, .46, .28), H(0, .0, 1.86, .19, .18), H(0, .02, 1.94, .13, .14)], B, n, (0, 0))
    for s in (-1, 1):
        limb(g, [H(s * .30, .10, .42, .22, .20), H(s * .66, .42, .46, .20, .19), H(s * .30, .70, .22, .17, .15), H(-s * .05, .74, .15, .12, .10)], B, m)
    ball(g, (0, -.05, 2.12), .175, .20, .24, B, n, 5)
    limb(g, [H(0, .20, 1.98, .10, .05), H(0, .24, 1.72, .06, .035)], B, 6)                                  # beard
    g.revolve([(.17, 2.24), (.44, 2.34), (.40, 2.39), (.21, 2.33), (.17, 2.62), (.10, 2.80), (.03, 2.86)], n, B, 0, -.03, 0, B, B)
    limb(g, [H(-.47, -.02, 1.62, .17), H(-.60, .22, 1.20, .14), H(-.52, .52, .92, .12), H(-.30, .52, 1.28, .085), H(-.13, .36, 1.66, .075), H(-.08, .30, 1.78, .06)], B, m)
    limb(g, [H(.47, -.02, 1.62, .17), H(.62, .14, 1.22, .14), H(.62, .42, .92, .12), H(.38, .66, .74, .09), H(.22, .74, .68, .07)], B, m)
    g.box(-.85, -.80, -.02, .85, .62, .03, 'dark', bottom='dark')


def mother(g, hi):
    """The Mother-Earth: a woman in a long dress and a headscarf, hands at her breast."""
    n = 12 if hi else 10; m = 8 if hi else 6; B = 'metal'
    H = lambda x, h, z, rx, ry=None: (x, -h, z, rx, ry or rx)
    g.box(-.62, -.62, -.02, .62, .62, .03, 'dark'); g.cbox(-.42, -.10, .03, .42, .50, .62, 'dark', .08)
    limb(g, [H(0, .34, .06, .50, .34), H(0, .42, .22, .60, .42), H(0, .40, .50, .56, .46), H(0, .24, .78, .47, .44), H(0, .02, .98, .39, .33), H(0, -.04, 1.25, .37, .28), H(0, -.03, 1.52, .42, .26), H(0, .0, 1.70, .34, .20), H(0, .03, 1.82, .13, .13)], B, n, (.3, 0))
    for s in (-1, 1):
        limb(g, [H(s * .17, .05, .84, .20, .18), H(s * .20, .60, .80, .19, .17), H(s * .19, .72, .52, .15, .16), H(s * .16, .66, .18, .16, .17)], B, m)
    ball(g, (0, -.06, 2.04), .155, .18, .215, B, n, 5)
    limb(g, [H(0, .02, 2.10, .185, .20), H(0, .01, 2.24, .20, .215), H(0, .0, 2.37, .19, .205)], B, n, (0, .35))    # headdress
    limb(g, [H(0, -.10, 2.36, .17, .08), H(0, -.20, 2.05, .20, .09), H(0, -.27, 1.60, .34, .09), H(0, -.32, 1.10, .36, .09), H(0, -.36, .62, .33, .07)], B, m)          # scarf down the back
    limb(g, [H(-.38, -.02, 1.56, .13), H(-.50, .10, 1.20, .12), H(-.36, .34, 1.12, .10), H(-.10, .36, 1.42, .065), H(-.04, .32, 1.52, .055)], B, m)
    limb(g, [H(.38, -.02, 1.56, .13), H(.50, .12, 1.18, .12), H(.30, .40, 1.02, .095), H(.04, .44, 1.08, .065)], B, m)


def pedestal(g, x, y, z0, z1, w, d, r, hi):
    """Round step and a granite block with cut corners that narrows to its foot."""
    n = 28 if hi else 20; h = .38
    g.revolve([(r, z0 - .1), (r, z0 + .14), (r - .28, z0 + h)], n, 'base', x, y, 0, None, 'base')
    c = .26
    oct_ = lambda a, b, z: [(x + px, y + py, z) for px, py in ((-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c))]
    a, b = w / 2, d / 2; z = z0 + h
    g.loft([oct_(a - .12, b - .12, z), oct_(a - .12, b - .12, z + .10), oct_(a, b, z + .24), oct_(a, b, z1 - .06), oct_(a - .05, b - .05, z1)], 'wall', None, 'wall')


# -- granite ------------------------------------------------------------------------------------------------------------------
HORN = [(.02, .50), (.10, .60), (.23, .64), (.33, .73), (.33, .86), (.23, .93), (.13, .88), (.14, .79), (.22, .78)]                  # ram's horn
HORN_WEB = [(.02, .50), (.12, .62), (.31, .69), (.34, .86), (.22, .94), (.13, .85), (.21, .77)]


def stele(g, hi):
    rnd = g.rnd
    sq = lambda s, z: [(-s, -s, z), (s, -s, z), (s, s, z), (-s, s, z)]
    g.revolve([(2.93, Z_TOP - .1), (2.93, Z_TOP + .02), (2.15, Z_PLINTH)], 40 if hi else 28, 'base', cap1='base')
    g.loft([sq(1.40, Z_PLINTH - .02), sq(1.40, 1.77), sq(1.175, 1.77)], ['wall', 'wall'])
    zs = [1.77, 2.75, 3.75, 4.75, 5.70, 6.17]                                                             # foot, stone courses of 1 m
    for a, b in zip(zs, zs[1:]):
        g.loft([sq(1.175, a), sq(1.175, b)], [['wall' if rnd.random() < .6 else 'wall2' for _ in range(4)]])
    g.loft([sq(1.175, 6.17), sq(.98, 6.67), sq(.98, 7.18), sq(.80, 7.18)], ['wall2', 'wall', 'wall'])
    z0, z1 = 7.18, 20.10
    zs = [z0, 7.95] + [8.9 + i for i in range(11)] + [z1]
    for a, b in zip(zs, zs[1:]):                                                                          # shaft: sunk panels between round corners
        g.loft([sq(.88, a), sq(.88, b)], [['wall' if rnd.random() < .55 else 'wall2' for _ in range(4)]])
    prof = [(.19, z0), (.19, z0 + .20), (.14, z0 + .27), (.20, z0 + .36), (.20, z0 + .74), (.14, z0 + .82), (.19, z0 + .92), (.19, z1 - 1.06), (.14, z1 - .96), (.20, z1 - .86), (.20, z1 - .44), (.14, z1 - .34), (.20, z1 - .24), (.20, z1)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.revolve(prof, 12 if hi else 9, 'wall', sx * .79, sy * .79)
    g.loft([sq(.80, z1), sq(.98, z1), sq(.98, 20.63), sq(.70, 20.63)], ['wall', 'wall2', 'wall'])
    # scroll section
    for q in range(4):
        with g.at(rot=90 * q):
            sc = [(.98, 20.63), (.98, 20.82), (.90, 21.0), (.84, 21.25), (.86, 21.5), (.95, 21.72), (.98, 21.88), (.95, 22.02), (.88, 22.09)]
            for (a, za), (b, zb) in zip(sc, sc[1:]):                                                      # corner pieces, .44 .. outline
                g.face([(.44, -.93, za), (a, -.93, za), (b, -.93, zb), (.44, -.93, zb)], 'wall')
                g.face([(-a, -.93, za), (-.44, -.93, za), (-.44, -.93, zb), (-b, -.93, zb)], 'wall')
                g.face([(a, -.93, za), (a, .93, za), (b, .93, zb), (b, -.93, zb)], 'wall')
            g.box(-.44, -.98, 20.63, .44, -.80, 22.09, 'wall2', faces='sew')
    g.loft([sq(.70, 22.09), sq(.98, 22.09), sq(.98, 22.65), sq(.70, 22.65)], ['wall', 'wall', 'wall'])
    # four medallions: two crossed drums
    n = 28 if hi else 20; zc, r = 23.625, .965
    for ax in (0, 1):
        P = lambda t, e: ((r * math.cos(t), e, zc + r * math.sin(t)) if ax == 0 else (e, r * math.cos(t), zc + r * math.sin(t)))
        A = [P(TAU * i / n, -.97) for i in range(n)]; B = [P(TAU * i / n, .97) for i in range(n)]
        if ax: A, B = B, A
        for i in range(n):
            j = (i + 1) % n; g.face([A[j], A[i], B[i], B[j]], 'wall2')
        g.face(A, 'wall'); g.face(B[::-1], 'wall')
    g.loft([sq(.70, 24.60), sq(.86, 24.60), sq(.98, 24.74), sq(.98, 25.14), sq(.93, 25.14), sq(.93, 25.18), sq(.98, 25.18), sq(.98, 25.52), sq(.80, 25.77), sq(.60, 25.77), sq(.60, 27.42)], ['wall', 'wall', 'wall2', 'dark', 'dark', 'dark', 'wall', 'wall', 'wall', 'wall2'])
    # neck: a hanging pad on every face, a slot at the corners
    pad = [(.60, 27.42), (.88, 27.42), (.97, 27.33), (1.0, 27.18), (.95, 27.04), (.83, 26.97), (.80, 26.84), (.86, 26.50), (.94, 26.22), (1.0, 26.02), (.98, 25.88), (.91, 25.79), (.60, 25.77)]
    for q in range(4):
        with g.at(rot=90 * q):
            for (a, za), (b, zb) in zip(pad[1:-1], pad[2:]):
                w0, w1 = [.50 + .06 * max(0, min(1, (26.9 - z) / 1.0)) for z in (za, zb)]
                g.face([(-w1, -b, zb), (w1, -b, zb), (w0, -a, za), (-w0, -a, za)], 'wall')
            for s in (-1, 1):
                out = [(s * (.50 + .06 * max(0, min(1, (26.9 - z) / 1.0))), -d, z) for d, z in pad]
                g.face(out if s < 0 else out[::-1], 'wall')
    # top slab with soft edges
    prof = [(.80, 27.42), (.90, 27.44), (.96, 27.52), (.98, 27.64), (.96, 27.76), (.91, 27.86), (.82, Z_SLAB)]
    rq = lambda s, z: [(x, y, z) for x, y in ((-s + .1, -s), (s - .1, -s), (s, -s + .1), (s, s - .1), (s - .1, s), (-s + .1, s), (-s, s - .1), (-s, -s + .1))]
    g.loft([rq(s, z) for s, z in prof], 'wall', 'wall', 'wall')
    # inlaid ornament
    for q in range(4):
        with g.at(rot=90 * q):
            e = .055
            at = lambda u, v: (u, -.88 - e, v)
            for k in range(12):
                z = 7.55 + k * 1.03
                for su in (-1, 1):
                    for sv in (-1, 1):
                        pts = [(su * u, z + .5 + sv * (v - .5) * .98) for u, v in (HORN if hi else HORN_WEB)]
                        ribbon(g, at, pts if su * sv > 0 else pts[::-1], .045, 'trim')
                g.face([at(-.07, z + .5), at(0, z + .41), at(.07, z + .5), at(0, z + .59)], 'trim')
            for s in (-1, 1):
                ribbon(g, at, [(s * .425, 7.50), (s * .425, 19.95)], .035, 'trim')
            at = lambda u, v: (u, -1.175 - e, v)                                                          # lattice on the foot
            ribbon(g, at, [(-.58, 3.25), (.58, 3.25), (.58, 5.70), (-.58, 5.70), (-.58, 3.25)], .05, 'trim')
            for k in range(4):
                z = 3.42 + k * .56
                for s in (-1, 1):
                    ribbon(g, at, [(s * u, z + v) for u, v in ((.06, .0), (.06, .44), (.44, .44), (.44, .27), (.22, .27), (.22, .10), (.44, .10), (.44, .0))], .045, 'trim')
            at = lambda u, v: (u, -.97 - e, zc + v)                                                       # medallion
            ring = lambda r, n: [(r * math.cos(TAU * i / n), r * math.sin(TAU * i / n)) for i in range(n + 1)]
            ribbon(g, at, ring(.84, 24), .05, 'trim'); ribbon(g, at, ring(.24, 12), .05, 'trim')
            for i in range(12):
                a = TAU * i / 12 + .13; bend = .35 if q % 2 else 0
                ribbon(g, at, [(.29 * math.cos(a), .29 * math.sin(a)), (.55 * math.cos(a + bend * .5), .55 * math.sin(a + bend * .5)), (.79 * math.cos(a + bend), .79 * math.sin(a + bend))], .06, 'trim')
            at = lambda u, v: (u, -1.03, v)
            for s in (-1, 1):
                ribbon(g, at, [(s * u * .8, 25.98 + (v - .5) * .6) for u, v in HORN], .04, 'trim') if hi else None
    # open bronze book at the foot
    for s in (-1, 1):
        plate(g, [(0, -1.62, 1.56), (s * .42, -1.66, 1.62), (s * .40, -1.44, 1.86), (0, -1.40, 1.78)][::s], (0, .05, -.04), 'dark')


def ring_of(r, bumps=(), n=72):
    """Angles and radii of a circle joined with the round bulges (cx, cy, radius) under the statues."""
    A = [TAU * i / n for i in range(n)]
    for cx, cy, b in bumps:                                                                               # exact corners where bulge and circle meet
        D = math.hypot(cx, cy); t = math.atan2(cy, cx); c = (D * D + r * r - b * b) / (2 * D * r)
        if abs(c) < 1:
            A += [(t + math.acos(c)) % TAU, (t - math.acos(c)) % TAU]
    out = []
    for a in sorted(A):
        k = r
        for cx, cy, b in bumps:
            p = cx * math.cos(a) + cy * math.sin(a); q = p * p - (cx * cx + cy * cy - b * b)
            if q > 0: k = max(k, p + math.sqrt(q))
        out.append((k * math.cos(a), k * math.sin(a)))
    return out


def platforms(g, hi):
    bumps = [(s * x, y, 2.35) for x, y in (RIDER, SEAT) for s in (-1, 1)]
    def steps(radii, z1, z0, n, bumps=(), mats=('stone', 'concrete')):
        """Round steps going down from z1 to z0; radii from the top edge to the lowest one."""
        k = len(radii); h = (z1 - z0) / k; rings = []
        # every ring must have the same angles: take the union over all radii
        ang = {round(math.atan2(y, x) % TAU, 5) for r in radii for x, y in ring_of(r, bumps, n)}
        ang = sorted(ang | {round((math.atan2(cy, cx) + math.asin(b / math.hypot(cx, cy)) * math.sin(j * .3)) % TAU, 5) for cx, cy, b in bumps for j in range(-5, 6)})
        def ring(r, z):
            o = []
            for a in ang:
                q = r
                for cx, cy, b in bumps:
                    p = cx * math.cos(a) + cy * math.sin(a); d = p * p - (cx * cx + cy * cy - b * b)
                    if d > 0: q = max(q, p + math.sqrt(d))
                o.append((q * math.cos(a), q * math.sin(a), z))
            return o
        for i, r in enumerate(radii):
            z = z1 - i * h
            rings.append((ring(r, z), 'top' if i else None)); rings.append((ring(r, z - h if i < k - 1 else z0 - .1), 'riser'))
        g.face(rings[0][0], mats[0])
        for (a, _), (b, kind) in zip(rings, rings[1:]):
            g.loft([b, a], mats[1] if kind == 'riser' else mats[0])
    steps([8.75, 9.08, 9.41, 9.74], Z_TOP, Z_LOW, 64 if hi else 48)
    steps([12.15, 12.52, 12.89, 13.26], Z_LOW, Z_PLAZA, 64 if hi else 48, bumps)
    # the square of the monument: three steps down on the city side, a kerb on the street side
    n = 96 if hi else 64; R = 21.7; A = [TAU * i / n for i in range(n)]
    wide = lambda a: max(0.0, min(1.0, math.sin(a) * 5))                                                 # the steps run out into the kerb
    ring = lambda k, z: [((R + .42 * k * wide(a)) * math.cos(a), (R + .42 * k * wide(a)) * math.sin(a), Z_PLAZA - (Z_PLAZA - z) * min(1, wide(a) * 4)) for a in A]
    top = ring(0, Z_PLAZA); g.face(top, 'stone'); rings = [top]
    for k in range(3):
        rings.append(ring(k, Z_PLAZA - .15 * (k + 1)))
        if k < 2: rings.append(ring(k + 1, Z_PLAZA - .15 * (k + 1)))
    rings.append([(x, y, -2) for x, y, _ in rings[-1]])
    g.loft(rings[::-1], ['concrete', 'concrete', 'stone', 'concrete', 'stone', 'concrete'])


# silhouettes of the reliefs, metres
MAN = [(-.20, 0), (.20, 0), (.19, .35), (.15, .62), (.21, .78), (.17, .93), (.07, .98), (.085, 1.08), (.07, 1.14), (.02, 1.30), (-.02, 1.30), (-.07, 1.14), (-.085, 1.08), (-.07, .98), (-.17, .93), (-.21, .78), (-.15, .62), (-.19, .35)]
WISE = [(-.42, 0), (.42, 0), (.45, .12), (.31, .25), (.25, .50), (.18, .63), (.07, .67), (.08, .74), (.18, .77), (.07, .83), (.025, .99), (-.025, .99), (-.07, .83), (-.18, .77), (-.08, .74), (-.07, .67), (-.18, .63), (-.25, .50), (-.31, .25), (-.45, .12)]
KNEEL = [(-.40, 0), (.30, 0), (.36, .14), (.22, .40), (.10, .52), (.02, .64), (.0, .76), (-.07, .80), (-.14, .74), (-.13, .62), (-.30, .52), (-.36, .44), (-.18, .40), (-.16, .28), (-.42, .14)]
HORSE = [(-.72, 0), (-.62, 0), (-.50, .32), (-.20, .42), (.20, .42), (.34, .22), (.54, .08), (.61, .15), (.46, .34), (.45, .54), (.58, .78), (.73, .70), (.80, .78), (.66, .97), (.53, 1.02), (.34, .78), (.14, .73), (.16, .95), (.32, 1.02), (.29, 1.09), (.09, 1.12), (.08, 1.25), (.02, 1.42), (-.03, 1.42), (-.09, 1.25), (-.08, 1.13), (-.18, 1.05), (-.18, .74), (-.46, .74), (-.63, .66), (-.86, .38), (-.78, .36), (-.62, .46), (-.66, .28)]
TREE = [(-.10, 0), (.10, 0), (.07, .70), (.34, 1.10), (.52, 1.16), (.50, 1.24), (.26, 1.20), (.06, .96), (.03, 1.36), (-.05, 1.36), (-.06, .96), (-.28, 1.24), (-.50, 1.30), (-.50, 1.22), (-.32, 1.12), (-.08, .70)]
FLAG = [(-.025, 0), (.025, 0), (.025, .90), (.55, .98), (.50, 1.14), (.55, 1.32), (.025, 1.26), (-.025, 1.38)]
CROWD = [(-1.56, 1.22), (1.56, 1.22), (1.56, 1.28)] + [(x + dx, 1.28 + dz * k) for x, k in ((1.30, 1.0), (.98, .86), (.70, 1.05), (.36, .92), (.02, 1.0), (-.32, .88), (-.68, 1.04), (-1.02, .94), (-1.32, .84))
                                                               for dx, dz in ((.11, 0), (.09, .22), (.04, .27), (.045, .38), (-.045, .38), (-.04, .27), (-.09, .22), (-.11, 0))] + [(-1.56, 1.28)]
DRAPE = [(-.62, 1.62), (-.60, 1.05), (-.52, 1.05), (-.46, 1.40), (-.24, 1.28), (0, 1.44), (.24, 1.28), (.46, 1.40), (.52, 1.05), (.60, 1.05), (.62, 1.62)]
PANELS = [                                                       # (outline, u, scale, mirrored)
    [(DRAPE, 0, 1.08, 1), (WISE, 0, 1.32, 1), (KNEEL, -.86, 1.20, -1), (KNEEL, .80, 1.10, 1), (MAN, 1.34, 1.24, 1), (MAN, -1.36, 1.27, 1)],
    [(CROWD, 0, 1.0, 1), (HORSE, .16, 1.10, 1), (MAN, -.92, 1.02, 1), (MAN, -1.34, 1.16, 1), (KNEEL, 1.22, 1.15, 1)],
    [(FLAG, -1.42, 1.22, 1), (FLAG, .56, 1.24, 1), (MAN, -.98, 1.22, 1), (MAN, -.46, 1.10, 1), (MAN, .06, 1.24, 1), (WISE, .86, 1.10, 1), (MAN, 1.38, 1.12, 1)],
    [(TREE, -.06, 1.24, 1), (WISE, -.70, 1.18, 1), (MAN, .62, 1.26, 1), (KNEEL, 1.20, 1.18, 1), (MAN, -1.40, 1.06, 1), (CROWD, 0, 1.0, 1)],
    [(HORSE, -.80, 1.06, 1), (HORSE, .84, 1.00, -1), (FLAG, -.02, 1.20, 1), (WISE, .04, .86, 1), (CROWD, 0, 1.0, 1)],
]


def walls(g, hi):
    """Two arcs of six granite pillars with five bronze panels each, on a stepped base."""
    for side in (-1, 1):
        a0, a1 = WALL_A0 - 3.2, WALL_A0 + 5 * WALL_DA + 3.2
        P = lambda r, a, z: (side * r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), z)
        F = lambda pts, m: g.face(pts if side > 0 else pts[::-1], m)
        k = 16 if hi else 10
        for i in range(3):                                                                               # steps on the inner side and at both ends
            r0, r1, b0, b1 = 18.05 + .36 * i, 20.9, a0 - 1.1 * (2 - i), a1 + 1.1 * (2 - i); z0, z1 = Z_PLAZA + .12 * i - (.05 if i == 0 else 0), Z_PLAZA + .12 * (i + 1)
            A = [b0 + (b1 - b0) * j / k for j in range(k + 1)]
            r2 = 18.05 + .36 * (i + 1) if i < 2 else r1
            for p, q in zip(A, A[1:]):
                F([P(r0, q, z0), P(r0, p, z0), P(r0, p, z1), P(r0, q, z1)], 'concrete'); F([P(r1, p, z0), P(r1, q, z0), P(r1, q, z1), P(r1, p, z1)], 'concrete')
                F([P(r0, p, z1), P(r1, p, z1), P(r1, q, z1), P(r0, q, z1)] if i == 2 else [P(r0, p, z1), P(r2 + .02, p, z1), P(r2 + .02, q, z1), P(r0, q, z1)], 'stone')
            F([P(r0, b0, z0), P(r1, b0, z0), P(r1, b0, z1), P(r0, b0, z1)], 'concrete'); F([P(r1, b1, z0), P(r0, b1, z0), P(r0, b1, z1), P(r1, b1, z1)], 'concrete')
            if i < 2:                                                                                    # treads at the two ends
                F([P(r2, b0, z1), P(r1, b0, z1), P(r1, b0 + 1.12, z1), P(r2, b0 + 1.12, z1)], 'stone'); F([P(r2, b1 - 1.12, z1), P(r1, b1 - 1.12, z1), P(r1, b1, z1), P(r2, b1, z1)], 'stone')
        z = Z_PLAZA + .36
        for i in range(6):
            a = WALL_A0 + i * WALL_DA; x, y, _ = P(WALL_R, a, 0)
            with g.at(x, y, z, (90 + a) if side > 0 else (270 - a)):                                      # local -Y looks to the stele or away from it
                g.cbox(-.43, -.29, 0, .43, .29, .52, 'door', .04, bottom=False)
                g.cbox(-.38, -.25, .52, .38, .25, 2.02, 'door', .03, bottom=False)
                for zz, w, h in ((2.02, .42, .09), (2.11, .36, .08), (2.19, .42, .09)):
                    g.box(-w, -w + .14, zz, w, w - .14, zz + h, 'door', faces='nsewtb')
                m = 14 if hi else 10
                arc = [(-.42, 2.28), (.42, 2.28)] + [(.42 * math.cos(math.pi * j / m), 2.46 + .42 * math.sin(math.pi * j / m)) for j in range(m + 1)]
                plate(g, [(u, -.27, v) for u, v in arc], (0, .54, 0), 'door')
                for s in (-1, 1):
                    at = (lambda s: lambda u, v: (u * -s, s * .315, v))(s)
                    ribbon(g, at, [(.20 * math.cos(TAU * j / 10), 2.50 + .20 * math.sin(TAU * j / 10)) for j in range(11)], .045, 'trim')
                    at = (lambda s: lambda u, v: (u * -s, s * .29, v))(s)
                    ribbon(g, at, [(-.29, .62), (.29, .62), (.29, 1.92), (-.29, 1.92), (-.29, .62)], .035, 'trim')
        for i in range(5):
            a = WALL_A0 + (i + .5) * WALL_DA; r = WALL_R * math.cos(math.radians(WALL_DA / 2)); x, y, _ = P(r, a, 0); w = WALL_R * math.sin(math.radians(WALL_DA / 2)) - .40
            with g.at(x, y, z, (90 + a) if side > 0 else (270 - a)):
                g.box(-w, -.24, 0, w, .24, .15, 'door', faces='nst'); g.box(-w, -.17, .15, w, .17, .36, 'wall2', faces='ns'); g.box(-w, -.24, .36, w, .24, .50, 'door', faces='nstb')
                for k in range(5):
                    u = -w + .18 + (2 * w - .36) * k / 4
                    g.box(u - .13, -.22, .15, u + .13, .22, .36, 'door', faces='nsew')
                b = .50; f = w - .05                                                                      # bronze frame with an arch in the middle
                top = [(-f, b), (-f, b + 1.52), (-f + .14, b + 1.70), (-.62, b + 1.70), (-.46, b + 1.84), (-.24, b + 1.96), (0, b + 2.0), (.24, b + 1.96), (.46, b + 1.84), (.62, b + 1.70), (f - .14, b + 1.70), (f, b + 1.52), (f, b)]
                rings = []
                for p in range(len(top)):
                    (u0, v0), (u1, v1) = top[max(0, p - 1)], top[min(len(top) - 1, p + 1)]; L = math.hypot(u1 - u0, v1 - v0); nx, nz = (v1 - v0) / L * .055, -(u1 - u0) / L * .055; u, v = top[p]
                    rings.append([(u - nx, -.08, v - nz), (u - nx, .08, v - nz), (u + nx, .08, v + nz), (u + nx, -.08, v + nz)])
                g.loft(rings, 'dark')
                g.box(-f, -.10, b, f, .10, b + .09, 'dark', faces='nst')
                for j, (out, u, sc, mir) in enumerate(PANELS[(i if side > 0 else 4 - i)]):
                    k = f / 1.62
                    pts = [((u + p[0] * sc * mir) * k, -.075 + .012 * j, b + .06 + p[1] * sc) for p in out]
                    pts = pts if mir > 0 else pts[::-1]
                    if out is CROWD:
                        g.face(pts, 'dark'); g.face([(x_, y_ + .05, z_) for x_, y_, z_ in pts][::-1], 'dark')
                    else:
                        plate(g, pts, (0, .11 - .006 * j, 0), 'metal' if out not in (DRAPE, TREE) else 'dark')


def build(hi=False):
    g = Geo(5)
    platforms(g, hi)
    stele(g, hi)
    with g.at(z=Z_SLAB):
        warrior(g, hi)
    for s in (-1, 1):
        pedestal(g, s * RIDER[0], RIDER[1], Z_LOW, 1.82, 1.55, 2.35, 1.42, hi)
        g.box(s * RIDER[0] - .62, RIDER[1] - 1.12, 1.82, s * RIDER[0] + .62, RIDER[1] + 1.12, 1.88, 'dark', faces='nsewt')
        with g.at(s * RIDER[0], RIDER[1] + .08, 1.88):
            rider(g, hi)
        pedestal(g, s * SEAT[0], SEAT[1], Z_LOW, 2.48, 1.62, 1.62, 1.22, hi)
    with g.at(-SEAT[0], SEAT[1], 2.51, 14):
        sage(g, hi)
    with g.at(SEAT[0], SEAT[1], 2.51, -38):
        mother(g, hi)
    walls(g, hi)
    return g
