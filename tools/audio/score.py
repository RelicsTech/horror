"""The score: an upright piano, a cello section, a quiet organ, violins without vibrato. All CC0 single notes, arranged here.
   Four syllables run through it (in-au-di-ble): A A G E, usually with one of them missing. It is only whole at the end."""
import sys; sys.argv = sys.argv[:3]
from sounds import *
import re, librosa
NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}; FL = {'Bb': 'A#', 'Eb': 'D#', 'Ab': 'G#', 'E#': 'F'}
def midi(s): m = re.match(r'([A-G][#b]?)(-?\d)', s); n = FL.get(m[1], m[1]); return NOTE[n] + 12 * (int(m[2]) + 1)
KIT = dict(piano=r'^\d+ - ([A-G]#?\d)\.aif$|^Piano\.(mf|pp)\.', cello=r'^Cello Section - vibrato sustain', organ=r'^Organ - quiet', violin=r'^violin arco non vib ([A-G]#?\d)')
bank = {}
def build(inst):
    B = {}
    for i, m in C.items():
        if not re.search(KIT[inst], m['t']): continue
        f = f'{SRC}/wav/{i}.f0'
        if not os.path.exists(f):
            x = raw(i); y = librosa.resample(x[int(np.argmax(env(x) > env(x).max() * .3)):][:int(1.5 * SR)], orig_sr=SR, target_sr=16000)
            f0, v, p = librosa.pyin(y, fmin=32, fmax=2100, sr=16000, frame_length=2048); f0 = f0[~np.isnan(f0)]; open(f, 'w').write(str(float(np.median(f0)) if len(f0) > 6 else 0))
        h = float(open(f).read())
        if h > 0: B[i] = 69 + 12 * np.log2(h / 440)
    return B
def note(inst, n, dur, vel=.6, rel=.4):
    if inst not in bank: bank[inst] = build(inst); print(inst, len(bank[inst]), 'notes', round(min(bank[inst].values())), round(max(bank[inst].values())))
    t = midi(n) if isinstance(n, str) else n; i = min(bank[inst], key=lambda k: abs(bank[inst][k] - t) + (0 if bank[inst][k] <= t + 1 else .4)); x = raw(i); e = env(x); x = x[max(0, int(np.argmax(e > e.max() * .06)) - 300):]; x = sp(pk(x, 1), 2 ** ((t - bank[inst][i]) / 12)); n_ = int((dur + rel) * SR)
    if len(x) < n_ and inst != 'piano':  # hold a bowed note by cross-fading its own middle
        a, b = int(len(x) * .3), int(len(x) * .72); mid = x[a:b]; y = x[:b].copy(); f = min(len(mid) // 3, SR // 3); w = np.sin(np.linspace(0, np.pi / 2, f))
        while len(y) < n_: y = cat(y[:-f], y[-f:] * w[::-1] + mid[:f] * w, mid[f:])
        x = y
    x = x[:n_].copy(); x = x * vel ** 1.4
    if inst == 'piano': x = bp(x, 40, 900 + 5200 * vel ** 1.6)  # felt over the hammers
    else: a = min(len(x) // 3, int(.5 * SR)); x[:a] *= np.linspace(0, 1, a) ** 1.3; x = bp(x, 35, 2600 if inst != 'violin' else 3600)
    r = min(len(x), int(rel * SR)); x[-r:] *= np.linspace(1, 0, r) ** 1.5; return x
def play(ev_, bpm, length, wet=.3, rt=2.6):
    y = np.zeros(int((length + 4) * SR)); h = np.random.default_rng(8)
    for inst, beat, n, d, v in ev_:
        t = beat * 60 / bpm + h.normal(0, .012) + .05; x = note(inst, n, d * 60 / bpm, v * h.uniform(.92, 1.05), {'piano': .7, 'cello': 1.4, 'organ': 1.2, 'violin': 1.6}[inst]); o = max(0, int(t * SR)); g = {'piano': .5, 'cello': .30, 'organ': .20, 'violin': .13}[inst]; x = x[:len(y) - o]; y[o:o + len(x)] += x * g
    return room(y, rt, wet, 3000, .02)[:len(y)]
P, V = 'piano', 'violin'; CE, O = 'cello', 'organ'
def motif(b, v=.5, miss=None, up=0, inst=P): return [(inst, b + o, midi(n) + up, d, v * k) for i, (o, n, d, k) in enumerate(((0, 'A4', 1, .9), (1, 'A4', 1.5, .8), (2.5, 'G4', 1.5, 1), (4, 'E4', 4, .85))) if i != miss]
def ch(b, d, *n, v=.4, inst=CE): return [(inst, b, x, d, v) for x in n]
T = {}
# title: the line with the last syllable gone, over one low fifth that never quite tunes
T['title'] = (sum([ch(b, 15.5, 'D2', 'A2', v=.42) for b in (0, 32)], []) + ch(16, 15.5, 'A#1', 'F2', v=.42) + ch(48, 15, 'G1', 'D2', v=.4) + ch(8, 20, 'D5', v=.4, inst=V) + ch(36, 20, 'E5', v=.38, inst=V)
    + motif(4, .46, 3) + [(P, 12, 'D3', 3, .3)] + motif(18, .42, 2) + [(P, 26, 'F3', 4, .3), (P, 27, 'A#3', 4, .28)] + motif(36, .48, 3) + [(P, 44, 'D3', 3, .3)] + motif(50, .40, 1) + [(P, 58, 'G2', 6, .34)], 52, 74)
# first evening: warmer, a person unpacking
T['dusk'] = (ch(0, 7.5, 'F2', 'C3', v=.36) + ch(8, 7.5, 'D2', 'A2', v=.36) + ch(16, 7.5, 'A#1', 'F2', v=.36) + ch(24, 9, 'C2', 'G2', v=.34)
    + [(P, b, n, 3, .34) for b, n in ((0, 'F3'), (1, 'C4'), (2, 'A4'), (4, 'C4'), (8, 'D3'), (9, 'A3'), (10, 'F4'), (12, 'A3'), (16, 'A#2'), (17, 'F3'), (18, 'D4'), (20, 'F3'), (24, 'C3'), (25, 'G3'), (26, 'E4'), (28, 'G3'))] + motif(3, .5, 3)[:3] + motif(19, .46, 3) + [(P, 30, 'E4', 5, .42)], 58, 38)
# someone reading her own words back: two organ notes a semitone apart, and the room
T['read'] = (ch(0, 24, 'D3', v=.45, inst=O) + ch(10, 22, 'D#3', v=.4, inst=O) + ch(24, 24, 'C#3', v=.45, inst=O) + ch(34, 18, 'D3', v=.45, inst=O) + ch(4, 22, 'D2', v=.4) + ch(28, 22, 'C#2', v=.42) + ch(14, 16, 'A5', v=.36, inst=V) + ch(36, 14, 'G#5', v=.4, inst=V) + [(P, b, 'A4', 3, .3) for b in (8, 9, 30, 31)], 54, 62)
# the round: a low pulse at walking pace, a step late
hunt = ch(0, 31, 'D2', v=.5) + ch(32, 31, 'D#2', v=.5) + ch(64, 31, 'D2', v=.52)
for b in range(0, 96, 4): hunt += [(P, b, 'D1', 1.6, .62), (P, b + 1.6, 'D1', 1.4, .42)]
for b, n in ((10, 'G#4'), (26, 'A4'), (42, 'A#4'), (58, 'G#4'), (74, 'A4'), (90, 'D#5')): hunt += ch(b, 9, n, v=.42, inst=V) + ch(b + 2, 7, midi(n) + 1, v=.36, inst=V)
T['hunt'] = (hunt, 66, 90)
# the call: it has to hold for as long as she does
call = []
for k, (a, b_, c) in enumerate((('D2', 'A2', 'F3'), ('D2', 'A2', 'G3'), ('A#1', 'F2', 'D3'), ('A#1', 'F2', 'E3'), ('G1', 'D2', 'A#2'), ('A1', 'E2', 'C#3'), ('A1', 'E2', 'D3'), ('A1', 'E2', 'C#3'))): call += ch(k * 8, 7.6, a, b_, c, v=.42 + k * .035) + ch(k * 8, 7.6, midi(a) + 12, v=.3 + k * .04, inst=O) + [(P, k * 8 + j, a, 1.5, .34 + k * .03) for j in range(0, 8, 2)]
for k, u in ((2, 0), (4, 3), (6, 5)): call += [(V, b, n, d, v) for _, b, n, d, v in motif(k * 8, .5, None, 12 + (0 if k < 6 else 0))]
T['call'] = (call, 62, 66)
# after: all four syllables, and the chord underneath finally moves
aft = []
for r in (0, 32):
    for k, (lo_, a, b_) in enumerate((('F2', 'C3', 'A3'), ('D2', 'A2', 'F3'), ('A#1', 'F2', 'D3'), ('C2', 'G2', 'E3'))): aft += ch(r + k * 8, 7.7, lo_, a, b_, v=.40 + (.05 if r else 0)) + [(P, r + k * 8 + o, midi(n), 4, .36) for o, n in ((0, lo_), (1, a), (2, b_), (4, a))]
aft += motif(2, .56) + motif(10, .5, None, -2)[:0] + [(P, 18, 'A#4', 1, .5), (P, 19, 'A4', 1.5, .5), (P, 20.5, 'G4', 1.5, .5), (P, 22, 'F4', 4, .46), (P, 26, 'E4', 1, .42), (P, 27, 'G4', 4, .5)] + motif(34, .64) + [(P, 42, 'C5', 1, .6), (P, 43, 'A4', 1.5, .56), (P, 44.5, 'F4', 3, .54), (P, 50, 'A#4', 1, .56), (P, 51, 'A4', 1.5, .52), (P, 52.5, 'G4', 1.5, .5), (P, 54, 'F4', 3, .48), (P, 58, 'E4', 1.5, .46), (P, 59.5, 'G4', 3, .46)]
aft += ch(32, 15, 'C5', v=.36, inst=V) + ch(48, 15, 'D5', v=.36, inst=V) + ch(64, 14, 'F2', 'C3', 'A3', v=.4) + [(P, 64, 'F3', 6, .4), (P, 65, 'C4', 6, .36), (P, 66, 'F4', 8, .42), (P, 68, 'A4', 9, .44)]
T['after'] = (aft, 60, 80)
want = os.environ.get('TRACKS', '').split() or T
for n in want: e, bpm, L_ = T[n]; x = play(e, bpm, L_); x = rms(fade(x, .05, 3.0), -23); x = write('music', n, x * min(1, .9 / np.abs(x).max())); print(n, round(len(x) / SR), 's peak', round(float(np.abs(x).max()), 2), flush=True)
p = os.path.join(os.path.dirname(__file__), 'credits.json'); old = json.load(open(p)); old.update(USED); json.dump(old, open(p, 'w'), indent=1, sort_keys=True)
