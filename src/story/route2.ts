import * as THREE from 'three';
import { Chapter, dress, extras, goTo, lift, stopped, talk, watchStuck, wheel } from './common';
import { SayOpts } from './stage';
import { cab } from './cut';

export const route2: Chapter = {
  id: 'rt2', title: 'Route 2', sub: '9:15 p.m.',
  setup(s) {
    const g = s.g, d = wheel(s);
    dress(s, { tod: 'blizzard', lamps: { living: 1, lamp: 1, hall: 1, sw: 1, pw: 1, pilot: 1 } }); extras(s).reset();
    g.names.r = 'Roy';
    if (!d.on) { d.place(9, 9.4, 0); void d.enter(true); }
  },
  beats: [
    {
      id: 'drive', label: 'Route 2',
      async run(s) {
        const g = s.g, d = wheel(s), F = d.country.farm, r = cab(s);
        extras(s); g.ui.hud(true); if (!d.on) await s.hold(d.enter(true)); s.go(s.fade(0, 1.4)); watchStuck(s);
        d.mayExit = 'The farm is up the road.'; d.lights = true;
        s.task('Drive to the Carter farm', 'Out of town to the east. Turn left as you leave the yard.', F.truck);
        await s.until(() => d.car.x > 60);
        s.task('Drive to the Carter farm', 'At the end of the road', F.truck);
        await s.lines(['j.rt2.01', r], 'e.rt2.01', ['j.rt2.02', { ...r, gap: 0.8 }], 'e.rt2.02', ['j.rt2.03', r]);
        await s.until(() => Math.hypot(d.car.x - F.truck.x, d.car.z - F.truck.z) < 130);
        await s.say('e.rt2.03');
        s.task('Pull up at the farmhouse', 'Then press E to get out', F.truck);
        d.mayExit = 'A little closer.';
        await stopped(s, F.truck, 17);
        d.mayExit = true;
        await s.until(() => !d.on);
        s.task(null);
      },
    },
    {
      id: 'tom', label: 'Route 2, the Carter farm',
      async run(s) {
        const g = s.g, d = wheel(s), F = d.country.farm; extras(s); g.ui.hud(true); lift(s); d.mayEnter = 'Not yet.';
        const t = await s.actor('dale'), o: SayOpts = { actor: t };
        t.place(F.tom.clone(), Math.PI); t.setPose('belt', 0); t.look = g.player.cam; t.feel({ down: 0.8, press: 0.4 });
        s.task('Talk to the man at the house', 'He has come out onto the steps', t.bones.head);
        await s.until(() => g.player.pos.distanceTo(t.pos) < 9.5);
        await s.say('t.rt2.01', o);
        await s.until(() => g.player.pos.distanceTo(t.pos) < 4);
        s.task(null);
        await talk(s, t, { dist: 2.4 });
        await s.say('e.rt2.04');
        g.names.t = 'Tom'; t.feel({ down: 0.5, sad: 0.4 });
        await s.lines(['t.rt2.02', { ...o, gap: 0.6 }], 'e.rt2.05', ['t.rt2.03', o], 'e.rt2.06');
        t.feel({ down: 0.8 });
        await s.say('t.rt2.04', o);
        s.free(); t.look = null;
        s.go((async () => { const w = F.wire; await s.hold(t.walk([new THREE.Vector3(w.x + 0.6, w.y - 0.05, w.z - 4), new THREE.Vector3(w.x + 1.7, w.y - 0.05, w.z - 1.7)], 1.35)); t.face2(w.clone()); t.look = w.clone(); })());
        s.task('Look at Tom\'s phone wire', 'On the ground, out by the truck');
        await s.use('drop', 'Phone wire', 'Look', F.wire, { r: 0.4, reach: 2.4 });
        s.task(null);
        await s.lookAt(F.wire, 0.7);
        await s.say('e.rt2.07', { gap: 1 });
        s.free(); await s.say('e.rt2.08', { gap: 0.4 });
        t.look = g.player.cam; t.face2(g.player.pos.clone());
        await goTo(s, t, 'Tom'); await talk(s, t, { dist: 1.7 });
        await s.say('t.rt2.05', { ...o, gap: 0.9 });
        await s.say('e.rt2.09', { gap: 0.8 });
        t.feel({ worry: 0.7, up: 0.3 });
        await s.lines(['t.rt2.06', o], ['e.rt2.10', { gap: 1 }], ['t.rt2.07', { ...o, gap: 0.5 }], ['e.rt2.11', { gap: 1.2 }]);
        t.feel({ sad: 0.8, worry: 0.9 });
        await s.say('t.rt2.08', { ...o, gap: 1.2 });
        await s.say('e.rt2.12');
        t.feel({ press: 0.7, down: 0.5 });
        await s.say('t.rt2.09', o);
        s.free(); t.look = null; d.mayEnter = true;
        s.go(t.walk([d.doorAt(1).clone().setY(t.pos.y)], 1.6));
        s.task('Get back in the truck', 'Tom is coming too', () => d.doorAt());
        d.onEnter = () => d.board(t, 'right');
        await s.until(() => d.on);
        await s.wait(0.8); s.task(null);
      },
    },
  ],
};
