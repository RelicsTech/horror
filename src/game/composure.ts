import * as THREE from 'three';
import type { Game } from './game';

/**
 * Don't react. While he is speaking, looking toward the voice, spinning round, or dropping what you're doing
 * tells him you can hear. There is no meter: his sentence breaks off, and that is the warning.
 */
export class Composure {
  active = false;
  source: THREE.Vector3 | null = null;
  speaking = false;
  /** 0 calm .. 1 caught */
  heat = 0;
  /** seconds since the current activity was last kept up; the story resets this */
  idle = 0;
  idleLimit = Infinity;
  onCaught: () => void = () => {};
  onWarn: () => void = () => {};
  private warned = false;
  private d = new THREE.Vector3();
  private f = new THREE.Vector3();
  constructor(private g: Game) {}

  start(source: THREE.Vector3, idleLimit = Infinity) {
    this.active = true;
    this.source = source;
    this.idleLimit = idleLimit;
    this.heat = this.idle = 0;
    this.warned = false;
  }
  stop() {
    this.active = this.speaking = false;
    this.heat = 0;
  }
  update(dt: number) {
    if (!this.active || !this.source) return;
    const easy = this.g.settings.easyLook ? 0.45 : 1;
    let add = -0.35;
    if (this.speaking) {
      this.g.engine.camera.getWorldDirection(this.f);
      this.d.copy(this.source).sub(this.g.player.head);
      const flat = this.f.clone().setY(0).normalize().angleTo(this.d.clone().setY(0).normalize());
      if (flat < 0.42) add = 1.25 * easy;
      else if (flat < 0.62) add = 0.35 * easy;
      if (this.g.player.turnRate > 5.5) add += 1.6 * easy;
      if (this.idleLimit < Infinity) {
        this.idle += dt;
        if (this.idle > this.idleLimit) add += 0.45 * easy;
      }
    } else this.idle = 0;
    this.heat = THREE.MathUtils.clamp(this.heat + add * dt, 0, 1);
    if (this.heat > 0.45 && !this.warned) {
      this.warned = true;
      this.onWarn();
    }
    if (this.heat < 0.15) this.warned = false;
    if (this.heat >= 1) {
      this.stop();
      this.onCaught();
    }
  }
}
