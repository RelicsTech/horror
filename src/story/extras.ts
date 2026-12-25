import * as THREE from 'three';
import type { Game } from '../game/game';
import { Kit } from '../drive/shapes';
import { P, Stage } from './stage';

type V3 = [number, number, number];
const v = (x: number, y: number, z: number): V3 => [x, z, -y];

/** Small things this story added to the building, lit by the probes of the room each stands in. */
export class Extras {
  private lit: { cube: THREE.Vector3[]; at: THREE.Vector3 }[] = [];
  private t = 0;
  readonly wire: THREE.Object3D;
  readonly bowls: THREE.Object3D;
  /** the bolt plate on the hidden side of the switchboard, and the screws left in it */
  readonly plate: THREE.Object3D;
  readonly screws: THREE.Object3D[] = [];
  /** Roy's own car, under its cover in the yard */
  readonly covered: THREE.Object3D[] = [];

  constructor(private g: Game) {
    const scene = g.level.scene;
    // the yellow wire: pair 110, down through the floor, along the vault wall and through the loose panel
    const K = new Kit();
    K.tube('yellow_paint', [v(0.68, 11.2, 1.45), v(0.76, 11.14, 1.2), v(0.7, 11.05, 0.7), v(0.68, 11.02, 0.2), v(0.68, 11.0, 0.0)], 0.0045, 6, 40);
    K.cyl('steel_worn', 0.018, 0.018, 0.02, ...v(0.68, 11.0, 0.012));
    const down = new Kit(), z = -1.35;
    down.tube('yellow_paint', [v(0.68, 11.0, -0.95), v(0.3, 10.8, z), v(0.12, 10.2, z - 0.04), v(0.1, 8.6, z + 0.03), v(0.1, 6.9, z - 0.05), v(0.1, 5.2, z + 0.02), v(0.12, 3.9, z - 0.05), v(0.4, 3.12, z - 0.02), v(1.6, 3.06, z - 0.35), v(2.7, 3.1, z - 0.75), v(3.12, 3.28, z - 1.1)], 0.0045, 6, 160);
    for (const y of [9.6, 7.8, 6.0, 4.4]) down.box('steel_worn', 0.012, 0.03, 0.02, ...v(0.095, y, z));
    this.wire = new THREE.Group();
    this.wire.add(this.build(K, P(1.2, 11.2, 1.2)), this.build(down, P(1.4, 7, -1.6)));
    scene.add(this.wire);

    // two bowls, two spoons, in the sink
    const src = g.level.prop('bowl').node; this.bowls = new THREE.Group();
    for (const [x, y, h, r] of [[0.4, 2.62, 0.86, 0.4], [0.33, 2.86, 0.86, 2.1]] as const) { const b = src.clone(true); b.visible = true; b.position.copy(P(x, y, h)); b.rotation.y = r; this.bowls.add(b); }
    scene.add(this.bowls);

    // the poster half the county put up. Roy has one too
    const pin = new THREE.PlaneGeometry(0.2, 0.264), uv = pin.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    const cube = Array.from({ length: 6 }, () => new THREE.Vector3()); this.lit.push({ cube, at: P(2, 5.4, 1.7) });
    const poster = new THREE.Mesh(pin, g.level.litMaterial('pr_missing', cube)); poster.position.copy(P(2.02, 5.964, 1.64)); poster.rotation.z = 0.05; scene.add(poster);

    // the bolt plate
    const at = P(7.06, 3.0, 1.25), B = new Kit(); B.box('steel_worn', 0.012, 0.26, 0.42, 0, 0, 0); B.cyl('steel', 0.014, 0.014, 0.5, 0.02, 0, 0, Math.PI / 2, 0, 0); B.box('steel_worn', 0.03, 0.05, 0.05, 0.02, 0, 0.14); B.box('steel_worn', 0.03, 0.05, 0.05, 0.02, 0, -0.14);
    this.plate = this.build(B, P(7.7, 3, 1.3)); this.plate.position.copy(at); scene.add(this.plate);
    for (const [y, u] of [[0.17, 0.1], [-0.17, 0.1], [0.17, -0.1]] as const) { const S = new Kit(); S.cyl('brass', 0.013, 0.011, 0.008, 0, 0, 0, 0, 0, -Math.PI / 2, 12); S.box('iron_black', 0.002, 0.003, 0.02, 0.0045, 0, 0); const o = this.build(S, P(7.7, 3, 1.3)); o.position.set(at.x + 0.01, at.y + u, at.z + y); scene.add(o); this.screws.push(o); }

    scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m) && m.name === 'ph_covered_car') this.covered.push(o); });
  }
  private build(K: Kit, at: THREE.Vector3) {
    const cube = Array.from({ length: 6 }, () => new THREE.Vector3()), mats = new Map<string, THREE.Material>();
    this.lit.push({ cube, at });
    return K.build((n) => { let m = mats.get(n); if (!m) mats.set(n, (m = this.g.level.litMaterial(n, cube))); return m; });
  }
  attach(s: Stage) {
    this.relight();
    s.every((dt) => { if ((this.t += dt) > 0.15) { this.t = 0; this.relight(); } });
  }
  private relight() { for (const l of this.lit) this.g.level.probes.sample(l.at, this.g.rig, l.cube); }
  reset() { for (const o of this.screws) o.visible = true; this.plate.visible = true; for (const o of this.covered) o.visible = true; }
}
