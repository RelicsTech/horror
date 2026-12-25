import * as THREE from 'three';
import type { Game } from '../game/game';
import type { Actor } from '../actors/actors';
import { Country } from './country';
import { HALF, Road } from './road';
import { Truck, Look } from './truck';
import { Vehicle } from './vehicle';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Erin's truck and the world it drives in. On foot the truck is a thing in the yard with a door handle;
 * inside it the same camera sits behind the wheel, so there is never a cut between walking and driving.
 */
export class Driving {
  readonly country: Country;
  readonly truck: Truck;
  readonly car: Vehicle;
  on = false;
  /** what the story allows; a string is the reason it does not */
  mayEnter: boolean | string = true;
  mayExit: boolean | string = true;
  /** hold the pedals for a scene: the truck coasts to a stop */
  held = false;
  lights = true;
  /** distance to someone following, for the mirror */
  tail: { v: Vehicle; t: Truck } | null = null;
  readonly riders: { a: Actor; seat: THREE.Vector3 }[] = [];
  readonly others = new Map<string, Truck>();
  onEnter: () => void = () => {};
  onExit: () => void = () => {};
  onBump: (speed: number) => void = () => {};
  private busy = false;
  private sit = 0;
  private from = new THREE.Vector3();
  private stuck = 0;
  /** headlights stay on when she gets out */
  leaveOn = false;
  private sound: { ctx: AudioContext; low: OscillatorNode; high: OscillatorNode; lp: BiquadFilterNode; eng: GainNode; road: GainNode; rf: BiquadFilterNode; out: GainNode } | null = null;
  private bumpT = 0;
  private lastYaw = 0;
  private v = new THREE.Vector3();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private q = new THREE.Quaternion();

  constructor(private g: Game) {
    this.country = new Country(g);
    this.truck = new Truck('service', this.country.fresh, true, this.country.cab);
    this.car = new Vehicle(this.country.road, this.country.solids);
    this.car.solid = this.country.solids.moving({ x: 0, z: 0, hx: 0.98, hz: 2.72, yaw: 0, r: 0, on: true, name: 'truck' });
    this.car.onHit = (s) => this.hit(s);
    this.country.group.add(this.truck.root);
    this.yard();
    this.place(9, 9.4, 0);
  }
  ready() { return this.country.ready(); }

  /** What stands in the yard and along the street, found by feeling the level's own collision from above. */
  private yard() {
    const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0)), S = this.country.solids, st = 0.4;
    for (let x = -26; x < 40; x += st) for (let z = 0.6; z < 23.5; z += st) {
      ray.origin.set(x, 1.5, z);
      const h = this.g.level.bvh.raycastFirst(ray, THREE.DoubleSide);
      if (h && h.point.y > 0.42) S.box(x, z, st, st, 0, { name: 'yard', low: true });
    }
  }

  // ------------------------------------------------------------ putting things places
  place(x: number, z: number, yaw: number) { this.car.place(x, z, yaw); this.lastYaw = yaw; this.truck.pose(this.car, 0); }
  /** On the road at a distance along it, in the right-hand lane. */
  placeOn(s: number, east = true, off = 1.55) { const p = this.country.road.at(s, east ? off : -off); this.place(p.x, p.z, this.country.road.yaw(s, east)); }
  other(name: string, look: Look): Truck {
    let t = this.others.get(name);
    if (!t) { this.others.set(name, (t = new Truck(look, this.country.fresh))); this.country.group.add(t.root); }
    t.root.visible = true; return t;
  }
  park(name: string, look: Look, x: number, z: number, yaw: number, lights = false) {
    const t = this.other(name, look), S = this.country.solids; t.park(x, this.country.road.height(x, z), z, yaw); t.lights(lights, 0);
    for (const s of [...S.all]) if (s.name === 'car_' + name) S.remove(s);
    S.box(x, z, 1.96, look === 'sedan' ? 4.9 : 5.5, yaw, { name: 'car_' + name }); return t;
  }
  unpark(name: string) { const S = this.country.solids; for (const s of [...S.all]) if (s.name === 'car_' + name) S.remove(s); const t = this.others.get(name); if (t) t.root.visible = false; }
  clear() { for (const k of [...this.others.keys()]) this.unpark(k); this.riders.length = 0; this.tail = null; this.truck.mirror(null); this.held = false; this.mayEnter = this.mayExit = true; this.onEnter = this.onExit = () => {}; this.country.gap.board.visible = true; }
  board(a: Actor, seat: 'mid' | 'right') { a.setPose('sit', 0); a.solid = false; a.look = null; this.riders.push({ a, seat: Truck.SEAT[seat] }); a.root.visible = true; this.carry(); }
  unboard(a: Actor) { const i = this.riders.findIndex((r) => r.a === a); if (i >= 0) this.riders.splice(i, 1); a.root.rotation.set(0, this.car.yaw + Math.PI, 0); a.solid = true; }

  get speed() { return this.car.speed; }
  get mph() { return Math.abs(this.car.speed) * 2.237; }
  /** distance along the road, junction to farm */
  get s() { return this.country.road.near(this.car.x, this.car.z).s; }
  /** where the driver's radio is, for captions and voices */
  readonly radio = new THREE.Object3D();
  doorAt(side = -1, out = new THREE.Vector3()) { return this.truck.world(out.set(side * 1.0, 1.05, -0.15), out); }

  // ------------------------------------------------------------ in and out
  async enter(instant = false) {
    if (this.on || this.busy) return;
    const p = this.g.player;
    this.busy = true; this.on = true; this.g.use.remove('truck');
    this.from.copy(p.head); this.sit = instant ? 1 : 0; p.canMove = false; p.canLook = true; p.fixedEye = 1.5; this.stuck = 0; this.lastYaw = this.car.yaw;
    this.car.solid!.on = false; this.g.player.vel.set(0, 0, 0);
    if (instant) { p.yaw = this.car.yaw; p.pitch = -0.04; this.busy = false; this.engine(true); this.onEnter(); return; }
    void this.g.sfx('truck_door', { at: this.doorAt(), gain: 0.8 });
    const y0 = p.yaw, t0 = p.pitch, y1 = y0 + wrap(this.car.yaw - y0);
    await this.run(0.95, (k) => { this.sit = k; p.yaw = y0 + (y1 - y0) * k; p.pitch = t0 + (-0.04 - t0) * k; });
    this.engine(true); this.busy = false; this.onEnter();
  }
  /** Somewhere to stand beside the truck, driver's side first. */
  private exitSpot(): THREE.Vector3 | null {
    const S = this.country.solids, me = this.car.solid!;
    for (const [sx, sz] of [[-1.5, -0.2], [1.5, -0.2], [-1.5, 1.5], [1.5, 1.5], [0, 3.4]]) {
      const q = this.truck.root.localToWorld(this.v.set(sx, 0, sz)).clone(), t = { x: q.x, z: q.z }; S.push(t, 0.3, undefined, (s) => s === me);
      const y = this.country.road.height(q.x, q.z);
      if (Math.hypot(t.x - q.x, t.z - q.z) < 0.02 && Math.abs(y - this.car.y) < 0.9) return q.setY(y + 0.05);
    }
    return null;
  }
  async exit(instant = false) {
    if (!this.on || this.busy) return;
    const to = this.exitSpot(), p = this.g.player;
    if (!to) { this.g.think("The door won't open here. I need more room."); return; }
    this.busy = true; this.engine(false); this.car.vx = this.car.vz = 0;
    if (!instant) void this.g.sfx('truck_door', { at: this.doorAt(), gain: 0.8 });
    const eye = p.cam.position.clone(), end = to.clone().setY(to.y + 1.6);
    if (!instant) await this.run(0.9, (k) => { this.sit = 1 - k; this.from.copy(end); });
    void eye;
    this.on = false; this.busy = false; this.sit = 0; this.car.solid!.on = true; this.car.place(this.car.x, this.car.z, this.car.yaw);
    p.pos.copy(to); p.vel.set(0, 0, 0); p.fixedEye = null; p.eye = 1.6; p.lookLimit = null; p.canMove = p.canLook = true; p.syncCamera(0); this.onExit();
  }
  private run(s: number, f: (k: number) => void) {
    return new Promise<void>((r) => { let t = 0; this.anim = (dt) => { t += dt; const k = Math.min(1, t / s); f(k * k * (3 - 2 * k)); if (k >= 1) { this.anim = null; r(); } }; });
  }
  private anim: ((dt: number) => void) | null = null;

  // ------------------------------------------------------------ frame
  /** Runs after the player's own update, before anything reads the camera. */
  update(dt: number) {
    const g = this.g, i = g.input, c = this.car, p = g.player;
    this.anim?.(dt);
    const live = this.on && !this.busy && !this.held, d = i.down;
    if (this.on) {
      // coasting to a halt for a scene, foot gently on the brake
      const halt = this.on && (this.held || this.busy) && c.speed > 0.15;
      c.update(dt, { gas: live && d.has('fwd') ? 1 : 0, brake: live && d.has('back') ? 1 : halt ? 0.45 : 0, steer: live ? +d.has('left') - +d.has('right') : 0, hand: live && d.has('hand') });
      // the eyes turn with the truck, then look around freely inside it
      p.yaw += c.yaw - this.lastYaw; this.lastYaw = c.yaw;
      if (!this.busy) p.lookLimit = [c.yaw, 2.75, -0.95, 0.6];
      if (live && i.consume('use') && Math.abs(c.speed) < 1.2) { if (this.mayExit === true) void this.exit(); else if (typeof this.mayExit === 'string') g.think(this.mayExit); }
      const push = live && (d.has('fwd') || d.has('back')); this.stuck = push && Math.abs(c.speed) < 0.35 ? this.stuck + dt : Math.max(0, this.stuck - dt * 2);
      if (live && i.consume('reset')) this.recover();
    }
    this.truck.pose(c, dt, this.on); this.truck.lights((this.on || this.leaveOn) && this.lights, this.on ? c.braking : 0);
    this.truck.root.updateMatrixWorld(true); this.carry();
    this.truck.body.localToWorld(this.radio.position.set(0.02, 1.02, -0.72)); this.radio.updateMatrixWorld();
    if (this.tail) { const o = this.tail.v, dx = o.x - c.x, dz = o.z - c.z, back = -(dx * c.fx + dz * c.fz), side = dx * -c.fz + dz * c.fx, r = Math.hypot(dx, dz); this.truck.mirror(back > 0 && r < 160 ? r : null, side / Math.max(4, back)); }
    if (this.on) this.camera(); else this.foot(p);
    this.beam(); this.hum(dt); g.sky.shelter(this.on ? this.sit : 0);
    this.country.update(p.head);
    this.handle();
  }
  private camera() {
    const p = this.g.player, cam = p.cam, k = this.sit;
    this.truck.world(Truck.EYE, this.v);
    // lean a little when looking back over a shoulder
    const turn = wrap(p.yaw - this.car.yaw), lean = Math.max(0, Math.abs(turn) - 1.3) * 0.13 * Math.sign(turn);
    this.v.x += -Math.cos(this.car.yaw) * lean; this.v.z += Math.sin(this.car.yaw) * lean;
    cam.position.lerpVectors(this.from, this.v, k); if (k < 1) cam.position.y += Math.sin(k * Math.PI) * -0.12;
    const soft = p.bob ? 0.6 : 0.25, c = Math.cos(turn), s = Math.sin(turn);
    cam.rotation.set(p.pitch + (this.car.pitch * c + this.car.roll * s) * soft * k, p.yaw, (this.car.roll * c - this.car.pitch * s) * soft * k, 'YXZ');
    // the player's body goes along, so zones, sounds and saves know where she is
    p.pos.set(this.car.x, this.car.y, this.car.z);
  }
  /** On foot outdoors: the ground beyond the town, things in the way, and how far is too far. */
  private far = 0;
  private foot(p: Game['player']) {
    if (this.g.level.current !== 'ext' || !p.canMove) return;
    const q = { x: p.pos.x, z: p.pos.z }; this.country.solids.push(q, 0.26, undefined, (s) => !!s.low); p.pos.x = q.x; p.pos.z = q.z;
    const R = this.country.road;
    if (!Road.inTown(q.x, q.z)) { const h = R.height(q.x, q.z); if (p.pos.y < h + 0.02) { p.pos.y += (h - p.pos.y) * 0.5; if (p.vel.y < 0) p.vel.y = 0; } }
    const d = Math.hypot(q.x - this.car.x, q.z - this.car.z), max = Road.inTown(q.x, q.z) ? 48 : 42;
    if (d > max) { p.pos.x = this.car.x + ((q.x - this.car.x) / d) * max; p.pos.z = this.car.z + ((q.z - this.car.z) / d) * max; if (this.g.engine.time - this.far > 9) { this.far = this.g.engine.time; this.g.think("Not in this. I'd lose sight of the truck."); } }
    p.syncCamera(0);
  }
  private handle() {
    const g = this.g, near = !this.on && !this.busy && this.mayEnter && g.level.current === 'ext', has = g.use.items.has('truck');
    if (near && !has) g.use.add({ id: 'truck', label: 'Truck', verb: 'Get in', at: new THREE.Vector3(), r: 0.75, reach: 1.9, use: () => { if (this.mayEnter === true) void this.enter(); else if (typeof this.mayEnter === 'string') g.think(this.mayEnter); } });
    else if (!near && has) g.use.remove('truck');
    // whichever door is nearer; she slides across if it is the wrong one
    const u = g.use.items.get('truck'); if (u) { const a = this.doorAt(-1).clone(), b = this.doorAt(1).clone(), h = g.player.head; (u.at as THREE.Vector3).copy(a.distanceTo(h) < b.distanceTo(h) + 0.4 ? a : b); }
  }
  /** Back on the crown of the road, facing the way she was going. */
  recover() {
    if (this.stuck < 1.2 && Road.inTown(this.car.x, this.car.z)) return;
    const n = this.country.road.near(this.car.x, this.car.z), east = this.car.fx * n.tx + this.car.fz * n.tz > 0; this.stuck = 0;
    const s = THREE.MathUtils.clamp(n.s, 16, this.country.road.length - 18), y = this.g.player.yaw - this.car.yaw; this.placeOn(s, east, HALF * 0.4); this.g.player.yaw = this.car.yaw + wrap(y);
  }
  get wantsHelp() { return this.on && this.stuck > 2.5; }
  private carry() {
    for (const r of this.riders) {
      const a = r.a, b = this.truck.body; b.getWorldQuaternion(this.q); a.root.quaternion.copy(this.q).multiply(new THREE.Quaternion().setFromEuler(this.e.set(0, Math.PI, 0)));
      // seat height is where the hips go; the figure hangs its legs from there
      a.root.position.copy(b.localToWorld(this.v.copy(r.seat).setY(r.seat.y - 0.5)));
    }
  }
  private beam() {
    const l = this.g.engine.head, on = (this.on || this.leaveOn) && this.lights;
    l.intensity = on ? 420 : 0; if (!on) return;
    // snow scatters a beam that skims it; a flat surface here would not, so the lamp sits higher than the real ones
    l.position.copy(this.truck.world(this.v.set(0, 3.3, -2.9))); l.target.position.copy(this.truck.world(this.v.set(0.8, 0.2, -30))); l.target.updateMatrixWorld();
  }

  // ------------------------------------------------------------ sound
  /** The engine is made here rather than recorded, so that it follows the pedal exactly. */
  private engine(on: boolean) {
    const a = this.g.audio, c = a.ctx;
    if (on && !this.sound) {
      const out = c.createGain(), eng = c.createGain(), lp = c.createBiquadFilter(), low = c.createOscillator(), high = c.createOscillator(), hg = c.createGain(), road = c.createGain(), rf = c.createBiquadFilter(), n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
      let k = 0; for (let i = 0; i < d.length; i++) { k = k * 0.96 + (Math.random() * 2 - 1) * 0.04; d[i] = k * 5; }
      const w = c.createPeriodicWave(new Float32Array([0, 1, 0.55, 0.6, 0.3, 0.42, 0.16, 0.2, 0.1, 0.12]), new Float32Array(10));
      low.setPeriodicWave(w); high.type = 'sawtooth'; hg.gain.value = 0.12; lp.type = 'lowpass'; lp.frequency.value = 220; rf.type = 'lowpass'; rf.frequency.value = 300; n.buffer = b; n.loop = true; out.gain.value = 0; eng.gain.value = 0.3; road.gain.value = 0;
      low.connect(lp); high.connect(hg).connect(lp); lp.connect(eng).connect(out); n.connect(rf).connect(road).connect(out); a.drone(out); low.start(); high.start(); n.start();
      this.sound = { ctx: c, low, high, lp, eng, road, rf, out };
    }
    if (this.sound) { const t = c.currentTime; this.sound.out.gain.cancelScheduledValues(t); this.sound.out.gain.setTargetAtTime(on ? 0.5 : 0, t, on ? 0.25 : 0.12); if (on) { this.sound.low.frequency.setValueAtTime(25, t); this.rpm = 14; } }
  }
  private rpm = 14;
  private hum(dt: number) {
    const s = this.sound; if (!s) return;
    const c = this.car, v = Math.abs(c.speed), gear = v < 5 ? v / 5 : v < 10.5 ? (v - 3.2) / 7.3 : (v - 6) / 18, want = 24 + 38 * Math.min(1, gear) * (v > 0.3 ? 1 : 0) + 14 * c.throttle, t = s.ctx.currentTime;
    this.rpm += (want - this.rpm) * (1 - Math.exp(-dt * 4)); s.low.frequency.setTargetAtTime(this.rpm * 1.8, t, 0.04); s.high.frequency.setTargetAtTime(this.rpm * 3.62, t, 0.04);
    s.lp.frequency.setTargetAtTime(300 + c.throttle * 520 + v * 14, t, 0.08); s.eng.gain.setTargetAtTime(0.24 + c.throttle * 0.2, t, 0.08);
    const rough = c.surface === 'packed' ? 1 : c.surface === 'ice' ? 0.35 : 1.7; s.road.gain.setTargetAtTime(Math.min(1, v / 16) * 0.55 * rough + c.slip * Math.min(1, v / 5) * 0.5, t, 0.08); s.rf.frequency.setTargetAtTime(220 + v * 38 + c.slip * 900, t, 0.08);
  }
  private hit(speed: number) {
    const t = this.g.engine.time; if (t - this.bumpT < 0.35) return; this.bumpT = t;
    void this.g.sfx(speed > 4 ? 'sledge_1' : 'thud', { gain: Math.min(1, 0.25 + speed * 0.09), direct: true, rate: 0.8 }); this.onBump(speed);
  }
  /** Quiet and still, for menus and level changes. */
  stop() { this.anim = null; this.busy = false; if (this.on) { this.on = false; this.sit = 0; this.car.solid!.on = true; } this.engine(false); this.beam(); this.clear(); }

  /** A point on the road ahead, so that directions follow the bends instead of pointing across the fields. */
  aim(to: THREE.Vector3, out = new THREE.Vector3()) {
    const R = this.country.road, a = this.s, b = R.near(to.x, to.z).s; if (Math.abs(b - a) < 45) return out.copy(to);
    return R.at(a + Math.sign(b - a) * 42, 0, out).setY(this.car.y + 1.3);
  }
  snapshot() { return { at: this.car.snapshot(), on: this.on }; }
  restore(s: { at: number[]; on: boolean } | undefined) { this.stop(); if (!s) return; this.place(s.at[0], s.at[1], s.at[2]); if (s.on) void this.enter(true); }
}
