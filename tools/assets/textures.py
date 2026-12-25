"""Turn CC0 sources into shipped KTX2 textures and levels/materials.json. Incremental."""
import sys, os, json, subprocess, hashlib, glob
import numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(__file__))
from materials import M
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
PH, KTX = sys.argv[1], sys.argv[2]
OUT = f'{ROOT}/public/tex'; TMP = f'{ROOT}/.cache/tex'; os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
STAMP = f'{TMP}/stamps.json'; stamps = json.load(open(STAMP)) if os.path.exists(STAMP) else {}
jobs, index, mats = [], {}, {}

def enc(name, ch, img, srgb, mode):
    """ch: c colour, n normal, r occlusion/roughness/metal, e emission."""
    index.setdefault(name, [])
    ext = 'webp' if mode == 'webp' else 'ktx2'; f = f'{name}_{ch}.{ext}'
    if f'{ch}.{ext}' in index[name]: return
    index[name].append(f'{ch}.{ext}')
    if mode == 'webp': cv2.imwrite(f'{OUT}/{f}', img, [cv2.IMWRITE_WEBP_QUALITY, 90]); return  # printed matter: small and sharp
    h = hashlib.md5(img.tobytes() + mode.encode()).hexdigest()
    if stamps.get(f) == h and os.path.exists(f'{OUT}/{f}'): return
    p = f'{TMP}/{name}_{ch}_{os.getpid()}.png'
    if '--meta' in sys.argv: return
    cv2.imwrite(p, img)
    a = [KTX, '--t2', '--genmipmap', '--assign_oetf', 'srgb' if srgb else 'linear', '--assign_primaries', 'bt709' if srgb else 'none']
    if mode == 'etc': a += ['--encode', 'etc1s', '--clevel', '3', '--qlevel', '225']
    else: a += ['--encode', 'uastc', '--uastc_quality', '1', '--uastc_rdo_l', '1.2', '--zcmp', '18']
    a += [f'{OUT}/{f}', p]
    def run():
        r = subprocess.run(a, capture_output=True, text=True)
        if r.returncode: print('ktx', f, r.stderr[:200])
        else:
            stamps[f] = h; json.dump(dict(stamps), open(STAMP, 'w'))
        os.remove(p)
    jobs.append(run)

def rs(a, n): return a if a.shape[0] == n and a.shape[1] == n else cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA)
def lin(a): a = a.astype(np.float32) / 255; return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def srgb(a): a = np.clip(a, 0, 1); return np.round(np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055) * 255).astype(np.uint8)

ALB = {}
for name, d in M.items():
    o = {}
    if d.get('src'):
        s = f"{PH}/tex/{d['src']}/"; n = d.get('res', 512)
        a = lin(rs(cv2.imread(s + 'c.jpg'), n))
        g = a.mean(-1, keepdims=True); a = g + (a - g) * d.get('sat', 1)
        if d.get('lift'):  # painted surfaces: keep the relief shading, drop the scan's own colour
            m = a.mean(); a = np.clip(a / m, 0, 1.35) ** .55 * 1.0
            a = a / a.mean() * d['lift'] 
        a = a * np.array(d.get('tint', (1, 1, 1))[::-1], np.float32)
        enc(name, 'c', srgb(a), True, 'etc')
        ALB[name] = [float(x) for x in np.clip(a, 0, 1).reshape(-1, 3).mean(0)[::-1]]
        if os.path.exists(s + 'n.jpg'): enc(name, 'n', rs(cv2.imread(s + 'n.jpg'), min(n, 512)), False, 'uastc')
        r = rs(cv2.imread(s + 'r.jpg', 0), min(n, 512)).astype(np.float32) * d.get('rmul', 1)
        ao = rs(cv2.imread(s + 'a.jpg', 0), min(n, 512)) if os.path.exists(s + 'a.jpg') else np.full_like(r, 255)
        enc(name, 'r', np.stack([np.full_like(r, 255), np.clip(r, 0, 255), ao], -1).astype(np.uint8), False, 'etc')
        o['t'] = name
    elif d.get('print'):
        p = f"{ROOT}/.cache/print/{d['print']}.png"
        if os.path.exists(p):
            im = cv2.imread(p, cv2.IMREAD_UNCHANGED if d.get('alpha') else cv2.IMREAD_COLOR); person = name.startswith('ch_'); im = cv2.resize(im, (max(4, round(im.shape[1] / 4) * 4), max(4, round(im.shape[0] / 4) * 4)), interpolation=cv2.INTER_AREA)
            enc(name, 'c', im, True, 'webp' if not person else 'etc' if not name.endswith('_skin') else 'uastc'); o['t'] = name; im = im[..., :3]
            if os.path.exists(p[:-4] + '_n.png'): enc(name, 'n', cv2.imread(p[:-4] + '_n.png'), False, 'uastc')
            ALB[name] = [float(x) for x in lin(im).reshape(-1, 3).mean(0)[::-1]]
        else: ALB[name] = [.6, .58, .5]
    if d.get('color'):
        h = d['color'].lstrip('#'); o['color'] = d['color']; ALB[name] = [float(x) for x in lin(np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]))]
    for k in ('rough', 'metal', 'emit', 'emitColor', 'emitPower', 'alpha', 'opacity', 'double', 'canvas', 'normal'):
        if k in d: o[k] = d[k]
    if d.get('src') and 'rough' in o: o.pop('rough')
    mats[name] = o

# models -------------------------------------------------------------------
from modellist import MODELS, RECOLOR
for m, res in MODELS.items():
    g = json.load(open(f'{PH}/model/{m}/{m}.gltf')); im = g.get('images', []); tx = g.get('textures', [])
    def pic(ref):
        if not ref: return None
        t = tx[ref['index']]; s = t.get('source', t.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))
        return cv2.imread(f"{PH}/model/{m}/{im[s]['uri']}", cv2.IMREAD_UNCHANGED)
    for x in g.get('materials', []):
        name = 'ph_' + x['name'] if x['name'].startswith(m) else f"ph_{m}_{x['name']}"
        p = x.get('pbrMetallicRoughness', {}); o = {}
        cimg = pic(p.get('baseColorTexture'))
        cut = x.get('alphaMode') in ('MASK', 'BLEND')
        if cimg is not None:
            if cimg.ndim == 2: cimg = cv2.cvtColor(cimg, cv2.COLOR_GRAY2BGR)
            c = rs(cimg, res)
            L = lin(c[..., :3])
            if name in RECOLOR or m in RECOLOR:
                sat, tint = RECOLOR.get(name) or RECOLOR[m]; gg = L.mean(-1, keepdims=True); L = (gg + (L - gg) * sat) * np.array(tint[::-1], np.float32)
            c2 = srgb(L)
            if cut and c.shape[-1] == 4: c2 = np.dstack([c2, c[..., 3]]); o['alpha'] = 'cut'; o['double'] = True
            enc(name, 'c', c2, True, 'etc'); ALB[name] = [float(v) for v in np.clip(L, 0, 1).reshape(-1, 3).mean(0)[::-1]]; o['t'] = name
        else:
            f = p.get('baseColorFactor', [.5, .5, .5, 1]); ALB[name] = f[:3]
            o['color'] = '#%02x%02x%02x' % tuple(int(v) for v in srgb(np.array(f[:3])))
        nimg = pic(x.get('normalTexture')); 
        if nimg is not None: enc(name, 'n', rs(nimg[..., :3], min(res, 512)), False, 'uastc')
        a = pic(p.get('metallicRoughnessTexture'))
        if a is not None:
            enc(name, 'r', rs(a[..., :3], min(res, 512)), False, 'etc'); o['metal'] = 1
        else: o['rough'] = p.get('roughnessFactor', .6)
        if x.get('doubleSided') and cut: o['double'] = True
        if x.get('alphaMode') == 'BLEND' and 'glass' in x['name'].lower(): o = dict(color='#dfe6e4', rough=.05, alpha='blend', opacity=.14)
        mats[name] = o
json.dump(index, open(f'{OUT}/index.json', 'w'), separators=(',', ':'))
os.makedirs(f'{ROOT}/public/levels', exist_ok=True)
json.dump(mats, open(f'{ROOT}/public/levels/materials.json', 'w'), separators=(',', ':'))
json.dump(dict(alb=ALB, tile={n: d.get('tile', 1) for n, d in M.items()}, glass=[n for n, d in M.items() if d.get('alpha') == 'blend']), open(f'{ROOT}/.cache/albedo.json', 'w'))
if '--meta' in sys.argv: sys.exit()
with ThreadPoolExecutor(4) as ex: list(ex.map(lambda f: f(), jobs))
sz = sum(os.path.getsize(f) for f in glob.glob(OUT + '/*.ktx2')); print(len(jobs), 'encoded;', len(mats), 'materials;', round(sz / 1e6, 1), 'MB')
