"""Build a level: model -> bake light groups -> denoise -> export.

  python tools/blender/bake.py exchange [--fast] [--only zone,zone] [--no-bake]

A level module defines: ZONES (dict), build(), PROBES [(x,y,z)], MARKERS {name: (x,y,z,yaw)}.
Raw bakes are cached in .cache/ so a single zone can be redone without the rest.
"""
import sys, os, json, time, importlib, subprocess, argparse
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np, cv2, bpy
import lib
from lib import *

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
ap = argparse.ArgumentParser()
ap.add_argument('level'); ap.add_argument('--fast', action='store_true'); ap.add_argument('--only', default='')
ap.add_argument('--encode', action='store_true'); ap.add_argument('--build', action='store_true', help='only model the level and save it to .cache'); ap.add_argument('--saved', action='store_true', help='start from the last saved model'); ap.add_argument('--no-bake', action='store_true'); ap.add_argument('--vc', action='store_true', help='vertex light only; keep the lightmaps'); ap.add_argument('--lm', default='', help='with --vc: light groups whose lightmaps are baked again'); ap.add_argument('--groups', default=''); ap.add_argument('--out', default='')
A = ap.parse_args()
OUT = os.path.join(ROOT, A.out or '.cache/raw/levels'); CACHE = os.path.join(ROOT, '.cache', A.level + ('_fast' if A.fast else ''))
os.makedirs(OUT, exist_ok=True); os.makedirs(CACHE, exist_ok=True)
T0 = time.time()
def log(*a): print(f'[{time.time() - T0:6.0f}s]', *a, flush=True)


_LIB = None
def oidn(f):
    """Lightmap filter from the Open Image Denoise build that ships inside bpy."""
    global _LIB
    import ctypes as C
    if _LIB is None:
        d, f_ = next((d, f_) for x in sys.path for d, f_ in ((os.path.join(x, 'bpy', 'lib'), 'libOpenImageDenoise.so.2'), (os.path.join(x, 'bpy'), 'OpenImageDenoise.dll')) if os.path.exists(os.path.join(d, f_)))
        if os.name == 'nt': os.add_dll_directory(d)
        _LIB = C.CDLL(os.path.join(d, f_), mode=C.RTLD_GLOBAL)
        for n in ('oidnNewDevice', 'oidnNewFilter'): getattr(_LIB, n).restype = C.c_void_p
    L = _LIB; P = C.c_void_p
    f = np.ascontiguousarray(f, np.float32); out = np.zeros_like(f); h, w = f.shape[:2]
    dev = P(L.oidnNewDevice(1)); L.oidnCommitDevice(dev)
    fl = P(L.oidnNewFilter(dev, b'RT'))
    L.oidnSetFilterBool.argtypes = [P, C.c_char_p, C.c_bool]; L.oidnSetFilterBool(fl, b'hdr', True)
    L.oidnSetSharedFilterImage.argtypes = [P, C.c_char_p, P, C.c_int] + [C.c_size_t] * 5
    for n, a in ((b'color', f), (b'output', out)): L.oidnSetSharedFilterImage(fl, n, a.ctypes.data, 3, w, h, 0, 0, 0)
    L.oidnCommitFilter(fl); L.oidnExecuteFilter(fl)
    e = C.c_char_p(); L.oidnGetDeviceError.argtypes = [P, P]
    if L.oidnGetDeviceError(dev, C.byref(e)): log('  oidn:', e.value); out = None
    L.oidnReleaseFilter(fl); L.oidnReleaseDevice(dev)
    return out if out is not None and out.max() > 0 else None


# lamps seen through shades and against bare bulbs throw stray bright texels; daylight is speckled all over and must keep its sum
SPECKS = ('lamp', 'bed', 'crawl')
def denoise(a, specks=False):
    """OIDN on the lightmap, with empty texels filled first so islands don't bleed into black."""
    rgb = a[..., :3].astype(np.float32); m = a[..., 3] > .5
    f = dilate(rgb, m, 24)
    # a lone texel far brighter than its neighbours is a stray light path; the filter would smear it into a stain
    if specks: y = f.max(-1); med = np.maximum(cv2.medianBlur(y, 5), 1e-4); f *= np.minimum(1, 2.5 * med / np.maximum(y, 1e-6))[..., None]
    out = oidn(f)
    if out is not None: f = out
    return dilate(np.where(m[..., None], f, 0), m, 16)


def dilate(rgb, m, n):
    rgb = np.where(m[..., None], rgb, 0).astype(np.float32); w = m.astype(np.float32)
    k = np.ones((3, 3), np.float32)
    for _ in range(n):
        s = cv2.filter2D(rgb, -1, k, borderType=cv2.BORDER_CONSTANT); c = cv2.filter2D(w, -1, k, borderType=cv2.BORDER_CONSTANT)
        new = (w == 0) & (c > 0)
        rgb[new] = s[new] / c[new][:, None]; w[new] = 1
    return rgb


def encode_lm(z, i, g_, name, gain):
    f = f'{CACHE}/{z}_lm_{g_}.npy'
    if not os.path.exists(f): return
    a = denoise(np.load(f).astype(np.float32), g_ in SPECKS)
    gain[z][i] = float(np.clip(np.percentile(a.max(-1)[a.max(-1) > 0], 99.9), .02, lib.IRR_MAX)); e = np.sqrt(np.clip(lib.tame(np.maximum(np.nan_to_num(a), 0), gain[z][i]) / gain[z][i], 0, 1)); e = np.round(np.nan_to_num(e) * 255).astype(np.uint8)
    # row 0 of a Blender image is the bottom; UVs were flipped on export
    cv2.imwrite(f'{OUT}/{name}', e[::-1, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 92])


def encode_only():
    """--encode: filter and write the lightmaps again from the last bake, without building the scene."""
    L = importlib.import_module('levels.' + A.level); pj = f'{OUT}/{A.level}.json'; J = json.load(open(pj))
    gain = {z['name']: z['gain'] for z in J['zones']}
    for z in J['zones']:
        for i, g_ in enumerate(z['groups']):
            if i < len(z['lm']): encode_lm(z['name'], i, g_, z['lm'][i], gain); log(z['name'], g_, round(gain[z['name']][i], 3))
    json.dump(J, open(pj, 'w'), indent=1)


def main():
    L = importlib.import_module('levels.' + A.level); blend = os.path.join(ROOT, '.cache', A.level + '.blend')
    if A.saved: lib.reopen(blend)
    else: lib.reset(); L.build(); bpy.context.scene['sky'] = json.dumps(lib.SKY); bpy.ops.wm.save_as_mainfile(filepath=blend, compress=False)
    if A.build: log('saved', blend); return
    only = [z for z in A.only.split(',') if z] or list(L.ZONES)
    log('modelled', len(bpy.data.objects), 'objects')

    # collision: every object flagged col, plus invisible col-only boxes
    cols = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('col')]
    vs, fs, n = [], [], 0
    bpy.context.view_layer.update()
    for o in cols:
        me = o.data
        if 'dim' in me:  # scanned model: an oriented box is a better collider than ten thousand triangles
            c0 = np.array([v.co for v in me.vertices]); lo, hi = c0.min(0), c0.max(0); pad = (hi - lo) * .04
            lo[:2] += pad[:2]; hi[:2] -= pad[:2]
            q = np.array([(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])
            t = [f for a in lib._BOXF for f in ((a[0], a[1], a[2]), (a[0], a[2], a[3]))]
            c = np.array([o.matrix_basis @ V(v) for v in q], np.float32)
            vs.append(np.stack([c[:, 0], c[:, 2], -c[:, 1]], 1)); fs.append(np.array(t) + n); n += 8; continue
        me.calc_loop_triangles()
        c = np.array([o.matrix_basis @ v.co for v in me.vertices], np.float32)
        t = np.array([t.vertices[:] for t in me.loop_triangles], np.int64)
        vs.append(np.stack([c[:, 0], c[:, 2], -c[:, 1]], 1)); fs.append(t + n); n += len(c)
    P = np.concatenate(vs); F = np.concatenate(fs).ravel()
    g = lib.GLB()
    ind = g.accessor(F.astype(np.uint32), 'SCALAR', 5125, target=34963); pa = g.accessor(P, 'VEC3', 5126, mm=True)
    g.meshes.append(dict(primitives=[dict(attributes=dict(POSITION=pa), indices=ind)])); g.nodes.append(dict(name='col', mesh=0))
    g.save(os.path.join(OUT, A.level + '_col.glb'))
    for o in list(bpy.data.objects):
        if o.get('kind') == 'col': bpy.data.objects.remove(o)

    # moving parts leave the bake scene, except that they still occlude nothing: doors bake open
    dyns = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('kind') == 'dyn']
    for o in dyns: o.hide_render = True

    # probes: tiny cubes whose faces each integrate one direction
    s = .04
    bm = bmesh.new(); idx = {(1, 0, 0): 0, (-1, 0, 0): 1, (0, 0, 1): 2, (0, 0, -1): 3, (0, -1, 0): 4, (0, 1, 0): 5}
    for p in L.PROBES:
        r = bmesh.ops.create_cube(bm, size=s); bmesh.ops.translate(bm, vec=p, verts=r['verts'])
    pme = bpy.data.meshes.new('probes'); bm.to_mesh(pme); pme.materials.append(lib.material('probe_grey', (.5, .5, .5)))
    pob = bpy.data.objects.new('probes', pme); bpy.context.scene.collection.objects.link(pob)
    pob['kind'] = 'probe'; pob.visible_diffuse = False; pob.visible_shadow = False; pob.visible_camera = True

    merged = {}
    for z in L.ZONES:
        for k in ('lm', 'vc'):
            o = lib.merge_zone(z, k)
            if o: merged[z, k] = o
    log('merged')
    allg = sorted({g for z in L.ZONES.values() for g in z['groups']})
    glist = [g for g in A.groups.split(',') if g] or allg
    for z in L.ZONES:
        if (z, 'lm') in merged and z in only:
            res = L.ZONES[z].get('res', 1024) // (4 if A.fast else 1)
            lib.unwrap_lm(merged[z, 'lm'], res)
            merged[z, 'lm']['res'] = res
    log('unwrapped')
    probes = [dict(p=[round(float(c), 3) for c in yup(p)], c={}) for p in L.PROBES]
    pc = os.path.join(CACHE, 'probes.json')
    if os.path.exists(pc) and (A.only or A.groups or A.no_bake):
        old = json.load(open(pc))
        if len(old) == len(probes):
            for a, b in zip(probes, old): a['c'] = b['c']
    for g_ in glist:
        zs = [z for z in only if g_ in L.ZONES[z]['groups']]
        if not zs and A.only: continue
        if A.no_bake: continue
        lib.set_group(g_)
        q = 1 if not A.fast else .25
        vcs = [merged[z, 'vc'] for z in zs if (z, 'vc') in merged]
        t = time.time()
        if vcs: lib.bake_vc(vcs, g_, int(192 * q))
        lib.bake_vc([pob], g_, 256)
        for o in vcs: np.save(f'{CACHE}/{o["zone"]}_vc_{g_}.npy', lib.corner(o, g_).astype(np.float16))
        log(f'{g_}: vertex bake {time.time() - t:.0f}s')
        pcn = lib.corner(pob, g_)
        for pi, poly in enumerate(pob.data.polygons):
            f = idx[tuple(int(round(x)) for x in poly.normal)]
            c = pcn[list(poly.loop_indices)].mean(0)
            cc = probes[pi // 6]['c'].setdefault(g_, [0] * 18)
            cc[f * 3:f * 3 + 3] = [round(float(x), 4) for x in c]
        for z in zs:
            if (z, 'lm') not in merged or (A.vc and g_ not in A.lm.split(',')): continue
            o = merged[z, 'lm']; t = time.time()
            lib.bake_lm(o, o['res'], int(L.ZONES[z].get('spp', 64) * (q if A.fast else 2 if A.lm else 1)), f'{CACHE}/{z}_lm_{g_}.npy', False)
            log(f'{g_}: {z} lightmap {o["res"]} {time.time() - t:.0f}s')
    json.dump(probes, open(pc, 'w'))
    for p in probes: p['c'] = {k: v for k, v in p['c'].items() if max(v) > .0005}
    json.dump(probes, open(f'{OUT}/{A.level}_probes.json', 'w'), separators=(',', ':'))

    zones = []; gain = {z: [1, 1, 1] for z in L.ZONES}; pj = f'{OUT}/{A.level}.json'
    if A.only and os.path.exists(pj): gain.update({z['name']: z.get('gain', [1, 1, 1]) for z in json.load(open(pj))['zones']})
    for z, d in L.ZONES.items():
        files = [f'{A.level}_{z}_{i}.webp' for i, g_ in enumerate(d['groups'])] if (z, 'lm') in merged else []
        zones.append(dict(name=z, glb=f'{A.level}_{z}.glb', groups=d['groups'], lm=files, sees=d['sees'], gain=gain[z],
                          box=[[b[0], b[2], -b[4], b[3], b[5], -b[1]] for b in d['box']]))
        if z not in only: continue
        glb = lib.GLB()
        if (z, 'lm') in merged:
            o = merged[z, 'lm']
            glb.add(z + '_lm', lib.mesh_arrays(o), extras=dict(kind='lm'))
            for i, g_ in enumerate(d['groups']): encode_lm(z, i, g_, files[i], gain)
        if (z, 'vc') in merged:
            o = merged[z, 'vc']
            for i in range(3):
                g_ = d['groups'][i] if i < len(d['groups']) else None
                nm = f'S{i}'
                ca = o.data.color_attributes.new('B_' + nm, 'FLOAT_COLOR', 'CORNER')
                f = f'{CACHE}/{z}_vc_{g_}.npy'
                if g_ and os.path.exists(f):
                    c = np.load(f).astype(np.float32)
                    if len(c) == len(ca.data):
                        full = np.ones((len(c), 4), np.float32); full[:, :3] = np.nan_to_num(c); ca.data.foreach_set('color', full.ravel())
                    else: log('  stale vertex bake for', z, g_)
            glb.add(z + '_vc', lib.mesh_arrays(o, ['S0', 'S1', 'S2']), extras=dict(kind='vc'))
        for o in dyns:
            if o['zone'] == z:
                ex = dict(kind='dyn'); 
                glb.add(o.name, lib.mesh_arrays(o), translation=yup(o.location), extras=ex)
        glb.save(f'{OUT}/{A.level}_{z}.glb')
    mk = {n: dict(p=[round(float(c), 3) for c in yup(m[:3])], r=round(math.radians(m[3] if len(m) > 3 else 0), 4)) for n, m in L.MARKERS.items()}
    json.dump(dict(name=A.level, zones=zones, collision=A.level + '_col.glb', probes=A.level + '_probes.json', markers=mk), open(f'{OUT}/{A.level}.json', 'w'), indent=1)
    log('done')

encode_only() if A.encode else main()
