"""Medeu ice rink (1972) in the gorge above Almaty, as it stood in 2022..2025, before the reconstruction.

An oval of ice between four stands, open to the city: a round granite bowl with stairs on both sides, a curved slab with
two bronze skaters, 19 flags, a three-sided pylon with the name of the stadium, seven lattice masts with floodlights.

The plan is OpenStreetMap's, the heights were measured on six photos solved together with it (see SOURCES.md).
The front (-Y) looks down the gorge, to the city; +X is the hill, -X the river. z = 0 inside the model is the ice;
the whole model stands LIFT metres higher, because the elevation grid of the map runs evenly through the rink.
"""
import math
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from kit import Geo, TAU, area, ccw, offset

ID = 'medeu'
LIFT = 9.0
META = dict(name_kk='Медеу мұз айдыны', name_ru='Каток Медеу', name_en='Medeu ice rink', lat=43.157472025, lon=77.05906575, rotation_deg=219.409, height_m=54.0,
            osm_ids=['way/171504550', 'way/1453886186'])
COLD = '#cfe2ff'
COLOURS = {'ice': ('#d3e7f1', 0, .22, COLD, .42), 'snow': ('#eef3f7', 0, .9, COLD, .25), 'dark': ('#54565a', 0, .92, None, 0), 'concrete': ('#b4b5b2', 0, .85, None, 0), 'floodlit': ('#c3c5c4', 0, .8, COLD, .30),
           'stone': ('#8a6158', 0, .7, None, 0), 'steps': ('#6a3431', 0, .8, None, 0), 'wood': ('#85593d', 0, .7, None, 0), 'wall': ('#d9cdb4', 0, .85, None, 0), 'white': ('#dfe1df', 0, .75, None, 0),
           'bronze': ('#26262a', .55, .42, None, 0), 'red': ('#c02a24', 0, .5, '#ff3a2c', .12), 'roof': ('#8d9093', 0, .9, None, 0), 'metal': ('#a9b0b5', .45, .5, None, 0), 'bench': ('#74604f', 0, .8, None, 0),
           'blue': ('#1f7fc4', 0, .6, None, 0), 'gold': ('#f0c22e', 0, .6, None, 0), 'floodlight': ('#eef3ff', 0, .4, '#dbe8ff', 7.0), 'ground': ('#5c644c', 0, 1, None, 0), 'glass': ('#33434f', .2, .2, None, 0),
           'window_lit': ('#3d4c57', .1, .25, '#ffcf8c', 1.1)}
SMOOTH = 22
TERRAIN = True                                                  # the sheet shows it on the elevation grid of the map
Z = LIFT
SHOTS = {
    'front': dict(az=2, el=0, z=Z - 11, target=(-14, -100, Z + 8), dist=165, lens=33, shift=True, size=(1300, 640), sun=35),
    'side': dict(az=-62, el=0, z=Z - 9, target=(-56, -40, Z + 14), dist=120, lens=30, shift=True, size=(1000, 640), sun=70),
    'quarter': dict(az=-24.8, el=11.5, target=(0, -62, Z + 3), dist=112, lens=20.5, size=(1280, 760), sun=-60),
    'top': dict(target=(0, -14, 0), dist=420, lens=52, size=(760, 760)),
    'night': dict(az=-19, el=12, target=(4, -50, Z + 6), dist=165, lens=26, size=(1280, 760), night=True),
    'close': dict(az=8, el=0, z=Z - 11.8, target=(-13, -104, Z + 7), dist=62, lens=23, shift=True, size=(1100, 720), sun=30),
    'back': dict(az=173, el=13, target=(0, 20, Z), dist=260, lens=38, size=(1100, 700), sun=60),
    'air': dict(az=2, el=29, target=(0, -8, Z), dist=330, lens=48, size=(1000, 860), sun=-50),
}

# -- parameters, metres and degrees; z = 0 is the ice --------------------------------------------------------------------------
C0, C1 = (0, -56), (0, 56)                                      # centres of the two bends
R_ICE, R_ISLE = 35.5, 20.0
STREET = -13.5                                                  # pavement in front of the building
R_BOWL, BOWL, Z_BOWL, BOWL_ROWS = 47.6, (203.3, 286.0), (-9.0, .4), 5   # front wall: radius, angles, height of the relief
STAIR_L = dict(r=(47.6, 53.2), th=.5, fl=[(203.3, 210.7, 0, -3.2), (213.8, 219.5, -3.2, -6.2), (223.0, 229.5, -6.2, -9.0)], rails=(50.4,),
               top=[(203.3, 1.55), (211.0, -1.9), (214.0, -1.9), (220.5, -4.7), (223.7, -4.7), (230.3, -7.6)])
STAIR_R = dict(r=(47.6, 60.0), th=.5, fl=[(286.0, 278.5, 0, -3.4), (274.5, 268.0, -3.4, -6.4), (264.5, 258.5, -6.4, -9.0)], rails=(50.6, 53.8, 57.0),
               top=[(286.0, 1.3), (277.9, -2.1), (274.0, -2.1), (267.7, -5.0), (264.2, -5.0), (257.7, -7.9)])
SLAB = dict(r=48.3, x=(-13.5, 13.7), z=(4.4, 14.62), back=-100.0)
TERRACE = [(-6.3, -115.8), (-7.5, -129.4), (-12.1, -128.7), (-18.3, -127.4), (-22.9, -126.2), (-27.6, -124.6), (-31.7, -122.8), (-35.7, -120.4), (-43.2, -116.0), (-48.3, -113.3), (-54.2, -111.4),
           (-59.2, -110.6), (-64.6, -110.3), (-69.7, -110.7), (-74.6, -111.5), (-80.1, -113.4), (-87.4, -116.2), (-93.4, -103.2)]
TERRACE_IN = [(-89.5, -101.2), (-85.2, -99.5), (-80.2, -97.9), (-73.4, -96.2), (-69.2, -95.5), (-63.7, -95.3), (-57.9, -95.7), (-52.3, -96.5), (-46.9, -98.0), (-42.0, -100.0), (-38.6, -101.6)]
Z_TER = (-9.0, -7.8)
KIOSK = [(-31.33, -105.05), (-19.99, -111.35), (-17.27, -106.34), (-28.31, -100.25)]
HALL_IN = [(44.6, -71.6), (44.3, -77.5), (42.4, -85.4), (38.9, -91.6), (33.4, -100.8), (27.2, -106.8), (21.1, -110.6), (15.4, -113.5)]                       # curved building, rink side
HALL_OUT = [(19.7, -122.9), (25.8, -119.2), (30.6, -116.8), (34.4, -114.4), (37.7, -111.7), (40.8, -108.3), (43.2, -105.5), (45.9, -101.6), (47.8, -98.2), (49.3, -95.1), (51.0, -91.0), (52.4, -87.4),
            (53.4, -83.2), (54.2, -79.2), (54.7, -74.8), (55.0, -70.8)]
Z_HALL = 7.2
SLOPE_WALL = [(19.7, -122.9, .8), (20.7, -125.2, -1.2), (22.3, -128.7, -5.75), (24.05, -132.5, -10.6), (25.1, -134.9, -13.5)]                                 # retaining wall that goes on from the end wall
RIGHT = dict(y=(-69.0, 56.6), low=(40.5, 1.4, 48.7, 6.7, 10), up=(48.8, 11.4, 57.2, 17.3, 10), out=57.5, deck=59.9, aisles=(36.7, 14.7, -5.5, -28.3, -53.4), aisles_up=(37.0, 14.7, -5.7, -28.8, -53.0))
LEFT = dict(y=(-38.0, 57.8), low=(40.7, 1.4, 49.3, 7.0, 11), canopies=(23.5, -5.2))
GALLERY = dict(y=(-62.7, 52.0), x=(-55.5, -48.9), z=(8.8, 10.5, 11.7, 13.4))                                 # floor, windows, roof edge
SHELF = dict(y=(-65.0, 56.0), x=(-57.4, -57.95, -57.2), z=(4.9, 5.75, 7.9), wall=-53.2, lean=.24, bays=22)             # x: top edge, foot of a bay at its near and far end
BACK = dict(r=(39.5, 50.0), z=(1.6, 8.0), n=12, out=55.4, top=9.5, a=(1.0, 171.5), aisles=(33.6, 60.9, 122.5, 149.6), box=88.3)
PAVILION = [(-49.5, -62.0), (-39.0, -62.0), (-40.2, -40.8), (-40.3, -38.2), (-43.2, -35.1), (-45.8, -32.0), (-49.5, -32.0)]
PYLON = [(-53.07, -76.08), (-49.07, -76.81), (-50.7, -73.0)]
Z_PYLON, SEAM = (-9.6, 44.4), 1.57
SIGN = dict(u=(4.25, 6.4), z=(31.9, 43.85), d=1.35)
MASTS = [(67.6, -73.7, 10.8, 35.3), (67.2, -26.8, 10.8, 36.4), (66.8, 20.2, 10.8, 37.4), (66.4, 67.1, 9.0, 38.3), (-66.7, -24.9, -10.7, 35.6), (-66.8, 22.0, -3.0, 35.9), (-66.2, 69.2, 3.6, 36.9)]   # x, y, ground, foot of the lamps
DECK = [(-53.2, -65.05), (-53.1, -67.8), (-52.5, -70.3), (-51.8, -72.9), (-50.7, -73.0)]                                                                     # edge of the ring between the left stand and the pylon
FLAGS = dict(n=19, a0=208.5, step=2.36, top=13.6)


def on(r, a, c=C0):
    return c[0] + r * math.cos(math.radians(a)), c[1] + r * math.sin(math.radians(a))


def arc(r, a0, a1, n, c=C0):
    return [on(r, a0 + (a1 - a0) * i / n, c) for i in range(n + 1)]


def flat(g, outer, z, mat, holes=(), up=True):
    """Horizontal polygon with holes."""
    pts = [p for l in (outer, *holes) for p in l]
    for t in tessellate_polygon([[Vector((*p, 0)) for p in l] for l in (outer, *holes)]):
        q = [pts[i] for i in t]
        g.face([(*p, z) for p in (q if (area(q) > 0) == up else q[::-1])], mat)


def skin(g, A, B, mat):
    """Quads between two 3D polylines; the outside is on the right hand when B lies above A."""
    for i in range(len(A) - 1):
        q = [p for k, p in enumerate((A[i], A[i + 1], B[i + 1], B[i]))]
        q = [p for k, p in enumerate(q) if (Vector(p) - Vector(q[k - 1])).length > 1e-4]
        if len(q) > 2: g.face(q, mat if isinstance(mat, str) else mat[i % len(mat)])


def wall(g, line, z0, z1, mat):
    """Upright wall along a plan line (outside on the right hand); z0 and z1 may be lists."""
    lift = lambda z: [(*p, z[i] if isinstance(z, (list, tuple)) else z) for i, p in enumerate(line)]
    skin(g, lift(z0), lift(z1), mat)


def ext(g, poly, v, mat, side=None, back=False, skip=()):
    """Plate: polygon seen counter-clockwise from the front, thickness v points away from the viewer."""
    q = [tuple(Vector(p) + Vector(v)) for p in poly]; n = len(poly)
    g.face(poly, mat)
    if back: g.face(q[::-1], mat)
    for i in range(n):
        j = (i + 1) % n
        if i not in skip: g.face([poly[j], poly[i], q[i], q[j]], side or mat)


def curb(g, line, w, z, h, mat):
    """Coping on a wall line: w = (inner, outer) offsets to the right, z = height of its top per point, h thickness."""
    n = len(line); D = []
    for i, p in enumerate(line):
        a, b = Vector(line[max(0, i - 1)]), Vector(line[min(n - 1, i + 1)]); d = (b - a).normalized(); D.append((d.y, -d.x))
    P = lambda k, dz: [(p[0] + D[i][0] * w[k], p[1] + D[i][1] * w[k], z[i] + dz) for i, p in enumerate(line)]
    skin(g, P(1, -h), P(1, 0), mat); skin(g, P(1, 0), P(0, 0), mat); skin(g, P(0, 0), P(0, -h), mat); skin(g, P(0, -h), P(1, -h), mat)


def ribbon(g, p, q, w, mat, up=(0, 0, 1)):
    """Flat bar (seen from both sides)."""
    p, q = Vector(p), Vector(q); s = (q - p).cross(Vector(up)); s = (s.normalized() if s.length > 1e-6 else Vector((1, 0, 0))) * w / 2
    g.face([tuple(p - s), tuple(p + s), tuple(q + s), tuple(q - s)], mat)


# -- ground, ice and the front bowl --------------------------------------------------------------------------------------------
def ice(g, hi):
    n = 36 if hi else 20
    g.face([(35.5, -56, 0), (35.5, 56, 0), (20, 57, 0), (-20, 57, 0), (-35.5, 56, 0), (-35.5, -56, 0), (-20, -57, 0), (20, -57, 0)], 'ice')
    for s in (1, -1):
        with g.at(rot=0 if s > 0 else 180):
            isle, edge, bank = arc(R_ISLE, 0, 180, n, (0, 57)), arc(R_ICE, 0, 180, n, C1), arc(R_ICE + 1.6, 0, 180, n, C1)
            for i in range(n):
                g.face([(*isle[i], 0), (*edge[i], 0), (*edge[i + 1], 0), (*isle[i + 1], 0)], 'ice'); g.face([(*edge[i], 0), (*bank[i], .0), (*bank[i + 1], .0), (*edge[i + 1], 0)], 'snow')
            g.face([(*p, 0) for p in isle], 'snow' if s > 0 else 'dark')                                             # in winter the front one is a cafe
            g.face([(35.5, -56, 0), (37.1, -56, 0), (37.1, 56, 0), (35.5, 56, 0)], 'snow')
    bank = arc(R_ICE + 1.6, 0, 180, n, C1) + arc(R_ICE + 1.6, 180, 360, n)
    A = STAIR_R['fl'][0][0]
    outer = [(40.5, 56.0), *arc(39.5, 1, 171.5, n, C1), (-50.0, 63.5), (-50.0, 57.8), (-40.7, 57.8), (-40.7, -38), (-40.3, -38.2), (-40.2, -40.8), (-39.0, -62.0), (-43.9, -62.0), (-43.9, -65.05), *DECK, PYLON[1],
             on(53.2, BOWL[0]), *arc(R_BOWL - .9, BOWL[0], BOWL[1], 37), on(60.0, A), HALL_IN[-1], *HALL_IN[-2::-1], (44.6, -69), (40.5, -69)]
    flat(g, outer, 0, 'concrete', [bank])


def stair_z(s, a):
    """Height of the steps at angle a, None beside the stairs."""
    k = sorted(p for a0, a1, z0, z1 in s['fl'] for p in ((a0, z0), (a1, z1)))
    if not k[0][0] <= a <= k[-1][0]: return None
    for (a0, z0), (a1, z1) in zip(k, k[1:]):
        if a0 <= a <= a1: return z0 + (z1 - z0) * (a - a0) / max(1e-6, a1 - a0)


def bowl(g, hi):
    """Front wall with its relief of wedges, granite coping, flags."""
    n = 37; da = (BOWL[1] - BOWL[0]) / n; z0, z1 = Z_BOWL; h = (z1 - z0) / BOWL_ROWS
    P = lambda a, z, d=0: (*on(R_BOWL + d, a), z)
    for i in range(n):
        a, b = BOWL[0] + da * i, BOWL[0] + da * (i + 1)
        st = [z for z in (stair_z(STAIR_L, (a + b) / 2), stair_z(STAIR_R, (a + b) / 2)) if z is not None]; low = st[0] if st else -99
        for j in range(BOWL_ROWS):
            za, zb = z0 + h * j, z0 + h * (j + 1)
            if zb < low - .2: continue
            uv = [(g.rnd.random(), j / BOWL_ROWS)] * 4
            for k, m in ([(0, 1)] if g.rnd.random() < .6 else [(0, 2), (1, 2)]):
                l, r = a + da * k / m, a + da * (k + 1) / m; e = da / m * (.14 if m == 1 else .24); zf = za + h * .2; d = .28
                q = P(l, za), P(r, za), P(r, zb), P(l, zb), P(l + e, zf, d), P(r - e, zf, d)
                g.face([q[4], q[5], q[2], q[3]], 'floodlit', uv); g.face([q[0], q[1], q[5], q[4]], 'floodlit', uv)
                g.face([q[0], q[4], q[3]], 'floodlit', uv[:3]); g.face([q[1], q[2], q[5]], 'floodlit', uv[:3])
        g.face([P(a, z1), P(b, z1), P(b, 1.0), P(a, 1.0)], 'floodlit', [(0, 1)] * 4)
    ring = [on(R_BOWL, BOWL[0] + da * i) for i in range(n + 1)]
    pro = [(R_BOWL, 1.0), (48.3, 1.12), (48.3, 1.5), (48.2, 1.6), (46.8, 1.6), (46.7, 1.5), (46.7, 0)]
    for (r0, za), (r1, zb) in zip(pro, pro[1:]):
        skin(g, [(*on(r0, BOWL[0] + da * i), za) for i in range(n + 1)], [(*on(r1, BOWL[0] + da * i), zb) for i in range(n + 1)], 'stone')
    for a, s in ((BOWL[0], 1), (BOWL[1], -1)):                                                                      # ends of the coping
        q = [P(a, z, r - R_BOWL) for r, z in pro]; g.face(q[::s], 'stone')
    if hi:                                                                                                          # lamps under the coping
        for i in range(0, n, 2):
            a = BOWL[0] + da * (i + .5); g.beam(P(a, 1.25, .6), P(a, .95, 1.5), .07, .07, 'metal'); g.tube(P(a, 1.02, 1.5), P(a, .8, 1.4), .12, 6, 'floodlight', caps=True)
    for i in range(FLAGS['n']):
        a = FLAGS['a0'] + FLAGS['step'] * i; x, y = on(R_BOWL, a); zt = FLAGS['top']
        g.tube((x, y, 1.6), (x, y, zt), .085, 6 if hi else 4, 'metal', r2=.05)
        m = 5 if hi else 3; ph = g.rnd.random() * 6; w = .62
        f = lambda t, s: (x + .07 + s * w * (1 - .25 * t) + .1 * math.sin(5 * t + ph) * t, y - .16 * s * math.sin(6 * t + ph), zt - .25 - 4.3 * t - .5 * s)
        for k in range(m): g.face([f((k + 1) / m, 0), f((k + 1) / m, 1), f(k / m, 1), f(k / m, 0)], 'gold' if i % 2 else 'blue')


def stairs(g, s, hi, side):
    """One of the two flights of red steps round the bowl; side = 1 when the angle grows downwards."""
    r0, r1 = s['r']; n = 14; q = lambda pts: g.face(pts if side < 0 else pts[::-1], 'steps')
    P = lambda r, a, z: (*on(r, a), z)
    for a0, a1, z0, z1 in s['fl']:
        for i in range(n):
            a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n; za, zb = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
            q([P(r1, a, za), P(r0, a, za), P(r0, a, zb), P(r1, a, zb)]); q([P(r1, a, zb), P(r0, a, zb), P(r0, b, zb), P(r1, b, zb)])
    for (_, a, _, z), (b, *_) in zip(s['fl'], s['fl'][1:]):
        g.face([P(r1, a, z), P(r0, a, z), P(r0, b, z), P(r1, b, z)][::-side], 'concrete')
    for r in s['rails']:                                                                                            # pairs of handrails
        for a0, a1, z0, z1 in s['fl']:
            for e in ((-.12, .12) if hi else (0,)):
                g.beam(P(r + e, a0, z0 + .95), P(r + e, a1, z1 + .95), .07 if hi else .11, .07, 'metal')
            for k in (0, .5, 1): g.beam(P(r, a0 + (a1 - a0) * k, z0 + (z1 - z0) * k), P(r, a0 + (a1 - a0) * k, z0 + (z1 - z0) * k + .95), .06, .06, 'metal')
    # outer wall with a granite coping that follows the steps
    R = r1 + s['th']; pts = []
    for (a, z), (b, zz) in zip(s['top'], s['top'][1:]):
        m = max(1, round(abs(b - a) / 3)); pts += [(a + (b - a) * k / m, z + (zz - z) * k / m) for k in range(m)]
    pts.append(s['top'][-1])
    if side < 0: pts = pts[::-1]
    line, zz = [on(R, a) for a, _ in pts], [z - .12 for _, z in pts]
    skin(g, [(*on(r1, a), z - 4) for a, z in pts][::-1], [(*on(r1, a), z - .12) for a, z in pts][::-1], 'concrete')
    curb(g, line, (-s['th'] - .05, .05), [z for _, z in pts], .2, 'stone')
    a, z = pts[0] if side < 0 else pts[-1]                                                                          # lower end of the wall
    e = [(*on(r1, a), STREET), (*on(R, a), STREET), (*on(R, a), z - .12), (*on(r1, a), z - .12)]; g.face(e if side < 0 else e[::-1], 'concrete')
    return line, zz


def stair_walls(g, hi):
    """Outer faces of the stairs with the openings to the yards."""
    line, zz = stairs(g, STAIR_L, hi, 1); R = STAIR_L['r'][1] + STAIR_L['th']
    ang = lambda p: math.degrees(math.atan2(p[1] + 56, p[0])) % 360
    wins = [(205.3, 210.9), (211.7, 217.1)]; zw = (-6.3, -4.9)                                                       # two long windows
    cut = sorted({ang(p) for p in line} | {a for w in wins for a in w}); top = lambda a: next((z0 + (z1 - z0) * (a - a0) / (a1 - a0) for (a0, z0), (a1, z1) in zip([(ang(p), z) for p, z in zip(line, zz)], [(ang(p), z) for p, z in zip(line, zz)][1:]) if a0 - 1e-6 <= a <= a1 + 1e-6), zz[-1])
    for a, b in zip(cut, cut[1:]):
        P = lambda k, z, d=0: (*on(R - d, k), z)
        if any(w0 - .01 <= a and b <= w1 + .01 for w0, w1 in wins):
            g.face([P(a, -9.4), P(b, -9.4), P(b, zw[0]), P(a, zw[0])], 'concrete'); g.face([P(a, zw[1]), P(b, zw[1]), P(b, top(b)), P(a, top(a))], 'concrete')
            g.pane([P(a, zw[0], .5), P(b, zw[0], .5), P(b, zw[1], .5), P(a, zw[1], .5)], .6); g.face([P(a, zw[0]), P(b, zw[0]), P(b, zw[0], .5), P(a, zw[0], .5)], 'white'); g.face([P(a, zw[1], .5), P(b, zw[1], .5), P(b, zw[1]), P(a, zw[1])], 'concrete')
        else: g.face([P(a, -9.4), P(b, -9.4), P(b, top(b)), P(a, top(a))], 'concrete')
        g.face([P(a, -9.8, -.1), P(b, -9.8, -.1), P(b, -9.4, -.1), P(a, -9.4, -.1)], 'stone')
    for w0, w1 in wins:
        for a, s in ((w0, 1), (w1, -1)):
            q = [(*on(R, a), zw[0]), (*on(R - .5, a), zw[0]), (*on(R - .5, a), zw[1]), (*on(R, a), zw[1])]; g.face(q[::s], 'concrete')
    a0, a1, n = cut[0], cut[-1], 9
    for i in range(n):                                                                                              # brown wall and dark gates under it
        a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n; m = 'glass' if i in (3, 5, 6, 8) else 'wood'
        g.face([(*on(R - .25, a), STREET - .2), (*on(R - .25, b), STREET - .2), (*on(R - .25, b), -9.8), (*on(R - .25, a), -9.8)], m)
    line, zz = stairs(g, STAIR_R, hi, -1); R = STAIR_R['r'][1] + STAIR_R['th']
    skin(g, [(*p, -9.4) for p in line], [(*p, z) for p, z in zip(line, zz)], 'concrete')
    x = [-11.3, -6.4, -5.5, -3.8, -1.2, .9, 1.5, 3.6, 5.2, 7.9, 8.5, 12.0, 16.6]                                     # yard: orange boards, grey gates, posts
    for i, (u, v) in enumerate(zip(x, x[1:])):
        m = {1: 'concrete', 5: 'concrete', 9: 'concrete', 3: 'metal', 7: 'metal'}.get(i, 'wood'); d = 0 if m == 'concrete' else .4
        Q = lambda t, z: (t, -56 - math.sqrt((R - d) ** 2 - t * t), z)
        g.face([Q(u, STREET - .2), Q(v, STREET - .2), Q(v, -9.4), Q(u, -9.4)], m)


# -- slab with the skaters ----------------------------------------------------------------------------------------------------
PX = lambda x, y: (x / 72 - 13.46, 14.62 - y / 72)                                                                  # the relief was traced on a photo at 72 px per metre
REAR = {'arm': [(342, 160), (365, 155), (405, 170), (432, 168), (487, 180), (520, 208), (578, 258), (590, 290), (560, 330), (510, 300), (470, 268), (455, 238), (420, 222), (357, 193), (340, 172)],
        'head': [(612, 233), (640, 243), (652, 265), (657, 297), (640, 315), (610, 315), (590, 295), (583, 262)],
        'torso': [(478, 268), (400, 305), (372, 330), (355, 360), (352, 385), (338, 420), (420, 440), (450, 385), (470, 360), (500, 350), (560, 348), (600, 345), (640, 315), (600, 300), (560, 285)],
        'leg': [(345, 410), (322, 462), (283, 478), (195, 552), (165, 560), (160, 600), (185, 625), (205, 605), (265, 562), (345, 510), (400, 465), (430, 425), (420, 380)],
        'leg2': [(420, 385), (455, 375), (530, 440), (540, 470), (530, 560), (525, 620), (560, 640), (560, 648), (465, 645), (465, 630), (490, 620), (495, 560), (500, 490), (440, 430)],
        'blade': [(158, 535), (170, 535), (158, 677), (146, 677)]}
FORE = {'arm': [(607, 92), (622, 85), (640, 95), (655, 125), (715, 190), (745, 232), (775, 272), (770, 310), (730, 310), (712, 272), (655, 190), (630, 148), (600, 120)],
        'head': [(808, 253), (830, 260), (843, 285), (840, 310), (825, 328), (800, 330), (780, 310), (775, 275)],
        'torso': [(775, 272), (740, 290), (660, 300), (600, 345), (580, 370), (640, 420), (740, 420), (800, 418), (820, 380), (815, 335), (780, 320)],
        'arm2': [(815, 335), (835, 383), (855, 385), (920, 375), (945, 362), (965, 372), (960, 390), (915, 415), (860, 432), (835, 438), (808, 425), (790, 400)],
        'leg': [(580, 370), (520, 455), (455, 490), (430, 520), (405, 548), (375, 558), (345, 600), (345, 620), (372, 640), (385, 612), (420, 598), (500, 540), (560, 490), (600, 450), (640, 420)],
        'leg2': [(640, 410), (700, 405), (745, 430), (757, 455), (740, 515), (715, 570), (700, 610), (730, 625), (765, 635), (700, 640), (615, 628), (655, 605), (668, 560), (680, 485), (660, 470), (600, 465)],
        'blade': [(358, 530), (370, 530), (337, 662), (324, 660)], 'skate': [(462, 640), (610, 640), (610, 650), (462, 650)], 'skate2': [(618, 629), (770, 629), (770, 639), (618, 639)]}
DEPTH = {'arm': .30, 'head': .42, 'torso': .5, 'leg': .38, 'leg2': .34, 'blade': .10, 'skate': .12, 'skate2': .12, 'arm2': .42}


def on_slab(x, z, d):
    return x, -56 - math.sqrt((SLAB['r'] + d) ** 2 - x * x), z


def slab(g, hi):
    x0, x1 = SLAB['x']; z0, z1 = SLAB['z']; yb = SLAB['back']; n = 26; w = (x1 - x0) / n; P = on_slab; t = .02
    for i in range(n):                                                                                              # upright panels with dark joints
        a, b = x0 + w * i, x0 + w * (i + 1)
        g.face([P(a + t, z0, 0), P(b - t, z0, 0), P(b - t, z1, 0), P(a + t, z1, 0)], 'floodlit', [(0, 0), (1, 0), (1, 1), (0, 1)])
        if i: g.face([P(a - t, z0, 0), P(a + t, z0, 0), P(a + t, z1, 0), P(a - t, z1, 0)], 'roof')
        g.face([P(a, z1, 0), P(b, z1, 0), (b, yb, z1), (a, yb, z1)], 'white'); g.face([(a, yb, z0), (b, yb, z0), P(b, z0, 0), P(a, z0, 0)], 'wall')
    for x, s in ((x0, 1), (x1, -1)): g.face([(x, yb, z0), P(x, z0, 0), P(x, z1, 0), (x, yb, z1)][::s], 'white')
    f, d = .75, .25; o, i_ = [(x1, z0), (x0, z0), (x0, z1), (x1, z1)], [(x1 - f, z0 + f), (x0 + f, z0 + f), (x0 + f, z1 - f), (x1 - f, z1 - f)]      # back: white frame, lamp matrix
    for k in range(4):
        j = (k + 1) % 4; Q = lambda p, e=0: (p[0], yb - e, p[1])
        g.face([Q(o[k]), Q(o[j]), Q(i_[j]), Q(i_[k])], 'white'); g.face([Q(i_[k]), Q(i_[j]), Q(i_[j], d), Q(i_[k], d)], 'white')
    g.face([(x, yb - d, z) for x, z in i_], 'bronze')
    g.box(x0 - .05, yb - .5, z1, x1 + .05, yb + .15, z1 + .22, 'stone', faces='nsewt')
    for a, b in ((-8.7, -5.2), (5.5, 9.0)): g.box(a, -103.3, 0, b, -100.3, z0, 'wall', faces='nsew')
    # skaters: plates with a chamfer, the front one further out
    for body, d0 in ((REAR, .06), (FORE, .34)):
        for k, poly in body.items():
            p = ccw([PX(*q) for q in poly]); d1 = d0 + DEPTH[k]
            r = [[P(x, z, 0 if e < 0 else e) for x, z in q] for q, e in ((p, d0 if d0 > .3 and k != 'blade' else -1), (p, d1))]
            if k in ('blade', 'skate', 'skate2'): g.loft(r, 'bronze', None, 'bronze')
            else: g.loft(r + [[P(x, z, d1 + .14) for x, z in offset(p, -.11)]], 'bronze', None, 'bronze')
    # three tracks and the snowflake
    def bar(pts, hw, d=.16):
        L = []
        for i, p in enumerate(pts):
            a, b = Vector(pts[max(0, i - 1)]), Vector(pts[min(len(pts) - 1, i + 1)]); e = (b - a).normalized(); L.append((p[0] - e.y * hw, p[1] + e.x * hw, p[0] + e.y * hw, p[1] - e.x * hw))
        up, lo = [P(a, b, d) for a, b, *_ in L], [P(a, b, d) for *_, a, b in L]; skin(g, lo, up, 'bronze')
        if hi: skin(g, [P(a, b, 0) for *_, a, b in L], lo, 'bronze'); skin(g, up, [P(a, b, 0) for a, b, *_ in L], 'bronze')
    m, c = (16, 14) if hi else (9, 8)
    for y, r in ((572, 140), (597, 164.5), (620, 187.5)):
        bar([PX(130 + (1667 - 130) * i / m, y) for i in range(m)] + [PX(1667 + r * math.sin(math.pi * i / c), 432.5 + r * math.cos(math.pi * i / c)) for i in range(c + 1)], .065)
    for y, x in ((250, 1335), (273, 1213), (298, 1117)): bar([PX(x, y), PX((x + 1450) / 2, y), PX(1450, y)], .065)
    cx, cz = PX(1560, 268)
    def leaf(a, r0, r1, hw, d, k=.45, ox=0., oz=0.):
        q = lambda r, s, e: P(cx + ox + r * math.cos(a) - s * math.sin(a), cz + oz + r * math.sin(a) + s * math.cos(a), e); b, t, m_ = q(r0, 0, d * .5), q(r1, 0, .12), r0 + (r1 - r0) * k
        l, r, top = q(m_, hw, .05), q(m_, -hw, .05), q(m_, 0, d)
        for f_ in ((b, r, top), (r, t, top), (t, l, top), (l, b, top)): g.face(f_, 'bronze')
    for k in range(5):
        a = math.radians(90 + 72 * k); leaf(a, .15, 1.70, .33, .62); b = a + math.radians(36); leaf(b, .15, 1.60, .20, .5)
        for s in (1, -1): leaf(b + s * .62, 0, .95, .17, .45, .5, .55 * math.cos(b), .55 * math.sin(b))


# -- terrace over the street, kiosk ----------------------------------------------------------------------------------------------
def terrace(g, hi):
    z0, z1 = Z_TER; T, I = TERRACE, TERRACE_IN; R = STAIR_R['r'][1] + STAIR_R['th']
    floor = [on(R, 264), *T[1:], *I, on(STAIR_L['r'][1] + .7, 230.3), *arc(R_BOWL, 229.5, 258.5, 14), on(R, 258.0), on(R, 261)]
    flat(g, floor, z0, 'roof')
    line = T[::-1]                                                                                                  # left to right along the street
    zt = [z1] * len(line)
    curb(g, line, (-.35, .08), zt, .16, 'stone'); wall(g, line, -9.6, z1 - .16, 'white')
    inner = offset(T + I, -.35); n = len(T); wall(g, inner[:n], z0, z1 - .16, 'white')
    for i in range(len(line) - 1):
        a, b = Vector(line[i]), Vector(line[i + 1]); L = (b - a).length; d = (b - a) / L; o = Vector((d.y, -d.x)); P = lambda u, z, e=0: (*(a + d * u - o * e), z)
        end = i in (0, len(line) - 2)
        g.face([P(0, -9.6), P(L, -9.6), P(L, -9.6, .25), P(0, -9.6, .25)][::-1], 'white')
        g.face([P(0, -10.15, .25), P(L, -10.15, .25), P(L, -9.6, .25), P(0, -9.6, .25)], 'wood')
        if end: g.face([P(0, STREET - .3, .25), P(L, STREET - .3, .25), P(L, -10.15, .25), P(0, -10.15, .25)], 'concrete'); continue
        m = 3 if L > 6.5 else 2
        g.face([P(0, -10.15, .8), P(L, -10.15, .8), P(L, -10.15, .25), P(0, -10.15, .25)][::-1], 'wood')
        for k in range(m):
            u, v = L * k / m + .06, L * (k + 1) / m - .06
            g.pane([P(u, -12.6, .8), P(v, -12.6, .8), P(v, -10.15, .8), P(u, -10.15, .8)], .65); g.face([P(v, -12.6, .8), P(v + .12, -12.6, .8), P(v + .12, -10.15, .8), P(v, -10.15, .8)], 'wood')
        g.face([P(0, STREET - .3, .1), P(L, STREET - .3, .1), P(L, -12.6, .1), P(0, -12.6, .1)], 'stone'); g.face([P(0, -12.6, .1), P(L, -12.6, .1), P(L, -12.6, .8), P(0, -12.6, .8)], 'stone')
    back = [T[-1], *I, on(STAIR_L['r'][1] + .7, 230.3)]; back = back[::-1]                                          # yard side
    wall(g, back, STREET - .3, z1 - .16, 'concrete'); curb(g, back, (-.35, .08), [z1] * len(back), .16, 'stone')
    wall(g, [(p[0], p[1] - .35) for p in back][::-1], z0, z1 - .16, 'white')
    K = ccw(KIOSK); q = offset(K, -.7)
    g.prism(K, -5.5, -5.0, 'white', 'roof', 'white')
    for i in range(4):
        a, b = q[i], q[(i + 1) % 4]
        if i == 0:
            L = math.dist(a, b); m = 6; U = lambda t, z: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z)
            g.face([U(0, z0), U(.14, z0), U(.14, -5.5), U(0, -5.5)], 'steps'); g.face([U(.86, z0), U(1, z0), U(1, -5.5), U(.86, -5.5)], 'steps')
            for k in range(m):
                u, v = .14 + .72 * k / m, .14 + .72 * (k + 1) / m; g.pane([U(u, z0), U(v - .012, z0), U(v - .012, -5.5), U(u, -5.5)], .9); g.face([U(v - .012, z0), U(v, z0), U(v, -5.5), U(v - .012, -5.5)], 'steps')
        else: g.face([(*a, z0), (*b, z0), (*b, -5.5), (*a, -5.5)], 'steps')


# -- curved building on the right ------------------------------------------------------------------------------------------------
def hall(g, hi):
    I, O, zr = HALL_IN, HALL_OUT, Z_HALL
    out = [*O, *I]; edge = offset(ccw(out), .55)
    flat(g, edge, zr, 'roof'); g.prism(edge, 6.45, zr, 'wood')
    flat(g, edge, 6.45, 'wall', up=False)
    for i in range(len(I) - 1):                                                                                     # rink side: two floors
        a, b = Vector(I[i + 1]), Vector(I[i]); L = (b - a).length; m = max(1, round(L / 3.4)); w = L / m
        g.facade(b, a, 0, 6.45, [(w * k + .45, w * (k + 1) - .45) for k in range(m)], [(.35, 2.55), (4.55, 6.1)], 'wall', depth=.22, lit=.55, reveal='white', mull=2 if hi else 1)
    s = [p for p in I[1:]]; q = [Vector(p) for p in s]                                                              # balcony along the upper floor
    lane = [(p[0] + n_[0], p[1] + n_[1]) for p, n_ in zip(s, [((-2.4 - p[0]) / 48 * 1.15, (-69.4 - p[1]) / 48 * 1.15) for p in s])]
    wall(g, lane, 3.1, 4.4, 'wall'); skin(g, [(*p, 3.1) for p in s], [(*p, 3.1) for p in lane], 'wall'); skin(g, [(*p, 4.4) for p in lane], [(*p, 4.4) for p in s], 'white')
    g.face([(*s[0], 3.1), (*lane[0], 3.1), (*lane[0], 4.4), (*s[0], 4.4)][::-1], 'wall')
    cx, cy, n = 40.0, -86.4, 12 if hi else 8                                                                        # round landing on a cone
    g.revolve([(.45, 0), (.5, 1.8), (1.5, 3.0), (2.7, 3.15), (2.7, 3.5)], n, 'wall', cx, cy, cap1='concrete')
    for i in range(n): g.beam((cx + 2.65 * math.cos(TAU * i / n), cy + 2.65 * math.sin(TAU * i / n), 4.5), (cx + 2.65 * math.cos(TAU * (i + 1) / n), cy + 2.65 * math.sin(TAU * (i + 1) / n), 4.5), .06, .06, 'metal')
    # end wall over the yard: door, tall window, balcony, small window
    a, b = I[-1], O[0]; u0, u1 = 3.7, 6.5; L = math.dist(a, b)
    g.facade(a, b, STREET - .3, 6.45, [(u0, u1)], [(-12.9, -10.2), (-7.5, -1.0), (-.1, 3.1), (4.95, 6.15)], 'concrete', depth=.35, lit=.9, reveal='stone', mull=2)
    d = (Vector(b) - Vector(a)) / L; o = Vector((d.y, -d.x)); P = lambda u, z, e: (*(Vector(a) + d * u + o * e), z)
    def block(ua, ub, za, zb, e, m):
        q = [P(ua, za, e), P(ub, za, e), P(ub, zb, e), P(ua, zb, e)]; ext(g, q, (-o.x * e, -o.y * e, 0), m)
    for za, zb in ((-7.5, -1.0), (-.1, 3.1)):
        block(u0 - .42, u0, za - .1, zb + .42, .16, 'stone'); block(u1, u1 + .42, za - .1, zb + .42, .16, 'stone'); block(u0, u1, zb, zb + .42, .16, 'stone')
    for z in (-6.2, -4.9, -3.6, -2.3): block(u0, u1, z - .04, z + .04, -.28, 'white') if hi else ribbon(g, P(u0, z, -.3), P(u1, z, -.3), .09, 'white', up=(o.x, o.y, 0))
    block(u0 - .3, u1 + .3, -.75, -.45, .7, 'white'); block(u0, u1, -.45, 1.0, .1, 'white')
    block(0, L, 4.55, 4.8, .14, 'white')
    block(-.4, 11.2, -9.4, -8.4, 1.9, 'stone')                                                                       # canopy with a brown front
    # retaining wall in the same plane
    S = SLOPE_WALL; ext(g, [(*S[0][:2], STREET - .3), (*S[-1][:2], STREET - .3), *S[::-1]], (.4 * -o.x, .4 * -o.y, 0), 'concrete', 'white')
    wall(g, O, -6, 6.45, 'concrete')


# -- stands ----------------------------------------------------------------------------------------------------------------------
def frames(side, y0, y1, n, foot):
    """Stations of a straight stand, anticlockwise round the rink: point at the foot line and the direction outwards."""
    ys = [y0 + (y1 - y0) * i / n for i in range(n + 1)]
    return [((foot, y), (1, 0)) for y in ys] if side > 0 else [((-foot, y), (-1, 0)) for y in ys[::-1]]


def sweep(g, st, prof, mats):
    at = lambda s, p: (s[0][0] + s[1][0] * p[0], s[0][1] + s[1][1] * p[0], p[1])
    for j in range(len(prof) - 1):
        for a, b in zip(st, st[1:]): g.face([at(a, prof[j]), at(a, prof[j + 1]), at(b, prof[j + 1]), at(b, prof[j])], mats if isinstance(mats, str) else mats[j % len(mats)])


def rows(g, st, d0, z0, d1, z1, n):
    """Benches: pale floor, dark front and top of every bench."""
    w, h = (d1 - d0) / n, (z1 - z0) / n; prof = [(d0, z0)]
    for i in range(n): prof += [(d0 + w * (i + .48), z0 + h * i), (d0 + w * (i + .48), z0 + h * (i + 1)), (d0 + w * (i + 1), z0 + h * (i + 1))]
    sweep(g, st, prof, ['concrete', 'bench', 'bench'])


def aisle(g, s0, s1, d0, z0, d1, z1, n, mat='white', cheek=.9):
    """Steps between two stations with parapets on both sides."""
    w, h = (d1 - d0) / n, (z1 - z0) / n; prof = [(d0, z0 - h)]
    for i in range(n): prof += [(d0 + w * i, z0 + h * i), (d0 + w * (i + 1), z0 + h * i)]
    sweep(g, [s0, s1], prof + [(d1, z1)], 'concrete')
    at = lambda s, d, z: (s[0][0] + s[1][0] * d, s[0][1] + s[1][1] * d, z); t = Vector((s1[0][0] - s0[0][0], s1[0][1] - s0[0][1], 0)).normalized() * .14
    for s, k in ((s0, 1), (s1, -1)):
        q = [at(s, d0 - .1, z0 - 1.2), at(s, d1, z1 - .4), at(s, d1, z1 + cheek), at(s, d0 - .1, z0 + cheek)]                          # outer face looks to the benches
        ext(g, q[::k], tuple(t * k), mat, back=True)


def split(lo, hi, cuts, half):
    """Spans between aisles."""
    e = [lo] + [v for c in sorted(cuts) for v in (c - half, c + half)] + [hi]
    return [(e[i], e[i + 1]) for i in range(0, len(e), 2)], [(c - half, c + half) for c in sorted(cuts)]


def right_stand(g, hi):
    S = RIGHT; y0, y1 = S['y']; f, z0, x1, z1, n = S['low']
    seats, steps = split(y0, y1, S['aisles'], .75)
    for a, b in seats: rows(g, frames(1, a, b, 1, 0), f, z0, x1, z1, n)
    for a, b in steps: s = frames(1, a, b, 1, 0); aisle(g, *s, f, z0, x1, z1, n)
    g.face([(f, y1, 0), (f, y0, 0), (f, y0, z0), (f, y1, z0)], 'white')
    q = lambda x, a, b, za, zb, m: g.face([(x, b, za), (x, a, za), (x, a, zb), (x, b, zb)], m)
    m = round((y1 - y0) / 2.6); w = (y1 - y0) / m                                                                   # beige wall with small windows under the upper tier
    g.facade((x1, y1), (x1, y0), z1, 10.3, [(w * i + .35, w * i + 2.25) for i in range(m)], [(8.85, 10.15)], 'wall', depth=.14, lit=.5, reveal='white', mull=1 if hi else 0)
    xf = 48.2; g.face([(x1, y0, 10.3), (x1, y1, 10.3), (xf, y1, 10.3), (xf, y0, 10.3)], 'wood')
    q(xf, y0, y1, 10.3, 11.75, 'wood'); g.face([(xf, y0, 11.75), (x1 + .1, y0, 11.75), (x1 + .1, y1, 11.75), (xf, y1, 11.75)], 'white')
    f, z0, x1, z1, n = S['up']; seats, steps = split(y0, y1, S['aisles_up'], .75)
    for a, b in seats: rows(g, frames(1, a, b, 1, 0), f, z0, x1, z1, n)
    for a, b in steps: s = frames(1, a, b, 1, 0); aisle(g, *s, f, z0, x1, z1, n, 'wall', .7)
    xo, xd = S['out'], S['deck']
    g.face([(x1, y0, z1), (xd, y0, z1), (xd, y1, z1), (x1, y1, z1)], 'concrete'); q2 = lambda x, za, zb, m: g.face([(x, y0, za), (x, y1, za), (x, y1, zb), (x, y0, zb)], m)
    q2(xd, 16.3, z1 + .1, 'white'); g.face([(xo, y1, 16.3), (xd, y1, 16.3), (xd, y0, 16.3), (xo, y0, 16.3)], 'concrete'); q2(xo, 0, 16.3, 'white')
    for i in range(24 if hi else 12):                                                                               # ribs of the outer wall
        a = y0 + 2 + (y1 - y0 - 4) * i / (23 if hi else 11); g.box(xo, a - .3, 4, xo + .8, a + .3, 16.3, 'white', faces='nse')
    rail(g, [(xd - .1, y0, z1), (xd - .1, y1, z1)], 1.1, 40 if hi else 18)
    side = [(f_, z) for f_, z in ((40.3, 0), (57.5, 0), (57.5, 16.1), (60.0, 16.3), (60.0, 18.0), (57.0, 18.0), (48.0, 12.2), (48.0, 7.7), (40.3, 2.4))]
    ext(g, [(x, y0 - .5, z) for x, z in side], (0, .5, 0), 'white', back=True); ext(g, [(x, y1 + .5, z) for x, z in side][::-1], (0, -.5, 0), 'white', back=True)
    k = 18                                                                                                          # steps between this stand and the curved building
    for i in range(k):
        a, b = 46 + 12 * i / k, 46 + 12 * (i + 1) / k; za, zb = 7.4 * i / k, 7.4 * (i + 1) / k
        g.face([(a, -69.5, za), (a, -72.0, za), (a, -72.0, zb), (a, -69.5, zb)][::1], 'steps'); g.face([(a, -72.0, zb), (b, -72.0, zb), (b, -69.5, zb), (a, -69.5, zb)], 'steps')


def rail(g, line, h, posts, mat='metal'):
    """Railing: two flat bars and posts between two points."""
    a, b = map(Vector, line); d = (b - a).normalized(); o = d.cross(Vector((0, 0, 1)))
    for z in (h, h * .55): ribbon(g, a + Vector((0, 0, z)), b + Vector((0, 0, z)), .09, mat, up=tuple(o))
    for i in range(posts + 1): p = a + (b - a) * i / posts; ribbon(g, p, p + Vector((0, 0, h)), .09, mat, up=tuple(o))


def left_stand(g, hi):
    S = LEFT; y0, y1 = S['y']; f, z0, x1, z1, n = S['low']
    seats, holes = split(y0, y1, S['canopies'], 1.7)
    for a, b in seats: rows(g, frames(-1, a, b, 1, 0), f, z0, x1, z1, n)
    g.face([(-f, y0, 0), (-f, y1, 0), (-f, y1, z0), (-f, y0, z0)], 'white')
    for a, b in holes:                                                                                              # curved canopies over the way down
        c = (a + b) / 2; k = 8 if hi else 5; r = 1.72; X0, X1 = -40.2, -47.4; zz = lambda x: 1.9 + (-x - 40.2) * .62
        o = [(c - r * math.cos(math.pi * i / k), .95 * r * math.sin(math.pi * i / k)) for i in range(k + 1)]
        A, B = [(X0, y, zz(X0) + h) for y, h in o], [(X1, y, zz(X1) + h) for y, h in o]; skin(g, A[::-1], B[::-1], 'dark')
        for y, s in ((a, 1), (b, -1)): g.face([(X0, y, 0), (X0, y, zz(X0)), (X1, y, zz(X1)), (X1, y, 0)][::-s], 'white')
        g.face([(X0 - .6, a, 0), (X0 - .6, b, 0), *[(X0 - .6, y, zz(X0) + h - .3) for y, h in o[::-1]]], 'bronze'); g.face([(X1, y, zz(X1) + h) for y, h in o][::-1], 'white')
        w = (x1 - f) / n                                                                                            # the top rows go on behind it
        rows(g, frames(-1, a, b, 1, 0), 47.4, z1 - (x1 - 47.4) / (x1 - f) * (z1 - z0), x1, z1, 2)
    G = GALLERY; gy0, gy1 = G['y']; xo, xi = G['x']; zb, zs, zw, zt = G['z']
    g.face([(-x1, y0 + 6, z1), (-x1, y1, z1), (-54.4, y1, z1), (-54.4, y0 + 6, z1)][::1], 'concrete')              # passage behind the last row
    g.face([(-54.4, -62, 7.0), (-54.4, gy1, 7.0), (-54.4, gy1, zb), (-54.4, -62, zb)][::1], 'wall')
    g.face([(-49.6, -5, z1), (-49.6, 14, z1), (-49.6, 14, zb), (-49.6, -5, zb)], 'wall')                           # closed middle part
    for y in range(-28, 52, 8):
        if not -7 < y < 15: g.box(-50.3, y - .4, z1, -49.5, y + .4, zb + .1, 'wall', faces='nse')
    # gallery: boarded roof edge, a strip of windows between white posts, boards that lean out at the bottom
    xw, xb, zf = xi - .9, xi - .25, SHELF['z'][2]; F = lambda x, y, z: (x, y, z); up = lambda x, z0, z1, m, xx=None: g.face([F(x, gy0, z0), F(x, gy1, z0), F(xx or x, gy1, z1), F(xx or x, gy0, z1)], m)
    up(xb, zb, zs, 'wood', xw); up(xi, zw, zt - .15, 'wood'); g.face([F(xw, gy0, zw), F(xw, gy1, zw), F(xi, gy1, zw), F(xi, gy0, zw)], 'wood')
    m = 46 if hi else 30; w = (gy1 - gy0) / m
    for i in range(m):
        a = gy0 + w * i; g.pane([F(xw, a + .45, zs), F(xw, a + w, zs), F(xw, a + w, zw), F(xw, a + .45, zw)], .45); g.face([F(xw, a, zs), F(xw, a + .45, zs), F(xw, a + .45, zw), F(xw, a, zw)], 'white')
    k = 10; w = (gy1 - gy0) / k; xr = xo + .3                                                                       # river side: long low windows under the roof edge
    for i in range(k): a = gy1 - w * i; g.facade((xr, a), (xr, a - w), zf - 1.0, zw, [(w * .3, w * .3 + 5.2)], [(10.85, 11.62)], 'wood', depth=.12, lit=.5, reveal='white', mull=3 if hi else 0)
    g.face([F(xo, gy1, zw), F(xo, gy0, zw), F(xo, gy0, zt - .15), F(xo, gy1, zt - .15)], 'bench'); g.face([F(xr, gy0, zw), F(xo, gy0, zw), F(xo, gy1, zw), F(xr, gy1, zw)], 'bench')
    end = [(xr, zf - 1.0), (-54.4, zb), (xb, zb), (xw, zs), (xw, zw), (xr, zw)]; top = [(xo, zw), (xi, zw), (xi, zt - .15), (xo, zt - .15)]
    g.face([(x, gy0 + .15, z) for x, z in end], 'wood'); g.face([(x, gy0, z) for x, z in top], 'wood'); g.face([(xr, gy0 + .15, zw), (xw, gy0 + .15, zw), (xw, gy0, zw), (xr, gy0, zw)], 'wood')
    for l in (end, top): g.face([(x, gy1, z) for x, z in l][::-1], 'wood')
    g.face([(-54.4, gy0, zb), (xb, gy0, zb), (xb, gy1, zb), (-54.4, gy1, zb)][::-1], 'wood')
    g.box(xo - .35, gy0 - .35, zt - .15, xi + .12, gy1 + .35, zt + .12, 'white', top='roof')
    for i in range(30):                                                                                             # steel ribs on the roof
        y = gy0 + 3 + (gy1 - gy0 - 6) * i / 29
        if abs(y - 8) > 5: g.box(xo + .3, y - .16, zt + .12, xi - 2.3, y + .16, zt + .42, 'bronze', faces='nset')
    for i, y in enumerate((4.6, 7.8, 11.0)):                                                                        # three dishes
        c = Vector((-52.0, y, zt + 1.8)); d = Vector((.55, .35, .45)).normalized(); u = d.cross(Vector((0, 0, 1))).normalized(); v = u.cross(d); e = 10 if hi else 7
        r = [[tuple(c + d * t + (u * math.cos(TAU * j / e) + v * math.sin(TAU * j / e)) * q_) for j in range(e)] for t, q_ in ((.45, 1.35), (.0, .35))]
        g.loft(r, 'white', None, 'white'); g.loft([r[0][::-1], r[1][::-1]], 'white', None, 'white'); g.beam((-52.0, y, zt), tuple(c), .15, .15, 'metal')
    river_side(g, hi)


def river_side(g, hi):
    """Shelf whose bays turn out like the teeth of a saw; deep openings in a leaning wall and two storeys more under it."""
    S = SHELF; y0, y1 = S['y']; x, xn, xf = S['x']; zw, za, zb = S['z']; n = S['bays']; w = (y1 - y0) / n; x0 = S['wall']; t = .14; zo = .4
    X = lambda z: x0 - max(0, z - zo) * S['lean']
    q = lambda xa, a, b, z0, z1, m, xb=None: g.face([(xa, b, z0), (xa, a, z0), (xa if xb is None else xb, a, z1), (xa if xb is None else xb, b, z1)], m)     # face to the river, may lean
    q(x - .06, y0 - .06, y1, zb - t, zb, 'stone'); g.face([(x - .06, y0, zb), (x + .45, y0, zb), (x + .45, y1, zb), (x - .06, y1, zb)], 'stone')                  # parapet
    g.face([(x + .45, y0, zb - 1), (x + .45, y1, zb - 1), (x + .45, y1, zb), (x + .45, y0, zb)], 'white'); g.face([(x + .45, y0, zb - 1), (GALLERY['x'][0] + .3, y0, zb - 1), (GALLERY['x'][0] + .3, y1, zb - 1), (x + .45, y1, zb - 1)], 'dark')
    for i in range(n):
        a, b = y0 + w * i, y0 + w * (i + 1); u, v = a + .6, b - .5; zt = zw if i in (2, 3) else 3.0; xi = x0 + 1.0
        g.face([(xf, b, za), (xn, a, za), (x, a, zb - t)], 'white'); g.face([(xf, b, za), (x, a, zb - t), (x, b, zb - t)], 'white')
        if i: g.face([(xn, a, za), (xf, a, za), (x, a, zb - t)], 'white'); g.face([(xn, a, za), (X(zw), a, zw), (xf, a, za)], 'concrete')
        g.face([(xn, a, za), (xf, b, za), (X(zw), b, zw), (X(zw), a, zw)], 'concrete')
        if zt < zw: q(X(zt), a, b, zt, zw, 'concrete', X(zw))
        q(x0, a, u, zo, zt, 'concrete', X(zt)); q(x0, v, b, zo, zt, 'concrete', X(zt))
        g.face([(xi, u, zo), (x0, u, zo), (X(zt), u, zt), (xi, u, zt)], 'white'); g.face([(x0, v, zo), (xi, v, zo), (xi, v, zt), (X(zt), v, zt)], 'white')
        g.pane([(xi, v, zo), (xi, u, zo), (xi, u, zt), (xi, v, zt)], .35, .7); g.face([(x0, u, zo), (xi, u, zo), (xi, v, zo), (x0, v, zo)], 'concrete'); g.face([(X(zt), u, zt), (X(zt), v, zt), (xi, v, zt), (xi, u, zt)], 'concrete')
        if a > 4: q(x0, a, b, -12, -.95, 'concrete'); continue
        g.facade((x0, b), (x0, a), -6.2, -.95, [(.5, w - .6)], [(-4.8, -2.1)], 'concrete', depth=.8, lit=.5, reveal='white', mull=1); q(x0 + .35, u, v, -4.8, -3.6, 'wood')
        g.facade((x0, b), (x0, a), -16, -6.2, [(.5, w - .6)], [(-8.9, -6.4)], 'concrete', depth=.8, lit=.2)
    q(x0, y0, y1, -.8, zo, 'concrete'); q(x0 + .06, y0, y1, -.95, -.8, 'dark')
    g.face([(xn, y0, za), (X(zw), y0, zw), (X(zw) + .17, y0, zb), (x, y0, zb)], 'concrete'); g.face([(X(zw), y1, zw), (xf, y1, za), (x, y1, zb), (X(zw), y1, zb)], 'concrete')          # ends of the shelf
    g.face([(-50, y1, -12), (x0, y1, -12), (x0, y1, zo), (X(zw), y1, zw), (-50, y1, zw)], 'concrete')
    y = DECK[0][1]; e = [(x0, 0), (-44.0, 0), (-44.0, 3.97), (-46.7, 5.96), (-49.6, 6.95), (-51.2, zb), (X(zw) + .17, zb), (X(zw), zw), (x0, zo)]                                        # white wall that faces the street
    ext(g, [(a, y, z) for a, z in e], (0, .35, 0), 'concrete', back=True); g.face([(-47.4, y - .04, 0), (-46.35, y - .04, 0), (-46.35, y - .04, 2.65), (-47.4, y - .04, 2.65)], 'dark')
    wall(g, DECK, STREET - .3, .4, 'concrete'); curb(g, DECK, (-.3, .06), [.5] * len(DECK), .12, 'white'); wall(g, [PYLON[1], on(STAIR_L['r'][1], BOWL[0])], STREET - .3, 1.3, 'concrete')
    for a, b in zip(DECK[:3], DECK[1:]): rail(g, [(*a, .5), (*b, .5)], .9, 3)


def pavilion(g, hi):
    """Two-storey pavilion with a roof terrace between the pylon and the left stand, side stair in front of it."""
    p = PAVILION; e = offset(ccw(p), .35); up = offset(ccw(p), 0)
    flat(g, e, 8.1, 'roof'); g.prism(e, 7.2, 8.1, 'wood'); flat(g, e, 7.2, 'wood', up=False)
    P = up; n = len(P)
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]; L = math.dist(a, b)
        if a[0] < -49 and b[0] < -49: g.face([(*a, 0), (*b, 0), (*b, 7.2), (*a, 7.2)], 'wall'); continue
        if a[1] < -61 and b[1] < -61: g.facade(a, b, 0, 7.2, [(2.2, 3.4)], [(5.2, 7.0)], 'wall', depth=.2, lit=.8); continue
        m = max(1, round(L / 2.7)); w = L / m
        if a[1] < -39.5: g.facade(a, b, 0, 4.7, [(w * k + .7, w * (k + 1) - .7) for k in range(0, m, 2)], [(.1, 2.6)], 'wood', depth=.15, lit=.6)
        else: g.face([(*a, 0), (*b, 0), (*b, 4.7), (*a, 4.7)], 'wall')
        g.facade(a, b, 4.7, 7.2, [(w * k + .14, w * (k + 1) - .14) for k in range(m)], [(4.9, 7.0)], 'white', depth=.12, lit=.7)
    q = offset(ccw(p), .14); k = [i for i in range(n) if P[i][1] > -62.5 and P[i][0] > -46]; line = [q[1], q[2], q[3]]                                                   # white band between the floors
    wall(g, line, 3.35, 4.7, 'white'); skin(g, [(*a, 4.7) for a in line], [(*a, 4.7) for a in P[1:4]], 'white'); skin(g, [(*a, 3.35) for a in P[1:4]], [(*a, 3.35) for a in line], 'white')
    for a, b in ((e[0], e[1]), (e[1], e[2]), (e[2], e[3]), (e[3], e[4]), (e[4], e[5])): rail(g, [(*a, 8.1), (*b, 8.1)], 1.0, max(2, round(math.dist(a, b) / (2 if hi else 4))))
    n, y = 12, DECK[0][1] + .35
    for i in range(n):                                                                                              # side stair down to the ice, behind the white wall
        a, b = -47 + 7.5 * i / n, -47 + 7.5 * (i + 1) / n; za, zb = 5.2 * (1 - i / n), 5.2 * (1 - (i + 1) / n)
        g.face([(a, y, za), (b, y, za), (b, -62, za), (a, -62, za)], 'concrete'); g.face([(b, y, zb), (b, -62, zb), (b, -62, za), (b, y, za)], 'concrete'); g.face([(a, y, 0), (b, y, 0), (b, y, za), (a, y, za)], 'concrete')
    rail(g, [(-44, y, 3.1), (-39.5, y, 0)], 1.0, 5)


def back_stand(g, hi):
    S = BACK; r0, r1 = S['r']; z0, z1 = S['z']; n = S['n']; ro, zt = S['out'], S['top']; a0, a1 = S['a']
    st = lambda a, b, m: [(C1, (math.cos(math.radians(a + (b - a) * i / m)), math.sin(math.radians(a + (b - a) * i / m)))) for i in range(m + 1)]
    cuts = [(c - 1.0, c + 1.0) for c in S['aisles']] + [(S['box'] - 2.2, S['box'] + 2.2)]; cuts.sort(); e = [a0] + [v for c in cuts for v in c] + [a1]
    for i in range(0, len(e), 2):
        a, b = e[i], e[i + 1]; m = max(1, round((b - a) / (5 if hi else 8.5))); s = st(a, b, m); rows(g, s, r0, z0, r1, z1, n); sweep(g, s, [(r0, 0), (r0, z0)], 'white')
    for c in S['aisles']: s = st(c - 1.0, c + 1.0, 1); aisle(g, *s, r0, z0, r1, z1, n)
    a, b = S['box'] - 2.2, S['box'] + 2.2; s = st(a, b, 1); aisle(g, *s, 43.5, 4.0, r1, z1, 8)                       # exit in the middle: white box over a gate
    P = lambda r, k, z: (*on(r, k, C1), z)
    for k, d in ((a, 1), (b, -1)): g.face([P(38.8, k, 0), P(43.5, k, 0), P(43.5, k, 4.4), P(38.8, k, 4.4)][::-d], 'white')
    g.face([P(38.8, a, 4.4), P(43.5, a, 4.4), P(43.5, b, 4.4), P(38.8, b, 4.4)], 'white'); g.face([P(38.8, b, 0), P(38.8, a, 0), P(38.8, a, 4.4), P(38.8, b, 4.4)], 'white'); g.face([P(38.75, b - .7, 0), P(38.75, a + .7, 0), P(38.75, a + .7, 3.1), P(38.75, b - .7, 3.1)], 'bronze')
    m = 40 if hi else 24; s = st(0, 180, m)                                                                          # walk on top, parapet, outer wall
    sweep(g, s, [(r1, z1), (ro - .4, z1), (ro - .4, zt), (ro, zt), (ro + .12, zt - .25)], ['concrete', 'concrete', 'white', 'white']); sweep(g, s, [(ro + .12, zt - .25), (ro, zt - .5), (ro, -7)], ['white', 'concrete'])
    for i in range(24):                                                                                             # buttresses
        a = 4 + 172 * i / 23
        if 70 < a < 112: continue
        q = [P(ro, a - .5, 2), P(ro, a + .5, 2), P(ro, a + .5, zt - .6), P(ro, a - .5, zt - .6)]; o = [P(ro + 1.3, a - .4, 2), P(ro + 1.3, a + .4, 2), P(ro + .35, a + .4, zt - 1.0), P(ro + .35, a - .4, zt - 1.0)]
        g.face([o[0], o[1], o[2], o[3]], 'concrete'); g.face([q[0], o[0], o[3], q[3]], 'concrete'); g.face([o[1], q[1], q[2], o[2]], 'concrete'); g.face([o[3], o[2], q[2], q[3]], 'concrete')
    # gate for cars between the left stand and the bend
    yl = LEFT['y'][1]; f, zl, xl, zu, _ = LEFT['low']; A = S['a'][1]
    g.face([(-f + .1, yl, 0), (-50, yl, 0), (-50, yl, zu + .3), (-f + .1, yl, zl + .3)][::-1], 'concrete'); g.face([P(r0 - .1, A, 0), P(r1 + .5, A, 0), P(r1 + .5, A, z1 + .9), P(r0 - .1, A, z0 + .9)], 'white')
    g.face([(-50, yl, 0), (-50, 63.6, 0), (-50, 63.6, 5), (-50, yl, 5)], 'bronze'); g.face([(-50, yl, 5), (-50, 63.6, 5), (-50, 63.6, 8.9), (-50, yl, 8.0)], 'white')
    g.face([(-49.3, 52, 7.9), (-49.3, yl, 7.9), (-55.0, yl, 7.9), (-55.0, 52, 7.9)], 'concrete'); g.face([(-49.3, 52, 7), (-49.3, yl, 7), (-49.3, yl, 7.9), (-49.3, 52, 7.9)], 'concrete'); wall(g, [(-55.4, 56), (-55.4, 52)], -7, zt, 'concrete')


# -- pylon with the name, masts --------------------------------------------------------------------------------------------------
GLYPH = {  # strokes in a 1 x 1 cell: (x0, y0, x1, y1)
    'М': [(0, 0, 0, 1), (1, 0, 1, 1), (0, 1, .5, .42), (1, 1, .5, .42)], 'Ұ': [(0, 1, .5, .5), (1, 1, .5, .5), (.5, 0, .5, .5), (.25, .24, .75, .24)], 'З': [(0, 1, 1, 1), (1, 0, 1, 1), (.35, .52, 1, .52), (0, 0, 1, 0)],
    'А': [(0, 0, .5, 1), (1, 0, .5, 1), (.22, .32, .78, .32)], 'И': [(0, 0, 0, 1), (1, 0, 1, 1), (0, .05, 1, .95)], 'Й': [(0, 0, 0, .82), (1, 0, 1, .82), (0, .05, 1, .78), (.3, 1.04, .7, 1.04)],
    'Д': [(.15, .2, .15, 1), (.85, .2, .85, 1), (.15, 1, .85, 1), (0, .2, 1, .2), (0, 0, 0, .2), (1, 0, 1, .2)], 'Ы': [(0, 0, 0, 1), (0, .55, .62, .55), (.62, 0, .62, .55), (0, 0, .62, 0), (1, 0, 1, 1)], 'Н': [(0, 0, 0, 1), (1, 0, 1, 1), (0, .5, 1, .5)],
    'Л': [(0, 0, .5, 1), (1, 0, .5, 1)], 'Е': [(0, 0, 0, 1), (0, 1, 1, 1), (0, .5, .85, .5), (0, 0, 1, 0)], 'О': [(0, 0, 0, 1), (1, 0, 1, 1), (0, 1, 1, 1), (0, 0, 1, 0)], 'В': [(0, 0, 0, 1), (0, 1, .85, 1), (.85, .5, .85, 1), (0, .5, 1, .5), (1, 0, 1, .5), (0, 0, 1, 0)],
    'С': [(0, 0, 0, 1), (0, 1, 1, 1), (0, 0, 1, 0)], 'Т': [(.5, 0, .5, 1), (0, 1, 1, 1)], 'У': [(0, .45, 0, 1), (0, .45, 1, .45), (1, .3, 1, 1), (1, .3, .55, 0), (.55, 0, .2, 0)]}
LINES = [('МҰЗАЙДЫНЫ', .95, (.95, 1.06), [1.04, 2.48, 4.17, 6.82, 8.2, 9.85, 11.44, 12.97, 14.56], .17), ('ЛЕДОВЫЙСТАДИОН', 2.75, (.85, .8), [.78, 1.84, 2.9, 3.92, 5.0, 6.08, 7.03, 8.56, 9.58, 10.6, 11.74, 12.75, 13.88, 14.87], .15)]


def pylon(g, hi):
    z0, z1 = Z_PYLON; p = ccw(PYLON); n = round((z1 - z0) / SEAM); h = (z1 - z0) / n; t = .03
    for a, b in zip(p, p[1:] + p[:1]):
        P = lambda k, z: (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, z)
        for i in range(n):
            za, zb = z0 + h * i, z0 + h * (i + 1)
            g.face([P(0, za), P(1, za), P(1, zb - 2 * t), P(0, zb - 2 * t)], 'white'); g.face([P(0, zb - 2 * t), P(1, zb - 2 * t), P(1, zb), P(0, zb)], 'dark')
        g.face([P(0, z0 - 6), P(1, z0 - 6), P(1, z0), P(0, z0)], 'concrete')
    g.cap(p, z1, 'roof')
    a, b = Vector(PYLON[0]), Vector(PYLON[1]); d = (b - a).normalized(); o = Vector((d.y, -d.x)); F = lambda u, z, e=0: (*(a + d * u + o * e), z)
    for u, zt in ((1.0, 46.0), (2.9, 45.3)):                                                                        # small frames on the roof
        for s in (-.9, .9): g.beam(F(u + s, z1, -.6), F(u, zt, -.8), .1, .1, 'bronze')
    u0, u1 = SIGN['u']; za, zb = SIGN['z']; D = SIGN['d']; e = .16
    q = [F(u0, za, e), F(u1, za, e), F(u1, zb, e), F(u0, zb, e)]; ext(g, q, (-o.x * D, -o.y * D, 0), 'white', back=True)
    g.face([F(4.0, za, -.1), F(u0, za, -.1), F(u0, zb, -.1), F(4.0, zb, -.1)], 'concrete')
    for k in range(1, 5):
        z = zb - (zb - za) * k / 5; g.face([F(u0, z - t, e + .02), F(u1, z - t, e + .02), F(u1, z + t, e + .02), F(u0, z + t, e + .02)], 'dark')
    for i in range(10):                                                                                             # floodlights on the back of the sign, towards the ice
        for j in range(4):
            u, z = u0 + (u1 - u0) * (j + .5) / 4, za + (zb - za) * (i + .5) / 10; r = .24
            g.face([F(u + r, z - r, e - D - .12), F(u - r, z - r, e - D - .12), F(u - r, z + r, e - D - .2), F(u + r, z + r, e - D - .2)], 'floodlight')
    def letter(c, x, z, w, hh, hw, e0, dep, solid):
        for x0, y0, x1, y1 in GLYPH[c]:
            A, B = Vector((x + (x0 - .5) * (w - 2 * hw), z + (y0 - .5) * (hh - 2 * hw))), Vector((x + (x1 - .5) * (w - 2 * hw), z + (y1 - .5) * (hh - 2 * hw))); v = (B - A).normalized(); A, B = A - v * hw * .98, B + v * hw * .98; s = Vector((-v.y, v.x)) * hw
            q = [A + s, A - s, B - s, B + s]; q = [F(k.x, k.y, e0 + dep) for k in q]
            if solid: ext(g, q, (-o.x * dep, -o.y * dep, 0), 'red')
            else: g.face(q, 'red')
    for text, x, (w, hh), zs, sw in LINES:
        for c, k in zip(text, zs): letter(c, x, z1 - k, w, hh, sw / 2, 0, .12, hi)
    for i, c in enumerate('МЕДЕУ'): letter(c, (u0 + u1) / 2, zb - (zb - za) * (i + .5) / 5, 1.4, 1.6, .15, e, .2, True)


def mast(g, x, y, zf, zr, s, hi):
    """Tapered lattice tower; the rack with forty floodlights hangs on the side of the ice (s = +1 or -1 along x), its foot at zr."""
    zt, b = zr + 12.4, zf - 4; H = lambda z: .85 + max(0., zr - z) * .0165; C = lambda z: [(x - H(z), y - H(z)), (x + H(z), y - H(z)), (x + H(z), y + H(z)), (x - H(z), y + H(z))]
    for p, q, r in zip(C(b), C(zr), C(zt)): g.beam((*p, b), (*q, zr), .24, .24, 'metal'); g.beam((*q, zr), (*r, zt), .2, .2, 'metal')
    n = round((zt - b) / (3.3 if hi else 4.2)); h = (zt - b) / n
    for i in range(n):
        z0, z1 = b + h * i, b + h * (i + 1); c0, c1 = C(z0), C(z1)
        for k in range(4):
            j = (k + 1) % 4; o = (c0[j][1] - c0[k][1], c0[k][0] - c0[j][0], 0)
            ribbon(g, (*c0[k], z0), (*c1[j], z1), .15, 'metal', up=o); ribbon(g, (*c0[j], z0), (*c1[k], z1), .15, 'metal', up=o); ribbon(g, (*c1[k], z1), (*c1[j], z1), .18, 'metal', up=o)
    xa, xb = x + s * 1.0, x + s * 2.9; hw, m = 2.3, 5; dz = (zt - zr) / m                                            # rack: five shelves, two rows of four lamps on each
    for yy in (y - hw, y, y + hw):
        for xx in (xa, xb): g.beam((xx, yy, zr), (xx, yy, zt), .11, .11, 'metal')
    for i in range(m + 1):
        z = zr + dz * i; g.face([(min(xa, xb), y - hw, z), (max(xa, xb), y - hw, z), (max(xa, xb), y + hw, z), (min(xa, xb), y + hw, z)], 'metal')
        if i == m: break
        for j in range(8):
            yy, c, r = y - hw + 2 * hw * (j % 4 + .5) / 4, z + dz * (.27 if j < 4 else .75), .34; xf = xb + s * .05
            f = [(xf - s * .1, yy - r, c - r), (xf - s * .1, yy + r, c - r), (xf + s * .14, yy + r, c + r), (xf + s * .14, yy - r, c + r)]; g.face(f[::s], 'floodlight')
            bk = (xf - s * .75, yy, c + .1)
            for k in range(4) if hi else (0, 2): g.face([f[k], f[(k + 1) % 4], bk][::-s], 'bronze')
    for e in (-.8, .8): g.beam((x - s * .8, y + e, zt), (x + s * .8, y + e, zt + 1.9), .1, .1, 'metal'); g.beam((x + s * .8, y + e, zt), (x + s * .8, y + e, zt + (4.6 if e > 0 else 1.9)), .1, .1, 'metal')


# -- embankment --------------------------------------------------------------------------------------------------------------------
YARD = [(-57.0, -62.0), (-68.0, -66.0), (-78.0, -78.0), (-97.5, -97.5), (-95.5, -112.5), (-88.5, -119.5), (-80.0, -116.5), (-74.0, -114.7), (-65.0, -113.3), (-54.0, -114.5), (-48.0, -116.4), (-42.0, -119.6), (-35.0, -123.6), (-28.0, -127.7),
        (-18.0, -130.6), (-7.0, -132.7), (10.0, -136.0), (26.0, -138.0)]
YARD_FOOT = [(-60.0, -58.0, -16.0), (-74.0, -62.0, -16.5), (-84.0, -74.0, -18.5), (-104.0, -94.0, -20.5), (-103.0, -115.0, -22.0), (-92.0, -127.0, -23.0), (-81.0, -124.0, -23.0), (-74.0, -122.5, -23.0), (-64.5, -121.0, -22.5), (-52.0, -122.5, -22.5),
             (-45.5, -124.0, -22.5), (-39.0, -127.0, -22.5), (-32.0, -131.0, -22.5), (-25.5, -135.0, -22.5), (-16.5, -138.5, -22.5), (-6.0, -141.0, -22.5), (12.0, -145.0, -22.0), (31.0, -146.0, -19.5)]


def embankment(g, hi):
    """Street in front of the building and the hillside: the ground the real stadium stands on, down to the terrain of the map."""
    flat(g, [*YARD, SLOPE_WALL[-1][:2], HALL_OUT[0], HALL_IN[-1], (0, -95), (-40, -70)], STREET, 'dark')
    skin(g, YARD_FOOT, [(*p, STREET) for p in YARD], 'ground')
    B = [(26.0, -138.0, STREET), *SLOPE_WALL[::-1], (25.8, -119.2, 2.6), (34.4, -114.4, 3.8), (43.2, -105.5, 4.8), (49.3, -95.1, 5.4), (53.4, -83.2, 6.0), (56.0, -76.0, 6.6), (58.0, -70.0, 7.4), (57.5, -60.0, 10.8), (57.5, -20.0, 10.8), (57.5, 20.0, 10.8), (57.5, 57.0, 10.0),
         on(55.4, 14, C1) + (8.6,), on(55.4, 30, C1) + (8.2,), on(55.4, 46, C1) + (8.1,), on(55.4, 60, C1) + (7.8,), on(55.4, 72, C1) + (4.4,), on(55.4, 81, C1) + (.6,)]
    M = [(29.0, -140.0, STREET - 1.5), (28.0, -137.0, STREET), (29.0, -134.0, -11.2), (30.0, -131.0, -7.0), (31.0, -128.0, -3.2), (33.0, -125.0, -.6), (36.0, -121.0, 1.8), (42.0, -115.0, 3.6), (50.0, -107.0, 4.8), (56.0, -97.0, 6.0), (60.5, -86.0, 7.4), (62.0, -78.5, 10.8), (70.0, -78.0, 10.8), (71.0, -60.0, 10.8),
         (71.0, -20.0, 10.8), (71.0, 20.0, 10.8), (71.0, 66.0, 10.2), (64.0, 78.0, 8.6), on(60.5, 30, C1) + (8.0,), on(59.5, 46, C1) + (7.8,), on(58.5, 60, C1) + (7.2,), on(57.2, 72, C1) + (3.6,), on(56.2, 81, C1) + (.2,)]
    F = [(36.0, -148.0, -18.0), (38.0, -144.0, -17.0), (42.0, -140.0, -16.0), (46.0, -136.0, -14.5), (51.0, -132.0, -12.5), (57.0, -127.0, -10.0), (63.0, -121.0, -8.0), (70.0, -113.0, -5.5), (78.0, -104.0, -2.5), (86.0, -94.0, .5), (93.0, -84.0, 3.0), (96.0, -76.0, 4.0), (97.0, -68.0, 4.2), (97.0, -56.0, 4.2),
         (97.0, -20.0, 4.0), (97.0, 20.0, 3.0), (95.0, 72.0, 5.0), (78.0, 92.0, -3.0), on(70.0, 30, C1) + (-3.0,), on(68.0, 46, C1) + (-4.0,), on(65.0, 60, C1) + (-4.0,), on(61.0, 72, C1) + (-3.0,), on(57.5, 81, C1) + (-3.0,)]
    skin(g, M, B, 'ground'); skin(g, F, M, 'ground'); g.face([YARD_FOOT[-1], F[0], M[0]], 'ground'); g.face([YARD_FOOT[-1], M[0], B[0]], 'ground')
    g.box(63.5, -78.0, 6.0, 71.5, -69.5, 10.9, 'stone', faces='nsewt')                                               # granite block under the first mast


def build(hi=False):
    g = Geo(7)
    with g.at(0, 0, LIFT):
        ice(g, hi); bowl(g, hi); stair_walls(g, hi); slab(g, hi); terrace(g, hi); hall(g, hi)
        right_stand(g, hi); left_stand(g, hi); pavilion(g, hi); back_stand(g, hi); pylon(g, hi)
        for x, y, zf, zr in MASTS: mast(g, x, y, zf, zr, -1 if x > 0 else 1, hi)
        embankment(g, hi)
    return g
