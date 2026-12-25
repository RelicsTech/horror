import * as THREE from 'three';
import type { Game } from '../game/game';
import type { Sound, VoiceMeta } from '../audio/engine';
import { LightRig, ZoneLight, patchBaked } from '../render/lighting';
import { Arm, Leg, POSES, Pose, V3 } from './poses';

const UP = new THREE.Vector3(0, 1, 0);
const clamp = THREE.MathUtils.clamp;
type Q = THREE.Quaternion;
const STAND: Pose = POSES.stand;

/**
 * A person. Bones carry identity rest rotations, so a pose is a list of directions in body space
 * ("upper arm points down and slightly forward") and the solver turns those into joint rotations.
 * Breathing, weight shift, gaze, blinking and speech are layered on top every frame.
 */
export class Actor {
  solid = true;
  readonly root = new THREE.Group();
  readonly cube = Array.from({ length: 6 }, () => new THREE.Vector3());
  readonly bones: Record<string, THREE.Bone> = {};
  private rest: Record<string, THREE.Vector3> = {};
  private base: Record<string, Q> = {};
  private goal: Record<string, Q> = {};
  private morphs: THREE.Mesh[] = [];
  private face: Record<string, number> = {};
  mood: Record<string, number> = {};
  private rootY = 0;
  private hip = 0;
  pose: Pose = POSES.stand as Pose;
  private rate = 4;
  look: THREE.Object3D | THREE.Vector3 | null = null;
  lookW = 1;
  private gaze = { y: 0, p: 0, ey: 0, ep: 0, sx: 0, sy: 0, next: 0 };
  private blink = { t: 0, next: 2 };
  private t = Math.random() * 20;
  private speech: { s: Sound; m: VoiceMeta } | null = null;
  private path: { pts: THREE.Vector3[]; v: number; done: () => void } | null = null;
  private phase = 0;
  private gait = 0;
  private turnTo: number | null = null;
  onStep: ((p: THREE.Vector3) => void) | null = null;
  /** muffled steps should not play for the one who is meant to be silent */
  quiet = false;
  private legLen = 0.9;

  constructor(readonly name: string, gltf: { scene: THREE.Group }, mat: (n: string) => THREE.Material) {
    this.root.name = 'actor_' + name;
    this.root.add(...[...gltf.scene.children]);
    this.root.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.bones[o.name] = o as THREE.Bone;
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      m.material = mat((m.material as THREE.Material).name);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      if (m.morphTargetInfluences) this.morphs.push(m);
    });
    const w = new THREE.Vector3();
    this.root.updateMatrixWorld(true);
    for (const [n, b] of Object.entries(this.bones)) {
      this.rest[n] = b.getWorldPosition(w).clone();
      this.base[n] = new THREE.Quaternion();
      this.goal[n] = new THREE.Quaternion();
    }
    this.hip = this.bones.root.position.y;
    this.legLen = this.rest.upperleg01_L.y - this.rest.foot_L.y;
    this.solve(this.pose);
    this.snap();
  }

  get pos() { return this.root.position; }
  get yaw() { return this.root.rotation.y; }
  /** yaw uses the player's convention: 0 looks down -z */
  place(p: THREE.Vector3, yaw: number) {
    this.root.position.copy(p);
    this.root.rotation.y = yaw + Math.PI;
    this.path = null; this.turnTo = null;
    this.root.visible = true;
    return this;
  }
  setPose(n: keyof typeof POSES | Pose, seconds = 0.6) {
    this.pose = typeof n === 'string' ? (POSES[n] as Pose) : n;
    this.rate = 3 / Math.max(0.02, seconds);
    this.solve(this.pose);
    if (seconds <= 0) this.snap();
    return this;
  }
  private snap() { for (const k in this.goal) this.base[k].copy(this.goal[k]); this.rootY = this.pose.hip ?? 0; }
  feel(m: Record<string, number>) { this.mood = m; return this; }
  face2(p: THREE.Vector3) { this.turnTo = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); return this; }
  headPos(out = new THREE.Vector3()) { return this.bones.head.getWorldPosition(out).add(new THREE.Vector3(0, 0.08, 0)); }
  hand(side: 'L' | 'R') { return this.bones['wrist_' + side]; }

  walk(pts: THREE.Vector3[], speed = 1.15): Promise<void> {
    return new Promise((r) => (this.path = { pts: pts.map((p) => p.clone()), v: speed, done: r }));
  }
  speak(s: Sound, m: VoiceMeta) { this.speech = { s, m }; }

  // ------------------------------------------------------------ pose solver
  private wq: Record<string, Q> = {};
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private set(b: string, local: Q) {
    const p = this.bones[b].parent!.name;
    this.goal[b].copy(local);
    (this.wq[b] ??= new THREE.Quaternion()).copy(this.wq[p] ?? this.q.identity()).multiply(local);
  }
  /** Rotate bone b so that the segment from b to `tip` points along d. The turn is hinged off the parent. */
  private aim(b: string, tip: string, d: V3, roll = 0) {
    const p = this.bones[b].parent!.name;
    const wp = this.wq[p] ?? new THREE.Quaternion();
    this.a.copy(this.rest[tip]).sub(this.rest[b]).normalize().applyQuaternion(wp);
    this.b.set(...d).normalize();
    const wb = new THREE.Quaternion().setFromUnitVectors(this.a, this.b).multiply(wp);
    if (roll) wb.premultiply(new THREE.Quaternion().setFromAxisAngle(this.b, roll));
    this.set(b, new THREE.Quaternion().copy(wp).invert().multiply(wb));
  }
  private solve(p: Pose) {
    const I = new THREE.Quaternion(), e = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
    this.wq = {};
    const [sx, sy, sz] = p.spine ?? [0, 0, 0];
    this.set('root', p.tilt ? e(...p.tilt) : I);
    for (const s of ['spine05', 'spine04', 'spine03', 'spine02', 'spine01']) this.set(s, e(sx / 5, sy / 5, sz / 5));
    const [nx, ny, nz] = p.neck ?? [0, 0, 0];
    for (const s of ['neck01', 'neck02', 'neck03', 'head']) this.set(s, e(nx / 4, ny / 4, nz / 4));
    for (const s of ['L', 'R'] as const) {
      const f = s === 'L' ? 1 : -1, m = (d: V3): V3 => [d[0] * f, d[1], d[2]];
      const arm: Arm = (s === 'L' ? p.armL : p.armR) ?? p.arm ?? STAND.arm!;
      this.set('clavicle_' + s, e(0, 0, (arm.shrug ?? 0) * f));
      this.set('shoulder01_' + s, I);
      this.aim('upperarm01_' + s, 'lowerarm01_' + s, m(arm.u), (arm.roll ?? 0) * f);
      this.set('upperarm02_' + s, I);
      // the palm decides how far the forearm rolls; the wrist only makes up the rest
      const hand = m(arm.h ?? arm.f), palm = m(arm.palm ?? (arm.f[2] > 0.6 ? [-0.15, -1, 0] : [-1, 0, -0.25]));
      this.aim('lowerarm01_' + s, 'wrist_' + s, m(arm.f)); this.set('lowerarm02_' + s, I); this.aim('wrist_' + s, 'finger3-1_' + s, hand);
      const roll = clamp(this.palmOff(s, hand, palm), -2.2, 2.2);
      this.aim('lowerarm01_' + s, 'wrist_' + s, m(arm.f), roll * 0.4);
      this.set('lowerarm02_' + s, new THREE.Quaternion().setFromAxisAngle(this.a.copy(this.rest['wrist_' + s]).sub(this.rest['lowerarm01_' + s]).normalize(), roll * 0.35));
      this.aim('wrist_' + s, 'finger3-1_' + s, hand);
      this.aim('wrist_' + s, 'finger3-1_' + s, hand, clamp(this.palmOff(s, hand, palm), -0.9, 0.9));
      this.curl(s, arm.curl ?? 0.35, arm.thumb ?? 0.2);
      const leg: Leg = (s === 'L' ? p.legL : p.legR) ?? p.leg ?? STAND.leg!;
      this.aim('upperleg01_' + s, 'lowerleg01_' + s, m(leg.t));
      this.set('upperleg02_' + s, I);
      this.aim('lowerleg01_' + s, 'foot_' + s, m(leg.s));
      this.set('lowerleg02_' + s, I);
      // feet stay flat unless told otherwise
      const wp = this.wq['lowerleg02_' + s];
      this.set('foot_' + s, new THREE.Quaternion().copy(wp).invert().multiply(e(leg.foot ?? 0, (leg.out ?? 0.14) * f, 0)));
      this.set('toe1-1_' + s, I);
      this.set('eye_' + s, I);
    }
  }
  /** Signed angle about the hand's own axis between where the palm faces and where it should. */
  private palmOff(s: string, hand: V3, palm: V3) {
    const r = this.rest, d = new THREE.Vector3(...hand).normalize(), across = new THREE.Vector3().copy(r['finger2-1_' + s]).sub(r['finger5-1_' + s]);
    const n = new THREE.Vector3().copy(r['finger3-1_' + s]).sub(r['wrist_' + s]).cross(across).normalize();
    if (n.y > 0) n.negate(); // at rest the palms face the floor
    n.applyQuaternion(this.wq['wrist_' + s]).projectOnPlane(d);
    const w = new THREE.Vector3(...palm).projectOnPlane(d);
    return Math.atan2(n.clone().cross(w).dot(d), n.dot(w));
  }
  private together(s: string, i: number) {
    const d = (k: number) => new THREE.Vector3().copy(this.rest[`finger${k}-2_${s}`]).sub(this.rest[`finger${k}-1_${s}`]).normalize();
    return new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(d(i), d(3)), i === 1 ? 0.38 : 0.8);
  }
  private curl(s: string, c: number, th: number) {
    const w = this.rest['wrist_' + s], across = this.a.copy(this.rest['finger2-1_' + s]).sub(this.rest['finger5-1_' + s]).normalize().clone();
    const f = s === 'L' ? 1 : -1;
    for (let i = 1; i <= 5; i++) {
      const ax = i === 1 ? new THREE.Vector3().copy(this.rest['finger3-1_' + s]).sub(w).normalize() : across;
      for (let j = 1; j <= 3; j++) {
        const k = i === 1 ? th * (j === 1 ? 0.5 : 0.8) * f : -c * (j === 1 ? 0.8 : 1.1) * (1 + (i - 3) * 0.08) * f;
        const q = new THREE.Quaternion().setFromAxisAngle(ax, k);
        // the base mesh was sculpted with its fingers spread; at rest they lie together
        if (j === 1) q.multiply(this.together(s, i));
        this.set(`finger${i}-${j}_${s}`, q);
      }
    }
  }

  // ------------------------------------------------------------ frame
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private add(b: string, x: number, y: number, z: number) {
    this.bones[b].quaternion.multiply(this.q.setFromEuler(this.e.set(x, y, z, 'YXZ')));
  }
  update(dt: number) {
    if (!this.root.visible) return;
    this.t += dt;
    const p = this.pos;
    // ---- travel
    let moving = 0;
    if (this.path) {
      const g = this.path.pts[0], dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.06) {
        this.path.pts.shift();
        if (!this.path.pts.length) { const f = this.path.done; this.path = null; f(); }
      } else {
        const want = Math.atan2(dx, dz), dy = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
        this.root.rotation.y += dy * (1 - Math.exp(-dt * 7));
        moving = this.path.v * clamp(1.15 - Math.abs(dy) * 0.9, 0.1, 1) * (this.path.pts.length === 1 ? clamp(d / 0.35, 0.35, 1) : 1);
        const s = Math.min(d, moving * dt);
        p.x += (dx / d) * s; p.z += (dz / d) * s;
        p.y += (g.y - p.y) * Math.min(1, s / d);
      }
    } else if (this.turnTo !== null) {
      const dy = Math.atan2(Math.sin(this.turnTo - this.yaw), Math.cos(this.turnTo - this.yaw));
      this.root.rotation.y += clamp(dy, -1, 1) * (1 - Math.exp(-dt * 4));
      if (Math.abs(dy) > 0.25) moving = 0.25;
      if (Math.abs(dy) < 0.01) this.turnTo = null;
    }
    this.gait += (moving - this.gait) * (1 - Math.exp(-dt * 8));
    let k = 1 - Math.exp(-dt * this.rate), drop = this.pose.hip ?? 0;
    if (this.gait > 0.04) {
      const v = this.gait, A = 0.12 + 0.2 * Math.min(v, 1.6), L = this.legLen;
      const ph0 = this.phase;
      this.phase += (dt * v * Math.PI) / (2 * L * Math.sin(A));
      if (!this.quiet && Math.floor(ph0 / Math.PI + 0.5) !== Math.floor(this.phase / Math.PI + 0.5)) this.onStep?.(p);
      const leg = (o: number) => {
        const s = Math.sin(this.phase + o), c = Math.cos(this.phase + o), a = A * s + 0.05, kn = 0.1 + Math.min(1, v) * 0.95 * Math.pow(Math.max(0, c), 1.6);
        const sh = a - kn;
        return { t: [0.03, -Math.cos(a), Math.sin(a)] as V3, s: [0, -Math.cos(sh), Math.sin(sh)] as V3, foot: c > 0 ? 0.3 * c * (s < 0 ? 1 : -0.6) : s < -0.6 ? (-(s + 0.6)) * 1.1 : 0, out: 0.1, y: L * 0.5 * (Math.cos(a) + Math.cos(sh)) };
      };
      const l = leg(0), r = leg(Math.PI), sw = Math.sin(this.phase) * A * 1.05;
      const carry = this.pose.carry ? this.pose : null;
      this.solve({
        spine: [0.05, sw * 0.18, 0], neck: [0, -sw * 0.1, 0],
        armL: carry?.armL ?? { u: [0.13, -1, -sw * 0.8 - 0.02], f: [0.08, -1, -sw * 0.9 + 0.28], curl: 0.5 }, armR: carry?.armR ?? { u: [0.13, -1, sw * 0.8 - 0.02], f: [0.08, -1, sw * 0.9 + 0.28], curl: 0.5 }, legL: l, legR: r,
      });
      k = 1 - Math.exp(-dt * 16);
      drop = Math.max(l.y, r.y) - this.legLen;
    } else if (this.phase) { this.phase = 0; this.solve(this.pose); this.rate = 5; }
    this.rootY += (drop - this.rootY) * k;
    for (const n in this.goal) this.bones[n].quaternion.copy(this.base[n].slerp(this.goal[n], k));

    // ---- alive: breath, shifting weight
    const br = Math.sin(this.t * 1.45), sh = Math.sin(this.t * 0.31) + 0.5 * Math.sin(this.t * 0.17 + 2);
    this.add('spine02', -0.012 * br, 0, 0); this.add('neck01', 0.010 * br, 0, 0);
    this.add('clavicle_L', 0, 0, 0.014 * br); this.add('clavicle_R', 0, 0, -0.014 * br);
    if (!this.pose.still) { this.add('spine05', 0, sh * 0.012, sh * 0.014); this.add('spine01', 0, -sh * 0.01, -sh * 0.012); }
    this.bones.root.position.y = this.hip + this.rootY;

    // ---- gaze
    const g = this.gaze;
    let ty = 0, tp = 0;
    if (this.look && this.lookW > 0) {
      const h = this.bones.head.getWorldPosition(this.a), q = this.look instanceof THREE.Vector3 ? this.b.copy(this.look) : this.look.getWorldPosition(this.b);
      q.sub(h);
      const body = this.yaw + (this.pose.spine?.[1] ?? 0) + (this.pose.neck?.[1] ?? 0) + (this.pose.tilt?.[1] ?? 0);
      const yaw = Math.atan2(q.x, q.z);
      ty = Math.atan2(Math.sin(yaw - body), Math.cos(yaw - body));
      if (Math.abs(ty) > 2.1) ty = 0;
      tp = -Math.atan2(q.y - 0.07, Math.hypot(q.x, q.z)) - (this.pose.spine?.[0] ?? 0) - (this.pose.neck?.[0] ?? 0);
      ty *= this.lookW; tp *= this.lookW;
    }
    if (this.speech) { ty += Math.sin(this.t * 1.7) * 0.03; tp += Math.sin(this.t * 2.3 + 1) * 0.025 + this.open * 0.03; }
    const hy = clamp(ty * 0.82, -1.15, 1.15), hp = clamp(tp * 0.8, -0.5, 0.6), kg = 1 - Math.exp(-dt * 4.2);
    g.y += (hy - g.y) * kg; g.p += (hp - g.p) * kg;
    for (const n of ['neck01', 'neck02', 'neck03', 'head']) this.add(n, g.p / 4, g.y / 4, 0);
    if ((g.next -= dt) < 0) { g.next = 0.5 + Math.random() * 2.2; g.sx = (Math.random() - 0.5) * 0.09; g.sy = (Math.random() - 0.5) * 0.05; }
    const ke = 1 - Math.exp(-dt * 22);
    g.ey += (clamp(ty - g.y + g.sx, -0.5, 0.5) - g.ey) * ke; g.ep += (clamp(tp - g.p + g.sy, -0.3, 0.3) - g.ep) * ke;
    this.add('eye_L', g.ep, g.ey, 0); this.add('eye_R', g.ep, g.ey, 0);

    this.updateFace(dt);
  }

  private open = 0;
  private shape = 0;
  private updateFace(dt: number) {
    let o = 0;
    if (this.speech) {
      const { s, m } = this.speech;
      if (!s.playing) this.speech = null;
      else o = (m.env.charCodeAt(Math.floor(s.time * 30)) - 48 || 0) / 9;
      if (this.open < 0.12 && o > 0.15) this.shape = Math.random();
    }
    o = clamp(o, 0, 1);
    this.open += (o - this.open) * (1 - Math.exp(-dt * 24));
    const b = this.blink;
    b.t += dt;
    if (b.t > b.next) { b.t = 0; b.next = Math.random() < 0.15 ? 0.25 : 1.8 + Math.random() * 4; }
    const bl = b.t < 0.17 ? Math.sin((b.t / 0.17) * Math.PI) : 0;
    const M = this.mood, w: Record<string, number> = { ...M };
    w.open = (M.open ?? 0) + this.open * 0.62;
    w.wide = (M.wide ?? 0) + (this.shape > 0.5 ? this.open * 0.5 : 0);
    w.round = (M.round ?? 0) + (this.shape < 0.3 ? this.open * 0.65 : 0);
    w.press = this.speech ? 0 : (M.press ?? 0);
    w.up = (M.up ?? 0) + (this.speech && this.shape > 0.72 ? 0.35 : 0);
    w.blink = Math.max(bl, M.blink ?? 0);
    for (const n of ['open', 'wide', 'round', 'press', 'smile', 'sad', 'blink', 'squint', 'up', 'down', 'worry']) {
      const quick = n === 'blink' || n === 'open';
      this.face[n] = (this.face[n] ?? 0) + ((w[n] ?? 0) - (this.face[n] ?? 0)) * (quick ? 1 : 1 - Math.exp(-dt * 6));
    }
    for (const m of this.morphs) for (const [n, i] of Object.entries(m.morphTargetDictionary!)) m.morphTargetInfluences![i] = this.face[n] ?? 0;
  }
}

/** Loads people and keeps them lit by the room they are standing in. */
export class Actors {
  readonly all = new Map<string, Actor>();
  private cache = new Map<string, Promise<Actor>>();
  private lit = 0;
  constructor(private g: Game) {}

  /** `solo` people live in their own little scene (the video call) and are lit by fixed values. */
  get(name: string, solo = false): Promise<Actor> {
    let p = this.cache.get(name);
    if (!p) {
      p = (async () => {
        const a = this.g.assets, pend: Promise<unknown>[] = [];
        const gltf = await a.glb(`people/${name}.glb`);
        const zone = new ZoneLight(new LightRig(), []);
        zone.uniforms.uEnvN.value = this.g.engine.env;
        const mats = new Map<string, THREE.Material>();
        let act: Actor | null = null;
        const cube = Array.from({ length: 6 }, () => new THREE.Vector3(0.3, 0.3, 0.3));
        act = new Actor(name, gltf, (n) => {
          let m = mats.get(n);
          if (!m) {
            const s = a.material(n, pend);
            patchBaked(s, 'probe', zone, cube);
            mats.set(n, (m = s));
          }
          return m;
        });
        act.cube.forEach((_, i) => (act!.cube[i] = cube[i]));
        await Promise.all(pend);
        act.root.visible = false;
        return act;
      })();
      this.cache.set(name, p);
    }
    return p.then((a) => {
      if (!solo && !this.all.has(name)) { this.all.set(name, a); this.g.engine.scene.add(a.root); a.onStep = (q) => this.step(a, q); }
      return a;
    });
  }
  private step(a: Actor, p: THREE.Vector3) {
    void this.g.sfx(`step_${this.g.player.surfaceAt(p)}_${1 + Math.floor(Math.random() * 4)}`, { at: p.clone(), gain: 0.55, rate: a.name === 'dale' ? 0.86 : 0.93 });
  }
  hide(n?: string) { for (const [k, a] of this.all) if (!n || n === k) { a.root.visible = false; a.look = null; } }
  clear() { this.hide(); }
  private v = new THREE.Vector3();
  update(dt: number) {
    const relight = (this.lit += dt) > 0.1;
    if (relight) this.lit = 0;
    for (const a of this.all.values()) {
      const id = 'actor_' + a.name, block = this.g.player.blockers;
      // nobody can be walked through; the sleeping, the seated and the hunting are handled by the scene
      let b = block.get(id);
      if (!b) block.set(id, (b = { min: new THREE.Vector3(), max: new THREE.Vector3(), on: false }));
      b.on = a.root.visible && a.solid;
      if (!a.root.visible) continue;
      a.update(dt);
      b.min.set(a.pos.x - 0.13, a.pos.y, a.pos.z - 0.13); b.max.set(a.pos.x + 0.13, a.pos.y + 1.7, a.pos.z + 0.13);
      if (relight) this.g.level.probes.sample(this.v.copy(a.pos).addScaledVector(UP, 1.2), this.g.rig, a.cube);
    }
  }
}
