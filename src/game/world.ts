import * as THREE from 'three';
import type { Game } from './game';

/** Named lighting conditions. Interiors read as if the eye has adapted, so each side gets its own exposure. */
interface Tod {
  day: number; tint: string; top: string; low: string; glow: string; stars: number; snow: number; snowCol: string; wind: number;
  street: number; town: number; fog: string; fogD: number; inside: number; outside: number; warm: number; dayIn: number;
}
const T: Record<string, Tod> = {
  dusk:    { day: 0.42, tint: '#8ea6d8', top: '#141c30', low: '#5a6078', glow: '#6a3a24', stars: 0.1, snow: 0.35, snowCol: '#8c97b0', wind: 0.35, street: 0.7, town: 1, fog: '#39415a', fogD: 0.012, inside: 1.15, outside: 1.25, warm: 0.5, dayIn: 3.2 },
  evening: { day: 0.14, tint: '#6f8cd0', top: '#04060c', low: '#10141f', glow: '#1c120b', stars: 0.5, snow: 0.25, snowCol: '#5c6474', wind: 0.3, street: 1, town: 1, fog: '#0b0e16', fogD: 0.016, inside: 1.0, outside: 1.5, warm: 0.7, dayIn: 2 },
  night:   { day: 0.12, tint: '#6f8cd0', top: '#030509', low: '#0a0d15', glow: '#120c08', stars: 0.8, snow: 0.2, snowCol: '#4c5464', wind: 0.3, street: 1, town: 0.4, fog: '#070910', fogD: 0.018, inside: 1.25, outside: 2.0, warm: 0.3, dayIn: 2.4 },
  morning: { day: 1.0, tint: '#dfe6f4', top: '#8a96a8', low: '#c3c8cf', glow: '#2a241c', stars: 0, snow: 0.1, snowCol: '#ffffff', wind: 0.2, street: 0, town: 0, fog: '#b4bac4', fogD: 0.011, inside: 1.0, outside: 0.62, warm: 0, dayIn: 11 },
  storm:   { day: 0.62, tint: '#b7c2d4', top: '#5a6472', low: '#8b939e', glow: '#000000', stars: 0, snow: 1, snowCol: '#dfe4ea', wind: 2.6, street: 0, town: 0, fog: '#8d949e', fogD: 0.032, inside: 1.15, outside: 0.75, warm: 0, dayIn: 9 },
  icenight:{ day: 0.06, tint: '#7f96cc', top: '#030406', low: '#07090d', glow: '#000000', stars: 0, snow: 0.9, snowCol: '#3a4150', wind: 2.4, street: 0, town: 0, fog: '#05070a', fogD: 0.035, inside: 1.5, outside: 2.0, warm: 0, dayIn: 4 },
  /** the whole story happens in this: freezing rain gone to snow, no moon, one set of headlights */
  blizzard:{ day: 0.12, tint: '#93a0bd', top: '#06080c', low: '#0d1016', glow: '#000000', stars: 0, snow: 1, snowCol: '#59606e', wind: 1.7, street: 0.75, town: 0.35, fog: '#0a0d12', fogD: 0.021, inside: 1.3, outside: 1.9, warm: 0.15, dayIn: 3 },
  dawn:    { day: 0.62, tint: '#d7d2d6', top: '#59667e', low: '#c2aea2', glow: '#6a3f28', stars: 0, snow: 0.05, snowCol: '#dfe4ea', wind: 0.2, street: 0, town: 0, fog: '#9a9aa4', fogD: 0.012, inside: 1.0, outside: 0.85, warm: 0.35, dayIn: 8 },
  ice:     { day: 0.3, tint: '#9fb2dd', top: '#26304a', low: '#6d7690', glow: '#40302c', stars: 0, snow: 0.08, snowCol: '#aab4c8', wind: 0.2, street: 0, town: 0, fog: '#4c566e', fogD: 0.014, inside: 1.25, outside: 1.2, warm: 0, dayIn: 10 },
  spring:  { day: 1.25, tint: '#fff2dc', top: '#6f9ccf', low: '#d5dfe6', glow: '#3a2c18', stars: 0, snow: 0, snowCol: '#ffffff', wind: 0, street: 0, town: 0, fog: '#c4d2dc', fogD: 0.006, inside: 0.9, outside: 0.6, warm: 0.2, dayIn: 16 },
};

export class World {
  tod = 'dusk';
  exp = 1;
  private flicker = new Map<string, { base: number; tint?: string; kind: string; t: number; next: number; cur: number }>();
  /** desired power state of each lamp group, before a blackout is applied */
  constructor(private g: Game) {}

  setTime(n: string) {
    this.tod = n;
    const t = T[n], r = this.g.rig, s = this.g.sky;
    r.set('day', t.day, t.tint);
    if (n === 'icenight' || n === 'ice') r.set('street', 0);
    else r.set('street', t.street);
    r.set('porch', t.street);
    r.set('town', t.town);
    s.u.top.value.set(t.top); s.u.low.value.set(t.low); s.u.glow.value.set(t.glow); s.u.stars.value = t.stars;
    this.g.level?.thaw(n === 'spring');
    s.setSnow(t.snow, t.snowCol, t.wind);
    (this.g.engine.scene.fog as THREE.FogExp2).color.set(t.fog);
    this.g.engine.post.u.uWarm.value = t.warm;
    this.exp = -1;
  }

  lamp(name: string, w: number, tint?: string) { this.flicker.delete(name); this.g.rig.set(name, w, tint ?? '#ffffff'); }
  lamps(m: Record<string, number>) { for (const [k, v] of Object.entries(m)) this.lamp(k, v); }
  /** Power is out and her eyes have opened up: every room keeps a trace of itself, in moon colours. */
  dark(k = 1) { for (const n of ['living', 'hall', 'bath', 'bed', 'sw', 'pw', 'vlt', 'vlt2']) this.lamp(n, (n === 'sw' ? 0.17 : 0.11) * k, '#8fa8e6'); }
  /** 'tube' buzzes and drops out, 'bulb' breathes, 'dying' is worse */
  unsteady(name: string, base: number, kind: 'tube' | 'bulb' | 'dying') { this.flicker.set(name, { base, kind, t: 0, next: 1, cur: base }); }

  update(dt: number) {
    const g = this.g, t = T[this.tod];
    const out = g.level.current === 'ext';
    const want = (out ? t.outside : t.inside) * (g.level.current === 'vault' || g.level.current === 'den' ? 1.25 : 1) * (g.level.def.name === 'dispatch' ? 1 : 1.18) * g.expBias;
    const snap = this.exp < 0;
    this.exp = this.exp < 0 ? want : this.exp + (want - this.exp) * (1 - Math.exp(-dt * 1.6));
    g.engine.post.u.uExposure.value = this.exp;
    // rooms seen from the yard stay darker than the snow
    const di = t.dayIn * (out ? 0.4 : 1), r = g.rig, nd = snap ? di : r.dayIn + (di - r.dayIn) * (1 - Math.exp(-dt * 1.6));
    if (Math.abs(nd - r.dayIn) > 0.004) { r.dayIn = nd; r.version++; }
    const fog = g.engine.scene.fog as THREE.FogExp2;
    fog.density += ((out ? t.fogD : 0) - fog.density) * (1 - Math.exp(-dt * 3));
    for (const [n, f] of this.flicker) {
      f.t += dt;
      if (f.t > f.next) {
        f.t = 0;
        const bad = f.kind === 'dying' ? 0.55 : f.kind === 'tube' ? 0.12 : 0.3;
        f.next = Math.random() < bad ? 0.03 + Math.random() * 0.08 : 0.4 + Math.random() * (f.kind === 'dying' ? 0.8 : 5);
        f.cur = f.next < 0.12 ? f.base * (f.kind === 'bulb' ? 0.82 : 0.15 + Math.random() * 0.5) : f.base;
      }
      const w = g.rig.get(n), v = w + (f.cur - w) * Math.min(1, dt * 30);
      if (Math.abs(v - w) > 0.002) g.rig.set(n, v);
    }
  }
  snapshot() { return { tod: this.tod, unsteady: [...this.flicker].map(([k, f]) => [k, f.base, f.kind]) }; }
  restore(s: any) {
    this.flicker.clear();
    this.setTime(T[s.tod] ? s.tod : 'dusk');
    for (const [k, b, kind] of s.unsteady ?? []) this.unsteady(k, b, kind);
  }
}
