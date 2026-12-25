import * as THREE from 'three';
import { AT, browse, Chapter, dress, hide, hum, lo, talk } from './common';
import { P, SayOpts } from './stage';
import * as docs from './docs';
import { carry, drop } from './thursday';

const HIDDEN = hide('glasses', 'bowl', 'flyer', 'parcel', 'laptop', 'toner', 'headset', 'cruiser', 'sledge');
const D = Math.PI / 180;
const FRONT = { at: P(9.1, 13.4, 1.7), muffle: 0.35, gain: 0.8, fx: 'pa' as const }; // a speaker ahead of her
const BACK = { at: P(5.0, 8.1, 2.5), muffle: 0.35, gain: 0.8, fx: 'pa' as const };

export const saturday: Chapter = {
  id: 'saturday', title: 'Saturday', sub: 'January 17. Ice storm warning.',
  setup(s) {
    const g = s.g;
    dress(s, HIDDEN, { tod: 'storm', lamps: { living: 1, hall: 1 } });
    g.has = { glasses: true, torch: false }; g.setGlasses(true, true); g.glassesLocked = false;
    Object.assign(g.names, { lo: 'SPEAKER 2', da: 'Dale', ib: 'Marcus' });
    g.flags = { ...g.flags, sync: 60 };
    s.put('photo', P(3.1, 2.45, 0.792), -12);
    g.player.place(P(3.6, 1.2), 30 * D);
  },
  beats: [
    {
      id: 'wall', label: 'Saturday, the wall',
      async run(s) {
        const g = s.g, dale = await s.actor('dale'), a: SayOpts = { actor: dale };
        hum(s, { heater: true }); browse(s, 'sat'); g.ui.hud(true); g.doors.lock('door_back', 'Iced shut since New Year.');
        s.show('truck', true); s.block('truck', true, P(9.5, -11.6), P(11.7, -5.8, 2));
        s.go(s.fade(0, 2)); await s.wait(3);
        dale.place(P(6.3, -1.0), 0); dale.root.rotation.y = Math.PI; dale.setPose('sledge', 0); dale.feel({ worry: 0.7, down: 0.3 });
        const sl = s.prop('sledge').node; sl.rotation.set(0, 0, 0); carry(s, dale, sl, 0.78);
        const k = s.every((() => { let t = 0; return (dt: number) => { if ((t -= dt) <= 0) { t = 3.6; void s.sfx('knock', AT.front, 1); s.tag('knocking, hard', AT.front, 2.2); } }; })());
        s.task('Answer the door', 'The front door', AT.front);
        await s.until(() => g.doors.all.get('door_front')!.isOpen);
        k(); s.task(null); g.use.items.get('door_front')!.enabled = false;
        await talk(s, dale, { dist: 1.7 });
        await s.move(P(5.3, 1.35), null, null, 0.9);
        dale.look = g.player.cam;
        await s.hold(dale.walk([P(6.25, 0.3), P(6.3, 1.15)], 1.0));
        g.doors.set('door_front', false);
        dale.face2(g.player.pos.clone()); 
        await talk(s, dale, { dist: 1.3 });
        await s.say('da.3.01', a);
        dale.look = P(6.95, 3, 1.4); await s.wait(0.6); dale.look = g.player.cam;
        await s.say('da.3.02', a);
        const c = await s.choose('"Why that wall?"', '"Tell me about Denise."');
        if (c === 0) { await s.say('h.3.02a'); dale.feel({ worry: 1, sad: 0.4 }); await s.say('da.3.03', { ...a, gap: 1 }); }
        else { await s.say('h.3.02b'); dale.feel({ down: 1, press: 0.6 }); await s.lines(['da.3.04', { ...a, gap: 0.7 }]); dale.feel({ worry: 1, sad: 0.6 }); await s.say('da.3.05', { ...a, gap: 1 }); }
        g.flags.askedDenise = c === 1;
        await s.say('h.3.01', { gap: 0.8 });
        dale.feel({ sad: 0.8, worry: 0.6 });
        await s.say('da.3.06', { ...a, gap: 0.9 });
        dale.look = null;
        s.free();
        s.task('See Dale out', '', null);
        await s.hold(dale.walk([P(6.55, 0.95)], 0.8));
        drop(s, sl, P(6.86, 0.62, 0)); sl.quaternion.copy(s.prop('sledge').homeQ); sl.position.copy(s.prop('sledge').home);
        void s.sfx('thud', P(6.9, 0.3, 0.2), 0.8); s.tag('something heavy set down', P(6.9, 0.3, 0.6), 2.4);
        dale.setPose('stand', 0.6); dale.look = g.player.cam;
        await s.say('da.3.08', a);
        dale.look = null; g.doors.set('door_front', true);
        await s.hold(dale.walk([P(6.25, 0.5), P(6.25, -1.4)], 1));
        dale.setPose('hat', 1); dale.face2(P(6.3, -9));
        await s.wait(0.9);
        s.task(null);
        await s.say('da.3.07', { ...a, gap: 1.4 });
        s.go(dale.walk([P(7.4, -3.6), P(8.7, -6.6)], 1.05));
        await s.wait(3.4);
        g.doors.set('door_front', false);
        await s.wait(2.4);
        dale.root.visible = false; void s.sfx('truck_leave', P(9, -8, 1), 0.7); s.tag('truck engine', P(9, -8, 1), 2.4);
        await s.wait(1.6);
        await s.fade(1, 1.4);
        s.show('truck', false); s.block('truck', false);
      },
    },
    {
      id: 'dark', label: 'Saturday, the line goes down',
      async run(s) {
        const g = s.g;
        g.world.setTime('icenight'); g.amb.storm = 1.9;
        g.world.lamps({ living: 1, lamp: 1, hall: 1, sw: 0, bed: 0, hub: 1, pilot: 1 }); g.world.unsteady('living', 1, 'dying');
        s.show('truck', false); s.show('sledge', true); s.show('genkey', true);
        hum(s, { heater: true, tubes: false }); browse(s, 'sat');
        g.player.place(P(4.9, 3.1), 70 * D); s.free(); g.ui.hud(true); g.doors.lock('door_front', 'Half an inch of ice. It moves, and then it doesn\'t.');
        s.go(s.fade(0, 2.4));
        s.go(s.say('hn.3.01', { gap: 0.4 }));
        s.task('Find the flashlight', 'On the kitchen counter, by the sink');
        const cracks = s.every((() => { let t = 5; return (dt: number) => { if ((t -= dt) <= 0) { t = 9 + Math.random() * 9; const p = P(-8 + Math.random() * 20, -12, 4); void s.sfx('ice_crack', p, 0.9); s.tag('branch breaking', p, 2); } }; })());
        await s.use('torch', 'Flashlight', 'Take', P(0.32, 3.35, 0.95), { r: 0.26, reach: 2.1 });
        g.has.torch = true; void s.sfx('torch', undefined, 0.5);
        s.task(null);
        await s.wait(2.2);
        // the feeder goes
        void s.sfx('power_down', P(5, 3, 2.5), 0.9); g.amb.stopPoints();
        g.world.lamps({ lamp: 0, pilot: 0, hub: 0, town: 0 }); g.world.dark();
        s.tag('everything stops', P(3, 3, 2.4), 2.4);
        await s.wait(3.2);
        await s.say('lo.3.01', { ...lo, gap: 1 });
        s.task('Turn on the flashlight', 'Press F', null);
        await s.until(() => g.engine.torchOn);
        s.task(null);
        await s.wait(1.4);
        await s.say('lo.3.02', { at: AT.hallWall, muffle: 0.6, gain: 1, gap: 0.8 });
        s.go((async () => { await s.zone('switch'); await s.wait(1.4); s.tag('footsteps, very slow', P(4.6, 13.6, 0.2), 2.6); await s.wait(3.5); await s.say('hn.3.05'); })());
        // ---- the generator wants patience
        const V = s.prop('fuelvalve').node, K = s.prop('genkey').node, C = s.prop('choke').node, G = P(11.35, 11.0, 0.6);
        let fuel = -1, choke = false, t = 0, step = '';
        // the goal line follows the machine, so nobody has to remember what he said
        const next = (sub: string, at: THREE.Object3D | null) => { if (step !== sub) s.task('Start the generator', (step = sub), at); };
        const steps = s.every((dt) => {
          t += dt;
          if (fuel < 0) next('Power room, off the switch room. Open the fuel valve first.', V);
          else if (!choke) next('Now hold to pull out the choke', C);
          else if (t - fuel < 4) next('Let the fuel run a few seconds before the key', null);
          else next('Now hold the key', K);
        });
        const done = s.hold(new Promise<void>((ok) => {
          g.use.add({ id: 'g1', label: 'Fuel valve', verb: 'Open', at: V, r: 0.13, use: () => { g.use.remove('g1'); fuel = t; V.rotation.z = Math.PI / 2; void s.sfx('valve', G, 0.6); s.tag('fuel trickling', G, 3); } });
          g.use.add({ id: 'g2', label: 'Choke', verb: 'Pull out', at: C, r: 0.12, hold: 0.9, use: () => { g.use.remove('g2'); choke = true; C.position.z += 0.03; void s.sfx('clip', G, 0.6); s.tag('click', G, 1.2); } });
          g.use.add({ id: 'g3', label: 'Key', verb: 'Turn', at: K, r: 0.12, hold: 1.5, onHold: (k) => { if (k < 0.05) void s.sfx('crank', G, 0.7); }, use: () => {
            if (fuel < 0) { s.tag('dry click', G, 1.6); s.think('Fuel first.'); }
            else if (!choke) { s.tag('coughs, dies', G, 2); s.think('Then the choke.'); }
            else if (t - fuel < 4) { s.tag('coughs, floods', G, 2.4); fuel = t; s.think("Don't rush her."); }
            else { g.use.remove('g3'); ok(); }
          } });
        }));
        await done;
        steps(); s.task(null);
        void s.sfx('gen_start', G, 0.9); await s.wait(1.6);
        g.amb.point('gen', 'loop/generator', G, 0.7, 1.4); s.tag('generator running', G, 3.4);
        g.world.dark(); g.world.lamps({ pw: 1, hall: 0.55, hub: 1, pilot: 1, lamp: 0.7 }); g.world.unsteady('sw', 0.35, 'dying'); g.world.unsteady('pw', 1, 'bulb');
        await s.wait(2.4);
        await s.say('lo.3.08', { ...FRONT, gap: 1.2 });
        cracks();
      },
    },
    {
      id: 'purse', label: 'Saturday, third bay',
      async run(s) {
        const g = s.g, GEN = P(11.35, 11.0, 0.6);
        browse(s, 'sat'); g.ui.hud(true); g.amb.storm = 1.9;
        if ((g.engine.post.u.uFade.value as number) > 0) s.go(s.fade(0, 0.8));
        g.amb.point('gen', 'loop/generator', GEN, 0.7, 1.4);
        s.task('Go back into the switch room', 'Through the power room door', P(6.4, 11.4, 1.2));
        await s.until(() => g.level.current === 'switch' && !s.near(P(11, 12), 1.4));
        s.task(null);
        await s.wait(0.6);
        await s.say('lo.3.03', { ...FRONT, gap: 0.6 });
        await s.say('lo.3.04', { ...BACK, gap: 0.6 });
        const plate = s.prop('plate3').node, scr = [[-0.26, 0.12], [0.26, 0.12], [0.26, -0.12], [-0.26, -0.12]];
        let n = 0;
        const plan = () => s.task('Look behind the blank plate', n ? `${4 - n} ${n === 3 ? 'screw' : 'screws'} left` : 'Third bay from the door. Hold on each of its four screws.');
        plan();
        await s.hold(new Promise<void>((ok) => scr.forEach(([x, y], i) => g.use.add({ id: 'scr' + i, label: 'Brass screw', verb: 'Undo', at: plate, offset: new THREE.Vector3(x, y, 0.02), r: 0.08, reach: 1.7, hold: 1.0, onHold: (k) => { if (k < 0.04) void s.sfx('screw', plate, 0.5); }, use: () => { g.use.remove('scr' + i); void s.sfx('screw_drop', plate, 0.5); if (++n === 4) ok(); else plan(); } }))));
        s.task(null);
        const home = plate.position.clone();
        await s.tween(0.7, (k) => { plate.position.set(home.x + 0.05 * k, home.y - 0.95 * k * k, home.z + 0.14 * k); plate.rotation.x = -0.25 * k; });
        void s.sfx('plate_drop', plate, 0.8); s.tag('steel plate', plate, 1.6);
        await s.wait(0.8);
        s.task('Take out what is in there');
        await s.use('purse', 'Red purse', 'Take it out', s.prop('purse').node, { r: 0.2, offset: new THREE.Vector3(0, 0.1, 0) });
        s.show('purse', false); void s.sfx('leather', undefined, 0.5);
        s.task(null);
        await s.read(docs.license());
        await s.read(docs.receipt, 'mono');
        await s.lines(['hn.3.02', { gap: 1 }], ['hn.3.06', { gap: 1 }]);
        g.flags.purse = true;
        void s.sfx('buzz', undefined, 0.5);
        s.task('One bar of signal', 'Marcus is on the other end of it', null);
        s.g.input.enabled = true;
        await s.wait(1.6);
        const told = g.flags.told;
        const i = await s.hold(g.ui.phone('Marcus Ibarra', '1 bar. Delivering may take a while.', [
          { text: told ? 'Slept in the truck outside yours till 2. Nothing moved.' : 'Roads are closing at 6. You good out there?' }, { me: true, text: told ? 'I know. I saw your dome light.' : 'Power went. Generator is on.' }, { text: 'Stay put. Call if you need me. Or, you know. Text.' },
        ], ["I found Denise's purse. It was hidden. Dale's receipt is in it.", '(Put the phone away. Be sure first.)']));
        g.flags.accused = i === 0;
        s.task(null);
        if (i === 0) {
          void s.sfx('sent', undefined, 0.4);
          await s.say('hn.3.03a', { gap: 1.2 });
          await s.say('lo.3.05', { ...FRONT, gap: 1 });
        } else {
          await s.say('hn.3.03b', { gap: 1.2 });
          await s.say('lo.3.06', { ...FRONT, gap: 1 });
        }
        s.task('Go back to the front room', 'Across the hall', P(5.6, 3.4, 1.2));
        await s.zone('hall', 'living');
        await s.wait(2);
        await s.say('lo.3.07', { at: AT.hallWall, muffle: 0.55, gain: 1, gap: 1.6 });
        s.task(null);
        await s.say('hn.3.04', { gap: 1.4 });
        await s.fade(1, 1.6);
      },
    },
  ],
};
