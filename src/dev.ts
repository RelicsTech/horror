/** Development only: walk any level or inspect a person without the story. Never part of a release build. */
import * as THREE from 'three';
import type { Game } from './game/game';

export async function dev(g: Game, q: URLSearchParams) {
  await g.init();
  const name = q.get('level') ?? 'exchange';
  await g.setLevel(name, ['living']);
  await g.level.load([...g.level.def.zones.map((z) => z.name)]);
  g.world.setTime(q.get('tod') ?? 'evening');
  for (const l of (q.get('on') ?? 'living,lamp,hall').split(',')) g.world.lamp(l, 1);
  const m = g.level.marker(q.get('at') ?? 'door_in');
  g.player.place(m.pos, m.yaw);
  g.has.glasses = g.has.torch = true;
  g.audio.setHearing(0);
  g.paused = false; g.playing = true; g.input.enabled = true;
  g.engine.start();
  Object.assign(window, { G: g, THREE, ready: true });
}
