"""Minimal skinned/morphing glTF writer."""
import json, struct, numpy as np
class Glb:
    def __init__(s): s.b = bytearray(); s.v = []; s.a = []; s.m = []; s.n = []; s.mt = []; s.sk = []; s.tris = 0
    def acc(s, x, typ, comp, tgt=34962, norm=False, mm=False):
        while len(s.b) % 4: s.b.append(0)
        s.v.append({**dict(buffer=0, byteOffset=len(s.b), byteLength=x.nbytes), **(dict(target=tgt) if tgt else {})}); s.b += x.tobytes()
        d = dict(bufferView=len(s.v) - 1, componentType=comp, count=len(x), type=typ)
        if norm: d['normalized'] = True
        if mm: d['min'] = x.min(0).tolist(); d['max'] = x.max(0).tolist()
        s.a.append(d); return len(s.a) - 1
    def skin(s, bones, par, J):
        o = len(s.n); s.n += bones
        for i, p in enumerate(par):
            if p >= 0: s.n[o + p].setdefault('children', []).append(o + i)
        ib = np.tile(np.eye(4, dtype=np.float32), (len(J), 1, 1)); ib[:, 3, :3] = -J
        s.roots = [o + i for i, p in enumerate(par) if p < 0]
        s.sk.append(dict(joints=list(range(o, o + len(J))), inverseBindMatrices=s.acc(ib.reshape(-1, 16), 'MAT4', 5126, None))); return len(s.sk) - 1
    def mesh(s, name, P, N, UV, JI, JW, idx, mat, morphs=None, skin=0):
        if mat not in [m['name'] for m in s.mt]: s.mt.append(dict(name=mat, pbrMetallicRoughness=dict(metallicFactor=0)))
        W = np.round(JW * 255).astype(np.int32); W[np.arange(len(W)), W.argmax(1)] += 255 - W.sum(1)
        at = dict(POSITION=s.acc(P, 'VEC3', 5126, mm=True), NORMAL=s.acc(N, 'VEC3', 5126), TEXCOORD_0=s.acc(UV, 'VEC2', 5126), JOINTS_0=s.acc(JI, 'VEC4', 5121), WEIGHTS_0=s.acc(W.astype(np.uint8), 'VEC4', 5121, norm=True))
        pr = dict(attributes=at, indices=s.acc(idx.astype(np.uint16 if len(P) < 65536 else np.uint32), 'SCALAR', 5123 if len(P) < 65536 else 5125, 34963), material=[m['name'] for m in s.mt].index(mat))
        me = dict(name=name, primitives=[pr])
        if morphs: pr['targets'] = [dict(POSITION=s.acc(m, 'VEC3', 5126, mm=True)) for m in morphs.values()]; me['extras'] = dict(targetNames=list(morphs)); me['weights'] = [0] * len(morphs)
        s.m.append(me); s.n.append(dict(name=name, mesh=len(s.m) - 1, skin=skin)); s.roots.append(len(s.n) - 1); s.tris += len(idx) // 3
    def save(s, path):
        while len(s.b) % 4: s.b.append(0)
        j = json.dumps(dict(asset=dict(version='2.0', generator='inaudible'), scene=0, scenes=[dict(nodes=s.roots)], nodes=s.n, meshes=s.m, materials=s.mt, skins=s.sk, accessors=s.a, bufferViews=s.v, buffers=[dict(byteLength=len(s.b))]), separators=(',', ':')).encode()
        j += b' ' * (-len(j) % 4)
        with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(s.b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(s.b), 0x004E4942) + s.b)
