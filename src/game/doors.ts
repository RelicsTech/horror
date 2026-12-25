import * as THREE from 'three';
import type { Game } from './game';

interface Spec { open: number; w: number; axis: 'x' | 'z'; dir: number; label: string; metal?: boolean }
/** open = swing in degrees; axis/dir = which way the closed leaf runs from its hinge */
const SPEC: Record<string, Spec> = {
  door_front: { open: -98, w: 0.92, axis: 'x', dir: -1, label: 'Front door', metal: true },
  door_living: { open: -96, w: 0.9, axis: 'x', dir: 1, label: 'Door' },
  door_bed: { open: 96, w: 0.88, axis: 'x', dir: -1, label: 'Bedroom' },
  door_bath: { open: 92, w: 0.8, axis: 'x', dir: 1, label: 'Bathroom' },
  door_sw_l: { open: 95, w: 0.72, axis: 'x', dir: 1, label: 'Switch room', metal: true },
  door_sw_r: { open: -95, w: 0.72, axis: 'x', dir: -1, label: 'Switch room', metal: true },
  door_power: { open: -92, w: 0.9, axis: 'z', dir: -1, label: 'Power room', metal: true },
  door_stairs: { open: -92, w: 0.9, axis: 'z', dir: 1, label: 'Cable vault', metal: true },
  door_back: { open: 85, w: 0.95, axis: 'z', dir: -1, label: 'Back door', metal: true },
};

export class Door {
  t = 0;
  want = 0;
  locked: string | null = null;
  moving = false;
  readonly center = new THREE.Vector3();
  constructor(readonly name: string, readonly node: THREE.Object3D, readonly s: Spec) {}
  get isOpen() { return this.want > 0.5; }
}

export class Doors {
  readonly all = new Map<string, Door>();
  constructor(private g: Game) {}

  attach() {
    this.all.clear();
    this.g.player.blockers.clear();
    for (const [n, s] of Object.entries(SPEC)) {
      const p = this.g.level.props.get(n);
      if (!p) continue;
      const d = new Door(n, p.node, s);
      const a = p.home, w = s.w * s.dir, h = 2.05;
      const min = new THREE.Vector3(Math.min(a.x, s.axis === 'x' ? a.x + w : a.x - 0.04), a.y - 0.1, Math.min(a.z, s.axis === 'z' ? a.z + w : a.z - 0.04));
      const max = new THREE.Vector3(Math.max(a.x, s.axis === 'x' ? a.x + w : a.x + 0.04), a.y + h, Math.max(a.z, s.axis === 'z' ? a.z + w : a.z + 0.04));
      d.center.addVectors(min, max).multiplyScalar(0.5);
      this.g.player.blockers.set(n, { min, max, on: true });
      this.all.set(n, d);
      this.g.use.add({
        id: n, label: s.label, verb: 'Open', at: d.center.clone().setY(a.y + 1.05), r: 0.42, reach: 1.7, minor: false,
        use: () => this.toggle(n),
      });
    }
  }

  toggle(n: string) {
    const d = this.all.get(n)!;
    if (d.locked) {
      this.g.sfx('door_locked', { at: d.center, gain: 0.7 });
      this.g.caption('door rattles', d.center);
      this.g.think(d.locked);
      return;
    }
    this.set(n, !d.isOpen);
    // double doors open together
    const pair = n === 'door_sw_l' ? 'door_sw_r' : n === 'door_sw_r' ? 'door_sw_l' : '';
    if (pair) this.set(pair, d.isOpen, true);
  }

  set(n: string, open: boolean, quiet = false, instant = false) {
    const d = this.all.get(n);
    if (!d || d.isOpen === open) return;
    d.want = open ? 1 : 0;
    d.moving = true;
    if (instant) { d.t = d.want; this.pose(d); d.moving = false; }
    else if (!quiet) {
      this.g.sfx(open ? (d.s.metal ? 'door_metal_open' : 'door_wood_open') : d.s.metal ? 'door_metal_close' : 'door_wood_close', { at: d.center, gain: 0.75 });
      this.g.caption(open ? 'door opens' : 'door closes', d.center, 1.6);
    }
    const u = this.g.use.items.get(n);
    if (u) u.verb = open ? 'Close' : 'Open';
    this.g.player.blockers.get(n)!.on = !open;
  }
  lock(n: string, why: string | null) {
    const d = this.all.get(n);
    if (!d) return;
    if (why && d.isOpen) this.set(n, false, true, true);
    d.locked = why;
  }
  private pose(d: Door) {
    const e = d.t * d.t * (3 - 2 * d.t);
    d.node.rotation.y = THREE.MathUtils.degToRad(d.s.open) * e;
  }
  update(dt: number) {
    for (const d of this.all.values()) {
      if (!d.moving) continue;
      d.t = THREE.MathUtils.clamp(d.t + Math.sign(d.want - d.t) * dt * 1.7, 0, 1);
      if (Math.abs(d.t - d.want) < 0.01) { d.t = d.want; d.moving = false; }
      this.pose(d);
    }
  }
  snapshot() { return Object.fromEntries([...this.all].map(([k, d]) => [k, [+d.isOpen, d.locked]])) as Record<string, [number, string | null]>; }
  restore(s: Record<string, [number, string | null]>) {
    for (const [k, [o, l]] of Object.entries(s)) { this.lock(k, null); this.set(k, !!o, true, true); if (this.all.has(k)) this.all.get(k)!.locked = l; }
  }
}
