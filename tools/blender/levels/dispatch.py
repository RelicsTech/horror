"""Merrill County 9-1-1: two consoles in a basement room, one in the morning."""
from lib import *
from props import *
import math, random as R
H = 2.62
ZONES = dict(room=dict(groups=['dceil', 'dtask', 'dmon'], res=1024, spp=96, sees=[], box=[(-9, -9, -2, 9, 9, 5)]))
MARKERS = dict(seat=(0, -.05, 0, 0), jess=(2.32, .02, 0, 16), door=(-2.6, -2.6, 0, 0))
PROBES = [(x, y, z) for x in (-2.4, -.8, .5, 1.7, 2.6, 3.6) for y in (-2.2, -.6, .4) for z in (.5, 1.2, 1.8)]


def monitor(p, r, scr, w=.52, h=.31, stand=True):
    with capture() as c:
        box('mb', (w + .03, .028, h + .035), (0, .018, 0), 'plastic_black', bevel=.006, seg=2); quad('ms', w, h, (0, .0025, .002), scr); box('mk', (w * .6, .05, h * .6), (0, .05, 0), 'plastic_black', bevel=.012)
        box('led', (.012, .002, .004), (w * .42, .003, -h / 2 - .008), 'led_green', bevel=0)
        if stand: box('st', (.05, .03, .26), (0, .075, -.15), 'plastic_black', bevel=.006); box('sf', (.24, .18, .012), (0, .06, -h / 2 - .115 - (p[2] - h / 2 - .115 - .752)), 'plastic_black', bevel=.004)
    group_xf(c.objs, p, r)


def keyboard(p, r):
    with capture() as c:
        box('kb', (.45, .15, .018), (0, 0, .009), 'plastic_black', bevel=.005, seg=2)
        for j in range(5):
            for i in range(15): box('k', (.022, .020, .009), (-.198 + i * .0283, .052 - j * .026, .021), 'plastic_grey', bevel=.002)
    group_xf(c.objs, p, r)


def desk_chair(p, r):
    with capture() as c:
        soft('se', (.52, .50, .10), (0, 0, .47), 'fabric_navy', puff=.35); soft('ba', (.48, .10, .58), (0, -.25, .86), 'fabric_navy', puff=.35, rot=(-6, 0, 0)); cyl('po', .028, .36, (0, 0, .24), 'steel', seg=14)
        for i in range(5):
            a = i * 72; box('lg', (.30, .045, .035), (.15 * math.cos(math.radians(a)), .15 * math.sin(math.radians(a)), .085), 'plastic_black', bevel=.01, rot=(0, 0, a)); cyl('cs', .028, .03, (.29 * math.cos(math.radians(a)), .29 * math.sin(math.radians(a)), .03), 'rubber', seg=12, rot=(90, 0, a))
        for s in (-1, 1): box('ar', (.06, .26, .03), (s * .29, -.02, .68), 'plastic_black', bevel=.012, seg=2); box('ap', (.03, .04, .2), (s * .29, -.06, .57), 'plastic_black', bevel=.004)
    group_xf(c.objs, p, r)


def console(x, first):
    """One position: curved desk, stacked screens, task lamp, the debris of a night shift."""
    top = [(-.95, .42), (.95, .42), (1.02, 1.12), (-1.02, 1.12)]
    Ctx.kind = 'lm'; solid(box('dt', (1.98, .72, .034), (x, .78, .735), 'laminate', bevel=.008, seg=2)); box('de', (1.98, .03, .05), (x, .42, .73), 'plastic_black', bevel=.012, seg=3); Ctx.kind = 'vc'
    for s in (-1, 1): box('dl', (.04, .66, .72), (x + s * .95, .78, .36), 'plastic_grey', bevel=.004)
    box('dm', (1.9, .02, .5), (x, 1.10, .46), 'plastic_grey', bevel=0)
    monitor((x - .32, .82, 1.13), 0, 'scr_cad' if first else 'scr_cad2', .56, .35); monitor((x - .92 + .03, .70, 1.13), 24, 'scr_map' if first else 'scr_cad2', .50, .31); 
    # phone and radio panels lie back on the desk
    for px, sc in ((.62 - .02, 'scr_phone'), (1.02 - .12, 'scr_radio')) if first else ((.55, 'scr_cad2'),):
        with capture() as c: box('pb', (.30, .03, .21), (0, .017, 0), 'plastic_black', bevel=.006, seg=2); quad('ps', .27, .175, (0, .0005, 0), sc); box('pf', (.2, .14, .02), (0, .08, -.10), 'plastic_black', bevel=.004)
        for o in c.objs: o.matrix_basis = Matrix.Rotation(math.radians(-28), 4, 'X') @ o.matrix_basis
        group_xf(c.objs, (x + px, .74, .88), -12 if px < .8 else -24)
    keyboard((x - .28, .56, .752), 0); box('ms', (.06, .10, .028), (x + .08, .55, .766), 'plastic_black', bevel=.012, seg=3); box('mp', (.22, .19, .003), (x + .08, .56, .754), 'rubber', bevel=0)
    # gooseneck lamp
    tube('gn', [(x + .30, 1.02, .75), (x + .30, 1.02, 1.05), (x + .27, .92, 1.24), (x + .20, .78, 1.22)], .009, 'iron_black', seg=8); lathe('gs', [(.012, .05), (.045, .03), (.055, -.01), (.05, -.012), (.03, .02)], (x + .19, .76, 1.19), 'trim_green', seg=20); lathe('gb', [(0, 0), (.02, .008), (.022, .024), (0, .034)], (x + .19, .76, 1.175), 'disp_task', seg=12)
    light('dtask', 'SPOT', (x + .19, .74, 1.158), 22, (1, .80, .56), .02, rot=(-10, 0, 0), spot=138, blend=1)
    light('dtask', 'POINT', (x - .3, .98, 1.02), 5, (.62, .74, 1), .12)
    light('dmon', 'AREA', (x - .32, .78, 1.13), 7, (.60, .76, 1), .5, rot=(90, 0, 180), size_y=.32); light('dmon', 'AREA', (x - .86, .66, 1.13), 5, (.86, .9, 1), .4, rot=(90, 0, 204), size_y=.3)


def build():
    load_palette(); Ctx.zone = 'room'; Ctx.kind = 'lm'
    for n, a, b, m in (('f', (-3.2, -3.2, -.1), (4.4, 1.9, 0), 'carpet'), ('c', (-3.2, -3.2, H), (4.4, 1.9, H + .1), 'ceil_tile'), ('w', (-3.3, -3.2, 0), (-3.2, 1.9, H), 'wall_office'), ('e', (4.4, -3.2, 0), (4.5, 1.9, H), 'wall_office'), ('n', (-3.2, 1.9, 0), (4.4, 2.0, H), 'acoustic'), ('s', (-3.2, -3.3, 0), (4.4, -3.2, H), 'wall_office')): solid(bbox(n, a, b, m, bevel=0))
    Ctx.kind = 'vc'; r = R.Random(2)
    for i in range(1, 13): bbox('g', (-3.2 + i * .6 - .012, -3.2, H - .006), (-3.2 + i * .6 + .012, 1.9, H), 'white_paint', bevel=0)
    for i in range(1, 9): bbox('g', (-3.2, -3.2 + i * .6 - .012, H - .005), (4.4, -3.2 + i * .6 + .012, H), 'white_paint', bevel=0)
    for x, y in ((-.2, -1.5), (2.8, -1.5)): box('tr', (1.18, .58, .02), (x, y, H - .012), 'disp_ceiling', bevel=0); light('dceil', 'AREA', (x, y, H - .05), 62, (.86, .92, 1), 1.1, size_y=.5)
    for a, b in (((-3.2, 1.88), (4.4, 1.9)), ((-3.2, -3.2), (-3.18, 1.9)), ((4.38, -3.2), (4.4, 1.9))): bbox('sk', (*a, 0), (*b, .1), 'plastic_black', bevel=.003)
    console(0, True); console(2.32, False); desk_chair((2.32, -.02, 0), -16); desk_chair((-1.9, -1.9, 0), 130)
    # wall: county map, clocks for two zones, status board
    quad('mp', 1.5, 1.15, (-.9, 1.893, 1.72), 'pr_map', kind='lm'); [box('mf', (1.58, .03, .035), (-.9, 1.885, 1.72 + s * .59), 'oak', bevel=.004) for s in (-1, 1)]; [box('mf', (.035, .03, 1.2), (-.9 + s * .77, 1.885, 1.72), 'oak', bevel=.004) for s in (-1, 1)]
    model('wall_clock', (1.15, 1.865, 2.05), 180, 1.1, pivot='centre'); box('wb', (1.3, .02, .8), (2.7, 1.885, 1.7), 'white_paint', bevel=.003)
    for i in range(6): box('mk', (r.uniform(.3, .9), .002, .012), (2.45 + r.uniform(-.05, .1), 1.873, 1.98 - i * .1), r.choice(('wire_blue', 'plastic_black', 'red_paint')), bevel=0)
    quad('ps', .42, .58, (3.75, 1.893, 1.62), 'pr_poster')
    # desk clutter
    place(mug, (.36, .60, .752), 40, 'ceramic_blue'); place(mug, (1.75, .55, .752), 200); model('office_notepads', (-.72, .50, .753), 14, .8, only=['yellow_pad']); model('stationery_supplies', (.42, .98, .753), 0, 1, only=['pencilcup'])
    model('potted_plant_04', (-.62, .98, .753), 0, .9); model('binder_notebook', (3.05, .62, .753), 80, .9, only=['closed']); model('plastic_thermos', (2.95, .92, .753), 0, 1); model('potted_plant_04', (3.12, 1.0, .753), 30, .8)
    box('tis', (.23, .12, .08), (1.46, .98, .793), 'ceramic_blue', bevel=.006); model('stationery_supplies', (2.75, .98, .753), 0, 1, only=['pencilcup'])
    # rest of the room, mostly dark behind her
    solid(model('drawer_cabinet', (-2.9, .6, 0), -90, 1.0)); solid(model('metal_office_desk', (-2.4, -2.7, 0), 180, .8)); model('electric_stove', (0, 0, -9), 0, .01) if False else None
    solid(model('Shelf_01', (4.1, -.6, 0), -90, .95)); model('cardboard_box_01', (4.1, -.5, .98), 80, .5); model('book_encyclopedia_set_01', (4.1, -.7, 1.34), 90, .8); model('metal_trash_can', (1.16, .25, 0), 0, .45, only=['metal_trash_can', 'handle'], skip=['rust', 'lid'])
    solid(model('sofa_03', (1.6, -2.7, 0), 0, .8)); place(fridge, (3.9, -2.7, 0), 200) if False else None; model('korean_fire_extinguisher_01', (-3.05, 1.6, 0), 40, .9)
    door_w = box('dw', (.05, .95, 2.05), (-3.18, -1.6, 1.02), 'oak', bevel=.004); [box('df', (.07, .06, 2.1), (-3.17, -1.6 + s * .5, 1.05), 'trim_brown', bevel=.004) for s in (-1, 1)]; cyl('dk', .028, .05, (-3.13, -1.95, 1.0), 'steel', rot=(0, 90, 0), seg=16)
    d_ = dyn([cyl('x', .004, .004, (0, 1.8, 2.5), 'led_green', seg=6)], 'lamp_pilot', (0, 1.8, 2.5))
