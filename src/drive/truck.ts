import * as THREE from 'three';
import { Kit, drawn, under } from './shapes';
import type { Vehicle } from './vehicle';

export type Look = 'service' | 'farm' | 'sheriff' | 'sedan';
type Mat = (name: string) => THREE.MeshStandardMaterial;
const PAINT: Record<Look, [string, number, number]> = { service: ['#c9ccc6', 0.42, 0.05], farm: ['#4c5a5c', 0.4, 0.15], sheriff: ['#d4d6d8', 0.36, 0.05], sedan: ['#4a2f2c', 0.45, 0.2] };
const WR = 0.385, FRONT = -1.92, REAR = 1.72;

/** A 1990s pickup (or a saloon on the same running gear) with open wheel arches, turning wheels and a cab you can sit in. Nose toward -z, on the ground at y = 0. */
export class Truck {
  readonly root = new THREE.Group();
  /** everything that leans on the springs */
  readonly body = new THREE.Group();
  readonly wheels: { spin: THREE.Group; turn: THREE.Group; front: boolean }[] = [];
  readonly wheel = new THREE.Group();
  readonly wipers: THREE.Group[] = [];
  readonly head: THREE.MeshStandardMaterial; readonly tail: THREE.MeshStandardMaterial; readonly dash: THREE.MeshStandardMaterial | null = null;
  private needle: THREE.Mesh | null = null;
  private glints: THREE.Mesh[] = [];
  private bars: THREE.MeshStandardMaterial[] = [];
  private t = 0;
  /** seat positions in the body's own space: eyes for the driver, hips for passengers */
  static readonly EYE = new THREE.Vector3(-0.42, 1.5, -0.1);
  static readonly SEAT = { mid: new THREE.Vector3(0.06, 0.74, -0.02), right: new THREE.Vector3(0.56, 0.74, -0.02) };

  constructor(readonly look: Look, mat: Mat, cabin = false, private inner: Mat = mat) {
    const own = new Map<string, THREE.Material>(), [pc, pr, pm] = PAINT[look], paint = mat('steel');
    paint.map = paint.normalMap = paint.roughnessMap = paint.metalnessMap = null; paint.color.set(pc); paint.roughness = pr; paint.metalness = pm; own.set('paint', paint);
    const glow = (n: string, c: string, e: string) => { const m = mat('ceramic'); m.map = m.normalMap = m.roughnessMap = null; m.color.set(c); m.emissive.set(e); m.emissiveIntensity = 0; m.roughness = 0.25; own.set(n, m); return m; };
    this.head = glow('head', '#d9d6cc', '#fff0d2'); this.tail = glow('tail', '#5a0f0c', '#ff2a1a');
    const glass = mat('glass'); glass.color.set('#0c1012'); glass.transparent = true; glass.opacity = cabin ? 0.1 : 0.55; glass.roughness = 0.08; glass.metalness = 0; glass.depthWrite = false; glass.side = THREE.DoubleSide; own.set('pane', glass);
    const get = (n: string) => { let m = own.get(n); if (!m) own.set(n, (m = mat(n))); return m; };
    const K = new Kit();
    if (look === 'sedan') this.sedan(K); else this.pickup(K, cabin);
    if (look === 'service') this.service(K, own, mat);
    if (look === 'sheriff') this.sheriff(K, own, mat, glow);
    if (look === 'farm') { K.box('steel_worn', 1.7, 0.34, 0.42, 0, 1.03, 0.74); K.tube('steel_rust', [[-0.6, 0.72, 1.2], [-0.2, 0.74, 1.5], [0.1, 0.72, 1.3], [0.5, 0.74, 1.7]], 0.014); }
    K.build(get, this.body);
    this.root.add(this.body, under(2.7, 6.3));
    const axX = look === 'sedan' ? 0.8 : 0.84;
    for (const z of [FRONT, REAR]) for (const s of [-1, 1]) {
      const turn = new THREE.Group(), spin = new THREE.Group(), W = new Kit();
      const prof = [[0.2, -0.105], [0.33, -0.122], [0.372, -0.1], [WR, -0.055], [WR, 0.055], [0.372, 0.1], [0.33, 0.122], [0.2, 0.105]].map(([r, y]) => new THREE.Vector2(r, y));
      W.add('rubber', new THREE.LatheGeometry(prof, 36), 0, 0, 0, 0, 0, Math.PI / 2);
      for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; W.box('rubber', 0.19, 0.012, 0.034, 0, Math.cos(a) * (WR + 0.001), Math.sin(a) * (WR + 0.001), a); }
      const rim = [[0, 0.05], [0.055, 0.05], [0.065, 0.03], [0.14, 0.025], [0.175, 0.055], [0.212, 0.09], [0.212, -0.09]].map(([r, y]) => new THREE.Vector2(r, y));
      W.add(look === 'farm' ? 'steel_worn' : 'steel', new THREE.LatheGeometry(rim, 28), 0, 0, 0, 0, 0, (-s * Math.PI) / 2);
      for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; W.cyl('chrome', 0.009, 0.009, 0.02, s * 0.05, Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0, 0, Math.PI / 2, 6); }
      W.build(get, spin); turn.position.set(s * axX, WR, z); turn.add(spin); this.root.add(turn); this.wheels.push({ spin, turn, front: z < 0 });
    }
    if (cabin) this.cabin(own);
  }

  private pickup(K: Kit, cabin: boolean) {
    const side = (z0: number, z1: number, top0: number, top1: number, arch: number, bot = 0.44) => {
      const s = new THREE.Shape(), r = 0.475, h = Math.asin((bot - WR) / r), dx = r * Math.cos(h);
      s.moveTo(z0, bot); s.lineTo(arch - dx, bot); s.absarc(arch, WR, r, Math.PI - h, h, true); s.lineTo(z1, bot); s.lineTo(z1, top1); s.lineTo(z0, top0); s.closePath(); return s;
    };
    for (const s of [-1, 1]) {
      K.slab('paint', side(-2.58, -1.262, 0.98, 1.1, FRONT), 0.05, s * 0.955);
      K.slab('paint', side(0.40, 2.66, 1.13, 1.13, REAR), 0.05, s * 0.955);
      // rolled rail along the bed
      K.box('paint', 0.11, 0.04, 2.26, s * 0.935, 1.14, 1.53);
      const door = new THREE.Shape([[-1.25, 0.44], [0.385, 0.44], [0.385, 1.13], [-1.25, 1.12]].map(([a, b]) => new THREE.Vector2(a, b)));
      K.slab('paint', door, 0.05, s * 0.957); K.box('plastic_black', 0.014, 0.05, 1.5, s * 0.986, 0.72, -0.43); K.box('plastic_black', 0.024, 0.035, 0.15, s * 0.992, 1.0, 0.22);
      K.box('plastic_black', 0.07, 0.10, 2.3, s * 0.90, 0.40, -0.1);
      // mirrors
      K.tube('plastic_black', [[s * 0.95, 1.14, -0.95], [s * 1.06, 1.17, -0.95], [s * 1.13, 1.25, -0.945]], 0.012, 8); K.tube('plastic_black', [[s * 0.93, 1.3, -1.0], [s * 1.05, 1.34, -0.96], [s * 1.13, 1.32, -0.945]], 0.009, 8);
      K.loft('plastic_black', [[[s * 1.07, 1.19, -0.925], [s * 1.23, 1.19, -0.925], [s * 1.23, 1.4, -0.925], [s * 1.07, 1.4, -0.925]], [[s * 1.09, 1.21, -0.96], [s * 1.21, 1.21, -0.96], [s * 1.21, 1.38, -0.96], [s * 1.09, 1.38, -0.96]]]); K.quad('chrome', 0.145, 0.195, s * 1.15, 1.295, -0.922);
      // pillars and window frames
      K.tube('paint', [[s * 0.90, 1.13, -1.2], [s * 0.80, 1.46, -0.9], [s * 0.72, 1.76, -0.6]], 0.032, 8); K.tube('paint', [[s * 0.93, 1.13, 0.32], [s * 0.82, 1.45, 0.29], [s * 0.72, 1.76, 0.22]], 0.05, 8);
      K.loft('pane', [[[s * 0.922, 1.14, -1.1], [s * 0.922, 1.14, 0.28], [s * 0.73, 1.75, 0.2], [s * 0.73, 1.75, -0.6]], [[s * 0.918, 1.14, -1.1], [s * 0.918, 1.14, 0.28], [s * 0.726, 1.75, 0.2], [s * 0.726, 1.75, -0.6]]]);
      // wells, so nothing shows through the arches
      for (const z of [FRONT, REAR]) { K.cyl('plastic_black', 0.5, 0.5, 0.44, s * 0.71, WR + 0.02, z, 0, 0, Math.PI / 2, 22, true); K.box('plastic_black', 0.02, 0.5, 1.0, s * 0.5, 0.62, z); }
      K.box('head', 0.38, 0.16, 0.05, s * 0.69, 0.83, -2.6); K.box('yellow_paint', 0.12, 0.09, 0.05, s * 0.86, 0.69, -2.6); K.box('tail', 0.07, 0.3, 0.03, s * 0.92, 0.92, 2.67);
    }
    const hood = (z: number, y: number, w: number): [number, number, number][] => [[-w, y - 0.09, z], [-w, y - 0.03, z], [-w + 0.09, y + 0.012, z], [-0.45, y + 0.05, z], [0, y + 0.042, z], [0.45, y + 0.05, z], [w - 0.09, y + 0.012, z], [w, y - 0.03, z], [w, y - 0.09, z]];
    K.loft('paint', [hood(-2.6, 0.95, 0.93), hood(-2.5, 1.0, 0.94), hood(-2.1, 1.045, 0.94), hood(-1.6, 1.08, 0.94), hood(-1.22, 1.095, 0.94)]);
    K.box('paint', 1.86, 0.1, 0.06, 0, 0.93, -2.58); K.box('plastic_black', 0.98, 0.2, 0.04, 0, 0.82, -2.575); for (const y of [0.76, 0.82, 0.88]) K.box('chrome', 0.96, 0.012, 0.03, 0, y, -2.6);
    K.box('paint', 1.86, 0.2, 0.05, 0, 0.63, -2.57); K.box('chrome', 1.92, 0.18, 0.14, 0, 0.55, -2.68); K.box('chrome', 1.88, 0.16, 0.14, 0, 0.55, 2.76); K.box('plastic_black', 0.8, 0.14, 4.6, 0, 0.42, 0);
    const roof = (z: number, y: number, w: number): [number, number, number][] => [[-w, y - 0.05, z], [-w, y, z], [-w + 0.12, y + 0.045, z], [0, y + 0.065, z], [w - 0.12, y + 0.045, z], [w, y, z], [w, y - 0.05, z]];
    K.loft('paint', [roof(-0.66, 1.755, 0.7), roof(-0.5, 1.785, 0.74), roof(0.1, 1.785, 0.74), roof(0.27, 1.745, 0.72)]);
    // back of the cab, with its window
    K.box('paint', 1.86, 0.74, 0.05, 0, 0.8, 0.36); K.box('paint', 1.5, 0.05, 0.05, 0, 1.74, 0.245); 
    K.quad('pane', 1.42, 0.58, 0, 1.46, 0.30, 0.17); K.quad('pane', 1.56, 0.86, 0, 1.44, -0.9, -0.74);
    K.box('steel_worn', 1.78, 0.04, 2.24, 0, 0.66, 1.53); for (let i = 0; i < 8; i++) K.box('steel_worn', 0.05, 0.016, 2.2, -0.7 + i * 0.2, 0.688, 1.53); K.box('paint', 1.78, 0.5, 0.05, 0, 0.88, 0.45); K.box('paint', 1.84, 0.52, 0.05, 0, 0.88, 2.65); K.box('plastic_black', 0.24, 0.05, 0.02, 0, 1.03, 2.68); K.quad('pr_plate', 0.3, 0.15, 0, 0.56, 2.835);
    if (!cabin) this.seats(K);
    // snow it has been out in
    K.box('snow', 1.7, 0.05, 1.1, 0, 0.7, 2.0);
  }
  private seats(K: Kit) { K.box('fabric_navy', 1.6, 0.16, 0.52, 0, 0.62, -0.02); K.box('fabric_navy', 1.6, 0.62, 0.14, 0, 0.98, 0.25, 0.16); }

  private service(K: Kit, own: Map<string, THREE.Material>, mat: Mat) {
    for (const s of [-1, 1]) {
      // lockers down each side of the bed, and a rack with a ladder
      K.box('paint', 0.30, 0.40, 2.1, s * 0.80, 1.34, 1.53); for (const z of [0.83, 1.53, 2.23]) { K.box('plastic_black', 0.006, 0.34, 0.012, s * 0.953, 1.34, z - 0.35); K.box('chrome', 0.014, 0.05, 0.09, s * 0.955, 1.36, z); }
      K.tube('iron_black', [[s * 0.8, 1.52, 0.55], [s * 0.8, 1.96, 0.55], [s * 0.8, 1.96, 2.5], [s * 0.8, 1.52, 2.5]], 0.022, 8, 0, false);
      K.quad('livery', 1.28, 0.3, s * 0.9875, 0.89, -0.43, 0, (s * Math.PI) / 2);
      K.tube('pine', [[0.25 + s * 0.19, 2.01, -0.4], [0.25 + s * 0.19, 2.01, 2.7]], 0.026, 6);
    }
    for (const z of [0.55, 2.5]) K.tube('iron_black', [[-0.8, 1.96, z], [0.8, 1.96, z]], 0.022, 8);
    for (let i = 0; i < 9; i++) K.tube('pine', [[0.07, 2.01, -0.2 + i * 0.33], [0.43, 2.01, -0.2 + i * 0.33]], 0.014, 5);
    K.cyl('fiber', 0.2, 0.2, 0.32, 0.1, 0.9, 1.1, 0, 0, Math.PI / 2); K.cyl('plastic_black', 0.24, 0.24, 0.03, -0.07, 0.9, 1.1, 0, 0, Math.PI / 2); K.cyl('plastic_black', 0.24, 0.24, 0.03, 0.27, 0.9, 1.1, 0, 0, Math.PI / 2);
    const m = mat('ceramic'); m.normalMap = m.roughnessMap = null; m.color.set('#ffffff'); m.roughness = 0.5; m.transparent = true;
    m.map = drawn(1024, 240, (c) => { c.fillStyle = '#2f5a4a'; c.fillRect(0, 176, 1024, 26); c.font = '600 74px "IBM Plex Sans", sans-serif'; c.fillText('PLAINS MUTUAL', 512, 66); c.font = '500 40px "IBM Plex Sans", sans-serif'; c.fillText('TELEPHONE COMPANY', 512, 132); });
    own.set('livery', m);
  }
  private sheriff(K: Kit, own: Map<string, THREE.Material>, mat: Mat, glow: (n: string, c: string, e: string) => THREE.MeshStandardMaterial) {
    void own; void mat; this.bars.push(glow('barR', '#5a1010', '#ff2020'), glow('barB', '#10185a', '#3050ff'));
    K.box('plastic_black', 1.2, 0.05, 0.26, 0, 1.88, -0.15); for (let i = 0; i < 8; i++) K.box(i < 4 ? 'barR' : 'barB', 0.135, 0.09, 0.22, -0.52 + i * 0.149, 1.95, -0.15);
    for (const s of [-1, 1]) K.quad('pr_sheriff', 1.0, 0.3, s * 0.9875, 0.9, -0.43, 0, (s * Math.PI) / 2);
    K.box('plastic_black', 0.9, 0.46, 0.05, 0, 0.74, -2.8);
  }
  private sedan(K: Kit) {
    const ring = (z: number, w: number, y0: number, y1: number): [number, number, number][] => [[-w + 0.06, y0, z], [-w, y0 + 0.12, z], [-w, y1 - 0.1, z], [-w + 0.1, y1, z], [0, y1 + 0.03, z], [w - 0.1, y1, z], [w, y1 - 0.1, z], [w, y0 + 0.12, z], [w - 0.06, y0, z]];
    K.loft('paint', [ring(-2.45, 0.82, 0.36, 0.74), ring(-2.3, 0.88, 0.32, 0.82), ring(-1.1, 0.9, 0.32, 0.94), ring(1.2, 0.9, 0.32, 0.96), ring(2.2, 0.88, 0.34, 0.92), ring(2.4, 0.84, 0.4, 0.86)]);
    const top = (z: number, w: number, y: number): [number, number, number][] => [[-w - 0.1, 0.94, z], [-w, y - 0.05, z], [-w + 0.1, y, z], [w - 0.1, y, z], [w, y - 0.05, z], [w + 0.1, 0.94, z]];
    K.loft('glass_dark', [top(-1.05, 0.74, 0.97), top(-0.35, 0.68, 1.38), top(0.75, 0.68, 1.38), top(1.45, 0.72, 0.99)]);
    K.loft('paint', [[[-0.66, 1.38, -0.42], [0, 1.41, -0.42], [0.66, 1.38, -0.42], [0.66, 1.35, -0.42], [-0.66, 1.35, -0.42]], [[-0.66, 1.385, 0.8], [0, 1.415, 0.8], [0.66, 1.385, 0.8], [0.66, 1.35, 0.8], [-0.66, 1.35, 0.8]]]);
    for (const s of [-1, 1]) { for (const z of [FRONT, REAR]) K.cyl('plastic_black', 0.43, 0.43, 0.03, s * 0.897, WR, z, 0, 0, Math.PI / 2, 26); K.box('head', 0.34, 0.12, 0.05, s * 0.6, 0.66, -2.46); K.box('tail', 0.4, 0.12, 0.04, s * 0.58, 0.72, 2.41); K.tube('paint', [[s * 0.82, 0.95, 0.2], [s * 0.67, 1.37, 0.2]], 0.035); }
    K.box('chrome', 1.76, 0.12, 0.1, 0, 0.44, -2.48); K.box('chrome', 1.74, 0.12, 0.1, 0, 0.46, 2.43); K.box('plastic_black', 0.8, 0.12, 0.04, 0, 0.66, -2.46);
  }

  private cabin(shell: Map<string, THREE.Material>) {
    const mat = this.inner, own = new Map<string, THREE.Material>([['pane', shell.get('pane')!]]), get = (n: string) => { let m = own.get(n); if (!m) own.set(n, (m = mat(n))); return m; };
    const K = new Kit(); this.seats(K);
    const line = mat('plastic_black'); line.color.set('#4a4e50'); own.set('trim', line);
    K.box('trim', 1.8, 0.04, 1.5, 0, 0.5, -0.45); K.box('trim', 1.82, 0.62, 0.05, 0, 0.8, -1.2); K.box('trim', 1.42, 0.02, 0.86, 0, 1.73, -0.2); K.box('trim', 1.8, 0.04, 0.05, 0, 1.13, 0.31);
    for (const s of [-1, 1]) { K.box('trim', 0.03, 0.58, 1.5, s * 0.915, 0.82, -0.43); K.box('trim', 0.09, 0.05, 0.5, s * 0.87, 0.98, -0.2); K.tube('steel', [[s * 0.89, 0.9, -0.65], [s * 0.86, 0.9, -0.68], [s * 0.86, 0.9, -0.76]], 0.008); K.box('trim', 0.03, 0.04, 1.45, s * 0.9, 1.12, -0.42); K.box('trim', 0.3, 0.02, 0.13, s * 0.4, 1.7, -0.56, 0.35); }
    // the dash: a deep shelf under the glass, a hooded cluster in front of the driver, the radio in the middle
    const d: [number, number][] = [[-1.2, 1.12], [-0.86, 1.115], [-0.8, 1.08], [-0.78, 0.96], [-0.82, 0.84], [-1.2, 0.8]], ring = (x: number): [number, number, number][] => d.map(([z, y]) => [x, y, z]);
    K.loft('trim', [ring(-0.9), ring(0.9)]);
    K.box('trim', 0.46, 0.02, 0.12, -0.42, 1.165, -0.79, 0.12); for (const s of [-1, 1]) K.box('trim', 0.02, 0.1, 0.11, -0.42 + s * 0.225, 1.115, -0.79);
    K.box('plastic_black', 0.27, 0.09, 0.05, 0.02, 1.0, -0.775, -0.1); K.cyl('plastic_grey', 0.013, 0.013, 0.025, -0.085, 1.0, -0.742, Math.PI / 2); K.cyl('plastic_grey', 0.013, 0.013, 0.025, 0.125, 1.0, -0.742, Math.PI / 2);
    K.box('plastic_black', 0.055, 0.09, 0.035, 0.2, 0.95, -0.75); K.tube('wire_black', [[0.2, 0.9, -0.75], [0.17, 0.76, -0.7], [0.06, 0.72, -0.72], [0.02, 0.92, -0.76]], 0.004);
    for (const x of [-0.8, -0.13, 0.3, 0.8]) for (let i = 0; i < 4; i++) K.box('plastic_black', 0.12, 0.006, 0.01, x, 1.045 + i * 0.014, -0.772 - i * 0.003);
    K.box('plastic_black', 0.4, 0.004, 0.01, 0.55, 0.9, -0.795); K.box('chrome', 0.05, 0.012, 0.01, 0.55, 0.92, -0.785);
    K.box('pr_note', 0.075, 0.075, 0.001, 0.33, 0.985, -0.765, -0.1, 0, 0.05); K.box('paper_yellow', 0.2, 0.012, 0.28, 0.55, 1.128, -0.98, 0, 0.3);
    K.cyl('steel_worn', 0.04, 0.035, 0.2, 0.36, 0.62, -0.42); K.box('red_paint', 0.36, 0.17, 0.2, 0.56, 0.6, -0.8); K.tube('steel', [[0.42, 0.7, -0.8], [0.46, 0.75, -0.8], [0.66, 0.75, -0.8], [0.7, 0.7, -0.8]], 0.008);
    K.tube('plastic_black', [[-0.42, 0.93, -0.86], [-0.42, 1.04, -0.6]], 0.03, 8); K.tube('plastic_black', [[-0.38, 1.0, -0.68], [-0.2, 1.08, -0.7]], 0.007); K.box('plastic_black', 0.08, 0.03, 0.1, -0.52, 0.56, -1.05, 0.7); K.box('plastic_black', 0.05, 0.03, 0.14, -0.32, 0.56, -1.05, 0.7);
    // rear-view mirror
    K.tube('plastic_black', [[0, 1.7, -0.62], [0, 1.65, -0.57]], 0.008); K.box('plastic_black', 0.25, 0.066, 0.02, 0, 1.63, -0.555, 0.12, -0.24);
    K.build(get, this.body);

    const face = mat('ceramic'); face.normalMap = face.roughnessMap = null; face.color.set('#101010'); face.roughness = 0.6; face.emissive.set('#ffffff'); face.emissiveIntensity = 0;
    face.emissiveMap = drawn(512, 192, (c) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, 512, 192); c.strokeStyle = c.fillStyle = '#bfe6cf'; c.lineWidth = 3; c.font = '500 19px "IBM Plex Sans", sans-serif';
      for (let v = 0; v <= 80; v += 5) { const a = Math.PI * (1.18 - (v / 80) * 1.36), r = v % 10 ? 72 : 66; c.beginPath(); c.moveTo(256 + Math.cos(a) * 80, 104 - Math.sin(a) * 80); c.lineTo(256 + Math.cos(a) * r, 104 - Math.sin(a) * r); c.stroke(); if (v % 20 === 0) c.fillText(String(v), 256 + Math.cos(a) * 50, 104 - Math.sin(a) * 50); }
      c.font = '500 14px "IBM Plex Sans", sans-serif'; c.fillText('MPH', 256, 140);
      for (const [x, l, n] of [[80, 'FUEL', 0.68], [432, 'TEMP', 0.45]] as const) { c.beginPath(); c.arc(x, 112, 46, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.fillText(l, x, 140); const a = Math.PI * (1.1 + 0.8 * n); c.strokeStyle = '#ff8a50'; c.beginPath(); c.moveTo(x, 112); c.lineTo(x + Math.cos(a) * 40, 112 + Math.sin(a) * 40); c.stroke(); c.strokeStyle = '#bfe6cf'; }
    });
    (this as { dash: THREE.MeshStandardMaterial | null }).dash = face;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.15), face); plate.position.set(-0.42, 1.09, -0.772); plate.rotation.x = -0.16; this.body.add(plate);
    this.needle = new THREE.Mesh(new THREE.PlaneGeometry(0.0022, 0.054).translate(0, 0.024, 0), new THREE.MeshBasicMaterial({ color: '#ff8a50', transparent: true })); this.needle.position.set(-0.42, 1.0838, -0.769); this.needle.rotation.x = -0.16; this.needle.rotation.order = 'XYZ'; this.body.add(this.needle);
    // the set's own lit window, green like the dials
    const lcd = face.clone(); lcd.onBeforeCompile = face.onBeforeCompile; lcd.customProgramCacheKey = face.customProgramCacheKey;
    lcd.emissiveMap = drawn(256, 64, (c) => { c.fillStyle = '#123022'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#9ff0c0'; c.font = '500 30px "IBM Plex Mono", monospace'; c.fillText('COUNTY 2', 128, 34); }); this.lcd = lcd;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.032), lcd); win.position.set(0.02, 1.012, -0.7465); win.rotation.x = -0.1; this.body.add(win);

    const S = new Kit(); S.add('trim', new THREE.TorusGeometry(0.19, 0.0135, 10, 44)); for (const a of [0.15, Math.PI - 0.15, -Math.PI / 2]) S.tube('trim', [[0, 0, -0.015], [Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0]], 0.014); S.cyl('trim', 0.055, 0.05, 0.035, 0, 0, -0.012, Math.PI / 2, 0, 0, 20);
    S.build(get, this.wheel); const col = new THREE.Group(); col.position.set(-0.42, 1.07, -0.56); col.rotation.x = -0.42; col.add(this.wheel); this.body.add(col);
    for (const x of [-0.62, 0.08]) { const g = new THREE.Group(), W = new Kit(); W.box('plastic_black', 0.007, 0.3, 0.006, 0, 0.15, 0.0); W.box('plastic_black', 0.004, 0.42, 0.01, 0, 0.27, 0.006); W.build(get, g); g.position.set(x, 1.13, -1.205); g.rotation.set(0.83, 0, 1.45, 'XYZ'); this.body.add(g); this.wipers.push(g); }
    for (let i = 0; i < 2; i++) { const g = new THREE.Mesh(new THREE.CircleGeometry(0.006, 12), new THREE.MeshBasicMaterial({ color: '#ffe2ae', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); g.rotation.set(0.12, -0.24, 0, 'YXZ'); this.body.add(g); this.glints.push(g); }
  }
  private lcd: THREE.MeshStandardMaterial | null = null;

  /** Headlights of whoever is behind, as the mirror shows them. Angle is to the side, in radians. */
  mirror(dist: number | null, side = 0) {
    for (const [i, g] of this.glints.entries()) {
      const m = g.material as THREE.MeshBasicMaterial; m.opacity = dist === null ? 0 : Math.min(1, 28 / dist);
      if (dist === null) continue;
      const w = Math.min(0.035, 0.32 / dist), x = Math.max(-0.1, Math.min(0.1, side * 0.16)) + (i ? w : -w), k = Math.min(3.2, 0.6 + 11 / dist);
      g.position.set(Math.cos(0.24) * x - 0.003, 1.631, -0.5435 + Math.sin(0.24) * x); g.scale.setScalar(k);
    }
  }
  lights(on: boolean, brake: number, police = false) {
    this.head.emissiveIntensity = on ? 9 : 0; this.tail.emissiveIntensity = (on ? 0.8 : 0) + (brake > 0.1 ? 3.2 : 0);
    if (this.dash) { this.dash.emissiveIntensity = on ? 0.55 : 0; this.lcd!.emissiveIntensity = on ? 0.5 : 0; (this.needle!.material as THREE.MeshBasicMaterial).opacity = on ? 1 : 0; }
    this.police = police;
  }
  private police = false;

  /** Follow a simulated vehicle. */
  pose(v: Vehicle, dt: number, wipe = false) {
    this.t += dt;
    this.root.position.set(v.x, v.y, v.z); this.root.rotation.set(v.pitch * 0.999, v.yaw, v.roll, 'YXZ');
    this.body.position.y = v.heave;
    for (const w of this.wheels) { w.spin.rotation.x = -v.spin; if (w.front) w.turn.rotation.y = v.steer; w.turn.position.y = WR; }
    this.wheel.rotation.z = v.steer * 5.5;
    if (this.needle) this.needle.rotation.z = Math.PI * 0.68 - (Math.min(80, Math.abs(v.speed) * 2.237) / 80) * Math.PI * 1.36;
    this.wipers.forEach((g) => { const p = (this.t % 4.6) / 1.7, k = wipe && p < 1 ? 0.5 - 0.5 * Math.cos(p * Math.PI * 2) : 0; g.rotation.z = 1.5 - k * 1.6; });
    this.bars.forEach((m, i) => (m.emissiveIntensity = this.police && Math.sin(this.t * 17 + i * Math.PI) > 0.1 ? 14 : 0.05));
  }
  /** Set it down without a simulation. */
  park(x: number, y: number, z: number, yaw: number) { this.root.position.set(x, y, z); this.root.rotation.set(0, yaw, 0, 'YXZ'); this.root.updateMatrixWorld(true); }
  world(local: THREE.Vector3, out = new THREE.Vector3()) { return this.body.localToWorld(out.copy(local)); }
}
