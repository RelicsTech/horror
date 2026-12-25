import * as THREE from 'three';
import type { Game } from '../game/game';
import type { Actor } from '../actors/actors';
import type { SoundSource } from '../game/captions';
import type { Where } from '../game/guide';
import type { Sound } from '../audio/engine';

/** Thrown through a running beat when the player quits, loads, or a scene has to be told again. */
export class Cut extends Error {
  constructor(readonly why: 'quit' | 'retry' = 'quit') { super(why); }
}
/** Blender plan coordinates (x east, y north, z up) to world space, so scripts read like the floor plan. */
export const P = (x: number, y: number, z = 0) => new THREE.Vector3(x, z, -y);
const D = Math.PI / 180;

export interface SayOpts {
  at?: SoundSource;
  who?: string;
  muffle?: number;
  gain?: number;
  fx?: 'phone' | 'radio' | 'pa';
  direct?: boolean;
  /** different words on screen from those spoken: what Holly caught, not what was said */
  text?: string;
  /** seconds of silence afterwards */
  gap?: number;
  actor?: Actor;
  /** keep the caption off even if the glasses are on */
  hidden?: boolean;
  /** put it in plain subtitles whatever she is wearing (full-hearing scenes) */
  plain?: boolean;
  onSound?: (s: Sound | null) => void;
}

/** Everything a scene script can do. All waiting runs on game time, so pausing pauses the story. */
export class Stage {
  private dead: Cut | null = null;
  private stops = new Set<(e: Cut) => void>();
  constructor(readonly g: Game) {}

  // ------------------------------------------------------------ time
  kill(c: Cut) {
    this.dead = c;
    for (const f of [...this.stops]) f(c);
    this.stops.clear();
  }
  private check() { if (this.dead) throw this.dead; }
  /** Wrap any promise so that it is abandoned if the scene is cut. */
  hold<T>(p: Promise<T>): Promise<T> {
    this.check();
    return new Promise((res, rej) => {
      this.stops.add(rej);
      p.then((v) => { this.stops.delete(rej); if (this.dead) rej(this.dead); else res(v); }, (e) => { this.stops.delete(rej); rej(e); });
    });
  }
  until(f: (dt: number) => boolean): Promise<void> {
    return this.hold(new Promise<void>((r) => {
      const t = (dt: number) => { if (f(dt)) { this.g.ticks.delete(t); r(); } };
      this.g.ticks.add(t);
    }));
  }
  wait(s: number) { let t = 0; return this.until((dt) => (t += dt) >= s); }
  every(f: (dt: number) => void) { this.g.ticks.add(f); return () => this.g.ticks.delete(f); }
  /** Start something alongside the scene; its failures surface only if they are real. */
  go(p: Promise<unknown>) { p.catch((e) => { if (!(e instanceof Cut)) throw e; }); }
  async tween(s: number, f: (k: number) => void) {
    let t = 0;
    await this.until((dt) => { t += dt; const k = Math.min(1, t / s); f(k * k * (3 - 2 * k)); return k >= 1; });
  }

  // ------------------------------------------------------------ picture
  fade(to: number, s = 1, col = '#000000') {
    const u = this.g.engine.post.u, a = u.uFade.value as number;
    (u.uFadeCol.value as THREE.Color).set(col);
    return s <= 0 ? ((u.uFade.value = to), Promise.resolve()) : this.tween(s, (k) => (u.uFade.value = a + (to - a) * k));
  }
  lids(to: number, s = 1) { const u = this.g.engine.post.u, a = u.uLid.value as number; return this.tween(s, (k) => (u.uLid.value = a + (to - a) * k)); }
  /** Ease the player's body and eyes somewhere. Control stays off until the caller gives it back. */
  async move(to: THREE.Vector3 | null, yaw: number | null, pitch: number | null, s: number, eye?: number) {
    const p = this.g.player, p0 = p.pos.clone(), y0 = p.yaw, t0 = p.pitch, e0 = p.eye;
    const y1 = yaw === null ? y0 : y0 + Math.atan2(Math.sin(yaw * D - y0), Math.cos(yaw * D - y0));
    p.canMove = p.canLook = false;
    this.eye = eye ?? null;
    await this.tween(s, (k) => {
      if (to) p.pos.lerpVectors(p0, to, k);
      p.yaw = y0 + (y1 - y0) * k;
      if (pitch !== null) p.pitch = t0 + (pitch - t0) * k;
      if (eye !== undefined) p.eye = e0 + (eye - e0) * k;
    });
  }
  private set eye(v: number | null) { this.g.player.fixedEye = v; }
  /** Turn to look at a point. */
  async lookAt(q: THREE.Vector3, s = 0.9) {
    const h = this.g.player.head, d = q.clone().sub(h);
    await this.move(null, Math.atan2(-d.x, -d.z) / D, Math.atan2(d.y, Math.hypot(d.x, d.z)), s);
  }
  free() { const p = this.g.player; p.canMove = p.canLook = true; p.lookLimit = null; p.fixedEye = null; }
  async sit(at: THREE.Vector3, yaw: number, o: { eye?: number; range?: number; lo?: number; hi?: number; s?: number } = {}) {
    const p = this.g.player;
    await this.move(at, yaw, -0.12, o.s ?? 1.1, o.eye ?? 1.17);
    p.canLook = true;
    p.lookLimit = [yaw * D, o.range ?? 1.5, o.lo ?? -0.95, o.hi ?? 0.6];
  }
  async stand(at?: THREE.Vector3) { await this.move(at ?? null, null, null, 0.8, 1.6); this.free(); }
  facing(q: THREE.Vector3, cone = 0.35) {
    const c = this.g.engine.camera, f = c.getWorldDirection(new THREE.Vector3());
    return f.angleTo(q.clone().sub(c.position)) < cone;
  }
  near(q: THREE.Vector3, r: number) { const p = this.g.player.pos; return Math.hypot(p.x - q.x, p.z - q.z) < r; }
  zone(...z: string[]) { return this.until(() => z.includes(this.g.level.current)); }

  // ------------------------------------------------------------ words
  async say(id: string, o: SayOpts = {}) {
    this.check();
    const g = this.g, l = g.lineText(id), who = o.who ?? g.names[l.who] ?? '', text = o.text ?? l.text;
    const narr = l.who === 'hn', meta = g.audio.voices[id], dur = meta?.d ?? 0.6 + text.split(' ').length * 0.36;
    const own = l.who === 'h', full = g.audio.hearing > 0.9;
    const src = narr ? null : own ? null : (o.at ?? o.actor?.bones.head ?? null);
    const snd = await this.hold(g.audio.play('voice/' + id, {
      bus: 'voice', at: src ?? undefined, gain: (o.gain ?? 1) * (own ? 0.85 : 1), muffle: src ? (o.muffle ?? 0) : undefined, fx: o.fx,
      direct: narr || o.direct || (own && full), ref: 2.2,
    }));
    o.onSound?.(snd);
    if (snd && meta) o.actor?.speak(snd, meta);
    g.audio.duckAmbience(true);
    if (narr) g.subs.show(text, dur, '', 'narr');
    else if (o.plain || full) g.subs.show(text, dur, who);
    else if (own) g.subs.show(text, dur, 'Holly');
    else if (g.caps.worn && !o.hidden) g.caps.speech(who, text, src, dur, meta?.w?.map((x) => x / 100));
    await this.wait(dur + (o.gap ?? 0.35));
    g.audio.duckAmbience(false);
  }
  async lines(...a: (string | [string, SayOpts])[]) { for (const x of a) await (typeof x === 'string' ? this.say(x) : this.say(x[0], x[1])); }
  think(t: string, dur?: number) { this.g.think(t, dur); }
  /** The current goal. `at` is where it is; left out, it is whatever `use` is waiting for; null points nowhere. */
  task(t: string | null, sub = '', at?: Where) { this.g.guide.set(t, sub, at); }
  /** Say it more plainly if the same goal still stands after a while. */
  nudge(secs: number, t: string, sub = '', at?: Where) {
    const n = this.g.guide.serial;
    this.go(this.wait(secs).then(() => { if (this.g.guide.serial === n) this.task(t, sub, at); }));
  }
  choose(...o: string[]) { return this.hold(this.g.ui.choose(o)); }
  tag(t: string, at: SoundSource, dur = 2.4, key?: string) { this.g.caption(t, at, dur, key); }
  sfx(id: string, at?: THREE.Vector3 | THREE.Object3D, gain = 0.8, o: Record<string, any> = {}) { return this.g.sfx(id, { at, gain, ...o }); }

  // ------------------------------------------------------------ things
  /** Offer one action and resolve when it is taken. */
  use(id: string, label: string, verb: string, at: THREE.Vector3 | THREE.Object3D, o: { r?: number; reach?: number; hold?: number; offset?: THREE.Vector3; onHold?: (t: number) => void } = {}) {
    return this.hold(new Promise<void>((r) => {
      this.g.use.add({ id, label, verb, at, ...o, use: () => { this.g.use.remove(id); r(); } });
    })).finally(() => this.g.use.remove(id));
  }
  /** Something that can be looked at any number of times. */
  look(id: string, label: string, at: THREE.Vector3 | THREE.Object3D, f: () => unknown, verb = 'Look', r = 0.2) {
    this.g.use.add({ id, label, verb, at, r, minor: true, use: () => void f() });
  }
  read(html: string, cls = '') { return this.hold(this.g.ui.read(html, cls)); }
  prop(n: string) { return this.g.level.prop(n); }
  show(n: string, on: boolean) { this.g.level.prop(n).node.visible = on; }
  put(n: string, at: THREE.Vector3, yaw?: number) {
    const p = this.g.level.prop(n);
    p.node.position.copy(at);
    if (yaw !== undefined) p.node.rotation.y = yaw * D;
    p.node.visible = true;
    this.g.level.relight(p);
  }
  at(n: string) { return this.g.level.marker(n).pos; }
  yaw(n: string) { return this.g.level.marker(n).yaw / D; }
  async actor(n: string) { const a = await this.hold(this.g.actors.get(n)); a.quiet = false; return a; }
  block(name: string, on: boolean, a?: THREE.Vector3, b?: THREE.Vector3) {
    if (!on || !a || !b) { this.g.player.blockers.delete(name); return; }
    this.g.player.blockers.set(name, { min: new THREE.Vector3().copy(a).min(b), max: new THREE.Vector3().copy(a).max(b), on: true });
  }
  lamps(m: Record<string, number>) { this.g.world.lamps(m); }
}
