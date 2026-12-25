"""Procedural modelling, light baking and GLB export on top of Blender-as-a-module.

Conventions
  * Blender space is Z-up. x = east, y = north, metres. The exporter converts to three.js Y-up.
  * Every object carries `zone` and `kind`:
      lm  large static surface, lit by a baked lightmap (uv1)
      vc  detailed static prop, lit per vertex
      dyn named moving part, exported on its own node and lit at runtime from probes
  * Lights belong to a *group*. Each group is baked on its own, and the game mixes groups live,
    which is what lets lamps switch, flicker and fail without any real-time lights.
"""
import bpy, bmesh, math, json, struct, os, random, time
import numpy as np
from mathutils import Vector, Matrix, Euler

V = Vector
MATS = {}
TILE = {}
ALB = {}


def reset_device(s):
    s.cycles.device = 'CPU'
    p = bpy.context.preferences.addons['cycles'].preferences  # an Nvidia card bakes this many times faster
    try:
        p.compute_device_type = 'OPTIX'; p.get_devices()
        for d in p.devices: d.use = d.type == 'OPTIX'
        if any(d.use for d in p.devices) and os.environ.get('BAKE') != 'CPU': s.cycles.device = 'GPU'
    except TypeError: pass


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    reset_device(s)
    s.cycles.max_bounces = 6
    s.cycles.diffuse_bounces = 5
    s.cycles.glossy_bounces = 1
    s.cycles.transmission_bounces = 2
    s.cycles.sample_clamp_indirect = 4
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    MATS.clear()


def reopen(path):
    """Load a level saved by bake.py, with this machine's render settings."""
    bpy.ops.wm.open_mainfile(filepath=path); s = bpy.context.scene; reset_device(s)
    MATS.clear(); MATS.update({m.name: m for m in bpy.data.materials}); TILE.update({m.name: m.get('tile', 1.0) for m in bpy.data.materials}); load_palette(); clear_glass()
    SKY.update(json.loads(s['sky']))


def material(name, albedo=(.5, .5, .5), tile=1.0, emit=None, glass=False):
    """Declare a material. Cycles only needs its average albedo; the game owns the real textures."""
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    if glass:
        b = nt.nodes.new('ShaderNodeBsdfTransparent')
        b.inputs[0].default_value = (.92, .95, .94, 1)
    elif name.startswith('shade_'):  # fabric lets part of the lamp through; straight, because scattering it would be all fireflies
        b = nt.nodes.new('ShaderNodeBsdfTransparent'); b.inputs[0].default_value = (.64, .56, .46, 1)
    else:
        b = nt.nodes.new('ShaderNodeBsdfDiffuse')
        b.inputs[0].default_value = (*albedo, 1)
    nt.links.new(b.outputs[0], out.inputs[0])
    m['tile'] = tile
    MATS[name] = m
    TILE[name] = tile
    ALB[name] = albedo
    return m


def mat(name):
    return MATS[name] if name in MATS else material(name)


CREATED = []


def _alive(o):
    try: return bool(o.name)
    except ReferenceError: return False


class Ctx:
    zone = 'x'
    kind = 'vc'


def _finish(bm, name, m, loc=(0, 0, 0), rot=(0, 0, 0), smooth=35, kind=None, zone=None, scale=None, uv=True, uvscale=None):
    # unique names: Blender's own .001 suffixing is quadratic in the number of same-named objects
    name = f'{name}~{len(CREATED)}'
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    ms = m if isinstance(m, (list, tuple)) else [m]
    for x in ms:
        me.materials.append(mat(x))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o); CREATED.append(o)
    o.location = loc
    o.rotation_euler = Euler([math.radians(a) for a in rot])
    if scale:
        o.scale = scale if hasattr(scale, '__len__') else (scale,) * 3
    o['zone'] = zone or Ctx.zone
    o['kind'] = kind or Ctx.kind
    if smooth is not None:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(smooth))
    if uv:
        boxuv(o, uvscale)
    return o


def boxuv(o, k=None):
    """World-scale box projection in object space, so texel density is uniform everywhere."""
    me = o.data
    uv = me.uv_layers.get('UV0') or me.uv_layers.new(name='UV0')
    n = len(me.loops)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    co = co * np.array(o.scale, np.float32)
    vi = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', vi)
    pn = np.empty(len(me.polygons) * 3, np.float32); me.polygons.foreach_get('normal', pn); pn = np.abs(pn.reshape(-1, 3))
    tot = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', tot)
    mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi)
    tiles = np.array([1.0 / (k or TILE.get(m.name, 1.0)) for m in me.materials] or [1.0], np.float32)
    ax = np.repeat(np.argmax(pn, 1), tot); ts = np.repeat(tiles[np.clip(mi, 0, len(tiles) - 1)], tot)
    p = co[vi]
    u = np.where(ax == 0, p[:, 1], p[:, 0]); w = np.where(ax == 2, p[:, 1], p[:, 2])
    out = np.stack([u * ts, w * ts], 1).astype(np.float32)
    off = (sum(map(ord, o.name)) * 31 % 97) / 97.0
    if o['kind'] != 'lm':
        out += off
    uv.data.foreach_set('uv', out.ravel())


# ---------------------------------------------------------------- primitives

class batch:
    """`with batch():` collects un-beveled boxes, small cylinders and tubes as raw arrays and emits one mesh per material.
    Frames and relay bays have tens of thousands of identical small parts; as objects they would take minutes."""
    cur = None
    def __enter__(s): s.d = {}; batch.cur = s; return s
    def add(s, m, v, f):
        a = s.d.setdefault(m, [[], [], 0]); a[0].append(v); a[1].extend([tuple(i + a[2] for i in q) for q in f]); a[2] += len(v)
    def __exit__(s, *e):
        batch.cur = None
        if e[0]: return
        for m, (vs, fs, n) in s.d.items():
            me = bpy.data.meshes.new('batch'); me.from_pydata(np.concatenate(vs).tolist(), [], fs); me.materials.append(mat(m))
            o = bpy.data.objects.new(f'batch~{len(CREATED)}', me); bpy.context.scene.collection.objects.link(o); CREATED.append(o)
            o['zone'] = Ctx.zone; o['kind'] = Ctx.kind
            me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(40)); boxuv(o)


_BOXV = np.array([(x, y, z) for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)], np.float32)
_BOXF = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]


def _rot(v, rot):
    return v if not any(rot) else v @ np.array(Euler([math.radians(a) for a in rot]).to_matrix(), np.float32).T


def box(name, size, loc, m, bevel=.004, rot=(0, 0, 0), seg=1, **k):
    """Beveled box. `loc` is the centre."""
    if batch.cur and k.get('kind') != 'col':
        if bevel <= 0 or min(size) < .012: return batch.cur.add(m, _rot(_BOXV * np.array(size, np.float32), rot) + np.array(loc, np.float32), _BOXF)
        b = min(bevel, min(size) * .3); v = []; h = np.array(size, np.float32) / 2
        # chamfered box: 24 corners
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    for ax in range(3):
                        p = h - b; p[ax] = h[ax]; v.append(p * (sx, sy, sz))
        i = lambda sx, sy, sz, ax: (((sx > 0) * 4 + (sy > 0) * 2 + (sz > 0)) * 3) + ax
        f = []
        for ax in range(3):
            o1, o2 = (ax + 1) % 3, (ax + 2) % 3
            for sg in (-1, 1):
                q = []
                for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    t = [0, 0, 0]; t[ax] = sg; t[o1] = a; t[o2] = c; q.append(i(*t, ax))
                f.append(tuple(q) if sg > 0 else tuple(q[::-1]))
            for a in (-1, 1):
                for c in (-1, 1):
                    t0 = [0, 0, 0]; t0[ax] = -1; t0[o1] = a; t0[o2] = c; t1 = list(t0); t1[ax] = 1
                    q = (i(*t0, o1), i(*t1, o1), i(*t1, o2), i(*t0, o2)); f.append(q if a * c < 0 else q[::-1])
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1): q = tuple(i(sx, sy, sz, a) for a in range(3)); f.append(q if sx * sy * sz > 0 else q[::-1])
        return batch.cur.add(m, _rot(np.array(v, np.float32), rot) + np.array(loc, np.float32), f)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    b = min(bevel, min(size) * .45)
    if b > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, segments=seg, affect='EDGES', profile=.7)
    return _finish(bm, name, m, loc, rot, **k)


def bbox(name, a, b, m, **k):
    """Box from min corner to max corner."""
    a, b = V(a), V(b)
    return box(name, b - a, (a + b) / 2, m, **k)


def cyl(name, r, h, loc, m, seg=20, bevel=.003, rot=(0, 0, 0), r2=None, **k):
    if batch.cur:
        t = np.arange(seg) * 2 * math.pi / seg; c = np.stack([np.cos(t), np.sin(t)], 1)
        v = np.concatenate([np.c_[c * r, np.full(seg, -h / 2)], np.c_[c * (r if r2 is None else r2), np.full(seg, h / 2)]]).astype(np.float32)
        f = [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)] + [tuple(range(seg))[::-1], tuple(range(seg, 2 * seg))]
        return batch.cur.add(m, _rot(v, rot) + np.array(loc, np.float32), f)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if bevel:
        e = [e for e in bm.edges if any(len(f.verts) > 4 for f in e.link_faces)]
        bmesh.ops.bevel(bm, geom=e, offset=min(bevel, h * .3, r * .3), segments=1, affect='EDGES')
    return _finish(bm, name, m, loc, rot, **k)


def lathe(name, prof, loc, m, seg=24, rot=(0, 0, 0), **k):
    """Revolve [(r, z), ...] about Z."""
    bm = bmesh.new()
    rings = []
    for r, z in prof:
        if r < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(t), r * math.sin(t), z)) for t in [2 * math.pi * i / seg for i in range(seg)]])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: f = (a[0], b[j], b[i])
            elif len(b) == 1: f = (a[i], a[j], b[0])
            else: f = (a[i], a[j], b[j], b[i])
            bm.faces.new(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(bm, name, m, loc, rot, **k)


def tube(name, pts, r, m, seg=8, closed=False, res=6, smoothpath=True, **k):
    """Round tube along a polyline, optionally Catmull-Rom smoothed. Wires, pipes, handles, cords."""
    P = [V(p) for p in pts]
    if smoothpath and len(P) > 2:
        Q = []
        n = len(P)
        for i in range(n if closed else n - 1):
            g = lambda j: P[j % n] if closed else P[max(0, min(n - 1, j))]
            p0, p1, p2, p3 = g(i - 1), g(i), g(i + 1), g(i + 2)
            for s in range(res):
                t = s / res
                Q.append(.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
        if not closed: Q.append(P[-1])
        P = Q
    bm = bmesh.new()
    rings = []
    up = V((0, 0, 1))
    prev = None
    n = len(P)
    for i, p in enumerate(P):
        a = P[(i - 1) % n] if (closed or i > 0) else p
        b = P[(i + 1) % n] if (closed or i < n - 1) else p
        d = (b - a)
        d = d.normalized() if d.length > 1e-9 else V((0, 0, 1))
        if prev is None:
            s = d.cross(up)
            if s.length < 1e-3: s = d.cross(V((1, 0, 0)))
            s.normalize()
        else:
            s = prev - d * prev.dot(d)
            if s.length < 1e-6: s = d.orthogonal()
            s.normalize()
        prev = s
        t = d.cross(s)
        rr = r(i / (n - 1)) if callable(r) else r
        rings.append([(p + (s * math.cos(q) + t * math.sin(q)) * rr) for q in [2 * math.pi * j / seg for j in range(seg)]])
    if batch.cur:
        v = np.array([tuple(q) for a in rings for q in a], np.float32); nr = len(rings)
        f = [(i * seg + j, i * seg + (j + 1) % seg, ((i + 1) % nr) * seg + (j + 1) % seg, ((i + 1) % nr) * seg + j) for i in range(nr if closed else nr - 1) for j in range(seg)]
        c = v[:seg].mean(0); q = [v[i] for i in f[0]]; nn = np.cross(q[1] - q[0], q[3] - q[0])
        if np.dot(nn, q[0] - c) < 0: f = [x[::-1] for x in f]
        bm.free(); return batch.cur.add(m, v, f)
    rings = [[bm.verts.new(q) for q in a] for a in rings]
    for i in range(n if closed else n - 1):
        a, b = rings[i], rings[(i + 1) % n]
        for j in range(seg):
            bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
    if not closed:
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(bm, name, m, **{**dict(smooth=50), **k})


def prism(name, poly, depth, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.003, **k):
    """Extrude a 2D polygon (x, z) along +y by depth."""
    bm = bmesh.new()
    a = [bm.verts.new((x, 0, z)) for x, z in poly]
    f = bm.faces.new(a)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, depth, 0), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect='EDGES')
    return _finish(bm, name, m, loc, rot, **k)


def grid(name, w, d, nx, ny, fn, m, loc=(0, 0, 0), rot=(0, 0, 0), thick=0, **k):
    """Height-field / cloth sheet. fn(u, v) -> (x, y, z) offset added to the flat grid."""
    bm = bmesh.new()
    vs = [[None] * (ny + 1) for _ in range(nx + 1)]
    for i in range(nx + 1):
        for j in range(ny + 1):
            u, v = i / nx, j / ny
            o = V(fn(u, v)) if fn else V((0, 0, 0))
            vs[i][j] = bm.verts.new(V(((u - .5) * w, (v - .5) * d, 0)) + o)
    for i in range(nx):
        for j in range(ny):
            bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
    if thick:
        bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=thick)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if not k.pop('sheet', False): return _finish(bm, name, m, loc, rot, **{**dict(smooth=60), **k})
    # one picture across the whole sheet, for woven things
    at = [(v.co.x / w + .5, v.co.y / d + .5) for v in bm.verts]
    o = _finish(bm, name, m, loc, rot, uv=False, **{**dict(smooth=60), **k}); uv = o.data.uv_layers.new(name='UV0')
    for l, q in zip(o.data.loops, uv.data): q.uv = at[l.vertex_index]
    return o


def text(name, s, size, loc, m, rot=(90, 0, 0), depth=.002, align='CENTER', font=None, **k):
    c = bpy.data.curves.new(name, 'FONT')
    c.body = s; c.size = size; c.extrude = depth; c.align_x = align; c.align_y = 'CENTER'; c.resolution_u = 2
    if font: c.font = bpy.data.fonts.load(font, check_existing=True)
    o = bpy.data.objects.new(name, c)
    bpy.context.scene.collection.objects.link(o)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bm = bmesh.new(); bm.from_mesh(me)
    bpy.data.objects.remove(o)
    return _finish(bm, name, m, loc, rot, **{**dict(smooth=30), **k})


def quad(name, w, h, loc, m, rot=(90, 0, 0), **k):
    """Flat card with a 0..1 UV, for printed matter, labels and screens."""
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in ((-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0))]
    bm.faces.new(v)
    o = _finish(bm, name, m, loc, rot, uv=False, smooth=None, **k)
    uv = o.data.uv_layers.new(name='UV0')
    for l, c in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))): l.uv = c
    return o


def soft(name, size, loc, m, rot=(0, 0, 0), puff=.5, sub=3, noise=.0, seed=0, **k):
    """Upholstery cushion or pillow: subdivided, rounded box with a little irregularity."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=7, use_grid_fill=True)
    sx, sy, sz = size
    rnd = random.Random(seed)
    ph = [rnd.uniform(0, 6) for _ in range(6)]
    for v in bm.verts:
        p = v.co * 2
        e = 1 - (max(abs(p.x), abs(p.y)) ** 6) * puff
        q = V((p.x * (1 - .06 * abs(p.y) ** 4 - .05 * p.z ** 2), p.y * (1 - .06 * abs(p.x) ** 4 - .05 * p.z ** 2), p.z * max(.12, e)))
        if noise:
            q.z += noise * (math.sin(p.x * 5 + ph[0]) * math.sin(p.y * 4 + ph[1]) + .5 * math.sin(p.x * 11 + ph[2] + p.y * 7))
        v.co = V((q.x * sx / 2, q.y * sy / 2, q.z * sz / 2))
    return _finish(bm, name, m, loc, rot, **{**dict(smooth=70), **k})


def join(objs, name=None):
    objs = [o for o in objs if o]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    if name: o.name = name
    return o


def group_xf(objs, loc=(0, 0, 0), rot=0, pivot=(0, 0, 0)):
    """Place a prop built around the origin: rotate about Z then move."""
    M = Matrix.Translation(V(loc)) @ Matrix.Rotation(math.radians(rot), 4, 'Z') @ Matrix.Translation(-V(pivot))
    for o in objs: o.matrix_basis = M @ o.matrix_basis
    return objs


class capture:
    """`with capture() as c:` collects every object created inside, for group_xf / join."""
    def __enter__(self):
        self.n = len(CREATED); self.objs = []; return self
    def __exit__(self, *a):
        self.objs = [o for o in CREATED[self.n:] if _alive(o)]


def dyn(objs, name, pivot, zone=None):
    """Merge parts into one runtime-movable node with its origin at `pivot`."""
    if name in ('truck', 'cruiser'):  # these come and go, so the game adds their collision itself
        for o in [o for o in objs if o.get('kind') == 'col']: objs.remove(o); bpy.data.objects.remove(o)
    objs = [o for o in objs if o.get('kind') != 'col']
    o = join(objs, name)
    o.data.transform(Matrix.Translation(-V(pivot)) @ o.matrix_basis)
    o.matrix_basis = Matrix.Translation(V(pivot))
    o['kind'] = 'dyn'; o['zone'] = zone or Ctx.zone
    return o


# ---------------------------------------------------------------- lights

def light(group, kind, loc, energy, color=(1, 1, 1), size=.1, rot=(0, 0, 0), size_y=None, spot=60, blend=.5):
    l = bpy.data.lights.new('L_' + group, kind)
    l.energy = energy; l.color = color
    if kind == 'AREA':
        l.size = size
        if size_y: l.shape = 'RECTANGLE'; l.size_y = size_y
    elif kind == 'SUN': l.angle = size
    else: l.shadow_soft_size = size
    if kind == 'SPOT': l.spot_size = math.radians(spot); l.spot_blend = blend
    o = bpy.data.objects.new(l.name, l)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = Euler([math.radians(a) for a in rot]); o['group'] = group
    return o


SKY = {}   # group -> (color, strength)


def set_group(g):
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.hide_render = o.get('group') != g
    w = bpy.context.scene.world or bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    out = next((n for n in w.node_tree.nodes if n.type == 'OUTPUT_WORLD'), None) or w.node_tree.nodes.new('ShaderNodeOutputWorld')
    w.node_tree.links.new(bg.outputs[0], out.inputs[0])
    c, s = SKY.get(g, ((0, 0, 0), 0))
    bg.inputs[0].default_value = (*c, 1); bg.inputs[1].default_value = s


# ---------------------------------------------------------------- baking

def merge_zone(zone, kind):
    objs = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('zone') == zone and o.get('kind') == kind]
    if not objs: return None
    bpy.context.view_layer.update()
    for o in objs:
        if o.data.users > 1: o.data = o.data.copy()
        o.data.transform(o.matrix_basis); 
        if o.matrix_basis.determinant() < 0: o.data.flip_normals()
        o.matrix_basis = Matrix.Identity(4)
    o = join(objs, f'{zone}_{kind}')
    o['zone'] = zone; o['kind'] = kind
    return o


def unwrap_lm(o, res):
    me = o.data
    uv = me.uv_layers.get('UV1') or me.uv_layers.new(name='UV1')
    me.uv_layers.active = uv
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=3.0 / res, margin_method='FRACTION', area_weight=0, correct_aspect=False)
    bpy.ops.object.mode_set(mode='OBJECT')


def bake_lm(o, res, spp, path, denoise):
    im = bpy.data.images.new('bake', res, res, float_buffer=True, alpha=True)
    im.generated_color = (0, 0, 0, 0)
    for m in o.data.materials:
        nt = m.node_tree
        n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage')
        n.name = 'BAKE'; n.image = im
        for x in nt.nodes: x.select = False
        n.select = True; nt.nodes.active = n
    o.data.uv_layers.active = o.data.uv_layers['UV1']
    s = bpy.context.scene
    s.cycles.samples = spp
    s.render.bake.margin = 0; s.render.bake.target = 'IMAGE_TEXTURES'
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, target='IMAGE_TEXTURES')
    a = np.empty(res * res * 4, np.float32); im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    a = a.reshape(res, res, 4)
    np.save(path, a.astype(np.float16))
    return a


def bake_vc(objs, group, spp):
    """Per-vertex irradiance. Corners are averaged into points afterwards to hide sampling noise."""
    s = bpy.context.scene
    s.cycles.samples = spp
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        me = o.data
        ca = me.color_attributes.get('B_' + group) or me.color_attributes.new('B_' + group, 'FLOAT_COLOR', 'CORNER')
        me.color_attributes.active_color = ca
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')


def corner(o, group):
    ca = o.data.color_attributes['B_' + group]
    a = np.empty(len(ca.data) * 4, np.float32); ca.data.foreach_get('color', a)
    return a.reshape(-1, 4)[:, :3]


# ---------------------------------------------------------------- export

def calm(p, n, c, inv):
    """Vertex bakes cannot be denoised as an image, so blend each point with near neighbours facing the same way."""
    from scipy.spatial import cKDTree
    m = inv.max() + 1
    if m < 24: return c
    first = np.zeros(m, np.int64); first[inv] = np.arange(len(inv)); P, N, C = p[first], n[first], c[first]
    d, j = cKDTree(np.concatenate([P, N * .05], 1)).query(np.concatenate([P, N * .05], 1), k=min(m, 14), distance_upper_bound=.09, workers=2)
    ok = np.isfinite(d); j = np.where(ok, j, 0); L = np.log(C.mean(1) + 1e-3); w = np.exp(-(d / .045) ** 2) * ok * np.exp(-np.abs(L[j] - np.median(np.where(ok, L[j], L[:, None]), 1)[:, None]) * .7)
    return ((C[j] * w[..., None]).sum(1) / np.maximum(w.sum(1), 1e-6)[:, None])[inv].astype(np.float32)


def buried(p, n, lit, tri, co):
    """Corners of large flat faces that sit inside a frame or a post bake black and drag the whole face down with them.
    Finds them and returns a function that fills them from the nearest open points facing the same way."""
    from scipy.spatial import cKDTree
    b = sum(l.mean(1) for l in lit); e = np.linalg.norm(co[tri] - co[np.roll(tri, 1, 1)], axis=2).max(1)
    big = np.zeros(len(co), bool); big[tri[e > .14].ravel()] = True
    key = np.concatenate([np.round(p * 500), np.round(n * 3)], 1).astype(np.int32); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    P, N, B = p[first], n[first], np.bincount(inv, b) / np.bincount(inv); vert = cKDTree(co).query(P, workers=3)[1]; Q = np.concatenate([P, N * .5], 1); T = cKDTree(Q)
    c = np.where(big[vert])[0]
    if len(c) == 0 or len(P) < 24: return (np.arange(len(p)), None)
    d, j = T.query(Q[c], k=min(48, len(P)), distance_upper_bound=.6, workers=3); ok = np.isfinite(d); j = np.where(ok, j, 0); nb = np.where(ok, B[j], np.nan)
    ref = np.nanpercentile(nb, 70, axis=1); bad = B[c] < .22 * ref
    c, d, j, ok, ref = c[bad], d[bad], j[bad], ok[bad], ref[bad]; w = np.exp(-(d / .16) ** 2) * ok * (B[j] > .5 * ref[:, None]) + 1e-9 * ok * (B[j] > .5 * ref[:, None])
    print('  buried corners filled:', len(c), 'of', len(P), flush=True)
    cnt = np.bincount(inv)
    def fill(l):
        M = np.stack([np.bincount(inv, l[:, k]) / cnt for k in range(3)], 1).astype(np.float32); C = M.copy()  # welded points hold the mean of their corners
        C[c] = (M[j] * w[..., None]).sum(1) / np.maximum(w.sum(1), 1e-12)[:, None]; return C[inv]
    return (None, fill)


def mesh_arrays(o, groups=()):
    """Triangulated, split-normal vertex streams in three.js space, one block per material."""
    me = o.data
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    tl = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl)
    tm = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', tm)
    nl = len(me.loops)
    vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    nn = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', nn); nn = nn.reshape(-1, 3)
    st = {}
    p = co[vi]
    st['POSITION'] = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)
    st['NORMAL'] = np.stack([nn[:, 0], nn[:, 2], -nn[:, 1]], 1)
    for k, a in (('UV0', 'TEXCOORD_0'), ('UV1', 'TEXCOORD_1')):
        l = me.uv_layers.get(k)
        if l:
            u = np.empty(nl * 2, np.float32); l.data.foreach_get('uv', u); u = u.reshape(-1, 2).copy()
            u[:, 1] = 1 - u[:, 1]
            st[a] = u
    lit = [corner(o, g) for g in groups]; dug = buried(p * np.array(o.scale), nn, lit, vi[tl].reshape(-1, 3), co * np.array(o.scale)) if groups else None
    for i, g in enumerate(groups):
        c = lit[i] if dug is None or dug[1] is None else dug[1](lit[i])
        # weld: average the corners that share a point and a similar normal
        key = np.concatenate([np.round(p * 500), np.round(nn * 3)], 1).astype(np.int32)
        _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel()
        cnt = np.bincount(inv).astype(np.float32)
        c = np.stack([np.bincount(inv, c[:, k]) / cnt for k in range(3)], 1)[inv]
        st[f'_L{i}'] = encode_irr(calm(p * np.array(o.scale), nn, c, inv))
    out = []
    tri = tl.reshape(-1, 3)
    for mi, m in enumerate(me.materials):
        t = tri[tm == mi].ravel()
        if not len(t): continue
        out.append((m.name, {k: v[t] for k, v in st.items()}))
    return out


IRR_MAX = 6.0


def tame(c, top):
    """Roll the brightest spots off to `top` by scaling the whole colour, so a warm light stays warm instead of clipping to white-blue."""
    m = np.maximum(c.max(-1), 1e-9); k = .7 * top; r = np.where(m > k, k + (top - k) * (1 - np.exp(-(m - k) / (top - k))), m)
    return c * (r / m)[..., None]


def encode_irr(c):
    """Square-root encode irradiance into 8 bits; the shader squares it and multiplies by IRR_MAX."""
    e = np.sqrt(np.clip(tame(np.maximum(np.nan_to_num(c), 0), IRR_MAX) / IRR_MAX, 0, 1))
    r = np.zeros((len(e), 4), np.uint8); r[:, :3] = np.round(e * 255); r[:, 3] = 255
    return r


class GLB:
    def __init__(s):
        s.bin = bytearray(); s.views = []; s.acc = []; s.meshes = []; s.nodes = []; s.mats = []; s.skins = []; s.anims = []

    def view(s, a, target=None):
        while len(s.bin) % 4: s.bin.append(0)
        v = dict(buffer=0, byteOffset=len(s.bin), byteLength=a.nbytes)
        if target: v['target'] = target
        s.bin += a.tobytes(); s.views.append(v); return len(s.views) - 1

    def accessor(s, a, typ, comp, norm=False, target=34962, mm=False):
        d = dict(bufferView=s.view(a, target), componentType=comp, count=len(a), type=typ)
        if norm: d['normalized'] = True
        if mm: d['min'] = np.atleast_1d(a.min(0)).tolist(); d['max'] = np.atleast_1d(a.max(0)).tolist()
        s.acc.append(d); return len(s.acc) - 1

    def material(s, n):
        for i, m in enumerate(s.mats):
            if m['name'] == n: return i
        s.mats.append(dict(name=n, pbrMetallicRoughness=dict(metallicFactor=0))); return len(s.mats) - 1

    def add(s, name, blocks, translation=None, extras=None, morphs=None, skin=None):
        prims = []
        for mname, st in blocks:
            keys = list(st)
            q = []
            for k in keys:
                v = st[k]
                q.append(v if v.dtype != np.float32 else np.round(v * (2000 if k == 'POSITION' else 100 if k in ('NORMAL', '_W') else 4000)).astype(np.int32))
            cat = np.concatenate([x.reshape(len(x), -1).astype(np.int32) for x in q], 1)
            _, idx, inv = np.unique(cat, axis=0, return_index=True, return_inverse=True)
            inv = inv.ravel()
            at = {}
            for k in keys:
                v = st[k][idx]
                if v.dtype == np.uint8 and k == 'JOINTS_0': at[k] = s.accessor(v, 'VEC4', 5121)
                elif v.dtype == np.uint8: at[k] = s.accessor(v, 'VEC4', 5121, True)
                else: at[k] = s.accessor(v.astype(np.float32), {2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[v.shape[1]], 5126, mm=(k == 'POSITION'))
            ind = inv.astype(np.uint32) if len(idx) > 65535 else inv.astype(np.uint16)
            pr = dict(attributes=at, indices=s.accessor(ind, 'SCALAR', 5125 if len(idx) > 65535 else 5123, target=34963), material=s.material(mname))
            prims.append(pr)
        s.meshes.append(dict(name=name, primitives=prims))
        nd = dict(name=name, mesh=len(s.meshes) - 1)
        if translation is not None: nd['translation'] = [float(x) for x in translation]
        if extras: nd['extras'] = extras
        s.nodes.append(nd)
        return len(s.nodes) - 1

    def empty(s, name, translation, extras=None):
        nd = dict(name=name, translation=[float(x) for x in translation])
        if extras: nd['extras'] = extras
        s.nodes.append(nd)

    def save(s, path):
        while len(s.bin) % 4: s.bin.append(0)
        j = dict(asset=dict(version='2.0', generator='inaudible'), scene=0, scenes=[dict(nodes=list(range(len(s.nodes))))], nodes=s.nodes,
                 meshes=s.meshes, materials=s.mats, accessors=s.acc, bufferViews=s.views, buffers=[dict(byteLength=len(s.bin))])
        js = json.dumps(j, separators=(',', ':')).encode()
        js += b' ' * (-len(js) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(s.bin)))
            f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
            f.write(struct.pack('<II', len(s.bin), 0x004E4942)); f.write(s.bin)
        tris = sum(s.acc[p['indices']]['count'] // 3 for m in s.meshes for p in m['primitives'])
        print(f'  {os.path.basename(path)}: {tris} tris, {len(s.bin) / 1e6:.2f} MB raw')
        return tris


def yup(v):
    return (v[0], v[2], -v[1])


# ---------------------------------------------------------------- scanned models

_LIBC = {}
PH = os.environ.get('PH', '')


def model(name, loc=(0, 0, 0), rot=0, scale=1, only=None, skip=(), tris=9000, kind=None, pivot='base', rot3=None, zone=None, tag=''):
    """Place a Poly Haven model. pivot 'base' puts its footprint centre on `loc`.
    `only` keeps parts whose name contains any of the given strings; `tris` caps the triangle count."""
    key = (name, tuple(only or ()), tuple(skip), tris, pivot)
    if key not in _LIBC:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=f'{PH}/model/{name}/{name}.gltf')
        new = [o for o in bpy.data.objects if o not in before]
        bpy.context.view_layer.update()
        ms = []
        for o in new:
            if o.type == 'MESH' and (not only or any(s in o.name for s in only)) and not any(s in o.name for s in skip):
                me = o.data.copy(); me.transform(o.matrix_world)
                if o.matrix_world.determinant() < 0: me.flip_normals()
                ms.append(me)
        for o in new: bpy.data.objects.remove(o)
        tmp = []
        for me in ms:
            for uv in list(me.uv_layers)[1:]: me.uv_layers.remove(uv)
            if me.uv_layers: me.uv_layers[0].name = 'UV0'
            for ca in list(me.color_attributes): me.color_attributes.remove(ca)
            for i, m in enumerate(me.materials):
                bn = m.name.split('.')[0]
                me.materials[i] = mat('ph_' + bn if bn.startswith(name) else f'ph_{name}_{bn}')
            o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); tmp.append(o)
        o = join(tmp) if len(tmp) > 1 else tmp[0]
        n = sum(len(p.vertices) - 2 for p in o.data.polygons)
        if tris and n > tris:
            md = o.modifiers.new('d', 'DECIMATE'); md.ratio = tris / n
            me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        else: me = o.data.copy()
        bpy.data.objects.remove(o)
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        lo, hi = co.min(0), co.max(0)
        off = {'base': ((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]), 'centre': (lo + hi) / 2, 'raw': (0, 0, 0), 'top': ((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2]),
               'back': ((lo[0] + hi[0]) / 2, hi[1], (lo[2] + hi[2]) / 2)}[pivot]
        me.transform(Matrix.Translation(-V([float(x) for x in off])))
        me['dim'] = [float(x) for x in hi - lo]
        _LIBC[key] = me
    o = bpy.data.objects.new(name + tag, _LIBC[key].copy())
    bpy.context.scene.collection.objects.link(o); CREATED.append(o)
    o.location = loc
    o.rotation_euler = Euler([math.radians(a) for a in (rot3 or (0, 0, rot))])
    o.scale = (scale,) * 3 if not hasattr(scale, '__len__') else scale
    o['zone'] = zone or Ctx.zone; o['kind'] = kind or Ctx.kind
    return o


def dims(name, **k):
    o = model(name, **k); d = list(o.data['dim']); bpy.data.objects.remove(o); return d


def load_palette():
    """Average colours measured from the shipped textures, so bounce light matches what is drawn."""
    d = json.load(open(os.path.join(os.path.dirname(__file__), '../../.cache/albedo.json')))
    clear = set(d['glass']) | see_through()
    for n, a in d['alb'].items():
        material(n, [min(.85, max(.01, x)) for x in a], d['tile'].get(n, 1.0), glass=n in clear)
    for n in clear - set(d['alb']): material(n, glass=True)


def see_through():
    """Whatever the game draws as glass must let light through here too, or a clock face bakes black behind it."""
    m = json.load(open(os.path.join(os.path.dirname(__file__), '../../public/levels/materials.json')))
    return {k for k, v in m.items() if v.get('alpha') == 'blend'}


def clear_glass():
    """The same, for a scene that was saved earlier."""
    for n in see_through():
        m = bpy.data.materials.get(n)
        if not m or any(x.type == 'BSDF_TRANSPARENT' for x in m.node_tree.nodes): continue
        nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfTransparent')
        b.inputs[0].default_value = (.92, .95, .94, 1); nt.links.new(b.outputs[0], out.inputs[0]); print('see-through:', n, flush=True)


def col(a, b):
    """Invisible collision box."""
    o = bbox('col', a, b, 'plastic_grey', bevel=0, kind='col', uv=False, smooth=None); o['col'] = 1; return o


def solid(o):
    o['col'] = 1; return o
