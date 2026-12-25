import * as THREE from 'three';
import { AT, browse, Chapter, dress, hide, hum, lo, murmur, talk } from './common';
import { P, Stage } from './stage';
import { log } from './log';
import { Screens } from '../ui/screens';

const HIDDEN = hide('glasses', 'bowl', 'photo', 'flyer', 'phone', 'toner', 'sledge', 'jumper', 'heater', 'truck', 'cruiser', 'laptop', 'headset');
const tab = (s: Stage, title: string, body: string, foot = '', pr = -1) => s.g.screens.show('scr_tablet', Screens.sidenote(title, body, foot, pr), 512, 340, 1);

export const thursday: Chapter = {
  id: 'thursday', title: 'Thursday', sub: 'January 15, 2026. Fourteen months later.',
  setup(s) {
    dress(s, HIDDEN, { tod: 'dusk', lamps: { living: 0, lamp: 1, hall: 0 } });
    s.g.has = { glasses: false, torch: false }; s.g.setGlasses(false, true); s.g.glassesLocked = false;
    Object.assign(s.g.names, { lo: 'SPEAKER 2', da: 'SPEAKER 3', st: 'SPEAKER 4' });
    const m = s.g.level.marker('yard_start');
    s.g.player.place(m.pos, m.yaw);
    s.g.flags = { sync: 2 };
  },
  beats: [
    {
      id: 'parcel', label: 'Thursday, the parcel',
      async run(s) {
        const g = s.g;
        s.show('parcel', true); hum(s);
        g.doors.lock('door_back', 'Iced shut since New Year.');
        g.ui.hud(true);
        void g.amb.score('dusk', 0.4, 2);
        s.go(s.fade(0, 3));
        await s.wait(1);
        s.task('Go home', 'W A S D to walk, mouse to look. There is a parcel on the step.');
        const story = (async () => { await s.wait(1.2); await s.lines(['hn.1.01', { gap: 0.8 }], ['hn.1.02', { gap: 1 }], ['hn.1.03', { gap: 0.6 }]); })();
        s.go(story);
        await s.use('parcel', 'Parcel', 'Pick up', s.prop('parcel').node, { r: 0.4, reach: 2.4 });
        void s.sfx('cardboard', undefined, 0.6);
        s.show('parcel', false);
        await s.hold(story.catch(() => {}));
        s.task('Take it inside', 'Click or press E to open the front door', P(5.6, 1.6, 1.2));
        await s.say('hn.1.04');
        await s.zone('living');
        await s.wait(0.35);
        // home: the tubes take a second to agree with the switch
        s.go((async () => { const L = P(6.95, 0.6, 1.2); void s.sfx('switch', L, 0.6); for (const [w, t] of [[0.5, 0.07], [0.05, 0.22], [0.8, 0.09], [0.2, 0.16], [1, 0]]) { g.world.lamp('living', w); await s.wait(t); } })());
        s.go(s.until(() => s.near(P(5.6, 3), 1.5)).then(() => s.say('hn.1.05')));
        s.task('Put the parcel on the kitchen table');
        await s.use('put', 'Kitchen table', 'Put the parcel down', AT.table, { r: 0.5 });
        s.task(null);
        s.put('parcel', P(3.36, 2.46, 0.79), 25);
        void s.sfx('cardboard', AT.table, 0.6);
        g.flags.parcel = true;
        await s.wait(0.8);
      },
    },
    {
      id: 'setup', label: 'Thursday, unboxing',
      async run(s) {
        const g = s.g, u = g.engine.post.u;
        hum(s); browse(s, 'thu'); g.world.lamp('living', 1);
        g.ui.hud(true);
        if ((u.uFade.value as number) > 0) s.go(s.fade(0, 0.8));
        await s.wait(0.4);
        s.task('Open the parcel', 'Hold the mouse button or E');
        await s.use('open', 'Parcel', 'Open', s.prop('parcel').node, { r: 0.3, hold: 1.1, onHold: () => {} });
        void s.sfx('tear', AT.table, 0.7);
        s.show('parcel', false); s.put('glasses', P(3.3, 2.32, 0.81), 20);
        tab(s, 'Hello, Holly.', 'Your Sidenote glasses are ready to pair with your base station.', 'Base station online since Dec 9');
        s.task('Put the glasses on', 'They are on the kitchen table');
        const h1 = (async () => { await s.until(() => s.facing(AT.hub, 0.2) && s.near(AT.hub, 3)); await s.say('hn.1.06'); g.flags.hubSaid = true; })();
        s.go(h1);
        await s.use('wear', 'Captioning glasses', 'Put them on', s.prop('glasses').node, { r: 0.16 });
        s.show('glasses', false); s.task(null);
        g.has.glasses = true; g.glassesLocked = true;
        await s.lids(1, 0.25); g.setGlasses(true); await s.lids(0, 0.5);
        await s.wait(0.7);
        const T = s.prop('tablet').node;
        s.tag('soft chime', T); void s.sfx('chime', T, 0.5);
        await s.wait(1);
        await s.say('sn.1.01', { at: T });
        tab(s, 'Updating your glasses', 'This takes a minute. Why not make a hot drink?', 'History from base station: 2% synced', 0.3);
        s.task('Put the kettle on', 'On the kitchen counter');
        if (!g.flags.hubSaid) s.go(s.wait(1.5).then(() => (g.flags.hubSaid ? undefined : s.say('hn.1.06'))));
        await s.use('kettle', 'Kettle', 'Switch on', s.prop('kettle').node, { r: 0.24, offset: new THREE.Vector3(0, 0.1, 0) });
        s.task(null);
        void s.sfx('switch', AT.kettle, 0.6); s.tag('click', AT.kettle, 1.4);
        g.amb.point('kettle', 'loop/kettle_low', AT.kettle, 0.3);
        await s.wait(1.2);
        tab(s, 'Find your voice', 'Read this out loud:', 'The north wind and the sun...', 0.7);
        s.task('Go back to the tablet', 'On the kitchen table', T);
        await s.until(() => s.near(P(3.02, 2.62), 1.35));
        await s.say('sn.1.02', { at: T });
        s.task('Read the sentence out loud', 'It is on the tablet');
        await s.use('read', 'Sidenote tablet', 'Read the sentence', T, { r: 0.24, reach: 2.2 });
        s.task(null);
        await s.say('h.1.01', { who: 'SPEAKER 1' });
        await s.say('sn.1.03', { at: T });
        tab(s, 'Sounds have a place', 'Follow the arrow.', '', 1);
        g.amb.stopPoint('kettle', 0.3); g.amb.point('kettle', 'loop/kettle_boil', AT.kettle, 0.6);
        const boil = s.every(() => s.tag('kettle boiling', AT.kettle, 0.6, 'kettle'));
        await s.say('sn.1.04', { at: T });
        s.task('Follow the arrow', 'Turn toward the caption until you see what is making the sound', AT.kettle);
        // the machine heard something else just then, and says so
        s.go(s.wait(1.2).then(() => s.tag('+1 sound hidden by louder noise', P(1.2, 3.4, 1.0), 2.6)));
        await s.until(() => s.facing(AT.kettle, 0.3));
        await s.say('h.1.02');
        await s.say('hn.1.07');
        s.task('Turn the kettle off');
        await s.use('koff', 'Kettle', 'Switch off', s.prop('kettle').node, { r: 0.24, offset: new THREE.Vector3(0, 0.1, 0) });
        boil(); g.amb.stopPoint('kettle', 1.2); void s.sfx('switch', AT.kettle, 0.6);
        s.tag('click', AT.kettle, 1.2);
        s.task(null);
        s.g.screens.show('scr_tablet', Screens.lock, 512, 340, 5);
        await s.wait(4);
      },
    },
    {
      id: 'steph', label: 'Thursday, a call from Lincoln',
      async run(s) {
        const g = s.g;
        s.show('laptop', true); hum(s); browse(s, 'thu');
        g.world.setTime('evening'); g.world.lamp('living', 1);
        g.ui.hud(true); if ((g.engine.post.u.uFade.value as number) > 0) s.go(s.fade(0, 0.8));
        const L = s.prop('laptop').node, SCR = P(3.4, 2.5, 1.03);
        const steph = await s.hold(g.screens.startCall());
        steph.feel({ smile: 0.4 });
        g.amb.point('vc', 'loop/videocall', L, 0.5);
        const r = s.every(() => s.tag('video call ringing', SCR, 0.6, 'vc'));
        s.task('Answer Steph', 'The laptop on the kitchen table');
        await s.use('vc', 'Steph is calling', 'Sit down and answer', L, { r: 0.35, reach: 2.4 });
        r(); g.amb.stopPoint('vc', 0.1); s.task(null);
        await s.sit(AT.seat, 0, { range: 1.6 });
        const st = { actor: steph, at: SCR, fx: 'phone' as const };
        steph.feel({ smile: 1, squint: 0.5, up: 0.3 });
        await s.say('st.1.01', st);
        const n = await s.choose('Name Speaker 4: Steph', 'Name Speaker 4: Little sister');
        g.names.st = n ? 'Little sister' : 'Steph'; g.caps.relabel('SPEAKER 4', g.names.st);
        await s.say('h.1.03');
        steph.setPose('mouth', 0.5); await s.wait(0.5);
        await s.say('st.1.02', { ...st, muffle: 0.5 });
        steph.setPose('call', 0.5);
        await s.say('h.1.04', { gap: 0.6 });
        steph.feel({ smile: 1, up: 0.8, worry: 0.6 });
        await s.say('st.1.03', { ...st, gap: 0.9 });
        steph.feel({ smile: 0.2, worry: 0.3 });
        await s.say('st.1.04', st);
        const c = await s.choose('"I am home."', '"When it thaws."');
        g.flags.home = c === 0;
        await s.say(c ? 'h.1.05b' : 'h.1.05a');
        steph.feel({ up: 0.6 });
        await s.say('st.1.05', { ...st, gap: 0.8 });
        steph.feel({ worry: 0.9 });
        await s.say('st.1.06', st);
        // something in the room has started talking, under what the glasses can read
        s.go(murmur(s, 'lo.a.02', AT.wall, 0.32));
        s.go(s.wait(0.8).then(() => s.tag('voice, too quiet to read', AT.wall, 2.2)));
        await s.say('h.1.06', { gap: 1.2 });
        steph.feel({ squint: 0.5 });
        await s.lines(['st.1.07', st], 'h.1.07', ['st.1.08', st]);
        await s.say('h.1.08', { gap: 1.4 });
        steph.feel({ smile: 0.6 });
        await s.say('st.1.09', st);
        void s.sfx('hangup', L, 0.4);
        g.screens.endCall();
        await s.wait(1.2);
        await s.stand(P(3.4, 1.3));
        await s.wait(2.5);
      },
    },
    {
      id: 'dale', label: 'Thursday, the other heater',
      async run(s) {
        const g = s.g, dale = await s.actor('dale');
        hum(s); g.ui.hud(true);
        if ((g.engine.post.u.uFade.value as number) > 0) s.go(s.fade(0, 0.8));
        s.show('truck', true); g.world.lamp('head', 1);
        s.block('truck', true, P(9.5, -11.6), P(11.7, -5.8, 2));
        void s.sfx('truck_arrive', P(8, -7, 1), 0.8); s.tag('truck engine', P(8, -7, 1), 3);
        await s.wait(3.4);
        g.world.lamp('head', 0); s.tag('truck door', P(9, -7, 1), 1.6); void s.sfx('truck_door', P(9, -7, 1), 0.8);
        await s.wait(2.6);
        dale.place(P(6.3, -1.0, 0.0), 180 * (Math.PI / 180)); dale.root.rotation.y = Math.PI; dale.setPose('heater', 0); dale.feel({ smile: 0.3 });
        const hs = s.prop('heater').node; carry(s, dale, hs);
        const knock = s.every((() => { let t = 0; return (dt: number) => { t -= dt; if (t <= 0) { t = 4.2; void s.sfx('knock', AT.front, 0.9); s.tag('knocking', AT.front, 2.2); } }; })());
        s.task('Answer the door', 'The front door', AT.front);
        await s.until(() => g.doors.all.get('door_front')!.isOpen);
        knock(); s.task(null);
        g.use.items.get('door_front')!.enabled = false;
        await talk(s, dale, { dist: 1.6 });
        await s.say('da.1.01', { actor: dale });
        await s.say('h.1.09');
        const n = await s.choose('Name Speaker 3: Dale', 'Name Speaker 3: Landlord of the heaters');
        g.names.da = 'Dale'; void n;
        dale.feel({ worry: 0.4 });
        await s.say('da.1.02', { actor: dale, gap: 0.9 });
        dale.feel({});
        await s.move(P(4.9, 1.0), null, null, 0.9);
        s.free();
        s.task('Hear Dale out', 'He brought you a heater', null);
        await s.hold(dale.walk([P(6.25, 0.3), P(6.2, 1.2), P(5.2, 1.9), P(5.0, 3.5), P(3.5, 4.25)], 1.05));
        dale.setPose('stand', 0.5); drop(s, hs, P(2.75, 4.0)); void s.sfx('thud_soft', P(2.75, 4, 0.2), 0.7); s.tag('heater set down', P(2.75, 4, 0.5));
        g.doors.set('door_front', false); g.use.items.get('door_front')!.enabled = true;
        g.amb.point('heater', 'loop/heater', hs, 0.35);
        dale.look = g.player.cam; dale.face2(g.player.pos.clone());
        await s.say('da.1.03', { actor: dale, gap: 0.8 });
        dale.face2(P(6.9, 3)); dale.look = P(6.9, 3, 1.3);
        await s.say('da.1.04', { actor: dale });
        dale.look = g.player.cam;
        const c = await s.choose('"I\'m keeping it."', '"What\'s your hurry?"');
        await s.say(c ? 'h.1.10b' : 'h.1.10a'); await s.say(c ? 'da.1.05b' : 'da.1.05a', { actor: dale });
        g.flags.pressed = c === 1;
        dale.look = null;
        s.task('Wait for Dale', 'He is checking the breakers in the hall', null);
        g.doors.set('door_living', true);
        g.world.lamp('hall', 1);
        // he goes to look at the breakers and forgets that she has a new pair of eyes
        s.go((async () => { await s.wait(1.5); s.tag('footsteps', dale.root, 2.2, 'dsteps'); })());
        await s.hold(dale.walk([P(4.6, 4.05), P(6.05, 4.3), P(5.95, 5.9), P(6.2, 6.7), P(6.95, 7.12)], 1.0));
        dale.face2(P(6.95, 8)); await s.wait(1.1); dale.setPose('reach', 0.7); void s.sfx('panel', AT.panel, 0.7); s.tag('metal panel', AT.panel, 1.6);
        await s.wait(1.4);
        await s.say('da.1.06', { actor: dale, muffle: s.g.level.current === 'hall' ? 0 : 0.35, gap: 1.6 });
        dale.setPose('stand', 0.6); await s.wait(0.6);
        await s.hold(dale.walk([P(6.2, 6.75), P(5.95, 5.8), P(6.0, 4.3), P(5.6, 1.7), P(6.2, 0.75)], 1.05));
        dale.look = g.player.cam; dale.face2(g.player.pos.clone()); await s.wait(0.6);
        dale.feel({ smile: 0.35 });
        s.task(null);
        await s.say('da.1.07', { actor: dale });
        dale.look = null; g.doors.set('door_front', true);
        await s.hold(dale.walk([P(6.25, 0.2), P(6.25, -1.3), P(7.4, -3.6)], 1.15));
        s.go(s.say('da.1.08', { actor: dale, gap: 0.6 }));
        await s.hold(dale.walk([P(8.7, -6.6)], 1.15));
        g.doors.set('door_front', false);
        dale.root.visible = false;
        void s.sfx('truck_leave', P(9, -8, 1), 0.8); g.world.lamp('head', 1); s.tag('truck engine', P(9, -8, 1), 2.6);
        s.go(s.wait(3).then(() => { g.world.lamp('head', 0); s.show('truck', false); s.block('truck', false); }));
        await s.say('hn.1.08', { gap: 1 });
        await s.wait(2.2);
      },
    },
    {
      id: 'evening', label: 'Thursday, evening',
      async run(s) {
        const g = s.g;
        hum(s, { heater: true }); browse(s, 'thu'); g.ui.hud(true);
        if ((g.engine.post.u.uFade.value as number) > 0) s.go(s.fade(0, 0.8));
        g.world.setTime('night'); g.world.lamps({ living: 1, lamp: 1, hall: 1, bath: 1, bed: 1, head: 0 }); s.show('truck', false);
        s.task('Wash the dishes', 'The kitchen sink');
        await s.use('wash', 'Sink', 'Run the water', AT.sink, { r: 0.35 });
        s.task(null);
        g.amb.point('water', 'loop/water', AT.sink, 0.45); s.tag('water running', AT.sink, 3);
        await s.move(P(1.0, 2.72), 90, -0.42, 0.8); 
        await s.wait(4.2);
        g.amb.stopPoint('water', 0.25); s.tag('tap squeaks', AT.sink, 1.3); void s.sfx('valve', AT.sink, 0.3);
        await s.wait(2.4);
        await s.say('lo.1.01', { ...lo, gap: 1.6 });
        s.free();
        await s.wait(2);
        await s.say('hn.1.09');
        await s.wait(1.5);
        s.task('Brush your teeth', 'The bathroom, at the far end of the hall');
        s.go((async () => { await s.until(() => s.near(P(10.9, 9.3), 2.2)); s.tag('water dripping', AT.bathTap, 2.4, 'drip'); g.amb.point('drip', 'loop/drip', AT.bathTap, 0.5); })());
        await s.use('teeth', 'Basin', 'Brush your teeth', AT.bathTap, { r: 0.4 });
        s.task(null);
        await s.move(P(10.6, 9.55), 0, -0.3, 0.7);
        void s.sfx('brush', AT.bathTap, 0.4); s.tag('brushing', AT.bathTap, 2.4);
        await s.wait(3.2);
        void s.sfx('valve', AT.bathTap, 0.3);
        await s.say('lo.1.02', { at: P(9.5, 9.6, 1.4), muffle: 0.75, gain: 1.0, gap: 1.8 });
        g.amb.stopPoint('drip');
        s.free();
        const spots: [string, string, THREE.Vector3, string][] = [['c1', 'Shower curtain', P(11.95, 8.8, 1.3), 'Nobody.'], ['c2', 'Closet', P(8.85, 4.1, 0.9), 'Coats. One suitcase.'], ['c3', 'Under the bed', P(11.4, 2.4, 0.3), 'Dust, and one sock.'], ['c4', 'Back door', P(0.2, 6.95, 1.1), 'Still iced to its frame. Nobody came through that.']];
        let seen = 0;
        const left = new Map(spots.map(([id, , at]) => [id, at]));
        const search = () => s.task('Find out who said that', ['Shower curtain, bedroom closet, under the bed, back door', 'Two more places to check', 'One more place to check'][seen], [...left.values()]);
        search();
        const back = g.use.items.get('door_back'); if (back) back.enabled = false; // the check below stands in for its handle
        for (const [id, n, at, t] of spots) s.look(id, n, at, () => { g.use.remove(id); left.delete(id); if (++seen < 3) search(); else s.task(null); s.think(t); }, 'Check', 0.35);
        await s.until(() => seen >= 3);
        for (const [id] of spots) g.use.remove(id);
        if (back) back.enabled = true;
        await s.wait(1.4);
        await s.say('hn.1.14');
        s.task('Go to bed', 'The bedroom, off the hall');
        await s.use('bed', 'Bed', 'Lie down', P(11.6, 2.6, 0.75), { r: 0.6 });
        s.task(null);
        await s.move(P(11.9, 2.6, 0), 90, 0.02, 1.8, 0.98);
        g.player.canLook = true; g.player.lookLimit = [Math.PI / 2, 0.75, -0.4, 0.5];
        await s.wait(1);
        void s.sfx('switch', P(12.2, 3.6, 0.8), 0.5); s.tag('click', P(12.2, 3.6, 0.8), 1.2);
        g.world.lamps({ living: 0, lamp: 0, hall: 0, bath: 0, bed: 0 }); g.amb.stopPoint('tube'); g.expBias = 1.5;
        await s.wait(6.5);
        g.flags.quietCaps = true;
        await s.say('lo.1.03', { at: AT.bedWall, muffle: 0.6, gain: 1.0, gap: 3.6 });
        await s.fade(1, 0.05);
        await s.wait(2.2);
        g.expBias = 1; g.flags.quietCaps = false;
      },
    },
    {
      id: 'log', label: 'Thursday, 11:40 p.m.',
      async run(s) {
        const g = s.g;
        g.world.setTime('night'); g.world.lamps({ bed: 1, living: 0, lamp: 0, hall: 0, bath: 0, head: 0 });
        s.put('tablet', P(12.12, 3.4, 0.6), 100);
        s.g.screens.show('scr_tablet', Screens.sidenote('Speaker 2', 'Heard 211 times. First heard December 9.', 'Name this speaker'), 512, 340, 5);
        g.player.place(P(11.3, 3.42), -60 * (Math.PI / 180), -0.35); s.free(); g.ui.hud(true); g.player.canMove = true;
        s.go(s.fade(0, 1.2));
        await s.wait(1.6);
        s.think('Say it again. Go on. I was looking right at you.');
        s.task('Look at the tablet', 'On the nightstand');
        await s.use('tab', 'Sidenote tablet', 'Read the history', s.prop('tablet').node, { r: 0.24 });
        s.task(null);
        void g.amb.score('read', 0.35, 10);
        await s.hold(g.ui.log(log('1209', '1213'), { count: 211, first: 'Dec 9', sync: 9, syncText: '9% of history synced. The base station is slow over old wiring. Back later with more.', need: true }));
        g.flags.sync = 9;
        await s.wait(1.2);
        s.think('December ninth. I bought the glasses for Christmas. He was here before the tree was.');
        await s.wait(3.4);
        s.task('Get out. Take the car keys.', 'On the hook by the front door');
        g.world.lamp('street', 1);
        await s.use('keys', 'Car keys', 'Take', P(6.93, 1.1, 1.66), { r: 0.22 });
        void s.sfx('keys_jingle', undefined, 0.5); s.tag('keys', P(6.9, 1.1, 1.5), 1);
        s.task('Get to the car', 'Outside, to the left of the front door, under its cover');
        await s.use('car', 'Your car, under its cover', 'Stop', P(13.0, -5.4, 0.7), { r: 1.1, reach: 2.6 });
        s.task(null);
        await s.move(null, -45, -0.12, 1.2);
        await s.say('hn.1.10', { gap: 0.9 });
        await s.lookAt(P(6.3, 0, 2.2), 2.4);
        await s.lines(['hn.1.11', { gap: 1 }], ['hn.1.12', { gap: 1 }]);
        s.free();
        s.go(s.say('hn.1.13'));
        s.task('Go back in', 'Through the front door', P(5.6, 1.6, 1.2));
        await s.zone('living');
        await s.wait(0.5);
        g.doors.set('door_front', false);
        s.task(null);
        g.flags.quietCaps = true;
        await s.wait(2.6);
        await s.say('lo.1.04', { ...lo, gap: 2.4 });
        g.flags.quietCaps = false;
        await s.fade(1, 1.4);
      },
    },
  ],
};
/** Hang a prop from someone's hand; `drop` puts it down again. */
export function carry(s: Stage, a: { hand: (h: 'L' | 'R') => THREE.Object3D }, n: THREE.Object3D, drop = 0.86) {
  const v = new THREE.Vector3(), f = s.every(() => { a.hand('R').getWorldPosition(v); n.position.set(v.x, v.y - drop, v.z); });
  n.visible = true; n.userData.stop = f;
}
export function drop(s: Stage, n: THREE.Object3D, at: THREE.Vector3) {
  (n.userData.stop as (() => void) | undefined)?.(); n.position.copy(at); s.g.level.relight(s.prop(n.name));
}
