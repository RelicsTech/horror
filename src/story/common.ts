import * as THREE from 'three';
import { P, Stage } from './stage';
import * as docs from './docs';
import type { Actor } from '../actors/actors';
import type { Driving } from '../drive/driving';
import { Extras } from './extras';

export const D = Math.PI / 180;
/** floor of the cable vault */
export const VZ = -2.9;
/** Where things and voices are. */
export const AT = {
  board: P(6.9, 3.0, 1.35), trunk: P(6.74, 2.5, 1.3), jack: P(6.76, 3.14, 1.35), kettle: P(0.3, 1.66, 1.1), sink: P(0.36, 2.72, 1.0), fridge: P(0.4, 4.86, 1.0),
  front: P(6.26, -0.1, 1.3), yard: P(6.25, -3, 1.2), back: P(-0.45, 6.92, 1.1), frame: P(0.75, 11.2, 1.45), wire: P(0.66, 11.05, 0.5), desk: P(6.6, 16.3, 0.95), gen: P(11.35, 11.0, 0.6), panel: P(7.0, 7.62, 1.55),
  below: P(7.6, 3.6, -1.6), upstairs: P(5.6, 2.4, 1.5), stairs: P(10.05, 12.6, VZ + 1.2),
};
export type Beat = { id: string; label?: string; run: (s: Stage) => Promise<void> };
export interface Chapter { id: string; title: string; sub: string; setup: (s: Stage) => Promise<void> | void; beats: Beat[] }

/** The truck. Every chapter but the last has one. */
export const wheel = (s: Stage): Driving => s.g.drive!;

const LAMPS = ['living', 'lamp', 'hall', 'bath', 'bed', 'sw', 'pw', 'vlt', 'vlt2', 'den', 'crawl', 'head', 'jack', 'bar1', 'bar2', 'dceil', 'dtask', 'dmon'];
/** Things that exist in the building's files but have no part in this night. */
const UNUSED = ['bowl'];

/** Put every movable thing where a chapter expects it, so a chapter can start from nothing. */
export function dress(s: Stage, o: { tod: string; lamps: Record<string, number>; hearing?: number; hidden?: string[] }) {
  const g = s.g, hidden = [...UNUSED, ...(o.hidden ?? [])];
  for (const p of g.level.props.values()) { p.node.visible = !hidden.includes(p.name); p.node.position.copy(p.home); p.node.quaternion.copy(p.homeQ); g.level.relight(p); }
  for (const d of g.doors.all.values()) { d.locked = null; g.doors.set(d.name, false, true, true); }
  for (const n of [...g.player.blockers.keys()]) if (!g.doors.all.has(n)) g.player.blockers.delete(n);
  g.actors.hide();
  g.screens.clear();
  for (const k of LAMPS) g.world.lamp(k, 0);
  g.world.lamps({ pilot: 0, hub: 0, ...o.lamps });
  g.world.setTime(o.tod);
  g.amb.storm = 1.5;
  g.audio.setHearing(o.hearing ?? 0, 0.1);
  g.engine.torchOn = false;
  g.has = { glasses: true, torch: true };
  g.setGlasses(true, true);
  g.glassesLocked = true;
}

/** Runtime props of this story, made once per level. */
let made: { level: unknown; x: Extras } | null = null;
export function extras(s: Stage): Extras {
  if (made?.level !== s.g.level) made = { level: s.g.level, x: new Extras(s.g) };
  made!.x.attach(s);
  return made!.x;
}

/** Machines that hum. The glasses caption them when she looks their way. */
export function hum(s: Stage, o: { heater?: boolean; gen?: boolean; sw?: boolean } = {}) {
  const a = s.g.amb;
  a.point('fridge', 'loop/fridge', AT.fridge, 0.4);
  if (o.heater !== false) a.point('heater', 'loop/heater', s.prop('heater').node, 0.35);
  if (o.gen) a.point('gen', 'loop/generator', AT.gen, 0.7, 1.4);
  const idle: [string, THREE.Vector3, () => boolean][] = [
    ['refrigerator hums', AT.fridge, () => true],
    ['electric heater ticking', P(3.3, 4.3, 0.6), () => o.heater !== false],
    ['clock', P(3, 5.95, 2.15), () => true],
    ['generator running', AT.gen, () => !!o.gen],
    ['relays clicking', P(4.35, 12.5, 1.8), () => !!o.sw && s.g.level.current === 'switch'],
    ['wind', P(-6, -8, 2), () => s.g.level.current === 'ext'],
  ];
  const last = new Map<string, number>();
  let t = 0;
  return s.every((dt) => {
    t += dt;
    if (!s.g.caps.worn || s.g.flags.quietCaps) return;
    for (const [n, p, ok] of idle) {
      if (t - (last.get(n) ?? -99) < 30 || !ok()) continue;
      if (p.distanceTo(s.g.player.head) < 5 && s.facing(p, 0.3)) { last.set(n, t); s.tag(n, p, 2.6); }
    }
  });
}

/** Things worth a second look. Every one of them is about this building, the man who keeps it, or the job. */
export function browse(s: Stage) {
  const l = (id: string, label: string, at: THREE.Vector3, f: () => unknown, verb?: string, r?: number) => s.look(id, label, at, f, verb, r);
  const t = (x: string) => () => s.think(x);
  l('x_map', 'County map', P(1.62, 5.95, 1.8), t('Merrill County. One road through Ardith, and one bridge on it.'), 'Look', 0.2);
  l('x_miss', 'Poster', P(2.02, 5.94, 1.64), () => s.g.ui.read(docs.missing, 'flyer'), 'Look', 0.13);
  l('x_cold', 'Instructions', P(2.27, 5.95, 1.85), () => s.g.ui.read(docs.standby), 'Read', 0.13);
  l('x_let', 'Letter', P(2.24, 5.95, 1.53), () => s.g.ui.read(docs.letter), 'Read', 0.1);
  l('x_pst', 'Company poster', P(1.9, 7.74, 1.75), () => s.g.ui.read(docs.poster), 'Read', 0.25);
  l('x_board', 'Switchboard', P(6.9, 3.4, 1.35), t('Built into the wall. The brass is polished. Nobody asked him to do that.'), 'Look', 0.5);
  l('x_sink', 'Kitchen sink', AT.sink, t('Two bowls. Two spoons.'), 'Look', 0.24);
  l('x_heat', 'Heater', P(3.3, 4.3, 0.4), t('Electric. There is one in every room.'), 'Look', 0.3);
  l('x_mdf', 'Main frame', P(0.6, 14.6, 1.5), t('Four hundred pairs. Every phone in Ardith comes to this wall.'), 'Look', 0.5);
  l('x_bay', 'Relay bays', P(4.35, 12.5, 1.6), t(s.g.flags.lit ? 'Working. All of it. After two years.' : 'Dead since the town went to fiber. Not a speck of dust on it.'), 'Look', 0.45);
  l('x_photo', 'Staff photograph', P(8.1, 6.18, 1.62), () => s.g.ui.read(docs.staff), 'Look', 0.3);
}

/** Settle into a conversation: feet stop, eyes stay free. */
export async function talk(s: Stage, a: Actor, o: { dist?: number; range?: number; s?: number } = {}) {
  const p = s.g.player, h = a.headPos(), d = new THREE.Vector3().subVectors(p.pos, a.pos).setY(0);
  const far = d.length(), want = o.dist ?? 1.35;
  const to = far > want + 0.25 ? a.pos.clone().addScaledVector(d.normalize(), want) : p.pos.clone();
  to.y = p.pos.y;
  const yaw = Math.atan2(-(h.x - to.x), -(h.z - to.z)) / D;
  await s.move(to, yaw, Math.atan2(h.y - (to.y + 1.6), Math.max(0.6, Math.hypot(h.x - to.x, h.z - to.z))), o.s ?? 0.7);
  p.canLook = true;
  p.lookLimit = [yaw * D, o.range ?? 1.0, -0.8, 0.6];
  a.look = p.cam;
}

/** Somebody has something to say: get within earshot of them first, and be told so if that takes a walk. */
export async function goTo(s: Stage, a: Actor, name: string, r = 3.4) {
  if (s.near(a.pos, r)) return;
  s.task(`Talk to ${name}`, '', a.bones.head); await s.until(() => s.near(a.pos, r)); s.task(null);
}

/** Crawling is where the plan says it is. */
export function lowPlaces(s: Stage) {
  return s.every(() => {
    const p = s.g.player, q = p.pos;
    p.canCrouch = true;
    p.forceCrouch = q.y < -0.4 && q.x > 2.95 && q.x < 8.6 && -q.z > 2.6 && -q.z < 5.7;
  });
}

/** The scene is lost: one line that says why, then the same moment again. */
export async function failSoon(s: Stage, why: string) {
  s.g.use.enabled = false;
  await s.wait(0.5);
  s.g.flags.failText = why;
  s.g.retry();
}
/** Bring the picture up if a checkpoint left it black. */
export const lift = (s: Stage, t = 0.8) => { if ((s.g.engine.post.u.uFade.value as number) > 0) s.go(s.fade(0, t)); };
/** Pulled up and standing still. */
export const stopped = (s: Stage, at: THREE.Vector3, r: number) => s.until(() => Math.abs(wheel(s).speed) < 0.6 && Math.hypot(wheel(s).car.x - at.x, wheel(s).car.z - at.z) < r);
/** Offer the recover key when the truck will not move. */
export const watchStuck = (s: Stage) => { let said = -99, t = 0; return s.every((dt) => { t += dt; if (wheel(s).wantsHelp && t - said > 12) { said = t; s.think('Stuck. Press R to get back on the road.', 4); } }); };
