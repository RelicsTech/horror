"""People. MakeHuman base mesh and community assets (CC0) -> dressed, skinned, morphing GLBs + textures.

  python tools/people/make.py MH_DATA MH_SYSTEM [name..]

Writes public/people/<name>.glb and texture sources in .cache/print/ch_*.png (encoded by tools/assets/textures.py).
Bones are exported with identity rest rotations, so a pose is just "point this limb that way".
"""
import sys, os, json, glob, re
import numpy as np, cv2
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); sys.path.insert(0, ROOT + '/tools/people')
from cast import PEOPLE
MH, SYS = sys.argv[1:3]; T = MH + '/targets/'
PR = ROOT + '/.cache/print'; OUT = ROOT + '/.cache/raw/people'; os.makedirs(PR, exist_ok=True); os.makedirs(OUT, exist_ok=True)


def obj(path):
    v, vt, faces, g = [], [], [], ''
    for l in open(path, encoding='utf8'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1]
        elif p[0] == 'f':
            q = [tuple(int(i or 0) - 1 for i in (x.split('/') + ['0'])[:2]) for x in p[1:]]
            for k in range(1, len(q) - 1): faces.append((g, q[0], q[k], q[k + 1]))
    return np.array(v), np.array(vt), faces

BV, BT, BF = obj(MH + '/3dobjs/base.obj'); NB = len(BV)
_t = {}
def target(p):
    if p not in _t:
        a = np.zeros((NB, 3))
        for l in open(T + p + '.target'):
            q = l.split()
            if len(q) == 4 and q[0] != '#': a[int(q[0])] = [float(x) for x in q[1:]]
        _t[p] = a
    return _t[p]


def macro(d):
    """MakeHuman's own mixing rules for age, sex, build and height."""
    s = d['sex']; age = d['age']; a = .5 + (age - 25) / 65 * .5 if age >= 25 else .5; old = (a - .5) * 2; ages = {'young': 1 - old, 'old': old}
    def tri(x, lo, mid, hi): return {lo: max(0, 1 - 2 * x), mid: 1 - abs(2 * x - 1), hi: max(0, 2 * x - 1)}
    mus, wt = tri(d.get('muscle', .5), 'minmuscle', 'averagemuscle', 'maxmuscle'), tri(d.get('weight', .5), 'minweight', 'averageweight', 'maxweight')
    v = BV.copy(); h = d.get('height', .5); ht = {'minheight': max(0, 1 - 2 * h), 'maxheight': max(0, 2 * h - 1)}
    for race, rw in d['race'].items():
        for ag, aw in ages.items(): v += target(f'macrodetails/{race}-{s}-{ag}') * rw * aw
    for ag, aw in ages.items():
        for m, mw in mus.items():
            for w, ww in wt.items():
                k = aw * mw * ww
                if k <= 0: continue
                v += target(f'macrodetails/universal-{s}-{ag}-{m}-{w}') * k
                for hn, hw in ht.items():
                    if hw: v += target(f'macrodetails/height/{s}-{ag}-{m}-{w}-{hn}') * k * hw
    for n, k in d.get('face', {}).items():
        for q in ([n.replace('*', 'l', 1), n.replace('*', 'r', 1)] if '*' in n else [n]): v += target(q) * k
    return v


def clo(path):
    m, sc, off, dele, mode = [], {}, [], set(), ''
    for l in open(path, encoding='utf8'):
        p = l.split()
        if not p or p[0].startswith('#'): continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'): sc['xyz'.index(p[0][0])] = (int(p[1]), int(p[2]), float(p[3])); continue
        if p[0] == 'verts': mode = 'v'; continue
        if p[0] == 'delete_verts': mode = 'd'; continue
        if p[0][0].isalpha(): continue
        if mode == 'v':
            if len(p) == 1: m.append(([int(p[0])] * 3, [1, 0, 0], [0, 0, 0]))
            else: m.append(([int(x) for x in p[:3]], [float(x) for x in p[3:6]], [float(x) for x in (p[6:9] or [0, 0, 0])]))
        elif mode == 'd':
            s = l.split(); i = 0
            while i < len(s):
                if i + 2 < len(s) and s[i + 1] == '-': dele.update(range(int(s[i]), int(s[i + 2]) + 1)); i += 3
                else: dele.add(int(s[i])); i += 1
    I = np.array([x[0] for x in m]); W = np.array([x[1] for x in m], float); O = np.array([x[2] for x in m], float)
    return I, W, O, sc, dele

def fit(c, v):
    I, W, O, sc, _ = c; s = np.ones(3)
    for k, (a, b, r) in sc.items(): s[k] = abs(v[a][k] - v[b][k]) / r
    return (v[I] * W[..., None]).sum(1) + O * s


RIG = json.load(open(MH + '/rigs/default.mhskel')); WT = json.load(open(MH + '/rigs/default_weights.mhw'))['weights']
KEEP = ['root'] + [f'spine0{i}' for i in range(5, 0, -1)] + ['neck01', 'neck02', 'neck03', 'head']
for s in 'LR':
    KEEP += [f'{b}.{s}' for b in ('eye', 'clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist')]
    KEEP += [f'finger{i}-{j}.{s}' for i in range(1, 6) for j in range(1, 4)] + [f'{b}.{s}' for b in ('upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot', 'toe1-1')]
def up(b):
    while b not in KEEP: b = RIG['bones'][b]['parent']
    return b
ORDER = []
def visit(b):
    if b in KEEP: ORDER.append(b)
    for k, x in RIG['bones'].items():
        if x['parent'] == b: visit(k)
visit('root'); BI = {b: i for i, b in enumerate(ORDER)}
PAR = [BI[up(RIG['bones'][b]['parent'])] if RIG['bones'][b]['parent'] else -1 for b in ORDER]
SW = np.zeros((NB, len(ORDER)), np.float32)
for b, l in WT.items():
    if b in RIG['bones']:
        for i, w in l: SW[i, BI[up(b)]] += w
SW /= np.maximum(SW.sum(1, keepdims=True), 1e-6)

E = 'expression/units/caucasian/'
MORPH = {'open': {'mouth-open': .9}, 'wide': {'mouth-retraction': .8, 'mouth-part-later': .5}, 'round': {'mouth-protusion': .7, 'mouth-pursing': .5, 'mouth-part-later': .3}, 'press': {'mouth-compression': 1},
         'smile': {'mouth-corner-puller': .9}, 'sad': {'mouth-depression': .8}, 'blink': {'eye-left-closure': 1, 'eye-right-closure': 1}, 'squint': {'eye-left-slit': .6, 'eye-right-slit': .6},
         'up': {'eyebrows-left-up': .8, 'eyebrows-right-up': .8, 'eye-left-opened-up': .4, 'eye-right-opened-up': .4}, 'down': {'eyebrows-left-down': 1, 'eyebrows-right-down': 1}, 'worry': {'eyebrows-left-inner-up': 1, 'eyebrows-right-inner-up': 1}}


def quat_free(names, J):
    return [dict(name=b.replace('.', '_'), translation=[round(float(x), 5) for x in (J[i] - (J[PAR[i]] if PAR[i] >= 0 else 0))]) for i, b in enumerate(names)]


def normals(P, F):
    n = np.zeros_like(P); a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; f = np.cross(b - a, c - a)
    for k in range(3): np.add.at(n, F[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


sys.path.insert(0, ROOT + '/tools/people'); from glb import Glb
import paint


def make(name, d):
    v = macro(d); mor = {k: sum(target(E + t) * w for t, w in x.items()) for k, x in MORPH.items()}
    used = np.unique([i[0] for f in BF if f[0] == 'body' for i in f[1:]])
    y0 = v[used, 1].min(); S = d['tall'] / (v[used, 1].max() - y0); piv = np.array([0, y0, 0])
    W3 = lambda p: (p - piv) * S
    J = np.array([W3(v[RIG['joints'][RIG['bones'][b]['head']]].mean(0)) for b in ORDER])
    g = Glb(); skin = g.skin(quat_free(ORDER, J), PAR, J)
    hide = set(); parts = []
    for item in d['wear']:
        n, mat = item[:2]; p = glob.glob(f'{SYS}/{n}/*.mhclo')[0]; c = clo(p); cv, ct, cf = obj(p.replace('.mhclo', '.obj') if os.path.exists(p.replace('.mhclo', '.obj')) else glob.glob(f'{SYS}/{n}/*.obj')[0])
        hide |= c[4]; parts.append((n, mat, c, ct, cf, item[2] if len(item) > 2 else {}))
    # skin, split so that only the face carries morph targets
    bf = [f for f in BF if f[0] == 'body' and not all(i[0] in hide for i in f[1:])]
    mv = np.zeros(NB, bool)
    for m in mor.values(): mv |= np.abs(m).max(1) > 1e-4
    face = [f for f in bf if any(mv[i[0]] for i in f[1:])]; rest = [f for f in bf if not any(mv[i[0]] for i in f[1:])]
    A = np.array([[i[0] for i in f[1:]] for f in BF if f[0] == 'body']); N = normals(v, A)
    def emit(nm, fs, P, Nn, UV, SWm, mat, M=None):
        if not fs: return
        k = np.array([[*i] for f in fs for i in f[1:]]); u, inv = np.unique(k, axis=0, return_inverse=True); vi, ti = u[:, 0], u[:, 1]
        uv = UV[ti] * [1, -1] + [0, 1]; w = SWm[vi]; top = np.argsort(-w, 1)[:, :4]; tw = np.take_along_axis(w, top, 1); tw /= np.maximum(tw.sum(1, keepdims=True), 1e-6)
        ms = {a: (b[vi] * S).astype(np.float32) for a, b in M.items()} if M else None
        g.mesh(nm, W3(P[vi]).astype(np.float32), Nn[vi].astype(np.float32), uv.astype(np.float32), top.astype(np.uint8), tw.astype(np.float32), inv.ravel(), mat, ms, skin)
    emit('face', face, v, N, BT, SW, f'ch_{name}_skin', mor); emit('skin', rest, v, N, BT, SW, f'ch_{name}_skin')
    for n, mat, c, ct, cf, o in parts:
        P = fit(c, v); F = np.array([[i[0] for i in f[1:]] for f in cf]); Nn = normals(P, F)
        if o.get('puff'): P = P + Nn * o['puff'] * 10
        if n.startswith('hair') and any(e['kind'] == 'cap' for e in d.get('extra', [])):  # tuck hair under the cap
            top = v[used, 1].max(); hi = P[:, 1] > top - .115 / S; hc = v[used][v[used, 1] > top - .115 / S].mean(0); P[hi] = hc + (P[hi] - hc) * [.86, .72, .86]
        w = (SW[c[0]] * c[1][..., None]).sum(1); w /= np.maximum(w.sum(1, keepdims=True), 1e-6)
        M = {k: (x[c[0]] * c[1][..., None]).sum(1) for k, x in mor.items()} if o.get('morph') else None
        emit(os.path.basename(n), cf, P, Nn, ct, w, mat, M)
    # headgear and badges are built on the finished head and chest
    hv = W3(v[used]); hv = hv[hv[:, 1] > J[BI['head']][1] + .04]
    for ex in d.get('extra', []): paint.EXTRA[ex['kind']](g, skin, BI, J, hv, ex, W3(v[used]))
    g.save(f'{OUT}/{name}.glb'); paint.textures(name, d, SYS, PR)
    print(name, 'height %.2f' % (W3(v[used])[:, 1].max()), 'tris', g.tris, 'kB', os.path.getsize(f'{OUT}/{name}.glb') // 1024, flush=True)

for n in (sys.argv[3:] or PEOPLE): make(n, PEOPLE[n])
