import * as THREE from 'three';
import { Chapter, dress, extras, lift, watchStuck, wheel } from './common';
import { SayOpts, Stage } from './stage';

const RADIO: SayOpts = { at: null, fx: 'radio', direct: true };
export const cab = (s: Stage): SayOpts => ({ at: wheel(s).radio, fx: 'radio' });

export const cut: Chapter = {
  id: 'cut', title: 'The Cut', sub: 'December 19, 7:40 p.m. Highway 30 at Route 2, Nebraska',
  setup(s) {
    const g = s.g, d = wheel(s), C = d.country.cut;
    dress(s, { tod: 'blizzard', lamps: { living: 0.8, lamp: 1, hall: 0.6 } });
    extras(s).reset();
    d.stop(); d.place(C.truck.x, C.truck.z, C.yaw); d.mayEnter = 'Not until I know what broke.';
    const to = new THREE.Vector3().subVectors(C.cable, C.stand);
    g.player.place(C.stand.clone(), Math.atan2(-to.x, -to.z) + 0.5, -0.05);
  },
  beats: [
    {
      id: 'pole', label: 'The Cut',
      async run(s) {
        const g = s.g, d = wheel(s), C = d.country.cut;
        extras(s); d.mayEnter = 'Not until I know what broke.'; g.engine.torchOn = true; g.level.current = 'ext';
        g.ui.hud(true); s.free(); s.go(s.fade(0, 2.6));
        await s.wait(2.2);
        s.tag('radio', g.player.head.clone().add(new THREE.Vector3(0, -0.4, 0)), 1.6); void s.sfx('radio_click', undefined, 0.5, { direct: true });
        await s.say('j.cut.01', RADIO);
        s.task('Look at the broken cable', 'It is on the ground by the fallen pole. F is your flashlight.');
        await s.use('cable', 'Fiber cable', 'Look', C.cable, { r: 0.4, reach: 2.4 });
        s.task(null);
        await s.lookAt(C.cable, 0.7); s.free();
        await s.lines('e.cut.01', ['j.cut.02', RADIO], 'e.cut.02', ['j.cut.03', RADIO], ['e.cut.03', { gap: 0.6 }], ['j.cut.04', RADIO], 'e.cut.04', ['j.cut.05', RADIO], 'e.cut.05');
        d.mayEnter = true;
        s.task('Get in the truck', 'The driver\'s door', () => d.doorAt());
        await s.until(() => d.on);
        s.task(null);
        await s.wait(1);
      },
    },
    {
      id: 'drive', label: 'The Cut, Route 2',
      async run(s) {
        const g = s.g, d = wheel(s), R = d.country.road, r = cab(s), YARD = new THREE.Vector3(8.6, 0.8, 9.6);
        extras(s); g.ui.hud(true); lift(s); watchStuck(s);
        if (!d.on) await s.hold(d.enter(true));
        d.mayExit = 'Not out here. The exchange is in town.'; d.lights = true;
        s.task('Drive to Ardith', 'W to go, S to brake, A and D to steer', YARD);
        await s.until(() => d.s > 95);
        s.task('Drive to Ardith', 'Follow the road. Space is the handbrake.', YARD);
        await s.lines(['j.cut.06', r], 'e.cut.06', ['j.cut.07', r]);
        // the bridge is told in time to do something about it
        await s.until(() => d.s > R.bridge - 185);
        await s.say('j.cut.08', { ...r, gap: 0.2 });
        s.task('Slow down for the bridge', 'S to brake. Do it before the ice.', YARD);
        await s.say('e.cut.08');
        await s.until(() => d.s > R.bridge - 26);
        s.go(s.say('j.cut.09', r));
        await s.until(() => d.s > R.bridge + 20);
        await s.wait(3.2);
        s.task('Drive to Ardith', 'The brick building on the left, with the light on', YARD);
        await s.lines(['e.cut.09', { gap: 0.6 }], ['j.cut.10', r]);
        await s.until(() => Math.hypot(d.car.x - YARD.x, d.car.z - YARD.z) < 30);
        s.task('Park in front of the exchange', 'Then press E to get out', YARD);
        d.mayExit = 'Closer to the building.';
        await s.until(() => { const ok = Math.abs(d.car.x - 7) < 11 && d.car.z > 2 && d.car.z < 14.6; d.mayExit = ok ? true : 'Closer to the building.'; return !d.on; });
        s.task(null);
        await s.wait(0.6);
      },
    },
  ],
};

