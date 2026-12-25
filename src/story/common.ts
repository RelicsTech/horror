import * as THREE from 'three';
import { P, Stage } from './stage';
import * as docs from './docs';
import type { Actor } from '../actors/actors';

/** Where things and voices are. */
export const AT = {
  wall: P(7.25, 3.0, 1.35), bedWall: P(8.42, 2.7, 1.1), hallWall: P(7.7, 6.0, 1.4), kettle: P(0.34, 1.24, 1.1), sink: P(0.36, 2.72, 1.0), fridge: P(0.4, 4.86, 1.0), hub: P(5.22, 0.24, 1.46),
  front: P(6.26, -0.1, 1.3), table: P(3.4, 2.5, 0.85), seat: P(3.4, 1.62), bathTap: P(10.6, 10.2, 1.0), panel: P(7.0, 7.62, 1.55), jack: P(6.97, 4.62, 0.32),
  paLiving: P(5.0, 5.9, 2.7), paHall: P(5.0, 7.93, 2.55), paEast: P(9.3, 10.2, 2.55), paNorth: P(0.35, 16.9, 2.55), paPower: P(9.52, 12.6, 2.4), kitchen: P(0.6, 4.2, 1.9),
};
export type Beat = { id: string; label?: string; run: (s: Stage) => Promise<void> };
export interface Chapter { id: string; title: string; sub: string; setup: (s: Stage) => Promise<void> | void; beats: Beat[] }

/** Put every movable thing where a chapter expects it, so a chapter can start from nothing. */
export function dress(s: Stage, hidden: string[], o: { tod: string; lamps: Record<string, number>; hearing?: number }) {
  const g = s.g;
  for (const p of g.level.props.values()) { p.node.visible = !hidden.includes(p.name); p.node.position.copy(p.home); p.node.quaternion.copy(p.homeQ); g.level.relight(p); }
  for (const d of g.doors.all.values()) { d.locked = null; g.doors.set(d.name, false, true, true); }
  for (const n of [...g.player.blockers.keys()]) if (!g.doors.all.has(n)) g.player.blockers.delete(n);
  g.actors.hide();
  g.screens.clear();
  for (const k of ['living', 'lamp', 'hall', 'bath', 'bed', 'sw', 'pw', 'vlt', 'vlt2', 'den', 'crawl', 'head', 'jack', 'bar1', 'bar2', 'dceil', 'dtask', 'dmon']) g.world.lamp(k, 0);
  g.world.lamps({ pilot: 1, hub: 1, ...o.lamps });
  g.world.setTime(o.tod);
  g.amb.storm = 1;
  g.audio.setHearing(o.hearing ?? 0, 0.1);
  g.engine.torchOn = false;
}
const ALWAYS_HIDDEN = ['lamp_pilot', 'headset_h'];
export const hide = (...n: string[]) => [...ALWAYS_HIDDEN, ...n];

/** Machines that hum. The glasses caption them when she looks their way, which is half the pleasure of the first evening. */
export function hum(s: Stage, o: { heater?: boolean; tubes?: boolean } = {}) {
  const a = s.g.amb;
  a.point('fridge', 'loop/fridge', AT.fridge, 0.4);
  if (o.heater) a.point('heater', 'loop/heater', s.prop('heater').node, 0.35);
  if (o.tubes !== false) a.point('tube', 'loop/tube', P(5, 2.9, 2.8), 0.14);
  const idle: [string, THREE.Vector3, () => boolean][] = [
    ['refrigerator hums', AT.fridge, () => true],
    ['heater ticking', P(2.75, 4, 0.6), () => !!o.heater && s.prop('heater').node.visible],
    ['clock', P(3, 5.95, 2.15), () => true],
    ['wind at the window', P(4, 0, 1.6), () => s.g.level.current === 'living'],
    ['fluorescent buzz', P(2.6, 6.95, 2.8), () => s.g.level.current === 'hall'],
    ['wind', P(-6, -8, 2), () => s.g.level.current === 'ext'],
  ];
  const last = new Map<string, number>();
  let t = 0;
  return s.every((dt) => {
    t += dt;
    if (!s.g.caps.worn || s.g.flags.quietCaps) return;
    for (const [n, p, ok] of idle) {
      if (t - (last.get(n) ?? -99) < 24 || !ok()) continue;
      const d = p.distanceTo(s.g.player.head);
      if (d < 5 && s.facing(p, 0.3)) { last.set(n, t); s.tag(n, p, 2.6); }
    }
  });
}

/** Things worth a second look. Narration here is hers, in the moment, and optional. */
export function browse(s: Stage, day: 'thu' | 'fri' | 'sat' | 'sun') {
  const l = (id: string, label: string, at: THREE.Vector3, f: () => unknown, verb?: string, r?: number) => s.look(id, label, at, f, verb, r);
  const t = (x: string) => () => s.think(x);
  l('x_tr', 'Call transcript', P(4.75, 5.95, 1.78), () => s.g.ui.read(docs.transcript(!!s.g.flags.truth), 'mono'), 'Read', 0.13);
  l('x_map', 'County map', P(4.24, 5.95, 1.72), t("Everything inside the circle was searched by eleven after two. That's the part I keep looking at."), 'Look', 0.22);
  l('x_cty', 'Tax deed notice', P(4.72, 5.95, 1.46), () => s.g.ui.read(docs.county), 'Read', 0.09);
  l('x_pst', 'Company poster', P(1.9, 7.74, 1.75), () => s.g.ui.read(docs.poster), 'Read', 0.25);
  l('x_board', 'Switchboard', P(6.9, 3.4, 1.35), t(day === 'thu' ? 'Two positions, two hundred and sixty jacks each. Nothing behind it but wall, the county said.' : day === 'fri' ? 'I polish the brass sometimes. It gives my hands something to do.' : "I don't like the look of it tonight."), 'Look', 0.5);
  l('x_box', 'Unopened boxes', P(4.4, 5.5, 0.5), t('Eleven weeks. At some point a box you never open is just furniture.'), 'Look', 0.3);
  l('x_boots', "Dale's old boots", P(6.86, 0.4, 0.2), t('Dale left them for me. Size eleven. He said they were better than nothing, and they are.'), 'Look', 0.2);
  l('x_cal', 'Co-op calendar', P(0.72, 4.98, 0.95), t('The fifteenth is circled. Nobody circles a day unless they live alone.'), 'Look', 0.16);
  l('x_mirror', 'Mirror', P(10.6, 10.28, 1.62), t(s.g.caps.worn ? 'You look like a person who is listening.' : 'I still turn my good ear toward people. I do not have a good ear.'), 'Look', 0.25);
  l('x_mdf', 'Main frame', P(0.6, 14.6, 1.5), t('Four hundred pairs. Every phone in Ardith used to come to this wall.'), 'Look', 0.5);
  l('x_bay', 'Relay bays', P(4.35, 12.5, 1.6), t('It must have sounded like rain in here, when people were awake.'), 'Look', 0.45);
  l('x_desk', 'Wire chief\'s test desk', P(6.6, 16.3, 0.95), t('From here you could listen in on any line in town. For maintenance purposes.'), 'Look', 0.4);
  l('x_photo', 'Staff photograph', P(9.2, 8.7, 1.4), () => s.g.ui.read(docs.operator), 'Look', 0.3);
  l('x_batt', 'Station batteries', P(10.7, 13.1, 0.7), t('Still holding a charge. The county never sent anyone to turn anything off.'), 'Look', 0.4);
}

/** Settle into a conversation: feet stop, eyes stay free. */
export async function talk(s: Stage, a: Actor, o: { dist?: number; range?: number; s?: number } = {}) {
  const p = s.g.player, h = a.headPos(), d = new THREE.Vector3().subVectors(p.pos, a.pos).setY(0);
  const far = d.length(), want = o.dist ?? 1.35;
  const to = far > want + 0.25 ? a.pos.clone().addScaledVector(d.normalize(), want) : p.pos.clone();
  to.y = p.pos.y;
  const yaw = Math.atan2(-(h.x - to.x), -(h.z - to.z)) * (180 / Math.PI);
  await s.move(to, yaw, Math.atan2(h.y - (to.y + 1.6), Math.max(0.6, Math.hypot(h.x - to.x, h.z - to.z))), o.s ?? 0.7);
  p.canLook = true;
  p.lookLimit = [yaw * (Math.PI / 180), o.range ?? 1.0, -0.8, 0.6];
  a.look = p.cam;
}
/** One short murmur of his, too low for the glasses: heard as a voice, never as words. */
export const murmur = (s: Stage, id: string, at = AT.wall, gain = 0.5) => s.say(id, { at, muffle: 0.95, gain, hidden: true });
/** Lowell, through a wall. */
export const lo = { at: AT.wall, muffle: 0.72, gain: 1.1 };

/** What the floor lamp gives a table the camera is sitting at, which the bake is too coarse to carry. Goes out with the beat. */
export function pool(s: Stage, from: THREE.Vector3, to: THREE.Vector3, power: number, angle = 0.7) {
  const l = s.g.engine.lamp2;
  l.visible = true; l.position.copy(from); l.target.position.copy(to); l.target.updateMatrixWorld();
  l.intensity = power; l.angle = angle; l.penumbra = 1;
}
