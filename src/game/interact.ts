import * as THREE from 'three';
import { Ray, Vector3 } from 'three';
import type { MeshBVH } from 'three-mesh-bvh';

export interface Usable {
  id: string;
  /** what the thing is, then what pressing Use does */
  label: string;
  verb: string;
  at: THREE.Object3D | THREE.Vector3;
  offset?: THREE.Vector3;
  r: number;
  reach?: number;
  /** seconds to hold; 0 is a tap */
  hold?: number;
  enabled: boolean;
  use: () => void;
  onHold?: (t: number) => void;
  /** examine-only things sit behind story things when both are under the cross-hair */
  minor?: boolean;
}

/** Finds what the player is looking at. Generous angles up close, line of sight always. */
export class Interact {
  readonly items = new Map<string, Usable>();
  current: Usable | null = null;
  progress = 0;
  bvh: MeshBVH | null = null;
  enabled = true;
  private p = new Vector3();
  private d = new Vector3();
  private f = new Vector3();
  private ray = new Ray();

  add(u: Partial<Usable> & Pick<Usable, 'id' | 'label' | 'verb' | 'at' | 'use'>) {
    this.items.set(u.id, { r: 0.18, enabled: true, ...u } as Usable);
    return this.items.get(u.id)!;
  }
  remove(id: string) {
    this.items.delete(id);
    if (this.current?.id === id) this.current = null;
  }
  clear(keep: (u: Usable) => boolean = () => false) {
    for (const [k, u] of this.items) if (!keep(u)) this.items.delete(k);
    this.current = null;
    this.progress = 0;
  }
  where(u: Usable, out = this.p) {
    if (u.at instanceof THREE.Vector3) out.copy(u.at);
    else u.at.getWorldPosition(out);
    return u.offset ? out.add(u.offset) : out;
  }

  update(dt: number, cam: THREE.Camera, tapped: boolean, held: boolean) {
    let best: Usable | null = null, score = 1e9;
    if (this.enabled) {
      cam.getWorldDirection(this.f);
      for (const u of this.items.values()) {
        if (!u.enabled) continue;
        this.d.copy(this.where(u)).sub(cam.position);
        const dist = this.d.length();
        if (dist > (u.reach ?? 1.9) + u.r) continue;
        const ang = this.d.angleTo(this.f), lim = Math.atan2(u.r, Math.max(0.25, dist)) + 0.05;
        if (ang > lim) continue;
        const s = ang / lim + dist * 0.15 + (u.minor ? 1.5 : 0);
        if (s >= score) continue;
        if (this.bvh) {
          this.ray.origin.copy(cam.position);
          this.ray.direction.copy(this.d).normalize();
          const h = this.bvh.raycastFirst(this.ray, THREE.DoubleSide);
          if (h && h.distance < dist - u.r - 0.32) continue;
        }
        best = u;
        score = s;
      }
    }
    if (best !== this.current) this.progress = 0;
    this.current = best;
    if (!best) return;
    if (best.hold) {
      if (held) {
        this.progress += dt;
        best.onHold?.(Math.min(1, this.progress / best.hold));
        if (this.progress >= best.hold) {
          this.progress = 0;
          best.use();
        }
      } else this.progress = Math.max(0, this.progress - dt * 2);
    } else if (tapped) best.use();
  }
}
