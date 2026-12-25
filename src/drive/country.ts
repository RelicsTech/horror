import * as THREE from 'three';
import type { Game } from '../game/game';
import { HALF, Road, Solids, TOWN } from './road';
import { Kit, drawn, scaled } from './shapes';

/** Everything beyond the yard: the road and its verges, the bridge, the poles, the junction and the Carter farm. */
export class Country {
  readonly road = new Road();
  readonly solids = new Solids();
  readonly group = new THREE.Group();
  /** light from the sky out here, shared by every object */
  readonly cube = Array.from({ length: 6 }, () => new THREE.Vector3());
  readonly farm: { door: THREE.Vector3; porch: THREE.Vector3; truck: THREE.Vector3; wire: THREE.Vector3; tom: THREE.Vector3; yaw: number };
  readonly cut: { pole: THREE.Vector3; cable: THREE.Vector3; truck: THREE.Vector3; yaw: number; stand: THREE.Vector3 };
  /** the stretch of rail that was never properly replaced */
  readonly gap: { s: number; off: number; board: THREE.Group };
  private pend: Promise<unknown>[] = [];
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  private chunks: { m: THREE.Object3D; x: number; z: number }[] = [];
  private version = -1;

  constructor(private g: Game) {
    this.town();
    this.ground();
    this.bridge();
    this.gap = { s: this.road.bridge + 3, off: HALF + 0.35, board: this.barrier() };
    this.poles();
    this.plants();
    this.cut = this.junction();
    this.farm = this.homestead();
    this.signs();
  }
  ready() { return Promise.all(this.pend); }

  mat = (n: string): THREE.MeshStandardMaterial => {
    let m = this.mats.get(n);
    if (!m) this.mats.set(n, (m = this.fresh(n)));
    return m;
  };
  /** inside the cab: the same sky, plus what the dials give off */
  readonly cabCube = Array.from({ length: 6 }, () => new THREE.Vector3());
  cab = (n: string) => this.g.level.litMaterial(n, this.cabCube, this.pend);
  /** a material of one's own, to be tinted */
  fresh = (n: string) => this.g.level.litMaterial(n, this.cube, this.pend);
  private paint(base: string, key: string, f: (m: THREE.MeshStandardMaterial) => void) { const n = this.pend.length, m = this.fresh(base); f(m); this.mats.set(key, m); const mine = this.pend.slice(n); if (mine.length) this.pend.push(Promise.all(mine).then(() => { f(m); m.needsUpdate = true; })); return m; }

  private put(o: THREE.Object3D, x: number, z: number) { o.traverse((m) => { m.matrixAutoUpdate = false; m.updateMatrix(); }); this.group.add(o); this.chunks.push({ m: o, x, z }); return o; }

  /** What a vehicle can hit in Ardith: the exchange, its neighbours, poles. Taken from the level's own plan. */
  private town() {
    const S = this.solids, b = (x0: number, y0: number, x1: number, y1: number, o = {}) => S.box((x0 + x1) / 2, -(y0 + y1) / 2, x1 - x0, y1 - y0, 0, { name: 'wall', ...o });
    b(-0.3, 0, 12.8, 17.3, { low: true });
    // the town ends where its streets do
    for (const [x, w] of [[TOWN.x0, 1], [TOWN.x1, 1]] as const) for (const [z0, z1] of [[-70, 11.6], [20.8, 75]]) S.box(x, (z0 + z1) / 2, w, z1 - z0, 0, { name: 'drift' });
    S.box(5, 24.4, 150, 1, 0, { name: 'drift' }); S.box(-36, 11.0, 66, 0.8, 0, { name: 'drift', low: true }); S.box(48, 11.0, 63, 0.8, 0, { name: 'drift', low: true });
  }

  private ground() {
    const R = this.road, road = this.paint('snow_dirty', 'roadway', (m) => { m.vertexColors = true; m.roughness = 0.9; }), ice = this.paint('snow_dirty', 'ice', (m) => { m.vertexColors = true; m.roughnessMap = null; m.roughness = 0.2; m.color.set('#8d9aa6'); });
    const snow = this.mat('snow');
    const across = [-3.1, -2.6, -2.15, -1.75, -1.35, -0.9, -0.3, 0.3, 0.9, 1.35, 1.75, 2.15, 2.6, 3.1], far = [3.1, 3.55, 4.0, 4.4, 5.2, 6.2, 7.2, 8.6, 10.2, 12, 16, 24, 38, 58, 84];
    const N = R.x.length - 1, len = 24;
    const strip = (i0: number, i1: number, offs: number[], mat: THREE.Material, col: ((i: number, o: number) => number) | null) => {
      const pos: number[] = [], uv: number[] = [], c: number[] = [], idx: number[] = [], w = offs.length;
      for (let i = i0; i <= i1; i++) for (const o of offs) {
        const x = R.x[i] - R.tz[i] * o, z = R.z[i] + R.tx[i] * o, s = i * R.step;
        pos.push(x, Math.abs(o) <= HALF ? R.profile(s, o, x, z) + 0.03 * (1 - (o / HALF) ** 2) * 0.5 : this.level(s, o, x, z), z); uv.push(x / 2.4, z / 2.4);
        if (col) { const k = col(i, o); c.push(k, k * 1.01, k * 1.03); }
      }
      for (let i = 0; i < i1 - i0; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + w, o = Math.abs(offs[j] + offs[j + 1]) / 2; if (o > HALF && o < 4 && Math.abs((i0 + i + 0.5) * R.step - R.bridge) < 9.5) continue; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals();
      const n = g.attributes.normal; if (n.getY(0) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; this.put(m, R.x[(i0 + i1) >> 1], R.z[(i0 + i1) >> 1]);
    };
    // two worn wheel tracks each way of the crown, wandering a little
    const tone = (i: number, o: number) => { const w = Math.sin(i * 0.11) * 0.12 + Math.sin(i * 0.037) * 0.18, t = Math.min(Math.abs(Math.abs(o - w) - 1.75), 1), q = 0.52 + 0.42 * Math.min(1, t / 0.55); return q * (0.93 + 0.07 * Math.sin(i * 1.7 + o * 5)); };
    const in0 = Math.floor(R.town0 / R.step), in1 = Math.ceil(R.town1 / R.step), b0 = Math.round((R.bridge - 13) / R.step), b1 = Math.round((R.bridge + 13) / R.step);
    const runs: [number, number, THREE.Material][] = [[0, b0, road], [b0, b1, ice], [b1, in0, road], [in1, N, road]];
    for (const [a, b, m] of runs) for (let i = a; i < b; i += len) { const e = Math.min(b, i + len); strip(i, e, across, m, tone); strip(i, e, far, snow, null); strip(i, e, far.map((o) => -o).reverse(), snow, null); }
    // the two ends: a ploughed turning place at each
    for (const p of R.pads) { const K = new Kit(), g = new THREE.CircleGeometry(p.r + 1, 40).rotateX(-Math.PI / 2); K.add('snow_dirty', scaled(g, 0.42), p.x, -0.135, p.z); this.put(K.build(this.mat), p.x, p.z); }
    // the highway at the junction, closed by the storm
    const q = R.pads[0], K = new Kit(); K.box('snow_dirty', 8, 0.1, 150, q.x - 13, -0.19, q.z); K.box('snow', 60, 0.1, 170, q.x - 47, -0.12, q.z); this.put(K.build(this.mat), q.x, q.z);
  }
  /** ends blend into their turning places */
  private level(s: number, off: number, x: number, z: number) { const h = this.road.profile(s, off, x, z); for (const p of this.road.pads) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 8) { const t = THREE.MathUtils.smoothstep(d, p.r, p.r + 8); return -0.2 * (1 - t) + h * t; } } return h; }

  private bridge() {
    const R = this.road, K = new Kit(), i = Math.round(R.bridge / R.step), c = R.at(R.bridge), a = Math.atan2(-R.tz[i], R.tx[i]);
    // built square to the road: local x runs along it
    K.box('floor_vault', 26, 0.45, 7.3, 0, -0.42, 0); for (const s of [-1, 1]) {
      K.box('floor_vault', 26, 0.28, 0.34, 0, -0.08, s * (HALF + 0.42)); K.box('snow', 26, 0.05, 0.3, 0, 0.08, s * (HALF + 0.42));
      for (let x = -12.6; x <= 12.7; x += 2.1) if (!(s > 0 && x > 0.5 && x < 5.4)) K.box('steel_rust', 0.1, 0.86, 0.1, x, 0.42, s * (HALF + 0.42));
      for (const y of [0.45, 0.78]) { const seg: [number, number][] = s > 0 ? [[-12.8, 0.2], [6.0, 12.8]] : [[-12.8, 12.8]]; for (const [x0, x1] of seg) K.box('steel_rust', x1 - x0, 0.13, 0.05, (x0 + x1) / 2, y, s * (HALF + 0.36)); }
      K.box('floor_vault', 0.7, 3.9, 0.7, 0, -2.6, s * 2.3);
    }
    for (const s of [-1, 1]) { K.box('floor_vault', 4.4, 4.4, 7.7, s * 11, -2.75, 0); K.box('snow', 5, 0.9, 7.2, s * 7.6, -4.25, 0, 0, 0, s * 0.42); }
    // where the car went through: the old rail still bent outward
    K.box('steel_rust', 1.5, 0.13, 0.05, 0.75, 0.42, HALF + 0.75, 0, -0.55, -0.1); K.box('steel_rust', 1.2, 0.13, 0.05, 5.5, 0.38, HALF + 0.68, 0, 0.5, 0.12);
    this.paint('acid', 'creek', (m) => { m.map = m.normalMap = null; m.color.set('#1a2126'); m.roughness = 0.55; m.transparent = false; m.opacity = 1; m.depthWrite = true; });
    K.box('creek', 13, 0.1, 150, 0, -4.15, 0); for (const [x, z, r] of [[-3, 9, 0.7], [4.4, 13, 0.9], [2.5, -10, 0.6], [-4.2, -14, 1]] as const) K.add('snow', new THREE.IcosahedronGeometry(r, 1), x, -4.2, z, r, r * 2);
    const g = K.build(this.mat); g.position.copy(c).setY(0); g.rotation.y = a; this.put(g, c.x, c.z);
    for (const s of [-1, 1]) { const p = R.at(R.bridge, s * (HALF + 0.42)); this.solids.box(p.x, p.z, 25.6, 0.22, a, { name: 'rail' }); }
  }
  private barrier() {
    const K = new Kit(), R = this.road, i = Math.round((R.bridge + 3) / R.step), p = R.at(R.bridge + 3, HALF + 0.36);
    for (const x of [-1.9, 0, 1.9]) K.box('ply', 0.09, 0.85, 0.09, x, 0.26, 0); for (const y of [0.3, 0.56]) K.box('ply', 4.5, 0.16, 0.03, 0, y, -0.06); for (const x of [-1.6, -0.5, 0.6, 1.7]) K.box('red_paint', 0.3, 0.162, 0.004, x, 0.56, -0.078);
    const g = K.build(this.mat); g.position.copy(p).setY(0); g.rotation.y = Math.atan2(-R.tz[i], R.tx[i]); this.group.add(g); return g;
  }

  /** A line of phone poles on the south side, with the cable that matters slung below the power. */
  private poles() {
    const R = this.road, spots: THREE.Vector3[] = [], S = this.solids, yaws: number[] = [], off = 8.6;
    const run = (s0: number, s1: number) => { const at: number[] = []; for (let s = s0; s <= s1; s += 44) if (Math.abs(s - R.bridge) > 26) at.push(s); return at; };
    for (const [a, b] of [[68, R.town0 - 12], [R.town1 + 12, R.length - 30]]) {
      let last: THREE.Vector3 | null = null, lastS = 0;
      for (const s of run(a, b)) {
        const p = R.at(s, off); spots.push(p); yaws.push(R.yaw(s)); S.post(p.x, p.z, 0.17, { name: 'pole' });
        if (last && s - lastS < 90) { const K = new Kit(), side = new THREE.Vector3(Math.cos(R.yaw(s)), 0, -Math.sin(R.yaw(s))); for (const [h, o, r] of [[7.75, -0.85, 0.008], [7.75, 0.85, 0.008], [6.3, 0.1, 0.016]] as const) { const A = last.clone().addScaledVector(side, o).setY(last.y + h), B = p.clone().addScaledVector(side, o).setY(p.y + h), M = A.clone().lerp(B, 0.5); M.y -= 0.9; K.tube('wire_black', [A.toArray(), M.toArray(), B.toArray()] as [number, number, number][], r, 3, 8); } this.put(K.build(this.mat), p.x, p.z); }
        last = p; lastS = s;
      }
    }
    const K = new Kit(); K.cyl('bark', 0.17, 0.12, 9.4, 0, 3.7, 0, 0, 0, 0, 9); K.box('oak_dark', 2.1, 0.11, 0.1, 0, 7.62, 0.12); for (const x of [-0.85, 0.85]) K.cyl('ceramic_blue', 0.035, 0.045, 0.12, x, 7.72, 0.12, 0, 0, 0, 8); K.box('steel_worn', 0.1, 0.16, 0.16, 0, 6.3, 0.14);
    K.add('snow', new THREE.SphereGeometry(0.5, 12, 6).scale(1, 0.36, 1), 0, 0, 0); this.many(K, spots, yaws);
  }
  private many(K: Kit, at: THREE.Vector3[], yaw: number[], scale?: number[]) {
    // grouped by neighbourhood so that what is far behind the fog is never drawn
    const near = new Map<string, number[]>(); at.forEach((p, i) => { const k = `${Math.floor(p.x / 120)},${Math.floor(p.z / 120)}`; near.set(k, [...(near.get(k) ?? []), i]); });
    const src = K.build(this.mat), M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const ids of near.values()) {
      const g = new THREE.Group(), c = ids.reduce((a, i) => a.add(at[i]), new THREE.Vector3()).divideScalar(ids.length);
      for (const o of src.children as THREE.Mesh[]) { const m = new THREE.InstancedMesh(o.geometry, o.material, ids.length); ids.forEach((i, k) => m.setMatrixAt(k, M.compose(at[i], q.setFromAxisAngle(up, yaw[i]), v.setScalar(scale?.[i] ?? 1)))); m.computeBoundingSphere(); m.castShadow = true; g.add(m); }
      this.put(g, c.x, c.z); this.chunks[this.chunks.length - 1].m.userData.wide = 90;
    }
  }

  private plants() {
    const R = this.road; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), gauss = () => rnd() + rnd() + rnd() - 1.5;
    const tree = (h: number) => {
      const K = new Kit(), up = new THREE.Vector3(0, 1, 0);
      const limb = (p: THREE.Vector3, d: THREE.Vector3, L: number, r: number, k: number) => {
        const pts = [p.clone()], q = p.clone(), dd = d.clone().normalize();
        for (let i = 0; i < 3; i++) { dd.add(new THREE.Vector3(gauss() * 0.3, 0.05, gauss() * 0.3)).normalize(); q.addScaledVector(dd, L / 3); pts.push(q.clone()); }
        for (let i = 1; i < pts.length; i++) { const m = pts[i - 1].clone().lerp(pts[i], 0.5), len = pts[i].distanceTo(pts[i - 1]), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, pts[i].clone().sub(pts[i - 1]).normalize()), 'YXZ'); K.cyl('bark', r * (1 - (i - 1) * 0.2), r * (1 - i * 0.2), len * 1.03, m.x, m.y, m.z, e.x, e.y, e.z, k ? 4 : 7, true); }
        if (k >= 3) return;
        for (let i = 0, n = k ? 3 : 5; i < n; i++) { const a = rnd() * 6.28, sp = 0.5 + rnd() * 0.5, o = pts[1 + Math.floor(rnd() * 3)]; limb(o, dd.clone().add(new THREE.Vector3(Math.cos(a) * sp, rnd() * 0.3, Math.sin(a) * sp)), L * (0.5 + rnd() * 0.2), r * 0.5, k + 1); }
      };
      limb(new THREE.Vector3(0, -0.2, 0), up, h * 0.42, h * 0.022, 0); K.add('snow', new THREE.SphereGeometry(0.62, 10, 6).scale(1, 0.34, 1), 0, 0, 0); return K;
    };
    const kinds = [tree(9), tree(7.5), tree(10.5)], at = kinds.map(() => [] as THREE.Vector3[]), yaw = kinds.map(() => [] as number[]), sc = kinds.map(() => [] as number[]);
    const plant = (s: number, off: number) => { const p = R.at(s, off); if (Road.inTown(p.x, p.z) || R.pads.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r + 5)) return; const k = Math.floor(rnd() * 3); at[k].push(p); yaw[k].push(rnd() * 6.28); const z = 0.75 + rnd() * 0.5; sc[k].push(z); this.solids.post(p.x, p.z, 0.2 * z, { name: 'tree' }); };
    // a shelter belt here, a few strays there, and willows along the creek
    for (let s = 60; s < R.length - 40; s += 46 + rnd() * 60) plant(s, (rnd() < 0.5 ? -1 : 1) * (13 + rnd() * 16));
    for (const [a, b, o] of [[250, 330, -15], [820, 900, 15], [1430, 1530, -14]]) for (let s = a; s < b; s += 9) plant(s, o + gauss() * 1.5);
    for (const o of [-15, -22, -30, 15, 23, 31]) { plant(R.bridge - 12 - rnd() * 3, o); plant(R.bridge + 12 + rnd() * 3, o); }
    kinds.forEach((k, i) => this.many(k, at[i], yaw[i], sc[i]));
    // field fences, north side, with gaps where a tractor goes in
    const posts: THREE.Vector3[] = [], py: number[] = [];
    for (const [a, b] of [[70, 220], [340, R.bridge - 40], [R.bridge + 50, 800], [910, R.town0 - 14], [R.town1 + 14, 1420], [1540, R.length - 40]]) { let l: THREE.Vector3 | null = null; for (let s = a; s <= b; s += 5) { const p = R.at(s, -11.4); posts.push(p); py.push(R.yaw(s)); if (l) { const K = new Kit(); for (const h of [0.55, 0.95]) K.tube('steel_rust', [[l.x, l.y + h, l.z], [p.x, p.y + h, p.z]], 0.006, 3, 1); this.put(K.build(this.mat), p.x, p.z); } l = p; } }
    const F = new Kit(); F.cyl('oak_dark', 0.05, 0.045, 1.5, 0, 0.4, 0, 0, 0, 0, 6); F.add('snow', new THREE.SphereGeometry(0.055, 6, 4), 0, 1.15, 0); this.many(F, posts, py);
  }

  /** Where the story starts: the pole that took the cable down. */
  private junction() {
    const R = this.road, s = 40, y = R.yaw(s), K = new Kit(), base = R.at(s, 6.4), S = this.solids;
    // stump standing, pole lying along the ditch, cable torn at the splice
    const dir = new THREE.Vector3(-Math.sin(y), 0, -Math.cos(y)), side = new THREE.Vector3(-dir.z, 0, dir.x), A = base.clone().addScaledVector(dir, 0.4).setY(base.y + 0.95), B = base.clone().addScaledVector(dir, 8.8).addScaledVector(side, 0.5); B.y = R.height(B.x, B.z) + 0.2;
    K.cyl('bark', 0.17, 0.165, 1.5, base.x, base.y + 0.35, base.z, 0, 0, 0.07, 10); for (let i = 0; i < 7; i++) K.cyl('pine', 0.03, 0.004, 0.35 + (i % 3) * 0.12, base.x + Math.cos(i * 0.9) * 0.09, base.y + 1.18, base.z + Math.sin(i * 0.9) * 0.09, Math.sin(i) * 0.2, 0, Math.cos(i * 2) * 0.2, 5);
    const mid = A.clone().lerp(B, 0.5), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), 'YXZ'); K.cyl('bark', 0.165, 0.12, A.distanceTo(B), mid.x, mid.y, mid.z, e.x, e.y, e.z, 10);
    const arm = A.clone().lerp(B, 0.88); K.box('oak_dark', 2.1, 0.11, 0.1, arm.x, arm.y + 0.12, arm.z, 0.1, y + 0.1, 0.12);
    const g = (o: number, f: number, h = 0.03) => { const p = base.clone().addScaledVector(side, o).addScaledVector(dir, f); return [p.x, R.height(p.x, p.z) + h, p.z] as [number, number, number]; };
    const far = R.at(68, 8.6); K.tube('wire_black', [[far.x, far.y + 6.3, far.z], g(0.8, 17, 2.6), g(0.3, 10, 0.1), g(-0.5, 5), g(-1.0, 2.4), g(-1.25, 1.2, 0.1)], 0.018, 6, 60);
    K.tube('wire_black', [g(1.4, -9, 0.02), g(0.3, -5), g(-0.9, -1.4), g(-1.3, 0.1, 0.08)], 0.018, 6, 40);
    const cut = g(-1.28, 0.65, 0.1); for (let i = 0; i < 12; i++) { const a = i * 0.52, m = i % 3 ? (i % 3 === 1 ? 'wire_blue' : 'yellow_paint') : 'wire_red'; K.tube(m, [g(-1.25, 1.2, 0.1), g(-1.26 + Math.cos(a) * 0.05, 1.05, 0.12 + Math.sin(a) * 0.04), g(-1.27 + Math.cos(a) * 0.13, 0.86 + (i % 4) * 0.03, 0.12 + Math.sin(a) * 0.09)], 0.0028, 4); }
    K.add('snow', new THREE.SphereGeometry(0.62, 14, 7).scale(1.1, 0.34, 0.9), base.x, base.y - 0.02, base.z); K.add('snow', new THREE.SphereGeometry(0.8, 14, 7).scale(1, 0.3, 1.6), B.x, B.y - 0.24, B.z, 0, y);
    this.put(K.build(this.mat), base.x, base.z); S.post(base.x, base.z, 0.2, { name: 'pole' }); S.box(mid.x, mid.z, 0.4, A.distanceTo(B), y, { name: 'pole' });
    const t = R.at(s - 8, 1.7), p = R.pads[0];
    // the highway beyond is shut; snow fences and a barrier close the ends
    const C = new Kit(); for (const z of [-19, 19]) { for (const x of [-16, -10]) C.box('iron_black', 0.08, 1.2, 0.5, p.x + x, 0.35, p.z + z); for (const h of [0.5, 0.95]) C.box('white_paint', 7, 0.22, 0.04, p.x - 13, h, p.z + z); for (let i = 0; i < 6; i++) for (const h of [0.5, 0.95]) C.box('red_paint', 0.5, 0.222, 0.046, p.x - 15.6 + i * 1.1, h, p.z + z, 0, 0, 0); S.box(p.x - 13, p.z + z, 10, 0.4, 0, { name: 'barrier' }); }
    this.put(C.build(this.mat), p.x, p.z);
    S.box(p.x - 18, p.z, 1, 44, 0, { name: 'drift' }); for (const z of [-20, 20]) S.box(p.x + 1, p.z + z * 0.86, 22, 1, z > 0 ? 0.3 : -0.3, { name: 'drift' });
    return { pole: base, cable: new THREE.Vector3(...cut), truck: t, yaw: R.yaw(s), stand: R.at(s + 1, 2.9) };
  }

  /** The Carter place: a white clapboard house with a porch, a red barn, and a drop wire on the ground. */
  private homestead() {
    const R = this.road, p = R.pads[1], K = new Kit(), S = this.solids, hx = p.x + 4, hz = p.z - 24, w = 10, d = 8, H = 3.1;
    const board = this.paint('door_paint', 'clap', (m) => { m.map = null; m.color.set('#b9bcb6'); m.roughness = 0.75; }); void board;
    this.paint('ceramic', 'lit_window', (m) => { m.map = m.normalMap = m.roughnessMap = null; m.color.set('#30281c'); m.emissive.set('#ffc47a'); m.emissiveIntensity = 0.5; });
    const wall = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, nx: number, nz: number) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(nx, nz); for (let y = y0; y < y1 - 0.01; y += 0.16) K.box('clap', L, 0.165, 0.022, (x0 + x1) / 2 + nx * 0.012, y + 0.08, (z0 + z1) / 2 + nz * 0.012, -0.07, a); };
    K.box('floor_vault', w - 0.1, 0.6, d - 0.1, hx, 0.05, hz); K.box('plastic_black', w - 0.06, H, d - 0.06, hx, 0.3 + H / 2, hz);
    const x0 = hx - w / 2, x1 = hx + w / 2, z0 = hz - d / 2, z1 = hz + d / 2, F = 0.35, T = F + H;
    wall(x0, z1, x1, z1, F, T, 0, 1); wall(x0, z0, x1, z0, F, T, 0, -1); wall(x0, z0, x0, z1, F, T, -1, 0); wall(x1, z0, x1, z1, F, T, 1, 0);
    for (const x of [x0, x1]) for (const z of [z0, z1]) K.box('white_paint', 0.14, H, 0.14, x, F + H / 2, z);
    // gables step in with the roof line
    const rise = 2.6; for (const s of [-1, 1]) for (let y = 0; y < rise; y += 0.16) K.box('clap', 0.022, 0.165, (d + 0.1) * (1 - y / rise), s < 0 ? x0 : x1, T + y + 0.08, hz, 0, 0, s * 0.07);
    for (const s of [-1, 1]) { const L = Math.hypot(d / 2 + 0.5, rise + 0.32), a = Math.atan2(rise + 0.32, d / 2 + 0.5); K.box('roof', w + 0.9, 0.09, L, hx, T + rise / 2 - 0.1, hz + s * (d / 4 + 0.25), s * a); K.box('snow', w + 0.86, 0.13, L - 0.06, hx, T + rise / 2 + 0.01, hz + s * (d / 4 + 0.25), s * a); }
    K.box('brick_ext', 0.75, 2.0, 0.6, hx + 2.6, T + rise + 0.2, hz - 0.6); K.box('snow', 0.8, 0.07, 0.65, hx + 2.6, T + rise + 1.23, hz - 0.6);
    const win = (x: number, z: number, on: boolean, ry = 0) => { const c = Math.cos(ry), s = Math.sin(ry), b = (m: string, w2: number, h: number, t: number, lx: number, y: number, lz: number) => K.box(m, w2, h, t, x + lx * c + lz * s, y, z - lx * s + lz * c, 0, ry); b(on ? 'lit_window' : 'glass_dark', 0.94, 1.3, 0.03, 0, 1.75, 0.035); for (const e of [-1, 1]) b('white_paint', 0.09, 1.48, 0.06, e * 0.51, 1.75, 0.05); for (const y of [1.06, 1.76, 2.45]) b('white_paint', y === 1.76 ? 0.94 : 1.14, y === 1.76 ? 0.045 : 0.09, 0.06, 0, y, 0.05); b('white_paint', 0.035, 1.3, 0.05, 0, 1.75, 0.05); b('snow', 1.1, 0.04, 0.1, 0, 1.13, 0.09); };
    win(hx - 3.1, z1, false); win(hx + 3.1, z1, true); win(x1, hz + 1.4, true, Math.PI / 2); win(x0, hz + 1.4, false, -Math.PI / 2);
    // porch
    const pd = 2.2, pz = z1 + pd / 2, dx = hx; K.box('ply', w - 1.2, 0.09, pd, hx, 0.3, pz); K.box('ply', 1.7, 0.09, 0.32, dx, 0.13, z1 + pd + 0.14); K.box('ply', 1.7, 0.1, 0.32, dx, -0.03, z1 + pd + 0.44); K.box('trim_green', w - 1.2, 0.3, 0.03, hx, 0.12, z1 + pd - 0.02);
    for (const x of [hx - 4.2, hx - 1.3, hx + 1.3, hx + 4.2]) K.box('white_paint', 0.13, 2.3, 0.13, x, 1.48, z1 + pd - 0.12); for (const s of [-1, 1]) { K.box('white_paint', 2.8, 0.06, 0.08, hx + s * 2.75, 1.2, z1 + pd - 0.12); for (let i = 0; i < 13; i++) K.box('white_paint', 0.035, 0.8, 0.035, hx + s * (1.5 + i * 0.21), 0.78, z1 + pd - 0.12); }
    K.box('roof', w - 0.8, 0.07, pd + 0.5, hx, 2.86, pz + 0.05, 0.16); K.box('snow', w - 0.84, 0.1, pd + 0.45, hx, 2.95, pz + 0.05, 0.16); K.box('white_paint', w - 1.1, 0.16, 0.08, hx, 2.6, z1 + pd - 0.12);
    K.box('door_green', 0.92, 2.05, 0.05, dx, 1.38, z1 + 0.05); for (const s of [-1, 1]) K.box('white_paint', 0.1, 2.15, 0.07, dx + s * 0.51, 1.42, z1 + 0.05); K.box('white_paint', 1.12, 0.1, 0.07, dx, 2.46, z1 + 0.05); K.add('brass', new THREE.SphereGeometry(0.032, 12, 8), dx + 0.36, 1.33, z1 + 0.11);
    this.paint('ceramic', 'porch_bulb', (m) => { m.map = m.normalMap = m.roughnessMap = null; m.color.set('#fff0d8'); m.emissive.set('#ffd9a0'); m.emissiveIntensity = 5; }); K.cyl('iron_black', 0.09, 0.05, 0.07, dx, 2.62, pz - 0.5); K.add('porch_bulb', new THREE.SphereGeometry(0.055, 14, 10), dx, 2.55, pz - 0.5);
    // two chairs where two people used to sit
    for (const s of [0, 1]) { const x = hx - 3.5 + s * 1.05, z = pz - 0.45; K.box('oak', 0.5, 0.035, 0.46, x, 0.76, z); K.box('oak', 0.5, 0.55, 0.03, x, 1.08, z - 0.24, -0.16); for (const a of [-1, 1]) { K.box('oak', 0.04, 0.62, 0.04, x + a * 0.23, 0.65, z + 0.2); K.box('oak', 0.04, 0.42, 0.04, x + a * 0.23, 0.55, z - 0.2); K.box('oak', 0.06, 0.03, 0.5, x + a * 0.25, 0.97, z); } }
    // barn, behind and to the west
    const bx = hx - 15, bz = hz - 3; K.box('siding_red', 9, 4.2, 12, bx, 2.0, bz); for (const s of [-1, 1]) { K.box('roof', 5.7, 0.1, 12.6, bx + s * 2.42, 5.58, bz, 0, 0, -s * 0.5); K.box('snow', 5.6, 0.16, 12.5, bx + s * 2.42, 5.71, bz, 0, 0, -s * 0.5); } for (let y = 0; y < 2.4; y += 0.3) K.box('siding_red', 8.8 * (1 - y / 2.55), 0.31, 11.9, bx, 4.24 + y, bz); K.box('siding_red', 3.4, 3.2, 0.08, bx, 1.5, bz + 6.05); for (const s of [-1, 1]) { K.box('white_paint', 0.14, 3.3, 0.05, bx + s * 1.7, 1.55, bz + 6.11); K.box('white_paint', 0.12, 4.3, 0.05, bx, 1.55, bz + 6.11, 0, 0, s * 0.79); } K.box('white_paint', 3.5, 0.14, 0.05, bx, 3.15, bz + 6.11);
    // the drop: pole at the drive, bracket under the eave, and the wire between them on the ground in two pieces
    const pole = new THREE.Vector3(p.x + 13.5, 0, p.z - 9); K.cyl('bark', 0.15, 0.11, 7.5, pole.x, 3.4, pole.z, 0, 0, 0, 9); K.box('steel_worn', 0.22, 0.32, 0.12, pole.x - 0.1, 5.2, pole.z + 0.14); S.post(pole.x, pole.z, 0.16, { name: 'pole' });
    const gy = (x: number, z: number, h = 0.03): [number, number, number] => [x, R.height(x, z) + h, z], cut = new THREE.Vector3(p.x + 7.4, 0, p.z - 7.6); cut.y = R.height(cut.x, cut.z) + 0.05;
    K.tube('wire_black', [[pole.x - 0.1, 5.1, pole.z + 0.1], [pole.x - 0.5, 2.2, pole.z + 0.5], gy(pole.x - 1.2, pole.z + 0.9), gy(pole.x - 3.2, pole.z + 0.6), gy(cut.x + 0.22, cut.z, 0.05)], 0.011, 6, 40);
    K.box('steel_worn', 0.14, 0.22, 0.1, x1 - 0.3, T - 0.2, z1 + 0.08); K.tube('wire_black', [[x1 - 0.3, T - 0.25, z1 + 0.14], [x1 + 0.1, 1.4, z1 + 0.8], gy(x1 + 0.2, z1 + 1.7), gy(cut.x + 1.0, cut.z - 4.2), gy(cut.x - 0.5, cut.z - 1.4), gy(cut.x - 0.16, cut.z - 0.1, 0.05)], 0.011, 6, 50);
    this.paint('glass', 'clear_ice', (m) => { m.color.set('#cfe2ea'); m.transparent = true; m.opacity = 0.45; m.roughness = 0.06; m.depthWrite = false; }); for (const [x, z] of [[cut.x + 0.24, cut.z], [cut.x - 0.17, cut.z - 0.12]]) K.add('clear_ice', new THREE.SphereGeometry(0.034, 12, 8).scale(1.9, 0.8, 1), x, cut.y, z); K.cyl('copper', 0.002, 0.002, 0.05, cut.x + 0.18, cut.y, cut.z, 0, 0, 1.4, 5); K.cyl('copper', 0.002, 0.002, 0.05, cut.x - 0.11, cut.y, cut.z - 0.08, 0, 0.6, 1.5, 5);
    // woodpile by the porch, mailbox at the road
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9 - (r % 2); i++) K.cyl('bark', 0.085, 0.085, 0.42, x0 - 0.55, 0.08 + r * 0.148, z1 - 2.2 + i * 0.172 + (r % 2) * 0.086, 0, 0, Math.PI / 2, 8); K.box('snow', 0.46, 0.05, 1.6, x0 - 0.55, 0.63, z1 - 1.5);
    this.put(K.build(this.mat), p.x, p.z - 14);
    S.box(hx, hz, w, d, 0, { name: 'wall' }); S.box(bx, bz, 9.2, 12.2, 0, { name: 'wall' }); S.box(hx - 2.85, pz + 0.05, 3.1, pd, 0, { name: 'wall' }); S.box(hx + 2.85, pz + 0.05, 3.1, pd, 0, { name: 'wall' }); S.box(x0 - 0.55, z1 - 1.5, 0.5, 1.7, 0, { name: 'wall' });
    S.box(p.x, p.z + p.r + 1, 60, 1, 0, { name: 'drift' }); S.box(p.x + p.r + 4, p.z, 1, 50, 0, { name: 'drift' });
    return { door: new THREE.Vector3(dx, 0.35, z1 + 0.5), porch: new THREE.Vector3(dx, 2.5, pz - 0.5), truck: new THREE.Vector3(p.x + 9.6, -0.16, p.z - 3.6), wire: cut, tom: new THREE.Vector3(dx, -0.1, z1 + pd + 1.5), yaw: 0 };
  }

  private signs() {
    const R = this.road, sign = (s: number, off: number, east: boolean, w: number, h: number, f: (c: CanvasRenderingContext2D) => void, diamond = false) => {
      const p = R.at(s, off), y = R.yaw(s, east), key = 'sign' + this.mats.size; this.paint('ceramic', key, (m) => { m.normalMap = m.roughnessMap = null; m.color.set('#ffffff'); m.roughness = 0.45; m.alphaTest = 0.5; m.side = THREE.DoubleSide; m.map = drawn(512, Math.round((512 * h) / w), f); });
      const K = new Kit(); K.cyl('steel_worn', 0.03, 0.03, 2.4, 0, 0.9, -0.03, 0, 0, 0, 8); K.quad(key, w, h, 0, 1.9, 0, 0, 0, 0); const g = K.build(this.mat); void diamond; g.position.copy(p); g.rotation.y = y; this.put(g, p.x, p.z); this.solids.post(p.x, p.z, 0.05, { name: 'sign' });
    };
    const warn = (a: string, b: string) => (c: CanvasRenderingContext2D) => { c.translate(256, 256); c.rotate(Math.PI / 4); c.fillStyle = '#d9a520'; c.beginPath(); c.roundRect(-172, -172, 344, 344, 22); c.fill(); c.strokeStyle = '#171512'; c.lineWidth = 7; c.beginPath(); c.roundRect(-158, -158, 316, 316, 14); c.stroke(); c.rotate(-Math.PI / 4); c.fillStyle = '#171512'; c.font = '600 58px "IBM Plex Sans", sans-serif'; c.fillText(a, 0, -34); c.fillText(b, 0, 34); };
    const green = (t: string, s: string) => (c: CanvasRenderingContext2D) => { c.fillStyle = '#1f5a40'; c.fillRect(0, 0, 512, 300); c.strokeStyle = c.fillStyle = '#e8ece8'; c.lineWidth = 6; c.strokeRect(12, 12, 488, 200); c.font = '600 84px "IBM Plex Sans", sans-serif'; c.fillText(t, 256, 86); c.font = '500 40px "IBM Plex Sans", sans-serif'; c.fillText(s, 256, 166); };
    sign(R.bridge - 95, 4.9, true, 1, 1, warn('BRIDGE', 'MAY BE ICY')); sign(R.bridge + 95, -4.9, false, 1, 1, warn('BRIDGE', 'MAY BE ICY'));
    sign(R.bridge - 26, 4.9, true, 1.0, 0.44, green('Mill Creek', '')); sign(R.town0 - 30, 4.9, true, 1.4, 0.62, green('Ardith', 'Pop. 412')); sign(R.town1 + 26, 4.9, true, 1.0, 0.44, green('Route 2', ''));
    const K = new Kit(), p = R.at(R.length - 34, -4.8), y = R.yaw(R.length - 34); K.box('oak_dark', 0.09, 1.2, 0.09, 0, 0.45, 0); K.box('steel_worn', 0.2, 0.2, 0.46, 0, 1.1, 0); K.cyl('steel_worn', 0.1, 0.1, 0.46, 0, 1.2, 0, Math.PI / 2, 0, 0, 14); K.box('red_paint', 0.01, 0.09, 0.05, 0.11, 1.28, 0.1);
    this.paint('ceramic', 'carter', (m) => { m.normalMap = m.roughnessMap = null; m.color.set('#ffffff'); m.map = drawn(256, 96, (c) => { c.fillStyle = '#d8d6cc'; c.fillRect(0, 0, 256, 96); c.fillStyle = '#1b1b1b'; c.font = '600 52px "IBM Plex Sans", sans-serif'; c.fillText('CARTER', 128, 50); }); }); K.quad('carter', 0.4, 0.15, 0.102, 1.1, 0, 0, Math.PI / 2); K.quad('carter', 0.4, 0.15, -0.102, 1.1, 0, 0, -Math.PI / 2);
    const g = K.build(this.mat); g.position.copy(p); g.rotation.y = y; this.put(g, p.x, p.z); this.solids.post(p.x, p.z, 0.09, { name: 'mailbox' });
  }

  /** Relight from the sky, and draw only what the fog lets through. */
  update(eye: THREE.Vector3) {
    if (this.version !== this.g.rig.version) { this.version = this.g.rig.version; this.g.level.probes.sample(new THREE.Vector3(6, 1.2, 12), this.g.rig, this.cube); const G = [[7, 9, 8], [7, 9, 8], [16, 20, 17], [5, 6, 5], [10, 13, 11], [22, 27, 23]]; this.cabCube.forEach((c, i) => c.copy(this.cube[i]).multiplyScalar(0.55).add(new THREE.Vector3(...(G[i] as [number, number, number])).multiplyScalar(0.0011))); }
    const d = (this.g.engine.scene.fog as THREE.FogExp2).density, see = d > 0.004 ? Math.min(230, 2.7 / d) : 230;
    for (const c of this.chunks) c.m.visible = Math.hypot(c.x - eye.x, c.z - eye.z) < see + (c.m.userData.wide ?? 40);
  }
}
