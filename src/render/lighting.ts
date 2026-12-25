import * as THREE from 'three';

/**
 * Light groups. Every zone is baked up to three times, once per group of lamps (daylight, room lights, ...).
 * The shaders mix the bakes with live weights, so lamps can be switched, dimmed or fail at no cost.
 */
export const IRR_MAX = 6;
export const MAX_SLOTS = 3;

/** How bright a lamp makes its room at weight 1, on top of the bake. Its own glow is not affected. */
const GAIN: Record<string, number> = { lamp: 2.3, street: 1.3 };
export const gainOf = (n: string) => GAIN[n] ?? 1;

export interface GroupState {
  weight: number;
  tint: THREE.Color;
}

export class LightRig {
  readonly groups = new Map<string, GroupState>();
  /** Daylight indoors relative to the bake: eyes open up in a room, so a window counts for more than it measures. */
  dayIn = 1;
  /** Bumped whenever a weight changes, so probe-lit objects know to refresh. */
  version = 0;

  group(name: string): GroupState {
    let g = this.groups.get(name);
    if (!g) this.groups.set(name, (g = { weight: 0, tint: new THREE.Color(1, 1, 1) }));
    return g;
  }

  set(name: string, weight: number, tint?: THREE.ColorRepresentation) {
    const g = this.group(name);
    if (tint !== undefined) g.tint.set(tint);
    g.weight = weight;
    this.version++;
  }

  get(name: string) {
    return this.groups.get(name)?.weight ?? 0;
  }

  snapshot() {
    return Object.fromEntries([...this.groups].map(([k, g]) => [k, [g.weight, '#' + g.tint.getHexString()]])) as Record<
      string,
      [number, string]
    >;
  }

  restore(s: Record<string, [number, string]>) {
    for (const g of this.groups.values()) g.weight = 0;
    for (const [k, [w, t]] of Object.entries(s)) this.set(k, w, t);
  }
}

/** Uniforms shared by every material in one zone. */
export class ZoneLight {
  indoor = false;
  readonly uniforms: Record<string, THREE.IUniform>;
  constructor(
    readonly rig: LightRig,
    readonly groups: string[],
    gain: [number, number, number] = [1, 1, 1],
  ) {
    this.uniforms = {
      uGroup: { value: Array.from({ length: MAX_SLOTS }, () => new THREE.Vector3()) },
      uLm0: { value: null },
      uLm1: { value: null },
      uLm2: { value: null },
      uEnvN: { value: null },
      uSpec: { value: 1 },
      uGain: { value: new THREE.Vector3(...gain) },
    };
  }
  update() {
    const v = this.uniforms.uGroup.value as THREE.Vector3[];
    this.groups.forEach((n, i) => {
      const g = this.rig.group(n);
      v[i].set(g.tint.r, g.tint.g, g.tint.b).multiplyScalar(g.weight * gainOf(n) * (n === 'day' && this.indoor ? this.rig.dayIn : 1));
    });
  }
}

interface Probe {
  p: THREE.Vector3;
  /** group -> 6 faces (+x -x +y -y +z -z) of rgb irradiance */
  c: Record<string, Float32Array>;
}

/** Baked ambient cubes, sampled for doors, props the player moves, and people. */
export class ProbeField {
  private probes: Probe[] = [];
  add(list: { p: number[]; c: Record<string, number[]> }[]) {
    for (const q of list)
      this.probes.push({
        p: new THREE.Vector3(...(q.p as [number, number, number])),
        c: Object.fromEntries(Object.entries(q.c).map(([k, v]) => [k, new Float32Array(v)])),
      });
  }
  clear() {
    this.probes = [];
  }
  sample(pos: THREE.Vector3, rig: LightRig, out: THREE.Vector3[]) {
    for (const o of out) o.set(0, 0, 0);
    const inside = pos.x > -0.1 && pos.x < 12.6 && pos.z < 0.15 && pos.z > -17.1 ? rig.dayIn : 1;
    // inverse-distance blend of the four nearest probes
    const best: { d: number; q: Probe }[] = [];
    for (const q of this.probes) {
      const dy = (q.p.y - pos.y) * 1.5;
      const d = (q.p.x - pos.x) ** 2 + dy * dy + (q.p.z - pos.z) ** 2;
      if (best.length < 4 || d < best[best.length - 1].d) {
        best.push({ d, q });
        best.sort((a, b) => a.d - b.d);
        if (best.length > 4) best.pop();
      }
    }
    let tw = 0;
    for (const b of best) tw += 1 / (b.d * b.d + 0.02);
    for (const b of best) {
      const w = 1 / (b.d * b.d + 0.02) / tw;
      for (const [g, c] of Object.entries(b.q.c)) {
        const s = rig.groups.get(g);
        if (!s || s.weight <= 0) continue;
        const k = w * s.weight * gainOf(g) * (g === 'day' ? inside : 1);
        for (let f = 0; f < 6; f++) {
          out[f].x += c[f * 3] * k * s.tint.r;
          out[f].y += c[f * 3 + 1] * k * s.tint.g;
          out[f].z += c[f * 3 + 2] * k * s.tint.b;
        }
      }
    }
  }
}

export type Lit = 'lm' | 'vc' | 'probe';

const HEAD = /* glsl */ `
uniform vec3 uGroup[${MAX_SLOTS}];
uniform float uSpec;
uniform samplerCube uEnvN;
#if BAKE == 1
  uniform sampler2D uLm0; uniform sampler2D uLm1; uniform sampler2D uLm2; uniform vec3 uGain;
  varying vec2 vLm;
#elif BAKE == 2
  varying vec3 vIrr;
#else
  uniform vec3 uCube[6];
#endif
vec3 bakedIrr(vec3 wn){
  #if BAKE == 1
    vec3 a = texture2D(uLm0, vLm).rgb, b = texture2D(uLm1, vLm).rgb, c = texture2D(uLm2, vLm).rgb;
    return a*a*uGroup[0]*uGain.x + b*b*uGroup[1]*uGain.y + c*c*uGroup[2]*uGain.z;
  #elif BAKE == 2
    return vIrr;
  #else
    vec3 q = wn*wn;
    return q.x*(wn.x>0.?uCube[0]:uCube[1]) + q.y*(wn.y>0.?uCube[2]:uCube[3]) + q.z*(wn.z>0.?uCube[4]:uCube[5]);
  #endif
}
`;

/** Patch a MeshStandardMaterial so its indirect light comes from the bake. */
export function patchBaked(m: THREE.MeshStandardMaterial, lit: Lit, zone: ZoneLight, cube?: THREE.Vector3[]) {
  const mode = lit === 'lm' ? 1 : lit === 'vc' ? 2 : 3;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, zone.uniforms);
    if (cube) s.uniforms.uCube = { value: cube };
    const def = `#define BAKE ${mode}\n`;
    s.vertexShader =
      def +
      s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          #if BAKE == 1
            attribute vec2 uv1; varying vec2 vLm;
          #elif BAKE == 2
            attribute vec3 _l0; attribute vec3 _l1; attribute vec3 _l2; varying vec3 vIrr; uniform vec3 uGroup[${MAX_SLOTS}];
          #endif`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #if BAKE == 1
            vLm = uv1;
          #elif BAKE == 2
            vIrr = (_l0*_l0*uGroup[0] + _l1*_l1*uGroup[1] + _l2*_l2*uGroup[2]) * ${IRR_MAX.toFixed(1)};
          #endif`,
        );
    s.fragmentShader =
      def +
      s.fragmentShader
        .replace('#include <common>', `#include <common>\n${HEAD}`)
        .replace(
          '#include <lights_fragment_maps>',
          `
          vec3 wN = inverseTransformDirection(geometryNormal, viewMatrix);
          vec3 gN = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
          vec3 bIrr = bakedIrr(${mode === 3 ? 'wN' : 'gN'});
          ${mode === 3 ? '' : '// let the normal map shape baked light a little: up-facing detail catches more\n bIrr *= clamp(1.0 + 0.55*(dot(wN, vec3(0.25,0.9,0.35)) - dot(gN, vec3(0.25,0.9,0.35))), 0.35, 1.7);'}
          irradiance += bIrr * PI;
          // normalised room reflection scaled by local light: right brightness in every lighting state
          vec3 wR = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix);
          radiance += textureLod(uEnvN, wR, 1.0 + material.roughness * 5.0).rgb * bIrr * uSpec;`,
        );
  };
  m.customProgramCacheKey = () => `bake${mode}`;
}
