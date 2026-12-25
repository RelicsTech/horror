import * as THREE from 'three';
import type { Game } from '../game/game';
import type { Sound } from './engine';

/** Beds that cross-fade by room, plus point sources (fridge, tubes, heater) that belong to things. */
type Bed = { id: string; gain: number };
const ROOM: Record<string, Bed[]> = {
  ext: [{ id: 'loop/wind_out', gain: 0.55 }],
  living: [{ id: 'loop/room_tone', gain: 0.5 }, { id: 'loop/wind_in', gain: 0.22 }],
  hall: [{ id: 'loop/room_tone', gain: 0.55 }, { id: 'loop/wind_in', gain: 0.14 }],
  bed: [{ id: 'loop/room_tone', gain: 0.45 }, { id: 'loop/wind_in', gain: 0.24 }],
  switch: [{ id: 'loop/big_room', gain: 0.6 }],
  vault: [{ id: 'loop/vault', gain: 0.75 }],
  den: [{ id: 'loop/den', gain: 0.55 }],
  room: [{ id: 'loop/dispatch', gain: 0.6 }],
};

export class Ambience {
  private beds = new Map<string, { s: Sound | null; want: number }>();
  private points = new Map<string, { s: Sound | null; off: boolean }>();
  private last = '';
  storm = 1;
  music: Sound | null = null;
  private musicId = '';
  constructor(private g: Game) {}

  update(_dt: number) {
    const z = this.g.level.current;
    const key = z + this.storm;
    if (key === this.last) return;
    this.last = key;
    const want = new Map((ROOM[z] ?? []).map((b) => [b.id, b.gain * (b.id.includes('wind') ? this.storm : 1)]));
    for (const [id, g] of want) {
      const b = this.beds.get(id);
      if (!b) {
        const e = { s: null as Sound | null, want: g };
        this.beds.set(id, e);
        void this.g.audio.play(id, { bus: 'amb', loop: true, gain: 1, fadeIn: 1.5 }).then((s) => ((e.s = s), s?.fade(e.want, 1.5)));
      } else { b.want = g; b.s?.fade(g, 1.4); }
    }
    for (const [id, b] of this.beds) if (!want.has(id)) { b.want = 0; b.s?.fade(0, 1.4); }
  }

  /** Looping source attached to a place. */
  point(name: string, id: string, at: THREE.Vector3 | THREE.Object3D, gain = 0.5, ref = 0.9) {
    if (this.points.has(name)) return;
    const e = { s: null as Sound | null, off: false };
    this.points.set(name, e);
    void this.g.audio.play(id, { bus: 'sfx', loop: true, at, gain, ref, fadeIn: 0.4 }).then((s) => { e.s = s; if (e.off) s?.stop(0.2); });
  }
  stopPoint(name: string, fade = 0.4) {
    const e = this.points.get(name);
    if (!e) return;
    e.off = true;
    e.s?.stop(fade);
    this.points.delete(name);
  }
  stopPoints() { for (const k of [...this.points.keys()]) this.stopPoint(k); }

  async score(id: string | null, gain = 0.6, fade = 3) {
    if (this.musicId === (id ?? '')) return;
    this.musicId = id ?? '';
    this.music?.stop(fade);
    this.music = null;
    if (!id) return;
    const s = await this.g.audio.play('music/' + id, { bus: 'music', gain, direct: true, loop: true, fadeIn: fade });
    if (this.musicId === id) this.music = s; else s?.stop(0.5);
  }
  reset() {
    for (const b of this.beds.values()) b.s?.stop(0.5);
    this.beds.clear(); this.stopPoints(); this.last = ''; this.storm = 1; void this.score(null, 0, 1);
  }
}
