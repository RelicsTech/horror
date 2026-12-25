import * as THREE from 'three';
import { AT, browse, Chapter, dress, hide, hum, lo, talk, pool } from './common';
import { P, SayOpts, Stage } from './stage';
import { log } from './log';
import * as docs from './docs';
import { Screens } from '../ui/screens';
import type { Sound } from '../audio/engine';

const HIDDEN = hide('glasses', 'bowl', 'photo', 'flyer', 'parcel', 'laptop', 'truck', 'sledge', 'headset', 'toner');
const D = Math.PI / 180;
/** the middle of the wall of wires */
const FRAME = P(0.62, 12.6, 1.5);

/**
 * He talks, she must not react. Lines are delivered in order; if she glances toward the voice the sentence
 * breaks off, he says her name, and there is a moment to go back to doing nothing.
 */
export async function listen(s: Stage, ids: string[], o: SayOpts, gap = 1.5) {
  const c = s.g.composure;
  for (const id of ids) {
    let snd: Sound | null = null, broke = false;
    c.onWarn = () => { broke = true; snd?.stop(0.08); s.g.caps.clear(); };
    c.speaking = true;
    await Promise.race([s.say(id, { ...o, onSound: (x) => (snd = x) }), s.until(() => broke)]);
    c.onWarn = () => {};
    if (broke) {
      c.speaking = false;
      await s.wait(0.5);
      c.speaking = true;
      await s.say('lo.f.01', { ...o, gap: 1.2 });
      c.speaking = false;
      await s.wait(1.4);
      c.speaking = true;
      await s.say(id, o);
    }
    c.speaking = false;
    await s.wait(gap);
  }
}

export const friday: Chapter = {
  id: 'friday', title: 'Friday', sub: 'January 16',
  setup(s) {
    const g = s.g;
    dress(s, HIDDEN, { tod: 'morning', lamps: {} });
    g.has = { glasses: true, torch: false }; g.setGlasses(true, true); g.glassesLocked = false;
    Object.assign(g.names, { lo: 'SPEAKER 2', da: 'Dale', st: g.names.st === 'SPEAKER 4' ? 'Steph' : g.names.st, ib: 'SPEAKER 5' });
    g.flags = { ...g.flags, sync: 21 };
    g.player.place(P(6.25, -2.1), 40 * D);
  },
  beats: [
    {
      id: 'marcus', label: 'Friday, the deputy',
      async run(s) {
        const g = s.g, m = await s.actor('marcus');
        hum(s); g.doors.lock('door_back', 'Iced shut since New Year.');
        s.show('cruiser', true); s.block('cruiser', true, P(0.2, -11), P(2.6, -5.4, 2));
        m.place(P(3.9, -5.2), 0); m.root.rotation.y = Math.PI * 0.72; m.setPose('belt', 0); m.feel({ smile: 0.6 }); m.look = g.player.cam;
        g.ui.hud(true); s.go(s.fade(0, 2));
        s.task('Meet the deputy', 'Walk up to him, by the cruiser', m.root);
        await s.until(() => g.player.pos.distanceTo(m.pos) < 2.4);
        s.task(null);
        await talk(s, m, { dist: 1.5 });
        const a: SayOpts = { actor: m };
        await s.say('ib.2.01', a);
        await s.choose('Name Speaker 5: Marcus');
        g.names.ib = 'Marcus'; g.caps.relabel('SPEAKER 5', 'Marcus');
        await s.lines('h.2.01', ['ib.2.02', { ...a, gap: 1 }]);
        m.feel({ worry: 0.4 });
        m.look = P(6, 0, 2);
        await s.say('ib.2.04', a);
        m.look = g.player.cam;
        const c = await s.choose('"There\'s somebody in there."', '"Who knew this building?"');
        g.flags.told = c === 0;
        if (c === 0) {
          await s.say('h.2.03a', { gap: 0.8 });
          m.feel({ down: 0.8 });
          await s.say('ib.2.10', a);
          s.free();
          m.look = null; g.doors.set('door_front', true);
          s.task('Wait outside', 'Marcus is searching the building', null);
          await s.hold(m.walk([P(5.6, -3.0), P(6.25, -1.6), P(6.25, 0.4)], 1.7));
          g.doors.set('door_front', false); m.root.visible = false; g.doors.lock('door_front', 'He said stay by the car.');
          await s.wait(2.5);
          s.tag('knocking on a wall', P(5, 2, 1.4), 2.6); void s.sfx('knock', P(5, 1, 1.4), 0.4, { muffle: 0.7 });
          await s.wait(5);
          s.tag('knocking on a wall', P(9, 3, 1.4), 2.4); void s.sfx('knock', P(9, 1, 1.4), 0.4, { muffle: 0.8 });
          await s.wait(4.5);
          s.tag('steel door', P(9, 8, 1), 2.2);
          await s.wait(5);
          g.doors.lock('door_front', null); g.doors.set('door_front', true);
          m.place(P(6.25, 0.5), 180 * D); m.setPose('stand', 0); m.feel({ worry: 0.6 });
          await s.hold(m.walk([P(6.25, -1.3), P(5.0, -3.4)], 1.2));
          g.doors.set('door_front', false); s.task('Talk to Marcus', 'He is back out in the yard', m.root);
          m.look = g.player.cam; m.face2(g.player.pos.clone());
          await s.until(() => g.player.pos.distanceTo(m.pos) < 3.2);
          s.task(null);
          await talk(s, m, { dist: 1.5 });
          await s.lines(['ib.2.11', a], ['ib.2.12', { ...a, gap: 0.8 }], 'h.2.07', ['ib.2.13', { ...a, gap: 0.8 }]);
        } else {
          await s.say('h.2.03b');
          m.feel({ up: 0.4, smile: 0.2 });
          await s.lines(['ib.2.05', { ...a, gap: 0.9 }], ['ib.2.06', a], ['h.2.04', { gap: 0.8 }], ['ib.2.07', a], ['h.2.05', { gap: 1 }], ['ib.2.08', a], ['h.2.06', { gap: 0.7 }]);
          m.feel({ down: 0.6, sad: 0.4 });
          await s.say('ib.2.09', { ...a, gap: 1 });
        }
        s.free(); m.look = null;
        await s.hold(m.walk([P(3.3, -6.6), P(2.9, -8.4)], 1.2));
        m.root.visible = false;
        void s.sfx('truck_leave', P(1.4, -9, 1), 0.7); s.tag('cruiser pulls out', P(1.4, -9, 1), 2.4);
        s.show('cruiser', false); s.block('cruiser', false);
        if (c === 0) await s.say('hn.2.01');
        await s.wait(0.6);
      },
    },
    {
      id: 'trace', label: 'Friday, line one-ten',
      async run(s) {
        const g = s.g;
        hum(s, { heater: true }); browse(s, 'fri'); g.ui.hud(true);
        g.world.lamps({ living: 0.6, sw: 1, hall: 1 }); g.world.unsteady('sw', 1, 'tube');
        s.show('phone', true); s.show('jumper', true);
        if ((g.engine.post.u.uFade.value as number) > 0) s.go(s.fade(0, 0.8));
        s.go(s.zone('living').then(() => s.say('hn.2.02')));
        s.task('Clip the tone generator onto the old phone jack', 'Front room, low on the wall past the switchboard. Hold.');
        await s.use('jack', 'Jack 110', 'Clip on the tone generator', AT.jack, { r: 0.24, reach: 2, hold: 1 });
        s.put('toner', P(6.72, 4.5, 0), 40); void s.sfx('clip', AT.jack, 0.6);
        s.tag('warbling tone', AT.jack, 3); g.amb.point('tone0', 'loop/tone', AT.jack, 0.25);
        s.task('Find where that line comes out', 'The main frame, in the switch room across the hall', FRAME);
        await s.zone('switch');
        await s.until(() => s.near(P(1.6, 11), 4.6));
        s.go(s.say('hn.2.03'));
        s.task('Follow the tone to pair 110', 'Look along the wall of wires. More bars means closer.', FRAME);
        // the probe: where she points at the frame, the glasses print how loud the tone is
        const goal = P(0.62, 11.2, 1.5), hit = new THREE.Vector3(), dir = new THREE.Vector3();
        s.nudge(30, 'Follow the tone to pair 110', 'Where the bars are full, hold the mouse button or E', goal);
        let k = 0, t = 0;
        g.amb.point('tone1', 'loop/tone', goal, 0.45, 0.7);
        const off = s.every((dt) => {
          const cam = g.engine.camera;
          cam.getWorldDirection(dir);
          const d = (0.62 - cam.position.x) / dir.x;
          if (dir.x > -0.1 || d < 0 || d > 2.6) { k = 0; return; }
          hit.copy(cam.position).addScaledVector(dir, d);
          if (hit.z > -8.4 || hit.z < -16.6 || hit.y > 3.2) { k = 0; return; }
          k = Math.exp(-hit.distanceTo(goal) / 1.25);
          if ((t -= dt) < 0) {
            t = 0.12;
            const bars = Math.max(1, Math.round(k * 8));
            s.tag(`${k > 0.86 ? 'TONE' : k > 0.45 ? 'tone' : k > 0.16 ? 'tone, faint' : 'static'} ${'▮'.repeat(bars)}${'▯'.repeat(8 - bars)}`, hit.clone(), 0.5, 'probe');
          }
        });
        await s.use('pair', 'Pair 110', 'Hold the probe here', goal, { r: 0.14, reach: 2.3, hold: 1.2 });
        off();
        g.amb.stopPoint('tone0'); g.amb.stopPoint('tone1');
        void s.sfx('clip', goal, 0.6);
        s.task(null);
        await s.lookAt(P(0.55, 11.0, 1.3), 1);
        await s.wait(0.6);
        s.free();
        s.task('Follow the clean wire', 'Yellow and white, up and to the left. Read its tag.');
        await s.use('tag', 'Yellow and white jumper', 'Read the tag at the far end', P(0.62, 9.85, 2.05), { r: 0.28, reach: 2.3 });
        s.task(null);
        await s.read(docs.frameTag, 'mono');
        await s.lines(['hn.2.04', { gap: 1 }], ['hn.2.07', { gap: 0.8 }]);
        g.flags.traced = true;
        s.task('Go back to the front room', 'Across the hall', P(5.6, 3.4, 1.2));
        s.go((async () => { await s.until(() => s.near(P(9.0, 14.8), 2.6) || s.near(P(9, 12), 2)); if (g.level.current === 'switch') await s.say('lo.a.01', { at: AT.paEast, muffle: 0.4, fx: 'pa', gain: 0.6 }); })());
        await s.zone('living');
        await s.wait(0.5);
        s.show('toner', false);
      },
    },
    {
      id: 'supper', label: 'Friday, supper',
      async run(s) {
        const g = s.g;
        g.world.setTime('evening'); g.world.lamps({ living: 0, lamp: 1, hall: 0, sw: 0, bed: 0 });
        s.show('phone', true); s.show('jumper', true); s.show('toner', false);
        if (g.level.current !== 'living') g.player.place(P(5.6, 1.6), 60 * D);
        hum(s, { heater: true, tubes: false }); browse(s, 'fri'); g.ui.hud(true); g.setGlasses(true, true); g.glassesLocked = true;
        await s.fade(1, (g.engine.post.u.uFade.value as number) > 0 ? 0 : 0.7);
        await s.wait(0.5); s.go(s.fade(0, 1.4));
        g.screens.show('scr_tablet', Screens.sidenote('Speaker 2', 'Heard 219 times.', '21% of history synced'), 512, 340, 5);
        s.task('Read the new history', 'The tablet on the kitchen table');
        await s.use('tab', 'Sidenote tablet', 'Read the history', s.prop('tablet').node, { r: 0.24, reach: 2.2 });
        void g.amb.score('read', 0.35, 10);
        await s.hold(g.ui.log(log('1214', '1220'), { count: 219, first: 'Dec 9', sync: 21, syncText: '21% of history synced. Up to December 20.', need: true }));
        s.task(null);
        await s.wait(0.6);
        s.think('He was behind me. He has been behind me, and beside me, and at the foot of my bed.');
        await s.wait(4.2);
        s.task("Take down Denise's picture", 'On the wall with the map and the transcript');
        await s.use('pic', 'Photograph of Denise', 'Take', P(4.72, 5.95, 1.6), { r: 0.2 });
        g.use.remove('x_cty'); void s.sfx('paper', undefined, 0.5);
        s.task('Heat the soup', 'The stove. Hold.');
        await s.use('soup', 'Stove', 'Heat the soup', P(0.36, 1.1, 0.95), { r: 0.36, reach: 2.2, hold: 1.4 });
        void s.sfx('switch', AT.kettle, 0.5); s.tag('gas catching', AT.kettle, 1.8);
        await s.fade(1, 0.6); await s.wait(0.4);
      },
    },
    {
      // its own checkpoint: whoever looks up only has to sit down again, not cook again
      id: 'soup', label: 'Friday, supper',
      async run(s) {
        const g = s.g;
        g.world.setTime('evening'); g.world.lamps({ living: 0, lamp: 1, hall: 0, sw: 0, bed: 0 });
        hum(s, { heater: true, tubes: false }); g.ui.hud(true); g.setGlasses(true, true); g.glassesLocked = true;
        g.engine.post.u.uFade.value = 1; void g.amb.score('read', 0.35, 4);
        pool(s, P(5.6, 4.3, 2.1), P(3.3, 2.3, 0.75), 9, 0.62);
        s.show('bowl', true); s.put('photo', P(3.12, 2.36, 0.792), -12); s.put('tablet', P(2.78, 2.7, 0.789), 20);
        g.player.place(P(3.4, 1.5), 0);
        s.go(s.fade(0, 0.9));
        await s.sit(AT.seat, 0, { range: 2.3, s: 0.05 });
        s.task(null);
        await s.say('hn.2.05', { gap: 1 });
        // ------------ don't look
        const c = g.composure;
        s.task('Keep eating, whatever he says', 'Click the soup, again and again. Don\'t look toward him.', AT.table);
        const eat = () => g.use.add({ id: 'eat', label: 'Soup', verb: 'Eat', at: s.prop('bowl').node, r: 0.3, reach: 2, use: () => {
          c.idle = 0; g.use.items.get('eat')!.enabled = false;
          void s.sfx('spoon', AT.table, 0.5);
          s.go((async () => { const p = g.player, t0 = p.pitch; await s.tween(0.8, (k) => { if (p.lookLimit) p.pitch += (t0 + 0.05 * Math.sin(k * Math.PI) - p.pitch) * 0.15; }); await s.wait(0.9); const u = g.use.items.get('eat'); if (u) u.enabled = true; })());
        } });
        eat();
        c.start(AT.wall, 9);
        c.onCaught = () => { g.caps.clear(); s.go(failSoon(s, 'hn.f.01', true)); };
        const o = lo;
        await s.wait(2.6);
        await listen(s, ['lo.2.01'], o, 1.8);
        await listen(s, ['lo.2.02', 'lo.2.03'], o, 2);
        await listen(s, ['lo.2.04', 'lo.2.05'], o, 2);
        void s.sfx('chair', AT.wall, 0.4, { muffle: 0.8 }); s.tag('something shifts', AT.wall, 1.8);
        await s.wait(1.6);
        await listen(s, ['lo.2.06', 'lo.2.07'], o, 1.8);
        await listen(s, ['lo.2.08'], o, 2.4);
        c.stop();
        g.use.remove('eat'); s.task(null);
        await s.wait(1.6);
        await s.stand(P(3.3, 1.25));
        s.task('Go to bed. Slowly.', 'The bedroom, off the hall', P(10, 2.6, 1));
        const J = P(6.93, 3.14, 1.35);
        await Promise.race([s.until(() => s.facing(J, 0.4)), s.zone('hall', 'bed'), s.wait(14)]);
        s.task(null);
        g.world.lamp('lamp', 0.35);
        void s.sfx('relay', J, 0.6); s.tag('click', J, 1.5);
        g.world.lamp('jack', 1);
        await s.wait(0.9);
        await s.lookAt(J, 1.3);
        await s.wait(0.6);
        s.go(s.say('hn.2.06', { gap: 0.2 }));
        await s.wait(2.6);
        g.world.lamp('jack', 0); void s.sfx('relay', J, 0.5); 
        await s.wait(2.2);
        await s.fade(1, 0.08);
        g.glassesLocked = false;
        await s.wait(1.8);
      },
    },
  ],
};

/** Her own account corrects itself: picture goes, she says so, and the scene is told again. */
export async function failSoon(s: Stage, line: string, spoken = false) {
  s.g.use.enabled = false;
  if (spoken) s.go(s.say('lo.f.02', { ...lo }));
  await s.wait(spoken ? 2.4 : 0.5);
  s.g.flags.failLine = line;
  s.g.retry();
}
