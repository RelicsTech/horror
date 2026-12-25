import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

/** The bathroom mirror. A real reflection, so whatever is or isn't behind her can be checked. */
export function bathroomMirror() {
  const m = new Reflector(new THREE.PlaneGeometry(0.42, 0.58), { textureWidth: 384, textureHeight: 512, clipBias: 0.002, color: 0x6d7674 });
  m.position.set(10.6, 1.62, -10.28);
  m.name = 'mirror';
  return m;
}
