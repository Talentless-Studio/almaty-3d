"""Ascension (Zenkov) Cathedral, 1907, Panfilov Park: a wooden church with five patterned domes and a tent-roofed bell tower.

Plan from OpenStreetMap, heights and details measured on four photos whose cameras were solved together (see SOURCES.md).
Front (-Y) = the west entrance under the bell tower, +X = south. The altar side is +Y.
"""
import math
from kit import Geo, TAU, offset, rect

ID = 'ascension_cathedral'
META = dict(name_kk='Вознесенск кафедралды соборы', name_ru='Вознесенский кафедральный собор', name_en='Ascension Cathedral (Zenkov Cathedral)',
            lat=43.2587774, lon=76.9531114, rotation_deg=-85.2, height_m=46.5,
            osm_ids=['way/50648292'] + [f'way/{i}' for i in range(1456470529, 1456470538)])
COLOURS = {
    'wall': ('#efbd55', 0, .8, '#ffb347', .16), 'wall2': ('#f3d597', 0, .8, '#ffc873', .16), 'trim': ('#f3f1ea', 0, .65, '#ffdca0', .18), 'white': ('#f4f3ee', 0, .5, '#ffe2b0', .16),
    'roof': '#3f9a7c', 'base': '#8c323a', 'stone': '#a7a49c', 'dark': '#3a322c', 'gold': ('#d2a03a', .75, .30, '#ffa52a', .16),
    'red': ('#d4423b', 0, .55, '#ff6a4a', .12), 'blue': ('#377fc2', 0, .5, '#4a9bff', .12), 'green': ('#37957f', 0, .5, '#4fd0b0', .10), 'glass': '#2b3a45', 'door': '#6d4526'}
SMOOTH = 31
SHOTS = {
    'front': dict(az=0, el=0, shift=True, size=(760, 960)), 'side': dict(az=90, el=0, shift=True), 'quarter': dict(az=38, el=9, zoom=.72), 'night': dict(az=-30, el=3, night=True, zoom=.75),
    'close': dict(az=62, el=6, target=(2, 5, 23), dist=62, lens=42, size=(1000, 760)),
    'p041': dict(az=-1.2, el=0, z=1.6, target=(-.3, -11.85, 23.4), dist=69.2, lens=58, size=(960, 1230), shift=True),
    'p043': dict(az=.6, el=0, z=23.5, target=(0, -11.85, 19), dist=56.8, lens=44, size=(960, 1280)),
    'p014': dict(az=90, el=0, z=3.6, target=(0, 1.4, 20.5), dist=83, lens=47, size=(1280, 1011)),
    'p042': dict(az=90, el=0, z=27.1, target=(0, 3.4, 20), dist=61, lens=25.8, size=(1280, 960)),
    'domes': dict(az=90, el=2, target=(9, 9.5, 24), dist=48, lens=48, size=(1280, 814)),
    'porch': dict(az=22, el=-4, target=(2, -22, 9), dist=34, lens=30, size=(960, 1200)),
    'tower': dict(az=0, el=2, target=(0, -13, 29), dist=30, lens=42, size=(800, 1200)),
}

SKIRT = -2.0
# walls (half widths and depths), all at the wall face
WM, YW, YE, CY = 13.45, -3.95, 23.0, 9.52                # main block and its centre
WA, YA, YP = 6.9, -18.75, -25.3                          # west arm, west porch
YT, HT = -11.85, 3.55                                    # bell tower axis and half width
WG, YG, YGC = 12.25, 26.5, 27.4                          # low east gallery, its middle part
EAVE = .62
HI = False                                               # set by build(): finer patterns, bars and circles for close-ups
# levels
Z_FLOOR, Z_LOW, Z_LG, Z_UP, Z_UC, Z_MG = 1.15, 5.70, 6.35, 6.85, 12.15, 12.95
DX, DR = 9.5, 9.55                                       # small domes at (+-DX, CY +- DR)


# -- small parts, all in a local frame where the wall runs along +x and looks to -y ---------------------------------------
def quad(g, x0, z0, x1, z1, m, y=0.0, uv=None):
    g.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], m, uv)


def wall(g, u0, u1, z0, z1, holes, m, y=0.0):
    """Wall panel with holes [(x0, x1, za, zb)] left open."""
    u = u0
    for a, b, za, zb in sorted(holes):
        if a - u > 1e-3:
            quad(g, u, z0, a, z1, m, y)
        if za - z0 > 1e-3:
            quad(g, a, z0, b, za, m, y)
        if z1 - zb > 1e-3:
            quad(g, a, zb, b, z1, m, y)
        u = b
    if u1 - u > 1e-3:
        quad(g, u, z0, u1, z1, m, y)


def ring(g, o, i, m, y=0.0):
    """Flat frame between two rectangles (x0, z0, x1, z1)."""
    a = [(o[0], o[1]), (o[2], o[1]), (o[2], o[3]), (o[0], o[3])]; b = [(i[0], i[1]), (i[2], i[1]), (i[2], i[3]), (i[0], i[3])]
    for k in range(4):
        j = (k + 1) % 4
        g.face([(a[k][0], y, a[k][1]), (a[j][0], y, a[j][1]), (b[j][0], y, b[j][1]), (b[k][0], y, b[k][1])], m)


def panes(g, x0, z0, x1, z1, nx, ny, y, lit=.55, bar=.08, h=0.3):
    """Glass with white glazing bars, one random value per window."""
    r = g.rnd.random(); m = 'window_lit' if g.rnd.random() < lit else 'glass'; uv = [(r, h)] * 4
    dz, dx = (z1 - z0) / ny, (x1 - x0) / nx
    for j in range(ny):
        a, b = z0 + j * dz + (bar / 2 if j else 0), z0 + (j + 1) * dz - (bar / 2 if j < ny - 1 else 0)
        for i in range(nx):
            c, d = x0 + i * dx + (bar / 2 if i else 0), x0 + (i + 1) * dx - (bar / 2 if i < nx - 1 else 0)
            quad(g, c, a, d, b, m, y, uv)
            if i < nx - 1:
                quad(g, d, a, d + bar, b, 'white', y)
        if j < ny - 1:
            quad(g, x0, b, x1, b + bar, 'white', y)


def ledge(g, x0, x1, z0, z1, out, m, top=None):
    g.box(x0, -out, z0, x1, 0, z1, m, top=top, faces='sewt')


def pediment(g, u, w, z, h=1.0, out=.2, m='trim'):
    """The carved window hood: a shelf with a small peak in the middle."""
    a, c = w / 2 + .12, w * .30
    p = [(u - a, z), (u + a, z), (u + a, z + h * .50), (u + c, z + h * .56), (u, z + h), (u - c, z + h * .56), (u - a, z + h * .50)]
    g.face([(x, -out, q) for x, q in p], m)
    for k, ((x0, q0), (x1, q1)) in enumerate(zip(p, p[1:] + p[:1])):
        if HI or k in (2, 3, 4, 5):
            g.face([(x0, -out, q0), (x0, 0, q0), (x1, 0, q1), (x1, -out, q1)], m)
    if HI:                                                                   # thin blue line under the peak
        b, d = w / 2 - .05, w * .26
        g.face([(u - b, -out - .02, z + h * .20), (u + b, -out - .02, z + h * .20), (u + b, -out - .02, z + h * .29), (u + d, -out - .02, z + h * .34), (u, -out - .02, z + h * .70), (u - d, -out - .02, z + h * .34), (u - b, -out - .02, z + h * .29)], 'blue')
        g.face([(u - b, -out - .03, z + h * .10), (u + b, -out - .03, z + h * .10), (u + b, -out - .03, z + h * .19), (u + d, -out - .03, z + h * .24), (u, -out - .03, z + h * .56), (u - d, -out - .03, z + h * .24), (u - b, -out - .03, z + h * .19)], 'trim')


def window(g, u, w, z0, z1, hi, kind='ped', nx=2, ny=3, sur=.30, lights=1, gap=.34, h=.3, sill=True, ph=1.0, plain=False):
    """White surround, reveal, glazing and hood; returns the hole to leave in the wall."""
    x0, x1 = u - w / 2, u + w / 2
    o = (x0 - sur, z0 - .12, x1 + sur, z1 + .16); d = .16
    if not hi:
        ny = max(2, ny - 1)
    lw = (w - gap * (lights - 1)) / lights
    for k in range(lights):
        a, b = x0 + k * (lw + gap), x0 + k * (lw + gap) + lw
        for q in ([(a, 0, z0), (b, 0, z0), (b, d, z0), (a, d, z0)], [(b, 0, z0), (b, 0, z1), (b, d, z1), (b, d, z0)], [(b, 0, z1), (a, 0, z1), (a, d, z1), (b, d, z1)], [(a, 0, z1), (a, 0, z0), (a, d, z0), (a, d, z1)])[0 if hi else 1:]:
            g.face(q, 'trim')
        panes(g, a, z0, b, z1, *((1, 1) if plain else (nx, ny)), d, h=h)
        if k:
            quad(g, a - gap, z0, a, z1, 'trim')
    ring(g, o, (x0, z0, x1, z1), 'trim')
    if plain:
        return (o[0], o[2], o[1], o[3])
    if kind == 'ped':
        pediment(g, u, w + 2 * sur, z1 + .16, ph)
    elif kind == 'hood':
        ledge(g, o[0] - .1, o[2] + .1, z1 + .28, z1 + .66, .24, 'trim')
    if sill:
        g.box(o[0] - .08, -.16, z0 - .34, o[2] + .08, 0, z0 - .12, 'trim', faces='sewt' if hi else 'st')
    return (o[0], o[2], o[1], o[3])


def pilaster(g, u, w, z0, z1, out=.2, cap=.5, foot=.55, m='trim'):
    g.box(u - w / 2 + .08, -out, z0 + foot, u + w / 2 - .08, 0, z1 - cap, m, faces='sew')
    g.box(u - w / 2, -out - .09, z1 - cap, u + w / 2, 0, z1, m, faces='sewb' if HI else 'sew')
    if foot:
        ledge(g, u - w / 2, u + w / 2, z0, z0 + foot, out + .09, m)


def cornice(g, poly, z0, z1, out=EAVE, closed=True, roof='roof', skip=()):
    """White cornice with a red line and a green gutter round a plan (counter-clockwise)."""
    h = z1 - z0; R = lambda e, z: [(*p, z) for p in (offset(poly, e) if closed else openoff(poly, e))]
    rings = [R(0, z0), R(.16, z0 + .02), R(.16, z0 + h * .38), R(.22, z0 + h * .38), R(.24, z0 + h * .50), R(out - .12, z0 + h * .58), R(out, z0 + h * .86), R(out, z1)]
    mats = ['trim', 'trim', 'trim', 'red', 'trim', 'trim', roof]
    for j in range(len(rings) - 1):
        r, s = rings[j], rings[j + 1]; n = len(r)
        for i in range(n if closed else n - 1):
            if i in skip:
                continue
            k = (i + 1) % n
            g.face([r[i], r[k], s[k], s[i]], mats[j])


def openoff(line, d):
    """Offset of an open polyline to its right-hand (outer) side."""
    out = []
    for i, p in enumerate(line):
        a = line[i - 1] if i else None; b = line[i + 1] if i < len(line) - 1 else None
        n = []
        for q, r in ((a, p), (p, b)):
            if q and r:
                L = math.dist(q, r); n.append(((r[1] - q[1]) / L, -(r[0] - q[0]) / L))
        if len(n) == 1:
            m, k = n[0], 1
        else:
            m = (n[0][0] + n[1][0], n[0][1] + n[1][1]); k = 1 / max(.35, m[0] * n[0][0] + m[1] * n[0][1])
        out.append((p[0] + m[0] * d * k, p[1] + m[1] * d * k))
    return out


def lace(g, x0, x1, z, h=.55, y=0.0, step=.75, m='white'):
    """Openwork railing: two rails and a row of rhombic rings, as a flat sheet."""
    for a, b in ((0, .07), (h - .07, h)):
        quad(g, x0, z + a, x1, z + b, m, y)
    n = max(1, round((x1 - x0) / step / (.8 if HI else 1.4))); s = (x1 - x0) / n; c = z + h / 2; r = h / 2 - .05
    for i in range(n):
        u = x0 + (i + .5) * s; k = s / 2
        o = [(u - k, c), (u, c - r), (u + k, c), (u, c + r)]; q = [(u - k * .55, c), (u, c - r * .5), (u + k * .55, c), (u, c + r * .5)]
        for j in range(4):
            t = (j + 1) % 4
            g.face([(o[j][0], y, o[j][1]), (o[t][0], y, o[t][1]), (q[t][0], y, q[t][1]), (q[j][0], y, q[j][1])], m)


# -- domes ------------------------------------------------------------------------------------------------------------------
def harlequin(g, prof, n, W, H, colours, a0=0.0, skip=None, rib=.13, rib_mat='gold', phase=0):
    """Rhombic shingles on an n-sided dome or tent. prof = [(z, apothem)] upwards; colours = the coloured rows from the bottom,
    phase = 1 moves the coloured rows sideways by half a rhombus."""
    Y = [0.0]
    for p, q in zip(prof, prof[1:]):
        Y.append(Y[-1] + math.dist(p, q))
    L = Y[-1]; nb = max(2, round(L / (H / 2))); h2 = L / nb; T = math.tan(math.pi / n)

    def at(y):
        for (za, aa), (zb, ab), ya, yb in zip(prof, prof[1:], Y, Y[1:]):
            if y <= yb + 1e-9:
                t = (y - ya) / (yb - ya); return za + (zb - za) * t, aa + (ab - aa) * t
        return prof[-1]
    lv = [at(j * h2) for j in range(nb + 1)]
    for f in range(n):
        th = a0 + TAU * f / n; nx, ny = math.cos(th), math.sin(th); tx, ty = -ny, nx
        P = lambda x, t, j: tuple(c for c in (
            nx * (lv[j][1] + (lv[j + 1][1] - lv[j][1]) * t) + tx * x, ny * (lv[j][1] + (lv[j + 1][1] - lv[j][1]) * t) + ty * x, lv[j][0] + (lv[j + 1][0] - lv[j][0]) * t))
        for j in range(nb):
            w0, w1 = lv[j][1] * T, lv[j + 1][1] * T; odd = (j + phase) % 2; zc = (lv[j][0] + lv[j + 1][0]) / 2
            m = int(max(w0, w1) / W) + 2
            for i in range(-m, m + 1):
                for tri, row, cen in (([((i + .5 * odd) * W - W / 2, 0), ((i + .5 * odd) * W + W / 2, 0), ((i + .5 * odd) * W, 1)], j, (i + .5 * odd) * W),
                                      ([((i + .5 * (1 - odd)) * W, 0), ((i + .5 * (1 - odd)) * W + W / 2, 1), ((i + .5 * (1 - odd)) * W - W / 2, 1)], j + 1, (i + .5 * (1 - odd)) * W)):
                    p = tri
                    for s in (1, -1):                                        # clip by the two ribs
                        q = []
                        d = lambda v: w0 + (w1 - w0) * v[1] - s * v[0]
                        for a, b in zip(p, p[1:] + p[:1]):
                            da, db = d(a), d(b)
                            if da >= -1e-9:
                                q.append(a)
                            if da * db < -1e-12:
                                k = da / (da - db); q.append((a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k))
                        p = q
                        if len(p) < 3:
                            break
                    if len(p) < 3 or abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))) < 2e-3:
                        continue
                    if skip and skip(cen, zc):
                        continue
                    g.face([P(x, t, j) for x, t in p], colours[(row // 2) % len(colours)] if row % 2 == 0 else 'white')
    if rib:
        k = 1 / math.cos(math.pi / n)
        for f in range(n):
            th = a0 + TAU * (f + .5) / n; c, s = math.cos(th), math.sin(th)
            row = lambda e, side: [(c * (p[1] * k + e) - s * side, s * (p[1] * k + e) + c * side, p[0]) for p in prof]
            a, b, d = row(-.03, -rib), row(.07, 0), row(-.03, rib)
            for u, v in ((a, b), (b, d)):
                for p, q, r, t in zip(u, v, v[1:], u[1:]):
                    g.face([p, q, r, t], rib_mat)


def fan(g, r, z0, e, rings, n, y=0.0):
    """Concentric half rings [(outer, inner, slot)], relative radii, e = height / radius."""
    P = lambda k, t: (-k * r * math.cos(t), y, z0 + k * r * e * math.sin(t))
    for a, b, m in rings:
        T = [math.pi * i / n for i in range(n + 1)]
        if b <= 0:
            g.face([P(a, t) for t in T][::-1], m)
        else:
            for t0, t1 in zip(T, T[1:]):
                g.face([P(a, t0), P(a, t1), P(b, t1), P(b, t0)], m)


def barrel(g, r, z0, e, depth, n, m='roof', y=0.0):
    """Curved roof behind an arch, from the front plane back by `depth`."""
    P = lambda t, v: (-r * math.cos(t), v, z0 + r * e * math.sin(t))
    for i in range(n):
        t0, t1 = math.pi * i / n, math.pi * (i + 1) / n
        g.face([P(t0, y), P(t0, y + depth), P(t1, y + depth), P(t1, y)], m)


def sunburst(g, r, z0, e, petals, depth, hi, small, plain=False):
    """Kokoshnik of the drums: moulded rim, red petals in white outlines on blue, a half-round window or a small sun."""
    P = lambda k, t: (-k * r * math.cos(t), 0, z0 + k * r * e * math.sin(t))
    n = petals
    if plain:
        fan(g, r, z0, e, [(1, .82, 'trim'), (.82, .62, 'blue'), (.62, 0, 'red')], n); barrel(g, r, z0, e, depth, n)
        return
    if small:
        fan(g, r, z0, e, [(1, .89, 'trim'), (.89, .79, 'wall2'), (.79, .74, 'trim')] if hi else [(1, .88, 'trim'), (.88, .75, 'wall2')], n)
        r1, r0 = (.74 if hi else .75), .30
    else:
        fan(g, r, z0, e, [(1, .95, 'trim'), (.95, .85, 'wall2'), (.85, .78, 'trim')] if hi else [(1, .86, 'wall2'), (.86, .78, 'trim')], n)
        r1, r0 = .78, .40
    d = math.pi / n; w = d * (.10 if hi or not small else .08); rm = r1 - (r1 - r0) * (.26 if hi else .30); rt = r1 - (r1 - r0) * .07; rw = rm + (rt - rm) * .45
    F = lambda pts, m: g.face(pts, m)
    for k in range(n):
        a, b, c = k * d, (k + 1) * d, (k + .5) * d
        if hi:
            F([P(r0, a + w), P(rm, a + w), P(rt - .015, a + d * .33), P(rt - .015, b - d * .33), P(rm, b - w), P(r0, b - w)], 'red')
        else:
            F([P(r0, a + w), P(rm, a + w), P(rt, c - d * .2), P(rt, c + d * .2), P(rm, b - w), P(r0, b - w)], 'red')
    for k in range(n + 1):                                                   # white outlines and the blue between the tips
        t = k * d; a, b = max(0, t - w), min(math.pi, t + w)
        F([P(r0, a), P(rm, a), P(rm, b), P(r0, b)], 'white')
        l, q = max(0, t - d / 2), min(math.pi, t + d / 2)
        if hi:
            lo, hi_ = max(0, t - d * .33), min(math.pi, t + d * .33)
            left, right = [P(rm, a), P(rt - .015, lo), P(rt - .015, l), P(rt + .02, l), P(rw, a)], [P(rw, b), P(rt + .02, q), P(rt - .015, q), P(rt - .015, hi_), P(rm, b)]
            if k:
                F([P(rm, a), P(rt - .015, t - d * .33), P(rt - .015, l), P(rt + .035, l), P(rt + .03, t - d * .30), P(rw, t)], 'white')
            if k < n:
                F([P(rm, b), P(rw, t), P(rt + .03, t + d * .30), P(rt + .035, q), P(rt - .015, q), P(rt - .015, t + d * .33)], 'white')
            F(([P(rt + .035, l), P(r1, l)] if k else [P(r1, 0)]) + [P(r1, t)] * (0 < k < n) + ([P(r1, q), P(rt + .035, q)] if k < n else [P(r1, math.pi)]) + ([P(rt + .03, t + d * .30)] if k < n else []) + [P(rw, t)] + ([P(rt + .03, t - d * .30)] if k else []), 'blue')
        else:
            F(([P(rm, a), P(rt, l + d * .3), P(rt, l), P(r1, l)] if k else [P(rm, 0), P(r1, 0)]) + ([P(r1, t)] if 0 < k < n else []) + ([P(r1, q), P(rt, q), P(rt, q - d * .3), P(rm, b)] if k < n else [P(r1, math.pi), P(rm, math.pi)]), 'blue')
    if small:
        fan(g, r, z0, e, [(r0, r0 * .82, 'white'), (r0 * .82, r0 * .55, 'blue'), (r0 * .55, 0, 'red')] if hi else [(r0, r0 * .60, 'blue'), (r0 * .60, 0, 'red')], 8 if hi else 4)
    else:
        m = 8 if hi else 6
        fan(g, r, z0, e, [(r0, r0 * .76, 'white')], m)
        rr = g.rnd.random(); s = r0 * .76; w = .05                           # half-round window with bars like rays
        lit = 'window_lit' if g.rnd.random() < .6 else 'glass'
        for k in range(m):
            a, b = math.pi * k / m + (w if k else 0), math.pi * (k + 1) / m - (w if k < m - 1 else 0)
            g.face([P(.04, (a + b) / 2), P(s, a), P(s, b)], lit, [(rr, .6)] * 3)
            if k:
                g.face([P(.04, (a + b) / 2 - math.pi / m), P(s, math.pi * k / m - w), P(s, a), P(.04, (a + b) / 2)], 'white')
    barrel(g, r, z0, e, depth, n)


def onion(g, prof, m='gold'):
    """Eight gilded facets, like the real ones."""
    g.revolve(prof, 8, m, a0=math.pi / 8)


def cross(g, z0, z1, arm, low, hi, big=False, y=0.0):
    """Gilded cross facing west: bars, round bosses, a slanted lower bar."""
    h = z1 - z0; za = z0 + h * (.66 if big else .70); t = .045
    b = lambda x0, q0, x1, q1, m='gold': g.box(x0, y - t, q0, x1, y + t, q1, m, faces='nsewt' if hi else 'nsew')
    b(-.06, z0, .06, z1 - .1); b(-arm, za - .055, arm, za + .055); b(-low, z0 + h * .30 - .05, low, z0 + h * .30 + .05)
    r = .20 if big else .14
    pts = [(0, za), (-arm + r, za), (arm - r, za), (0, z1 - r)] + ([(0, z0 + h * .30), (0, z0 + h * .48)] if big else [])
    for x, z in pts:
        k = 8 if hi else 5 if big else 4; q = [(x + r * math.cos(TAU * i / k), z + r * math.sin(TAU * i / k)) for i in range(k)]
        g.face([(a, y - t - .02, c) for a, c in q], 'gold'); g.face([(a, y + t + .02, c) for a, c in q][::-1], 'gold')


def chains(g, z0, r0, z1, r1, n=4):
    for i in range(n if HI else 0):
        a = TAU * (i + .5) / n
        p, q = (r0 * math.cos(a), r0 * math.sin(a), z0), (r1 * math.cos(a), r1 * math.sin(a), z1)
        g.tube(p, q, .02, 3, 'gold')


def octa(a, z=None, a0=0.0):
    k = a / math.cos(math.pi / 8)
    p = [(k * math.cos(a0 + TAU * (i + .5) / 8), k * math.sin(a0 + TAU * (i + .5) / 8)) for i in range(8)]
    return p if z is None else [(*q, z) for q in p]


def rings8(g, prof, mats):
    """Octagonal profile [(apothem, z)]."""
    g.loft([octa(a, z) for a, z in prof], mats)


def small_dome(g, hi, inner):
    """inner(f) is true for the facets that look at the central dome: plainer in the web version."""
    a = 3.42; hw = a * math.tan(math.pi / 8)
    if hi:
        rings8(g, [(a, 13.0), (a, 14.86), (a + .10, 14.88), (a + .10, 15.02), (a + .16, 15.04), (a + .16, 15.20), (a + .02, 15.34), (a, 15.34)], ['wall2', 'trim', 'blue', 'trim', 'red', 'trim', 'trim'])
    else:
        rings8(g, [(a, 13.0), (a, 14.86), (a + .14, 14.90), (a + .14, 15.04), (a + .15, 15.20), (a, 15.34)], ['wall2', 'trim', 'blue', 'red', 'trim'])
    for f in range(8):
        plain = not hi and inner(f)
        with g.at(rot=45 * f), g.at(y=-a):
            hole = window(g, 0, 1.12, 15.80, 18.10, hi, nx=2, ny=3, sur=.34, h=.45, sill=False, ph=.62, plain=plain)
            wall(g, -hw, hw, 15.34, 18.86, [hole], 'wall2')
    if hi:
        rings8(g, [(a, 18.86), (a + .10, 18.88), (a + .10, 19.02), (a + .14, 19.03), (a + .14, 19.11), (a + .16, 19.12), (a + .16, 19.24), (a + .26, 19.32), (a + .26, 19.50), (a - .1, 19.60)], ['trim', 'trim', 'trim', 'blue', 'trim', 'red', 'trim', 'trim', 'roof'])
    else:
        rings8(g, [(a, 18.86), (a + .12, 18.90), (a + .15, 19.08), (a + .16, 19.24), (a + .26, 19.50), (a - .1, 19.60)], ['trim', 'trim', 'red', 'trim', 'roof'])
    k = (a + .02) * math.tan(math.pi / 8) - .02
    for f in range(8):
        with g.at(rot=45 * f), g.at(y=-(a + .02)):
            sunburst(g, k, 19.58, 1.62 / k, 9 if hi else 6, 1.05, hi, True, plain=not hi and inner(f))
    prof = [(20.05, 3.36), (20.75, 3.27), (21.46, 3.08), (22.10, 2.76), (22.78, 2.28), (23.45, 1.80), (24.08, 1.37), (24.72, 1.03)]
    g.loft([octa(3.0, 19.6), octa(3.36, 20.05)], 'roof')
    harlequin(g, prof if hi else prof[::2] + prof[-1:], 8, *((1.0, .95) if hi else (1.22, 1.16)), ['green', 'blue'], rib=.07)
    g.revolve([(1.05, 24.68), (1.13, 24.74), (1.13, 24.98), (.84, 25.10), (.76, 25.36), (.72, 25.40), (.80, 26.02), (.98, 26.14), (1.10, 26.30), (1.10, 26.50), (.92, 26.58)], 8,
              ['red', 'red', 'trim', 'trim', 'trim', 'red', 'trim', 'red', 'red', 'gold'], a0=math.pi / 8)
    for i in range(8 if hi else 0):                                          # white posts between the red panels of the neck
        a = TAU * (i + .5) / 8
        g.tube((.74 * math.cos(a), .74 * math.sin(a), 25.36), (.82 * math.cos(a), .82 * math.sin(a), 26.04), .07, 4, 'trim')
    onion(g, [(.90, 26.54), (1.03, 26.92), (1.08, 27.38), (1.04, 27.84), (.90, 28.22), (.66, 28.56), (.42, 28.90), (.27, 29.22), (.17, 29.60)] if hi else [(.90, 26.54), (1.07, 27.08), (1.06, 27.72), (.78, 28.26), (.43, 28.64), (.29, 29.08), (.17, 29.60)])
    g.revolve([(.10, 29.58), (.27, 29.78), (.27, 30.02), (.08, 30.24)], 8 if hi else 6, 'gold')
    cross(g, 30.2, 33.4, .79, .36, hi)
    chains(g, 27.6, 1.06, 32.3, .42)


def central_dome(g, hi):
    a = 6.9; T = math.tan(math.pi / 8); hw = a * T
    rings8(g, [(a, 15.0), (a, 16.50), (a + .12, 16.52), (a + .12, 16.68), (a + .20, 16.70), (a + .20, 16.88), (a + .02, 17.02), (a, 17.02)], ['wall2', 'trim', 'blue', 'trim', 'red', 'trim', 'trim'])
    for f in range(8):
        with g.at(rot=45 * f), g.at(y=-a):
            hole = window(g, 0, 2.52, 17.35, 20.65, hi, nx=2, ny=4, sur=.42, lights=2, gap=.42, h=.55, sill=False, ph=1.15)
            wall(g, -hw, hw, 17.02, 23.2, [hole], 'wall2')
            for s in (-1, 1):                                                # paired pilasters by the corners
                for u, w in ((2.08, .36), (2.56, .36)):
                    g.box(s * u - w / 2, -.16, 17.9, s * u + w / 2, 0, 21.55, 'trim', faces='sew')
                ledge(g, min(s * 1.86, s * (hw + .06)), max(s * 1.86, s * (hw + .06)), 17.02, 17.9, .22, 'trim')
                ledge(g, min(s * 1.86, s * (hw + .06)), max(s * 1.86, s * (hw + .06)), 21.55, 21.75, .22, 'trim')
                if hi:
                    ledge(g, min(s * 2.0, s * hw), max(s * 2.0, s * hw), 22.05, 22.85, .10, 'trim')
    rings8(g, [(a, 23.2), (a + .14, 23.22), (a + .14, 23.44), (a + .20, 23.46), (a + .20, 23.56), (a + .34, 23.70), (a + .34, 23.98), (a - .1, 24.12)], ['trim', 'trim', 'trim', 'red', 'trim', 'trim', 'roof'])
    k = (a + .04) * T - .03
    for f in range(8):
        with g.at(rot=45 * f), g.at(y=-(a + .04)):
            sunburst(g, k, 24.08, 2.80 / k, 11 if hi else 9, 1.5, hi, False)
    prof = [(25.0, 6.62), (26.0, 6.50), (26.8, 6.30), (27.6, 6.00), (28.4, 5.58), (29.2, 5.02), (30.0, 4.28), (30.7, 3.45), (31.3, 2.55), (31.62, 2.05)]
    g.loft([octa(6.2, 24.1), octa(6.62, 25.0)], 'roof')
    harlequin(g, prof if hi else prof[::2] + prof[-1:], 8, *((1.0, .92) if hi else (1.25, 1.16)), ['blue', 'green', 'red'], rib=.10)
    rings8(g, [(2.08, 31.58), (2.16, 31.62), (2.16, 31.95), (2.24, 31.97), (2.24, 32.18), (2.32, 32.30), (2.32, 32.56), (1.0, 32.58)], ['red', 'red', 'trim', 'blue', 'trim', 'trim', 'trim'])
    for f in range(8):                                                       # gilded balustrade
        with g.at(rot=45 * f), g.at(y=-2.16):
            lace(g, -.89, .89, 32.58, .92, step=.6, m='gold')
    g.revolve([(1.12, 32.56), (1.12, 34.02), (1.34, 34.16), (1.36, 34.34), (1.18, 34.46)], 8, ['red', 'trim', 'red', 'gold'], a0=math.pi / 8)
    onion(g, [(1.14, 34.42), (1.28, 34.84), (1.33, 35.30), (1.26, 35.74), (1.03, 36.14), (.70, 36.44), (.40, 36.70), (.24, 36.98)] if hi else [(1.14, 34.42), (1.32, 34.98), (1.31, 35.58), (.98, 36.10), (.54, 36.44), (.23, 36.98)])
    g.revolve([(.12, 36.94), (.32, 37.12), (.32, 37.38), (.10, 37.62)], 8, 'gold')
    cross(g, 37.6, 40.9, .86, .40, hi)
    chains(g, 35.3, 1.28, 39.8, .46)


# -- bell tower --------------------------------------------------------------------------------------------------------------
def tower(g, hi):
    sq = lambda h, z=None: rect(-h, -h, h, h) if z is None else [(*p, z) for p in rect(-h, -h, h, h)]
    L = lambda prof, mats: g.loft([sq(h, z) for h, z in prof], mats)
    h = HT
    L([(h, 12.8), (h, 16.10), (h + .10, 16.12), (h + .10, 16.34), (h + .20, 16.44), (h + .20, 16.62), (h, 16.72)], ['wall2', 'trim', 'trim', 'trim', 'trim', 'roof'])
    piers = [(-3.55, -2.62), (-2.05, -.80), (.80, 2.05), (2.62, 3.55)]
    for f in range(4):
        with g.at(rot=90 * f), g.at(y=-h):
            for a, b in piers:                                               # belfry columns, panelled
                quad(g, a, 16.72, b, 20.72, 'wall2')
                for x, m in ((a, 1), (b, 0)):
                    q = [(x, 0, 16.72), (x, .55, 16.72), (x, .55, 20.72), (x, 0, 20.72)]
                    g.face(q[::-1] if m else q, 'wall2')
                ledge(g, a - .03, b + .03, 20.08, 20.72, .07, 'trim')
                if not hi:
                    quad(g, a + .2, 18.36, b - .2, 19.90, 'trim', -.03); quad(g, a + .3, 18.46, b - .3, 19.80, 'wall2', -.05); continue
                ledge(g, a - .03, b + .03, 18.0, 18.16, .07, 'trim')
                c0, c1 = a + .20, b - .20
                for z0, z1 in ((16.95, 17.82), (18.36, 19.90)):
                    ring(g, (c0 - .05, z0 - .05, c1 + .05, z1 + .05), (c0 + .05, z0 + .05, c1 - .05, z1 - .05), 'trim', -.025)
            for a, b in ((-2.62, -2.05), (-.80, .80), (2.05, 2.62)):         # balustrade
                quad(g, a, 17.95, b, 18.15, 'white', .1); quad(g, a, 16.72, b, 16.86, 'white', .1)
                n = max(2, round((b - a) / (.2 if hi else .28)))
                for i in range(n):
                    u = a + (i + .5) * (b - a) / n; quad(g, u - .05, 16.86, u + .05, 17.95, 'white', .1)
            for row, zb, r, c, e, dep in ((0, 21.32, 1.19, 2.34, 1.05, .9), (1, 24.10, 1.10, 2.17, 1.04, .8)):
                for i in (-1, 0, 1):
                    with g.at(x=i * c, y=-.02 if row == 0 else .14):
                        n = 10 if hi else 6
                        fan(g, r, zb, e, [(1, .875, 'trim'), (.875, .68, 'wall2'), (.68, .545, 'white'), (.545, .31, 'blue'), (.31, .245, 'white'), (.245, 0, 'red')] if hi else [(1, .86, 'trim'), (.86, .68, 'wall2'), (.68, .55, 'white'), (.55, .28, 'blue'), (.28, 0, 'red')], n)
                        barrel(g, r, zb, e, dep if row else .35, n)
                        if hi and r > 1:                                     # shadow gaps of the dentils
                            for k in range(17):
                                t = math.pi * (k + .5) / 17; P = lambda q, v: (-(q * r * math.cos(t) - v * math.sin(t)), -.012, zb + (q * r * math.sin(t) + v * math.cos(t)) * e)
                                g.face([P(.56, -.018), P(.665, -.018), P(.665, .018), P(.56, .018)], 'metal')
    # dark inside of the belfry, floor and bells
    g.loft([sq(h - .55, 16.72), sq(h - .55, 20.72)], 'dark'); g.face(sq(h, 16.74), 'stone'); g.face(sq(h, 20.72)[::-1], 'dark')
    # cornices and the yellow storey between the rows of arches
    L([(h, 20.72), (h + .12, 20.74), (h + .12, 21.00), (h + .20, 21.08), (h + .20, 21.22), (h - .02, 21.32)], ['trim', 'trim', 'trim', 'trim', 'roof'])
    q = h - .10
    L([(q, 21.3), (q, 23.06), (h + .06, 23.08), (h + .06, 23.42), (h + .12, 23.44), (h + .12, 23.58), (h + .22, 23.66), (h + .22, 23.98), (2.2, 24.14)], ['wall2', 'trim', 'trim', 'trim', 'red', 'trim', 'trim', 'roof'])
    # tent
    slope = (3.20 - 1.02) / 9.6; half = lambda z: 3.20 - (z - 24.1) * slope
    harlequin(g, [(23.82, half(23.82)), (27.02, half(27.02))], 4, 1.04, .82, ['green', 'red', 'blue', 'green', 'red'], rib=0, phase=1, skip=lambda x, z: z < 24.1)
    harlequin(g, [(27.32, half(27.32)), (33.7, half(33.7))], 4, 1.04, .82, ['green', 'red', 'blue'], rib=0, phase=1, skip=lambda x, z: abs(x) < .72 and z < 31.2)
    L([(half(27.02) - .02, 27.0), (half(27.0) + .06, 27.0), (half(27.3) + .06, 27.32), (half(27.32) - .02, 27.34)], 'trim')
    for i in range(4):
        a = TAU * (i + .5) / 4; c = lambda z, e: (math.cos(a) * (half(z) * math.sqrt(2) + e), math.sin(a) * (half(z) * math.sqrt(2) + e), z)
        g.beam(c(24.3, .02), c(33.75, .02), .30, .16, 'gold')
    for f in range(4):
        with g.at(rot=90 * f):
            dormer(g, hi, half)
    # neck, onions, cross
    L([(1.02, 33.55), (1.16, 33.68), (1.16, 34.02), (.96, 34.42), (.90, 34.42), (.90, 35.78), (1.04, 35.86), (1.12, 36.10), (1.28, 36.24), (1.28, 36.50), (1.10, 36.62)], ['red', 'red', 'roof', 'trim', 'trim', 'trim', 'white', 'trim', 'red', 'gold'])
    for f in range(4):
        with g.at(rot=90 * f), g.at(y=-.90):
            quad(g, -.60, 34.62, .60, 35.60, 'red', -.03)
            for x in (-.2, .2):
                quad(g, x - .035, 34.62, x + .035, 35.60, 'white', -.05)
            for z in (34.95, 35.28):
                quad(g, -.60, z - .035, .60, z + .035, 'white', -.06)
    onion(g, [(1.26, 36.60), (1.58, 37.02), (1.70, 37.48), (1.64, 37.94), (1.40, 38.36), (1.05, 38.72), (.74, 39.04), (.56, 39.40), (.54, 39.72)] if hi else [(1.26, 36.60), (1.67, 37.16), (1.67, 37.84), (1.28, 38.40), (.78, 38.78), (.54, 39.72)])
    g.revolve([(.60, 39.70), (.60, 39.84), (.45, 39.94), (.45, 40.40), (.60, 40.62), (.60, 40.80), (.52, 40.84)], 8, ['red', 'red', 'red', 'trim', 'red', 'gold'])
    onion(g, [(.52, 40.82), (.74, 41.10), (.80, 41.44), (.74, 41.78), (.54, 42.08), (.32, 42.32), (.20, 42.62)] if hi else [(.52, 40.82), (.79, 41.20), (.77, 41.72), (.40, 42.14), (.20, 42.62)])
    g.revolve([(.14, 42.62), (.34, 42.88), (.36, 43.10), (.28, 43.34), (.10, 43.46)], 8, 'gold')
    cross(g, 43.42, 46.5, 1.05, .52, hi, big=True)
    chains(g, 37.6, 1.68, 45.3, .95)


def dormer(g, hi, half):
    """White gabled window on every side of the tent, patterned roof and openwork crest."""
    y = -2.62; w = 1.10; z0, ze, zt = 27.32, 30.75, 32.75
    r = .37; zs = 30.15; n = 8 if hi else 6
    arch = [(-r * math.cos(math.pi * i / n), zs + r * math.sin(math.pi * i / n)) for i in range(n + 1)]     # left to right over the top
    with g.at(y=y):
        F = lambda p, m: g.face([(x, 0, z) for x, z in p], m)
        F([(-w, z0), (w, z0), (w, 27.72), (-w, 27.72)], 'wall2'); ledge(g, -w - .12, w + .12, 27.62, 27.78, .14, 'roof')
        # front wall round the arched window
        F([(-w, 27.72), (-r, 27.72), (-r, zs), (-w, ze)], 'wall2'); F([(r, 27.72), (w, 27.72), (w, ze), (r, zs)], 'wall2')
        m = n // 2
        F([(-w, ze)] + [(x, z) for x, z in arch[:m + 1]] + [(0, zt - .25)], 'wall2'); F([(w, ze), (0, zt - .25)] + [(x, z) for x, z in arch[m:]], 'wall2')
        rr = g.rnd.random()
        g.face([(-r, .1, 27.72), (r, .1, 27.72)] + [(x, .1, z) for x, z in arch[::-1]], 'window_lit', [(rr, .8)] * (n + 3))
        for a, b in (((-r, 27.72), (-r, zs)), ((r, zs), (r, 27.72))):
            g.face([(a[0], 0, a[1]), (a[0], .1, a[1]), (b[0], .1, b[1]), (b[0], 0, b[1])][::-1], 'trim')
        quad(g, -.03, 27.72, .03, 30.5, 'white', .07); quad(g, -r, 28.3, r, 28.37, 'white', .06); quad(g, -r, 30.1, r, 30.17, 'white', .06)
        for s in (-1, 1):
            ledge(g, s * .93 - .15, s * .93 + .15, 27.78, 30.45, .10, 'trim'); ledge(g, s * .93 - .18, s * .93 + .18, 30.2, 30.45, .13, 'gold')
        # gable: white board with red squares, green edge
        o = 1.34; tz = zt + .22; b = .42
        for s in (-1, 1):
            p = [(s * o, ze - .22), (s * o, ze + .14), (s * .92, ze + .20), (0, tz), (0, tz - b * 2.1), (s * .66, ze - .02), (s * .86, ze - .22)]
            g.face([(x, -.16, z) for x, z in (p if s > 0 else p[::-1])], 'trim')
            for q0, q1 in (((s * .92, ze + .20), (0, tz)), ((s * o, ze + .14), (s * .92, ze + .20))):
                q = [(q0[0], -.20, q0[1]), (q0[0], 3.0, q0[1]), (q1[0], 3.0, q1[1]), (q1[0], -.20, q1[1])]
                if q0[0] == s * o:
                    q = [(q0[0], -.20, q0[1]), (q0[0], .9, q0[1]), (q1[0], .9, q1[1]), (q1[0], -.20, q1[1])]
                    g.face(q[::-1] if s > 0 else q, 'roof'); continue
                # patterned roof plane: two rows of rhombi
                A = lambda u, v: tuple(q[0][i] + (q[1][i] - q[0][i]) * u + (q[3][i] - q[0][i]) * v for i in range(3))
                f = lambda pts, mm: g.face([A(*t) for t in (pts[::-1] if s > 0 else pts)], mm)
                cu = 3
                for i in range(cu):
                    a0, a1 = i / cu, (i + 1) / cu; am = (a0 + a1) / 2
                    for v0, cm in ((0, 'red'), (.5, 'blue')):
                        f([(a0, v0 + .25), (am, v0), (a1, v0 + .25), (am, v0 + .5)], cm)
                        f([(a0, v0), (am, v0), (a0, v0 + .25)], 'white'); f([(am, v0), (a1, v0), (a1, v0 + .25)], 'white')
                        f([(a0, v0 + .25), (am, v0 + .5), (a0, v0 + .5)], 'white'); f([(am, v0 + .5), (a1, v0 + .25), (a1, v0 + .5)], 'white')
            for k in range(3 if not hi else 5):                              # carved squares on the board
                t = (k + .8) / (3.4 if not hi else 5.4); x, z = s * (.80 * (1 - t)), ze - .02 + (tz - .5 - ze) * t; d = .085
                g.face([(x - d, -.19, z), (x, -.19, z - d), (x + d, -.19, z), (x, -.19, z + d)], 'red')
            x = s * w                                                        # side walls back to the tent
            q = [(x, 0, z0), (x, 1.7, z0), (x, 1.7, ze + .1), (x, 0, ze + .1)]
            g.face(q if s > 0 else q[::-1], 'trim')
        g.box(-.05, -.24, tz - .05, .05, 1.6, tz + .08, 'roof', faces='sewt')
        with g.at(y=.62, rot=90):
            lace(g, -.75, .65, tz + .08, .70, step=.45)
        g.tube((0, -.12, tz), (0, -.12, tz + 1.55), .035, 4, 'white')
        cross(g, tz + .15, tz + 1.75, .36, .2, False, y=-.14)


# -- body ----------------------------------------------------------------------------------------------------------------------
def plinth(g, poly):
    """Maroon base, white band, green ledge round the whole plan."""
    R = lambda e, z: [(*p, z) for p in offset(poly, e)]
    g.loft([R(.10, SKIRT), R(.10, .35), R(.24, .40), R(.24, .84), R(.30, .86), R(.30, .96), R(0, Z_FLOOR)], ['base', 'trim', 'trim', 'trim', 'roof', 'roof'])


def storey_low(g, wins, pil, u0, u1, hi, z0=Z_FLOOR, z1=Z_LOW):
    wall(g, u0, u1, z0, z1, [window(g, u, w, 2.10, 4.55, hi, 'hood', lights=l, ny=3, h=.1, sur=.26) for u, w, l in wins], 'wall')
    for u, w in pil:
        pilaster(g, u, w, z0, z1)


def side_long(g, hi, east=False):
    """South, north and east fronts of the main block: local x along the wall, 0 = its middle."""
    half = 13.47
    up = [(-9.65, .95, 8.28, 10.25, 1), (-4.55, 1.28, 8.30, 10.26, 1), (0, 2.12, 8.42, 11.05, 1), (4.55, 1.28, 8.30, 10.26, 1), (9.65, .95, 8.28, 10.25, 1)]
    holes = [window(g, u, w, a, b, hi, h=.25, ny=3 if w < 2 else 4, nx=2 if w < 2 else 3, ph=1.05 if w < 2 else 1.25) for u, w, a, b, _ in up]
    wall(g, -half, half, Z_LG, Z_UC, holes, 'wall')
    for a, b in ((-half + 1.05, -6.95), (6.95, half - 1.05)):
        ledge(g, a, b, 7.86, 8.10, .10, 'trim')
    for u, w in ((-half + .52, 1.08), (-6.48, .86), (-2.72, .82), (2.72, .82), (6.48, .86), (half - .52, 1.08)):
        pilaster(g, u, w, Z_UP, Z_UC, foot=.35)
    # flat-topped gable in the middle: the cornice climbs over it
    g.face([(-2.45, 0, Z_UC), (2.45, 0, Z_UC), (2.45, 0, Z_MG - .25), (1.05, 0, 14.0), (-1.05, 0, 14.0), (-2.45, 0, Z_MG - .25)], 'wall')
    line = [(-2.75, Z_UC), (-2.35, Z_UC), (-1.12, 13.42), (1.12, 13.42), (2.35, Z_UC), (2.75, Z_UC)]
    prof = [(0, 0, 'trim'), (.18, .02, 'trim'), (.18, .30, 'red'), (.24, .40, 'trim'), (EAVE - .1, .48, 'trim'), (EAVE, .72, 'trim'), (EAVE, .82, 'roof'), (-2.6, 1.02, None)]
    for (o0, d0, m), (o1, d1, _) in zip(prof, prof[1:]):
        for (x0, z0), (x1, z1) in zip(line, line[1:]):
            g.face([(x0, -o0, z0 + d0), (x1, -o0, z1 + d0), (x1, -o1, z1 + d1), (x0, -o1, z0 + d1)], m)
    for u in (-.62, .62):                                                    # two round medallions
        g.face([(u + .42 * math.cos(TAU * i / 10), -.05, 13.18 + .42 * math.sin(TAU * i / 10)) for i in range(10)], 'trim')
    # openwork crown on the gable
    for r, m, d in ((1.0, 'white', 0), (.62, 'white', .02)):
        n = 7
        for i in range(n):
            t0, t1 = math.pi * i / n, math.pi * (i + 1) / n; k = r - .16
            g.face([(-r * math.cos(t0), -.45, 14.42 + r * .8 * math.sin(t0)), (-k * math.cos(t0), -.45, 14.42 + k * .8 * math.sin(t0)), (-k * math.cos(t1), -.45, 14.42 + k * .8 * math.sin(t1)), (-r * math.cos(t1), -.45, 14.42 + r * .8 * math.sin(t1))], m)
    g.tube((0, -.45, 15.2), (0, -.45, 16.0), .05, 4, 'white'); quad(g, -.24, 15.52, .24, 15.64, 'white', -.45)


def porch_side(g, hi):
    """One-storey porch on the south and north sides, local x along the wall, y = 0 at the main wall."""
    P, W = 3.27, 6.95
    pil = [(-6.45, 1.0), (-2.72, .84), (2.72, .84), (6.45, 1.0)]
    with g.at(y=-P):
        holes = [window(g, u, 1.3, 2.14, 4.52, hi, 'hood', ny=3, h=.1) for u in (-4.6, 4.6)]
        # door in a white frame
        x0, x1, zt = -1.05, 1.05, 4.30
        ring(g, (x0 - .4, Z_FLOOR - .2, x1 + .4, zt + .5), (x0, Z_FLOOR - .2, x1, zt), 'trim')
        for q in ([(x1, 0, .95), (x1, 0, zt), (x1, .3, zt), (x1, .3, .95)], [(x0, 0, zt), (x0, 0, .95), (x0, .3, .95), (x0, .3, zt)], [(x1, 0, zt), (x0, 0, zt), (x0, .3, zt), (x1, .3, zt)]):
            g.face(q, 'trim')
        quad(g, x0, .95, -.03, zt, 'door', .3); quad(g, .03, .95, x1, zt, 'door', .3); quad(g, -.03, .95, .03, zt, 'dark', .3)
        holes.append((x0 - .4, x1 + .4, Z_FLOOR - .2, zt + .5))
        wall(g, -W, W, Z_FLOOR - .2, Z_LOW, holes, 'wall')
        for u, w in pil:
            pilaster(g, u, w, Z_FLOOR, Z_LOW)
        # pointed gable over the door
        g.face([(-1.9, 0, Z_LOW), (1.9, 0, Z_LOW), (0, 0, 7.75)], 'wall')
        line = [(-2.45, Z_LOW + .1), (-1.75, Z_LOW + .2), (0, 7.45), (1.75, Z_LOW + .2), (2.45, Z_LOW + .1)]
        for (o0, d0, m), (o1, d1, _) in zip(*[iter_ for iter_ in ([(0, 0, 'trim'), (.2, .02, 'red'), (.26, .22, 'trim'), (.66, .5, 'trim'), (.70, .78, 'roof')], [(.2, .02, 0), (.26, .22, 0), (.66, .5, 0), (.70, .78, 0), (-3.0, .86, 0)])]):
            for (a, za), (b, zb) in zip(line, line[1:]):
                g.face([(a, -o0, za + d0), (b, -o0, zb + d0), (b, -o1, zb + d1), (a, -o1, za + d1)], m)
        cross(g, 8.25, 9.6, .34, .18, False, y=-.5)
        g.box(-.10, -.6, 8.0, .10, -.4, 8.35, 'white')
        # arched canopy over the steps
        n = 8 if hi else 6; r, zc, d = 2.15, 4.35, 1.6
        A = lambda t, y, k=1.0: (-r * k * math.cos(t), y, zc + r * k * .72 * math.sin(t))
        t0, t1 = .42, math.pi - .42
        for i in range(n):
            a, b = t0 + (t1 - t0) * i / n, t0 + (t1 - t0) * (i + 1) / n
            g.face([A(a, -d), A(a, 0), A(b, 0), A(b, -d)], 'roof'); g.face([A(a, -d, .9), A(b, -d, .9), A(b, 0, .9), A(a, 0, .9)], 'white')
            g.face([A(a, -d, .9), A(a, -d), A(b, -d), A(b, -d, .9)][::-1], 'white')
        for s in (-1, 1):
            g.tube(A(t0 if s < 0 else t1, -d, .95), (s * 1.9, -.05, 3.9), .05, 4, 'dark')
        # round steps
        for k in range(5 if hi else 4):
            z = .95 - k * .24; rr = 2.5 + k * .55; m = 12 if hi else 7
            pts = [(-rr * math.cos(math.pi * i / m), -rr * .8 * math.sin(math.pi * i / m)) for i in range(m + 1)]
            g.face([(x, y, z) for x, y in pts[::1]], 'stone')
            for (a, b), (c, e) in zip(pts, pts[1:]):
                g.face([(a, b, z - .24 if k < 3 else SKIRT), (c, e, z - .24 if k < 3 else SKIRT), (c, e, z), (a, b, z)], 'stone')
    for s in (-1, 1):                                                        # side walls of the porch
        a, b = (s * W, -P), (s * W, 0)
        if s < 0:
            a, b = b, a
        g.face([(*a, Z_FLOOR - .2), (*b, Z_FLOOR - .2), (*b, Z_LOW), (*a, Z_LOW)], 'wall')
    # plinth and cornice round three sides, hipped roof
    R = lambda e, z: [(*p, z) for p in openoff([(-W, 0), (-W, -P), (W, -P), (W, 0)], e)]
    g.loft([R(.10, SKIRT), R(.10, .35), R(.24, .40), R(.24, .84), R(.30, .96), R(0, Z_FLOOR)], ['base', 'trim', 'trim', 'trim', 'roof'], closed=False)
    cornice(g, [(-W, 0), (-W, -P), (W, -P), (W, 0)], Z_LOW, Z_LG - .05, closed=False)
    o, zt = EAVE, 7.95; e = [(-W - o, 0), (-W - o, -P - o), (W + o, -P - o), (W + o, 0)]; z = Z_LG - .05
    g.face([(*e[0], z), (*e[1], z), (-3.6, 0, zt)], 'roof'); g.face([(*e[1], z), (*e[2], z), (3.6, 0, zt), (-3.6, 0, zt)], 'roof'); g.face([(*e[2], z), (*e[3], z), (3.6, 0, zt)], 'roof')


def east_gallery(g, hi):
    """Low gallery along the altar side, local x along the wall, y = 0 at the main wall."""
    D, DC, W, WC = YG - YE, YGC - YE, WG, 8.0
    pts = [(-W, 0), (-W, -D), (-WC, -D), (-WC, -DC), (WC, -DC), (WC, -D), (W, -D), (W, 0)]
    for (a, b), wins in zip(zip(pts, pts[1:]), ([(1.75, 1.2, 1)], [(2.1, 1.3, 1)], [], [(1.75, 1.3, 1), (4.9, 1.3, 1), (8.0, 2.4, 2), (11.1, 1.3, 1), (14.25, 1.3, 1)], [], [(2.15, 1.3, 1)], [(1.75, 1.2, 1)])):
        L = math.dist(a, b)
        with g.at(*a, rot=math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))):
            pil = [(.5, .9), (L - .5, .9)] if L > 3.6 else []
            if L > 12:
                pil += [(6.4, .8), (9.6, .8)]
            if L > 3.6 and L < 4:
                storey_low(g, [(L / 2, 1.2, 1)], [], 0, L, hi)
            else:
                storey_low(g, wins, pil, 0, L, hi)
    R = lambda e, z: [(*p, z) for p in openoff(pts, e)]
    g.loft([R(.10, SKIRT), R(.10, .35), R(.24, .40), R(.24, .84), R(.30, .96), R(0, Z_FLOOR)], ['base', 'trim', 'trim', 'trim', 'roof'], closed=False)
    cornice(g, pts, Z_LOW, Z_LG, closed=False)
    e = openoff(pts, EAVE); z, zt = Z_LG, 8.3
    q = lambda *p: g.face(list(p), 'roof'); E = lambda i, h=z: (*e[i], h)
    q(E(0), E(1), (-9.6, 0, zt)); q(E(1), (e[2][0], e[1][1], z), (-WC + 1, 0, zt), (-9.6, 0, zt)); q((e[2][0], e[1][1], z), E(3), (-WC + 2.6, 0, zt + .3), (-WC + 1, 0, zt))
    q(E(3), E(4), (WC - 2.6, 0, zt + .3), (-WC + 2.6, 0, zt + .3))
    q(E(4), (e[5][0], e[6][1], z), (WC - 1, 0, zt), (WC - 2.6, 0, zt + .3)); q((e[5][0], e[6][1], z), E(6), (9.6, 0, zt), (WC - 1, 0, zt)); q(E(6), E(7), (9.6, 0, zt))


def west(g, hi):
    """West arm under the bell tower and the entrance porch in front of it."""
    # side walls of the arm (both storeys) and of the porch
    La = YW - YA; Lp = YA - YP
    for s in (1, -1):
        with g.at(sx=s):
            with g.at(WA, YA, rot=90):
                hu = [window(g, u, 1.15, 8.30, 10.26, hi, h=.25) for u in (3.0, 7.4, 11.8)]
                wall(g, 0, La, Z_LG, Z_UC, hu, 'wall')
                for u, w in ((.5, .95), (5.2, .8), (9.6, .8)):
                    pilaster(g, u, w, Z_UP, Z_UC, foot=.35)
                ledge(g, 1.0, La, 7.86, 8.08, .08, 'trim')
            with g.at(WA, YP, rot=90):
                storey_low(g, [(1.95, 1.3, 1), (4.9, 1.3, 1), (9.6, 1.3, 1), (13.9, 1.3, 1), (18.3, 1.3, 1)], [(.5, .95), (3.45, .8), (6.6, .9), (11.75, .8), (16.1, .8)], 0, La + Lp, hi)
            # small skirt roof along the arm
            g.face([(WA + EAVE, YA - .2, Z_LG), (WA + EAVE, YW - .1, Z_LG), (WA, YW - .1, Z_UP), (WA, YA - .2, Z_UP)], 'roof')
    # front wall of the arm
    with g.at(y=YA):
        holes = []
        for s in (-1, 1):
            holes.append(window(g, s * 4.9, 1.5, 8.36, 10.42, hi, None, h=.25, sill=False, nx=3))
            g.face([(s * 4.9 - .85, -.06, 10.92), (s * 4.9 + .85, -.06, 10.92), (s * 4.9, -.06, 11.80)], 'trim'); g.face([(s * 4.9 - .5, -.08, 11.04), (s * 4.9 + .5, -.08, 11.04), (s * 4.9, -.08, 11.56)], 'wall')
        holes.append(window(g, 0, 4.4, 8.70, 10.45, hi, None, lights=3, gap=.38, h=.25, sill=False))
        wall(g, -WA, WA, Z_LG, Z_UC, holes, 'wall')
        for s in (-1, 1):
            for u, w in ((6.35, .98), (3.66, .70), (2.75, .72)):
                pilaster(g, s * u, w, 7.3, Z_UC, foot=.3, cap=1.0)
        # half-round-topped window in the low gable
        r_ = g.rnd.random(); g.face([(-1.5, -.05, 11.0), (1.5, -.05, 11.0), (0, -.05, 11.72)], 'window_lit', [(r_, .3)] * 3)
        # low gable cornice: level, up to 14.4, level
        strip(g, [(-7.05, Z_UC), (-2.5, Z_UC), (0, 13.60), (2.5, Z_UC), (7.05, Z_UC)], [(0, 0, 'trim'), (.18, .02, 'trim'), (.18, .30, 'red'), (.24, .40, 'trim'), (EAVE - .1, .48, 'trim'), (EAVE, .72, 'trim'), (EAVE, .80, 'roof'), (0, .98, None)])
        # raking cornice, shoulders and the ogee arch: matched outer and inner outlines of the left half
        O = [(-7.5, 12.95), (-3.05, 14.28), (-3.05, 15.18), (-2.30, 15.18), (-2.24, 15.70), (-2.13, 16.12), (-1.91, 16.54), (-1.55, 16.96), (-1.06, 17.32), (-.52, 17.68), (-.18, 18.02), (0, 18.36)]
        I = [(-7.0, 12.50), (-2.52, 13.70), (-2.52, 14.66), (-1.48, 14.66), (-1.44, 15.40), (-1.33, 15.80), (-1.12, 16.14), (-.84, 16.39), (-.52, 16.55), (-.26, 16.62), (-.09, 16.64), (0, 16.64)]
        wall_ = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(O, I)]
        g.face([(-7.0, 0, Z_UC), (7.0, 0, Z_UC)] + [(-x, 0, z) for x, z in wall_] + [(x, 0, z) for x, z in wall_[-2::-1]], 'wall')
        rim(g, O, I, .30, .50, lambda i: 1.5)
        g.face([(x, 1.5, z + .07) for x, z in O + [(-x, z) for x, z in O[-2::-1]]][::1] + [(7.4, 1.5, 12.8), (-7.4, 1.5, 12.8)], 'trim')
        n = 16                                                               # round medallion
        C = lambda r, y: [(r * math.cos(TAU * i / n), y, 15.18 + r * math.sin(TAU * i / n)) for i in range(n)]
        g.loft([C(.90, -.02), C(.90, -.10), C(.62, -.10), C(.62, -.02)], 'trim')
    # roof of the arm: two slopes, a lace railing along the eaves
    ye, ys = YA - EAVE, YW + .2
    g.face([(-2.6, ye + .1, 14.4), (2.6, ye + .1, 14.4), (2.6, ys + 2, 15.4), (-2.6, ys + 2, 15.4)], 'roof')
    for s in (1, -1):
        with g.at(sx=s):
            g.face([(WA + EAVE, ye + .1, Z_MG), (WA + EAVE, ys, Z_MG), (2.6, ys, 15.1), (2.6, ye + .1, 14.4)], 'roof')
            with g.at(WA - .1, YA + .1, rot=90):
                lace(g, .4, La - .5, 13.25, .62)
            cornice(g, [(WA, YA), (WA, YW)], Z_UC, Z_MG, closed=False)
            with g.at(y=YA + .15):                                           # lace on the front slope of the gable
                a, b = (3.3, 14.35), (6.7, 13.45); k = 5
                for i in range(k):
                    u0, u1 = a[0] + (b[0] - a[0]) * i / k, a[0] + (b[0] - a[0]) * (i + 1) / k; q0, q1 = a[1] + (b[1] - a[1]) * i / k, a[1] + (b[1] - a[1]) * (i + 1) / k; um, qm = (u0 + u1) / 2, (q0 + q1) / 2
                    o = [(u0, q0 + .3), (um, qm), (u1, q1 + .3), (um, qm + .6)]; c = (um, qm + .3); w = [(c[0] + (x - c[0]) * .55, c[1] + (z - c[1]) * .55) for x, z in o]
                    for j in range(4):
                        t = (j + 1) % 4; g.face([(o[j][0], 0, o[j][1]), (o[t][0], 0, o[t][1]), (w[t][0], 0, w[t][1]), (w[j][0], 0, w[j][1])], 'white')
            # turret with a cross at the front corner of the roof
            with g.at(5.3, YA + 3.0):
                g.cprism(rect(-.32, -.32, .32, .32), 13.4, 14.5, 'trim', 'roof', .1); g.loft([[(*p, 14.5) for p in rect(-.42, -.42, .42, .42)], [(*p, 15.3) for p in rect(-.08, -.08, .08, .08)]], 'roof', None, 'roof'); cross(g, 15.2, 16.4, .28, .16, False)
    porch_west(g, hi)


def strip(g, line, prof, normal=False):
    """Cornice along a line of (x, z) points in the plane of a front: prof = [(out, up, slot)]."""
    pts = [p for i, p in enumerate(line) if i == 0 or p != line[i - 1]]
    if normal:
        n = []
        for i, p in enumerate(pts):
            v = []
            for a, b in ((pts[i - 1] if i else None, p), (p, pts[i + 1] if i < len(pts) - 1 else None)):
                if a and b:
                    L = math.dist(a, b); v.append((-(b[1] - a[1]) / L, (b[0] - a[0]) / L))
            if len(v) == 1:
                n.append(v[0])
            else:
                m = (v[0][0] + v[1][0], v[0][1] + v[1][1]); k = 1 / max(.45, m[0] * v[0][0] + m[1] * v[0][1]); n.append((m[0] * k, m[1] * k))
    else:
        n = [(0, 1)] * len(pts)
    for (o0, d0, m), (o1, d1, _) in zip(prof, prof[1:]):
        for i in range(len(pts) - 1):
            (a, za), (b, zb), na, nb = pts[i], pts[i + 1], n[i], n[i + 1]
            g.face([(a + na[0] * d0, -o0, za + na[1] * d0), (b + nb[0] * d0, -o0, zb + nb[1] * d0), (b + nb[0] * d1, -o1, zb + nb[1] * d1), (a + na[0] * d1, -o1, za + na[1] * d1)], m)


def rim(g, O, I, y0, y1, back):
    """Moulded gable frame between two matched outlines (left half, mirrored): white, a red and a blue line, a broad white
    moulding that comes forward from y0 to y1, and a green roof behind the outer edge."""
    O, I = [q + [(-x, z) for x, z in q[-2::-1]] for q in (O, I)]
    bands = [(0, .20, 'trim'), (.20, .30, 'red'), (.30, .38, 'blue'), (.38, 1, 'trim')] if HI else [(0, .20, 'trim'), (.20, .34, 'red'), (.34, 1, 'trim')]
    P = lambda i, k: (I[i][0] + (O[i][0] - I[i][0]) * k, -(y0 + (y1 - y0) * k), I[i][1] + (O[i][1] - I[i][1]) * k)
    n = len(O); h = n // 2
    for i in range(n - 1):
        j = i + 1
        for a, b, m in bands:
            g.face([P(i, a), P(j, a), P(j, b), P(i, b)], m)
        g.face([(I[i][0], 0, I[i][1]), (I[j][0], 0, I[j][1]), P(j, 0), P(i, 0)], 'trim')
        d = back(min(i, n - 2 - i)); e = .07
        q = [(O[t][0], -y1 - .04, O[t][1] + e) for t in (i, j)]
        g.face([P(i, 1), P(j, 1), q[1], q[0]], 'roof')
        g.face([q[0], q[1], (O[j][0], d, O[j][1] + e), (O[i][0], d, O[i][1] + e)], 'roof')


def porch_west(g, hi):
    W = WA
    with g.at(y=YP):
        # side bays with a window and two pilasters
        for s in (-1, 1):
            hole = window(g, s * 4.96, 1.5, 2.35, 4.75, hi, None, h=.1, sill=False, nx=3)
            wall(g, min(s * 3.1, s * W), max(s * 3.1, s * W), Z_FLOOR, Z_LOW, [hole], 'wall')
            for u, w in ((6.35, 1.0), (3.6, 1.0)):
                pilaster(g, s * u, w, Z_FLOOR, Z_LOW, cap=.95, foot=.8, out=.22)
        # middle bay: wall round the great arch
        zc, ro, ri, rf = 5.18, 2.46, 2.04, 1.18; n = 14 if hi else 10
        A = lambda r, i, y=0.0: (-r * math.cos(math.pi * i / n), y, zc + r * math.sin(math.pi * i / n))
        for s in (-1, 1):
            quad(g, min(s * 3.1, s * ro), Z_FLOOR, max(s * 3.1, s * ro), zc, 'wall')
        g.face([(3.1, 0, zc), (3.1, 0, 7.72), (2.2, 0, 7.9), (0, 0, 10.2), (-2.2, 0, 7.9), (-3.1, 0, 7.72), (-3.1, 0, zc)] + [A(ro, i) for i in range(n + 1)], 'wall')
        for i in range(n):                                                   # white archivolt, lattice ring, white ring, fan
            q = lambda a, b, m, y0=0.0, y1=0.0: g.face([A(b, i, y1), A(b, i + 1, y1), A(a, i + 1, y0), A(a, i, y0)][::-1], m)
            q(ro, ri, 'trim', -.10, -.10); q(ri, 1.52, 'glass' if i not in (0, n // 2 - 1, n // 2, n - 1) or hi else 'trim', .05, .05); q(1.52, rf, 'trim', -.02, -.02)
            g.face([A(ro, i, 0), A(ro, i + 1, 0), A(ro, i + 1, -.10), A(ro, i, -.10)], 'trim')
            m = (A(rf, i, .06), A(rf, i + 1, .06)); c = (0, .06, zc)
            g.face([c, tuple(m[0][k] * .93 + m[1][k] * .07 for k in range(3)), tuple(m[0][k] * .07 + m[1][k] * .93 for k in range(3))], 'window_lit', [(.31, .1)] * 3)
        for k in range(9):                                                   # white bars of the lattice ring
            t = math.pi * (k + .5) / 9; c, s = math.cos(t), math.sin(t)
            P = lambda r, e: (-(r * c - e * s), .02, zc + r * s + e * c)
            g.face([P(1.52, -.05), P(1.52, .05), P(ri, .05), P(ri, -.05)], 'white')
        g.box(-ro, -.10, zc - .32, ro, 0, zc, 'trim', faces='sewtb')
        # doors, side lights
        quad(g, -1.62, Z_FLOOR, -1.18, zc - .32, 'trim'); quad(g, 1.18, Z_FLOOR, 1.62, zc - .32, 'trim')
        for s in (-1, 1):
            a, b = sorted((s * 1.62, s * 2.02)); quad(g, a, Z_FLOOR, b, 2.3, 'trim'); panes(g, a, 2.3, b, 4.70, 1, 4, .03, h=.1); quad(g, a, 4.70, b, zc - .32, 'trim')
            a, b = sorted((s * 2.02, s * ro)); quad(g, a, Z_FLOOR, b, zc - .32, 'trim')
            a, b = sorted((0, s * 1.18)); quad(g, a, Z_FLOOR, b, 2.1, 'white', .14); panes(g, a + .16, 2.1, b - .16, 4.2, 2, 3, .16, h=.1); quad(g, a, 2.1, a + .16, 4.2, 'white', .14); quad(g, b - .16, 2.1, b, 4.2, 'white', .14)
            quad(g, a, 4.2, b, 4.40, 'white', .14)
        panes(g, -1.18, 4.40, 1.18, zc - .32, 6, 1, .10, h=.1)
        quad(g, -.03, Z_FLOOR, .03, 4.2, 'dark', .12)
        # gable: short level wings and a steep peak over the arch
        O, I = [(-4.65, 8.14), (-2.41, 8.14), (0, 11.02)], [(-4.50, 7.70), (-2.16, 7.70), (0, 9.86)]
        rim(g, O, I, .40, .66, lambda i: 1.0 if i else .9)
        for s in (-1, 1):
            quad(g, min(s * 3.1, s * 3.62), Z_LOW, max(s * 3.1, s * 3.62), 7.72, 'wall'); pilaster(g, s * 3.15, .92, 6.4, 7.72, cap=.45, foot=0, out=.20)
            q = [(s * 3.62, 0, 6.3), (s * 3.62, 2.4, 6.3), (s * 3.62, 2.4, 7.8), (s * 3.62, 0, 7.8)]; g.face(q if s > 0 else q[::-1], 'wall')
            q = [(s * 3.62, -.22, 7.72), (s * 4.5, -.22, 7.72), (s * 4.5, 1.0, 7.72), (s * 3.62, 1.0, 7.72)]; g.face(q if s < 0 else q[::-1], 'trim')
            q = [(s * 4.55, -.6, 7.80), (s * 4.55, 1.2, 7.60), (s * 4.65, .9, 8.21), (s * 4.65, -.74, 8.21)]; g.face(q if s > 0 else q[::-1], 'trim')
            # green slopes of the little roof: wing, side of the peak, back
            for q in ([(s * 4.65, .9, 8.21), (s * 2.41, 1.0, 8.21), (s * 2.6, 3.6, 7.9), (s * 4.2, 2.4, 7.5)], [(s * 2.41, 1.0, 8.21), (0, 1.0, 11.09), (s * 2.6, 3.6, 7.9)]):
                g.face(q if s > 0 else q[::-1], 'roof')
        g.face([(-2.6, 3.6, 7.9), (0, 1.0, 11.09), (2.6, 3.6, 7.9)][::-1], 'roof')
        quad(g, -.24, 8.50, .24, 9.08, 'gold', -.05)
        cross(g, 11.05, 12.70, .42, .22, hi, y=-.5); g.box(-.14, -.64, 10.8, .14, -.36, 11.15, 'white')
        # steps between stone cheeks, a wider landing below
        for k in range(6):
            z = Z_FLOOR - k * .24; g.box(-2.4 if k < 4 else -5.2, -1.2 - k * .42, SKIRT, 2.4 if k < 4 else 5.2, 0 if k < 1 else -1.2 - (k - 1) * .42, z, 'stone', faces='sewt')
        for s in (-1, 1):
            g.box(min(s * 2.4, s * 3.05), -2.9, SKIRT, max(s * 2.4, s * 3.05), 0, 1.75, 'stone', faces='sewt')
    # cornice round the porch (open in the middle) and the hipped roof up to the arm
    for s in (1, -1):
        with g.at(sx=s):
            cornice(g, [(3.1, YP), (W, YP), (W, YW)], Z_LOW, Z_LG, closed=False)
            o = EAVE; f, z = YP - o, Z_LG
            g.face([(3.1, f, z), (W + o, f, z), (4.9, YP + 2.6, 7.5), (3.1, YP + 2.6, 7.5)], 'roof')
            g.face([(W + o, f, z), (W + o, YA + .3, z), (4.6, YA + .02, 8.35), (4.9, YP + 2.6, 7.5)], 'roof')
            g.face([(0, YP + 2.6, 7.5), (4.9, YP + 2.6, 7.5), (4.6, YA + .02, 8.35), (0, YA + .02, 8.35)], 'roof')
            with g.at(W + .1, YP + .6, rot=90):
                lace(g, .2, 5.6, 6.62, .5)


def body(g, hi):
    main = [(-WM, YW), (WM, YW), (WM, YE), (-WM, YE)]
    plinth(g, main)
    front = [(-WA, YW), (-WA, YP), (WA, YP), (WA, YW)]
    R = lambda e, z: [(*p, z) for p in openoff(front, e)]
    g.loft([R(.10, SKIRT), R(.10, .35), R(.24, .40), R(.24, .84), R(.30, .96), R(0, Z_FLOOR)], ['base', 'trim', 'trim', 'trim', 'roof'], closed=False)
    # south and north
    for rot in (90, -90):
        with g.at(0, CY, rot=rot), g.at(y=-WM):
            side_long(g, hi)
            storey_low(g, [(-9.65, 2.44, 2), (9.65, 2.44, 2)], [(-12.93, 1.08), (12.93, 1.08)], -13.47, 13.47, hi)
            porch_side(g, hi)
    # east: the middle of the upper floor steps out
    with g.at(0, YE, rot=180):
        side_long(g, hi)
        storey_low(g, [], [], -13.45, 13.45, hi)
        east_gallery(g, hi)
    # west wall of the main block beside the arm
    for s in (-1, 1):
        with g.at(y=YW):
            u0, u1 = sorted((s * WA, s * WM)); c = s * 9.7
            wall(g, u0, u1, Z_LG, Z_UC, [window(g, c, .95, 8.28, 10.25, hi, h=.25)], 'wall'); pilaster(g, s * 12.92, 1.08, Z_UP, Z_UC, foot=.35)
            storey_low(g, [(c, 2.3, 2)], [(s * 12.92, 1.08)], u0, u1, hi); ledge(g, min(s * WA, s * 12.4), max(s * WA, s * 12.4), 7.86, 8.08, .08, 'trim')
    # skirt roof between the storeys and the main cornice
    cornice(g, main, Z_LOW, Z_LG)
    g.loft([[(*p, Z_LG) for p in offset(main, EAVE)], [(*p, Z_UP) for p in offset(main, -.02)]], 'roof')
    k = 2.3                                                                  # the main cornice is broken by the three gables
    pts = [(-WM, YW), (WM, YW), (WM, CY - k), (WM, CY + k), (WM, YE), (k, YE), (-k, YE), (-WM, YE), (-WM, CY + k), (-WM, CY - k)]
    cornice(g, pts, Z_UC, Z_MG, skip=(2, 5, 8))
    # roof: from the eaves to the drum of the central dome
    e = offset(main, EAVE); a = 6.7; q = octa(a); z1 = 15.62
    ring8 = [(x, y + CY, z1) for x, y in q]                                  # corners at 22.5 + 45 i degrees
    S = [(*p, Z_MG) for p in e]
    for (i, j), (c0, c1, c2) in {(0, 1): (4, 5, 6), (1, 2): (6, 7, 0), (2, 3): (0, 1, 2), (3, 0): (2, 3, 4)}.items():
        A, B = S[i], S[j]
        g.face([A, B, ring8[c1], ring8[c0]], 'roof')
        g.face([B, ring8[c2], ring8[c1]], 'roof')
    for rot, y0 in ((90, WM), (-90, WM), (180, None)):
        c = (0, CY)
        with g.at(*c, rot=rot), g.at(y=-(WM if y0 else YE - CY) + .25):
            for u0, u1 in ((-13.2, -11.9), (-6.6, -2.7), (2.7, 6.6), (11.9, 13.2)):
                lace(g, u0, u1, 13.15, .62)
    with g.at(y=YW + .25):
        for s in (-1, 1):
            lace(g, min(s * 11.9, s * 13.2), max(s * 11.9, s * 13.2), 13.15, .62)


def build(hi=False):
    global HI
    HI = hi
    g = Geo(7)
    body(g, hi)
    west(g, hi)
    for sx in (-1, 1):
        for sy in (-1, 1):
            with g.at(sx * DX, CY + sy * DR):
                small_dome(g, hi, lambda f, sx=sx, sy=sy: math.sin(TAU * f / 8) * sx - math.cos(TAU * f / 8) * sy < -.9)
    with g.at(0, CY):
        central_dome(g, hi)
    with g.at(0, YT):
        tower(g, hi)
    return g
