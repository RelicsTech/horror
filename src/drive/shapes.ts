import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The dark a thing leaves under itself, which the bake cannot know about for things that move. */
export function under(w: number, d: number) {
  const t = drawn(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 10, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(0.62, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.y = 0.035; m.renderOrder = 1; return m;
}

/** Small modelling kit for things built at load time: collects pieces by material, then merges each material into one mesh. */
export class Kit {
  private parts = new Map<string, THREE.BufferGeometry[]>();
  private m = new THREE.Matrix4();
  add(mat: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const q = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k);
    q.applyMatrix4(this.m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z));
    this.parts.set(mat, [...(this.parts.get(mat) ?? []), q]);
    return this;
  }
  /** centre and size, metres; texture runs at a constant scale over every face */
  box(mat: string, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) { return this.add(mat, scaled(new THREE.BoxGeometry(w, h, d)), x, y, z, rx, ry, rz); }
  cyl(mat: string, r0: number, r1: number, h: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, seg = 14, open = false) { return this.add(mat, new THREE.CylinderGeometry(r1, r0, h, seg, 1, open), x, y, z, rx, ry, rz); }
  tube(mat: string, pts: [number, number, number][], r: number, seg = 6, n = 0, smooth = true) {
    const v = pts.map((p) => new THREE.Vector3(...p)), c = smooth && v.length > 2 ? new THREE.CatmullRomCurve3(v) : new THREE.CurvePath<THREE.Vector3>();
    if (c instanceof THREE.CurvePath) for (let i = 1; i < v.length; i++) c.add(new THREE.LineCurve3(v[i - 1], v[i]));
    return this.add(mat, new THREE.TubeGeometry(c as THREE.Curve<THREE.Vector3>, n || v.length * 4, r, seg, false));
  }
  /** flat outline (first axis along z, second up) given thickness along x */
  slab(mat: string, s: THREE.Shape, t: number, x: number, bevel = 0.01) {
    const g = new THREE.ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 20 });
    g.translate(0, 0, bevel - t / 2); g.rotateY(-Math.PI / 2);
    return this.add(mat, scaled(g), x, 0, 0);
  }
  /** skin over matching rings of points */
  loft(mat: string, rings: [number, number, number][][], caps = true) {
    const p: number[] = [], n = rings[0].length, tri = (...a: [number, number, number][]) => { for (const q of a) p.push(...q); };
    for (let i = 1; i < rings.length; i++) for (let j = 0; j < n; j++) { const a = rings[i - 1][j], b = rings[i - 1][(j + 1) % n], c = rings[i][(j + 1) % n], d = rings[i][j]; tri(a, b, c, a, c, d); }
    if (caps) for (const [r, f] of [[rings[0], 1], [rings[rings.length - 1], 0]] as const) for (let j = 1; j < n - 1; j++) tri(r[0], r[f ? j + 1 : j], r[f ? j : j + 1]);
    let vol = 0; const v = [0, 1, 2].map(() => new THREE.Vector3());
    for (let i = 0; i < p.length; i += 9) { v.forEach((q, k) => q.fromArray(p, i + k * 3)); vol += v[0].dot(v[1].cross(v[2])); }
    if (vol < 0) for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
    crease(g, 0.75); return this.add(mat, scaled(g));
  }
  quad(mat: string, w: number, h: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) { return this.add(mat, new THREE.PlaneGeometry(w, h), x, y, z, rx, ry, rz); }
  build(mat: (n: string) => THREE.Material, out = new THREE.Group()) {
    for (const [k, g] of this.parts) {
      if (g.some((q) => q.attributes.color)) for (const q of g) if (!q.attributes.color) q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(1), 3));
      const m = new THREE.Mesh(mergeGeometries(g)!, mat(k)); m.name = k; m.receiveShadow = true; m.castShadow = !(m.material as THREE.Material).transparent; out.add(m);
    }
    return out;
  }
}

/** Texture coordinates from position, by the way each face points, so a metre is a metre everywhere. */
export function scaled(g0: THREE.BufferGeometry, k = 0.5) {
  const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, uv = new Float32Array(p.count * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.copy(b).sub(a).cross(c.clone().sub(a)); const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z);
    [a, b, c].forEach((q, j) => { const o = (i + j) * 2; if (y >= x && y >= z) { uv[o] = q.x * k; uv[o + 1] = q.z * k; } else if (x >= z) { uv[o] = q.z * k; uv[o + 1] = q.y * k; } else { uv[o] = q.x * k; uv[o + 1] = q.y * k; } });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
/** Smooth normals except across edges sharper than `ang`. */
export function crease(g: THREE.BufferGeometry, ang: number) {
  const p = g.attributes.position, N = p.count / 3, fn: THREE.Vector3[] = [], at = new Map<string, number[]>(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const key = (i: number) => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`;
  for (let f = 0; f < N; f++) { a.fromBufferAttribute(p, f * 3); b.fromBufferAttribute(p, f * 3 + 1); c.fromBufferAttribute(p, f * 3 + 2); fn.push(b.clone().sub(a).cross(c.clone().sub(a))); for (let k = 0; k < 3; k++) { const q = key(f * 3 + k); const l = at.get(q); if (l) l.push(f); else at.set(q, [f]); } }
  const un = fn.map((v) => v.clone().normalize()), out = new Float32Array(p.count * 3), cs = Math.cos(ang);
  for (let i = 0; i < p.count; i++) { const f = Math.floor(i / 3); a.set(0, 0, 0); for (const o of at.get(key(i))!) if (un[o].dot(un[f]) > cs) a.add(fn[o]); a.normalize().toArray(out, i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
}
/** A small drawn texture: signs, dials, labels. */
export function drawn(w: number, h: number, f: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas'); el.width = w; el.height = h; const c = el.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle'; f(c);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
