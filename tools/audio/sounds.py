"""Every non-voice sound: recorded foley (all CC0, from FSD50K / Freesound) cut and shaped here, plus the electronic ones, synthesised.
   sounds.py FSD_DIR FFMPEG_OUT [names..]   writes public/audio/{sfx,loop,music} and tools/audio/credits.json"""
import sys, os, json, subprocess, urllib.request, io
import numpy as np, soundfile as sf
from scipy import signal
SRC, OUT = sys.argv[1:3]; ONLY = set(sys.argv[3:]); SR = 48000; C = json.load(open(SRC + '/cc0.json')); USED = {}
R = np.random.default_rng(4); os.makedirs(SRC + '/wav', exist_ok=True)
URL = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/%s/%s.wav'
_c = {}
def raw(i):
    i = str(i)
    if i in _c: return _c[i]
    m = C[i]; f = f'{SRC}/wav/{i}.wav'; assert 'zero' in m['lic']
    if not os.path.exists(f): open(f, 'wb').write(urllib.request.urlopen(URL % (m['sp'], i), timeout=60).read())
    x, r = sf.read(f, always_2d=True); x = x.mean(1); x = signal.resample_poly(x, SR, r) if r != SR else x
    USED[i] = dict(title=m['t'], by=m['u'], url=f'https://freesound.org/s/{i}/'); _c[i] = x - x.mean(); return _c[i]
t_ = lambda d: np.arange(int(d * SR)) / SR
def bp(x, lo=None, hi=None, o=2):
    if lo: x = signal.sosfilt(signal.butter(o, lo, 'hp', fs=SR, output='sos'), x)
    if hi: x = signal.sosfilt(signal.butter(o, min(hi, SR * .49), 'lp', fs=SR, output='sos'), x)
    return x
def env(x, ms=8): k = max(1, int(ms * SR / 1000)); return np.sqrt(np.convolve(x * x, np.ones(k) / k, 'same') + 1e-12)
def fade(x, a=.004, b=.03):
    x = x.copy(); a, b = int(a * SR), min(int(b * SR), len(x) // 2); x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b) ** 1.5; return x
def pk(x, p=.8): return x / (np.abs(x).max() + 1e-9) * p
def hits(i, gap=.22, lo=60):
    """onsets of separate events, in time order"""
    x = bp(raw(i), lo); e = env(x, 12); th = max(np.percentile(e, 35) * 3, e.max() * .16); p, _ = signal.find_peaks(e, height=th, distance=int(gap * SR)); out = []
    for q in p:
        s = q
        while s > 0 and e[s] > e[q] * .12 and q - s < .12 * SR: s -= 24
        out.append(max(0, s - 200))
    return x, out
def ev(i, k=0, d=.5, gap=.22, lo=60):
    """k-th strongest separate event, d seconds"""
    x, o = hits(i, gap, lo); n = int(d * SR)
    if not o: o = [int(np.argmax(env(x)))]
    o = [q for q in o if q + n * .5 < len(x)] or o[:1]; o.sort(key=lambda q: -np.abs(x[q:q + int(.12 * SR)]).max()); return fade(x[o[k % len(o)]:][:n], .002, d * .4)
def cut(i, a=0, d=None, lo=50):
    x = bp(raw(i), lo); e = env(x, 20); s = np.argmax(e > e.max() * .04); x = x[max(0, s - 400) + int(a * SR):]; return fade(x[:int(d * SR)] if d else x, .003, .08)
def sp(x, r): n = max(1, int(len(x) / r)); return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)  # speed and pitch together
def mix(*p):
    """(signal, gain, offset seconds)"""
    p = [(q + (1, 0))[:3] if isinstance(q, tuple) else (q, 1, 0) for q in p]; y = np.zeros(max(len(x) + int(o * SR) for x, g, o in p))
    for x, g, o in p: o = int(o * SR); y[o:o + len(x)] += x * g
    return y
def cat(*p): return np.concatenate(p)
def sil(d): return np.zeros(int(d * SR))
def nz(d, lo=None, hi=None): return bp(R.standard_normal(int(d * SR)), lo, hi)
def brown(d): x = signal.lfilter([1], [1, -.995], R.standard_normal(int(d * SR))); return bp(x, 25) / 10
def room(x, rt=.35, wet=.18, hi=3800, pre=.008):
    n = int(rt * SR); ir = R.standard_normal(n) * np.exp(-6.9 * np.arange(n) / n); ir = bp(ir, 120, hi); ir /= np.sqrt((ir ** 2).sum()); w = signal.fftconvolve(x, ir); y = np.zeros(len(w) + int(pre * SR)); y[:len(x)] += x; y[int(pre * SR):] += w * wet; return y
def loop(x, d, xf=1.2):
    """seamless loop from the steadiest stretch"""
    n, f = int(d * SR), int(xf * SR)
    if len(x) < n + f: n = len(x) - f; assert n > f, len(x)
    e = env(x, 200)[::2400]; w = (n + f) // 2400; best = min(range(max(1, len(e) - w)), key=lambda i: np.std(np.log(e[i:i + w] + 1e-6))) * 2400; y = x[best:best + n + f].copy(); t = np.linspace(0, np.pi / 2, f)
    y[:f] = y[:f] * np.sin(t) + y[n:n + f] * np.cos(t); return y[:n]
def chain(ids, lo, hi, xf=2.5):
    """several takes of the same weather, level-matched and cross-faded end to end"""
    y = None; f = int(xf * SR); w = np.sin(np.linspace(0, np.pi / 2, f))
    for i in ids:
        x = bp(raw(i), lo, hi)[2400:-2400]; x = x / (np.std(x) + 1e-9)
        if len(x) < 2 * f: continue
        y = x if y is None else cat(y[:-f], y[-f:] * w[::-1] + x[:f] * w, x[f:])
    return y
def rms(x, db): return np.clip(x / (np.sqrt((x ** 2).mean()) + 1e-9) * 10 ** (db / 20), -.95, .95)
def tone(fs, d, w='s'): t = t_(d); return sum((np.sin if w == 's' else signal.square)(2 * np.pi * f * t + i) for i, f in enumerate(fs)) / len(fs)
def modal(fs, dec, d, amp=None): t = t_(d); return sum((amp[i] if amp else 1 / (i + 1)) * np.sin(2 * np.pi * f * t) * np.exp(-t / dec[i % len(dec)]) for i, f in enumerate(fs))
S, L, M = {}, {}, {}
sfx = lambda f: S.__setitem__(f.__name__, f) or f
lp = lambda f: L.__setitem__(f.__name__, f) or f

# ---- footsteps: four of each, one shoe per surface
for surf, src, d, lo, hi, g in (('snow', [420552, 379212], .46, 90, 9000, .6), ('tile', [371015], .30, 80, 7000, .5), ('concrete', [422756, 166509], .32, 70, 8000, .55), ('wood', [388504, 119914], .34, 55, 6000, .55), ('carpet', [371017], .28, 50, 2600, .5), ('slow', [405112], .55, 38, 2400, .8)):
    for k in range(4):
        S[f'step_{surf}_{k + 1}'] = lambda s=src, k=k, d=d, lo=lo, hi=hi, g=g, sf_=surf: pk(room(bp(ev(s[k % len(s)], 1 + k // len(s), d, .28), lo, hi), .25, .10), g) if sf_ != 'slow' else pk(room(bp(sp(ev(s[0], k, d, .28), .82), lo, hi) + 0, .5, .2), g)
@sfx
def door_wood_open(): return pk(room(mix((ev(232763, 0, .5), .8, 0), (cut(216881, .2, 1.0), .22, .18)), .4, .16), .6)
@sfx
def door_wood_close(): return pk(room(mix((ev(216872, 0, .7), .8, .0), (ev(232763, 1, .3), .35, .02)), .45, .2), .7)
@sfx
def door_metal_open(): return pk(room(mix((ev(67605, 0, .25), .5, 0), (cut(429130, 0, 1.3), .7, .06)), .7, .25), .7)
@sfx
def door_metal_close(): return pk(room(bp(ev(369924, 0, 1.2), 45, 7000), .9, .3), .85)
@sfx
def door_locked(): h = bp(ev(232763, 0, .22), 120); return pk(room(mix((h, 1, 0), (sp(h, 1.12), .8, .21), (bp(ev(151089, 0, .3), 60, 900), .5, .34)), .35, .14), .6)
@sfx
def knock(): x = bp(ev(336391, 0, .3), 50, 5000); return pk(room(mix((x, .9, 0), (sp(ev(336391, 1, .3), .97), 1, .26), (ev(336391, 2, .3), .85, .51), (sp(x, .95), 1, .80)), .5, .22), .9)
@sfx
def tap(): a = bp(ev(144943, 0, .22), 90, 4000); return pk(mix((a, .7, 0), (sp(a, 1.04), .75, .24), (sp(a, .97), 1, .50)), .6)
@sfx
def thud(): return pk(room(mix((bp(sp(ev(164585, 0, .6), .7), 35, 1800), 1, 0), (bp(ev(164582, 0, .3), 100, 3000), .3, 0)), .5, .2), .9)
@sfx
def thud_soft(): return pk(room(bp(sp(ev(164583, 0, .5), .62), 30, 620), .5, .2), .7)
@sfx
def cardboard(): return pk(cut(334214, .3, 1.6), .55)
@sfx
def tear(): return pk(cut(422727, .0, 1.3), .55)
@sfx
def paper(): return pk(bp(cut(211246, 0, .7), 200), .4)
@sfx
def leather(): return pk(mix((cut(127555, 0, 1.1), .6, 0), (bp(ev(68139, 0, .3), 1500), .10, .35)), .5)
@sfx
def chair(): return pk(room(bp(cut(188204, .1, .9), 70, 5000), .35, .12), .55)
@sfx
def spoon(): return pk(cut(376862, .2, 1.5), .45)
@sfx
def switch(): return pk(room(mix((ev(414763, 0, .1), .8, 0), (modal([1900, 2850], [.006, .004], .05), .3, .0), (modal([240], [.02], .1), .4, .004)), .25, .16), .55)
@sfx
def relay(): return pk(room(mix((ev(67605, 0, .12), 1, 0), (modal([420, 1310, 2650], [.03, .02, .01], .15), .3, .002)), .6, .3), .5)
@sfx
def torch(): return pk(mix((ev(406618, 0, .09), 1, 0), (modal([2300, 3700], [.004, .003], .04), .3, .035)), .5)
@sfx
def key(): return pk(ev(348238, 0, .2), .5)
@sfx
def keys(): return pk(cut(417549, .3, 1.7), .4)
@sfx
def keys_jingle(): return pk(room(cut(68139, 0, .9), .3, .1), .45)
@sfx
def hangup(): return pk(ev(422649, 0, .5), .55)
@sfx
def clip(): return pk(mix((bp(ev(67605, 1, .12), 700), 1, 0), (modal([3100, 4700], [.02, .012], .08), .25, .004)), .5)
@sfx
def valve(): return pk(room(cut(104367, .1, .9), .6, .2), .5)
@sfx
def panel(): return pk(room(mix((bp(cut(104008, .1, .9), 60, 3500), .8, 0), (bp(ev(164585, 0, .3), 50, 900), .5, .7)), .5, .2), .7)
@sfx
def brush(): return pk(bp(cut(104006, .1, 1.0), 200, 5000), .35)
@sfx
def scrape(): return pk(room(bp(sp(cut(104008, .1, 1.6), .55), 40, 2600), 1.1, .35), .75)
@sfx
def scrape_big(): return pk(room(mix((bp(sp(cut(104008, .3, 1.4), .45), 35, 2200), 1, 0), (bp(sp(ev(164585, 0, .5), .6), 30, 900), 1, 2.1)), 1.4, .4), .9)
@sfx
def screw(): return pk(mix((bp(sp(cut(93782, .1, .8), 1.25), 900, 8000), .28, 0), (bp(cut(181634, .2, .6), 600), .25, .1)), .3)
@sfx
def screw_drop(): return pk(room(ev(324760, 2, .8, .4), .9, .3), .45)
@sfx
def plate_drop(): return pk(room(mix((ev(209772, 0, .5), .4, 0), (modal([212, 487, 760, 1194, 1722, 2410], [.5, .35, .3, .2, .15, .1], 1.4), .5, 0), (ev(369924, 0, .6), .6, .01), (modal([212, 487, 790, 1230], [.2], .6), .22, .23)), 1.2, .35), .85)
@sfx
def ladder(): x = cut(233065, .2, 2.4); return pk(room(bp(x, 60, 5000), 1.0, .3), .55)
@sfx
def hatch(): return pk(room(mix((bp(cut(376477, .2, 1.0), 60, 4500), .5, 0), (bp(sp(ev(216872, 0, .5), .8), 40, 1800), .6, .95)), .5, .2), .7)
@sfx
def hatch_push(): return pk(room(mix((bp(sp(ev(216872, 0, .5), .66), 35, 1500), 1, 0), (bp(ev(336486, 0, .25), 80, 2600), .5, .01), (bp(ev(68139, 1, .2), 1800), .05, .05)), .4, .18), .95)
@sfx
def wood_slide(): return pk(room(bp(sp(cut(168256, .1, 1.3), .7), 50, 3200), .5, .22), .7)
@sfx
def ice_crack(): return pk(room(mix((bp(ev(177214, 0, .7), 80), .7, 0), (ev(164472, 0, .8), 1, .02), (bp(cut(263905, 0, 1.0), 900), .3, .35)), 1.3, .25, 5000), .85)
@sfx
def truck_door(): return pk(room(bp(ev(404300, 0, .8), 45, 5000), .3, .12, 2500), .75)
@sfx
def truck_arrive():
    x = bp(cut(433866, 0, None), 35, 5000)[:int(6 * SR)]; g_ = bp(raw(422743), 200, 6000); g_ = np.tile(g_, 1 + len(x) // len(g_))[:len(x)]; n = len(x); k = np.linspace(0, 1, n); return pk(mix((x * (.12 + .88 * k ** 1.6), 1, 0), (g_ * k * .5, .5, 0)), .8)
@sfx
def truck_leave():
    x = bp(cut(328224, 0, None), 35, 5000)[:int(7 * SR)]; n = len(x); k = np.linspace(0, 1, n); return pk(fade(x * np.clip(1.25 - 1.15 * k, 0, 1), .01, 1.5), .8)
@sfx
def crank(): x = bp(cut(434660, 0, 1.4), 40, 6000); return pk(fade(x, .02, .4), .7)
@sfx
def gen_start(): x = cut(431478, 0, 4.0); return pk(fade(bp(x, 38, 6000), .01, .9), .85)
@sfx
def bird(): return pk(room(cut(164483, 0, 2.5, 900), 1.4, .15, 6000), .5)
@sfx
def sledge_1(): return pk(room(mix((bp(sp(ev(344438, 0, .8), .85), 35), 1, 0), (bp(sp(ev(164585, 0, .7), .5), 28, 400), .9, 0)), .7, .25), .97)
@sfx
def sledge_2(): return pk(room(mix((bp(sp(ev(344438, 1, .8), .8), 35), 1, 0), (bp(sp(ev(164585, 0, .7), .52), 28, 400), .9, 0), (ev(164472, 0, .5), .35, .04)), .7, .25), .97)
@sfx
def sledge_3(): return pk(room(mix((bp(sp(ev(344438, 2, .9), .88), 35), 1, 0), (bp(sp(ev(164585, 0, .7), .5), 28, 400), .9, 0), (ev(354097, 0, .8), .55, .05)), .7, .25), .97)
@sfx
def sledge_break(): return pk(room(mix((bp(sp(ev(344438, 0, 1.0), .72), 30), 1, 0), (ev(354097, 0, 1.3), .8, .03), (sp(ev(354097, 1, 1.2), .7), .6, .2), (ev(349264, 0, 1.3), .6, .35), (sp(ev(349264, 1, 1.4), .8), .4, .8), (bp(sp(ev(164585, 0, .8), .45), 25, 300), 1, 0)), 1.0, .3), .98)
@sfx
def tape_on(): return pk(mix((ev(202909, 0, .15), 1, 0), (modal([310, 900], [.03, .015], .1), .4, .01)), .55)
@sfx
def tape_off(): return pk(mix((sp(ev(202909, 1, .15), .9), 1, 0), (modal([260, 700], [.04, .02], .12), .5, 0)), .6)
# ---- electronics, synthesised
@sfx
def ear_pop(): return pk(modal([92, 141], [.05, .03], .4) + nz(.4, 100, 900) * np.exp(-t_(.4) / .01) * .2, .5)
@sfx
def glasses_on(): return pk(mix((bp(ev(67605, 1, .08), 1500), .5, 0), (tone([1174], .09) * np.exp(-t_(.09) / .03), .22, .12), (tone([1568], .16) * np.exp(-t_(.16) / .05), .22, .20)), .3)
@sfx
def glasses_off(): return pk(mix((tone([1174], .12) * np.exp(-t_(.12) / .04), .2, 0), (bp(ev(67605, 0, .08), 1200), .5, .10)), .28)
@sfx
def chime(): return pk(mix((modal([880, 2640], [.35, .1], 1.2, [1, .12]), 1, 0), (modal([1318.5, 3955], [.5, .1], 1.3, [1, .1]), .9, .14)), .4)
@sfx
def sent(): return pk(fade(signal.chirp(t_(.16), 500, .16, 1150) * np.hanning(int(.16 * SR)), .002, .05), .3)
@sfx
def buzz(): t = t_(.42); return pk(fade(bp(signal.square(2 * np.pi * 155 * t) * .5 + np.sin(2 * np.pi * 155 * t), 90, 900), .01, .05), .4)
@sfx
def radio_click(): return pk(fade(nz(.13, 500, 2800), .001, .03) * .6 + 0, .35)
@sfx
def power_down():
    t = t_(2.6); f = 120 * np.exp(-t / 1.3); ph = 2 * np.pi * np.cumsum(f) / SR; h = (np.sin(ph) + .5 * np.sin(2 * ph) + .25 * np.sin(3 * ph)) * np.exp(-t / .75); return pk(room(mix((bp(sp(ev(67605, 0, .2), .6), 60), 1, 0), (bp(sp(ev(164582, 0, .4), .7), 40, 1200), .8, 0), (h, .42, .02)), 1.1, .3), .8)
for d, f in (('9', (852, 1477)), ('1', (697, 1209))): S['dtmf_' + d] = lambda f=f: fade(tone(f, .16) * .5, .004, .01)

# ---- loops
@lp
def wind_out(): return rms(loop(chain([400992, 180328, 135780], 45, 6000), 45, 3), -24)
@lp
def wind_in(): return rms(loop(chain([182900, 182898, 182902, 182899, 182904], 40, 900), 45, 3), -27)
@lp
def room_tone(): return rms(loop(brown(16) + nz(16, 200, 2400) * .012 + .05 * tone([60, 120], 16), 14), -40)
@lp
def big_room(): return rms(loop(bp(raw(362431), 35, 1600), 18, 2) + 0, -34)
@lp
def vault(): x = loop(bp(raw(362429), 30, 700), 18, 2); n = len(x) / SR; return rms(x + .5 * np.std(x) * (tone([54.0, 60.0], n)) * (1 + .3 * np.sin(2 * np.pi * t_(n) * 2 / n)), -31)
@lp
def den(): x = loop(brown(16), 14); n = len(x) / SR; h = round(60 * n) / n; return rms(x + .7 * np.std(x) * (tone([h, 2 * h, 3 * h], n)) + bp(R.standard_normal(len(x)), 1200, 5000) * .01 * np.std(x), -32)
@lp
def dispatch(): return rms(loop(bp(raw(329546), 60, 5000), 14, 2), -36)
@lp
def ring():
    t = t_(2.0); w = np.where((t % .1) < .05, np.sin(2 * np.pi * 1050 * t), np.sin(2 * np.pi * 1330 * t)); return cat(fade(bp(w, 300, 5000) * .34, .005, .03)[:int(1.1 * SR)] * 1, sil(1.9))
@lp
def line(): x = loop(nz(9, 300, 3200) * .02 + brown(9) * .02, 8); return rms(x + .1 * np.std(x) * tone([60, 180], len(x) / SR), -42)
@lp
def fridge(): return rms(loop(bp(raw(433860), 45, 3500), 14, 2), -31)
@lp
def heater():
    x = loop(brown(12) * .5 + nz(12, 300, 1500) * .02, 11); x = x / np.std(x) * .012; k = pk(bp(ev(414763, 0, .05), 1200), 1)
    for t in (.7, 1.9, 2.3, 4.6, 6.2, 6.5, 8.8, 9.9): i = int(t * SR); x[i:i + len(k)] += sp(k, R.uniform(.8, 1.2))[:len(k)][: len(x[i:i + len(k)])].copy().__class__(0) if False else np.pad(sp(k, R.uniform(1.0, 1.3)), (0, len(k)))[:len(k)] * R.uniform(.05, .16)
    return x
@lp
def tube(): n = 6; f = 120; x = sum(np.sin(2 * np.pi * f * k * t_(n) + k * k) / k ** .8 for k in range(1, 14)); return rms(bp(x, 200, 3000) + nz(n, 2000, 6000) * .1, -36)
@lp
def kettle_low(): return rms(loop(bp(raw(94210)[:int(14 * SR)], 80, 5000), 7, 1), -30)
@lp
def kettle_boil(): return rms(loop(bp(raw(376753), 60, 7000), 7, 1), -23)
@lp
def water(): return rms(loop(bp(raw(32920), 80, 9000), 7, 1), -25)
@lp
def drip(): return pk(room(cat(*[sp(loop(bp(raw(422873), 200), 3, .3), r) for r in (1, .9, 1.07, .94)]), .6, .25)[:int(11 * SR)], .4)
@lp
def videocall(): return rms(loop(bp(brown(9) * .4 + nz(9, 400, 2500) * .02, 200, 3400), 8), -44)
@lp
def tone_(): return tone([350, 440], 4) * .22
@lp
def generator(): return rms(loop(bp(raw(367175), 38, 6000), 10, 1.2), -21)
@lp
def tape(): x = loop(nz(9, 700, 7000), 8); n = len(x) / SR; return rms(x * (1 + .15 * np.sin(2 * np.pi * t_(n) * 7 / n)) + .3 * np.std(x) * tone([60], n), -36)

def write(kind, name, x):
    x = np.nan_to_num(x); p = np.abs(x).max(); x = x / p * .97 if p > .97 else x; b = io.BytesIO(); sf.write(b, x.astype(np.float32), SR, format='WAV', subtype='FLOAT'); d = f'{OUT}/{kind}'; os.makedirs(d, exist_ok=True)
    ext, enc = ('ogg', ['-c:a', 'libvorbis', '-q:a', '3']) if kind == 'loop' else ('mp3', ['-c:a', 'libmp3lame', '-b:a', '80k'])
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '-', *enc, f'{d}/{name}.{ext}'], input=b.getvalue(), check=True); return x
if __name__ == '__main__':
    bad = []
    for kind, D in (('sfx', S), ('loop', L)):
        for n, f in D.items():
            nm = n.rstrip('_') if n == 'tone_' else n
            if ONLY and nm not in ONLY: continue
            try: x = write(kind, nm, f()); print(f'{kind}/{nm:16s} {len(x) / SR:5.2f}s peak {np.abs(x).max():.2f} rms {20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9):6.1f} head {np.abs(x[:int(.05 * SR)]).max():.2f}', flush=True)
            except Exception as e: bad.append(nm); print('FAIL', nm, type(e).__name__, e, flush=True)
    p = os.path.join(os.path.dirname(__file__), 'credits.json'); old = json.load(open(p)) if os.path.exists(p) else {}; old.update(USED); json.dump(old, open(p, 'w'), indent=1, sort_keys=True); print('failed:', bad)
