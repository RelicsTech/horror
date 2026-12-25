"""Download CC0 source assets from Poly Haven into a cache folder. Usage: fetch.py CACHE tex|model id id ..."""
import sys, os, json, urllib.request, concurrent.futures as cf
cache, kind, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
UA = {'User-Agent': 'asset-fetch/1.0'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
def save(u, p):
    if os.path.exists(p) and os.path.getsize(p): return
    os.makedirs(os.path.dirname(p), exist_ok=True)
    for i in range(4):
        try:
            d = get(u); open(p, 'wb').write(d); return
        except Exception as e:
            if i == 3: print('FAIL', u, e)
def one(i):
    try: f = json.loads(get(f'https://api.polyhaven.com/files/{i}'))
    except Exception as e: return print('no', i, e)
    if kind == 'tex':
        for k, n in (('Diffuse', 'c'), ('nor_gl', 'n'), ('Rough', 'r'), ('AO', 'a')):
            if k in f: save(f[k]['1k']['jpg']['url'], f'{cache}/tex/{i}/{n}.jpg')
    else:
        g = f['gltf']['1k']['gltf']; save(g['url'], f'{cache}/model/{i}/{i}.gltf')
        for p, x in g['include'].items():
            if '..' in p or p.startswith('/'): continue
            save(x['url'], f'{cache}/model/{i}/{p}')
with cf.ThreadPoolExecutor(10) as ex: list(ex.map(one, ids))
