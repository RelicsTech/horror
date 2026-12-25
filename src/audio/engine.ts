import * as THREE from 'three';
import { Assets } from '../core/assets';

/**
 * Everything the player hears passes through Erin's ear.
 *
 *   world sources -> occlusion low-pass -> HRTF panner -> [ear low-pass] -> master
 *   narration, UI, prologue / final recording -> master directly
 *
 * `hearing` 0 is what she has left (vowels and hum), 1 is the hearing she lost.
 */
export type Bus = 'voice' | 'sfx' | 'amb' | 'music';

export interface VoiceMeta {
  /** seconds */
  d: number;
  /** mouth openness at 30 Hz, 0..9 per character */
  env: string;
  /** word start times in centiseconds */
  w?: number[];
}

export interface PlayOpts {
  bus?: Bus;
  at?: THREE.Object3D | THREE.Vector3;
  gain?: number;
  loop?: boolean;
  rate?: number;
  /** 0 clear .. 1 behind a wall */
  muffle?: number;
  /** bypass the ear: narration, interface, telephone in full hearing */
  direct?: boolean;
  ref?: number;
  offset?: number;
  fadeIn?: number;
  /** 'phone' | 'radio' | 'pa' band-limits the source */
  fx?: 'phone' | 'radio' | 'pa';
}

export class Sound {
  done: Promise<void>;
  playing = true;
  t0: number;
  constructor(
    private ctx: AudioContext,
    readonly src: AudioBufferSourceNode,
    readonly gain: GainNode,
    readonly lp: BiquadFilterNode | null,
    readonly pan: PannerNode | null,
    public at: THREE.Object3D | THREE.Vector3 | null,
    readonly base: number,
  ) {
    this.t0 = ctx.currentTime;
    this.done = new Promise((r) => (src.onended = () => ((this.playing = false), r())));
  }
  get time() {
    return this.ctx.currentTime - this.t0;
  }
  fade(to: number, s: number) {
    const g = this.gain.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(to * this.base, t, Math.max(0.01, s / 3));
  }
  stop(fade = 0.15) {
    if (!this.playing) return;
    this.fade(0, fade);
    try { this.src.stop(this.ctx.currentTime + fade * 1.6); } catch { /* already stopped */ }
  }
  setMuffle(m: number) {
    this.lp?.frequency.setTargetAtTime(muffleHz(m), this.ctx.currentTime, 0.15);
  }
}
const muffleHz = (m: number) => 16000 * Math.pow(420 / 16000, THREE.MathUtils.clamp(m, 0, 1));

export class AudioEngine {
  readonly ctx = new AudioContext({ latencyHint: 'interactive' });
  private master = this.ctx.createGain();
  private ear = this.ctx.createBiquadFilter();
  private ear2 = this.ctx.createBiquadFilter();
  private earGain = this.ctx.createGain();
  private buses: Record<Bus, { world: GainNode; direct: GainNode }>;
  private bufs = new Map<string, Promise<AudioBuffer>>();
  private live = new Set<Sound>();
  private tin: { g: GainNode; base: number } | null = null;
  private duck = this.ctx.createGain();
  private under = this.ctx.createGain();
  voices: Record<string, VoiceMeta> = {};
  hearing = 1;
  clearDialogue = false;
  analyser = this.ctx.createAnalyser();

  constructor(private a: Assets) {
    const c = this.ctx;
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.18; lim.knee.value = 8;
    this.master.connect(lim).connect(c.destination);
    lim.connect(this.analyser);
    this.ear.type = this.ear2.type = 'lowpass';
    this.ear.Q.value = this.ear2.Q.value = 0.5;
    this.ear.connect(this.ear2).connect(this.earGain).connect(this.master);
    this.duck.connect(this.ear);
    const mk = (duckable: boolean) => {
      const world = c.createGain(), direct = c.createGain();
      world.connect(duckable ? this.duck : this.ear);
      direct.connect(this.master);
      return { world, direct };
    };
    this.buses = { voice: mk(false), sfx: mk(false), amb: mk(true), music: mk(true) };
    this.under.connect(this.buses.sfx.world);
    this.setHearing(1, 0);
  }

  /** Let a sound that is made rather than played join a bus. */
  into(bus: Bus, n: AudioNode) { n.connect(this.buses[bus].world); }
  /** The same for a noise that goes on and on: it gives way while somebody is talking. */
  drone(n: AudioNode) { n.connect(this.under); }

  /** Browsers only start audio after a gesture. */
  resume() {
    return this.ctx.state === 'suspended' ? this.ctx.resume() : Promise.resolve();
  }
  suspend(on: boolean) {
    void (on ? this.ctx.suspend() : this.ctx.resume());
  }

  volume(bus: Bus | 'master', v: number) {
    const t = this.ctx.currentTime, g = v * v;
    if (bus === 'master') this.master.gain.setTargetAtTime(g, t, 0.03);
    else for (const n of Object.values(this.buses[bus])) n.gain.setTargetAtTime(g, t, 0.03);
  }

  setHearing(h: number, s = 1) {
    this.hearing = h;
    const t = this.ctx.currentTime, k = Math.max(0.01, s / 3);
    const hz = 750 * Math.pow(20000 / 750, h);
    for (const f of [this.ear, this.ear2]) f.frequency.setTargetAtTime(hz, t, k);
    this.earGain.gain.setTargetAtTime(1 + (1 - h) * 0.55, t, k);
    if (this.tin) this.tin.g.gain.setTargetAtTime(this.tin.base * (1 - h), t, k);
  }

  /** A quiet two-partial ring under everything once her hearing goes. */
  tinnitus(level: number) {
    if (!this.tin) {
      const g = this.ctx.createGain();
      g.gain.value = 0;
      g.connect(this.master);
      for (const [f, a] of [[5870, 0.6], [6012, 0.4], [3110, 0.12]]) {
        const o = this.ctx.createOscillator(), og = this.ctx.createGain();
        o.frequency.value = f; og.gain.value = a;
        o.connect(og).connect(g); o.start();
      }
      this.tin = { g, base: level };
    }
    this.tin.base = level;
    this.tin.g.gain.setTargetAtTime(level * (1 - this.hearing), this.ctx.currentTime, 0.6);
  }

  load(id: string) {
    let b = this.bufs.get(id);
    if (!b) {
      b = this.a.buffer(`audio/${id}${id.startsWith("loop/") ? ".ogg" : ".mp3"}`).then((x) => this.ctx.decodeAudioData(x));
      b.catch(() => this.bufs.delete(id));
      this.bufs.set(id, b);
    }
    return b;
  }
  /** Fetch a chapter's lines ahead of time, and let go of the ones that have been said. */
  preload(chapter: string) {
    const want = [chapter];
    for (const k of [...this.bufs.keys()]) if (k.startsWith('voice/') && !want.includes(k.split('.')[1])) this.bufs.delete(k);
    const q = Object.keys(this.voices).filter((id) => want.includes(id.split('.')[1]));
    const next = (): Promise<void> => { const id = q.shift(); return id ? this.load('voice/' + id).then(next, next) : Promise.resolve(); };
    for (let i = 0; i < 3; i++) void next();
  }
  /** Drop decoded voice lines that will not be heard again. */
  forget(prefix: string) {
    for (const k of [...this.bufs.keys()]) if (k.startsWith(prefix)) this.bufs.delete(k);
  }

  async play(id: string, o: PlayOpts = {}): Promise<Sound | null> {
    let buf: AudioBuffer;
    try {
      buf = await this.load(id);
    } catch (e) {
      console.warn('audio', id, e);
      return null;
    }
    const c = this.ctx, src = c.createBufferSource();
    src.buffer = buf; src.loop = !!o.loop; src.playbackRate.value = o.rate ?? 1;
    const base = o.gain ?? 1;
    const g = c.createGain();
    let lp: BiquadFilterNode | null = null, pan: PannerNode | null = null;
    let head: AudioNode = src;
    if (o.fx) {
      const [lo, hi, dr] = o.fx === 'phone' ? [320, 3300, 1.4] : o.fx === 'radio' ? [420, 2900, 2.4] : [260, 3800, 1.6];
      const a = c.createBiquadFilter(), b = c.createBiquadFilter(), sh = c.createWaveShaper(), n = c.createGain();
      a.type = 'highpass'; a.frequency.value = lo; b.type = 'lowpass'; b.frequency.value = hi;
      const cv = new Float32Array(513);
      for (let i = 0; i < 513; i++) cv[i] = Math.tanh(((i - 256) / 256) * dr) / Math.tanh(dr);
      sh.curve = cv; n.gain.value = 0.9;
      head = head.connect(a).connect(b).connect(sh).connect(n);
    }
    if (o.muffle !== undefined || o.at) {
      lp = c.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 0.4; lp.frequency.value = muffleHz(o.muffle ?? 0);
      head = head.connect(lp);
    }
    head = head.connect(g);
    if (o.at) {
      pan = c.createPanner();
      pan.panningModel = 'HRTF'; pan.distanceModel = 'inverse';
      pan.refDistance = o.ref ?? 1.6; pan.rolloffFactor = 1.1; pan.maxDistance = 60;
      head = head.connect(pan);
    }
    const bus = this.buses[o.bus ?? 'sfx'];
    head.connect(o.direct || (this.clearDialogue && o.bus === 'voice') ? bus.direct : bus.world);
    if (o.fadeIn) {
      g.gain.setValueAtTime(0, c.currentTime);
      g.gain.setTargetAtTime(base, c.currentTime, o.fadeIn / 3);
    } else g.gain.value = base;
    const s = new Sound(c, src, g, lp, pan, o.at ?? null, base);
    this.place(s);
    src.start(0, o.offset ?? 0);
    this.live.add(s);
    void s.done.then(() => this.live.delete(s));
    return s;
  }

  private v = new THREE.Vector3();
  private place(s: Sound) {
    if (!s.pan || !s.at) return;
    const p = s.at instanceof THREE.Vector3 ? s.at : s.at.getWorldPosition(this.v);
    s.pan.positionX.value = p.x; s.pan.positionY.value = p.y; s.pan.positionZ.value = p.z;
  }

  private f = new THREE.Vector3();
  update(cam: THREE.Camera) {
    const l = this.ctx.listener, e = cam.matrixWorld.elements;
    this.f.set(-e[8], -e[9], -e[10]);
    if (l.positionX) {
      l.positionX.value = e[12]; l.positionY.value = e[13]; l.positionZ.value = e[14];
      l.forwardX.value = this.f.x; l.forwardY.value = this.f.y; l.forwardZ.value = this.f.z;
      l.upX.value = e[4]; l.upY.value = e[5]; l.upZ.value = e[6];
    }
    for (const s of this.live) if (s.at && !(s.at instanceof THREE.Vector3)) this.place(s);
  }

  duckAmbience(on: boolean) {
    this.duck.gain.setTargetAtTime(on ? 0.55 : 1, this.ctx.currentTime, 0.25);
    this.under.gain.setTargetAtTime(on ? 0.36 : 1, this.ctx.currentTime, 0.3);
  }
  stopAll(fade = 0.4) {
    for (const s of this.live) s.stop(fade);
  }
}
