import * as THREE from 'three';

/**
 * The road from the highway junction, over Mill Creek, through Ardith and out to the Carter farm.
 * One centreline describes everything: the mesh, the ground under the wheels, the grip and the map.
 * Coordinates are three.js space (x east, z south). Ardith itself is the baked `ext` zone.
 */
const PTS: [number, number][] = [
  [-1090, 24], [-1040, 22], [-960, 28], [-870, 62], [-780, 116], [-690, 146], [-610, 150], [-530, 150], [-450, 146], [-360, 118], [-270, 66], [-180, 26], [-120, 16.6], [-70, 16.2],
  [0, 16.2], [80, 16.2], [130, 15.6], [200, 2], [280, -44], [360, -108], [450, -150], [550, -158], [640, -140], [720, -128], [770, -128],
];
/** half width of the ploughed surface */
export const HALF = 3.1;
export const TOWN = { x0: -70, x1: 80, z0: -70, z1: 75 };
export type Surface = 'packed' | 'ice' | 'verge' | 'field' | 'yard';
/** how much sideways and braking force each surface can give, as a fraction of weight */
export const GRIP: Record<Surface, number> = { packed: 0.5, ice: 0.15, verge: 0.36, field: 0.3, yard: 0.46 };
/** rolling resistance, m/s² */
export const DRAG: Record<Surface, number> = { packed: 0.25, ice: 0.08, verge: 1.6, field: 3.4, yard: 0.4 };

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export interface Near { i: number; s: number; off: number; dist: number; tx: number; tz: number; x: number; z: number }

export class Road {
  /** centreline every two metres */
  readonly x: number[] = []; readonly z: number[] = []; readonly tx: number[] = []; readonly tz: number[] = [];
  readonly step = 2;
  readonly length: number;
  /** distance along the road of the middle of the bridge */
  readonly bridge: number;
  readonly pads: { x: number; z: number; r: number }[];
  private buckets = new Map<number, number[]>();

  constructor() {
    const c = new THREE.CatmullRomCurve3(PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    c.arcLengthDivisions = 4000;
    const L = c.getLength(), n = Math.floor(L / this.step);
    for (let i = 0; i <= n; i++) {
      const p = c.getPointAt(i / n), t = c.getTangentAt(i / n);
      this.x.push(p.x); this.z.push(p.z); this.tx.push(t.x); this.tz.push(t.z);
      const k = this.key(p.x, p.z); this.buckets.set(k, [...(this.buckets.get(k) ?? []), i]);
    }
    this.length = n * this.step;
    this.bridge = this.near(-570, 150).s;
    const e = this.x.length - 1;
    this.pads = [{ x: this.x[0] + 6, z: this.z[0], r: 15 }, { x: this.x[e], z: this.z[e], r: 22 }];
  }
  private key(x: number, z: number) { return Math.floor(x / 40) * 4096 + Math.floor(z / 40); }

  near(x: number, z: number): Near {
    let b = -1, d = Infinity;
    const cx = Math.floor(x / 40), cz = Math.floor(z / 40);
    for (let r = 1; r <= 4 && b < 0; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const k of this.buckets.get((cx + i) * 4096 + cz + j) ?? []) {
      const q = (this.x[k] - x) ** 2 + (this.z[k] - z) ** 2; if (q < d) { d = q; b = k; }
    }
    if (b < 0) for (let k = 0; k < this.x.length; k += 4) { const q = (this.x[k] - x) ** 2 + (this.z[k] - z) ** 2; if (q < d) { d = q; b = k; } }
    const tx = this.tx[b], tz = this.tz[b], dx = x - this.x[b], dz = z - this.z[b], along = dx * tx + dz * tz, end = b === 0 || b === this.x.length - 1;
    // positive offset is to the right when driving east
    return { i: b, s: b * this.step + (end ? 0 : along), off: dz * tx - dx * tz, dist: Math.sqrt(d), tx, tz, x: this.x[b], z: this.z[b] };
  }
  at(s: number, off = 0, out = new THREE.Vector3()) {
    const f = Math.min(this.x.length - 1.001, Math.max(0, s / this.step)), i = Math.floor(f), k = f - i, tx = mix(this.tx[i], this.tx[i + 1], k), tz = mix(this.tz[i], this.tz[i + 1], k);
    out.set(mix(this.x[i], this.x[i + 1], k) - tz * off, 0, mix(this.z[i], this.z[i + 1], k) + tx * off);
    out.y = this.height(out.x, out.z);
    return out;
  }
  /** heading in the player's convention: 0 looks north (-z), positive turns left */
  yaw(s: number, east = true) { const i = Math.min(this.x.length - 1, Math.max(0, Math.round(s / this.step))), k = east ? 1 : -1; return Math.atan2(-this.tx[i] * k, -this.tz[i] * k); }

  /** long, low hills; level through the town, at both ends and on the bridge */
  lift(s: number) {
    const t0 = this.town0, t1 = this.town1, away = s < t0 ? t0 - s : s > t1 ? s - t1 : 0;
    return (Math.sin(s * 0.0125) + 0.6 * Math.sin(s * 0.031 + 1.3)) * 1.5 * smooth(0, 130, away) * smooth(30, 130, Math.abs(s - this.bridge)) * smooth(20, 120, s) * smooth(30, 130, this.length - s);
  }
  private _t0 = 0; private _t1 = 0;
  get town0() { return (this._t0 ||= this.near(TOWN.x0, 16.2).s); }
  get town1() { return (this._t1 ||= this.near(TOWN.x1, 16.2).s); }
  static inTown(x: number, z: number) { return x > TOWN.x0 && x < TOWN.x1 && z > TOWN.z0 && z < TOWN.z1; }

  private noise(x: number, z: number) { return Math.sin(x * 0.043 + Math.sin(z * 0.031) * 1.7) * 0.5 + Math.sin(z * 0.057 + x * 0.019) * 0.35 + Math.sin(x * 0.21 + z * 0.17) * 0.06; }

  /** height across the road at distance s, offset off */
  profile(s: number, off: number, x: number, z: number) {
    const o = Math.abs(off), e = this.lift(s);
    // ditches fade out where the road meets the baked town
    const edge = Math.min(Math.abs(s - this.town0), Math.abs(s - this.town1)), d = smooth(0, 40, edge);
    let h = o < HALF ? -0.16 : o < 4.4 ? mix(-0.16, 0.14, smooth(HALF, 4.4, o)) : o < 7.2 ? mix(0.14, -0.6 * d, smooth(4.4, 7.2, o)) : mix(-0.6 * d, 0, smooth(7.2, 12, o));
    if (o > 12) h += this.noise(x, z) * 0.9 * smooth(12, 40, o) * d;
    const c = Math.abs(s - this.bridge);
    if (c < 24 && o > HALF + 0.25) h -= 4.2 * smooth(23, 9, c) * smooth(HALF + 0.25, HALF + 1.6, o);
    return h + e;
  }
  height(x: number, z: number) {
    if (Road.inTown(x, z)) {
      if (z > 13.2 && z < 18.8) return -0.16;
      if (x > 3.2 && x < 14.6 && z > 2.4 && z <= 13.2) return -0.13;
      return z >= 18.8 && z < 21 ? mix(-0.16, 0.08, smooth(18.8, 20, z)) : z > 11.4 && z <= 13.2 ? mix(-0.16, 0.16, smooth(13.2, 12, z)) : -0.02;
    }
    const n = this.near(x, z), h = this.profile(n.s, n.off, x, z);
    for (const p of this.pads) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 8) return mix(-0.16, h, smooth(p.r, p.r + 8, d)); }
    return h;
  }
  surface(x: number, z: number): Surface {
    if (Road.inTown(x, z)) return z > 13 && z < 19.2 ? 'packed' : x > 3 && x < 14.8 && z > 1.5 && z <= 13 ? 'yard' : z > 11 && z < 21 ? 'verge' : 'field';
    for (const p of this.pads) if (Math.hypot(x - p.x, z - p.z) < p.r) return 'yard';
    const n = this.near(x, z), o = Math.abs(n.off);
    if (o < HALF + 0.3) return Math.abs(n.s - this.bridge) < 17 ? 'ice' : 'packed';
    return o < 6 ? 'verge' : 'field';
  }
}

/** Upright things the truck and people cannot pass through: boxes at any angle, and posts. */
export interface Solid { x: number; z: number; hx: number; hz: number; yaw: number; r: number; on: boolean; name?: string; /** foot traffic passes */ low?: boolean }
export class Solids {
  readonly all = new Set<Solid>();
  private grid = new Map<number, Set<Solid>>();
  private loose = new Set<Solid>();
  private key(x: number, z: number) { return Math.floor(x / 24) * 4096 + Math.floor(z / 24); }
  box(x: number, z: number, w: number, d: number, yaw = 0, o: Partial<Solid> = {}) { return this.put({ x, z, hx: w / 2, hz: d / 2, yaw, r: 0, on: true, ...o }); }
  post(x: number, z: number, r: number, o: Partial<Solid> = {}) { return this.put({ x, z, hx: 0, hz: 0, yaw: 0, r, on: true, ...o }); }
  /** something that moves is checked every time instead of being filed by place */
  moving(s: Solid) { this.all.add(s); this.loose.add(s); return s; }
  private put(s: Solid) {
    this.all.add(s);
    const R = Math.hypot(s.hx, s.hz) + s.r + 2;
    for (let x = s.x - R; x < s.x + R + 24; x += 24) for (let z = s.z - R; z < s.z + R + 24; z += 24) { const k = this.key(x, z); let g = this.grid.get(k); if (!g) this.grid.set(k, (g = new Set())); g.add(s); }
    return s;
  }
  remove(s: Solid) { this.all.delete(s); this.loose.delete(s); for (const g of this.grid.values()) g.delete(s); }
  clear() { this.all.clear(); this.loose.clear(); this.grid.clear(); }
  /** Push a circle out of everything it touches. `hit` gets the contact normal and depth. */
  push(p: { x: number; z: number }, r: number, hit?: (nx: number, nz: number, d: number, s: Solid) => void, skip?: (s: Solid) => boolean) {
    const one = (s: Solid) => {
      if (!s.on || skip?.(s)) return;
      const dx = p.x - s.x, dz = p.z - s.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw);
      // into the box's own axes; yaw turns the way three.js turns objects
      const lx = dx * c - dz * n, lz = dx * n + dz * c, qx = Math.min(s.hx, Math.max(-s.hx, lx)), qz = Math.min(s.hz, Math.max(-s.hz, lz));
      let ex = lx - qx, ez = lz - qz, depth: number; const d = Math.hypot(ex, ez);
      if (d > 1e-6) { depth = r + s.r - d; if (depth <= 0) return; ex /= d; ez /= d; }
      else { const ax = s.hx - Math.abs(lx), az = s.hz - Math.abs(lz); if (ax < az) { ex = Math.sign(lx) || 1; ez = 0; depth = ax + r + s.r; } else { ex = 0; ez = Math.sign(lz) || 1; depth = az + r + s.r; } }
      const nx = ex * c + ez * n, nz = -ex * n + ez * c;
      p.x += nx * depth; p.z += nz * depth;
      hit?.(nx, nz, depth, s);
    };
    for (const s of this.grid.get(this.key(p.x, p.z)) ?? []) one(s);
    for (const s of this.loose) one(s);
  }
}
