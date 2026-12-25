import * as THREE from 'three';
import type { Game } from './game';
import type { Usable } from './interact';

type Place = THREE.Vector3 | THREE.Object3D;
/** One place, several (the nearest counts), something that moves, or null for "nowhere in particular". */
export type Where = Place | Place[] | (() => Place | null) | null;

/** The building as rooms and the openings between them, in plan coordinates: x east, y north, z up. */
const LINKS: [string, string, number, number, number, string?][] = [
  ['ext', 'living', 6.26, 0, 1.2, 'door_front'], ['ext', 'hall', -0.1, 6.92, 1.2, 'door_back'], ['living', 'hall', 5.95, 6.08, 1.2], ['hall', 'bed', 9.44, 6.08, 1.2], ['hall', 'bath', 10.6, 7.83, 1.2], ['hall', 'switch', 4.72, 7.83, 1.2],
  ['switch', 'power', 9.42, 11.45, 1.2], ['switch', 'stairs', 9.42, 16.4, 1.2], ['stairs', 'foot', 10.05, 12.8, -1.7], ['foot', 'tunnel', 9.4, 10.5, -1.8], ['tunnel', 'vault', 3.2, 10.5, -1.8], ['vault', 'crawl', 3.2, 3.6, -2.4],
];
function room(p: THREE.Vector3) {
  const x = p.x, y = -p.z, z = p.y;
  if (x < -0.2 || x > 12.8 || y < -0.05 || y > 17.2) return 'ext';
  if (x > 9.42 && x < 10.7 && y > 12.8 && y < 17.2) return 'stairs';
  if (z < -0.4) return x > 9.4 ? 'foot' : x < 3.2 ? 'vault' : y > 9 ? 'tunnel' : 'crawl';
  if (y < 6.08) return x < 7.1 ? 'living' : x < 8.42 ? 'den' : 'bed';
  if (y < 7.83) return 'hall';
  return x < 9.42 ? 'switch' : y < 10.48 ? 'bath' : 'power';
}

/** seconds a new goal is pointed at, seconds without getting nearer before it is pointed at again, seconds after Tab */
const FRESH = 7, STUCK = 14, ASKED = 8;

/**
 * What to do next. Holds the current goal, works out the way there through the doors, and points at it: when the goal
 * is new, when she has stopped getting nearer to it, and whenever the player asks with Tab.
 */
export class Guide {
  text = '';
  sub = '';
  /** goes up with every new goal, so a later hint can tell whether it still applies */
  serial = 0;
  shown = false;
  private at: Where | undefined;
  private el = document.createElement('div');
  private age = 0;
  private idle = 0;
  private best = Infinity;
  private asked = 0;
  private note = 0;
  private everAsked = false;
  private tip = false;
  private lastTarget = new THREE.Vector3(Infinity, 0, 0);
  private a = new THREE.Vector3();
  private v = new THREE.Vector3();

  constructor(private g: Game, root: HTMLElement) {
    this.el.className = 'mark';
    this.el.setAttribute('aria-hidden', 'true');
    this.el.innerHTML = '<i></i>';
    root.append(this.el);
  }

  /** Leave `at` out and the thing the story is waiting for is the target. */
  set(text: string | null, sub = '', at?: Where) {
    this.text = text ?? '';
    this.sub = sub;
    this.at = at;
    this.serial++;
    this.note = 0;
    this.renew();
    this.draw();
  }
  clear() { this.set(null); this.asked = 0; this.hide(); }
  private renew() { this.age = this.idle = 0; this.best = Infinity; }
  private draw(u: Usable | null = null) {
    if (this.text) this.g.ui.task(this.text, this.sub, this.tip);
    else if (u) this.g.ui.task(u.label, u.verb);
    else this.g.ui.task(null);
  }
  private hide() { this.shown = false; this.el.classList.remove('on'); }

  /** What the story is waiting for the player to use, if it is one thing or a few alike. */
  private waiting(): Usable | null {
    let best: Usable | null = null, d = Infinity;
    for (const u of this.g.use.items.values()) {
      if (!u.enabled || u.minor || this.g.doors.all.has(u.id)) continue;
      const k = this.g.use.where(u, this.v).distanceToSquared(this.g.player.head);
      if (k < d) { d = k; best = u; }
    }
    return best;
  }
  /** Where the goal is, or null when there is nowhere to point. */
  target(out = new THREE.Vector3()): THREE.Vector3 | null {
    const put = (p: Place) => (p instanceof THREE.Vector3 ? out.copy(p) : p.getWorldPosition(out));
    let w = this.at;
    if (w === undefined) { const u = this.waiting(); return u ? this.g.use.where(u, out) : null; }
    if (typeof w === 'function') w = w();
    if (!w) return null;
    if (!Array.isArray(w)) return put(w);
    const from = this.g.player.head;
    const near = w.map((p) => this.route(put(p).clone()).length).reduce((m, l, i, all) => (l < all[m] ? i : m), 0);
    return w.length && from ? put(w[near]) : null;
  }
  /** The next place to walk to on the way there, and how far it is in all. */
  route(to: THREE.Vector3): { next: THREE.Vector3; length: number } {
    const dr = this.g.drive; if (dr?.on) { const q = dr.aim(to); return { next: q, length: Math.hypot(to.x - dr.car.x, to.z - dr.car.z) }; }
    const p = this.g.player.pos, from = room(p), goal = this.g.level.def.name === 'exchange' ? room(to) : from;
    const via = new Map<string, { prev: string; at: THREE.Vector3 }>(), q = [from];
    for (const r of q) {
      if (r === goal) break;
      for (const [a, b, x, y, z, door] of LINKS) {
        if (door && this.g.doors.all.get(door)?.locked) continue;
        const o = a === r ? b : b === r ? a : '';
        if (o && o !== from && !via.has(o)) { via.set(o, { prev: r, at: new THREE.Vector3(x, z, -y) }); q.push(o); }
      }
    }
    const pts = [to];
    if (goal !== from && via.has(goal)) for (let r = goal; r !== from; r = via.get(r)!.prev) pts.unshift(via.get(r)!.at);
    let length = 0, c = p;
    for (const n of pts) { length += Math.hypot(n.x - c.x, n.z - c.z); c = n; }
    return { next: pts[0], length };
  }

  ask() {
    this.asked = ASKED; this.everAsked = true; this.tip = false;
    const u = this.text ? null : this.waiting();
    if (!this.text && !u) { this.note = 3; this.g.ui.task('Nothing to do yet', 'Watch and listen.'); } else this.draw(u);
    this.g.ui.taskPulse();
  }

  update(dt: number) {
    const g = this.g, p = g.player, mode = g.settings.guide;
    this.asked = Math.max(0, this.asked - dt);
    if (this.note > 0 && (this.note -= dt) <= 0) this.draw();
    const to = this.target(this.a);
    if (!to || (g.engine.post.u.uFade.value as number) > 0.5) return this.hide();
    // a goal with several parts moves on by itself
    if (to.distanceTo(this.lastTarget) > 0.5 && !(this.at instanceof THREE.Object3D)) { this.lastTarget.copy(to); this.renew(); }
    const { next, length } = this.route(to);
    if (p.canMove || p.canLook) { this.age += dt; this.idle += dt; }
    if (length < this.best - 0.4) { this.best = length; if (this.idle < STUCK) this.idle = 0; } // once lost, the mark stays until the goal changes
    const lost = this.idle >= STUCK;
    if (this.text && !this.everAsked && !this.tip && (this.idle > 5 || this.age > 12)) { this.tip = true; this.draw(); }
    const cur = g.use.current, here = !!cur && g.use.where(cur, this.v).distanceTo(next) < 0.9;
    const on = !here && (this.asked > 0 || mode === 'always' || (mode === 'auto' && (lost || (!!this.text && this.age < FRESH))));
    if (!on) return this.hide();
    this.shown = true;
    this.place(next);
    this.el.classList.add('on');
  }

  private place(q: THREE.Vector3) {
    const cam = this.g.engine.camera, w = innerWidth, h = innerHeight, v = this.v.copy(q);
    cam.updateMatrixWorld();
    v.applyMatrix4(cam.matrixWorldInverse);
    const side = v.x < 0 ? -1 : 1, behind = v.z > -0.05;
    v.applyMatrix4(cam.projectionMatrix);
    let x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h, dir = '';
    // off to a side: the edge she should turn toward, above where the glasses put their own arrows
    if (behind || Math.abs(v.x) > 0.94) { x = side < 0 ? w * 0.045 : w * 0.955; y = h * 0.42; dir = side < 0 ? 'l' : 'r'; }
    else if (y < h * 0.1) { y = h * 0.1; dir = 'u'; }
    else if (y > h * 0.9) { y = h * 0.9; dir = 'd'; }
    this.el.dataset.dir = dir;
    this.el.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
}
