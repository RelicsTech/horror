"""The Ardith exchange: front room, chase, bedroom, hall, bath, switch room, power room, vault, crawl, yard."""
from lib import *
from props import *
import math, random as R

H = 3.0; HS = 4.2; VZ = -2.9
IN = [(0, 0, -.05)]

ZONES = dict(
    living=dict(groups=['day', 'living', 'lamp'], res=1024, spp=96, box=[(-.2, -.2, -.3, 7.1, 6.08, 3.4)], sees=['hall', 'ext', 'den', 'bed']),
    hall=dict(groups=['day', 'hall', 'bath'], res=1024, spp=80, box=[(-.2, 6.08, -.3, 12.7, 7.83, 3.4), (9.4, 7.83, -.3, 12.7, 10.48, 3.4)], sees=['living', 'bed', 'switch', 'ext']),
    bed=dict(groups=['day', 'bed', 'hall'], res=512, spp=96, box=[(8.42, -.2, -.3, 12.7, 6.08, 3.4)], sees=['hall', 'ext']),
    switch=dict(groups=['sw', 'pw', 'hall'], res=1024, spp=72, box=[(-.2, 7.83, -.3, 9.42, 17.2, 4.6), (9.42, 10.48, -.3, 12.7, 17.2, 4.6)], sees=['hall', 'vault']),
    vault=dict(groups=['vlt', 'vlt2', 'pw'], res=1024, spp=72, box=[(-.3, 1.6, -3.2, 12.8, 17.2, -.31), (9.42, 12.6, -3.2, 10.7, 17.2, .0)], sees=['switch', 'den']),
    den=dict(groups=['den', 'crawl', 'lamp'], res=512, spp=96, box=[(7.1, -.2, -.35, 8.42, 6.08, 3.4), (3.2, 2.7, -3.0, 8.5, 5.6, -.35)], sees=['vault', 'living']),
    ext=dict(groups=['day', 'street', 'head'], res=1024, spp=48, box=[(-80, -80, -2, 90, 90, 40)], sees=['living', 'hall']),
)

MARKERS = {
    'yard_start': (6.2, -6.0, 0, 0), 'stoop': (6.25, -1.4, 0, 0), 'door_in': (6.25, .9, 0, 0), 'car': (13.2, -4.4, 0, 180), 'car_side': (11.2, -4.6, 0, -90),
    'cruiser': (2.6, -6.6, 0, 0), 'marcus_yard': (3.9, -5.2, 0, 0), 'holly_yard': (5.2, -4.0, 0, 0), 'truck': (10.6, -8.6, 0, 0),
    'dale_stoop': (6.25, -1.0, 0, 0), 'dale_in': (5.7, 1.1, 0, 0), 'dale_hall': (6.6, 6.9, 0, 0), 'dale_leave': (7.6, -5.4, 0, 0),
    'table': (3.4, 2.5, 0, 0), 'table_seat': (3.4, 1.62, 0, 0), 'sink': (.95, 3.05, 0, 90), 'chair_read': (5.7, 4.75, 0, 0), 'board': (6.1, 3.0, 0, -90),
    'bed_side': (10.0, 2.6, 0, 0), 'bed_lie': (11.55, 2.55, 0, 0), 'bath_sink': (10.6, 9.5, 0, 0), 'mdf_110': (1.3, 11.2, 0, 90), 'switch_in': (4.7, 8.6, 0, 0),
    'aisle_far': (6.9, 16.3, 0, 0), 'bay3': (3.6, 12.0, 0, 0), 'gen': (11.0, 11.7, 0, 0), 'stairs_top': (10.0, 16.4, 0, 180), 'vault_foot': (10.0, 12.2, VZ, 180), 'vault_mid': (1.6, 9.0, VZ, 180),
    'panel': (2.6, 3.6, VZ, -90), 'crawl_in': (3.6, 3.6, VZ, -90), 'alcove': (5.4, 4.0, VZ, 0), 'shaft': (7.75, 3.55, VZ, 0), 'den_in': (7.75, 3.0, 0, 90), 'den_jack': (7.62, 3.0, 0, 90),
    'den_far': (7.75, .9, 0, 0), 'spring_table': (3.4, 1.6, 0, 0), 'spring_dale': (3.4, 3.42, 0, 180), 'lowell_table': (3.4, 3.42, 0, 180), 'back_door': (.6, 6.95, 0, 90),
}

PROBES = []
for x, y, z in [(x, y, z) for x in (.9, 2.6, 4.4, 6.2) for y in (.9, 2.6, 4.4, 5.4) for z in (.35, 1.1, 1.75, 2.6)]: PROBES.append((x, y, z))
for x in (.6, 2.6, 4.6, 6.6, 8.6, 10.6, 12.0):
    for z in (.4, 1.6, 2.6): PROBES.append((x, 6.95, z))
for x in (9.0, 10.4, 12.0):
    for y in (1.0, 3.0, 5.2):
        for z in (.4, 1.4): PROBES.append((x, y, z))
for x, y in ((10.2, 8.6), (11.6, 9.6)):
    for z in (.4, 1.6): PROBES.append((x, y, z))
for x in (1.5, 3.3, 5.2, 6.6, 8.6):
    for y in (8.6, 10.2, 11.8, 13.4, 15.0, 16.4):
        for z in (.4, 1.6, 3.0): PROBES.append((x, y, z))
for p in ((10.2, 11.6), (11.7, 12.8), (10.0, 16.3)):
    for z in (.4, 1.6): PROBES.append((*p, z))
for p in ((10.0, 14.6, -1.0), (10.0, 13.2, -1.8)): PROBES.append(p)
for x, y in ((10.0, 12.0), (11.4, 10.6), (8.0, 10.5), (5.5, 10.5), (3.2, 10.5), (1.6, 15.8), (1.6, 13.5), (1.6, 11.0), (1.6, 8.6), (1.6, 6.2), (1.6, 3.8)):
    for z in (VZ + .4, VZ + 1.5): PROBES.append((x, y, z))
for p in ((4.0, 3.6, VZ + .5), (5.4, 3.7, VZ + .5), (5.4, 4.7, VZ + .6), (6.8, 3.6, VZ + .5), (7.75, 3.5, VZ + .6), (7.75, 3.5, -1.2)): PROBES.append(p)
for y in (.7, 2.0, 3.3, 4.6, 5.6):
    for z in (.4, 1.5): PROBES.append((7.75, y, z))
for x in (-14, -6, 0, 6, 12, 20):
    for y in (-26, -16, -9, -5, -2):
        for z in (.5, 1.7): PROBES.append((x, y, z))


def wallbox(n, a, b, m, **k): return solid(bbox(n, a, b, m, bevel=0, kind='lm', **k))


def wall_x(y0, y1, x, x1, z0, z1, m, holes=(), zone=None, dado=None):
    """Wall slab running along x with rectangular openings (x0, x1, z0, z1). dado = (height, material) paints the lower band."""
    xs = sorted({x, x1, *[h[0] for h in holes], *[h[1] for h in holes]}); zs = sorted({z0, z1, *[h[2] for h in holes], *[h[3] for h in holes], *([dado[0]] if dado else [])})
    for a, b in zip(xs, xs[1:]):
        for c_, d in zip(zs, zs[1:]):
            if any(h[0] <= a and b <= h[1] and h[2] <= c_ and d <= h[3] for h in holes): continue
            wallbox('w', (a, y0, c_), (b, y1, d), dado[1] if dado and d <= dado[0] + 1e-6 else m, **({'zone': zone} if zone else {}))


def wall_y(x0, x1, y, y1, z0, z1, m, holes=(), zone=None, dado=None):
    ys = sorted({y, y1, *[h[0] for h in holes], *[h[1] for h in holes]}); zs = sorted({z0, z1, *[h[2] for h in holes], *[h[3] for h in holes], *([dado[0]] if dado else [])})
    for a, b in zip(ys, ys[1:]):
        for c_, d in zip(zs, zs[1:]):
            if any(h[0] <= a and b <= h[1] and h[2] <= c_ and d <= h[3] for h in holes): continue
            wallbox('w', (x0, a, c_), (x1, b, d), dado[1] if dado and d <= dado[0] + 1e-6 else m, **({'zone': zone} if zone else {}))


# door openings, shared by both sides of every wall
D_FRONT = (5.8, 6.72, 0, 2.08); D_LIV = (5.5, 6.4, 0, 2.05); D_BED = (9.0, 9.88, 0, 2.05); D_BATH = (10.2, 11.0, 0, 2.05); D_SW = (4.0, 5.44, 0, 2.15)
D_PW = (11.0, 11.9, 0, 2.05); D_ST = (15.95, 16.85, 0, 2.05); D_BACK = (6.45, 7.4, 0, 2.08)
WIN = [(.9, 2.5, .95, 2.35), (3.2, 4.8, .95, 2.35)]; WBED = (9.9, 11.4, .95, 2.2); WKIT = (2.1, 3.7, 1.12, 2.2)
DADO = (1.12, 'wall_green')


def shell():
    Ctx.kind = 'lm'
    # ---- living
    Ctx.zone = 'living'
    wallbox('f', (0, 0, -.2), (7.0, 6.0, 0), 'floor_vct'); wallbox('c', (0, 0, H), (7.0, 6.0, H + .1), 'ceil_tile')
    wall_x(-.02, 0, 0, 7.0, 0, H, 'wall_office', [D_FRONT] + WIN, dado=DADO)
    wall_x(6.0, 6.03, 0, 7.0, 0, H, 'wall_office', [D_LIV], dado=DADO)
    wall_y(-.02, 0, 0, 6.0, 0, H, 'wall_office', [WKIT], dado=DADO)
    # east wall: around the switchboard. The panel behind it is a separate piece so it can come down.
    wall_y(7.0, 7.03, 0, 6.0, 0, H, 'wall_office', [(1.75, 4.25, 0, 2.2)], dado=DADO)
    # ---- hall and bath
    Ctx.zone = 'hall'
    wallbox('f', (0, 6.15, -.2), (12.5, 7.75, 0), 'floor_check'); wallbox('c', (0, 6.15, H), (12.5, 7.75, H + .1), 'ceil_tile')
    wall_x(6.12, 6.15, 0, 12.5, 0, H, 'wall_cream', [D_LIV, D_BED], dado=DADO); wall_x(7.75, 7.78, 0, 12.5, 0, H, 'wall_cream', [D_SW, D_BATH], dado=DADO)
    wall_y(-.02, 0, 6.15, 7.75, 0, H, 'wall_cream', [D_BACK], dado=DADO); wall_y(12.5, 12.52, 6.15, 7.75, 0, H, 'wall_cream', dado=DADO)
    wallbox('f', (9.5, 7.9, -.2), (12.5, 10.4, 0), 'floor_check'); wallbox('c', (9.5, 7.9, H), (12.5, 10.4, H + .1), 'ceil_paint')
    wall_x(7.87, 7.9, 9.5, 12.5, 0, H, 'tile_white', [D_BATH]); wall_x(10.4, 10.42, 9.5, 12.5, 0, H, 'tile_white')
    wall_y(9.48, 9.5, 7.9, 10.4, 0, H, 'tile_white'); wall_y(12.5, 12.52, 7.9, 10.4, 0, H, 'tile_white')
    # ---- bedroom
    Ctx.zone = 'bed'
    wallbox('f', (8.5, 0, -.2), (12.5, 6.0, 0), 'floor_vct'); wallbox('c', (8.5, 0, H), (12.5, 6.0, H + .1), 'ceil_tile')
    wall_x(-.02, 0, 8.5, 12.5, 0, H, 'wall_office', [WBED]); wall_x(6.0, 6.03, 8.5, 12.5, 0, H, 'wall_office', [D_BED])
    wall_y(8.47, 8.5, 0, 6.0, 0, H, 'wall_office'); wall_y(12.5, 12.52, 0, 6.0, 0, H, 'wall_office')
    # ---- switch and power rooms
    Ctx.zone = 'switch'
    wallbox('f', (0, 7.9, -.2), (9.35, 17.0, 0), 'floor_switch'); wallbox('c', (0, 7.9, HS), (9.35, 17.0, HS + .1), 'ceil_paint')
    wall_x(7.87, 7.9, 0, 9.35, 0, HS, 'wall_cream', [D_SW], dado=(1.4, 'wall_green')); wall_x(17.0, 17.02, 0, 9.35, 0, HS, 'wall_cream', dado=(1.4, 'wall_green'))
    wall_y(-.02, 0, 7.9, 17.0, 0, HS, 'wall_cream', dado=(1.4, 'wall_green')); wall_y(9.35, 9.38, 7.9, 17.0, 0, HS, 'wall_cream', [D_PW, D_ST], dado=(1.4, 'wall_green'))
    wallbox('f', (9.5, 10.55, -.2), (12.5, 13.5, 0), 'floor_switch'); wallbox('c', (9.5, 10.55, H), (12.5, 13.5, H + .1), 'ceil_paint')
    wall_x(10.53, 10.55, 9.5, 12.5, 0, H, 'wall_cream', dado=(1.4, 'wall_green')); wall_x(13.5, 13.52, 9.5, 12.5, 0, H, 'wall_cream', dado=(1.4, 'wall_green'))
    wall_y(9.47, 9.5, 10.55, 13.5, 0, H, 'wall_cream', [D_PW], dado=(1.4, 'wall_green')); wall_y(12.5, 12.52, 10.55, 13.5, 0, H, 'wall_cream', dado=(1.4, 'wall_green'))
    # stair head
    wallbox('f', (9.5, 15.9, -.2), (10.6, 17.0, 0), 'floor_switch'); wallbox('c', (9.5, 13.65, H - .4), (10.6, 17.0, H - .3), 'ceil_paint')
    wall_x(13.62, 13.65, 9.5, 10.6, -.25, H - .4, 'wall_cream'); wall_x(17.0, 17.02, 9.5, 10.6, 0, H - .4, 'wall_cream'); wall_y(9.47, 9.5, 13.65, 17.0, -.4, H - .4, 'wall_cream', [D_ST]); wall_y(10.6, 10.62, 13.65, 17.0, -.4, H - .4, 'wall_cream')
    # ---- vault
    Ctx.zone = 'vault'
    M = 'wall_vault'; ZT = VZ + 2.45
    n = 14; rise = -VZ / n
    for i in range(n):
        y = 15.9 - i * .22; o = wallbox('st', (9.5, y - .24, -(i + 1) * rise - .05), (10.6, y, -(i + 1) * rise), 'floor_vault') if i < n - 1 else None
        if o: o['col'] = 0  # walked on as a ramp, below
        if i < n - 1: box('ns', (1.1, .03, .012), (10.05, y - .225, -(i + 1) * rise + .004), 'steel_rust', bevel=.003, kind='vc')
    ramp = grid('ramp', 1.1, 3.0, 1, 1, lambda u, v: (0, 0, 0), 'plastic_grey', loc=(9.5, 15.9 - 14 * .22, VZ)); ramp['kind'] = 'col'; ramp['col'] = 1
    for v in ramp.data.vertices: v.co = (1.1 if v.co.x > .5 else 0, 14 * .22 if v.co.y > 1 else 0, -VZ if v.co.y > 1 else 0)
    wall_y(9.47, 9.5, 12.8, 17.0, VZ, -.0, M, [(15.9, 17.0, -.2, 0)]); wall_y(10.6, 10.62, 12.8, 17.0, VZ, -.2, M); wall_x(15.9, 15.95, 9.5, 10.6, VZ, -.2, M)
    wallbox('c', (9.5, 12.8, -.25), (10.6, 13.62, -.2), M)
    wallbox('f', (9.4, 9.6, VZ - .2), (12.4, 12.8, VZ), 'floor_vault'); wallbox('c', (9.4, 9.6, -.45), (12.4, 12.8, -.35), M)
    wall_x(12.8, 12.83, 9.4, 12.4, VZ, -.2, M, [(9.5, 10.6, VZ, -.35)]); wall_x(9.57, 9.6, 9.4, 12.4, VZ, -.35, M); wall_y(12.4, 12.43, 9.6, 12.8, VZ, -.35, M); wall_y(9.37, 9.4, 9.6, 12.8, VZ, -.35, M, [(9.8, 11.2, VZ, VZ + 2.2)])
    wallbox('f', (3.2, 9.8, VZ - .2), (9.4, 11.2, VZ), 'floor_vault'); wallbox('c', (3.2, 9.8, VZ + 2.2), (9.4, 11.2, VZ + 2.35), M); wall_x(9.77, 9.8, 3.2, 9.4, VZ, VZ + 2.2, M); wall_x(11.2, 11.23, 3.2, 9.4, VZ, VZ + 2.2, M)
    wallbox('f', (0, 2.0, VZ - .2), (3.2, 17.0, VZ), 'floor_vault'); wallbox('c', (0, 2.0, ZT), (3.2, 17.0, ZT + .1), M)
    wall_y(-.03, 0, 2.0, 17.0, VZ, ZT, M); wall_x(1.97, 2.0, 0, 3.2, VZ, ZT, M); wall_x(17.0, 17.03, 0, 3.2, VZ, ZT, M)
    wall_y(3.2, 3.23, 2.0, 17.0, VZ, ZT, M, [(9.8, 11.2, VZ, VZ + 2.2), (3.15, 4.05, VZ + .0, VZ + 1.02)])
    # ---- crawl, alcove, shaft and den
    Ctx.zone = 'den'
    C1 = VZ + 1.02
    wallbox('f', (3.2, 3.1, VZ - .1), (8.4, 5.5, VZ), 'floor_vault')
    wallbox('c', (3.2, 3.1, C1), (7.15, 4.05, C1 + .1), M); wall_x(3.07, 3.1, 3.2, 8.4, VZ, C1, M); wall_x(4.05, 4.08, 3.2, 7.15, VZ, C1, M, [(4.4, 6.5, VZ, C1)])
    wallbox('c', (4.4, 4.05, VZ + 1.45), (6.5, 5.5, VZ + 1.55), M); wall_x(5.5, 5.53, 4.4, 6.5, VZ, VZ + 1.45, M); wall_y(4.37, 4.4, 4.05, 5.5, VZ, VZ + 1.45, M); wall_y(6.5, 6.53, 4.05, 5.5, VZ, VZ + 1.45, M); wall_x(4.02, 4.05, 4.4, 6.5, C1, VZ + 1.45, M)
    wall_x(4.05, 4.08, 7.15, 8.35, VZ, -.2, M); wall_x(3.07, 3.1, 7.15, 8.35, C1, -.2, M); wall_y(8.35, 8.38, 3.1, 4.05, VZ, -.2, M); wall_y(7.12, 7.15, 3.1, 4.05, C1, -.2, M)
    W = 'wall_chase'
    for a, b in (((7.15, 0, -.2), (8.35, 3.1, 0)), ((7.15, 4.05, -.2), (8.35, 6.0, 0)), ((7.15, 3.1, -.2), (7.35, 4.05, 0)), ((8.15, 3.1, -.2), (8.35, 4.05, 0))): wallbox('f', a, b, 'pine')
    wallbox('c', (7.15, 0, 2.7), (8.35, 6.0, 2.8), W); wall_x(-.02, 0, 7.15, 8.35, 0, 2.7, W); wall_x(6.0, 6.02, 7.15, 8.35, 0, 2.7, W); wall_y(8.35, 8.38, 0, 6.0, 0, 2.7, W); wall_y(7.12, 7.15, 0, 6.0, 0, 2.7, W, [(1.75, 4.25, 0, 2.2)])


def opening(o, y, depth, m='trim_green', axis='x', zone=None, sides=(None, None)):
    z = Ctx.zone; Ctx.zone = zone or z
    if axis == 'x': place(door_frame, (o[0], y, 0), 0, o[1] - o[0], o[3], depth, m, sides)
    else: place(door_frame, (y, o[0], 0), 90, o[1] - o[0], o[3], depth, m)
    e = depth / 2 + .012; a, b = ((o[0], y - e), (o[1], y + e)) if axis == 'x' else ((y - e, o[0]), (y + e, o[1])); solid(bbox('sill', (*a, -.06), (*b, .006), 'oak_dark', bevel=.003))
    Ctx.zone = z


def door(name, o, at, axis='x', m='door_paint', hinge=0, zone='hall', **k):
    """Hinged leaf as a runtime prop, closed at rest."""
    w = o[1] - o[0] - .006; h = o[3] - .015
    with capture() as c: door_leaf(w, h, m, **k)
    if hinge: 
        for x in c.objs: x.matrix_basis = Matrix.Rotation(math.pi, 4, 'Z') @ x.matrix_basis
    p = (o[hinge] + (.003 if not hinge else -.003), at, .012) if axis == 'x' else (at, o[hinge] + (.003 if not hinge else -.003), .012)
    group_xf(c.objs, p, 0 if axis == 'x' else 90)
    dyn(c.objs, name, p, zone)


def doors():
    Ctx.kind = 'vc'
    opening(D_FRONT, -.13, .28, 'trim_brown', zone='living'); opening(D_LIV, 6.075, .15, zone='hall', sides=('living', None)); opening(D_BED, 6.075, .15, zone='hall', sides=('bed', None)); opening(D_BATH, 7.825, .15, zone='hall')
    opening(D_SW, 7.825, .15, zone='hall', sides=(None, 'switch')); opening(D_PW, 9.425, .15, axis='y', zone='switch'); opening(D_ST, 9.425, .15, axis='y', zone='switch'); opening(D_BACK, -.13, .28, axis='y', zone='hall')
    door('door_front', D_FRONT, -.1, m='door_paint', glass=True, zone='living', hinge=1); door('door_living', D_LIV, 6.075, m='oak', panels=1); door('door_bed', D_BED, 6.075, m='oak', panels=1, hinge=1); door('door_bath', D_BATH, 7.825, m='oak', panels=1)
    a, b, c_, d = D_SW; mid = (a + b) / 2
    door('door_sw_l', (a, mid, 0, d), 7.825, m='door_green', glass=True, knob='steel'); door('door_sw_r', (mid, b, 0, d), 7.825, m='door_green', glass=True, hinge=1, knob='steel')
    door('door_power', D_PW, 9.425, axis='y', m='door_green', zone='switch', knob='steel'); door('door_stairs', D_ST, 9.425, axis='y', m='door_green', zone='switch', knob='steel', hinge=1)
    door('door_back', D_BACK, -.1, axis='y', m='door_green', bar=True, knob='steel')


def living():
    Ctx.zone = 'living'; Ctx.kind = 'vc'
    for w in WIN: place(window, ((w[0] + w[1]) / 2, -.15, 0), 0, w[1] - w[0], w[3] - w[2], w[2], .3, .28, 2, 'white_paint')
    place(window, (-.15, (WKIT[0] + WKIT[1]) / 2, 0), -90, WKIT[1] - WKIT[0], WKIT[3] - WKIT[2], WKIT[2], .3, 0, 1, 'white_paint')
    # skirting and dado rail
    for a, b in (((0, 0), (5.72, .02)), ((6.8, 0), (7, .02)), ((0, 5.98), (5.42, 6)), ((6.48, 5.98), (7, 6)), ((6.98, 0), (7, 1.75)), ((6.98, 4.25), (7, 6))): bbox('sk', (*a, 0), (*b, .12), 'trim_green', bevel=.004)
    for a, b in (((0, 0), (.86, .025)), ((2.54, 0), (3.16, .025)), ((4.84, 0), (5.72, .025)), ((0, 5.975), (5.42, 6)), ((6.48, 5.975), (7, 6)), ((6.975, 0), (7, 1.75)), ((6.975, 4.25), (7, 6))): bbox('dr', (*a, 1.10), (*b, 1.15), 'trim_green', bevel=.006)
    # ceiling grid
    for i in range(1, 12): bbox('cg', (i * .6 - .012, 0, H - .008), (i * .6 + .012, 6, H), 'white_paint', bevel=0)
    for j in range(1, 10): bbox('cg', (0, j * .6 - .012, H - .007), (7, j * .6 + .012, H), 'white_paint', bevel=0)
    for x, y in ((1.9, 2.9), (5.0, 2.9)): place(fixture, (x, y, H - .005), 0, 'tube_living')
    light('living', 'AREA', (1.9, 2.9, H - .13), 52, (1, .90, .76), .3, size_y=1.2); light('living', 'AREA', (5.0, 2.9, H - .13), 52, (1, .90, .76), .3, size_y=1.2)
    # kitchen on the west wall
    place(kitchen, (.0, 4.35, 0), 90, 2.9) if False else None
    with capture() as c: kitchen(2.9)
    group_xf(c.objs, (0, 1.45, 0), 90)
    with capture() as c: upper_cab(.62, 1)
    group_xf(c.objs, (0, 1.40, 1.5), 90)
    with capture() as c: upper_cab(.62, 1)
    group_xf(c.objs, (0, 3.80, 1.5), 90)
    s = model('electric_stove', (.36, 1.10, 0), 90, 1.05); solid(s); place(fridge, (.40, 4.86, 0), 90)
    model('pot_enamel_01', (.30, .98, .905), 60, .9); model('brass_pan_01', (.20, 1.27, .905), 100, .85)
    model('wooden_cutting_board', (.10, 3.9, 1.02), 0, .9, rot3=(0, 78, 0), pivot='centre'); model('jug_01', (.22, 3.72, .90), 200, .8); model('all_purpose_cleaner', (.16, 2.42, .90), 70, .75)
    place(mug, (.30, 1.72, .90), 40, 'ceramic_blue'); place(mug, (.18, 1.62, .90), 160); 
    for i in range(3): place(plate, (.22, 3.98, .90 + i * .012), i * 30); 
    place(bowl, (.22, 3.98, .945), 0); model('russian_food_cans_01', (.16, 4.18, .90), 80, .9, only=['can']); model('potted_plant_04', (-.06, 2.35, 1.165), 0, .8)
    # dining
    solid(model('round_wooden_table_01', (3.4, 2.5, 0), 20, .78)); 
    solid(model('painted_wooden_chair_01', (3.4, 3.42, 0), 184, .95)); solid(model('painted_wooden_chair_01', (4.35, 2.62, 0), 105, .95))
    model('office_notepads', (3.72, 2.42, .789), 30, .8, only=['yellow_pad']); model('stationery_supplies', (3.80, 2.68, .789), 10, 1, only=['pencilcup', 'pen_blue'])
    # sitting corner under the windows and against the hall wall
    solid(model('sofa_03', (1.75, 5.42, 0), 180, .82)); model('throw_pillows_01', (.98, 5.35, .44), 170, .75, only=['pillow01'])
    grid('thr', .9, 1.0, 26, 26, lambda u, v: (0, 0, .015 * math.sin(u * 17) * math.sin(v * 5) + (-.36 * max(0, (v - .55) / .45) ** 1.3 if v > .55 else 0)), 'pr_afghan', loc=(2.45, 5.16, .50), rot=(0, 0, 184), thick=.012, sheet=True)
    o = grid('rug', 2.3, 1.6, 40, 28, lambda u, v: (0, 0, .004 + .004 * math.sin(u * 9 + v * 4) + (.012 if u > .97 and v < .3 else 0)), 'pr_rug', loc=(1.8, 4.25, .004), rot=(0, 0, 3), thick=.007, sheet=True)
    solid(model('side_table_01', (3.35, 5.55, 0), 0, .9)); model('book_encyclopedia_set_01', (3.35, 5.5, .33), 5, .8, tris=6000)
    solid(model('mid_century_lounge_chair', (5.55, 5.05, 0), 205, .88)); place(floor_lamp, (6.55, 5.45, 0)); light('lamp', 'POINT', (6.55, 5.45, 1.48), 26, (1, .74, .44), .05)
    light('lamp', 'POINT', (3.55, 5.45, .85), 2.2, (1, .74, .44), .04)
    # shelving with the base station
    solid(model('drawer_cabinet', (5.05, .28, 0), 180, .92)); 
    place(hub, (5.22, .24, 1.383), 180); model('book_encyclopedia_set_01', (4.86, .22, 1.383), 183, .55, tris=4000); model('potted_plant_04', (4.72, .24, 1.75), 0, .9); model('medical_box', (5.25, .24, 1.75), 4, .6)
    model('alarm_clock_01', (4.75, .30, 1.06), 170, .8); place(bowl, (5.3, .28, 1.06), 0, 'ceramic')
    # moving boxes that never got opened
    solid(model('cardboard_box_01', (4.35, 5.62, 0), 8, 1.15)); model('cardboard_box_01', (4.38, 5.60, .39), -14, .95); solid(model('cardboard_box_01', (4.92, 5.70, 0), 95, .9))
    quad('bl', .26, .13, (4.35, 5.315, .2), 'pr_boxlabel', rot=(90, 0, 8))
    # by the door
    model('rubber_boots', (6.86, .40, 0), 90, 1, only=['boots_l', 'boots_r'], skip=['dirty', 'dirt'], tris=6000)
    box('hk', (.7, .02, .09), (6.98, .85, 1.68), 'oak', rot=(0, 0, 90), bevel=.004)
    for y in (.6, .85, 1.1): tube('hh', [(6.965, y, 1.70), (6.92, y, 1.69), (6.90, y, 1.72)], .005, 'iron_black', seg=6)
    cg = grid('coat', .46, .95, 22, 26, lambda u, v: (.05 * (1 - v) * (u - .5), 0, .07 + .05 * math.sin(u * math.pi) + .02 * math.sin(u * 21) * (1 - v)), 'coat_holly', loc=(6.97, .85, 1.24), rot=(90, 0, -90), thick=.02)
    place(wall_plate, (5.62, .0, 1.28), 180); place(wall_plate, (5.25, 6.0, 1.28), 0); place(wall_plate, (3.0, .0, .4), 180, 'outlet'); place(wall_plate, (0, 1.75, 1.18), 90, 'outlet'); place(wall_plate, (7.0, 4.5, .4), -90, 'outlet')
    model('wall_clock', (3.0, 5.955, 2.15), 180, 1.0, pivot='centre'); place(baseboard, (5.0, .0, 0), 180, 4.2)
    # old office leftovers: phone jack 110, county plate, notice board
    box('jk', (.06, .03, .06), (6.985, 4.62, .30), 'bakelite', bevel=.004); quad('jl', .045, .012, (6.9685, 4.62, .315), 'pr_plate', rot=(90, 0, -90))
    box('nb', (1.1, .025, .75), (4.45, 5.985, 1.68), 'fiber', bevel=0, kind='lm'); 
    for a, b in ((-.56, 0), (.56, 0)): box('nf', (.035, .035, .82), (4.45 + a, 5.98, 1.68), 'oak', bevel=.004)
    for z in (-.39, .39): box('nf', (1.15, .035, .035), (4.45, 5.98, 1.68 + z), 'oak', bevel=.004)
    quad('mp', .52, .40, (4.24, 5.970, 1.72), 'pr_map', rot=(90, 0, 0)); quad('tr', .20, .27, (4.75, 5.970, 1.78), 'pr_transcript', rot=(90, -3, 0)); quad('ct', .17, .12, (4.72, 5.970, 1.46), 'pr_county', rot=(90, 2, 0))
    # switchboard and the wall it sits in; both leave in the epilogue
    Ctx.kind = 'vc'; Ctx.zone = 'living'


def switchwall(zone='living'):
    """The false wall. Exported on its own so the epilogue can remove it."""
    with capture() as c:
        bbox('sw', (7.0, 1.75, 0), (7.03, 4.25, 1.12), 'wall_green', bevel=0, uv=True); bbox('sw', (7.0, 1.75, 1.12), (7.03, 4.25, 2.2), 'wall_office', bevel=0)
        bbox('sk', (6.98, 1.75, 0), (7.0, 2.02, .12), 'trim_green'); bbox('sk', (6.98, 3.98, 0), (7.0, 4.25, .12), 'trim_green')
    return c.objs


def bedroom():
    Ctx.zone = 'bed'; Ctx.kind = 'vc'
    place(window, ((WBED[0] + WBED[1]) / 2, -.15, 0), 0, WBED[1] - WBED[0], WBED[3] - WBED[2], WBED[2], .3, 0, 1, 'white_paint', True)
    for a, b in (((8.5, 0), (12.5, .02)), ((8.5, 5.98), (8.92, 6)), ((9.96, 5.98), (12.5, 6)), ((8.5, 0), (8.52, 6)), ((12.48, 0), (12.5, 6))): bbox('sk', (*a, 0), (*b, .12), 'trim_green', bevel=.004)
    bx, by = 11.72, 2.6
    solid(model('old_bed_frame', (bx, by, 0), 90 + 180, 1.05, tris=16000))
    soft('mat', (1.95, .92, .24), (bx - .02, by, .56), 'sheet', puff=.25)
    # duvet pushed back on one side
    def dv(u, v):
        x = (u - .5); y = (v - .5); edge = max(0, abs(y) - .34) / .16
        return (0, 0, .05 + .028 * math.sin(u * 14 + v * 5) * math.sin(v * 9 + 1) + .016 * math.sin(u * 31 + v * 11) - .26 * edge ** 1.4 + (.10 * math.exp(-((u - .10) / .07) ** 2)))
    grid('duv', 1.45, 1.35, 54, 46, dv, 'duvet', loc=(bx - .28, by, .70), thick=.03); soft('pil', (.42, .66, .16), (bx + .72, by + .02, .77), 'sheet', rot=(0, -14, 4), noise=.18, puff=.6, seed=3)
    grid('bl2', .55, 1.28, 14, 34, lambda u, v: (0, 0, .03 + .01 * math.sin(v * 21) - .28 * (max(0, abs(v - .5) - .36) / .14) ** 1.4), 'blanket', loc=(bx - .78, by, .745), thick=.014)
    solid(model('painted_wooden_nightstand', (12.18, 3.55, 0), -90, .95)); place(bedside_lamp, (12.24, 3.62, .59)); light('bed', 'POINT', (12.24, 3.62, .84), 95, (1, .74, .46), .04)
    solid(model('modern_wooden_cabinet', (8.80, 4.1, 0), 90, .62)); model('vintage_suitcase', (8.95, .6, 0), 20, .9, only=['_01_']); 
    model('book_encyclopedia_set_01', (8.8, 4.45, .42), 90, .6, tris=4000); model('fancy_picture_frame_01', (8.515, 4.1, 1.55), 90, .9, pivot='back')
    solid(model('cardboard_box_01', (12.1, .55, 0), 40, 1.1)); model('cardboard_box_01', (12.12, .52, .37), 12, .85); solid(model('painted_wooden_chair_01', (10.3, 5.3, 0), 160, .95))
    grid('sw', .42, .5, 20, 20, lambda u, v: (0, 0, .03 + .03 * math.sin(u * 8) * math.sin(v * 7)), 'duvet', loc=(10.3, 5.28, .47), thick=.02); place(drop_light, (10.5, 3.0, H), 0, 'tube_hall' if False else 'ceramic', .3)
    place(wall_plate, (8.86, 6.0, 1.28), 0); place(wall_plate, (12.5, 3.9, .4), -90, 'outlet')
    o = grid('rg', 1.5, .8, 20, 12, lambda u, v: (0, 0, .004 + .003 * math.sin(u * 7)), 'towel', loc=(10.3, 2.6, .003), thick=.006)


def hall():
    Ctx.zone = 'hall'; Ctx.kind = 'vc'
    for x in (2.6, 7.6): place(fixture, (x, 6.95, H - .002), 90, 'tube_hall'); light('hall', 'AREA', (x, 6.95, H - .13), 26, (.93, 1, .90), .25, rot=(0, 0, 90), size_y=1.2)
    for a, b in ((0, 5.42), (6.48, 8.92), (9.96, 12.5)): bbox('sk', (a, 6.15, 0), (b, 6.17, .12), 'trim_green', bevel=.004); bbox('dr', (a, 6.15, 1.10), (b, 6.175, 1.15), 'trim_green', bevel=.006)
    for a, b in ((0, 3.92), (5.52, 10.12), (11.08, 12.5)): bbox('sk', (a, 7.73, 0), (b, 7.75, .12), 'trim_green', bevel=.004); bbox('dr', (a, 7.725, 1.10), (b, 7.75, 1.15), 'trim_green', bevel=.006)
    # surface conduit and the breaker panel Dale checks
    for y, z in ((7.72, 2.72), (7.72, 2.66)): tube('cd', [(0, y, z), (12.5, y, z)], .012, 'steel', seg=8, smoothpath=False)
    with capture() as c: box('pb', (.42, .11, .62), (0, -.055, 0), 'enamel_grey', bevel=.006); box('pd', (.38, .012, .56), (0, -.115, 0), 'enamel_grey', bevel=.005); box('pl', (.02, .02, .06), (.15, -.128, 0), 'steel', bevel=.004); quad('pq', .16, .04, (0, -.1218, .2), 'pr_plate')
    group_xf(c.objs, (7.0, 7.75, 1.55), 0); tube('cd', [(7.0, 7.70, 1.86), (7.0, 7.70, 2.66)], .014, 'steel', seg=8, smoothpath=False)
    model('korean_fire_extinguisher_01', (8.4, 7.62, 0), 0, .9); model('fire_alarm', (5.75, 7.75, 1.45), 0, 1, pivot='back'); solid(model('metal_office_desk', (1.7, 7.42, 0), 180, .62)) if False else None
    model('wooden_broom', (12.3, 6.3, 0), 200, 1); model('cardboard_box_01', (11.95, 7.4, 0), 12, 1.1); model('trashbag', (12.1, 6.65, 0), 0, .8); solid(model('Shelf_01', (2.4, 7.60, 0), 0, .8)) if False else None
    model('fancy_picture_frame_01', (8.1, 6.152, 1.62), 180, .8, pivot='back'); quad('ps', .42, .58, (1.9, 7.744, 1.75), 'pr_poster', rot=(90, 0, 0))
    for x, y, r in ((5.3, 6.15, 180), (3.75, 7.75, 0), (8.86, 6.15, 180)): place(wall_plate, (x, y, 1.28), r)
    # bathroom
    place(drop_light, (11.2, 9.0, H), 0, 'tube_bath', .45); light('bath', 'POINT', (11.2, 9.0, H - .56), 34, (1, .96, .86), .04)
    with capture() as c:  # basin
        lathe('ped', [(.10, 0), (.12, .02), (.075, .12), (.07, .5), (.12, .72)], (0, -.24, 0), 'ceramic', seg=28)
        bs = lathe('bas', [(0, .10), (.03, .10), (.16, .13), (.215, .19), (.235, .20), (.25, .19), (.24, .13), (.14, .02), (0, 0)], (0, -.24, .68), 'ceramic', seg=36); bs.scale = (1.15, .9, 1)
        box('bbk', (.5, .10, .10), (0, -.05, .86), 'ceramic', bevel=.03, seg=3)
        for s in (-1, 1): lathe('tp', [(.018, 0), (.016, .02), (.024, .03), (.02, .05), (0, .052)], (s * .11, -.07, .905), 'chrome', seg=12)
        tube('sp', [(0, -.07, .90), (0, -.08, .96), (0, -.14, .97), (0, -.17, .94)], .012, 'chrome', seg=10)
        box('cab', (.46, .11, .62), (0, -.055, 1.62), 'enamel_white', bevel=.006); box('mir', (.42, .008, .58), (0, -.114, 1.62), 'mirror', bevel=.002)
        box('gls', (.42, .1, .008), (0, -.05, 1.22), 'glass'); 
        lathe('cup', [(0, .004), (.03, .004), (.034, .09), (.0325, .09), (.028, .008)], (-.12, -.05, 1.225), 'glass_wire', seg=16)
        for i, m in enumerate(('ceramic_blue', 'red_paint')): tube('tb', [(-.12, -.05, 1.23), (-.10 + i * .02, -.04 - i * .01, 1.40)], .004, m, seg=6, smoothpath=False)
        lathe('sb', [(0, .012), (.03, .014), (.04, .006), (.035, 0)], (.16, -.08, .90), 'soap', seg=16)
    group_xf(c.objs, (10.6, 10.4, 0), 0); col((10.25, 9.95, 0), (10.95, 10.4, .9))
    with capture() as c:  # toilet
        lathe('bw', [(0, 0), (.13, 0), (.12, .06), (.10, .16), (.17, .32), (.20, .385), (.19, .40), (.15, .39), (.10, .28), (0, .24)], (0, -.42, 0), 'ceramic', seg=32).scale = (.95, 1.25, 1)
        st = lathe('se', [(.13, .400), (.20, .402), (.205, .415), (.20, .428), (.13, .428)], (0, -.42, 0), 'plastic_white', seg=32); st.scale = (.95, 1.25, 1)
        box('tk', (.46, .19, .38), (0, -.11, .60), 'ceramic', bevel=.02, seg=3); box('tl', (.48, .21, .035), (0, -.11, .805), 'ceramic', bevel=.012, seg=2); tube('lv', [(-.17, -.21, .73), (-.10, -.235, .725)], .008, 'chrome', seg=8)
        box('bs', (.2, .3, .3), (0, -.2, .2), 'ceramic', bevel=.04, seg=2)
    group_xf(c.objs, (11.75, 10.4, 0), 0); col((11.45, 9.7, 0), (12.05, 10.4, .8))
    # shower corner
    for a, b in (((9.5, 7.9, 0), (10.0, 8.0, .14)),): pass
    box('try', (.95, .95, .12), (11.98, 8.42, .06), 'ceramic', bevel=.02, seg=2)
    tube('srl', [(11.5, 7.92, 2.0), (11.5, 8.9, 2.0), (12.48, 8.9, 2.0)], .012, 'chrome', seg=8, smoothpath=False); tube('shd', [(12.48, 8.3, 1.2), (12.44, 8.3, 1.3), (12.44, 8.3, 2.05), (12.25, 8.3, 2.12)], .010, 'chrome', seg=8)
    lathe('sh', [(0, .02), (.02, .02), (.05, 0), (.048, -.006), (0, -.006)], (12.23, 8.3, 2.09), 'chrome', rot=(0, 25, 0), seg=18)
    grid('cur', .95, 1.75, 60, 6, lambda u, v: (0, 0, .04 * math.sin(u * 46)), 'plastic_white', loc=(11.97, 8.9, 1.10), rot=(90, 0, 0)); model('plastic_crate_01', (9.78, 10.1, 0), 5, .8)
    tube('tr', [(9.5, 8.6, 1.3), (9.56, 8.6, 1.3), (9.56, 9.2, 1.3), (9.5, 9.2, 1.3)], .009, 'chrome', seg=8, smoothpath=False); grid('tw', .42, .7, 14, 18, lambda u, v: (0, 0, .012 * math.sin(u * 12)), 'towel', loc=(9.565, 8.9, .97), rot=(90, 0, 90), thick=.016)


BAYS = [(3.6, 12.6), (4.35, 12.6), (5.1, 12.6), (5.85, 12.6), (6.6, 12.6), (3.6, 14.9), (4.35, 14.9), (5.1, 14.9), (5.85, 14.9), (6.6, 14.9), (8.0, 9.4)]


def switchroom():
    Ctx.zone = 'switch'; Ctx.kind = 'vc'
    with capture() as c: mdf(8.0)
    group_xf(c.objs, (.42, 8.5, 0), 90)
    # rows of bays, labelled from the door side
    for i, (x, y) in enumerate(BAYS):
        sp = (1.25, .30) if i == 2 else None
        place(relay_bay, (x, y, 0), 0, i * 7 + 1, 2.75, .12 + .1 * (i % 3), .62, True, sp)
    # gaps in the rows where plant was sold off: base plates and cut cable
    for x, y in ((7.35, 12.6), (7.35, 14.9)):
        box('bs', (.78, .36, .07), (x, y, .035), 'steel_rust', bevel=.004)
        for k in range(5): tube('ct', [(x - .2 + k * .1, y + .06, 3.0), (x - .2 + k * .1 + R.uniform(-.03, .03), y + .05, 2.75), (x - .22 + k * .11, y + .02, 2.5 - k * .05)], .012, 'wire_grey', seg=6)
    for y in (12.66, 14.96): place(runway, (2.9, y, 3.02), 0, 5.4, .42, 12, int(y))
    place(runway, (1.2, 8.3, 3.62), 90, 8.4, .5, 14, 9); place(runway, (.9, 10.7, 3.40), 0, 8.2, .42, 9, 4); place(runway, (8.6, 9.0, 3.02), 90, 7.0, .42, 8, 3)
    for x, y in ((2.6, 11.2), (5.6, 11.2), (2.6, 13.75), (5.6, 13.75), (2.6, 16.2), (5.6, 16.2), (4.4, 9.2)):
        place(fixture, (x, y, HS - .62), 90, 'tube_sw'); light('sw', 'AREA', (x, y, HS - .74), 44, (.89, 1, .90), .25, rot=(0, 0, 90), size_y=1.2)
        for s in (-1, 1): cyl('hr', .004, .62, (x + s * .5, y, HS - .31), 'steel', seg=5, bevel=0)
    place(test_desk, (6.6, 16.45, 0), 180); col((5.6, 16.0, 0), (7.6, 17, .8)); model('metal_stool_02', (6.5, 15.75, 0), 20, 1); solid(model('metal_stool_01', (2.35, 9.0, 0), 20, .8))
    place(mdf_ladder, (.72, 14.2, 0), 90); solid(model('tool_cart', (7.9, 11.2, 0), 80, .85)); model('metal_toolbox', (7.85, 11.35, .82), 80, .8); model('screwdrivers_02', (7.95, 10.95, .82), 30, 1); model('modified_thermos', (7.75, 11.0, .82), 0, .9)
    solid(model('utility_box_02', (8.98, 13.4, 0), -90, 1.25)); solid(model('Shelf_01', (9.18, 8.7, 0), -90, .95)); 
    for i, z in enumerate((.28, .62, .98, 1.34, 1.68)): model('russian_food_cans_01' if i == 4 else 'cardboard_box_01', (9.18, 8.5 + .12 * (i % 3), z), 80 + i * 20, .42 if i != 4 else 1)
    solid(model('wooden_crate_02', (8.2, 13.9, 0), 92, .9)); model('cardboard_box_01', (8.2, 13.95, .42), 30, .9); solid(model('wooden_ladder_02', (3.0, 16.5, 0), 95, 1)); model('metal_trash_can', (2.3, 16.55, 0), 0, .55, only=['metal_trash_can', 'handle'], skip=['rust', 'lid'])
    # wall phones, notices, conduit
    quad('ps', .5, .7, (4.0, 16.99, 1.8), 'pr_poster', rot=(90, 0, 0)); quad('sg', 1.5, .3, (4.72, 7.905, 2.62), 'pr_plate', rot=(90, 0, 180)); model('wall_clock', (6.6, 16.96, 2.5), 180, 1.3, pivot='centre')
    for z in (2.9, 2.96, 3.02): tube('cn', [(9.32, 8.0, z), (9.32, 16.9, z)], .013, 'steel', seg=8, smoothpath=False)
    place(wall_plate, (3.75, 7.9, 1.28), 180); model('power_box_01', (9.35, 14.6, 1.5), -90, 1.1, pivot='back')
    # paging speaker horns: small, everywhere, easy to stop seeing
    for x, y, r in ((9.30, 10.2, -90), (.35, 16.95, 0), (5.0, 7.93, 180)): speaker((x, y, 2.55), r)
    # ---- power room
    place(drop_light, (11.0, 12.0, H), 0, 'tube_pw', .5); light('pw', 'POINT', (11.0, 12.0, H - .62), 52, (1, .84, .60), .05)
    place(rectifier, (12.18, 12.9, 0), -90); place(battery_row, (9.85, 13.15, 0), 0, 5); model('metal_jerrycan', (9.75, 10.85, 0), 80, 1); model('metal_jerrycan', (10.0, 10.8, 0), 60, 1); solid(model('metal_tool_chest', (12.2, 11.9, 0), -90, .8))
    box('gp', (1.1, .8, .10), (11.35, 10.98, .05), 'floor_vault', bevel=.01); solid(model('portable_generator', (11.35, 10.98, .10), 180, 1.05)); tube('ex', [(11.8, 10.85, .45), (12.1, 10.75, .6), (12.3, 10.62, 1.2), (12.3, 10.6, 2.4), (12.5, 10.6, 2.5)], .03, 'steel_rust', seg=10); speaker((9.52, 12.6, 2.4), 90)
    place(wall_plate, (9.5, 10.85, 1.28), 90); model('industrial_wall_lamp', (12.49, 12.2, 1.95), -90, .8, pivot='back'); quad('ps', .42, .2, (11.2, 10.556, 1.75), 'pr_plate', rot=(90, 0, 180))


def speaker(p, r):
    with capture() as c:
        box('sb', (.22, .10, .22), (0, -.05, 0), 'enamel_grey', bevel=.012, seg=2); cyl('sg', .08, .006, (0, -.103, 0), 'plastic_black', seg=24, rot=(90, 0, 0))
        for i in range(5): tube('sr', [((.015 + i * .014) * math.cos(a), -.107, (.015 + i * .014) * math.sin(a)) for a in [k * math.pi / 8 for k in range(16)]], .0025, 'steel', seg=4, closed=True, res=1)
    group_xf(c.objs, p, r)


def vault():
    Ctx.zone = 'vault'; Ctx.kind = 'vc'; r = R.Random(8)
    place(drop_light, (10.9, 11.2, -.45), 0, 'bulb_vlt', .35); light('vlt', 'POINT', (10.9, 11.2, -.92), 95, (1, .80, .52), .04)
    place(drop_light, (1.9, 11.6, VZ + 2.45), 0, 'bulb_vlt', .30); light('vlt', 'POINT', (1.9, 11.6, VZ + 1.98), 85, (1, .80, .52), .04)
    place(drop_light, (1.9, 5.2, VZ + 2.45), 0, 'bulb_vlt2', .30); light('vlt2', 'POINT', (1.9, 5.2, VZ + 1.98), 70, (1, .78, .50), .04)
    # stair rail
    tube('rl', [(10.52, 15.9, .92), (10.52, 13.05, VZ + 1.15)], .02, 'steel_worn', seg=8, smoothpath=False)
    for t in (.05, .5, .95): cyl('rp', .012, .9, (10.52, 15.9 - 2.85 * t, .92 - 2.67 * t - .45), 'steel_worn', seg=8)
    # racks down the west side carrying lead cable and splice cases
    for y in [2.6 + i * 1.6 for i in range(9)]:
        box('rk', (.05, .05, 2.3), (.10, y, VZ + 1.15), 'steel_rust', bevel=.003)
        for l in range(5): box('ra', (.42, .04, .03), (.30, y, VZ + .45 + l * .40), 'steel_rust', bevel=.003)
    for l in range(5):
        for k in range(3):
            x = .19 + k * .125; rad = r.choice((.030, .036, .044))
            pts = [(x + r.uniform(-.008, .008), y, VZ + .45 + l * .40 + .018 + rad + (-.018 * math.sin((y - 2.6) / 1.6 * math.pi) ** 2)) for y in np.linspace(2.05, 16.95, 38)]
            tube('lc', pts, rad, 'lead', seg=10, res=1)
            if r.random() < .75:
                y = r.uniform(3.5, 15.5); lathe('sp', [(rad, -.38), (rad + .03, -.30), (rad + .038, 0), (rad + .03, .30), (rad, .38)], (x, y, VZ + .45 + l * .40 + .018 + rad), 'lead', rot=(90, 0, 0), seg=16)
    # risers going up to the frame above
    for i in range(26):
        y = 8.7 + i * .30; tube('ri', [(.50, y, VZ + 1.0 + r.random() * .9), (.62 + r.uniform(-.03, .03), y + r.uniform(-.05, .05), VZ + 1.9), (.70, y, VZ + 2.46)], .019, r.choice(('wire_grey', 'lead', 'wire_grey')), seg=7)
    # clay duct bank in the north wall
    box('db', (1.3, .06, 1.0), (.95, 16.97, VZ + 1.1), 'fiber', bevel=.01)
    for i in range(6):
        for j in range(4): cyl('dh', .075, .02, (.42 + i * .21, 16.935, VZ + .74 + j * .23), 'plastic_black', seg=16, rot=(90, 0, 0)); lathe('dr', [(.075, 0), (.09, 0), (.09, .02), (.075, .02)], (.42 + i * .21, 16.94, VZ + .74 + j * .23), 'fiber', rot=(90, 0, 0), seg=16)
    # sump, pump, reel, benches of rubbish
    box('sm', (.7, .7, .03), (11.6, 10.3, VZ + .012), 'steel_rust'); model('metal_jerrycan', (12.1, 12.3, VZ), 20, 1); solid(model('worn_metal_rack', (12.05, 11.4, VZ), -90, .95))
    for z, m in ((.25, 'cardboard_box_01'), (.85, 'plastic_crate_01'), (1.42, 'metal_toolbox')): model(m, (12.05, 11.3, VZ + z), 85, .85)
    for x, y, s in ((2.7, 13.2, 1.0), (2.65, 14.5, .8)):
        for z in (-.24, .24): cyl('rl', .42 * s, .04, (x + z * s, y, VZ + .42 * s), 'pine', seg=28, rot=(0, 90, 0))
        cyl('rc', .28 * s, .44 * s, (x, y, VZ + .42 * s), 'lead', seg=24, rot=(0, 90, 0)); o = box('c', (.6, .8, .8), (x, y, VZ + .4), 'oak', kind='col', uv=False, smooth=None); o['col'] = 1
    solid(model('wooden_crate_02', (2.75, 7.6, VZ), 95, .8)); model('trashbag', (2.8, 16.2, VZ), 0, 1); model('metal_office_desk', (2.7, 5.6, VZ), 90, .55) if False else None
    for i in range(14): x, y = r.uniform(.9, 3.0), r.uniform(2.3, 16.5); box('db', (r.uniform(.03, .10), r.uniform(.03, .09), .02), (x, y, VZ + .01), r.choice(('floor_vault', 'fiber', 'lead')), rot=(0, 0, r.uniform(0, 90)))
    for x in (4.2, 6.2, 8.2):
        for k in range(4): tube('pc', [(x - 1.1, 9.92 + k * .09, VZ + 2.02), (x + 1.1, 9.92 + k * .09, VZ + 2.02)], .028, 'lead', seg=8, smoothpath=False)
        box('ph', (.03, .5, .03), (x, 10.05, VZ + 1.96), 'steel_rust')
    grid('wt', 2.4, 3.4, 4, 4, None, 'water', loc=(2.0, 9.3, VZ + .006))


def crawlden():
    Ctx.zone = 'den'; Ctx.kind = 'vc'; r = R.Random(5)
    # ---- alcove
    light('crawl', 'POINT', (6.2, 5.2, VZ + .55), 16, (1, .66, .38), .03); 
    with capture() as c: lathe('cd', [(0, .08), (.018, .08), (.02, 0), (0, 0)], (0, 0, 0), 'ceramic', seg=14)
    group_xf(c.objs, (6.2, 5.25, VZ + .30)); model('plastic_crate_01', (6.2, 5.2, VZ), 5, 1.0)
    grid('bl', 1.35, .8, 36, 24, lambda u, v: (0, 0, .05 + .035 * math.sin(u * 13 + v * 4) * math.sin(v * 8)), 'blanket_army', loc=(5.2, 5.05, VZ + .03), thick=.02); soft('pl', (.5, .32, .12), (4.72, 5.1, VZ + .11), 'sheet', noise=.2, seed=2)
    place(tape_machine, (5.75, 4.72, VZ + .02), -28); model('plastic_thermos', (4.62, 4.62, VZ), 0, 1); model('russian_food_cans_01', (4.95, 4.45, VZ), 40, 1, only=['can'])
    for i in range(3): place(plate, (5.0 + i * .02, 4.28, VZ + i * .015), i * 40)
    # her shoes, set side by side
    for s in (-1, 1):
        with capture() as c:
            prism('sh', [(-.12, 0), (.13, 0), (.135, .03), (.06, .055), (-.02, .075), (-.115, .085)], .075, 'oak_dark', loc=(0, -.0375, .012), bevel=.014, smooth=60); box('so', (.25, .078, .012), (.004, 0, .006), 'rubber', bevel=.003); box('hl', (.06, .07, .03), (-.09, 0, .002), 'rubber', bevel=.004)
        group_xf(c.objs, (6.0 + s * .055, 4.32, VZ + .012), 92)
    # ---- shaft ladder
    for x in (7.52, 7.98): tube('ld', [(x, 4.0, VZ + .05), (x, 4.0, .02)], .02, 'steel_rust', seg=8, smoothpath=False)
    for i in range(9): tube('rg', [(7.52, 4.0, VZ + .32 + i * .30), (7.98, 4.0, VZ + .32 + i * .30)], .012, 'steel_rust', seg=6, smoothpath=False)
    # ---- den: cot, shelf, listening position
    light('den', 'POINT', (8.1, 2.2, 1.78), 62, (1, .70, .42), .03); 
    with capture() as c: tube('w', [(0, 0, .95), (.01, 0, .4), (0, 0, .09)], .004, 'wire_brown', seg=5); lathe('b', [(0, 0), (.022, .012), (.03, .035), (.015, .07), (.017, .1), (0, .1)], (0, 0, 0), 'bulb_den', seg=14)
    group_xf(c.objs, (8.1, 2.2, 1.74))
    box('cot', (.62, 1.9, .05), (7.98, 5.0, .36), 'pine'); [box('cl', (.05, .05, .34), (x, y, .17), 'pine') for x in (7.71, 8.26) for y in (4.12, 5.9)]; soft('mt', (.60, 1.86, .10), (7.98, 5.0, .43), 'sheet', puff=.3, noise=.1); soft('pw', (.46, .32, .11), (7.98, 5.72, .53), 'towel', noise=.25, seed=8)
    grid('bk', .66, 1.2, 22, 34, lambda u, v: (0, 0, .03 + .02 * math.sin(v * 19) * math.sin(u * 7)), 'blanket_army', loc=(7.98, 4.7, .49), thick=.016); col((7.68, 4.08, 0), (8.35, 6.0, .55))
    # back of the switchboard: jacks from his side, wiring, and pinholes of light
    for p in (-1, 1):
        for row in range(13):
            z = .985 + row * .052; box('bs', (.022, .84, .03), (7.165, 3.0 + p * .475, z), 'fiber', bevel=.002)
            for i in range(0, 20): 
                y = 3.0 - (p * .475 - .399 + i * .042)
                cyl('bj', .006, .03, (7.19, y, z), 'brass', seg=6, bevel=0, rot=(0, 90, 0), uv=False)
    for i in range(90):
        y = r.uniform(2.15, 3.85); z = .985 + r.randrange(13) * .052; y2 = y + r.gauss(0, .15); tube('bw', [(7.20, y, z), (7.26 + r.random() * .05, (y + y2) / 2, z - .1 - r.random() * .1), (7.22, y2, .75 + r.random() * .1), (7.2, y2 + r.uniform(-.1, .1), .3)], .0025, r.choice(('wire_cream', 'wire_grey', 'wire_brown', 'wire_red')), seg=4, res=3, uv=False)
    box('dk', (.36, 1.05, .03), (7.36, 2.35, .74), 'pine', bevel=.004); [box('dl', (.04, .04, .73), (7.50, y, .365), 'pine') for y in (1.86, 2.84)]; col((7.15, 1.8, 0), (7.55, 2.9, .78)); solid(model('metal_stool_02', (7.92, 2.55, 0), 0, 1.0))
    for i in range(4): model('binder_notebook', (7.34, 2.05, .756 + i * .024), r.uniform(-14, 14) + 90, .95, only=['closed'], tris=1500)
    model('desk_lamp_arm_01', (7.3, 1.92, .755), 60, .42, tris=6000)
    for k, z in enumerate((.35, .80, 1.25, 1.70)):
        box('sf', (.30, 1.35, .025), (8.19, .85, z), 'pine', bevel=.003)
        for j in range(5 if k != 1 else 0):
            y = .3 + j * .27
            if k == 0: model('russian_food_cans_01', (8.19, y, z + .013), r.randrange(360), 1, only=['can'], tris=500)
            elif k == 2:
                for q in range(6): box('nb', (.17, .022, .23), (8.20, y + q * .026 - .06, z + .128), r.choice(('fiber', 'trim_green', 'red_paint', 'plastic_black', 'oak_dark')), bevel=.003)
            elif k == 3 and j < 3: model('cardboard_box_01', (8.19, .35 + j * .5, z + .013), 90, .55, tris=2500)
    model('cassette_player', (8.17, .5, .813), -80, 1); model('vintage_radio_transceiver', (8.12, 1.05, .813), -90, .55, tris=9000)
    place(mug, (7.38, 2.70, .755), 200); model('plastic_thermos', (7.3, 1.3, 0), 0, 1); model('metal_jerrycan', (7.35, .4, 0), 70, .9)
    # a grey cardigan and a good wool coat, not his
    for y, m, w in ((3.95, 'coat_denise', .44), (.12, 'blanket_army', .46)):
        grid('ct', w, .92, 20, 24, lambda u, v: (.05 * (1 - v) * (u - .5), 0, .05 + .05 * math.sin(u * math.pi) + .018 * math.sin(u * 23) * (1 - v)), m, loc=(8.34, y - .0, 1.35), rot=(90, 0, -90), thick=.018) if y > 1 else None
    speakerwires = [tube('sw', [(8.33, y, 2.5), (8.33, y + .8, 2.46)], .004, 'wire_black', seg=5) for y in (.4, 1.4, 2.6, 4.2)]


def exterior():
    Ctx.zone = 'ext'; Ctx.kind = 'lm'
    # masonry shell
    EX = -.3; EY = -.3; X1 = 12.8; Y1 = 17.3; T = 4.75
    wall_x(EY, -.02, EX, X1, -.4, T, 'brick_ext', [D_FRONT, *WIN, WBED]); wall_x(Y1 - .28, Y1, EX, X1, -.4, T, 'brick_ext'); wall_y(EX, -.02, EY, Y1, -.4, T, 'brick_ext', [WKIT, D_BACK]); wall_y(X1 - .28, X1, EY, Y1, -.4, T, 'brick_ext')
    wallbox('rf', (EX - .1, EY - .1, T), (X1 + .1, Y1 + .1, T + .12), 'snow'); 
    # ground: drifts banked against the walls, packed gravel in the drive
    def gz(x, y):
        d = max(EX - x, x - X1, EY - y, y - Y1, 0); n = .05 * math.sin(x * .9) * math.sin(y * .7 + 1) + .03 * math.sin(x * 2.3 + y * 1.7)
        drive = 1 if (3.2 < x < 14.6 and -12.6 < y < -2.4) or (5.3 < x < 7.2 and y > -2.6 and y < 0) else 0
        road = max(0, 1 - abs(y + 16.2) / 4.4)
        bank = .34 * math.exp(-d * 1.1) * (0 if 4.9 < x < 7.6 and y < 0 else 1) if d > 0 else 0
        base = -.12 + n + bank + .10
        if drive: base = -.13 + n * .15
        if road > 0: base = base * (1 - min(1, road * 2)) + (-.16 + n * .1) * min(1, road * 2) + .22 * math.exp(-((abs(y + 16.2) - 4.1) / .5) ** 2)
        return base
    bm = bmesh.new(); xs = np.concatenate([np.linspace(-70, -14, 15)[:-1], np.linspace(-14, 26, 100), np.linspace(26, 80, 15)[1:]]); ys = np.concatenate([np.linspace(-75, -22, 14)[:-1], np.linspace(-22, 2, 72), np.linspace(2, 70, 22)[1:]])
    g = [[bm.verts.new((x, y, gz(x, y))) for y in ys] for x in xs]; ms = ['snow', 'gravel', 'snow_dirty']
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            cx, cy = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
            if EX + .4 < cx < X1 - .4 and EY + .4 < cy < Y1 - .4: continue
            f = bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1])); w = .4 * math.sin(cx * 3.1) + .3 * math.sin(cy * 4.3)
            f.material_index = 1 if (3.4 + w * .4 < cx < 14.4 + w * .4 and -12.8 < cy < -2.4 + w * .3) or abs(cy + 16.2 + w * .3) < 3.3 or (5.4 < cx < 7.1 and -2.6 < cy < 0) else (2 if (3.0 < cx < 15 and -13.2 < cy < -2) or abs(cy + 16.2) < 4.3 else 0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    from lib import _finish
    o = _finish(bm, 'ground', ms, smooth=80); o['col'] = 1
    if o.data.polygons[0].normal.z < 0: o.data.flip_normals()
    for a, b in (((-9, -22, -1), (-8.8, 20, 4)), ((22, -22, -1), (22.2, 20, 4)), ((-9, -13.4, -1), (22, -13.2, 4)), ((-9, 1.5, -1), (-.3, 1.7, 4)), ((12.8, 1.5, -1), (22, 1.7, 4))): col(a, b)
    Ctx.kind = 'vc'
    # stoop, canopy, sign, lamp
    solid(box('stp', (2.0, 1.3, .16), (6.26, -.95, -.07), 'ceil_paint', bevel=.015)); box('can', (2.3, 1.2, .10), (6.26, -.88, 2.5), 'white_paint', bevel=.01); grid('cs', 2.3, 1.2, 14, 8, lambda u, v: (0, 0, .07 + .02 * math.sin(u * 8)), 'snow', loc=(6.26, -.88, 2.55))
    for x in (5.25, 7.27): tube('cr', [(x, -.3, 3.2), (x, -1.42, 2.55)], .012, 'steel', seg=6, smoothpath=False)
    lathe('pl', [(0, .05), (.09, .05), (.10, 0), (.06, -.05), (0, -.06)], (6.26, -.75, 2.42), 'porch_glow', seg=20); light('street', 'POINT', (6.26, -.8, 2.28), 26, (1, .84, .6), .06)
    text('sg', 'ARDITH MUTUAL TELEPHONE CO.', .30, (3.1, -.315, 3.15), 'steel_worn', depth=.02); text('sg2', '110', .22, (7.25, -.315, 1.75), 'steel_worn', depth=.012)
    for x in (0.2, 12.3): cyl('ds', .045, 4.6, (x, -.36, 2.4), 'steel_worn', seg=12)
    box('cp', (13.4, .5, .08), (6.25, -.25, T + .02), 'ceil_paint', bevel=.01); o = model('utility_box_01', (-.6, 3.0, -.05), -90, 1.1); model('propane_tank', (13.2, 3, 0), 0, 1)
    quad('pg', .5, .24, (7.62, -.309, 1.3), 'pr_sign', rot=(90, 0, 0))
    solid(model('covered_car', (13.2, -6.6, -.13), 4, 1.0)); grid('sc', 1.4, 2.2, 14, 18, lambda u, v: (0, 0, .05 - .30 * abs(v - .5) ** 1.5 - .16 * abs(u - .5) ** 2 + .015 * math.sin(u * 9 + v * 8)), 'snow', loc=(13.2, -6.4, 1.27))
    # street
    for x in (-22, 4.5, 31): pole(x, -12.9)
    wires()
    with capture() as c:
        cyl('lp', .07, 6.6, (0, 0, 3.3), 'steel_worn', seg=12, r2=.045); tube('la', [(0, 0, 6.5), (0, -.5, 6.95), (0, -1.6, 7.0)], .03, 'steel_worn', seg=8); box('lh', (.26, .55, .12), (0, -1.8, 6.98), 'steel_worn', bevel=.03, seg=2); box('ll', (.2, .4, .03), (0, -1.8, 6.91), 'street_glow', bevel=.01)
    group_xf(c.objs, (-1.2, -12.6, 0)); light('street', 'SPOT', (-1.2, -14.4, 6.85), 1500, (1, .56, .20), .15, spot=140, blend=.8)
    light('head', 'SPOT', (10.0, -11.6, .85), 1100, (1, .88, .68), .06, rot=(84, 0, 4), spot=62, blend=.6); light('head', 'SPOT', (11.3, -11.6, .85), 1100, (1, .88, .68), .06, rot=(84, 0, -2), spot=62, blend=.6)
    # mailbox
    box('mp', (.09, .09, 1.1), (3.0, -12.4, .5), 'oak_dark'); prism('mb', [(-.09, 0), (.09, 0), (.09, .13), (.06, .19), (0, .21), (-.06, .19), (-.09, .13)], .48, 'steel_worn', loc=(3.0, -12.66, 1.05), bevel=.004); 
    # far town: elevator, a few houses, sheds, shelterbelt
    for i in range(4): cyl('el', 3.1, 26, (-34 + i * 6.3, -52, 13), 'ceil_paint', seg=28)
    box('eh', (19, 5.4, 7), (-26, -52, 29.5), 'ceil_paint', bevel=.05); box('et', (5, 5, 14), (-40.5, -52, 20), 'siding_red'); lathe('bc', [(0, .5), (.25, .25), (.3, 0)], (-26, -52, 33), 'beacon', seg=10)
    for i, (x, y, w, d, h) in enumerate(((16, -30, 9, 7, 3.1), (-6, -31, 8, 7, 2.9), (34, -29, 10, 7, 3.0), (-22, -30, 11, 8, 3.6))): house(x, y, w, d, h, i)
    for i, (x, y, s, h) in enumerate(((-7.5, -8, 1, 9), (19.5, -10, 2, 10), (17.8, 6, 3, 8), (-5.5, 9, 4, 9), (24, -26, 5, 11), (6, -34, 6, 10), (-14, -27, 7, 12), (42, -34, 8, 11), (-3.8, -22.5, 9, 9))): 
        with capture() as c: bare_tree(s, h)
        group_xf(c.objs, (x, y, 0), i * 50)
    r = R.Random(3)
    for i in range(40): x = -8 + r.random() * 9; tube('gr', [(x, -13 + r.uniform(-.5, .5), -.1), (x + r.uniform(-.1, .1), -13 + r.uniform(-.1, .1), .3 + r.random() * .4)], .004, 'fiber', seg=3, uv=False)
    for x in [-8.6 + i * 2.4 for i in range(4)]: box('fp', (.08, .08, 1.3), (x, 1.2, .5), 'oak_dark')
    for z in (.5, .8, 1.1): tube('fw', [(-8.6, 1.2, z), (-1.4, 1.2, z)], .003, 'steel_rust', seg=4, smoothpath=False)


def pole(x, y):
    cyl('pl', .15, 9.4, (x, y, 4.6), 'bark', seg=12, r2=.11); 
    for z in (8.7, 8.1):
        box('ca', (2.2, .10, .11), (x, y - .1, z), 'oak_dark', bevel=.008)
        for dx in (-.95, -.6, -.25, .25, .6, .95): lathe('in', [(0, .13), (.03, .12), (.035, .08), (.02, .06), (.04, .03), (.035, 0)], (x + dx, y - .1, z + .055), 'glass_dark' if dx > 0 else 'ceramic_blue', seg=10)


def wires():
    r = R.Random(1)
    for a, b in ((-22, 4.5), (4.5, 31), (31, 60), (-50, -22)):
        for z in (8.7, 8.1):
            for dx in (-.95, -.6, -.25, .25, .6, .95): tube('wr', [(a + dx * .0 + (b - a) * t, -13.0 + dx * .35, z + .17 - 1.0 * math.sin(math.pi * t) * (1 + r.uniform(-.1, .1))) for t in np.linspace(0, 1, 9)], .008, 'wire_black', seg=3, smoothpath=False, uv=False)
    for k in range(5): tube('dp', [(4.5 + k * .06, -12.9, 7.6), (3.2, -7, 5.9 - k * .05), (1.4 + k * .1, -.32, 4.55)], .012, 'wire_black', seg=4, uv=False)


def house(x, y, w, d, h, s):
    m = ('white_paint', 'ceil_paint', 'siding_red', 'white_paint')[s]
    box('hs', (w, d, h), (x, y, h / 2 - .1), m, bevel=0); prism('rf', [(-d / 2 - .4, 0), (d / 2 + .4, 0), (0, d * .32)], w + .8, 'snow', loc=(x + w / 2 + .4, y, h - .1), rot=(0, 0, 90), bevel=0)
    for i in range(3):
        cx = x - w * .32 + i * w * .32; box('wf', (1.2, .08, 1.3), (cx, y + d / 2 + .02, 1.6), 'trim_brown', bevel=.01); box('wg', (1.04, .1, 1.12), (cx, y + d / 2 + .02, 1.6), 'window_far' if (i + s) % 3 == 0 else 'glass_dark', bevel=0)
    box('dr', (.95, .1, 2.0), (x + w * .16, y + d / 2 + .03, .95), 'trim_brown', bevel=.01); box('ch', (.6, .6, 1.4), (x - w * .2, y, h + d * .28), 'brick_ext', bevel=0)


def dynprops():
    """Everything the story picks up, moves, opens or takes away."""
    Ctx.kind = 'vc'
    def d(name, zone, pos, rot, fn, *a, **k):
        with capture() as c: fn(*a, **k)
        group_xf(c.objs, pos, rot); dyn(c.objs, name, pos, zone)
    L = 'living'
    with capture() as c: switchboard()
    group_xf(c.objs, (7.0, 3.0, 0), -90); dyn(c.objs, 'switchboard', (7.0, 3.0, 0), L)
    dyn(switchwall(), 'switchwall', (7.0, 3.0, 0), L)
    d('kettle', L, (.34, 1.24, .905), 35, lambda: model('vintage_electric_kettle', (0, 0, 0), 0, .82)); d('glasses', L, (3.22, 2.30, .81), 200, glasses); d('tablet', L, (3.02, 2.62, .789), 12, tablet)
    d('laptop', L, (3.40, 2.52, .789), 0, laptop); d('bowl', L, (3.4, 2.22, .789), 0, lambda: (bowl(), lathe('sp', [(0, .040), (.062, .040)], (0, 0, 0), 'soup', seg=24), tube('sn', [(.03, 0, .05), (.09, .02, .075), (.16, .035, .078)], .004, 'chrome', seg=6)))
    d('mug', L, (3.14, 2.86, .789), 30, mug); d('parcel', L, (6.5, -.75, .01), 20, lambda: (model('cardboard_box_01', (0, 0, 0), 0, .62), quad('lb', .13, .09, (0, 0, .2125), 'pr_boxlabel', rot=(0, 0, 0))))
    d('heater', L, (2.75, 4.0, 0), 20, oil_heater); d('photo', L, (3.62, 2.62, .792), 24, lambda: quad('ph', .13, .18, (0, 0, .0015), 'pr_photo_fair', rot=(0, 0, 0))); d('flyer', L, (3.05, 2.4, .7915), -14, lambda: quad('fl', .21, .27, (0, 0, .001), 'pr_flyer', rot=(0, 0, 0)))
    d('phone', L, (6.62, 4.62, .0), -90, lambda: None or desk_phone()); d('toner', L, (5.95, 4.3, 0), 0, lambda: model('retro_multimeter', (0, 0, 0), 0, .7)); d('sledge', L, (6.95, .22, 0), 0, lambda: model('sledgehammer_01', (0, 0, 0), 90, .9, rot3=(8, 0, 90)))
    d('lamp_pilot', L, (6.9, 5.9, 2.5), 0, lambda: cyl('x', .004, .004, (0, 0, 0), 'led_green', seg=6))
    # frame: pair 110 and the clean jumper
    d('jumper', 'switch', (1.0, 11.2, 1.5), 0, lambda: [tube('jy', [(-.40 + dx, 0 + dy, .0), (-.375 + dx, .0 + dy, -.05), (-.42, -.35 + dy, -.10), (-.42, -.8, -.08), (-.375 + dx, -1.35, .55), (-.40 + dx, -1.35, .60)], .0026, m, seg=6, res=6) for dx, dy, m in ((0, 0, 'wire_new_y'), (.006, .008, 'wire_new_w'))] and quad('tg', .09, .05, (-.385, .16, .02), 'pr_rezek', rot=(90, 0, 90)))
    # third bay, blank plate, purse
    d('plate3', 'switch', (5.1, 12.545, 1.40), 0, lambda: (box('p', (.57, .007, .30), (0, 0, 0), 'enamel_grey', bevel=.002), [screw(x, -.005, z, .008, m='brass') for x in (-.26, .26) for z in (-.12, .12)]))
    def purse():
        prism('b', [(-.15, 0), (.15, 0), (.165, .05), (.14, .20), (-.14, .20), (-.165, .05)], .10, 'leather_red', loc=(0, -.05, 0), bevel=.02, smooth=55); box('fl', (.27, .012, .13), (0, -.057, .135), 'leather_red', bevel=.005); box('cl', (.035, .008, .025), (0, -.066, .085), 'brass', bevel=.003)
        tube('st', [(-.13, 0, .19), (-.10, .01, .28), (.02, .0, .30), (.11, -.01, .27), (.13, 0, .19)], .006, 'leather_red', seg=6)
    d('purse', 'switch', (5.1, 12.62, 1.262), 0, purse)
    d('genkey', 'switch', (11.32, 11.32, .44), 0, lambda: box('k', (.012, .03, .02), (0, 0, 0), 'steel', bevel=.002)); d('fuelvalve', 'switch', (11.12, 11.30, .36), 0, lambda: (cyl('v', .012, .02, (0, 0, 0), 'red_paint', seg=10, rot=(90, 0, 0)), box('h', (.05, .012, .012), (.02, .014, 0), 'red_paint', bevel=.003))); d('choke', 'switch', (11.50, 11.30, .50), 0, lambda: (cyl('v', .006, .05, (0, 0, 0), 'steel', seg=8, rot=(90, 0, 0)), cyl('c', .016, .014, (0, .03, 0), 'plastic_black', seg=12, rot=(90, 0, 0))))
    # vault panel, hatch, den items
    d('vaultpanel', 'vault', (3.2, 3.6, VZ), 0, lambda: (box('p', (.03, .92, 1.04), (.0, 0, .52), 'wall_vault', bevel=.004), box('p2', (.05, .9, .06), (-.03, 0, .3), 'steel_rust'), box('p3', (.05, .9, .06), (-.03, 0, .8), 'steel_rust')))
    d('hatch', 'den', (7.75, 4.05, .0), 0, lambda: (box('h', (.80, .95, .035), (0, -.475, .0), 'pine', bevel=.004), box('b', (.08, .85, .03), (-.25, -.475, .03), 'pine', bevel=.004), box('b', (.08, .85, .03), (.25, -.475, .03), 'pine', bevel=.004), tube('r', [(-.06, -.85, .02), (-.06, -.85, .07), (.06, -.85, .07), (.06, -.85, .02)], .008, 'steel', seg=6)))
    d('buttset', 'den', (7.32, 2.42, .80), 0, lambda: None or [setattr(o, 'x', 0) for o in []] or butt_set()); d('tap', 'den', (7.20, 2.62, 1.02), 0, lambda: [(box('g', (.045, .008, .012), (0, s * .025, 0), 'copper', bevel=.002), tube('w', [(.02, s * .025, 0), (.08, s * .04, -.05), (.10, .1 * s - .1, -.2), (.12, -.2, -.24)], .0028, m, seg=6)) for s, m in ((-1, 'wire_red'), (1, 'wire_black'))])
    d('headset', 'den', (7.36, 2.62, .76), 0, lambda: (tube('b', [(-.07, 0, .02), (-.075, .06, .03), (0, .12, .035), (.075, .06, .03), (.07, 0, .02)], .004, 'steel', seg=6), [lathe('e', [(0, .02), (.03, .02), (.034, .006), (.02, 0)], (x, 0, .01), 'bakelite', seg=16) for x in (-.07, .07)]))
    # vehicles are props so they can come and go
    d('truck', 'ext', (10.6, -8.6, -.13), 180, pickup, 'farm'); d('cruiser', 'ext', (1.4, -8.2, -.13), 190, pickup, 'sheriff')


def build():
    load_palette()
    t = time.time()
    for f in (shell, doors, living, bedroom, hall, switchroom, vault, crawlden, exterior, dynprops):
        f(); print(f'  {f.__name__}: {time.time() - t:.0f}s, {len(bpy.data.objects)} objects', flush=True); t = time.time()
    SKY['day'] = ((.62, .74, 1.0), 1.0); light('day', 'SUN', (0, 0, 30), 1.4, (1, .93, .82), .12, (58, 0, -38))
