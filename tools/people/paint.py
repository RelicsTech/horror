"""Textures and small worn things for people."""
import os, glob, numpy as np, cv2
def lin(a): a = a.astype(np.float32) / 255; return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def enc(a): a = np.clip(a, 0, 1); return np.round(np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055) * 255).astype(np.uint8)
def rs(a, n): return cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA)
def noise(n, s, seed):
    r = np.random.RandomState(seed); return cv2.resize(r.rand(s, s).astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC)

def textures(name, d, SYS, PR):
    sk = lambda n: lin(rs(cv2.imread(glob.glob(f'{SYS}/skins/{n}/*.png')[0]), 1024))
    a = sk(d['skin'])
    if d.get('skin2'): a = a * (1 - d['skin2'][1]) + sk(d['skin2'][0]) * d['skin2'][1]
    L = a.mean(-1, keepdims=True)
    if d.get('tan'): a = a * np.array(d['tan'][::-1], np.float32)
    if d.get('ruddy'): a = a * np.array([1 - d['ruddy'] * 1.6, 1 - d['ruddy'] * 1.3, 1.0], np.float32)
    if d.get('pale'): a = a * (1 - d['pale']) + (L * np.array([1.0, 1.0, 1.04]) * 1.0) * d['pale']
    if d.get('stubble'):  # beard shadow over the lower face island of the MakeHuman layout
        yy, xx = np.mgrid[0:1024, 0:1024] / 1024.; e = ((xx - .5) / .115) ** 2 + ((yy - .315) / .075) ** 2; m = np.clip(1.35 - e, 0, 1) * (.55 + .45 * noise(1024, 512, 3)); m *= d['stubble']; a = a * (1 - .45 * m[..., None])
    cv2.imwrite(f'{PR}/ch_{name}_skin.png', enc(a * .92))
    cv2.imwrite(f'{PR}/ch_{name}_eyes.png', rs(cv2.imread(f"{SYS}/eyes/materials/{d['eyes']}_eye.png"), 256))
    hc, keep = d['hair']; hc = np.array(hc[::-1], np.float32)
    for part, mat in ((w[0], w[1]) for w in d['wear'] if w[1].endswith(('_hair', '_brows'))):
        im = cv2.imread(glob.glob(f'{SYS}/{part}/*diffuse*.png')[0] if part.startswith('hair') else glob.glob(f'{SYS}/{part}/*.png')[0], cv2.IMREAD_UNCHANGED); n = 1024 if part.startswith('hair') else 256
        im = cv2.resize(im, (n, n), interpolation=cv2.INTER_AREA); l = lin(im[..., :3]).mean(-1); al = im[..., 3] if im.shape[-1] == 4 else np.full(l.shape, 255, np.uint8); l = l / max(1e-4, l[al > 128].mean())
        c = hc * np.clip(l, .25, 2.2)[..., None] ** .8 * (.55 if mat.endswith('brows') else .9)
        if mat.endswith('brows'): al = np.clip(al.astype(np.float32) * 1.25, 0, 255).astype(np.uint8)
        cv2.imwrite(f'{PR}/{mat}.png', np.dstack([enc(c), al]))
    w = d['wear'][0]; f = f'{SYS}/{w[0]}/' + os.path.basename(w[0]); im = rs(cv2.imread(f + '_diffuse.png'), 1024); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); C = d['cloth']; l = lin(im); lum = l.mean(-1)
    H, Sx = hsv[..., 0].astype(int), hsv[..., 1].astype(int); suit01 = 'suit01' in w[0] and 'male_casual' in w[0] and 'female' not in w[0]
    if suit01: jeans = (Sx < 95) & (H > 60); shirt = (Sx >= 95) & (H > 95); jacket = np.zeros_like(jeans)
    else:
        jeans = (H > 90) & (H < 125) & (Sx > 50) & (np.arange(1024)[:, None] > (520 if '05' in w[0] else 0)) if 'female' not in w[0] else np.zeros_like(H, bool); jacket = (Sx < 60) & (H > 20) & (H < 90) & (lum > .02); shirt = ~jeans & ~jacket
        if '05' in w[0]: jeans |= (np.arange(1024)[:, None] > 560) & (np.arange(1024)[None] < 640) & ~jacket & ~((H < 12) | (H > 165)); shirt &= ~jeans
    if '03' in w[0]: jeans = cv2.morphologyEx(((H > 85) & (H < 130) & (Sx > 25)).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((61, 61), np.uint8)) > 0; shirt = ~jeans
    ao = rs(cv2.imread(f + '_ao.png', 0), 1024).astype(np.float32) / 255 if os.path.exists(f + '_ao.png') else np.ones((1024, 1024)); weave = .93 + .14 * noise(1024, 512, 5) * noise(1024, 60, 6)
    out = np.zeros((1024, 1024, 3), np.float32)
    def fill(m, col, k=.75, base=None):
        m = m.astype(bool)
        if not m.any(): return
        q = (lum / max(1e-4, lum[m].mean())) if base is None else base; out[m] = (np.array(col[::-1], np.float32) * np.clip(q, .3, 1.9)[..., None] ** k * weave[..., None])[m]
    if C.get('jacket'): fill(jacket, C['jacket'], .9)
    if C.get('jeans'):
        if C.get('solid') or suit01: fill(jeans, C['jeans'], .35)
        else: g = l[jeans].mean(-1, keepdims=True); out[jeans] = (g + (l[jeans] - g) * .75) * np.array(C['jeans'][::-1], np.float32)
    if isinstance(C['shirt'], str):
        yy, xx = np.mgrid[0:1024, 0:1024]; s = lambda q, p, wd: ((q % p) < wd).astype(np.float32); k = .5 * s(xx, 46, 20) + .5 * s(yy, 46, 20); fine = .35 * s(xx + 10, 46, 3) + .35 * s(yy + 10, 46, 3)
        c = np.array([.045, .05, .30]) * (1 - k[..., None]) + np.array([.018, .018, .03]) * k[..., None] + np.array([.25, .30, .34]) * fine[..., None]; out[shirt] = (c * weave[..., None])[shirt]
    else: fill(shirt, C['shirt'], .7 if suit01 else 0)
    if C.get('worn'): out *= (1 - C['worn'] * np.clip(noise(1024, 24, 9) - .4, 0, 1))[..., None]
    out *= (.35 + .65 * ao)[..., None]
    cv2.imwrite(f'{PR}/ch_{name}_cloth.png', enc(out))
    if os.path.exists(f + '_normal.png'): cv2.imwrite(f'{PR}/ch_{name}_cloth_n.png', rs(cv2.imread(f + '_normal.png'), 1024))
    if any(x[1].endswith('_shoes') for x in d['wear']): cv2.imwrite(f'{PR}/ch_{name}_shoes.png', rs(cv2.imread(f'{SYS}/clothes/shoes03/shoes03_diffuse.png'), 512))
    for m, p in (('lashes', 'eyelashes/eyelashes01'), ('teeth', 'teeth/teeth_base'), ('tongue', 'tongue/tongue01')):
        q = glob.glob(f'{SYS}/{p}/*.png')
        if q: cv2.imwrite(f'{PR}/ch_{m}.png', cv2.resize(cv2.imread(q[0], cv2.IMREAD_UNCHANGED), (256, 256), interpolation=cv2.INTER_AREA))

def rigid(g, skin, BI, bone, P, F, mat, name, UV=None):
    P = np.asarray(P, np.float32); F = np.asarray(F); n = np.zeros_like(P); f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], f)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); J = np.zeros((len(P), 4), np.uint8); J[:, 0] = BI[bone]; W = np.zeros((len(P), 4), np.float32); W[:, 0] = 1
    g.mesh(name, P, n.astype(np.float32), (UV if UV is not None else P[:, [0, 1]] * 8).astype(np.float32), J, W, F.ravel(), mat, None, skin)
def surf(fn, nu, nv, wrap=True):
    P = np.array([fn(u / nu, v / nv) for v in range(nv + 1) for u in range(nu + 1)]); F = []
    for v in range(nv):
        for u in range(nu): a = v * (nu + 1) + u; F += [(a, a + 1, a + nu + 2), (a, a + nu + 2, a + nu + 1)]
    return P, np.array(F)

def cap(g, skin, BI, J, hv, ex, body):
    """Seed cap: six-panel crown fitted to this head, and a curved bill."""
    top = hv[:, 1].max(); ring = top - .092; q = hv[(hv[:, 1] > ring - .02) & (hv[:, 1] < ring + .03)]; cx = 0; cz = (q[:, 2].max() + q[:, 2].min()) / 2; rx = (q[:, 0].max() - q[:, 0].min()) / 2 + .011; rz = (q[:, 2].max() - q[:, 2].min()) / 2 + .012; h = top - ring + .008
    def crown(u, v): t = u * 2 * np.pi; s = np.sin(v * np.pi / 2); r = np.cos(v * np.pi / 2) ** .55; r *= 1 - .012 * abs(np.cos(3 * t)) ** 8 * (v < .98); return (cx + rx * r * np.cos(t), ring + h * s, cz + rz * r * np.sin(t))
    P, F = surf(crown, 48, 12); rigid(g, skin, BI, 'head', P, F[:, ::-1], ex['mat'], 'cap')
    def bill(u, v): t = np.pi / 2 + (u - .5) * 2.15; e = .075 * np.cos((u - .5) * 2.6); x = cx + rx * np.cos(t) * (1 + .05 * v); z = cz + rz * np.sin(t) + e * v; return (x, ring + .006 - .035 * v * .6 - .16 * x * x * (2 + 3 * v) + 0, z)
    P, F = surf(bill, 20, 5); rigid(g, skin, BI, 'head', np.concatenate([P, P - [0, .003, 0]]), np.concatenate([F[:, ::-1], F + len(P)]), ex['mat'], 'bill')
def badge(g, skin, BI, J, hv, ex, body):
    c = J[BI['spine01']]; q = body[(abs(body[:, 0] - .095) < .02) & (abs(body[:, 1] - (J[BI['clavicle.L']][1] - .10)) < .025)]; z = q[:, 2].max() + .036; y = J[BI['clavicle.L']][1] - .10; P = [(.095, y, z + .006)]
    for i in range(10): r = .026 if i % 2 == 0 else .012; t = np.pi / 2 + i * np.pi / 5; P.append((.095 + r * np.cos(t), y + r * np.sin(t), z))
    rigid(g, skin, BI, 'spine01', P, [(0, 1 + i, 1 + (i + 1) % 10) for i in range(10)], ex['mat'], 'badge')
def headset(g, skin, BI, J, hv, ex, body):
    top = hv[:, 1].max(); q = hv[hv[:, 1] < top - .05]; rx = q[:, 0].max() + .004; cz = J[BI['head']][2] + .02; cy = J[BI['head']][1] + .075
    def tube(pts, r, nm):
        pts = np.array(pts); n = 8; P = []
        for i, p in enumerate(pts):
            d = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]; d /= np.linalg.norm(d); a = np.cross(d, [0, 0, 1.0]); a = a / np.linalg.norm(a) if np.linalg.norm(a) > .1 else np.array([1., 0, 0]); b = np.cross(d, a); P += [p + r * (np.cos(t) * a + np.sin(t) * b) for t in np.linspace(0, 2 * np.pi, n, endpoint=False)]
        F = [f for i in range(len(pts) - 1) for k in range(n) for f in ((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n), (i * n + k, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))]; rigid(g, skin, BI, 'head', P, F, ex['mat'], nm)
    tube([(rx * np.cos(t), cy + (top + .012 - cy) * np.sin(t), cz) for t in np.linspace(0, np.pi, 20)], .005, 'band')
    tube([(rx + .012, cy, cz), (rx - .008, cy, cz)], .03, 'cup'); tube([(-rx - .012, cy, cz), (-rx + .008, cy, cz)], .03, 'cup2'); tube([(rx + .01, cy - .02, cz + .01), (rx, cy - .06, cz + .06), (rx * .6, cy - .085, cz + .10), (rx * .35, cy - .09, cz + .115)], .003, 'boom')
EXTRA = dict(cap=cap, badge=badge, headset=headset)
