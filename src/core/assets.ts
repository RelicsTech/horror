import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Every runtime path is resolved against the page, never the domain root. */
export const url = (p: string) => new URL(p, document.baseURI).href;

export interface MatDef {
  /** texture set folder name, if textured */
  t?: string;
  color?: string;
  rough?: number;
  metal?: number;
  normal?: number;
  /** light group that drives this material's glow */
  emit?: string;
  emitColor?: string;
  emitPower?: number;
  alpha?: 'cut' | 'blend';
  opacity?: number;
  double?: boolean;
  /** 'screen' materials are fed by a canvas at runtime */
  canvas?: string;
  spec?: number;
  aniso?: number;
}

type Progress = (done: number, total: number) => void;

/** Loads files with byte-accurate progress and shares every texture between zones. */
export class Assets {
  readonly gltf: GLTFLoader;
  readonly ktx2: KTX2Loader;
  mats: Record<string, MatDef> = {};
  private tex = new Map<string, Promise<THREE.Texture>>();
  private texSets: Record<string, string[]> = {};
  maxAniso = 4;
  texBias = 0;

  constructor(r: THREE.WebGLRenderer) {
    this.ktx2 = new KTX2Loader().setTranscoderPath(url('basis/')).detectSupport(r);
    this.gltf = new GLTFLoader().setKTX2Loader(this.ktx2).setMeshoptDecoder(MeshoptDecoder);
  }

  async init() {
    const [m, s] = await Promise.all([this.json<Record<string, MatDef>>('levels/materials.json'), this.json<Record<string, string[]>>('tex/index.json')]);
    this.mats = m;
    this.texSets = s;
  }

  async json<T>(p: string): Promise<T> {
    const r = await this.fetch(p);
    return r.json();
  }

  /** Retries transient failures; a dropped connection should not end the night. */
  async fetch(p: string, tries = 4): Promise<Response> {
    for (let i = 0; ; i++) {
      try {
        const r = await fetch(url(p));
        if (!r.ok) throw new Error(`${r.status} ${p}`);
        return r;
      } catch (e) {
        if (i >= tries - 1) throw e;
        await new Promise((f) => setTimeout(f, 400 * 2 ** i));
      }
    }
  }

  async buffer(p: string, onBytes?: (n: number) => void): Promise<ArrayBuffer> {
    const r = await this.fetch(p);
    if (!onBytes || !r.body) return r.arrayBuffer();
    const rd = r.body.getReader();
    const parts: Uint8Array[] = [];
    let n = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      parts.push(value);
      n += value.length;
      onBytes(value.length);
    }
    const out = new Uint8Array(n);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out.buffer;
  }

  /** Quietly warm the browser cache with what the next chapter needs. */
  prefetch(paths: string[]) {
    const q = [...paths];
    const next = (): Promise<void> => { const p = q.shift(); return p ? fetch(url(p), { priority: 'low' } as RequestInit).then((r) => r.arrayBuffer()).then(next, next) : Promise.resolve(); };
    for (let i = 0; i < 2; i++) void next();
  }

  async glb(p: string, onBytes?: (n: number) => void) {
    return this.gltf.parseAsync(await this.buffer(p, onBytes), url(p.slice(0, p.lastIndexOf('/') + 1)));
  }

  texture(p: string, srgb: boolean, repeat = true): Promise<THREE.Texture> {
    const key = p + (srgb ? '#s' : '');
    let t = this.tex.get(key);
    if (!t) {
      t = (p.endsWith('.ktx2') ? this.ktx2.loadAsync(url(p)) : new THREE.TextureLoader().loadAsync(url(p))).then((x) => {
        x.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        x.wrapS = x.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        x.flipY = false; // glTF UVs run top-down
        x.anisotropy = repeat ? this.maxAniso : 1;
        x.needsUpdate = true;
        return x;
      });
      t.catch(() => this.tex.delete(key));
      this.tex.set(key, t);
    }
    return t;
  }

  /** Build a material by name. Textures stream in and are awaited through `pending`. */
  material(name: string, pending: Promise<unknown>[]): THREE.MeshStandardMaterial {
    const d = this.mats[name] ?? {};
    const m = new THREE.MeshStandardMaterial({
      name,
      color: new THREE.Color(d.color ?? '#ffffff'),
      roughness: d.rough ?? (d.t ? 1 : 0.7),
      metalness: d.metal ?? 0,
      side: d.double ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (d.alpha === 'cut') m.alphaTest = 0.4;
    if (d.alpha === 'blend') {
      m.transparent = true;
      m.opacity = d.opacity ?? 0.3;
      m.depthWrite = false;
    }
    if (d.emit || d.emitPower) {
      m.emissive = new THREE.Color(d.emitColor ?? '#ffffff');
      m.emissiveIntensity = d.emit ? 0 : (d.emitPower ?? 1);
    }
    m.userData.def = d;
    if (d.t) {
      const maps = this.texSets[d.t] ?? [];
      const dir = `tex/${d.t}_`;
      const put = (k: string, srgb: boolean, f: (t: THREE.Texture) => void) => {
        const file = maps.find((x) => x.startsWith(k + '.'));
        if (file) pending.push(this.texture(dir + file, srgb).then((t) => (f(t), (m.needsUpdate = true))));
      };
      put('c', true, (t) => (m.map = t));
      put('n', false, (t) => {
        m.normalMap = t;
        m.normalScale.setScalar(d.normal ?? 1);
      });
      put('r', false, (t) => {
        m.roughnessMap = t;
        if (d.metal) m.metalnessMap = t;
      });
      if (d.emit) put('e', true, (t) => (m.emissiveMap = t));
    }
    return m;
  }

  /** Run jobs with a combined progress callback. */
  static async all(jobs: Promise<unknown>[], cb?: Progress) {
    let d = 0;
    cb?.(0, jobs.length);
    await Promise.all(jobs.map((j) => j.then(() => cb?.(++d, jobs.length))));
  }
}
