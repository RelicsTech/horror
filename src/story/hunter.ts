import * as THREE from 'three';
import type { Actor } from '../actors/actors';
import type { Stage } from './stage';

/**
 * Roy, looking for her in the dark with a trouble lamp. He walks a round and talks as he goes. The glasses give away
 * where he is; her own light and her own feet give away where she is.
 */
export class Hunter {
  private i = 0;
  private wait = 0;
  private seen = 0;
  alert = false;
  /** he gets a little less sharp each time she loses, so nobody is stuck here */
  static losses = 0;
  private stop: () => void;
  private d = new THREE.Vector3();
  private f = new THREE.Vector3();
  private ray = new THREE.Ray();
  constructor(private s: Stage, readonly a: Actor, private round: THREE.Vector3[], private caught: () => void, private pause = 2.2) {
    const g = s.g;
    a.place(round[0], 0); a.root.visible = true; a.setPose('stand', 0); a.look = null;
    a.onStep = (p) => { void g.sfx('step_slow_' + (1 + Math.floor(Math.random() * 4)), { at: p.clone(), gain: 0.5 }); g.feel(p.clone()); g.caption('footsteps', p.clone().setY(p.y + 0.3), 1.3, 'steps'); };
    const l = g.engine.lamp2;
    l.intensity = 16; l.visible = true;
    this.next();
    this.stop = s.every((dt) => this.tick(dt));
  }
  private next() {
    this.i = (this.i + 1) % this.round.length;
    this.s.go(this.a.walk([this.round[this.i]], 0.92).then(() => { this.wait = this.pause * (0.5 + Math.random()); }));
  }
  private tick(dt: number) {
    const g = this.s.g, a = this.a, l = g.engine.lamp2, p = g.player;
    a.root.getWorldDirection(this.f);
    a.hand('R').getWorldPosition(this.d);
    l.position.copy(this.d).addScaledVector(this.f, 0.12);
    l.target.position.copy(l.position).addScaledVector(this.f, 3).add(new THREE.Vector3(Math.sin(g.engine.time * 0.7) * 0.7, -0.5, Math.cos(g.engine.time * 0.53) * 0.7));
    if (this.alert) return;
    if (this.wait > 0 && (this.wait -= dt) <= 0) this.next();
    // sight: distance, facing, line of sight, and how much of herself she is giving away
    const eye = a.pos.clone().setY(a.pos.y + 1.55), h = p.head;
    this.d.copy(h).sub(eye);
    const dist = this.d.length(); this.d.normalize();
    const ang = Math.acos(THREE.MathUtils.clamp(this.d.x * this.f.x + this.d.z * this.f.z, -1, 1));
    let range = g.engine.torchOn ? 9 : 4.6;
    if (p.eye < 1.2) range *= 0.55;
    const sp = Math.hypot(p.vel.x, p.vel.z);
    if (sp < 0.2) range *= 0.8;
    if (g.caps.worn) range *= 1.15; // the lenses glow a little
    if (g.settings.easyLook) range *= 0.65;
    range *= Math.max(0.55, 1 - 0.15 * Hunter.losses);
    let sees = dist < range && ang < 0.95 && Math.abs(h.y - eye.y) < 1.6;
    if (dist < 0.95 && Math.abs(h.y - eye.y) < 1.6) sees = true;
    if (sp > 2.3 && dist < 5.5) sees = true;
    if (sees) {
      this.ray.origin.copy(eye); this.ray.direction.copy(this.d);
      const hit = this.s.g.level.bvh.raycastFirst(this.ray, THREE.DoubleSide);
      if (hit && hit.distance < dist - 0.3) sees = false;
    }
    this.seen = THREE.MathUtils.clamp(this.seen + (sees ? dt * (dist < 2 ? 2 : 1) : -dt * 0.6), 0, 1);
    if (this.seen >= 0.8) {
      this.alert = true; a.onStep = null;
      Hunter.losses++;
      a.look = p.cam; a.walk([h.clone().setY(a.pos.y)], 1.5).catch(() => {});
      this.caught();
    }
  }
  end(hide = true) { this.stop(); this.s.g.engine.lamp2.intensity = 0; if (hide) this.a.root.visible = false; }
}
