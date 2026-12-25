from lib import *
ZONES = dict(room=dict(groups=['day', 'lamp'], sees=[], res=512, box=[(-3, -3, -1, 3, 3, 4)]))
MARKERS = dict(start=(0, -2, 0, 0))
PROBES = [(x, y, z) for x in (-2, 0, 2) for y in (-2, 0, 2) for z in (.4, 1.6)]
def build():
    material('wall', (.62, .60, .50), 1.0); material('floor', (.28, .16, .12), 1.0); material('wood', (.35, .2, .1), .6); material('steel', (.4, .4, .4), .5); material('bulb', (.9, .9, .9))
    Ctx.zone = 'room'; Ctx.kind = 'lm'
    for n, a, b in (('f', (-3, -3, -.1), (3, 3, 0)), ('c', (-3, -3, 3), (3, 3, 3.1)), ('w', (-3.2, -3, 0), (-3, 3, 3)), ('n', (-3, 3, 0), (3, 3.2, 3)), ('s', (-3, -3.2, 0), (3, -3, 3)), ('e1', (3, -3, 0), (3.2, -1, 3)), ('e2', (3, 1, 0), (3.2, 3, 3)), ('e3', (3, -1, 0), (3.2, 1, 1)), ('e4', (3, -1, 2.3), (3.2, 1, 3))):
        o = bbox(n, a, b, 'floor' if n == 'f' else 'wall', bevel=0); o['col'] = 1
    Ctx.kind = 'vc'
    t = box('top', (1.4, .8, .04), (0, 1, .74), 'wood', bevel=.01); t['col'] = 1
    for x in (-.62, .62):
        for y in (.68, 1.32): box('leg', (.05, .05, .72), (x, y, .36), 'wood')
    lathe('mug', [(0, 0), (.04, 0), (.042, .01), (.042, .1), (.038, .1), (.037, .012), (0, .01)], (.2, 1, .76), 'steel')
    tube('cord', [(0, 0, 3), (.01, 0, 2.7), (0, .01, 2.4)], .006, 'steel')
    lathe('shade', [(.02, .12), (.06, .1), (.2, 0), (.195, 0), (.05, .09)], (0, 0, 2.28), 'steel')
    lathe('bulb', [(0, 0), (.03, .02), (.035, .05), (.015, .09)], (0, 0, 2.29), 'bulb')
    light('lamp', 'POINT', (0, 0, 2.26), 60, (1, .82, .6), .05)
    light('day', 'AREA', (3.6, 0, 1.7), 260, (.7, .82, 1), 2, (0, 90, 0), 1.4)
    with capture() as c: box('d', (.9, .05, 2), (.45, 0, 1), 'wood'); cyl('k', .03, .1, (.82, 0, 1), 'steel', rot=(90, 0, 0))
    dyn(c.objs, 'door', (0, 0, 0)).location = (-2.95, -1, 0)
