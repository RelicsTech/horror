import * as THREE from 'three';
import type { MeshBVH } from 'three-mesh-bvh';
import type { Input } from './input';

export interface Blocker {
  min: THREE.Vector3;
  max: THREE.Vector3;
  on: boolean;
}

const RADIUS = 0.24;
const STAND = 1.6;
const CROUCH = 0.86;

/** First-person body: capsule against a BVH, eased acceleration, footfalls, and hooks for scripted cameras. */
export class Player {
  /** feet */
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  eye = STAND;
  canMove = true;
  canLook = true;
  canCrouch = false;
  forceCrouch = false;
  /** scripted eye height (sitting, lying down); null walks at standing or crouching height */
  fixedEye: number | null = null;
  speed = 1;
  sensitivity = 1;
  invertY = false;
  bob = 1;
  /** limits looking around while seated: [yaw centre, yaw range, pitch min, pitch max] */
  lookLimit: [number, number, number, number] | null = null;
  bvh: MeshBVH | null = null;
  blockers = new Map<string, Blocker>();
  onStep: (surface: string, run: boolean) => void = () => {};
  surfaceAt: (p: THREE.Vector3) => string = () => 'tile';
  /** how far and how fast the head turned this frame, for the "don't react" rule */
  turnRate = 0;
  sway = 0;
  private stride = 0;
  private bobT = 0;
  private bobA = 0;
  private lift = 0;
  private seg = new THREE.Line3();
  private box = new THREE.Box3();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private smoothDX = 0;
  private smoothDY = 0;

  constructor(readonly cam: THREE.PerspectiveCamera) {
    cam.rotation.order = 'YXZ';
  }

  place(p: THREE.Vector3, yaw: number, pitch = 0) {
    this.pos.copy(p);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = pitch;
    this.lift = 0;
    this.syncCamera(0);
  }

  get head() {
    return this.cam.position;
  }

  update(dt: number, input: Input) {
    const k = 0.0021 * this.sensitivity;
    if (this.canLook) {
      // a trace of smoothing takes the edge off low-DPI mice without adding lag
      this.smoothDX = THREE.MathUtils.lerp(this.smoothDX, input.dx, 0.72);
      this.smoothDY = THREE.MathUtils.lerp(this.smoothDY, input.dy, 0.72);
      const y0 = this.yaw, p0 = this.pitch;
      this.yaw -= this.smoothDX * k;
      this.pitch -= this.smoothDY * k * (this.invertY ? -1 : 1);
      this.pitch = THREE.MathUtils.clamp(this.pitch, -1.45, 1.45);
      if (this.lookLimit) {
        const [c, r, lo, hi] = this.lookLimit;
        const d = Math.atan2(Math.sin(this.yaw - c), Math.cos(this.yaw - c));
        this.yaw = c + THREE.MathUtils.clamp(d, -r, r);
        this.pitch = THREE.MathUtils.clamp(this.pitch, lo, hi);
      }
      this.turnRate = Math.hypot(this.yaw - y0, this.pitch - p0) / Math.max(dt, 1e-3);
    } else this.turnRate = 0;

    let ix = 0, iz = 0;
    if (this.canMove) {
      ix = +input.down.has('right') - +input.down.has('left');
      iz = +input.down.has('back') - +input.down.has('fwd');
    }
    const crouch = this.forceCrouch || (this.canCrouch && input.down.has('crouch'));
    const run = input.down.has('walk') && !crouch;
    const top = (crouch ? 0.95 : run ? 2.75 : 1.75) * this.speed;
    const l = Math.hypot(ix, iz) || 1;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const wx = ((ix * c + iz * s) / l) * top, wz = ((iz * c - ix * s) / l) * top;
    const acc = 1 - Math.exp(-dt * (ix || iz ? 9 : 12));
    this.vel.x += (wx - this.vel.x) * acc;
    this.vel.z += (wz - this.vel.z) * acc;
    // while a scene is carrying her, gravity must not keep adding up
    this.vel.y = this.canMove ? Math.max(-9, this.vel.y - 14 * dt) : 0;

    if (this.canMove && this.bvh) {
      const steps = Math.ceil((dt * 3) / 0.05) || 1;
      for (let i = 0; i < steps; i++) this.step(dt / steps);
    }

    const sp = Math.hypot(this.vel.x, this.vel.z);
    const h = crouch ? CROUCH : STAND;
    if (this.fixedEye === null) this.eye += (h - this.eye) * (1 - Math.exp(-dt * 7));
    if (this.canMove && sp > 0.25) {
      this.stride += sp * dt;
      const len = run ? 0.86 : crouch ? 0.6 : 0.7;
      if (this.stride > len) {
        this.stride -= len;
        this.onStep(this.surfaceAt(this.pos), run);
      }
    } else this.stride = 0.3;
    this.bobA += ((this.canMove ? Math.min(1, sp / 2) : 0) - this.bobA) * (1 - Math.exp(-dt * 6));
    this.bobT = (this.stride / (run ? 0.86 : 0.7)) * Math.PI;
    this.syncCamera(dt);
  }

  private step(dt: number) {
    const p = this.pos;
    const y0 = p.y;
    p.addScaledVector(this.vel, dt);
    const h = Math.max(0.9, this.eye + 0.1);
    // a capsule standing slightly off the floor walks over thresholds and up stairs
    this.seg.start.set(p.x, p.y + RADIUS + 0.02, p.z);
    this.seg.end.set(p.x, p.y + h - RADIUS, p.z);
    this.box.makeEmpty().expandByPoint(this.seg.start).expandByPoint(this.seg.end).expandByScalar(RADIUS);
    const sx = this.seg.start.x, sy = this.seg.start.y, sz = this.seg.start.z;
    this.bvh!.shapecast({
      intersectsBounds: (b) => b.intersectsBox(this.box),
      intersectsTriangle: (t) => {
        const d = t.closestPointToSegment(this.seg, this.a, this.b);
        if (d < RADIUS && d > 1e-7) {
          const push = this.b.sub(this.a).multiplyScalar((RADIUS - d) / d), up = push.y / (RADIUS - d);
          // ground only ever lifts: slopes cost no speed and nobody slides down a stair standing still
          if (up > 0.6) push.set(0, push.y / (up * up), 0);
          this.seg.start.add(push);
          this.seg.end.add(push);
        }
        return false;
      },
    });
    p.x += this.seg.start.x - sx;
    p.z += this.seg.start.z - sz;
    const dy = this.seg.start.y - sy;
    p.y += dy;
    for (const b of this.blockers.values()) {
      if (!b.on || p.y > b.max.y || p.y + h < b.min.y) continue;
      const cx = THREE.MathUtils.clamp(p.x, b.min.x, b.max.x), cz = THREE.MathUtils.clamp(p.z, b.min.z, b.max.z);
      const ddx = p.x - cx, ddz = p.z - cz, d = Math.hypot(ddx, ddz);
      if (d >= RADIUS) continue;
      if (d > 1e-5) {
        p.x = cx + (ddx / d) * RADIUS;
        p.z = cz + (ddz / d) * RADIUS;
      } else {
        const l = p.x - b.min.x, r = b.max.x - p.x, n = p.z - b.min.z, f = b.max.z - p.z, m = Math.min(l, r, n, f);
        if (m === l) p.x = b.min.x - RADIUS;
        else if (m === r) p.x = b.max.x + RADIUS;
        else if (m === n) p.z = b.min.z - RADIUS;
        else p.z = b.max.z + RADIUS;
      }
    }
    if (dy > 0 && this.vel.y < 0) this.vel.y = 0;
    if (p.y < -30) {
      p.y = 2;
      this.vel.set(0, 0, 0);
    }
    // smooth the camera over stair steps
    const jump = p.y - y0;
    if (Math.abs(jump) < 0.35) this.lift -= jump;
  }

  syncCamera(dt: number) {
    this.lift *= Math.exp(-dt * 12);
    const a = this.bobA * this.bob;
    this.cam.position.set(
      this.pos.x + Math.cos(this.yaw) * Math.sin(this.bobT) * 0.012 * a,
      this.pos.y + this.eye + this.lift - Math.abs(Math.cos(this.bobT)) * 0.02 * a,
      this.pos.z - Math.sin(this.yaw) * Math.sin(this.bobT) * 0.012 * a,
    );
    this.sway += dt;
    this.cam.rotation.set(
      this.pitch + Math.sin(this.sway * 0.9) * 0.0016 * this.bob,
      this.yaw + Math.sin(this.sway * 0.53) * 0.0016 * this.bob,
      Math.sin(this.bobT) * 0.0022 * a,
    );
  }
}
