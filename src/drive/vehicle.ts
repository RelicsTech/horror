import { DRAG, GRIP, Road, Solid, Solids, Surface } from './road';

export interface Controls { gas: number; brake: number; steer: number; hand: boolean }
const G = 9.81, STEP = 1 / 120;

/** What touches things: along, across, radius. Round along the body, with the four square corners on their own. */
const HULL = [[-1.75, 0, 1], [-0.6, 0, 1], [0.6, 0, 1], [1.75, 0, 1], [2.45, -0.68, 0.28], [2.45, 0.68, 0.28], [-2.45, -0.68, 0.28], [-2.45, 0.68, 0.28]] as const;

/**
 * A pickup on snow. Velocity is kept in world space and the tyres pull it round to where the truck points,
 * up to what the surface can give. Ask for more than that and it slides, with no special case for sliding.
 */
export class Vehicle {
  x = 0; z = 0; y = 0;
  /** same convention as the player: 0 faces north, positive turns left */
  yaw = 0;
  vx = 0; vz = 0; yawRate = 0;
  /** road wheel angle, radians, positive left */
  steer = 0;
  pitch = 0; roll = 0; heave = 0;
  /** wheel rotation, for the picture */
  spin = 0;
  /** 0..1, how hard the tyres are sliding */
  slip = 0;
  surface: Surface = 'packed';
  throttle = 0; braking = 0;
  /** -1 reverse, 1 forward */
  gear = 1;
  readonly base: number;
  solid: Solid | null = null;
  onHit: (speed: number, s: Solid) => void = () => {};
  private rest = 0; private vPitch = 0; private vRoll = 0; private vHeave = 0; private sPitch = 0; private sRoll = 0; private lastFwd = 0; private lastLat = 0;

  constructor(readonly road: Road, readonly solids: Solids, o: { base?: number } = {}) { this.base = o.base ?? 3.64; }

  get fx() { return -Math.sin(this.yaw); }
  get fz() { return -Math.cos(this.yaw); }
  /** forward speed, m/s, negative in reverse */
  get speed() { return this.vx * this.fx + this.vz * this.fz; }

  place(x: number, z: number, yaw: number) {
    this.x = x; this.z = z; this.yaw = yaw; this.vx = this.vz = this.yawRate = this.steer = 0; this.throttle = this.braking = this.slip = 0; this.gear = 1;
    this.vPitch = this.vRoll = this.vHeave = this.sPitch = this.sRoll = this.lastFwd = this.lastLat = 0; this.rest = 0;
    this.settle(1); this.sync();
  }

  update(dt: number, c: Controls) {
    this.rest += dt;
    let n = 0;
    while (this.rest >= STEP && n++ < 12) { this.rest -= STEP; this.tick(STEP, c); }
    if (n >= 12) this.rest = 0;
    this.sync();
  }

  private tick(dt: number, c: Controls) {
    const fx = this.fx, fz = this.fz, rx = -fz, rz = fx;
    let u = this.vx * fx + this.vz * fz, w = this.vx * rx + this.vz * rz;
    this.surface = this.road.surface(this.x, this.z);
    const mu = GRIP[this.surface], lim = mu * G, a = Math.abs(u);
    // the back pedal brakes until the truck has stopped, then reverses
    if (this.gear > 0 && u < 0.4 && c.brake > 0.1 && c.gas < 0.1) this.gear = -1;
    if (this.gear < 0 && (c.gas > 0.1 && u > -0.4)) this.gear = 1;
    const go = this.gear > 0 ? c.gas : c.brake, stop = this.gear > 0 ? c.brake : c.gas;
    this.throttle += (go - this.throttle) * (1 - Math.exp(-dt * 5));
    this.braking += (stop - this.braking) * (1 - Math.exp(-dt * 12));
    // wheels turn less the faster it goes, and come back by themselves
    const max = 0.56 / (1 + (a / 9.5) ** 1.7) + 0.028, rate = c.steer ? 0.95 : 1.5;
    this.steer += Math.max(-rate * dt, Math.min(rate * dt, c.steer * max - this.steer));

    const top = this.gear > 0 ? 24 : 5, pull = this.throttle * 3.3 * Math.max(0, 1 - a / top) * this.gear;
    let fwd = Math.max(-lim, Math.min(lim, pull));
    const hold = this.braking * 7.5 + (c.hand ? 3.4 : 0) + DRAG[this.surface] + a * a * 0.0022 + (this.throttle < 0.05 ? 0.35 : 0);
    const held = Math.min(lim + DRAG[this.surface], hold);
    fwd -= Math.sign(u) * Math.min(held, a / dt);
    // friction circle: grip spent on stopping is not there for turning
    const used = Math.min(1, (Math.min(lim, this.braking * 7.5 + (c.hand ? 3.4 : 0)) + Math.abs(pull)) / lim), side = lim * Math.sqrt(Math.max(0.06, 1 - used * used * 0.88));
    const need = -w / 0.11, lat = Math.max(-side, Math.min(side, need));
    const want = (u * Math.tan(this.steer)) / this.base, cap = (side / Math.max(2, a)) * 1.12;
    const target = Math.max(-cap, Math.min(cap, want));
    // the handbrake lets the back step out
    const turn = target + (c.hand && a > 3 ? this.steer * 1.6 : 0);
    this.yawRate += (turn - this.yawRate) * (1 - Math.exp(-dt * (2.4 + 11 * mu)));
    u += fwd * dt; w += lat * dt;
    if (a < 0.05 && go < 0.02) { u *= 0.9; this.yawRate *= 0.9; }
    this.vx = u * fx + w * rx; this.vz = u * fz + w * rz;
    this.x += this.vx * dt; this.z += this.vz * dt; this.yaw += this.yawRate * dt;
    const over = Math.max(Math.abs(w) / 2.2, (Math.abs(want) - cap) * a / 6, stop * (hold - lim) / 9 * Math.min(1, a / 3));
    this.slip += (Math.max(0, Math.min(1, over)) - this.slip) * (1 - Math.exp(-dt * 7));
    this.spin += (this.braking > 0.6 && this.slip > 0.4 ? u * 0.25 : u) / 0.385 * dt;
    this.collide();
    this.lastFwd += (fwd - this.lastFwd) * (1 - Math.exp(-dt * 9)); this.lastLat += ((lat + 0) - this.lastLat) * (1 - Math.exp(-dt * 9));
    this.settle(dt);
  }

  private collide() {
    for (const [o, side, r] of HULL) {
      const p = { x: this.x + this.fx * o - this.fz * side, z: this.z + this.fz * o + this.fx * side }, x0 = p.x, z0 = p.z;
      let hard = 0, last: Solid | null = null;
      this.solids.push(p, r, (nx, nz, _d, s) => {
        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          // lose the part going into it, keep most of the part going along it, and turn away a little
          this.vx -= nx * vn * 1.12; this.vz -= nz * vn * 1.12; this.vx *= 0.985; this.vz *= 0.985;
          const lever = o * (nx * -this.fz + nz * this.fx);
          this.yawRate = Math.max(-1.4, Math.min(1.4, this.yawRate - lever * -vn * 0.10));
          if (-vn > hard) { hard = -vn; last = s; }
        }
      }, (s) => s === this.solid);
      this.x += p.x - x0; this.z += p.z - z0;
      if (last && hard > 0.5) this.onHit(hard, last);
    }
  }

  /** Lie on the ground, then lean on the springs. */
  private settle(dt: number) {
    const h = (f: number, s: number) => this.road.height(this.x + this.fx * f - this.fz * s, this.z + this.fz * f + this.fx * s), b = this.base / 2, t = 0.86;
    const fl = h(b, -t), fr = h(b, t), bl = h(-b, -t), br = h(-b, t), k = 1 - Math.exp(-dt * 16);
    const gp = Math.atan2((fl + fr - bl - br) / 2, this.base), gr = Math.atan2((fl + bl - fr - br) / 2, 2 * t), gy = (fl + fr + bl + br) / 4;
    if (dt >= 1) { this.y = gy; this.pitch = gp; this.roll = gr; this.heave = 0; return; }
    const v = (gy - this.y) * k; this.y += v;
    this.vHeave += (-this.heave * 90 - this.vHeave * 9 - (v / dt) * 0.9) * dt; this.heave = Math.max(-0.09, Math.min(0.09, this.heave + this.vHeave * dt));
    this.vPitch += ((this.lastFwd * 0.0075 - this.sPitch) * 70 - this.vPitch * 9) * dt; this.sPitch += this.vPitch * dt;
    this.vRoll += ((this.lastLat * 0.009 - this.sRoll) * 70 - this.vRoll * 9) * dt; this.sRoll += this.vRoll * dt;
    this.pitch = this.pitch - this.pp + (gp - (this.pitch - this.pp)) * k + this.sPitch; this.pp = this.sPitch;
    this.roll = this.roll - this.pr + (gr - (this.roll - this.pr)) * k + this.sRoll; this.pr = this.sRoll;
  }
  private pp = 0; private pr = 0;
  private sync() { if (this.solid) { this.solid.x = this.x; this.solid.z = this.z; this.solid.yaw = this.yaw; } }
  snapshot() { return [this.x, this.z, this.yaw].map((v) => +v.toFixed(3)); }
}
