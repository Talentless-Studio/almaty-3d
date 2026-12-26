"""Old Government House on Republic Square (1980, now the city akimat): a white marble front with faceted fins between two
limestone slabs, a fluted parapet with a corrugated cornice under it, a marble portal, two long limestone wings behind.

Storey levels and the width of the bays were measured on five photos solved together with the OSM plan (see SOURCES.md).
Shown as rebuilt after January 2022, with the golden shanyrak plates. The front (-Y) looks north, to the monument.
"""
import math
from kit import Geo, TAU, ngon

ID = 'old_government_house'
Y0 = 40.6                                                       # depth of the origin behind the front
META = dict(name_kk='Ескі Үкімет үйі (Алматы әкімдігі)', name_ru='Старый Дом правительства (акимат Алматы)', name_en='Old Government House (Almaty city hall)',
            lat=43.2362977, lon=76.9457184, rotation_deg=-174.5, height_m=32.4,
            osm_ids=['relation/3244397', 'relation/1456890229', 'relation/1456890230', 'relation/1456890231'] + [f'way/{i}' for i in range(1456890229, 1456890249)] + ['way/1456968001', 'way/1456968002'])
WARM = '#ffcf86'
COLOURS = {'wall': ('#c6b9a0', 0, .85, WARM, .05), 'cornice': ('#b2a48d', 0, .85, WARM, .06), 'wall2': ('#d3d4d1', 0, .70, WARM, .13), 'floodlit': ('#d6d7d4', 0, .70, WARM, .50),
           'trim': ('#f1f0ea', 0, .60, WARM, .35), 'soffit': ('#c8c1ae', 0, .80, WARM, .42), 'base': ('#7f8285', 0, .75, None, 0), 'stone': ('#a19e97', 0, .85, None, 0),
           'roof': ('#b4b5b4', 0, .85, None, 0), 'dark': ('#3a3733', 0, .80, None, 0), 'door': ('#a35b27', 0, .55, '#ff9a4a', .10), 'frame': ('#4d2f28', 0, .60, None, 0),
           'blue': ('#00a3bd', 0, .60, None, 0), 'gold': ('#c99a3a', .75, .35, '#ffb84d', .25), 'metal': ('#b9bec2', .6, .4, None, 0)}
SMOOTH = 24
SHOTS = {
    'front': dict(az=0, el=0, z=3, target=(0, -40, 16.5), dist=150, lens=43, shift=True, size=(1300, 560)),
    'side': dict(az=-82, el=0, z=7, target=(0, 2, 15), dist=150, lens=46, shift=True, size=(1000, 560)),
    'quarter': dict(az=-33, el=17, target=(4, -14, 11), dist=165, lens=41, size=(1200, 640)),
    'top': dict(target=(0, 0, 0), dist=290, lens=66, size=(1000, 720)),
    'night': dict(az=26, el=9, target=(2, -26, 14), dist=128, lens=33, size=(1100, 620), night=True),
    'close': dict(az=-7, el=0, z=3, target=(3, -40, 15.5), dist=44, lens=30, shift=True, size=(1000, 760), sun=-35),
    'corner': dict(az=62, el=0, z=2.6, target=(50, -34, 14), dist=62, lens=27, shift=True, size=(1100, 760), sun=20),
    'wing': dict(az=118, el=0, z=2.2, target=(60, 14, 15), dist=62, lens=27, shift=True, size=(1100, 760), sun=80),
    'air': dict(az=33, el=24, target=(14, -8, 8), dist=150, lens=33, size=(1100, 640)),
    'oblique': dict(az=20, el=0, z=2, target=(-1, -40, 16), dist=80, lens=20, shift=True, size=(1280, 760), sun=50),
}

# -- parameters, metres; levels count from the foot of the fins (top of the granite plinth) --------------------------------
ZP = 1.3                                                        # height of the plinth
Z_TOP, Z_CAP, Z_FL, Z_TOOTH, Z_BOT = 29.15, 28.2, 25.77, 25.14, 24.2      # parapet: top, flutes, lower ends of the long flutes, bottom
Z_LIP1, Z_LIP0, Z_HEAD = 23.93, 23.2, 21.6                      # cornice: outer lip and the line where it meets the windows
STOREY = 3.447
SILL = [1.35, 4.94, 4.94 + STOREY, 4.94 + 2 * STOREY, 4.94 + 3 * STOREY]  # paired windows, bottom
HEAD = [3.37, 6.82, 6.82 + STOREY, 6.82 + 2 * STOREY, 17.15]              # and top
SHELF = (20.58, 20.86)
PITCH, FIN1, NF, FIN_W = 4.54, 11.15, 9, 1.2                    # front: spacing of the fins, first one from the axis, number per side
XS, XS1 = 51.6, 52.4                                            # end slabs of the front, inner and outer face
XW, YW, YR = 62.0, 7.5, 81.0                                    # wings: outer wall, front, rear
SPITCH, SPIER, SN = 4.05, 3.0, 16                               # side fronts: bay, pier next to the front, number of bays
Z_WING = 27.85
D_FIN, D_SPAN, D_GLASS = 1.4, 2.3, 3.1                          # depth of the fins, of the walls under the windows and of the glass


def cornice(y):
    """underside of the cornice at depth y behind the front"""
    return Z_LIP0 - (y - .6) * (Z_LIP0 - Z_HEAD) / (D_GLASS - .6)


# -- parts ------------------------------------------------------------------------------------------------------------------
def zigzag(g, u0, u1, pitch, line0, line1, mat, d=.12):
    """Vertical flutes: line0/line1 = (depth, z) of the lower and upper edge, ribs stick out by d."""
    n = max(1, round((u1 - u0) / pitch)); w = (u1 - u0) / n
    pt = lambda l, i: (u0 + w * i / 2, l[0] - (d if i % 2 else 0), l[1])
    for i in range(2 * n):
        g.face([pt(line0, i), pt(line0, i + 1), pt(line1, i + 1), pt(line1, i)], mat)


def shanyrak(g, u, y, z, r, n=12):
    """golden ring with crossed bars, flat on a plate that looks to -y"""
    o = [(u + r * math.cos(TAU * i / n), y, z + r * math.sin(TAU * i / n)) for i in range(n)]; p = [(u + r * .74 * math.cos(TAU * i / n), y, z + r * .74 * math.sin(TAU * i / n)) for i in range(n)]
    for i in range(n): g.face([o[i], o[(i + 1) % n], p[(i + 1) % n], p[i]], 'gold')
    for s in (1, -1):
        for k in (-.16, .16):
            c, h = r * .70, .045
            a = [(-c, -h + k * r * 1.2), (c, -h + k * r * 1.2), (c, h + k * r * 1.2), (-c, h + k * r * 1.2)]
            q = [((x * 1 - z_ * s) * .7071, (x * s + z_) * .7071) for x, z_ in a]
            g.face([(u + x, y - .01 * (s + 2), z + z_) for x, z_ in q], 'gold')


def wedge(g, u0, u1, y0, y1, z0, z1, zc, mat, back='wall2'):
    """Wall under a window: face at y0 from zc to z1, sloping underside down to (y1, z0), flat top."""
    g.face([(u0, y0, zc), (u1, y0, zc), (u1, y0, z1), (u0, y0, z1)], mat)
    g.face([(u0, y1, z0), (u1, y1, z0), (u1, y0, zc), (u0, y0, zc)], back)
    g.face([(u0, y0, z1), (u1, y0, z1), (u1, y1, z1), (u0, y1, z1)], mat)


def windows(g, u0, u1, z0, z1, y, n, lit, fr=.07):
    """n panes side by side with brown bars between them"""
    w = (u1 - u0) / n
    for i in range(n):
        a, b = u0 + w * i + (fr if i else 0), u0 + w * (i + 1) - (fr if i < n - 1 else 0)
        g.pane([(a, y, z0), (b, y, z0), (b, y, z1), (a, y, z1)], lit, z0 / 24)
        if i: g.face([(a - 2 * fr, y, z0), (a, y, z0), (a, y, z1), (a - 2 * fr, y, z1)], 'frame')


def bay(g, u0, u1, m, y=(D_SPAN, D_GLASS), single=False, plate=True, lit=.42, slab='wall2', post='wall2', post_y=None, hi=False, first=0):
    """One bay between two fins, all storeys: glass at y[1], walls under the windows at y[0]."""
    ys, yg = y; c = (u0 + u1) / 2; t = .09
    for k in range(first, 5):
        z0, z1 = SILL[k], HEAD[k]
        if single: windows(g, u0, u1, z0, z1, yg, 1, lit)
        else:
            windows(g, u0, c - t, z0, z1, yg, 1, lit); windows(g, c + t, u1, z0, z1, yg, 1, lit)
    for k in range(max(1, first), 5):                                                                     # walls between the storeys
        wedge(g, u0, u1, ys, yg, HEAD[k - 1], SILL[k], SILL[k] - .98, 'wall2' if k == 1 else m, slab)
    wedge(g, u0, u1, ys, yg, HEAD[4], 18.8, HEAD[4], m, slab)
    if hi: g.box(u0, ys - .06, 18.62, u1, ys, 18.8, m, faces='stb')
    if first == 0:                                                                                        # granite under the ground floor
        g.face([(u0, ys - .1, .75), (u1, ys - .1, .75), (u1, yg, SILL[0]), (u0, yg, SILL[0])], 'base'); g.face([(u0, ys - .1, 0), (u1, ys - .1, 0), (u1, ys - .1, .75), (u0, ys - .1, .75)], 'base')
    if not single:                                                                                        # thin post between the pairs
        py = ys + .12 if post_y is None else post_y
        g.box(c - t, py, 1.0 if first == 0 else SILL[first], c + t, yg, HEAD[4], post, faces='sew')
    windows(g, u0, u1, 18.8, SHELF[0], yg, 1 if single else 3, lit)
    g.box(u0, ys - .25, SHELF[0], u1, yg, SHELF[1], m if m == 'wall2' else 'soffit', faces='stb')
    windows(g, u0, u1, SHELF[1], Z_HEAD, yg, 1, lit)
    if plate:                                                                                             # plate with a shanyrak on the shelf
        w = .66; g.box(c - w, ys - .15, SHELF[1], c + w, ys, 22.3, 'trim', faces='sewb')
        shanyrak(g, c, ys - .17, 21.52, .45, 16 if hi else 8)


def fin(g, u, hi, top=cornice):
    """Marble fin of the front, five facets, cut by the slope of the cornice."""
    h = FIN_W / 2
    P = [(-h, D_GLASS), (-h, 2.15), (-.45, 1.64), (-.2, D_FIN), (.2, D_FIN), (.45, 1.64), (h, 2.15), (h, D_GLASS)]
    for (a, ya), (b, yb) in zip(P, P[1:]):
        g.face([(u + a, ya, 0), (u + b, yb, 0), (u + b, yb, top(yb)), (u + a, ya, top(ya))], 'floodlit', [(0, 0), (1, 0), (1, 1), (0, 1)])


def parapet(g, u0, u1, z_top, y, hi, tooth=1.513, mat='wall', back=2.2, cap=.95):
    """Limestone parapet: smooth cap, flutes, every eighth flute longer, smooth lower band, shadow gap and the lip of the cornice."""
    zc = z_top - cap; zf = Z_FL if z_top > 28.5 else Z_FL - .1
    g.face([(u0, y, zc), (u1, y, zc), (u1, y, z_top), (u0, y, z_top)], mat); g.face([(u0, y, z_top), (u1, y, z_top), (u1, y + .7, z_top), (u0, y + .7, z_top)], mat)
    zigzag(g, u0, u1, .19 if hi else .40, (y + .13, zf), (y + .13, zc), mat)
    g.face([(u0, y, Z_BOT), (u1, y, Z_BOT), (u1, y, zf), (u0, y, zf)], mat); g.face([(u0, y, zf), (u1, y, zf), (u1, y + .13, zf), (u0, y + .13, zf)], mat); g.face([(u0, y + .13, zc), (u1, y + .13, zc), (u1, y, zc), (u0, y, zc)], mat)
    n = round((u1 - u0) / tooth); w = (u1 - u0) / n
    for i in range(n):
        u = u0 + w * (i + .5); g.box(u - .1, y - .09, Z_TOOTH, u + .1, y, zf, mat, faces='sewb')
    g.face([(u0, y + back, Z_BOT), (u1, y + back, Z_BOT), (u1, y, Z_BOT), (u0, y, Z_BOT)], 'dark')
    g.face([(u0, y + .75, Z_LIP1), (u1, y + .75, Z_LIP1), (u1, y + .75, Z_BOT), (u0, y + .75, Z_BOT)], 'dark')


def front(g, hi):
    parapet(g, -XS, XS, Z_TOP, 0, hi, mat='cornice')
    # corrugated cornice: lip and slope down to the windows
    p = .265 if hi else .53
    zigzag(g, -XS, XS, p, (.6, Z_LIP0), (.6, Z_LIP1), 'soffit', .16); zigzag(g, -XS, XS, p, (D_GLASS, Z_HEAD), (.6, Z_LIP0), 'soffit', .16)
    g.face([(-XS, .5, Z_LIP1), (XS, .5, Z_LIP1), (XS, .8, Z_LIP1), (-XS, .8, Z_LIP1)], 'soffit')
    h = FIN_W / 2
    for s in (1, -1):
        for k in range(NF):
            u = FIN1 + PITCH * k; fin(g, s * u, hi)
            a, b = u + h, (u + PITCH - h if k < NF - 1 else XS)
            bay(g, *((a, b) if s > 0 else (-b, -a)), 'wall2', hi=hi)
        a, b = 8.9, FIN1 - h                                                                              # narrow bay next to the portal
        bay(g, *((a, b) if s > 0 else (-b, -a)), 'wall2', single=True, plate=False, hi=hi)
        x0, x1 = (8.4, 8.9) if s > 0 else (-8.9, -8.4)
        g.face([(x0, D_SPAN - .3, 0), (x1, D_SPAN - .3, 0), (x1, D_SPAN - .3, Z_HEAD + .5), (x0, D_SPAN - .3, Z_HEAD + .5)], 'wall2')
        for x in (x0, x1): g.face([(x, D_SPAN - .3, 0), (x, D_GLASS, 0), (x, D_GLASS, Z_HEAD), (x, D_SPAN - .3, Z_HEAD + .5)][::1 if x > 0 else -1], 'wall2')


def portal(g, hi):
    """Middle of the front: two splayed piers, narrow windows, a grid of deep niches, the doorway."""
    q = lambda x0, y0, x1, y1, z0, z1, m='wall2': g.face([(x0, y0, z0), (x1, y1, z0), (x1, y1, z1 if z1 else cornice(y1)), (x0, y0, z1 if z1 else cornice(y0))], m)
    for s in (1, -1):
        P = [(8.4, D_GLASS), (8.4, .75), (8.1, .75), (8.1, .45), (7.5, .45), (6.4, 1.55), (6.4, 1.85), (6.05, 1.85), (6.05, 2.1), (5.7, 2.1), (5.7, 2.75)]
        for (xa, ya), (xb, yb) in zip(P, P[1:]):
            a, b = (s * xa, ya), (s * xb, yb)
            if s > 0: a, b = b, a
            q(*a, *b, 0, None, 'floodlit' if min(ya, yb) < 1 else 'wall2')
        # narrow tall windows
        x0, x1 = (4.6, 5.6) if s > 0 else (-5.6, -4.6); z = 6.0
        for w0, w1 in ((8.0, 10.0), (10.9, 13.55), (14.44, 17.05), (17.95, 20.73), (21.25, 21.75)):
            q(x0, 2.45, x1, 2.45, z, w0)
            windows(g, x0, x1, w0, w1, 2.95, 1, .6)
            g.face([(x0, 2.45, w0), (x1, 2.45, w0), (x1, 2.95, w0), (x0, 2.95, w0)], 'wall2'); g.face([(x0, 2.95, w1), (x1, 2.95, w1), (x1, 2.45, w1), (x0, 2.45, w1)], 'wall2')
            for x in (x0, x1): g.face([(x, 2.45, w0), (x, 2.95, w0), (x, 2.95, w1), (x, 2.45, w1)][::1 if x == x1 else -1], 'wall2')
            z = w1
        q(x0, 2.45, x1, 2.45, z, cornice(2.45))
        a, b = (3.7, 4.6) if s > 0 else (-4.6, -3.7); q(a, 2.1, b, 2.1, 6.0, None)
        x = s * 4.6; g.face([(x, 2.1, 6.0), (x, 2.5, 6.0), (x, 2.5, cornice(2.5)), (x, 2.1, cornice(2.1))][::s], 'wall2')
        a, b = (5.6, 5.7) if s > 0 else (-5.7, -5.6); q(a, 2.45, b, 2.45, 6.0, None)
    # grid: three columns, four storeys; under every window head a sloping niche
    cx, hw, half = (-2.47, 0, 2.47), .92, 3.7; y0, y1 = 1.95, 2.95
    rows = [(7.95, 8.3, 10.0, 11.4), (11.45, 11.8, 13.5, 14.9), (14.95, 15.35, 17.0, 18.5), (18.55, 18.85, 20.73, 20.85)]       # frame, sill, head, upper edge of the niche
    q(-half, y0, half, y0, 6.0, 7.2); g.box(-half - .6, y0 - .35, 7.2, half + .6, y0, 7.6, 'wall2', faces='sewtb'); q(-half, y0, half, y0, 7.6, 7.95)
    for z0, zs, zh, zt in rows:
        us = [-half] + [v for c in cx for v in (c - hw, c + hw)] + [half]
        q(-half, y0, half, y0, z0, zs)
        for i in range(0, 8, 2): q(us[i], y0, us[i + 1], y0, zs, zt)
        z_next = zt + .05
        q(-half, y0 + .04, half, y0 + .04, zt, z_next, 'dark')
        for c in cx:
            a, b = c - hw, c + hw
            windows(g, a, b, zs, zh, y1, 1, .7)
            g.face([(a, y0, zs), (b, y0, zs), (b, y1, zs), (a, y1, zs)], 'wall2')
            g.face([(a, y1, zh), (b, y1, zh), (b, y0, zt - .08), (a, y0, zt - .08)], 'wall2')
            q(a, y0, b, y0, zt - .08, zt)
            g.face([(a, y1, zs), (a, y1, zh), (a, y0, zt - .08), (a, y0, zs)], 'wall2'); g.face([(b, y0, zs), (b, y0, zt - .08), (b, y1, zh), (b, y1, zs)], 'wall2')
    q(-half, y0, half, y0, 20.9, None)
    for x in (-1.235, 1.235):                                                                             # joints between the columns
        g.box(x - .035, y0 - .05, 7.95, x + .035, y0, 22.0, 'wall2', faces='sew')
    for c in cx:                                                                                          # three plates with shanyraks
        g.box(c - .98, y0 - .22, 20.9, c + .98, y0, 22.4, 'trim', faces='sewb'); shanyrak(g, c, y0 - .24, 21.68, .5, 16 if hi else 10)
    # doorway: a marble block with a splayed opening
    yo, X0, X1, zt = 0, 5.55, 4.45, 6.1
    for s in (1, -1):
        a, b = (s * 5.0, s * X0) if s > 0 else (s * X0, s * 5.0)
        q(a, yo, b, yo, 0, zt)
        x = s * X0; g.face([(x, yo, 0), (x, 2.45, 0), (x, 2.45, zt), (x, yo, zt)][::s], 'wall2')
        a, b = ((s * X1, 1.0), (s * 5.0, yo)); a, b = (a, b) if s > 0 else (b, a)
        g.face([(*a, 0), (*b, 0), (*b, 5.75 if b[1] == yo else 4.8), (*a, 5.75 if a[1] == yo else 4.8)], 'wall2')
        x = s * X1; g.face([(x, 1.0, 0), (x, 2.0, 0), (x, 2.0, 4.8), (x, 1.0, 4.8)][::-s], 'wall2')
    q(-5.0, yo, 5.0, yo, 5.75, zt); g.face([(-X1, 1.0, 4.8), (X1, 1.0, 4.8), (5.0, yo, 5.75), (-5.0, yo, 5.75)], 'wall2')
    g.face([(-X1, 2.0, 4.8), (X1, 2.0, 4.8), (X1, 1.0, 4.8), (-X1, 1.0, 4.8)], 'wall2'); g.face([(-X0, yo, zt), (X0, yo, zt), (X0, 2.45, zt), (-X0, 2.45, zt)], 'wall2')
    q(-X1, 2.0, X1, 2.0, 4.25, 4.8)
    for a, b in ((-4.05, -1.4), (-1.3, 1.3), (1.4, 4.05)): windows(g, a, b, 3.35, 4.2, 2.0, 1, .95)
    g.box(-X1, 1.9, 4.2, X1, 2.0, 4.25, 'frame', faces='sb'); q(-X1, 1.98, X1, 1.98, 3.05, 3.35, 'frame')
    for c in (-2.55, 0, 2.55):                                                                            # three double doors
        for d in (-.47, .47):
            g.box(c + d - .45, 1.9, .05, c + d + .45, 2.0, 2.95, 'door', faces='sew')
            for z0, z1 in ((.3, 1.2), (1.45, 2.65)): g.box(c + d - .29, 1.86, z0, c + d + .29, 1.9, z1, 'door', faces='sewtb') if hi else None
    for x in (-4.0, -1.275, 1.275, 4.0): g.box(x - .22, 1.6, 0, x + .22, 2.0, 3.05, 'wall2', faces='sew')
    q(-X1, 2.0, X1, 2.0, 0, 3.05, 'glass')


def attic(g, hi):
    """Stepped attic over the portal, emblem, flagpole."""
    def oct_(hx, hf, y0, yf, y1): return [(-hx, y1), (-hx, yf), (-hf, y0), (hf, y0), (hx, yf), (hx, y1)]
    A = oct_(6.8, 5.23, 0, .9, 4.5); g.prism(A, Z_TOP - .01, 29.87, 'cornice', 'cornice')
    g.box(-8.55, 1.0, Z_TOP - .3, -4.6, 5.0, 30.3, 'wall', faces='sewnt'); g.box(4.6, 1.0, Z_TOP - .3, 8.55, 5.0, 30.3, 'wall', faces='sewnt')
    B = oct_(4.7, 3.15, .55, 1.5, 5.0); g.prism(B, 29.8, 31.05, 'wall', 'wall')
    g.box(-8.6, .95, 30.3, -4.6, 5.05, 30.36, 'metal'); g.box(4.6, .95, 30.3, 8.6, 5.05, 30.36, 'metal')
    # state emblem, simplified: golden shield with horn-like wings, blue centre with a shanyrak
    zc = 27.2
    H = [(-x, z) for x, z in [(0, .92), (.22, 1.16), (.55, 1.26), (.88, 1.08), (1.12, .98), (1.22, .52), (1.06, .05), (1.02, -.42), (.78, -.90), (.42, -1.18)]] + [(0, -1.24), (.42, -1.18), (.78, -.90), (1.02, -.42), (1.06, .05), (1.22, .52), (1.12, .98), (.88, 1.08), (.55, 1.26), (.22, 1.16)]
    n = len(H); R = lambda k, y, dz=0: [(x * k, y, zc + z * k + dz) for x, z in H]
    a, b, c = R(1, 0), R(1, -.2), R(.86, -.32)
    for p, q in ((a, b), (b, c)):
        for i in range(n): g.face([p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]], 'gold')
    m = 16; ring = lambda r, y: [(r * math.cos(TAU * i / m), y, zc + .02 + r * math.sin(TAU * i / m)) for i in range(m)]
    g.face(c, 'gold')
    for r0, r1, y0, y1, mt in ((.66, .60, -.32, -.42, 'gold'), (.60, .50, -.42, -.42, 'gold'), (.50, .46, -.42, -.34, 'gold')):
        p, q = ring(r0, y0), ring(r1, y1)
        for i in range(m): g.face([p[i], p[(i + 1) % m], q[(i + 1) % m], q[i]], mt)
    g.face(ring(.46, -.34), 'blue'); g.face(ring(.24, -.36), 'gold')
    # flagpole and flag
    g.tube((0, 3, 31.05), (0, 3, 44.1), .13, 8, 'metal', .06, True)
    n = 8 if hi else 5; F = lambda i, z: (4.0 * i / n, 3 + .32 * math.sin(i / n * 5.2) * (i / n) ** .5, z - .35 * (i / n) ** 2)
    for i in range(n): g.face([F(i, 41.6), F(i + 1, 41.6), F(i + 1, 43.7), F(i, 43.7)], 'blue')


def slabs(g, hi):
    """Limestone slabs at the ends of the front and the folded fronts of the wings with a slot of windows."""
    z = Z_TOP + .08
    for s in (1, -1):
        def w(p, q, z0, z1, m='wall'):
            a, b = (p, q) if s > 0 else ((-q[0], q[1]), (-p[0], p[1])); g.face([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], m)
        def lid(P, zz, m='wall'):
            P = P if s > 0 else [(-x, y) for x, y in P][::-1]; g.face([(x, y, zz) for x, y in P], m)
        # slab: front edge, groove on the outer side, second leaf that stands out more
        w((XS, 0), (XS1, 0), 0, z); w((XS, D_GLASS), (XS, 0), 0, z); w((XS1, 0), (XS1, 2.5), 0, z)
        w((XS1, 2.5), (XS1 - .25, 2.5), 0, z); w((XS1 - .25, 2.5), (XS1 - .25, 2.75), 0, z, 'dark'); w((XS1 - .25, 2.75), (53.5, 2.75), 0, z - .4); w((53.5, 2.75), (53.5, 9.3), 0, z - .4)
        lid([(XS, 0), (XS1, 0), (XS1, 2.5), (XS1 - .25, 2.5), (XS1 - .25, 5), (XS, 5)], z); lid([(XS1 - .25, 2.75), (53.5, 2.75), (53.5, 19), (XS1 - .25, 19)], z - .4)
        # slot: long window, belt, small window, fluted panel above
        a, b = (53.5, 54.9) if s > 0 else (-54.9, -53.5)
        g.face([(a, 9.3, 0), (b, 9.3, 0), (b, 9.3, 2.3), (a, 9.3, 2.3)], 'wall')
        n = 8
        for k in range(n):
            z0 = 2.3 + (17.0 - 2.3) * k / n; z1 = 2.3 + (17.0 - 2.3) * (k + 1) / n - .1
            windows(g, a, b, z0, z1, 9.3, 1, .5); g.face([(a, 9.3, z1), (b, 9.3, z1), (b, 9.3, z1 + .1), (a, 9.3, z1 + .1)], 'frame')
        windows(g, a, b, 18.6, 21.3, 9.3, 1, .5)
        zigzag(g, a, b, .19 if hi else .35, (9.35, 21.3), (9.35, Z_WING), 'wall', .1)
        x0, x1 = (53.5, 56.1) if s > 0 else (-56.1, -53.5); g.box(x0, 8.35, 17.0, x1, 9.3, 18.6, 'wall', faces='sewtb')
        # folds of the wing front
        P = [(54.9, 9.3), (54.9, 8.95), (55.5, 8.95), (55.9, 8.65), (58.2, 8.65), (58.2, 8.3), (58.7, 8.3), (59.6, YW), (XW, YW), (XW, YW + SPIER - .55), (XW - .3, YW + SPIER - .55), (XW - .3, YW + SPIER - .3)]
        for p, q in zip(P, P[1:]): w(p, q, 0, Z_WING, 'dark' if p[0] == XW - .3 else 'wall')


def side(g, hi):
    """Long limestone front of a wing: x = along the wall from the front corner, y = depth."""
    L = YR - YW; a = SPIER; h = .3; ys, yg = .55, 1.4; u1 = a + SN * SPITCH
    parapet(g, a - .3, u1 + .3, Z_WING, 0, hi, back=1.2, cap=.35)
    for z0, z1, y0, y1 in ((Z_LIP0, Z_LIP1, .1, .1), (Z_HEAD, Z_LIP0, yg, .1)): g.face([(a, y0, z0), (u1, y0, z0), (u1, y1, z1), (a, y1, z1)], 'soffit')
    g.face([(a, .1, Z_LIP1), (u1, .1, Z_LIP1), (u1, .8, Z_LIP1), (a, .8, Z_LIP1)], 'soffit')
    corn = lambda y: Z_LIP0 - max(0, y - .1) * (Z_LIP0 - Z_HEAD) / (yg - .1)
    for k in range(SN + 1):
        u = a + k * SPITCH; x0, x1 = (u - h if k else u - .3), (u + h if k < SN else u + .3)
        for p, q in (((x0, yg), (x0, 0)), ((x0, 0), (x1, 0)), ((x1, 0), (x1, yg))):
            g.face([(*p, 0), (*q, 0), (*q, corn(q[1])), (*p, corn(p[1]))], 'wall')
    b0, b1 = 5, 11
    for k in range(SN):
        u, v = a + k * SPITCH + h, a + (k + 1) * SPITCH - h; door = k in (7, 8)
        bay(g, u, v, 'wall', (ys, yg), plate=False, lit=.35, slab='wall', post='wall', post_y=.3, hi=hi, first=1 if door else 0)
        if door:
            windows(g, u, v, .1, HEAD[0], yg, 2, .8)
        if b0 <= k < b1:                                                                                  # six bays with deep piers and white plates
            c = (u + v) / 2; r = .62
            for x0, x1 in ((u, u + r), (v - r, v)):
                g.box(x0, .02, 18.8, x1, yg, corn(.02), 'wall', faces='sew')
            g.box(u, .02, HEAD[4], v, ys, 18.8, 'wall', faces='stb')
            g.box(u + r, .06, 21.15, v - r, .3, corn(.06) - .02, 'trim', faces='sb'); shanyrak(g, c, .04, 22.1, .5, 16 if hi else 8)
    # piers at both ends
    for x0, x1 in ((a - .3, a), (u1, u1 + .3)): g.face([(x0, .06, corn(0)), (x1, .06, corn(0)), (x1, .06, Z_BOT), (x0, .06, Z_BOT)], 'wall')
    w = u1 + .55
    for p, q in (((u1 + .3, 0), (u1 + .3, .3)), ((u1 + .3, .3), (w, .3)), ((w, .3), (w, 0)), ((w, 0), (L, 0))):
        g.face([(*p, 0), (*q, 0), (*q, Z_WING), (*p, Z_WING)], 'dark' if p[1] == .3 and q[1] == .3 else 'wall')
    # side entrance: marble canopy, porch and steps
    c = a + 8 * SPITCH; H = 4.6
    g.box(c - H, -3.2, 3.35, c + H, ys, 4.75, 'wall2', faces='sewtb')
    g.box(c - H - 1, -3.6, -ZP, c + H + 1, 0, 0, 'stone', faces='sewt')
    for k in range(7): g.box(c - H, -3.6 - .42 * (7 - k), -ZP, c + H, -3.6 - .42 * (6 - k), -ZP + ZP * (k + 1) / 8, 'stone', faces='sewt')
    for s in (1, -1): g.box(c + s * (H + .5) - .5, -6.6, -ZP - .3, c + s * (H + .5) + .5, -3.6, -.35, 'base', faces='sewt')


def rear(g, hi):
    """Rear end of a wing: a niche of three window bays between two piers. x to the right, y = depth, 16.6 m wide."""
    W, a, b = 16.6, 4.9, 11.7; yg, z1 = 1.3, 24.0; pw = (b - a) / 3; q = lambda x0, x1, z0, z2, y=0: g.face([(x0, y, z0), (x1, y, z0), (x1, y, z2), (x0, y, z2)], 'wall')
    q(0, a, 0, Z_WING); q(b, W, 0, Z_WING); q(a, b, z1, Z_WING)
    g.face([(a, 0, 0), (a, yg, 0), (a, yg, Z_HEAD), (a, 0, z1)], 'wall'); g.face([(b, yg, 0), (b, 0, 0), (b, 0, z1), (b, yg, Z_HEAD)], 'wall'); g.face([(a, yg, Z_HEAD), (b, yg, Z_HEAD), (b, 0, z1), (a, 0, z1)], 'soffit')
    for k in range(3):
        u, v = a + pw * k + (.18 if k else 0), a + pw * (k + 1) - (.18 if k < 2 else 0)
        z = 0
        for z0, z2 in [(SILL[i], HEAD[i]) for i in range(5)] + [(18.8, SHELF[0]), (SHELF[1], Z_HEAD)]:
            q(u, v, z, z0, yg - .25); windows(g, u, v, z0, z2, yg, 1, .35)
            g.face([(u, yg - .25, z0), (v, yg - .25, z0), (v, yg, z0), (u, yg, z0)], 'wall'); g.face([(u, yg, z2), (v, yg, z2), (v, yg - .25, z2), (u, yg - .25, z2)], 'wall'); z = z2
        if k:
            c = a + pw * k
            for p, r in (((c - .18, yg), (c - .18, .25)), ((c - .18, .25), (c + .18, .25)), ((c + .18, .25), (c + .18, yg))):
                f = lambda y: z1 - y * (z1 - Z_HEAD) / yg
                g.face([(*p, 0), (*r, 0), (*r, f(r[1])), (*p, f(p[1]))], 'wall')


def back(g, hi):
    """Courtyards, roofs and the hall between the wings: plain walls with window rows (estimated)."""
    rows = [(SILL[i], HEAD[i]) for i in range(5)] + [(18.8, 20.6)]
    def plain(p, q, z1, margin=1.6, pitch=4.05):
        L = math.dist(p, q); n = max(1, int((L - 2 * margin) // pitch)); m = (L - n * pitch) / 2
        cols = [(m + pitch * i + .75, m + pitch * (i + 1) - .75) for i in range(n)]
        g.facade(p, q, -3, z1, cols, [r for r in rows if r[1] < z1 - 1], 'wall', 0, .35)
    for s in (1, -1):
        xi = 45.2
        a, b = (s * xi, 19.0), (s * xi, YR)
        plain(*((b, a) if s > 0 else (a, b)), Z_WING)
        a, b = (s * xi, 19.0), (s * 10.6, 19.0)
        plain(*((a, b) if s > 0 else (b, a)), Z_TOP - .9)
        x0, x1 = (38.2, xi) if s > 0 else (-xi, -38.2); g.box(x0, 43, -3, x1, 49, 24, 'wall', 'roof', faces='sewnt')
        x0, x1 = (13.7, 19.4) if s > 0 else (-20.6, -15.1); g.box(x0, 19, -3, x1, 23.8, Z_WING, 'wall', 'roof', faces='sewnt')
        # roof of the wing with its parapet
        x0, x1 = (xi, XW) if s > 0 else (-XW, -xi); t = .5
        g.face([(x0 + t, 9.6, Z_WING - .9), (x1 - t, 9.6, Z_WING - .9), (x1 - t, YR - t, Z_WING - .9), (x0 + t, YR - t, Z_WING - .9)], 'roof')
        O = [(x0, 19.0), (x1, 19.0), (x1, YR), (x0, YR)]; I = [(x0 + t, 9.6), (x1 - t, 9.6), (x1 - t, YR - t), (x0 + t, YR - t)]
        y_f = 9.5
        O = [(x0, y_f), (x1, y_f), (x1, YR), (x0, YR)]
        for i in range(1, 4):
            j = (i + 1) % 4
            if i == 3: continue
            g.face([(*O[i], Z_WING), (*O[j], Z_WING), (*I[j], Z_WING), (*I[i], Z_WING)], 'metal'); g.face([(*I[i], Z_WING), (*I[j], Z_WING), (*I[j], Z_WING - .9), (*I[i], Z_WING - .9)], 'dark')
        i, j = 3, 0
        g.face([(*O[i], Z_WING), (x0, 19.0, Z_WING), (x0 + t, 19.0, Z_WING), (*I[i], Z_WING)], 'metal'); g.face([(*I[i], Z_WING), (x0 + t, 19.0, Z_WING), (x0 + t, 19.0, Z_WING - .9), (*I[i], Z_WING - .9)], 'dark')
        F = [(53.5, 9.3), (54.9, 9.3), (54.9, 8.95), (55.5, 8.95), (55.9, 8.65), (58.2, 8.65), (58.2, 8.3), (58.7, 8.3), (59.6, YW), (XW, YW), (XW, YW + 2.45), (XW - .5, YW + 2.45), (53.5, YW + 2.45)]
        F = F if s > 0 else [(-x, y) for x, y in F][::-1]; g.face([(x, y, Z_WING) for x, y in F], 'metal')
    # roof of the main block
    z = Z_TOP - 1.0
    g.face([(-XS, .7, z), (XS, .7, z), (XS, 18.4, z), (-XS, 18.4, z)], 'roof'); g.face([(XS, .7, Z_TOP), (-XS, .7, Z_TOP), (-XS, .7, z), (XS, .7, z)], 'dark')
    g.box(-XS, 18.4, z - .3, XS, 19.0, Z_TOP - .3, 'wall', 'metal', faces='snewt')
    for s in (1, -1):                                                                                     # the main block looks over the lower wings
        x = s * XS1; g.face([(x, 5, Z_WING - 1), (x, 19, Z_WING - 1), (x, 19, Z_TOP - .3), (x, 5, Z_TOP - .3)][::s], 'wall')
        x0, x1 = (XS, XS1) if s > 0 else (-XS1, -XS); g.face([(x0, 5, Z_TOP - .3), (x1, 5, Z_TOP - .3), (x1, 19, Z_TOP - .3), (x0, 19, Z_TOP - .3)], 'metal')
        g.face([(x1, 19, Z_WING - 1), (x0, 19, Z_WING - 1), (x0, 19, Z_TOP - .3), (x1, 19, Z_TOP - .3)], 'wall')
    # hall: podium and octagon, heights as tagged in OSM
    pod = [(-20.9, 77), (-20.9, 36.4), (-14, 29.4), (-10.6, 29.4), (-10.6, 19), (10.6, 19), (10.6, 29.4), (13, 29.4), (19.9, 36.2), (19.9, 77)]
    g.prism(pod, -3, 16 - ZP, 'wall', 'roof'); g.prism([(-9.6, 35.6), (9.3, 35.6), (15.4, 41), (15.4, 61.4), (9.3, 67.3), (-9.6, 67.3), (-15.8, 61.4), (-15.8, 41)], 16 - ZP, 21 - ZP, 'wall', 'roof')


def plinth(g, hi):
    """Granite plinth under everything, terrace before the front, main steps."""
    t = -1.0
    P = [(-XS1 - .1, t), (XS1 + .1, t), (XS1 + .1, 2.7), (53.7, 2.7), (53.7, 7.2), (XW + .15, YW - .2), (XW + .15, YR + .2), (45.0, YR + .2), (45.0, 18), (-45.0, 18), (-45.0, YR + .2), (-XW - .15, YR + .2), (-XW - .15, YW - .2), (-53.7, 7.2), (-53.7, 2.7), (-XS1 - .1, 2.7)]
    g.prism(P, -ZP - 2, 0, 'base');
    g.face([(x, y, 0) for x, y in ((-XS1 - .1, t), (XS1 + .1, t), (XS1 + .1, 2.7), (-XS1 - .1, 2.7))], 'stone')
    for s in (1, -1):
        Q = [(XS1 - .3, 2.7), (53.7, 2.7), (53.7, 7.2), (XW + .15, YW - .2), (XW + .15, YR + .2), (45.0, YR + .2), (45.0, YR - 2), (XW - 2, YR - 2), (XW - 2, 9.6), (XS1 - .3, 9.6)]
        Q = Q if s > 0 else [(-x, y) for x, y in Q][::-1]; g.face([(x, y, 0) for x, y in Q], 'base')
    n = 9                                                                                                 # steps on three sides of the porch
    ring = lambda k, z: [(-12 - .57 * k, 0, z), (-12 - .57 * k, -4.4 - .53 * k, z), (12 + .57 * k, -4.4 - .53 * k, z), (12 + .57 * k, 0, z)]
    g.face([(-12, t, 0), (-12, -4.4, 0), (12, -4.4, 0), (12, t, 0)], 'stone')
    R = [ring(0, 0)]
    for k in range(n): R += [ring(k, -ZP * (k + 1) / n)] + ([ring(k + 1, -ZP * (k + 1) / n)] if k < n - 1 else [])
    R.append([(x, y, -ZP - 2) for x, y, _ in R[-1]])
    g.loft([r[::1] for r in R[::-1]], ['base'] + ['stone'] * (len(R) - 2), closed=False)


def build(hi=False):
    g = Geo(26)
    with g.at(0, -Y0, ZP):
        front(g, hi); portal(g, hi); attic(g, hi); slabs(g, hi); back(g, hi); plinth(g, hi)
        with g.at(XW, YW, 0, 90): side(g, hi)
        with g.at(-XW, YW, 0, 90, 1, -1): side(g, hi)
        with g.at(XW, YR, 0, 180): rear(g, hi)
        with g.at(-XW + 16.6, YR, 0, 180): rear(g, hi)
    return g


HAS_HI = True
