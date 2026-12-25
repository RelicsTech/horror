import * as THREE from 'three';
import { AT, browse, Chapter, D, dress, extras, goTo, hum, lift, talk, wheel } from './common';
import { P, SayOpts, Stage } from './stage';
import * as docs from './docs';
import type { Actor } from '../actors/actors';

const LINE: SayOpts = { at: AT.board, fx: 'phone' };
/** Roy keeps out of the way and keeps an eye on her. */
async function roy(s: Stage, at: THREE.Vector3, yaw: number): Promise<Actor> {
  const a = await s.actor('lowell');
  a.place(at, yaw * D); a.setPose('stand', 0); a.look = s.g.player.cam; a.feel({ smile: 0.25 });
  return a;
}
const lit = (s: Stage, on: boolean) => { s.g.flags.lit = on; s.lamps({ living: 1, lamp: 1, hall: 1, bath: 0.6, sw: 1, pw: 1, pilot: on ? 1 : 0, hub: 0 }); };

export const exchange: Chapter = {
  id: 'exc', title: 'The Exchange', sub: 'Ardith, population 412',
  setup(s) {
    const g = s.g, d = wheel(s), q = g.player.pos;
    dress(s, { tod: 'blizzard', lamps: {} }); lit(s, false); extras(s).reset();
    // wherever she left it, if she left it here
    if (!(Math.abs(d.car.x - 7) < 14 && d.car.z > 1 && d.car.z < 16)) d.place(9, 9.4, 0);
    if (!(g.level.zoneAt(q) === 'ext' && Math.hypot(q.x - d.car.x, q.z - d.car.z) < 8)) g.player.place(P(6.9, -8.2), 8 * D);
    d.mayEnter = 'The job is in there.';
    g.doors.lock('door_back', 'Bolted. The company key would open it from outside.');
    g.doors.lock('door_stairs', 'The cable vault. No reason to go down there.');
  },
  beats: [
    {
      id: 'door', label: 'The Exchange',
      async run(s) {
        const g = s.g, d = wheel(s); extras(s); g.ui.hud(true); hum(s); d.mayEnter = 'The job is in there.';
        s.free(); s.go(s.fade(0, 1.6));
        const door = g.use.items.get('door_front')!; door.enabled = false;
        const a = await roy(s, P(5.7, 3.7), -90);
        s.task('Knock at the exchange', 'The front door, under the light');
        await s.use('knock', 'Front door', 'Knock', AT.front, { r: 0.4, reach: 2 });
        s.task(null); void s.sfx('knock', AT.front, 0.8);
        await s.wait(1.2); s.tag('footsteps', P(6.2, 1.4, 0.4), 1.8);
        await s.hold(a.walk([P(6.25, 1.0)], 1.1)); a.face2(P(6.2, -1)); await s.wait(0.5);
        g.doors.set('door_front', true);
        await s.wait(0.7);
        const o: SayOpts = { actor: a };
        await s.say('r.exc.01', o);
        await s.hold(a.walk([P(5.2, 1.7)], 1.0)); a.face2(P(6.2, 0.4));
        s.task('Go in', 'Out of the weather', P(6.1, 1.3, 1.2));
        await s.zone('living'); await s.until(() => g.player.pos.z < -0.75);
        s.task(null); g.doors.set('door_front', false); door.enabled = true;
        await talk(s, a, { dist: 1.5 });
        await s.say('e.exc.01');
        g.names.r = 'Roy'; a.feel({ smile: 0.6, squint: 0.3 });
        await s.lines(['r.exc.02', o], 'e.exc.02');
        a.feel({ up: 0.5 });
        await s.lines(['r.exc.03', o], ['e.exc.03', { gap: 0.8 }]);
        a.feel({ smile: 0.15 });
        await s.say('r.exc.04', { ...o, gap: 1.2 });
        // the thing the whole night turns on, and he answers it without blinking
        for (let i = 0; i < 2; i++) { s.tag('knocking, below', AT.below, 2.6); void s.sfx('knock', AT.below, 0.6, { muffle: 0.85 }); await s.wait(1.5); }
        await s.lines('e.exc.04', ['r.exc.05', { ...o, gap: 0.7 }], 'e.exc.05');
        a.feel({ smile: 0.4 });
        await s.say('r.exc.06', o);
        s.free();
      },
    },
    {
      id: 'power', label: 'The Exchange, power',
      async run(s) {
        const g = s.g; extras(s); g.ui.hud(true); hum(s); browse(s); lift(s); lit(s, false); g.names.r = 'Roy'; wheel(s).mayEnter = 'The job is in there.';
        const a = await roy(s, P(5.2, 1.7), 60);
        const V = s.prop('fuelvalve').node, K = s.prop('genkey').node, C = s.prop('choke').node, G = AT.gen;
        let fuel = -1, choke = false, t = 0, step = '';
        const next = (sub: string, at: THREE.Object3D | null) => { if (step !== sub) s.task('Start the generator', (step = sub), at); };
        const steps = s.every((dt) => {
          t += dt;
          if (fuel < 0) next('In the power room, through the switch room across the hall. Fuel first.', V);
          else if (!choke) next('Now the choke. Hold to pull it out.', C);
          else next('Now the key. Hold it.', K);
        });
        await s.hold(new Promise<void>((ok) => {
          g.use.add({ id: 'g1', label: 'Fuel valve', verb: 'Open', at: V, r: 0.13, use: () => { g.use.remove('g1'); fuel = t; V.rotation.z = Math.PI / 2; void s.sfx('valve', G, 0.6); s.tag('fuel trickling', G, 3); } });
          g.use.add({ id: 'g2', label: 'Choke', verb: 'Pull out', at: C, r: 0.12, hold: 0.9, use: () => { g.use.remove('g2'); choke = true; C.position.z += 0.03; void s.sfx('clip', G, 0.6); s.tag('click', G, 1.2); } });
          g.use.add({ id: 'g3', label: 'Key', verb: 'Turn', at: K, r: 0.12, hold: 1.5, onHold: (k) => { if (k < 0.05) void s.sfx('crank', G, 0.7); }, use: () => {
            if (fuel < 0) { s.tag('dry click', G, 1.6); s.think('Fuel, then choke, then the key.'); }
            else if (!choke) { s.tag('coughs, dies', G, 2); s.think('It wants the choke.'); }
            else { g.use.remove('g3'); ok(); }
          } });
        }));
        steps(); s.task(null);
        void s.sfx('gen_start', G, 0.9); await s.wait(1.6);
        g.amb.point('gen', 'loop/generator', G, 0.7, 1.4); s.tag('generator running', G, 3.4);
        g.world.unsteady('pw', 1, 'bulb');
        await s.wait(1.4);
        s.task('Switch the exchange on', 'The big switch on the test desk, far end of the switch room');
        a.place(P(4.7, 8.6), 0); a.look = P(4.4, 13, 1.8);
        await s.use('main', 'Main switch', 'Throw it', AT.desk, { r: 0.4, reach: 2.2, hold: 0.8 });
        s.task(null); void s.sfx('power_down', AT.desk, 0.5, { rate: 1.6 }); void s.sfx('relay', AT.desk, 0.9);
        // the room wakes from one end to the other
        const bays = [P(6.8, 14.2, 1.7), P(5.1, 12.6, 1.6), P(3.4, 12.6, 1.8), P(6.4, 10.2, 1.6), P(1.0, 14.0, 1.6), P(1.0, 10.8, 1.6)];
        for (const [i, b] of bays.entries()) { void s.sfx('relay', b, 0.7, { rate: 0.9 + i * 0.05 }); s.tag(i % 2 ? 'click click click' : 'relays', b, 2.2, 'bay' + i); g.world.lamp('pilot', (i + 1) / bays.length); await s.wait(0.42); }
        lit(s, true);
        s.go((async () => { for (let i = 0; i < 14; i++) { await s.wait(0.5 + Math.random()); void s.sfx('relay', bays[i % 6], 0.35, { rate: 0.8 + Math.random() * 0.5 }); } })());
        await s.wait(1);
        s.task('Talk to Roy', 'He is standing in the doorway', a.bones.head);
        await s.until(() => s.near(a.pos, 2.6)); s.task(null);
        a.face2(g.player.pos.clone());
        await talk(s, a, { dist: 1.5 });
        a.feel({ sad: 0.35, smile: 0.3, worry: 0.3 });
        const o: SayOpts = { actor: a };
        await s.lines(['r.exc.07', { ...o, gap: 0.8 }], ['e.exc.07', { gap: 0.8 }]);
        a.feel({ sad: 0.7 });
        await s.lines(['r.exc.08', { ...o, gap: 0.8 }], 'e.exc.08');
        s.free();
      },
    },
    {
      id: 'board', label: 'The Exchange, line 110',
      async run(s) {
        const g = s.g; extras(s); g.ui.hud(true); hum(s, { gen: true, sw: true }); browse(s); lift(s); lit(s, true); g.names.r = 'Roy';
        const a = await roy(s, P(4.9, 8.5), 180), o: SayOpts = { actor: a };
        s.go((async () => { await s.wait(0.8); await s.hold(a.walk([P(4.75, 7.0), P(5.95, 6.8), P(5.95, 5.2), P(5.3, 4.2)], 1.1)); a.face2(AT.board); })());
        s.task('Call county from the switchboard', 'Front room. Put the cord in the county line.');
        await s.use('trunk', 'County line', 'Plug in and ring', AT.trunk, { r: 0.28, reach: 1.9 });
        s.task(null); void s.sfx('clip', AT.trunk, 0.7);
        g.amb.point('ring', 'loop/ring', AT.trunk, 0.4); s.tag('ringing', AT.trunk, 2.2);
        await s.wait(2.4); g.amb.stopPoint('ring', 0.05); g.amb.point('line', 'loop/line', AT.trunk, 0.18);
        await s.say('j.exc.01', LINE);
        await s.say('e.exc.09');
        await s.lines(['j.exc.02', LINE], 'e.exc.10', ['j.exc.03', LINE], ['e.exc.11', { gap: 0.7 }]);
        void s.sfx('hangup', AT.trunk, 0.5); g.amb.stopPoint('line');
        await s.until(() => Math.hypot(a.pos.x - 5.3, a.pos.z + 4.2) < 0.4 || g.level.current !== 'living');
        a.feel({ smile: 0.3 });
        await s.say('r.exc.09', o);
        a.look = null;
        await s.hold(a.walk([P(5.95, 5.2), P(5.95, 6.8), P(4.75, 7.0), P(4.7, 8.6)], 1.15));
        a.root.visible = false; s.tag('footsteps, going away', P(5.5, 7, 0.4), 2);
        s.task('Wait at the switchboard', 'If somebody dials 911, it rings here', AT.board);
        await s.until(() => g.level.current === 'living' && s.near(AT.board, 2.8));
        await s.wait(4.5);
        g.world.lamp('jack', 1); void s.sfx('buzz', AT.jack, 0.8);
        const buzz = s.every((() => { let t = 0; return (dt: number) => { if ((t -= dt) < 0) { t = 2.2; void s.sfx('buzz', AT.jack, 0.7); s.tag('line 110 ringing', AT.jack, 2, 'r110'); } }; })());
        s.task('Answer line 110', 'The lit jack on the switchboard');
        await s.use('l110', 'Line 110', 'Answer', AT.jack, { r: 0.28, reach: 1.9 });
        buzz(); s.task(null); void s.sfx('clip', AT.jack, 0.7);
        await s.move(P(5.95, 3.05), -90, -0.12, 0.6);
        g.player.canLook = true; g.player.lookLimit = [-90 * D, 0.9, -0.6, 0.5];
        void g.amb.score('call', 0.4, 5); g.amb.point('line', 'loop/line', AT.jack, 0.3);
        const l: SayOpts = { at: AT.jack, fx: 'phone', gain: 0.8 };
        await s.say('e.exc.12', { gap: 0.9 });
        await s.say('l.exc.01', { ...l, gap: 0.6 });
        await s.say('e.exc.13');
        await s.say('l.exc.02', { ...l, gap: 0.1 });
        s.tag('door, on the line', AT.jack, 2); void s.sfx('thud_soft', AT.jack, 0.5, { fx: 'phone' }); await s.wait(1.3);
        await s.say('l.exc.03', { ...l, gap: 0.3 });
        void s.sfx('hangup', AT.jack, 0.7); g.amb.stopPoint('line', 0.03); g.world.lamp('jack', 0); s.tag('line goes dead', AT.jack, 2.2);
        await s.wait(0.6);
        await s.say('e.exc.14', { gap: 1.2 });
        void g.amb.score(null, 0, 4);
        s.free();
        a.place(P(5.95, 5.55), 180 * D); a.root.visible = true; a.look = g.player.cam; a.feel({});
        g.doors.set('door_living', true, true, true);
        await s.say('r.exc.10', o);
        await s.hold(a.walk([P(4.9, 5.0)], 1.1)); a.face2(g.player.pos.clone()); // in, and out of the doorway
        await talk(s, a, { dist: 1.7 });
        await s.say('e.exc.15');
        a.feel({ up: 0.6 });
        await s.say('r.exc.11', { ...o, gap: 1.6 });
        a.feel({ worry: 0.3, smile: 0.15 });
        await s.say('r.exc.12', o);
        g.flags.call110 = true;
        s.free();
      },
    },
    {
      id: 'record', label: 'The Exchange, whose line',
      async run(s) {
        const g = s.g; extras(s); g.ui.hud(true); hum(s, { gen: true, sw: true }); browse(s); lift(s); lit(s, true); g.names.r = 'Roy';
        const a = await roy(s, P(4.9, 5.0), 180), o: SayOpts = { actor: a };
        a.face2(g.player.pos.clone());
        s.go((async () => { await s.zone('switch'); a.place(P(4.7, 8.1), 0); await s.wait(0.5); await s.hold(a.walk([P(4.4, 9.2), P(2.7, 9.9)], 1.05)); a.face2(AT.frame); })());
        s.task('Find out whose line 110 is', 'The main frame, the wall of wires in the switch room');
        await s.use('tag', 'Pair 110', 'Read the tag', AT.frame, { r: 0.24, reach: 2.2 });
        s.task(null);
        await s.read(docs.frameTag, 'mono');
        await s.say('e.exc.16');
        s.task('Look at the yellow wire', 'It is on the same pair, and it goes down');
        await s.use('ywire', 'Yellow wire', 'Follow it down', AT.wire, { r: 0.3, reach: 2.3 });
        s.task(null);
        await s.say('e.exc.17');
        a.face2(g.player.pos.clone()); a.look = g.player.cam;
        await goTo(s, a, 'Roy', 4.5);
        await talk(s, a, { dist: 1.7 });
        await s.say('r.exc.13', { ...o, gap: 0.9 });
        a.feel({ sad: 0.5, worry: 0.5 });
        await s.say('r.exc.14', { ...o, gap: 0.8 });
        await s.say('e.exc.18', { gap: 0.6 });
        a.feel({ sad: 0.4 });
        await s.say('r.exc.15', o);
        s.free(); a.look = null;
        s.task('Tell Jess', 'Call county from the switchboard', AT.trunk);
        await s.use('trunk', 'County line', 'Plug in and ring', AT.trunk, { r: 0.28, reach: 1.9 });
        a.root.visible = false;
        s.task(null); void s.sfx('clip', AT.trunk, 0.7); g.amb.point('line', 'loop/line', AT.trunk, 0.18);
        await s.wait(0.8);
        await s.lines('e.exc.19', ['j.exc.04', { ...LINE, gap: 0.7 }], 'e.exc.20', ['j.exc.05', LINE], 'e.exc.21', ['j.exc.06', LINE]);
        void s.sfx('hangup', AT.trunk, 0.5); g.amb.stopPoint('line');
        const d = wheel(s); d.mayEnter = true; d.mayExit = true;
        s.task('Drive out to the Carter farm', 'Back to the truck', () => d.doorAt());
        await s.until(() => g.level.current === 'ext');
        s.go((async () => { await s.wait(2.5); a.place(P(1.75, 0.55), 180 * D); a.look = g.player.cam; a.feel({}); })()); // at the window, watching her go
        await s.until(() => d.on);
        s.task(null);
        await s.wait(0.8);
      },
    },
  ],
};
