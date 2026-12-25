"""Hand-built props. Each is modelled around its own origin, front facing -y, then placed with group_xf."""
from lib import *
import random as R


def place(fn, loc, rot=0, *a, **k):
    with capture() as c: fn(*a, **k)
    group_xf(c.objs, loc, rot)
    return c.objs


def screw(x, y, z, r=.004, axis='y', m='steel'):
    cyl('scr', r, .003, (x, y, z), m, seg=6, bevel=0, rot=(90, 0, 0) if axis == 'y' else (0, 0, 0))


# ------------------------------------------------------------------ telephone plant

def switchboard():
    """Two-position cord board, 1.9 m wide, set into the wall. The wall plane is y = 0."""
    W = 1.92
    for x in (-W / 2 + .03, 0, W / 2 - .03):
        box('sbp', (.06, .30, 1.78), (x, -.15, .89), 'oak_dark', bevel=.006)
    box('sbback', (W, .02, .82), (0, -.03, 1.30), 'oak_dark')
    box('sbtop', (W + .08, .36, .05), (0, -.17, 1.80), 'oak_dark', bevel=.012, seg=2)
    box('sbcrown', (W + .02, .31, .05), (0, -.155, 1.755), 'oak_dark', bevel=.01)
    box('sbkick', (W, .05, .5), (0, -.32, .25), 'oak_dark', bevel=.006)
    for x in (-.48, .48): box('sbpan', (.8, .015, .36), (x, -.35, .27), 'oak_dark', bevel=.008)
    # sloped key shelf
    prism('sbshelf', [(0, 0), (0, .09), (-.0, .09), (.0, .0)][:3], .01, 'oak_dark') if False else None
    box('sbs', (W, .46, .045), (0, -.42, .70), 'oak_dark', bevel=.01, rot=(4, 0, 0), seg=2)
    box('sbedge', (W, .03, .06), (0, -.655, .69), 'oak_dark', bevel=.01, seg=2)
    box('sbkey', (W - .12, .17, .012), (0, -.50, .728), 'bakelite', bevel=.003, rot=(4, 0, 0))
    r = R.Random(4)
    # jack field: two positions, 13 strips of 20
    for p in (-1, 1):
        cx = p * .475
        for row in range(13):
            z = .985 + row * .052
            box('strip', (.84, .014, .044), (cx, -.047, z), 'bakelite', bevel=.002)
            if row % 4 == 3:
                quad('lab', .82, .014, (cx, -.0565, z + .022), 'pr_labels')
            for i in range(20):
                x = cx - .399 + i * .042
                lathe('ring', [(.0062, 0), (.0115, 0), (.0115, .004), (.0095, .0062), (.0062, .005), (.0062, -.004)], (x, -.054, z), 'brass', seg=10, rot=(90, 0, 0), uv=False)
                cyl('hole', .0062, .002, (x, -.0535, z), 'jack_glow' if (p, row, i) in ((-1, 7, 14), (1, 7, 4), (1, 3, 11)) else 'plastic_black', seg=8, bevel=0, rot=(90, 0, 0), uv=False)
        # line lamps above the field
        for i in range(20):
            lathe('lamp', [(0, .006), (.005, .004), (.0065, 0)], (cx - .399 + i * .042, -.054, 1.675), 'ceramic' if r.random() > .15 else 'red_paint', seg=8, rot=(90, 0, 0), uv=False)
        # keys, cords and plugs on the shelf
        for i in range(10):
            x = cx - .36 + i * .08
            for dy in (.045, -.02):
                a = r.choice((-22, 0, 0, 0, 22))
                cyl('kst', .0035, .03, (x, -.50 + dy, .748), 'steel', seg=6, rot=(a, 0, 0), bevel=0)
                lathe('kkn', [(0, .024), (.006, .022), (.008, .012), (.006, 0)], (x, -.50 + dy + math.sin(math.radians(a)) * -.018, .752), 'bakelite', seg=8, rot=(a, 0, 0))
            for dy, m in ((-.0, 'wire_red'), (.06, 'wire_black')):
                y = -.36 + dy
                if (p, i) in ((-1, 3), (-1, 4), (1, 6)) and dy == 0:
                    tx, tz = cx - .399 + (4 + i) * .042, .985 + (2 + i % 5) * .052
                    tube('cord', [(x, y, .72), (x, y - .03, .80), ((x + tx) / 2, y - .02, .93), (tx, -.12, tz + .01), (tx, -.10, tz)], .0042, m, seg=6)
                    cyl('plug', .0062, .05, (tx, -.082, tz), m, seg=8, rot=(90, 0, 0)); cyl('plt', .004, .02, (tx, -.062, tz), 'brass', seg=8, rot=(90, 0, 0), bevel=0)
                else:
                    cyl('seat', .010, .006, (x, y, .727), 'brass', seg=10, bevel=.001)
                    cyl('plug', .0066, .042, (x, y, .75), m, seg=8); cyl('plt', .0042, .022, (x, y, .781), 'brass', seg=8, bevel=.001)
    # dial, headset on its hook
    lathe('dialb', [(0, .012), (.03, .012), (.05, .008), (.052, 0)], (.87, -.5, .73), 'bakelite', rot=(4, 0, 0))
    lathe('dialw', [(.018, .016), (.044, .014), (.046, .012), (.018, .013)], (.87, -.5, .732), 'steel', rot=(4, 0, 0))
    tube('hook', [(-.985, -.2, 1.42), (-1.03, -.22, 1.40), (-1.03, -.25, 1.44)], .005, 'brass', seg=6)
    tube('hband', [(-1.03, -.33, 1.26), (-1.03, -.33, 1.38), (-1.03, -.24, 1.45), (-1.03, -.15, 1.38), (-1.03, -.15, 1.26)], .004, 'steel', seg=6)
    for y in (-.335, -.145): lathe('ear', [(0, .012), (.026, .012), (.03, .002), (.028, -.008), (0, -.01)], (-1.03, y, 1.24), 'bakelite', rot=(90, 0, 0), seg=16)
    tube('hcord', [(-1.03, -.33, 1.21), (-1.05, -.34, 1.0), (-1.0, -.36, .82), (-.93, -.42, .74)], .003, 'wire_black', seg=5)
    # brass plate
    box('plate', (.3, .004, .06), (0, -.335, .44), 'brass', bevel=.002); 
    text('pt', 'ARDITH MUTUAL TELEPHONE CO.', .016, (0, -.3375, .445), 'bakelite', depth=.0005)
    solid(box('c', (W, .60, 1.8), (0, -.32, .9), 'oak', kind='col', uv=False, smooth=None))


def batched(fn):
    def g(*a, **k):
        with batch(): return fn(*a, **k)
    g.__name__ = fn.__name__; g.__doc__ = fn.__doc__; return g


@batched
def relay_bay(seed=0, h=2.75, blanks=.2, w=.62, label=None, special=None):
    """One iron bay: channel uprights, plates of relays, can covers, fuses, lamps, and laced cable down the back."""
    r = R.Random(seed)
    for x in (-w / 2, w / 2):
        box('up', (.045, .09, h), (x, 0, h / 2), 'enamel_grey', bevel=.003)
        box('fl', (.012, .13, h), (x + (.02 if x > 0 else -.02), 0, h / 2), 'enamel_grey', bevel=.002)
    box('foot', (w + .16, .36, .07), (0, 0, .035), 'enamel_grey', bevel=.006)
    box('head', (w + .08, .14, .05), (0, 0, h), 'enamel_grey', bevel=.004)
    z = .16
    iw = w - .05
    while z < h - .12:
        k = r.choices(('relay', 'can', 'term', 'fuse', 'blank', 'gap', 'big'), (4, 3, 2, .8, 10 * blanks, .9, 1.6))[0]
        if special and abs(z - special[0]) < .10 and special[1] is not None:
            z = special[0] + special[1]; special = (special[0], None); continue
        if k == 'relay':
            ph = .072
            box('pl', (iw, .006, ph), (0, -.048, z + ph / 2), 'steel_worn', bevel=0)
            n = 11
            for i in range(n):
                if r.random() < .1: continue
                x = -iw / 2 + .032 + i * (iw - .064) / (n - 1)
                cyl('coil', .0125, .058, (x, -.082, z + .032), r.choice(('fiber', 'fiber', 'wire_red', 'wire_green')), seg=8, rot=(90, 0, 0), bevel=0, uv=False)
                box('arm', (.03, .004, .05), (x, -.114, z + .036), 'steel', bevel=0, uv=False)
                box('spr', (.022, .062, .010), (x, -.085, z + .060), 'brass', bevel=0, uv=False)
            z += ph + .008
        elif k == 'can':
            ph = .11
            box('pl', (iw, .006, ph), (0, -.048, z + ph / 2), 'enamel_grey', bevel=0)
            n = r.choice((2, 3, 4))
            for i in range(n):
                cw = iw / n - .012; x = -iw / 2 + (i + .5) * iw / n
                box('can', (cw, .10, ph - .016), (x, -.10, z + ph / 2), r.choice(('enamel_grey', 'enamel_grey', 'enamel_green')), bevel=.007, seg=2)
                screw(x, -.151, z + ph / 2, .005)
            z += ph + .006
        elif k == 'big':
            ph = .2
            box('big', (iw, .16, ph), (0, -.125, z + ph / 2), 'enamel_green', bevel=.008, seg=2)
            for x in (-iw / 2 + .03, iw / 2 - .03): screw(x, -.206, z + ph / 2, .008, m='brass')
            if r.random() < .6: quad('tag', .09, .03, (0, -.2062, z + ph * .75), 'pr_plate')
            z += ph + .006
        elif k == 'term':
            ph = .05
            box('ts', (iw, .03, ph), (0, -.06, z + ph / 2), 'fiber', bevel=.002)
            for i in range(26):
                box('lug', (.004, .018, .028), (-iw / 2 + .012 + i * (iw - .024) / 25, -.082, z + ph / 2), 'copper', bevel=0, uv=False)
            z += ph + .008
        elif k == 'fuse':
            ph = .085
            box('fp', (iw, .012, ph), (0, -.052, z + ph / 2), 'bakelite', bevel=.002)
            for i in range(18):
                for dz in (.025, .058):
                    x = -iw / 2 + .02 + i * (iw - .04) / 17
                    cyl('fz', .005, .02, (x, -.066, z + dz), r.choice(('wire_red', 'wire_green', 'ceramic', 'wire_blue', 'yellow_paint')), seg=6, bevel=0, rot=(90, 0, 0), uv=False)
            z += ph + .006
        elif k == 'blank':
            ph = r.choice((.09, .14, .18))
            box('bl', (iw, .006, ph - .004), (0, -.049, z + ph / 2), 'enamel_grey', bevel=.001)
            for x in (-iw / 2 + .015, iw / 2 - .015): screw(x, -.053, z + ph / 2, .005)
            z += ph + .004
        else: z += r.choice((.05, .1))
    # harness down the back
    for i in range(5):
        x = -w / 2 + .1 + i * .1
        pts = [(x + r.uniform(-.01, .01), .06 + r.uniform(0, .02), zz) for zz in np.linspace(.2, h + .25, 7)]
        tube('har', pts, .012 + r.random() * .008, r.choice(('wire_grey', 'wire_brown', 'wire_cream')), seg=6, res=3)
    if label: quad('lb', .34, .038, (0, -.0725, h), 'pr_plate')
    solid(box('c', (w + .12, .34, h), (0, -.03, h / 2), 'oak', kind='col', uv=False, smooth=None))


@batched
def mdf(length=8.0, h=3.3, seed=2):
    """Main distributing frame. Front (jumper side) faces -y; runs along x from 0."""
    r = R.Random(seed)
    pitch = .30; n = int(length / pitch); lv = 10; z0 = .34; dz = .29
    for i in range(n + 1):
        x = i * pitch
        box('v', (.028, .05, h), (x, .22, h / 2), 'enamel_grey', bevel=.002)
        for l in range(lv): box('arm', (.014, .40, .014), (x, .04, z0 + l * dz - .045), 'enamel_grey', bevel=0, uv=False)
    for z in (.08, h): 
        for y in (-.16, .24): box('r', (length, .035, .05), (length / 2, y, z), 'enamel_grey', bevel=.003)
    for l in range(lv): box('hr', (length, .018, .018), (length / 2, -.15, z0 + l * dz - .045), 'enamel_grey', bevel=.002)
    for i in range(n):
        for l in range(lv):
            if r.random() < .06: continue
            x = (i + .5) * pitch; z = z0 + l * dz
            box('blk', (.262, .045, .115), (x, -.135, z + .03), 'fiber' if r.random() > .25 else 'bakelite', bevel=.003)
            for k in range(13):
                for q in (0, 1):
                    quad('lg', .006, .013, (x - .12 + k * .02, -.166, z + .008 + q * .042), 'brass')
            quad('st', .25, .016, (x, -.1583, z + .079), 'pr_mdf_strip')
    # cable side: verticals of grey cable climbing to the runway
    for i in range(n):
        x = (i + .5) * pitch
        for j in range(3):
            xx = x - .07 + j * .07
            pts = [(xx + r.uniform(-.006, .006), .29 + r.uniform(-.01, .01), zz) for zz in np.linspace(0, h + .5, 6)]
            tube('ca', pts, .017, r.choice(('wire_grey', 'wire_grey', 'lead')), seg=7, res=2)
    # jumpers: every one leaves a lug, drops into the ring run and reappears somewhere else
    cols = ('wire_grey', 'wire_cream', 'wire_brown', 'wire_blue', 'wire_red', 'wire_green')
    for k in range(540):
        i = r.randrange(n); l = r.randrange(lv); x = (i + .5) * pitch + r.uniform(-.12, .12); z = z0 + l * dz
        x2 = max(.05, min(length - .05, x + r.gauss(0, .9))); l2 = max(0, min(lv - 1, l + r.choice((-3, -2, -1, 0, 0, 0, 1, 2)))); zt = z - .05 - r.random() * .03
        d = r.uniform(.0, .1)
        if l2 == l:
            pts = [(x, -.17, z + .01), (x + .01, -.185 - d * .3, z - .03), ((x * 3 + x2) / 4, -.08 - d, zt - r.random() * .03), ((x + x2) / 2, -.03 - d, zt - .012 - r.random() * .05), ((x + 3 * x2) / 4, -.08 - d, zt - r.random() * .03), (x2, -.185, z - .03), (x2, -.17, z + .012)]
        else:
            z2 = z0 + l2 * dz; xv = round((x + x2) / 2 / pitch) * pitch + r.uniform(-.05, .05)
            pts = [(x, -.17, z + .01), (x, -.19, z - .035), (xv, -.10 - d * .5, zt), (xv + r.uniform(-.01, .01), -.195 - d * .15, (z + z2) / 2), (xv, -.10 - d * .5, z2 - .06), (x2, -.19, z2 - .035), (x2, -.17, z2 + .01)]
        tube('j', pts, .0024, r.choices(cols, (6, 6, 3, 1.4, 1, 1))[0], seg=3, res=3, uv=False)
    for l in range(lv):  # dusty bulk of old jumpers lying in each ring run
        for q in range(4):
            pts = [(x, .0 + r.uniform(-.05, .05), z0 + l * dz - .07 + r.uniform(-.012, .018)) for x in np.linspace(.05, length - .05, 14)]
            tube('bulk', pts, .015 + r.random() * .012, r.choice(('wire_cream', 'wire_grey', 'wire_brown')), seg=6, res=2)
    box('kick', (length, .03, .12), (length / 2, -.18, .06), 'enamel_grey')
    o = box('c', (length, .55, h), (length / 2, .06, h / 2), 'oak', kind='col', uv=False, smooth=None); o['col'] = 1


def mdf_ladder():
    """Rolling frame ladder on a rail."""
    for x in (-.21, .21):
        tube('lr', [(x, -.75, .06), (x, -.20, 3.05)], .017, 'oak', seg=4, smoothpath=False)
        lathe('wh', [(0, .012), (.05, .012), (.055, 0), (.05, -.012), (0, -.012)], (x, -.75, .055), 'rubber', rot=(0, 90, 0), seg=14)
    for i in range(10):
        t = (i + 1) / 11; box('rg', (.42, .07, .02), (0, -.75 + .55 * t, .06 + 2.99 * t), 'oak', bevel=.004)
    tube('hd', [(-.25, -.2, 3.05), (.25, -.2, 3.05)], .012, 'steel', seg=8, smoothpath=False)


@batched
def runway(length, w=.42, cables=10, seed=0):
    """Overhead ladder rack along x with laced cable."""
    r = R.Random(seed)
    for y in (-w / 2, w / 2): box('rr', (length, .012, .045), (length / 2, y, 0), 'enamel_grey', bevel=.002)
    for i in range(int(length / .3)): box('rn', (.025, w, .012), (.15 + i * .3, 0, -.008), 'enamel_grey', bevel=0)
    for i in range(cables):
        y = -w / 2 + .045 + (w - .09) * (i % 7) / 6 + r.uniform(-.008, .008); z = .022 + (i // 7) * .034
        pts = [(x, y + r.uniform(-.008, .008), z + r.uniform(-.002, .003)) for x in np.linspace(0, length, max(4, int(length / .8)))]
        tube('rc', pts, .017 + r.random() * .006, r.choice(('wire_grey', 'wire_grey', 'wire_cream', 'lead', 'wire_brown')), seg=7, res=2)
    for i in range(int(length / 1.5)):
        for s in (-1, 1): cyl('rod', .005, 1.0, (.7 + i * 1.5, s * w / 2, .5), 'steel', seg=6, bevel=0)


@batched
def battery_row(n=6):
    """Open lead-acid cells in glass on a timber rack."""
    L = n * .34
    for y in (-.2, .2): box('br', (L + .1, .08, .09), (L / 2, y, .42), 'oak_dark', bevel=.006)
    for x in (.05, L / 2, L - .05):
        for y in (-.2, .2): box('bl', (.09, .09, .38), (x, y, .19), 'oak_dark', bevel=.006)
        box('bx', (.08, .48, .07), (x, 0, .10), 'oak_dark', bevel=.005)
    for i in range(n):
        x = .17 + i * .34
        box('jar', (.29, .44, .50), (x, 0, .72), 'glass', bevel=.014, seg=2); box('acid', (.27, .42, .40), (x, 0, .69), 'acid', bevel=.01)
        for k in range(9): box('pt', (.012, .36, .34), (x - .10 + k * .025, 0, .68), 'lead' if k % 2 else 'fiber', bevel=0)
        for s in (-1, 1): box('strap', (.24, .03, .02), (x, s * .13, .90), 'lead', bevel=.004); cyl('post', .014, .14, (x + s * .07, s * .13, .97), 'lead', seg=10)
        if i < n - 1: tube('link', [(x + .07, .13, 1.03), (x + .17, 0, 1.06), (x + .27, -.13, 1.03)], .011, 'lead', seg=6)
        box('lid', (.27, .42, .008), (x, 0, .965), 'glass', bevel=0)
    o = box('c', (L, .5, 1.05), (L / 2, 0, .52), 'oak', kind='col', uv=False, smooth=None); o['col'] = 1


def meter(x, z, r=.06, y=0):
    lathe('mb', [(0, .03), (r * .86, .03), (r, .026), (r, 0)], (x, y, z), 'bakelite', rot=(90, 0, 0), seg=24)
    cyl('mf', r * .82, .002, (x, y - .031, z), 'ceramic', seg=24, bevel=0, rot=(90, 0, 0)); 
    for i in range(9):
        a = math.radians(150 - i * 15); box('tk', (.0014, .001, .009), (x + math.cos(a) * r * .66, y - .0325, z + math.sin(a) * r * .66 - r * .2), 'plastic_black', bevel=0, rot=(0, -math.degrees(a) + 90, 0), uv=False)
    box('nd', (.0012, .001, r * .8), (x + .012, y - .034, z + .002), 'red_paint', bevel=0, rot=(0, 28, 0), uv=False)


def rectifier():
    box('rc', (.75, .5, 1.75), (0, 0, .905), 'enamel_green', bevel=.012, seg=2); box('rb', (.79, .54, .06), (0, 0, .03), 'plastic_black', bevel=.006)
    box('rd', (.66, .012, .8), (0, -.255, .52), 'enamel_green', bevel=.006); box('rp', (.62, .01, .52), (0, -.254, 1.38), 'enamel_grey', bevel=.004)
    for i in range(9): box('lv', (.5, .014, .012), (0, -.262, .24 + i * .035), 'enamel_green', bevel=.004, rot=(30, 0, 0))
    meter(-.17, 1.5, .075, -.258); meter(.17, 1.5, .075, -.258)
    for i in range(4):
        cyl('kb', .022, .03, (-.21 + i * .14, -.275, 1.27), 'bakelite', seg=14, rot=(90, 0, 0)); box('kp', (.004, .004, .02), (-.21 + i * .14, -.292, 1.275), 'ceramic', bevel=0)
    for i, m in enumerate(('led_green', 'led_amber', 'red_paint')): lathe('pl', [(0, .014), (.009, .010), (.011, 0)], (-.07 + i * .07, -.259, 1.17), m, rot=(90, 0, 0), seg=12)
    box('hd', (.02, .035, .16), (.28, -.275, .62), 'chrome', bevel=.006, seg=2)
    quad('pt', .2, .05, (0, -.2595, 1.61), 'pr_plate')
    tube('cond', [(.2, .1, 1.78), (.2, .1, 2.4), (.2, .1, 3.2)], .025, 'steel', seg=10)
    o = box('c', (.8, .56, 1.8), (0, 0, .9), 'oak', kind='col', uv=False, smooth=None); o['col'] = 1


def test_desk():
    """Wire chief's desk: sloping test panel, lamps, jacks, and an old linen notebook."""
    model('metal_office_desk', (0, 0, 0), 0, .85)
    box('tp', (1.1, .26, .4), (0, .22, .87), 'enamel_green', bevel=.01, seg=2)
    box('tf', (1.04, .008, .33), (0, .086, .88), 'bakelite', bevel=.003)
    for j in range(3):
        for i in range(18):
            lathe('tj', [(.004, .003), (.0085, .003), (.0085, 0)], (-.45 + i * .038, .082, .78 + j * .045), 'brass', rot=(90, 0, 0), seg=8, uv=False)
    meter(.38, .92, .07, .083); 
    for i in range(8): lathe('tl', [(0, .008), (.006, .006), (.008, 0)], (-.45 + i * .05, .082, .97), 'led_amber' if i == 2 else 'ceramic', rot=(90, 0, 0), seg=8)
    model('binder_notebook', (-.35, -.18, .672), 12, 1, only=['closed']); model('stationery_supplies', (.5, -.05, .672), 40)


def desk_phone(body='plastic_ivory'):
    """A 2500-type set."""
    prism('pb', [(-.1, 0), (.11, 0), (.11, .03), (.03, .085), (-.055, .105), (-.1, .10)], .20, body, loc=(-.0, .0, 0), rot=(0, 0, 90), bevel=.012, smooth=50)
    quad('kp', .085, .085, (-.10, .045, .068), 'pr_keypad', rot=(36, 0, 0))
    for y in (-.0,): pass
    tube('hs', [(-.20, -.055, .135), (-.17, -.055, .152), (-.10, -.055, .158), (-.03, -.055, .152), (0, -.055, .135)], .016, body, seg=10)
    for x in (-.20, 0.0): lathe('he', [(0, -.03), (.026, -.03), (.031, -.012), (.022, .012), (0, .016)], (x, -.055, .128), body, seg=18)
    tube('cd', [(0, -.055, .11), (.03, -.09, .03)] + [(.05 + i * .012, -.10 + (i % 2) * .012, .008 + (i % 3) * .003) for i in range(16)] + [(.12, .05, .01), (.04, .06, .02)], .0032, body, seg=5, res=3)


# ------------------------------------------------------------------ house

def door_leaf(w, h, m, glass=False, knob='brass', side=1, panels=0, bar=False):
    """Leaf hinged at x = 0, spanning +x, centred on y = 0."""
    if glass:
        gw, gh, gz = .32, .62, h - .62
        box('l', (w, .044, gz - gh / 2), (w / 2, 0, (gz - gh / 2) / 2), m, bevel=.002); box('l', (w, .044, h - gz - gh / 2), (w / 2, 0, (h + gz + gh / 2) / 2), m, bevel=.002)
        for x0, x1 in ((0, w / 2 - gw / 2), (w / 2 + gw / 2, w)): box('l', (x1 - x0, .044, gh), ((x0 + x1) / 2, 0, gz), m, bevel=.002)
        box('gl', (gw, .006, gh), (w / 2, 0, gz), 'glass_wire', bevel=0)
        for y in (-.024, .024):
            for dx in (-gw / 2, gw / 2): box('gb', (.022, .008, gh + .04), (w / 2 + dx, y, gz), m, bevel=.003)
            for dz in (-gh / 2, gh / 2): box('gb', (gw + .04, .008, .022), (w / 2, y, gz + dz), m, bevel=.003)
        for i in range(1, 8): cyl('w', .0008, gh, (w / 2 - gw / 2 + i * gw / 8, 0, gz), 'steel', seg=4, bevel=0)
        for i in range(1, 15): cyl('w', .0008, gw, (w / 2, 0, gz - gh / 2 + i * gh / 15), 'steel', seg=4, bevel=0, rot=(0, 90, 0))
    else: box('l', (w, .042, h), (w / 2, 0, h / 2), m, bevel=.003)
    if panels:
        for y in (-.0225, .0225):
            for x in (w * .28, w * .72):
                for z, ph in ((h * .27, h * .36), (h * .72, h * .38)): box('pn', (w * .32, .008, ph), (x, y, z), m, bevel=.006)
    for y, s in ((-.03, -1), (.03, 1)):
        lathe('ks', [(0, .004), (.03, .004), (.032, 0)], (w - .07, y * .75, .98), knob, rot=(90 * -s, 0, 0), seg=18)
        lathe('kb', [(.012, 0), (.012, .022), (.026, .034), (.029, .05), (.022, .062), (0, .066)], (w - .07, y * .75, .98), knob, rot=(90 * -s, 0, 0), seg=18)
        box('kp', (w - .1, .002, .2), (w / 2, s * .0225, .13), 'steel_worn', bevel=0) if m.startswith('door_') and not panels else None
    for z in (.2, h / 2, h - .2): cyl('hg', .009, .09, (0, -.024, z), 'steel', seg=8)
    if bar:
        box('pb', (w - .12, .03, .035), (w / 2, .065, 1.0), 'steel', bevel=.008, seg=2)
        for x in (.09, w - .09): box('pe', (.07, .07, .09), (x, .045, 1.0), 'steel', bevel=.008)


def door_frame(w, h, depth, m='trim_green', sides=(None, None)):
    """Casing around an opening whose clear width starts at x = 0; wall is `depth` thick, centred on y = 0."""
    for x in (-.02, w + .02): box('fj', (.04, depth + .03, h + .04), (x, 0, h / 2 + .02), m, bevel=.004)
    box('fh', (w + .08, depth + .03, .04), (w / 2, 0, h + .02), m, bevel=.004)
    for y, zn in zip((-depth / 2 - .012, depth / 2 + .012), sides):  # each face is lit by the room it faces
        for x in (-.05, w + .05): box('ca', (.07, .02, h + .09), (x, y, h / 2 + .045), m, bevel=.004, zone=zn)
        box('ca', (w + .17, .02, .07), (w / 2, y, h + .07), m, bevel=.004, zone=zn)
    box('th', (w, depth + .04, .012), (w / 2, 0, .006), 'steel_worn', bevel=.003)


def window(w, h, z, depth=.3, blinds=0., bars=2, m='white_paint', curtain=False):
    """Steel-sash window centred on x = 0; inside faces +y."""
    for s in (-1, 1): box('wj', (.05, depth, h), (s * (w / 2 - .025), 0, z + h / 2), m, bevel=.004)
    box('wh', (w, depth, .05), (0, 0, z + h - .025), m, bevel=.004)
    box('ws', (w + .16, depth + .12, .045), (0, .07, z), m, bevel=.008, seg=2)
    box('so', (w + .1, .14, .06), (0, -depth / 2 - .05, z - .02), 'ceil_paint', bevel=.008)
    for i in range(1, bars + 1): box('wm', (.028, .035, h), (-w / 2 + i * w / (bars + 1), -.04, z + h / 2), m, bevel=.003)
    box('wt', (w, .035, .03), (0, -.04, z + h * .66), m, bevel=.003)
    box('wg', (w - .06, .005, h - .06), (0, -.04, z + h / 2), 'glass', bevel=0, uv=False)
    # wind-packed snow in the corner of the sash
    grid('sn', w - .1, .1, 14, 3, lambda u, v: (0, 0, .02 + .05 * (1 - u) ** 3 * (1 - v) + .012 * math.sin(u * 9)), 'snow', loc=(0, -.09, z + .02))
    if blinds:
        n = int(h * blinds / .032)
        for i in range(n): box('sl', (w - .12, .026, .0016), (0, .06, z + h - .07 - i * .032), 'plastic_ivory', bevel=0, rot=(28, 0, 0))
        box('br', (w - .1, .04, .035), (0, .06, z + h - .045), 'plastic_ivory', bevel=.004); box('bb', (w - .12, .028, .014), (0, .06, z + h - .075 - n * .032), 'plastic_ivory', bevel=.004)
        for x in (-w * .32, w * .32): cyl('st', .0012, n * .032, (x, .06, z + h - .06 - n * .016), 'plastic_ivory', seg=4, bevel=0)
    if curtain:
        tube('rod', [(-w / 2 - .25, .2, z + h + .1), (w / 2 + .25, .2, z + h + .1)], .011, 'iron_black', seg=8, smoothpath=False)
        for s in (-1, 1):
            cw = .42; H = h + .35
            o = grid('cu', cw, H, 40, 8, lambda u, v, s=s: (0, 0, .035 * math.sin(u * 34) * (.6 + .4 * v) + .012 * math.sin(u * 13 + v * 3)), 'curtain', loc=(s * (w / 2 + .03), .2, z + h + .1 - H / 2), rot=(90, 0, 0))


def cabinet_front(x0, x1, z0, z1, y, m, n=1, drawer=False, knob='steel'):
    w = (x1 - x0) / n
    for i in range(n):
        cx = x0 + (i + .5) * w
        box('cf', (w - .008, .02, z1 - z0 - .008), (cx, y, (z0 + z1) / 2), m, bevel=.004)
        if not drawer: box('cp', (w - .11, .008, z1 - z0 - .12), (cx, y - .009, (z0 + z1) / 2), m, bevel=.007)
        if drawer: tube('ch', [(cx - .05, y - .01, (z0 + z1) / 2), (cx - .045, y - .035, (z0 + z1) / 2), (cx + .045, y - .035, (z0 + z1) / 2), (cx + .05, y - .01, (z0 + z1) / 2)], .005, knob, seg=6, smoothpath=False)
        else:
            sx = cx + (w / 2 - .045) * (1 if i % 2 == 0 else -1); zz = z1 - .12 if z0 < 1 else z0 + .12
            tube('ch', [(sx, y - .01, zz - .05), (sx, y - .035, zz - .045), (sx, y - .035, zz + .045), (sx, y - .01, zz + .05)], .005, knob, seg=6, smoothpath=False)


def kitchen(L=2.9):
    """Base and wall cabinets along x; back to the wall at y = 0, sink in the middle."""
    d = .6
    box('ck', (L, d - .07, .1), (L / 2, -d / 2 + .035, .05), 'plastic_black', bevel=0)
    box('cb', (L, d - .03, .76), (L / 2, -d / 2 + .015, .48), 'trim_green', bevel=.002)
    sx0, sx1, sy0, sy1 = L / 2 - .30, L / 2 + .30, -.50, -.12
    for a, b in (((0, -d - .02), (sx0, 0)), ((sx1, -d - .02), (L, 0)), ((sx0, -d - .02), (sx1, sy0)), ((sx0, sy1), (sx1, 0))):
        bbox('ct', (a[0], a[1], .86), (b[0], b[1], .90), 'laminate', bevel=.002)
    box('ctl', (L, .012, .042), (L / 2, -d - .024, .88), 'steel', bevel=.003); bbox('bs', (0, -.014, .90), (L, 0, 1.0), 'laminate', bevel=.003)
    # sink bowl
    for a, b in (((sx0, sy0, .70), (sx1, sy1, .712)), ((sx0, sy0, .70), (sx0 + .012, sy1, .905)), ((sx1 - .012, sy0, .70), (sx1, sy1, .905)), ((sx0, sy0, .70), (sx1, sy0 + .012, .905)), ((sx0, sy1 - .012, .70), (sx1, sy1, .905))): bbox('sk', a, b, 'steel', bevel=.004)
    for a, b in (((sx0 - .025, sy0 - .025), (sx1 + .025, sy0 + .004)), ((sx0 - .025, sy1 - .004), (sx1 + .025, sy1 + .05)), ((sx0 - .025, sy0), (sx0 + .004, sy1)), ((sx1 - .004, sy0), (sx1 + .025, sy1))): bbox('sr', (*a, .899), (*b, .906), 'steel', bevel=.003)
    lathe('dr', [(0, .001), (.02, .001), (.028, .004), (.032, .002)], (L / 2, (sy0 + sy1) / 2, .712), 'chrome', seg=16)
    lathe('fb', [(0, .03), (.02, .03), (.026, .02), (.028, 0)], (L / 2, sy1 + .03, .905), 'chrome', seg=16)
    tube('fc', [(L / 2, sy1 + .03, .92), (L / 2, sy1 + .03, 1.12), (L / 2, sy1 - .0, 1.20), (L / 2, sy1 - .09, 1.21), (L / 2, sy1 - .15, 1.15), (L / 2, sy1 - .155, 1.10)], .011, 'chrome', seg=10)
    for s in (-1, 1):
        cyl('hv', .012, .035, (L / 2 + s * .09, sy1 + .03, .922), 'chrome', seg=12); box('hl', (.012, .055, .01), (L / 2 + s * .09, sy1 + .005, .944), 'chrome', bevel=.004)
    cabinet_front(.02, sx0 - .02, .12, .66, -d + .005, 'trim_green', 2); cabinet_front(.02, sx0 - .02, .68, .845, -d + .005, 'trim_green', 2, True)
    cabinet_front(sx0 - .01, sx1 + .01, .12, .845, -d + .005, 'trim_green', 2); cabinet_front(sx1 + .02, L - .02, .12, .66, -d + .005, 'trim_green', 2); cabinet_front(sx1 + .02, L - .02, .68, .845, -d + .005, 'trim_green', 2, True)
    o = box('c', (L, d, .9), (L / 2, -d / 2, .45), 'oak', kind='col', uv=False, smooth=None); o['col'] = 1


def upper_cab(L, n=2, h=.7):
    box('uc', (L, .32, h), (L / 2, -.16, h / 2), 'trim_green', bevel=.003); cabinet_front(.01, L - .01, .01, h - .01, -.33, 'trim_green', n)


def fridge():
    w, d, h = .72, .68, 1.66
    box('fb', (w, d, h - .05), (0, 0, h / 2 + .03), 'enamel_white', bevel=.03, seg=4); box('fk', (w - .06, d - .08, .07), (0, .02, .035), 'plastic_black')
    box('fd', (w, .055, 1.08), (0, -d / 2 - .02, .62), 'enamel_white', bevel=.024, seg=4); box('ff', (w, .055, .44), (0, -d / 2 - .02, 1.40), 'enamel_white', bevel=.024, seg=4)
    box('gs', (w - .03, .02, 1.52), (0, -d / 2 + .004, .88), 'rubber', bevel=0)
    for z0, z1 in ((.78, 1.12), (1.22, 1.40)): tube('fh', [(-w / 2 + .06, -d / 2 - .045, z0), (-w / 2 + .06, -d / 2 - .085, z0 + .03), (-w / 2 + .06, -d / 2 - .085, z1 - .03), (-w / 2 + .06, -d / 2 - .045, z1)], .011, 'chrome', seg=8)
    quad('cal', .22, .30, (.12, -d / 2 - .0485, .92), 'pr_calendar'); quad('nt', .11, .11, (.02, -d / 2 - .0485, 1.42), 'pr_note', rot=(90, 4, 0))
    for x, z in ((.12, 1.06), (.02, 1.47), (.22, 1.45), (-.1, 1.38)): cyl('mg', .012, .006, (x, -d / 2 - .05, z), R.choice(('red_paint', 'yellow_paint', 'ceramic_blue')), seg=12, rot=(90, 0, 0))
    o = box('c', (w, d + .06, h), (0, -.02, h / 2), 'oak', kind='col', uv=False, smooth=None); o['col'] = 1


def oil_heater():
    for i in range(9):
        x = -.24 + i * .06
        prism('fin', [(-.075, .10), (.075, .10), (.08, .14), (.08, .56), (.05, .61), (-.05, .61), (-.08, .56), (-.08, .14)], .03, 'enamel_white', loc=(x - .015, 0, 0), rot=(0, 0, 90), bevel=.012, smooth=60) if False else box('fin', (.032, .15, .5), (x, 0, .36), 'enamel_white', bevel=.014, seg=3)
    box('ctl', (.10, .14, .46), (.33, 0, .35), 'plastic_grey', bevel=.014, seg=2)
    cyl('kn', .024, .018, (.385, 0, .48), 'plastic_black', seg=16, rot=(0, 90, 0)); lathe('lt', [(0, .004), (.005, .002), (.006, 0)], (.381, .03, .42), 'led_amber', rot=(0, 90, 0), seg=8)
    for x in (-.2, .26):
        box('ft', (.03, .26, .03), (x, 0, .07), 'plastic_black', bevel=.006)
        for y in (-.11, .11): lathe('wh', [(0, .009), (.025, .009), (.028, 0), (.025, -.009), (0, -.009)], (x, y, .028), 'plastic_black', rot=(0, 90, 0), seg=12)
    tube('crd', [(.36, .05, .16), (.42, .16, .02), (.55, .3, .008), (.7, .34, .008)], .004, 'plastic_black', seg=6)


def baseboard(L):
    box('bb', (L, .06, .17), (L / 2, -.03, .115), 'white_paint', bevel=.008); box('bt', (L, .07, .012), (L / 2, -.035, .205), 'white_paint', bevel=.004, rot=(-14, 0, 0))
    for i in range(int(L / .012 / 3)): box('bf', (.002, .045, .05), (.02 + i * .036, -.035, .165), 'steel', bevel=0, uv=False)


def wall_plate(kind='switch'):
    box('wp', (.075, .006, .118), (0, -.003, 0), 'plastic_ivory', bevel=.002)
    if kind == 'switch': box('ws', (.010, .018, .022), (0, -.010, .004), 'plastic_ivory', bevel=.002, rot=(-18, 0, 0))
    elif kind == 'outlet':
        for z in (-.026, .026):
            box('oo', (.034, .003, .034), (0, -.0065, z), 'plastic_ivory', bevel=.003)
            for x in (-.007, .007): box('os', (.0025, .002, .009), (x, -.008, z + .003), 'plastic_black', bevel=0)
    for z in ((-.042, .042) if kind == 'switch' else (0,)): screw(0, -.006, z, .003)


def fixture(m, L=1.22, w=.3):
    """Surface fluorescent with a wire guard, hanging side down; ceiling at z = 0."""
    prism('fx', [(-w / 2, 0), (w / 2, 0), (w / 2 - .02, -.05), (.05, -.085), (-.05, -.085), (-w / 2 + .02, -.05)], L, 'enamel_white', loc=(0, -L / 2, 0), bevel=.003)
    for s in (-1, 1):
        cyl('tb', .013, L - .06, (s * .08, 0, -.092), m, seg=12, rot=(90, 0, 0), bevel=.002)
        for y in (-L / 2 + .02, L / 2 - .02): box('tc', (.03, .025, .045), (s * .08, y, -.078), 'plastic_white', bevel=.003)


def drop_light(m, L=.7):
    cyl('dc', .045, .02, (0, 0, -.01), 'enamel_white', seg=16); tube('dw', [(0, 0, 0), (.004, 0, -L / 2), (0, 0, -L)], .004, 'wire_black', seg=6)
    lathe('ds', [(.02, .10), (.035, .09), (.05, .06), (.17, 0), (.165, 0), (.045, .055), (.02, .085)], (0, 0, -L - .1), 'enamel_green', seg=28); lathe('db', [(0, 0), (.022, .012), (.03, .035), (.015, .07)], (0, 0, -L - .1), m, seg=14)


def floor_lamp():
    lathe('lb', [(0, .03), (.05, .03), (.13, .015), (.14, 0)], (0, 0, 0), 'iron_black'); cyl('lp', .011, 1.4, (0, 0, .72), 'brass', seg=12)
    lathe('ls', [(.12, 1.66), (.21, 1.34), (.208, 1.34), (.118, 1.658)], (0, 0, 0), 'shade_lamp', seg=32); lathe('lbu', [(0, 1.56), (.025, 1.54), (.032, 1.50), (.014, 1.44)], (0, 0, 0), 'bulb_lamp', seg=14)
    for a in range(3): tube('sp', [(0, 0, 1.44), (.2 * math.cos(a * 2.1), .2 * math.sin(a * 2.1), 1.36)], .0018, 'brass', seg=4, smoothpath=False)
    tube('pc', [(.02, 0, 1.44), (.03, .01, 1.30)], .0012, 'brass', seg=4); lathe('pk', [(0, .012), (.004, .008), (.005, 0), (0, -.002)], (.03, .01, 1.29), 'brass', seg=8)


def bedside_lamp(g='bed'):
    lathe('bb', [(0, .012), (.05, .012), (.06, 0)], (0, 0, 0), 'ceramic_blue'); lathe('bc', [(.02, .01), (.05, .05), (.045, .11), (.016, .16), (.012, .19)], (0, 0, 0), 'ceramic_blue', seg=22)
    lathe('bs', [(.07, .34), (.12, .19), (.118, .19), (.068, .338)], (0, 0, 0), 'shade_' + g, seg=28); lathe('bl', [(0, .29), (.02, .28), (.026, .25), (.012, .2)], (0, 0, 0), 'bulb_' + g, seg=12)


def mug(m='ceramic'):
    lathe('mg', [(0, .004), (.034, .004), (.038, .0), (.041, .006), (.0415, .094), (.040, .097), (.0375, .094), (.037, .012), (0, .010)], (0, 0, 0), m, seg=24)
    tube('mh', [(.040, 0, .078), (.066, 0, .076), (.072, 0, .05), (.060, 0, .024), (.039, 0, .02)], .0055, m, seg=8)


def plate(r=.125, m='ceramic'): lathe('pl', [(0, .005), (r * .6, .005), (r * .68, .009), (r, .020), (r * .985, .023), (r * .66, .013), (0, .009)], (0, 0, 0), m, seg=32)
def bowl(m='ceramic_blue'): lathe('bw', [(0, .004), (.035, .004), (.04, 0), (.05, .012), (.078, .055), (.076, .058), (.046, .018), (0, .012)], (0, 0, 0), m, seg=28)


def hub():
    """Sidenote Home base station."""
    lathe('hb', [(0, .052), (.044, .052), (.055, .046), (.058, .036), (.058, .008), (.054, 0), (0, 0)], (0, 0, 0), 'plastic_white', seg=36, smooth=50); lathe('hr', [(.0585, .016), (.0592, .019), (.0585, .022)], (0, 0, 0), 'led_blue', seg=36)
    lathe('hm', [(0, .0525), (.018, .0525), (.018, .0515)], (0, 0, 0), 'fabric' if False else 'plastic_grey', seg=20)
    tube('hc', [(0, .055, .012), (.02, .12, .006), (.09, .15, .004), (.16, .155, .004)], .0024, 'plastic_white', seg=6)


def glasses():
    """Sidenote frames: thick acetate, one temple slightly heavier for the electronics."""
    for s in (-1, 1):
        pts = [(s * (.034 + .025 * math.copysign(abs(math.cos(a)) ** .7, math.cos(a))), 0, .021 * math.copysign(abs(math.sin(a)) ** .75, math.sin(a))) for a in [i * math.pi / 10 for i in range(20)]]
        tube('rm', pts, .0026, 'plastic_black', seg=6, closed=True, res=2)
        tube('tm', [(s * .062, 0, .008), (s * .068, .012, .009), (s * .070, .07, .008), (s * .069, .11, .002), (s * .066, .138, -.014)], .003 if s < 0 else .0042, 'plastic_black', seg=6)
        cyl('ln', .021, .0012, (s * .034, 0, 0), 'glass', seg=20, bevel=0, rot=(90, 0, 0), scale=(1.15, 1, 1))
        tube('np', [(s * .010, .002, .002), (s * .009, .008, -.006), (s * .011, .010, -.012)], .0014, 'glass_wire', seg=5)
    tube('bg', [(-.010, 0, .006), (0, -.002, .009), (.010, 0, .006)], .0026, 'plastic_black', seg=6)


def tablet():
    box('tb', (.25, .17, .008), (0, 0, .004), 'plastic_black', bevel=.003, seg=2); quad('ts', .228, .15, (0, 0, .0085), 'scr_tablet', rot=(0, 0, 0))


def laptop():
    box('lb', (.34, .235, .014), (0, 0, .007), 'plastic_grey', bevel=.004, seg=2)
    for j in range(5):
        for i in range(14): box('k', (.0195, .0165, .003), (-.145 + i * .0223, .075 - j * .0195, .0155), 'plastic_black', bevel=.001, uv=False)
    box('tp', (.10, .06, .001), (0, -.07, .0145), 'plastic_black', bevel=0)
    with capture() as c: box('ll', (.34, .008, .225), (0, 0, .1125), 'plastic_grey', bevel=.004, seg=2); quad('ls', .315, .198, (0, -.0046, .114), 'scr_laptop')
    for o in c.objs: o.matrix_basis = Matrix.Translation((0, .118, .012)) @ Matrix.Rotation(math.radians(-16), 4, 'X') @ o.matrix_basis


def butt_set():
    """Lineman's handset."""
    prism('bs', [(-.022, -.11), (.022, -.11), (.030, -.07), (.020, -.03), (.020, .03), (.030, .07), (.024, .115), (-.024, .115), (-.030, .07), (-.020, .03), (-.020, -.03), (-.030, -.07)], .045, 'yellow_paint', loc=(0, -.022, 0), bevel=.008, smooth=55)
    quad('kp', .036, .05, (0, -.0228, .012), 'pr_keypad'); tube('clp', [(0, 0, .115), (0, .02, .14), (.02, .02, .145), (.02, .0, .12)], .004, 'steel', seg=6)
    for s, m in ((-1, 'wire_red'), (1, 'wire_black')):
        tube('ld', [(s * .008, .0, -.11), (s * .02, .02, -.2), (s * .05, .05, -.3), (s * .04, .03, -.38)], .0025, m, seg=5); box('gc', (.008, .012, .045), (s * .04, .03, -.40), 'copper', bevel=.002)


def tape_machine():
    """Recorded-announcement set: open reel on a sloped deck."""
    prism('ta', [(-.2, 0), (.2, 0), (.2, .22), (-.2, .10)], .46, 'enamel_grey', loc=(.23, -.0, 0), rot=(0, 0, 90), bevel=.008)
    a = math.degrees(math.atan2(.12, .4))
    M = Matrix.Translation((0, 0, .162)) @ Matrix.Rotation(math.radians(a), 4, 'X')
    with capture() as c:
        for x in (-.11, .11):
            cyl('rf', .085, .003, (x, .05, .022), 'plastic_grey', seg=32, bevel=0); cyl('rt', .062 if x < 0 else .045, .008, (x, .05, .015), 'fiber', seg=32, bevel=0); cyl('rh', .02, .012, (x, .05, .022), 'steel', seg=16)
        box('hd', (.1, .05, .03), (0, -.07, .015), 'steel', bevel=.004); quad('lab', .12, .03, (0, -.115, .003), 'pr_plate', rot=(0, 0, 0))
        for i, m in enumerate(('red_paint', 'plastic_ivory', 'plastic_ivory', 'plastic_ivory')): box('bt', (.028, .022, .016), (-.06 + i * .04, -.155, .008), m, bevel=.004)
        tube('tp', [(-.05, .02, .014), (-.045, -.06, .014), (0, -.098, .014), (.045, -.06, .014), (.07, .02, .014)], .0014, 'fiber', seg=4)
    bpy.context.view_layer.update()
    for o in c.objs: o.matrix_basis = M @ o.matrix_basis


# ------------------------------------------------------------------ outdoors

def pickup(livery='farm'):
    """Full-size 1990s pickup, nose toward -y. Body is lofted from cross-sections so the panels have real curvature."""
    paint = 'truck_paint' if livery == 'farm' else 'cruiser_paint'
    L, W = 5.4, 1.98
    def loft(name, secs, m, **k):
        bm = bmesh.new(); rings = [[bm.verts.new(p) for p in s] for s in secs]; n = len(secs[0])
        for a, b in zip(rings, rings[1:]):
            for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return _finish_pub(bm, name, m, **k)
    def sec(y, w, zb, zt, crown=.03, tuck=.05):
        hw = w / 2
        return [(-hw + tuck, y, zb), (-hw, y, zb + .12), (-hw, y, zt - .16), (-hw + .03, y, zt - .05), (-hw + .12, y, zt), (0, y, zt + crown), (hw - .12, y, zt), (hw - .03, y, zt - .05), (hw, y, zt - .16), (hw, y, zb + .12), (hw - tuck, y, zb)]
    # hood and front clip
    loft('hood', [sec(-2.62, 1.80, .52, .98), sec(-2.55, 1.90, .46, 1.04), sec(-2.2, W, .45, 1.09), sec(-1.6, W, .45, 1.13), sec(-1.25, W, .45, 1.16)], paint, smooth=40)
    loft('cab', [sec(-1.26, W, .42, 1.16, .02), sec(-.6, W, .42, 1.17, .02), sec(.35, W, .42, 1.17, .02)], paint, smooth=40)
    # greenhouse
    def gh(y, w, z): hw = w / 2; return [(-hw, y, 1.14), (-hw + .02 + (z - 1.14) * .16, y, z - .06), (-hw + .10 + (z - 1.14) * .16, y, z), (0, y, z + .025), (hw - .10 - (z - 1.14) * .16, y, z), (hw - .02 - (z - 1.14) * .16, y, z - .06), (hw, y, 1.14)]
    loft('roof', [gh(-1.20, 1.86, 1.17), gh(-.62, 1.86, 1.78), gh(-.35, 1.86, 1.83), gh(.12, 1.86, 1.82), gh(.30, 1.86, 1.74)], paint, smooth=40)
    # glass set a hair proud of the greenhouse
    def pane(pts, m='glass_dark'):
        bm = bmesh.new(); bm.faces.new([bm.verts.new(p) for p in pts]); r = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return _finish_pub(bm, 'gls', m, smooth=None)
    pane([(-.76, -1.165, 1.22), (.76, -1.165, 1.22), (.66, -.655, 1.765), (-.66, -.655, 1.765)]); pane([(-.70, .305, 1.24), (.70, .305, 1.24), (.62, .305, 1.68), (-.62, .305, 1.68)])
    for s in (-1, 1):
        pane([(s * .925, -.98, 1.22), (s * .845, -.56, 1.70), (s * .845, .16, 1.72), (s * .925, .24, 1.22)])
        box('dl', (.006, .012, .66), (s * .992, -1.02, .82), 'plastic_black', bevel=0); box('dl', (.006, .012, .66), (s * .992, .26, .82), 'plastic_black', bevel=0)
        box('dh', (.022, .15, .03), (s * 1.0, .12, 1.02), 'plastic_black', bevel=.008); box('ml', (.02, 1.32, .05), (s * .995, -.38, .74), 'plastic_black', bevel=.006)
        box('ms', (.2, .06, .04), (s * 1.06, -.93, 1.22), 'plastic_black', bevel=.01); box('mr', (.09, .10, .2), (s * 1.17, -.93, 1.28), 'plastic_black', bevel=.02, seg=2)
        # arches and wheels
        for y in (-1.92, 1.72):
            tube('ar', [(s * .985, y - .50, .52), (s * 1.0, y - .42, .80), (s * 1.0, y - .2, .95), (s * 1.0, y, .985), (s * 1.0, y + .2, .95), (s * 1.0, y + .42, .80), (s * .985, y + .50, .52)], .022, paint, seg=8)
            cyl('wl', .47, .03, (s * .975, y, .52), 'plastic_black', seg=28, rot=(0, 90, 0), bevel=0)
            lathe('ty', [(.22, .11), (.33, .125), (.375, .10), (.385, .06), (.385, -.06), (.375, -.10), (.33, -.125), (.22, -.11)], (s * .90, y, .385), 'rubber', seg=36, rot=(0, 90, 0))
            for i in range(30):
                a = i * 2 * math.pi / 30; box('td', (.20, .035, .012), (s * .90, y + math.cos(a) * .386, .385 + math.sin(a) * .386), 'rubber', bevel=0, rot=(-math.degrees(a) + 90 if False else math.degrees(a) - 90, 0, 0), uv=False)
            lathe('rm', [(0, .055), (.05, .055), (.06, .03), (.15, .02), (.19, .06), (.225, .10), (.225, -.1)], (s * .90, y, .385), 'steel' if livery == 'farm' else 'plastic_black', seg=28, rot=(0, 90 * s, 0))
            for i in range(6): a = i * math.pi / 3; cyl('lg', .009, .02, (s * .955, y + math.cos(a) * .085, .385 + math.sin(a) * .085), 'chrome', seg=6, bevel=0, rot=(0, 90, 0))
        # bed side
        loft('bs', [[(s * .99, y, .46), (s * .99, y, 1.10), (s * .975, y, 1.17), (s * .90, y, 1.17), (s * .90, y, .60), (s * .93, y, .46)] for y in (.42, 1.2, 2.0, 2.66)], paint, smooth=40)
        box('hl', (.42, .05, .17), (s * .68, -2.60, .87), 'head_glow', bevel=.02, seg=2); box('tl', (.05, .06, .34), (s * .93, 2.66, .92), 'tail_glow', bevel=.012)
        box('tw', (.14, .05, .09), (s * .83, -2.61, .73), 'yellow_paint', bevel=.01)
    box('bf', (1.8, 2.24, .04), (0, 1.54, .66), 'steel_worn', bevel=0); box('bh', (1.8, .05, .54), (0, .44, .90), paint, bevel=.01); box('tg', (1.78, .05, .54), (0, 2.65, .90), paint, bevel=.012)
    for i in range(8): box('br', (.05, 2.2, .018), (-.7 + i * .2, 1.54, .685), 'steel_worn', bevel=.004)
    box('gr', (.92, .04, .23), (0, -2.625, .86), 'plastic_black', bevel=.01); 
    for z in (.80, .86, .92): box('gb', (.9, .03, .012), (0, -2.65, z), 'chrome', bevel=.004)
    box('bp', (1.92, .16, .2), (0, -2.70, .56), 'chrome', bevel=.03, seg=2); box('bpr', (1.86, .14, .16), (0, 2.78, .56), 'chrome', bevel=.025, seg=2); quad('pl', .30, .15, (0, 2.853, .57), 'pr_plate', rot=(90, 0, 180))
    box('ch', (.9, 4.6, .16), (0, 0, .42), 'plastic_black', bevel=.01)
    for s in (-1, 1): tube('wp', [(s * .1 - .3, -1.24, 1.19), (s * .1 + .25, -1.16, 1.24)], .008, 'plastic_black', seg=5, smoothpath=False)
    # snow it has been driving through
    grid('sn1', 1.7, 1.2, 18, 12, lambda u, v: (0, 0, .03 * math.sin(math.pi * u) * math.sin(math.pi * v) + .008 * math.sin(u * 19) * math.sin(v * 13)), 'snow', loc=(0, -.12, 1.835))
    grid('sn2', 1.7, 2.1, 20, 22, lambda u, v: (0, 0, .07 + .10 * v + .02 * math.sin(u * 11 + v * 7)), 'snow', loc=(0, 1.54, .69))
    if livery != 'farm':
        box('lbb', (1.3, .28, .05), (0, -.2, 1.89), 'plastic_black', bevel=.01)
        for i in range(8): box('lbl', (.14, .24, .09), (-.56 + i * .16, -.2, 1.95), ('bar_red' if i < 4 else 'bar_blue'), bevel=.018, seg=2)
        for s in (-1, 1): quad('shf', 1.0, .30, (s * 1.0025, -.36, .96), 'pr_sheriff', rot=(90, 0, 90 * s))
        box('push', (.9, .05, .5), (0, -2.84, .74), 'plastic_black', bevel=.02)
    else:
        tube('chain', [(-.6, 1.0, .8), (-.3, 1.3, .82), (0, 1.1, .81), (.2, 1.5, .83), (.5, 1.4, .81)], .014, 'steel_rust', seg=6); box('tb', (1.76, .42, .34), (0, .72, 1.05), 'steel', bevel=.02, seg=2)
    o = box('c', (2.1, 5.6, 1.8), (0, 0, .9), 'oak', kind='col', uv=False, smooth=None); o['col'] = 1


from lib import _finish as _finish_pub


def bare_tree(seed=0, h=9., m='bark'):
    r = R.Random(seed)
    def limb(p, d, L, rad, depth):
        pts = [p]; q = V(p); dd = V(d).normalized()
        for i in range(4):
            dd = (dd + V((r.gauss(0, .16), r.gauss(0, .16), r.gauss(.03, .08)))).normalized(); q = q + dd * L / 4; pts.append(tuple(q))
        tube('lb', pts, lambda t: rad * (1 - .55 * t), m, seg=max(3, 8 - depth * 2), res=2, uv=depth < 2)
        if depth >= 4: return
        for i in range(r.choice((2, 3, 3)) if depth else 5):
            k = r.randint(2, 4); a = r.uniform(0, 6.28); sp = r.uniform(.45, .95)
            nd = (dd + V((math.cos(a) * sp, math.sin(a) * sp, r.uniform(-.05, .35)))).normalized()
            limb(pts[k], nd, L * r.uniform(.5, .72), rad * (.62 if k > 3 else .5), depth + 1)
    limb((0, 0, -.1), (r.gauss(0, .05), r.gauss(0, .05), 1), h * .42, h * .022, 0)
