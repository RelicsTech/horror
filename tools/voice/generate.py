"""Voice production.
  generate.py refs   WORK MODELS          audition three takes of each designed voice, keep the best
  generate.py lines  WORK MODELS [ids..]  perform the script, check every take by ear-substitutes, keep the best
Takes are scored on word accuracy and recogniser confidence (Whisper), pitch movement, and likeness to the
character's reference. Everything runs locally from installed packages and downloaded weights.
"""
import sys, os, re, json, time, glob
import numpy as np, torch, soundfile as sf, librosa
sys.path.insert(0, os.path.dirname(__file__)); from cast import CAST
DEV = os.environ.get('DEVICE', 'cuda' if torch.cuda.is_available() else 'cpu'); torch.set_num_threads(int(os.environ.get('THREADS', '4')))
mode, W, MD = sys.argv[1:4]; ROOT = os.path.join(os.path.dirname(__file__), '../..')
os.makedirs(W + '/ref', exist_ok=True); os.makedirs(W + '/raw', exist_ok=True)
from voxcpm import VoxCPM
from faster_whisper import WhisperModel
from resemblyzer import VoiceEncoder, preprocess_wav
tts = VoxCPM.from_pretrained(MD + '/VoxCPM2', load_denoiser=False, optimize=False, device=DEV); SR = tts.tts_model.sample_rate
# the model reserves memory for an hour of speech; one line needs a few seconds, and the smaller cache is far quicker on an 8 GB card
m = tts.tts_model; m.config.max_length = CACHE = 1024
for lm in (m.base_lm, m.residual_lm): lm.setup_cache(1, CACHE, m.device, next(lm.parameters()).dtype)
if DEV == 'cuda': torch.cuda.empty_cache(); print('gpu MB', torch.cuda.memory_allocated() >> 20, flush=True)
asr = WhisperModel(MD + '/faster-whisper-small.en', device='cpu', compute_type='int8', cpu_threads=4); enc = VoiceEncoder('cpu', verbose=False)
NUM = {'110': 'one ten', '911': 'nine one one', '9-1-1': 'nine one one', '441': 'four four one', '412': 'four twelve', '4-12': 'four twelve', '1.34': 'one thirty four', '1:34': 'one thirty four', '46': 'forty six', '42': 'forty two', '40': 'forty', '41': 'forty one', '19': 'nineteen', '14': 'fourteen', '9': 'nine', '11': 'eleven', '31': 'thirty one', '2': 'two', '6': 'six', '10': 'ten', '16': 'sixteen', '5': 'five', '7:04': 'seven oh four', '7.04': 'seven oh four', '704': 'seven oh four', '12': 'twelve'}
ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(); TENS = '_ _ twenty thirty forty fifty sixty seventy eighty ninety'.split()
def two(n): return ONES[n] if n < 20 else TENS[n // 10] + (' ' + ONES[n % 10] if n % 10 else '')
def spoken(d):
    """the way people say addresses, units and times: 412 -> four twelve, 1414 -> fourteen fourteen, 7:04 -> seven oh four"""
    if d in NUM: return NUM[d]
    d = re.sub(r'\D', '', d); p = [d] if len(d) < 3 else [d[:-2], d[-2:]]
    if len(d) > 4: return ' '.join(ONES[int(c)] for c in d)
    return ' '.join(two(int(x)) if x[0] != '0' or len(x) < 2 else 'oh ' + ONES[int(x[1])] for x in p)
def norm(s):
    s = s.lower().replace('$', ''); s = re.sub(r'\ba[rd]+[aei]?[dt]h?[eiy]th\b|\bard[aeiy]th\b|\barteth\b', 'ardith', s); s = re.sub(r'\b(aaron|aron|erinn|arin)\b', 'erin', s)  # names the recogniser spells its own way
    s = re.sub(r'[\d][\d:.\-]*\d|\d', lambda m: ' ' + spoken(m[0]) + ' ', s); s = re.sub(r"[^a-z' ]", ' ', s).replace("'", ''); s = re.sub(r'\bhundred and\b', 'hundred', s).replace('alright', 'all right'); return s.replace('okay', 'ok').split()
def wer(a, b):
    a, b = norm(a), norm(b); d = np.arange(len(b) + 1)
    for i, x in enumerate(a):
        p = d.copy(); d[0] = i + 1
        for j, y in enumerate(b): d[j + 1] = min(p[j + 1] + 1, d[j] + 1, p[j] + (x != y))
    return d[-1] / max(1, len(a))
def judge(w, text, ref=None):
    y = librosa.resample(w.astype(np.float32), orig_sr=SR, target_sr=16000); y = y / (np.abs(y).max() + 1e-6) * .8
    seg = list(asr.transcribe(y, beam_size=3, language='en')[0]); hy = ' '.join(s.text for s in seg); sim = 1.0
    conf = float(np.exp(np.mean([s.avg_logprob for s in seg]))) if seg else 0.0
    if ref is not None and len(y) > 11000: sim = float(np.dot(enc.embed_utterance(preprocess_wav(y, 16000)), ref))
    f0, vo, _ = librosa.pyin(y, fmin=60, fmax=400, sr=16000, hop_length=512); f0 = f0[vo] if vo.any() else np.array([100.0])
    var = float(np.std(12 * np.log2(f0 / np.median(f0))))  # semitones: flat readings score low
    return dict(wer=round(wer(text, hy), 3), conf=round(conf, 2), var=round(var, 2), sim=round(sim, 3), f0=round(float(np.median(f0))), hyp=hy.strip(), dur=round(len(y) / 16000, 2))
def say(text, seed, **k): torch.manual_seed(seed); return np.asarray(tts.generate(text=text, cfg_value=k.pop('cfg', 2.0), inference_timesteps=k.pop('steps', 10), **k)).squeeze()
if mode == 'refs':
    out = {}
    for c, (d, t) in CAST.items():
        if os.path.exists(f'{W}/ref/{c}.wav'): continue
        best = None
        for s in (1, 2, 3):
            if best and best[2]: break
            w = say(f'({d}){t}', s); j = judge(w, t); sf.write(f'{W}/ref/{c}_{s}.wav', w, SR)
            sc = j['conf'] * 3 + min(j['var'], 4) * .2 - 6 * j['wer']; print(c, s, json.dumps(j), flush=True)
            
            if best is None or sc > best[0]: best = (sc, w, j['wer'] == 0 and j['conf'] > .8 and j['var'] > 2)
        sf.write(f'{W}/ref/{c}.wav', best[1], SR)
else:
    want = set(sys.argv[4:]); L = [[x.strip() for x in l.split('|')] for l in open(ROOT + '/content/script.txt', encoding='utf8') if '|' in l and not l.startswith('#')]
    J = f'{W}/takes.json'; done = json.load(open(J)) if os.path.exists(J) else {}; refs = {}; pitch = {}
    for id, text, how in L:
        c = id.split('.')[0]
        if want and not any(id.startswith(x) for x in want): continue
        if id in done and not want: continue
        r = f"{W}/ref/{c}.wav"
        if r not in refs: y, q = librosa.load(r, sr=16000); f, v, _ = librosa.pyin(y, fmin=60, fmax=400, sr=16000, hop_length=512); refs[r] = enc.embed_utterance(preprocess_wav(r)); pitch[c] = float(np.median(f[v]))
        best = None
        for k in range(4):
            t0 = time.time(); w = say(f'({how}){text}', 11 + k * 7, reference_wav_path=r, cfg=2.0 if k < 2 else 2.4); j = judge(w, text, refs[r]); off = abs(12 * np.log2(j['f0'] / pitch[c])); n = len(norm(text)); rate = n / max(.3, j['dur'])
            bad = j['wer'] > (.34 if n < 4 else .12) or rate > 4.8 or rate < .55; sc = j['conf'] * 2 + min(j['var'], 4) * .15 + j['sim'] * 3 - j['wer'] * 6 - (2 if bad else 0) - (1.5 if j['sim'] < .70 else 0) - max(0, off - 4) * .35; j.update(seed=11 + k * 7, sc=round(sc, 2))
            print(id, k, 'BAD' if bad else 'ok', json.dumps(j), round(time.time() - t0), flush=True)
            if best is None or sc > best[0]: best = (sc, w, j)
            if not bad and j['sim'] > .74 and j['conf'] > .6 and off < 5 and (j['wer'] == 0 or k > 1): break  # a wrong word or a jump in pitch earns another take
        sf.write(f'{W}/raw/{id}.wav', best[1], SR); done[id] = best[2]; json.dump(done, open(J, 'w'), indent=0)
print('FINISHED', flush=True)
