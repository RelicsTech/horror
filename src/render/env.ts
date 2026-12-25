import * as THREE from 'three';

/**
 * A small neutral cubemap with a lit ceiling strip, a brighter window side and a dark floor, normalised to
 * mean 1. Multiplied by the local baked irradiance it gives believable reflections in any lighting state.
 */
export function makeRoomEnv(r: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, v: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    s.add(m);
  };
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(8, 4, 8),
    ['#8c8c8c', '#7c7c7c', '#a8a8a8', '#3e3e3e', '#6e6e6e', '#8a8a8a'].map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide })),
  );
  s.add(room);
  // broad and dim: every room shares this one, so it may suggest a lamp but never draw one
  add(1.6, 0.05, 3.4, -1.6, 1.9, 0, 2.2);
  add(1.6, 0.05, 3.4, 1.6, 1.9, 0, 2.2);
  add(0.05, 1.5, 1.4, 3.9, 0.3, -1.5, 2);
  add(0.05, 1.5, 1.4, 3.9, 0.3, 1.5, 2);
  add(1.2, 1.6, 0.4, -2.6, -1.0, -3.2, 0.06);
  add(0.7, 2.4, 0.7, -3.4, -0.6, 1.8, 0.05);
  add(2.0, 0.8, 1.0, 1.4, -1.5, 3.0, 0.08);
  const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cam = new THREE.CubeCamera(0.05, 20, rt);
  const tm = r.toneMapping;
  r.toneMapping = THREE.NoToneMapping;
  cam.update(r, s);
  r.toneMapping = tm;
  return rt.texture;
}
/** Mean radiance of the room above, measured once; used to normalise reflections. */
export const ENV_MEAN = 0.42;
