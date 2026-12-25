"""Raw takes -> shipped voice lines.   finish.py WORK MODELS   (only new or changed takes are processed)
Trims, evens out loudness, encodes, and writes audio/voice.json: d = seconds, env = mouth opening 0-9 at 30 Hz, w = word starts in 1/100 s."""
import sys, os, re, json, glob, subprocess, io, difflib
import numpy as np, soundfile as sf, librosa
from scipy import signal
from faster_whisper import WhisperModel
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
W, MD = sys.argv[1:3]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); OUT = ROOT + '/public/audio/voice'; os.makedirs(OUT, exist_ok=True); SR = 48000
J = ROOT + '/public/audio/voice.json'; meta = json.load(open(J)) if os.path.exists(J) else {}; ST = W + '/finish.json'; seen = json.load(open(ST)) if os.path.exists(ST) else {}
L = {x[0].strip(): x[1].strip() for x in (l.split('|') for l in open(ROOT + '/content/script.txt') if '|' in l and not l.startswith('#'))}
asr = None
# where Denise's line drops out in the prologue: word ranges the caller never got through (see src/story/prologue.ts)
DROP = {'de.p.01': [(2, 99)], 'de.p.02': [(2, 3), (5, 99)], 'de.p.03': [(2, 99)], 'de.p.04': [(1, 2), (4, 6), (10, 17)]}
soft = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())
def save(): json.dump(meta, open(J, 'w'), separators=(',', ':')); json.dump(seen, open(ST, 'w'))
def rms_env(y, hop): n = len(y) // hop; return np.sqrt((y[:n * hop].reshape(n, hop) ** 2).mean(1) + 1e-12)
for f in sorted(glob.glob(W + '/raw/*.wav')):
    id = os.path.basename(f)[:-4]
    if id not in L or seen.get(id) == [os.path.getmtime(f), L[id]]: continue
    x, r = sf.read(f); x = x.mean(1) if x.ndim > 1 else x; x = signal.resample_poly(x, SR, r) if r != SR else x
    c = id.split('.')[0]; x = signal.sosfilt(signal.butter(2, 60 if c in ('da', 'ib', 'lo', 'wa') else 85, 'hp', fs=SR, output='sos'), x)
    e = rms_env(x, 480); on = np.where(e > max(e.max() * .025, 1e-3))[0]; a, b = max(0, on[0] * 480 - 2400), min(len(x), on[-1] * 480 + 7200); x = x[a:b]
    e = rms_env(x, 4800); g = e[e > e.max() * .2]; x = x * (10 ** (-19 / 20) / np.sqrt((g ** 2).mean()))
    # gentle levelling so a whispered end of sentence is not lost, then a soft ceiling
    e = np.interp(np.arange(len(x)), np.arange(len(x) // 2400) * 2400 + 1200, signal.savgol_filter(rms_env(x, 2400), 7, 2) if len(x) > 2400 * 8 else rms_env(x, 2400)); k = np.clip((.11 / np.maximum(e, .03)) ** .28, .75, 1.4); x = x * k; x = np.where(np.abs(x) > .7, np.sign(x) * (.7 + .25 * np.tanh((np.abs(x) - .7) / .25)), x)
    n = 480; x[:n] *= np.linspace(0, 1, n); x[-2400:] *= np.linspace(1, 0, 2400)
    if asr is None: asr = WhisperModel(MD + '/faster-whisper-small.en', device='cpu', compute_type='int8', cpu_threads=2)
    y = librosa.resample(x.astype(np.float32), orig_sr=SR, target_sr=16000); hw = [w for s in asr.transcribe(y, language='en', word_timestamps=True, initial_prompt=L[id])[0] for w in s.words]
    ws = L[id].split(' '); t = [None] * len(ws)
    for m in difflib.SequenceMatcher(None, [soft(w) for w in ws], [soft(w.word) for w in hw], autojunk=False).get_matching_blocks():
        for i in range(m.size): t[m.a + i] = hw[m.b + i].start
    D = len(x) / SR; cum = np.cumsum([0] + [len(w) + 1.5 for w in ws]); known = [(i, v) for i, v in enumerate(t) if v is not None]; xs = [-1e-3] + [i for i, _ in known] + [len(ws)]; ys = [0.03] + [v for _, v in known] + [D - .1]
    t = np.maximum.accumulate(np.interp(np.arange(len(ws)), xs, ys))
    if id in DROP:
        t2 = np.append(t, D); q = signal.sosfilt(signal.butter(2, [380, 3000], 'bp', fs=SR, output='sos'), x) * 1.3; m = np.ones(len(x))
        for i, j in DROP[id]: m[int(max(0, t2[i] - .04) * SR):int((t2[min(j, len(ws))] - .03) * SR)] = .035
        m = np.convolve(m, np.ones(960) / 960, 'same'); h = signal.sosfilt(signal.butter(2, [300, 2600], 'bp', fs=SR, output='sos'), np.random.default_rng(1).standard_normal(len(x))) * .02; x = q * m + h * (1.4 - m)
    # peaks stay 2.5 dB under full scale: low-rate MP3 adds up to 2 dB of its own
    hot = maximum_filter1d(np.abs(x), 480); g = np.minimum(1, .75 / np.maximum(hot, 1e-6)); x = x * minimum_filter1d(uniform_filter1d(g, 480), 3)
    x = np.clip(x, -.79, .79)
    b = io.BytesIO(); sf.write(b, x.astype(np.float32), SR, format='WAV', subtype='FLOAT'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '72k', f'{OUT}/{id}.mp3'], input=b.getvalue(), check=True)
    en = rms_env(signal.sosfilt(signal.butter(2, [150, 4000], 'bp', fs=SR, output='sos'), x), SR // 30); en = np.clip((en / (np.percentile(en, 95) + 1e-6)) ** .7 * 9, 0, 9).round().astype(int)
    meta[id] = dict(d=round(D, 2), env=''.join(map(str, en)), w=[int(v * 100) for v in t]); seen[id] = [os.path.getmtime(f), L[id]]; save(); print(id, round(D, 2), 'matched', len(known), '/', len(ws), flush=True)
save(); print(len(meta), 'lines,', round(sum(m['d'] for m in meta.values())), 's')
