import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { Assets } from './assets';
import { LightRig, ProbeField, ZoneLight, patchBaked } from '../render/lighting';

export interface ZoneDef {
  name: string;
  glb: string;
  groups: string[];
  lm: string[];
  /** peak irradiance of each lightmap; they are stored normalised so dim ones keep their precision */
  gain?: [number, number, number];
  /** metres, three.js space */
  box: [number, number, number, number, number, number][];
  /** zones that can be seen from here */
  sees: string[];
}
export interface LevelDef {
  /** every texture file the level uses, for prefetching */
  tex?: string[];
  name: string;
  zones: ZoneDef[];
  collision: string;
  probes: string;
  markers: Record<string, { p: [number, number, number]; r: number; [k: string]: any }>;
}

/** A movable or switchable thing exported on its own node: a door, a kettle, the purse. */
export class Prop {
  readonly cube = Array.from({ length: 6 }, () => new THREE.Vector3());
  readonly home = new THREE.Vector3();
  readonly homeQ = new THREE.Quaternion();
  constructor(
    readonly name: string,
    readonly node: THREE.Object3D,
    readonly zone: string,
  ) {
    this.home.copy(node.position);
    this.homeQ.copy(node.quaternion);
  }
}

class Zone {
  root = new THREE.Group();
  dyn = new THREE.Group();
  loaded: Promise<void> | null = null;
  ready = false;
  light: ZoneLight;
  constructor(
    readonly def: ZoneDef,
    rig: LightRig,
  ) {
    this.light = new ZoneLight(rig, def.groups, def.gain); this.light.indoor = def.name !== 'ext';
    this.root.visible = this.dyn.visible = false;
  }
  contains(p: THREE.Vector3) {
    return this.def.box.some((b) => p.x >= b[0] && p.x <= b[3] && p.y >= b[1] && p.y <= b[4] && p.z >= b[2] && p.z <= b[5]);
  }
}

/** The yard used to be shut in by five unseen walls. The road goes out through them now. */
function openYard(g: THREE.BufferGeometry) {
  const W = [[-9.1, -21, -8.7, 23], [21.9, -21, 22.3, 23], [-9.1, 13.1, 22.3, 13.5], [-9.1, -1.8, -0.2, -1.4], [12.7, -1.8, 22.3, -1.4]], p = g.attributes.position, idx = g.index!, keep: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const t = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)], y = t.map((k) => p.getY(k));
    const wall = Math.min(...y) < -0.9 || Math.max(...y) > 3.9;
    if (!(wall && W.some((w) => t.every((k) => p.getX(k) > w[0] && p.getZ(k) > w[1] && p.getX(k) < w[2] && p.getZ(k) < w[3])))) keep.push(...t);
  }
  g.setIndex(keep); return g;
}

/** One place: zones that stream in, collision, probes, named markers and movable props. */
export class Level {
  readonly scene = new THREE.Group();
  readonly zones = new Map<string, Zone>();
  readonly props = new Map<string, Prop>();
  readonly probes = new ProbeField();
  bvh!: MeshBVH;
  markers: LevelDef['markers'] = {};
  current = '';
  private emitters: { m: THREE.MeshStandardMaterial; g: string; p: number }[] = [];
  private lastVersion = -1;
  /** snow outside; by April the same ground is last year's grass */
  private ground: THREE.MeshStandardMaterial[] = [];
  thaw(on: boolean) { for (const m of this.ground) m.color.set(on ? (m.name === 'snow' ? '#7f7a4a' : '#6b5d43') : '#ffffff'); }
  /** materials that a canvas draws into, by slot name */
  readonly screens = new Map<string, THREE.MeshStandardMaterial[]>();

  constructor(
    readonly def: LevelDef,
    private a: Assets,
    readonly rig: LightRig,
    env: THREE.Texture,
  ) {
    this.markers = def.markers;
    for (const z of def.zones) {
      const zn = new Zone(z, rig);
      zn.light.uniforms.uEnvN.value = env;
      this.zones.set(z.name, zn);
      this.scene.add(zn.root, zn.dyn);
    }
  }

  static async open(name: string, a: Assets, rig: LightRig, env: THREE.Texture) {
    const def = await a.json<LevelDef>(`levels/${name}.json`);
    const l = new Level(def, a, rig, env);
    const [col, probes] = await Promise.all([a.glb('levels/' + def.collision), a.json<any[]>('levels/' + def.probes)]);
    let geo: THREE.BufferGeometry | null = null;
    col.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) geo = m.geometry;
    });
    // collision is exported unquantised in world space
    l.bvh = new MeshBVH(name === 'exchange' ? openYard(geo!) : geo!);
    l.probes.add(probes);
    return l;
  }

  /** Load zones together. Progress counts each zone's geometry as half of it and its textures as the rest. */
  load(names: string[], onProgress?: (f: number) => void) {
    const f = names.map(() => 0);
    return Promise.all(names.map((n, i) => this.loadZone(this.zones.get(n)!, (x) => { f[i] = x; onProgress?.(f.reduce((a, b) => a + b, 0) / f.length); }).then(() => { f[i] = 1; onProgress?.(f.reduce((a, b) => a + b, 0) / f.length); })));
  }
  get ready() { return [...this.zones.values()].every((z) => z.ready); }

  /** Material for things that are not part of the bake: people, held items. */
  litMaterial(name: string, cube: THREE.Vector3[], pending: Promise<unknown>[] = []) {
    const m = this.a.material(name, pending);
    const z = this.zones.values().next().value as Zone;
    patchBaked(m, 'probe', z.light, cube);
    return m;
  }

  private loadZone(z: Zone, onProgress?: (f: number) => void): Promise<void> {
    return (z.loaded ??= (async () => {
      const pend: Promise<unknown>[] = [];
      const gltf = await this.a.glb('levels/' + z.def.glb);
      onProgress?.(0.4);
      const cache = new Map<string, THREE.MeshStandardMaterial>();
      const nodes = [...gltf.scene.children];
      for (const node of nodes) {
        const kind = (node.userData.kind as string) ?? 'dyn';
        let prop: Prop | null = null;
        if (kind === 'dyn') {
          prop = new Prop(node.name, node, z.def.name);
          this.props.set(node.name, prop);
        }
        node.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mn = (mesh.material as THREE.Material).name;
          const key = kind === 'dyn' ? kind + node.name + mn : kind + mn;
          let m = cache.get(key);
          if (!m) {
            m = this.a.material(mn, pend);
            patchBaked(m, kind === 'lm' ? 'lm' : kind === 'vc' ? 'vc' : 'probe', z.light, prop?.cube);
            const d = m.userData.def;
            if (d.emit) this.emitters.push({ m, g: d.emit, p: d.emitPower ?? 1 });
            if (d.canvas) this.screens.set(d.canvas, [...(this.screens.get(d.canvas) ?? []), m]);
            if (mn.startsWith('snow')) this.ground.push(m);
            cache.set(key, m);
          }
          mesh.material = m;
          mesh.castShadow = !m.transparent;
          mesh.receiveShadow = true;
          if (kind !== 'dyn') {
            mesh.matrixAutoUpdate = false;
            mesh.updateMatrix();
          }
        });
        (kind === 'dyn' ? z.dyn : z.root).add(node);
      }
      z.def.lm.forEach((f, i) =>
        pend.push(
          this.a.texture('levels/' + f, false, false).then((t) => {
            t.generateMipmaps = false;
            t.minFilter = THREE.LinearFilter;
            t.flipY = false;
            t.needsUpdate = true;
            z.light.uniforms['uLm' + i].value = t;
          }),
        ),
      );
      let n = 0;
      await Promise.all(pend.map((p) => p.then(() => onProgress?.(0.4 + (0.6 * ++n) / pend.length))));
      z.ready = true;
      this.lastVersion = -1;
    })());
  }

  zoneAt(p: THREE.Vector3) {
    const c = this.zones.get(this.current);
    // outdoors is everywhere the rooms are not, so it only counts when no room does
    if (this.current !== 'ext' && c?.contains(p)) return this.current;
    for (const z of this.zones.values()) if (z.def.name !== 'ext' && z.contains(p)) return z.def.name;
    if (this.zones.get('ext')?.contains(p)) return 'ext';
    // past the edge of the baked ground is still outdoors
    return this.zones.has('ext') && (p.x < -25 || p.x > 35 || Math.abs(p.z) > 30) ? 'ext' : this.current;
  }

  update(eye: THREE.Vector3) {
    const n = this.zoneAt(eye);
    if (n !== this.current) {
      this.current = n;
      const s = new Set([n, ...(this.zones.get(n)?.def.sees ?? [])]);
      for (const z of this.zones.values()) z.root.visible = z.dyn.visible = z.ready && s.has(z.def.name);
      for (const k of s) void this.loadZone(this.zones.get(k)!).then(() => this.refreshVisible());
    }
    if (this.rig.version !== this.lastVersion) {
      this.lastVersion = this.rig.version;
      for (const z of this.zones.values()) z.light.update();
      for (const e of this.emitters) { const w = this.rig.get(e.g); e.m.emissiveIntensity = w < 0.18 ? 0 : w * e.p; } // below that it is not the lamp, it is what her eyes make of the dark
      for (const p of this.props.values()) this.relight(p);
    }
  }

  private refreshVisible() {
    const s = new Set([this.current, ...(this.zones.get(this.current)?.def.sees ?? [])]);
    for (const z of this.zones.values()) z.root.visible = z.dyn.visible = z.ready && s.has(z.def.name);
  }

  private tmp = new THREE.Vector3();
  relight(p: Prop) {
    p.node.getWorldPosition(this.tmp);
    this.tmp.y += 0.1;
    this.probes.sample(this.tmp, this.rig, p.cube);
  }

  prop(n: string): Prop {
    const p = this.props.get(n);
    if (!p) throw new Error('No prop ' + n);
    return p;
  }

  marker(n: string) {
    const m = this.markers[n];
    if (!m) throw new Error('No marker ' + n);
    return { pos: new THREE.Vector3(...m.p), yaw: m.r, ...m };
  }

  dispose() {
    this.scene.removeFromParent();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
    for (const z of this.zones.values()) for (const k of ['uLm0', 'uLm1', 'uLm2']) (z.light.uniforms[k].value as THREE.Texture | null)?.dispose();
  }
}
