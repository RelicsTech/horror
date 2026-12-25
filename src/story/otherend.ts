import * as THREE from 'three';
import { AT, Chapter, D, dress, extras, failSoon, hum, lift, lowPlaces, stopped, VZ, watchStuck, wheel } from './common';
import { P, SayOpts, Stage } from './stage';
import * as docs from './docs';
import { cab } from './cut';
import { Hunter } from './hunter';

/** a spot on the street, east of the yard, out of sight of the front windows */
export const STREET = new THREE.Vector3(27, 0.8, 16);
const LIVE = { living: 1, lamp: 1, hall: 1, sw: 1, pw: 1, pilot: 1, vlt: 1, vlt2: 1 };
/** through the front-room wall, and up through the floor */
const WALL: SayOpts = { at: AT.upstairs, muffle: 0.6 }, FLOOR: SayOpts = { at: P(5.2, 3.2, 0.2), muffle: 0.8 };
/** his round of the vault: north end, then the middle, then most of the way south */
const ROUND = [P(8.6, 10.6, VZ), P(2.0, 10.6, VZ), P(1.6, 15.2, VZ), P(1.6, 10.4, VZ), P(1.5, 7.2, VZ), P(1.6, 10.6, VZ), P(6.5, 10.6, VZ)];
const swing = (s: Stage, k: number) => {
  const h = P(7.0, 4.03), a = -k * 82 * D;
  for (const n of ['switchboard', 'switchwall']) { const p = s.prop(n), v = p.home.clone().sub(h).applyAxisAngle(new THREE.Vector3(0, 1, 0), a); p.node.position.copy(h).add(v); p.node.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a).multiply(p.homeQ); }
};
let failing = false;
function caught(s: Stage, name: string, why: string) {
  if (failing) return;
  failing = true; s.g.player.canMove = false;
  s.go((async () => {
    try { await s.lookAt(s.g.actors.all.get(name)!.headPos(), 0.35); await s.wait(0.5); await s.fade(1, 0.12); await failSoon(s, why); } finally { failing = false; }
  })());
}

export const otherEnd: Chapter = {
  id: 'end', title: 'The Other End', sub: '10:05 p.m.',
  async setup(s) {
    const g = s.g, d = wheel(s), F = d.country.farm, x = extras(s);
    dress(s, { tod: 'blizzard', lamps: LIVE }); x.reset();
    Object.assign(g.names, { r: 'Roy', t: 'Tom' }); g.flags.lit = true;
    if (!d.on) { d.place(F.truck.x, F.truck.z, Math.PI / 2); void d.enter(true); }
    g.doors.lock('door_back', 'Bolted.'); g.doors.lock('door_front', 'Not that way. He would see me.');
  },
  beats: [
    {
      id: 'back', label: 'The Other End',
      async run(s) {
        const g = s.g, d = wheel(s), r = cab(s); extras(s); g.ui.hud(true); if (!d.on) await s.hold(d.enter(true)); watchStuck(s);
        const t = await s.actor('dale'), o: SayOpts = { actor: t };
        d.riders.length = 0; d.board(t, 'right'); t.feel({ press: 0.6, worry: 0.4 });
        s.go(s.fade(0, 1.4)); d.mayExit = 'Not here.'; d.lights = true;
        s.task('Drive back to the exchange', 'West, the way you came', STREET);
        s.go(s.until(() => d.car.x < 230).then(() => s.task('Stop short of the exchange', 'On the street, before the yard', STREET)));
        await s.until(() => d.car.x < 772);
        await s.lines('e.end.01', ['j.end.01', r], 'e.end.02', ['j.end.02', { ...r, gap: 1.6 }]);
        await s.lines(['t.end.01', { ...o, gap: 1 }], ['t.end.02', { ...o, gap: 1.6 }]);
        await s.lines('e.end.03', ['t.end.03', o], ['e.end.04', { gap: 0.7 }], ['t.end.04', o]);
        await stopped(s, STREET, 13);
        d.held = true; d.lights = false; d.mayExit = true; d.unboard(t);
        const door = d.doorAt(1).clone(); t.place(door.setY(-0.13), Math.PI / 2); t.setPose('stand', 0);
        s.go(t.walk([P(16, -14), P(8, -8), P(6.3, -1.4)], 1.5));
        d.held = false;
        s.task('Go round to the back door', 'Press E to get out. The back door is on the far side of the building.', AT.back);
        await s.until(() => !d.on);
      },
    },
    {
      id: 'inside', label: 'The Other End, the back door',
      async run(s) {
        const g = s.g, d = wheel(s); extras(s); g.ui.hud(true); hum(s, { gen: true, sw: true }); lift(s); d.mayEnter = 'Not without her.'; g.engine.torchOn = false;
        const t = await s.actor('dale'); if (t.pos.distanceTo(P(6.3, -1.4)) > 24 || !t.root.visible) t.place(P(8, -8), 0);
        s.go(s.hold(t.walk([P(8, -7.4), P(6.3, -1.4)], 1.5)));
        const back = g.use.items.get('door_back')!; back.enabled = false;
        s.task('Get in by the back door', 'The company key still fits');
        await s.use('unlock', 'Back door', 'Unlock', P(-0.15, 6.9, 1.05), { r: 0.4, reach: 2, hold: 1.1 });
        void s.sfx('keys_jingle', AT.back, 0.4); g.doors.lock('door_back', null); g.doors.set('door_back', true); back.enabled = true;
        g.doors.lock('door_living', 'They are on the other side of it.'); g.doors.lock('door_stairs', null);
        s.task('Follow the yellow wire', 'It goes down from the main frame. The cable vault is under the switch room.', AT.stairs);
        await s.zone('hall', 'switch');
        const roy = await s.actor('lowell'); roy.place(P(5.9, 1.6), 180 * D); t.place(P(6.3, -1.0), 0);
        s.tag('knocking', AT.front, 2.2); void s.sfx('knock', AT.front, 0.8, { muffle: 0.4 });
        s.go((async () => { await s.wait(2.2); s.tag('front door opens', AT.front, 2); await s.lines(['r.end.01', WALL], ['t.end.05', { ...WALL, at: AT.front }], ['r.end.02', WALL]); s.tag('front door closes', AT.front, 2); })());
        await s.until(() => g.player.pos.y < -1.5);
        t.root.visible = roy.root.visible = false;
        s.task(null);
      },
    },
    {
      id: 'vault', label: 'The Other End, the cable vault',
      async run(s) {
        const g = s.g; extras(s); g.ui.hud(true); lowPlaces(s); lift(s); g.glassesLocked = false;
        if (g.player.pos.y > -1.5) g.player.place(P(10.05, 12.3, VZ), Math.PI);
        s.lamps({ vlt: 0.9, vlt2: 0.8, living: 1, sw: 1, hall: 1 }); g.doors.lock('door_stairs', 'No. Forward.');
        const panel = s.prop('vaultpanel').node;
        s.task('Follow the yellow wire', 'Along the wall, to where it goes in', P(2.7, 3.7, VZ + 0.8));
        await s.until(() => s.near(P(1.6, 8.4), 3) || s.near(P(1.6, 5), 3));
        await s.lines(['r.end.03', FLOOR], ['t.end.06', FLOOR], ['r.end.04', { ...FLOOR, gap: 1 }], ['t.end.07', { ...FLOOR, gap: 0.8 }], ['r.end.05', { ...FLOOR, gap: 0.5 }]);
        s.tag('BLOW', FLOOR.at!, 1.6, 'hit'); void s.sfx('sledge_1', P(5.2, 3.2, 0.2), 0.8, { muffle: 0.6 }); await s.wait(0.7);
        s.tag('something heavy falls', P(5.0, 4, 0.1), 2.4); void s.sfx('thud', P(5, 4, 0.1), 0.9, { muffle: 0.5 });
        await s.wait(2.6);
        // the breakers are in the hall, right above
        void s.sfx('panel', AT.panel, 0.5, { muffle: 0.6 }); void s.sfx('power_down', P(4, 8, 0), 0.7); g.amb.stopPoints();
        s.lamps({ living: 0, lamp: 0, hall: 0, sw: 0, pw: 0, pilot: 0, bath: 0, bed: 0 }); g.world.dark(); s.lamps({ den: 1 }); g.engine.torchOn = false;
        s.tag('everything stops', P(4, 8, 0), 2.4);
        await s.wait(1.8);
        void g.amb.score('hunt', 0.4, 5);
        const roy = await s.actor('lowell'); roy.root.visible = false; let h: Hunter | null = null;
        s.go((async () => {
          for (let i = 0; i < 5; i++) { s.tag('footsteps on the stairs', P(10.05, 15 - i * 0.6, -0.8 - i * 0.4), 1.4, 'steps'); void s.sfx('step_slow_' + (1 + (i % 4)), P(10.05, 15 - i * 0.6, -1), 0.6); g.feel(P(10.05, 15 - i * 0.6, -1), 0.8); await s.wait(0.8); }
          h = new Hunter(s, roy, ROUND, () => caught(s, 'lowell', 'He sees the light before he sees you. Keep it off, and keep low.'), 1.4);
          const o: SayOpts = { actor: roy };
          await s.say('r.end.06', { ...o, gap: 2 });
          for (const id of ['r.end.07', 'r.end.08', 'r.end.09', 'r.end.10']) await s.say(id, { ...o, gap: 3.4 });
        })());
        s.task('Get past the loose panel', 'South end of the vault, where the wire goes in. C to crouch. Keep your light off.', panel);
        // three pulls, each as loud as it looks
        const x0 = panel.position.x;
        for (let n = 0; n < 3; n++) {
          await s.use('panel', 'Loose panel', ['Pull', 'Pull again', 'Once more'][n], panel, { r: 0.45, reach: 1.9, offset: new THREE.Vector3(-0.05, 0.6, 0), hold: 1.1, onHold: (k) => { panel.position.x = x0 - (n + k) * 0.022 - Math.random() * 0.004; if (k < 0.04) { void s.sfx('scrape', panel, 0.6); s.tag('concrete scraping', panel, 1.2, 'scr'); } } });
        }
        void s.sfx('scrape_big', panel, 0.6);
        await s.tween(0.9, (k) => { panel.position.set(x0 - 0.07 - 0.2 * k, VZ, -3.6 - 0.95 * k); panel.rotation.y = 0.2 * k; });
        s.task('Go through', 'Follow the wire. You will crouch by yourself.', P(5.2, 3.6, VZ + 0.5));
        await s.until(() => g.player.pos.x > 4.7);
        (h as Hunter | null)?.end();
        await s.tween(0.5, (k) => { panel.position.set(x0 - 0.27 + 0.27 * k, VZ, -4.55 + 0.95 * k); panel.rotation.y = 0.2 * (1 - k); }); // pulled to behind her
        s.lamps({ crawl: 1.1 });
        s.look('a_bed', 'Blankets', P(5.2, 5.05, VZ + 0.1), () => s.think('Somebody slept here first. Before he trusted her with the room.'), 'Look', 0.4);
        s.look('a_shoes', "Woman's shoes", P(6.0, 4.32, VZ + 0.1), () => s.think('Side by side, soles cracked from the creek. He never gave them back.'));
        s.task('Climb', 'The ladder at the end. The wire goes up beside it.');
        await s.use('climb', 'Ladder', 'Climb', P(7.75, 3.95, VZ + 0.95), { r: 0.45, reach: 1.7 });
        s.task(null); g.use.remove('a_bed'); g.use.remove('a_shoes');
        g.player.forceCrouch = false; void s.sfx('ladder', undefined, 0.5); void g.amb.score(null, 0, 3);
        const hatch = s.prop('hatch').node;
        await s.move(P(7.75, 3.5, VZ), 0, 0.5, 0.7, 1.3);
        await s.move(P(7.75, 3.5, -1.5), 0, 0.7, 2.4, 1.25);
        void s.sfx('hatch', hatch, 0.6);
        s.go(s.tween(1.0, (k) => (hatch.rotation.x = -1.65 * k)));
        const laura = await s.actor('denise'); laura.place(P(7.72, 1.15, 0.02), 0); laura.setPose('mouth', 0); laura.look = g.player.cam; laura.feel({ worry: 1, up: 0.8 });
        s.go(s.say('l.end.01', { actor: laura }));
        await s.move(P(7.75, 3.5, -0.3), 180, 0.1, 1.7, 1.2);
        await s.move(P(7.75, 2.55, 0.02), 180, -0.03, 1.2, 1.6);
        s.go(s.tween(0.8, (k) => (hatch.rotation.x = -1.65 * (1 - k)))); void s.sfx('hatch', hatch, 0.4);
        await s.wait(0.9);
      },
    },
    {
      id: 'laura', label: 'The Other End, Laura',
      async run(s) {
        const g = s.g, x = extras(s), hatch = s.prop('hatch').node; x.reset(); g.ui.hud(true); g.setGlasses(true, true); g.glassesLocked = true; g.engine.torchOn = false;
        if (g.player.pos.y < -0.5 || g.level.current !== 'den') g.player.place(P(7.75, 2.55, 0.02), Math.PI);
        lift(s); s.lamps({ living: 0, lamp: 0, hall: 0, sw: 0 }); g.world.dark(); s.lamps({ den: 1.2, crawl: 0 }); hatch.rotation.x = 0; swing(s, 0);
        const l = await s.actor('denise'), o: SayOpts = { actor: l };
        l.place(P(7.72, 1.15, 0.02), 0); l.setPose('stand', 0.5); l.feel({ worry: 1, up: 0.5 });
        await talk2(s, l);
        await s.say('e.end.05', { gap: 0.6 });
        await s.lines(['l.end.02', o], 'e.end.06');
        g.names.l = 'Laura'; l.feel({ worry: 1, sad: 0.6 });
        await s.say('l.end.03', { ...o, gap: 0.8 });
        await s.say('e.end.07', { gap: 0.5 });
        l.feel({ sad: 1, worry: 1 });
        await s.say('l.end.04', { ...o, gap: 1.2 });
        l.feel({ press: 0.5, worry: 0.5 }); l.look = x.plate;
        await s.say('l.end.05', o);
        await s.say('e.end.08');
        s.free(); l.look = g.player.cam;
        s.look('d_led', 'Ledgers', P(8.2, 0.9, 1.4), () => g.ui.read(docs.ledger), 'Read', 0.35);
        s.look('d_tally', 'Marks on the wall', P(8.3, 4.6, 1.3), () => g.ui.read(docs.tally), 'Look', 0.3);
        // three screws, and somebody under the floor
        let push = 0, slack = 0, on = false, next = 2, n = 0; const H = P(7.75, 3.55, 0.06);
        const off = s.every((dt) => {
          if (!on) return;
          if ((next -= dt) < 0) { next = 1.5 + Math.random() * 1.4; push = 1; void s.sfx('hatch_push', H, 0.9); s.tag('HATCH', H, 1.1, 'hatch'); }
          push = Math.max(0, push - dt * 2.4); slack += dt / (g.settings.easyLook ? 80 : 42);
          hatch.rotation.x = -(push * (0.06 + slack * 0.16));
          if (slack >= 1) { on = false; caught(s, 'denise', 'The screws. Hold each one until it drops.'); }
        });
        const plan = () => s.task('Unscrew the bolt plate', ['Back of the switchboard. Hold on each of its three screws.', 'Two screws left', 'One screw left'][n]);
        plan();
        await s.hold(new Promise<void>((ok) => x.screws.forEach((q, i) => g.use.add({ id: 'scr' + i, label: 'Brass screw', verb: 'Undo', at: q, r: 0.07, reach: 1.7, hold: 1.5, onHold: (k) => { if (k < 0.04) void s.sfx('screw', q, 0.5); }, use: () => {
          g.use.remove('scr' + i); q.visible = false; void s.sfx('screw_drop', q, 0.5); s.tag('screw drops', q, 1.2);
          if (++n === 3) return ok();
          plan();
          if (n === 1) { on = true; void g.amb.score('call', 0.5, 4); s.go(s.say('l.end.06', o)); s.go(s.hold(l.walk([P(7.95, 2.9, 0.02)], 1.8)).then(() => { l.face2(H); l.setPose('reach', 0.4); l.look = H; })); }
        } }))));
        s.task(null); x.plate.visible = false; void s.sfx('plate_drop', AT.board, 0.8);
        s.task('Push the switchboard open', 'Hold');
        await s.use('shove', 'Back of the switchboard', 'Push', P(7.0, 2.9, 1.2), { r: 0.5, hold: 0.8 });
        off(); hatch.rotation.x = 0; s.task(null);
        void s.sfx('sledge_break', AT.board, 0.7); void s.sfx('wood_slide', AT.board, 1); s.tag('oak splitting', AT.board, 2);
        s.go(s.tween(1.1, (k) => swing(s, k)));
        g.player.canMove = false; await s.wait(0.7);
        const t = await s.actor('dale'); t.place(P(3.95, 5.55), 180 * D); t.setPose('slump', 0); t.solid = false; t.look = null; t.feel({ worry: 0.8, blink: 0.4 });
        await s.move(P(6.2, 3.0), 90, -0.1, 1.3);
        s.lamps({ living: 0.25 });
        await s.move(P(4.9, 3.1), 0, -0.2, 0.8); s.free();
      },
    },
    {
      id: 'out', label: 'The Other End, out',
      async run(s) {
        const g = s.g, d = wheel(s); extras(s).plate.visible = false; g.ui.hud(true); g.glassesLocked = true; lift(s); swing(s, 1); s.lamps({ living: 0.25, den: 1.2 });
        if (g.level.current !== 'living') g.player.place(P(4.9, 3.1), 0);
        const t = await s.actor('dale'), l = await s.actor('denise');
        t.place(P(3.95, 5.55), 180 * D); t.setPose('slump', 0); t.solid = false; t.look = l.root;
        l.place(P(5.6, 3.3, 0.02), 90 * D); l.solid = false; l.setPose('stand', 0.2);
        s.go(s.hold(l.walk([P(4.35, 4.75)], 1.9)).then(() => { l.face2(t.pos); l.setPose('kneel', 0.5); l.look = t.headPos(); }));
        await s.wait(1.2);
        await s.say('t.end.08', { actor: t, gap: 0.6 });
        l.feel({ sad: 1, smile: 0.4 }); await s.say('l.end.07', { actor: l });
        l.setPose('stand', 0.6); t.setPose('stand', 1.4); t.place(P(3.95, 5.35), 180 * D); t.setPose('slump', 0); t.setPose('stand', 1.2);
        await s.say('e.end.09');
        g.doors.lock('door_front', null); g.doors.set('door_front', true);
        const S = d.doorAt(1).clone().setY(-0.13), via = [P(4.6, 2.0), P(6.2, 1.0), P(6.25, -1.5), P(12, -11)];
        s.go(s.hold(l.walk([...via, S], 2.1)).catch(() => {})); s.go(s.wait(0.5).then(() => s.hold(t.walk([P(4.3, 4.3), ...via, S.clone().add(new THREE.Vector3(0.6, 0, 0.5))], 1.9))));
        void g.amb.score('hunt', 0.55, 2);
        s.tag('HATCH', P(7.75, 3.55, 0.3), 2, 'hatch'); void s.sfx('hatch', P(7.75, 3.5, 0.2), 0.9);
        d.mayEnter = true; d.onEnter = () => { d.board(l, 'mid'); d.board(t, 'right'); };
        s.task('Get to the truck', 'Out the front and down the street', () => d.doorAt());
        s.go((async () => {
          await s.wait(5); const r = await s.actor('lowell'); r.place(P(7.7, 2.9, 0.02), 90 * D); r.look = g.player.cam; s.tag('footsteps', r.root, 2, 'steps');
          const got = () => { if (!d.on && s.near(r.root.position, 1.15)) caught(s, 'lowell', 'He does not hurry. You have to. Get to the truck.'); };
          s.every(got);
          await s.hold(r.walk([P(5.0, 3.1), P(4.7, 2.0), P(6.2, 0.9), P(6.25, -2.4)], 1.05)); await s.wait(g.settings.easyLook ? 40 : 7);
          await s.hold(r.walk([P(10.5, -9.5), d.doorAt().setY(-0.13)], 0.8)); if (d.on) return;
          caught(s, 'lowell', 'He does not hurry. You have to. Get to the truck.');
        })());
        await s.until(() => d.on);
        s.task(null); await s.wait(0.6);
      },
    },
  ],
};
/** In a room this small nobody steps closer. */
async function talk2(s: Stage, a: { headPos: () => THREE.Vector3; look: THREE.Object3D | THREE.Vector3 | null }) {
  await s.lookAt(a.headPos(), 0.5); const p = s.g.player; p.canLook = true; p.lookLimit = [p.yaw, 1.2, -0.8, 0.6]; a.look = p.cam;
}
