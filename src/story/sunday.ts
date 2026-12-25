import * as THREE from 'three';
import { AT, browse, Chapter, dress, hide, hum, lo } from './common';
import { P, SayOpts, Stage } from './stage';
import * as docs from './docs';
import { log } from './log';
import { Hunter } from './hunter';
import { failSoon } from './friday';
import { Screens } from '../ui/screens';

const HIDDEN = hide('glasses', 'bowl', 'flyer', 'parcel', 'laptop', 'toner', 'truck', 'cruiser', 'purse', 'plate3', 'photo');
const D = Math.PI / 180, VZ = -2.9;
const pa = (at: THREE.Vector3): SayOpts => ({ at, fx: 'pa', muffle: 0.2, gain: 0.95 });

/** Crawling and climbing are where the plan says they are. */
function lowPlaces(s: Stage) {
  return s.every(() => {
    const p = s.g.player, q = p.pos;
    p.canCrouch = true;
    p.forceCrouch = q.y < -0.4 && q.x > 2.95 && q.x < 8.6 && -q.z > 2.6 && -q.z < 5.7;
  });
}
/** the foot of the vault stairs */
const VAULT = P(10.05, 12.6, VZ + 1.2);
const patrol = [P(8.2, 9.2), P(8.2, 11.5), P(2.9, 11.4), P(2.9, 13.8), P(7.9, 13.8), P(8.2, 15.4), P(8.2, 11.5)];

export const sunday: Chapter = {
  id: 'sunday', title: 'Sunday', sub: 'January 18',
  setup(s) {
    const g = s.g;
    dress(s, HIDDEN, { tod: 'ice', lamps: { lamp: 0.9, hall: 0.55, pw: 1 } });
    g.world.unsteady('sw', 0.35, 'dying');
    g.has = { glasses: true, torch: true }; g.setGlasses(true, true); g.glassesLocked = false;
    Object.assign(g.names, { lo: 'SPEAKER 2', da: 'Dale', ib: 'Marcus' });
    g.flags = { ...g.flags, sync: 100 };
    g.player.place(P(4.6, 1.3), 20 * D);
    g.doors.lock('door_front', 'Frozen into its frame.'); g.doors.lock('door_back', 'Iced shut since New Year.');
  },
  beats: [
    {
      id: 'end-of-log', label: 'Sunday, the rest of the history',
      async run(s) {
        const g = s.g;
        hum(s, { heater: true, tubes: false }); browse(s, 'sun'); g.ui.hud(true);
        g.amb.point('gen', 'loop/generator', P(11.35, 11, 0.6), 0.6, 1.2);
        s.go(s.fade(0, 2.4));
        await s.wait(0.8);
        s.go(s.say('hn.4.06'));
        g.screens.show('scr_tablet', Screens.sidenote('History complete', 'December 9 to January 15. 100% synced.', '', 1), 512, 340, 5);
        s.task('Read the end of it', 'The tablet on the kitchen table');
        await s.use('tab', 'Sidenote tablet', 'Read the history', s.prop('tablet').node, { r: 0.24, reach: 2.2 });
        s.task(null);
        await s.move(P(3.0, 1.62), 0, -0.55, 0.6);
        g.flags.quietCaps = true;
        void g.amb.score('read', 0.4, 8);
        await s.hold(g.ui.log(log('1225', '0115'), { count: 304, first: 'Dec 9', sync: 100, syncText: 'History complete.', need: true }));
        await s.wait(0.9);
        await s.say('hn.4.01', { gap: 1.6 });
        await s.lines(['lo.4.01', { ...lo, gap: 1.8 }], ['lo.4.02', { ...lo, gap: 1.6 }]);
        s.free();
        await s.say('lo.4.03', { ...lo, gap: 1.4 });
        await s.say('h.4.01', { gap: 1.2 });
        await s.say('lo.4.04', { ...lo, gap: 1.6 });
        // he pulls the plug on her
        void g.amb.score(null, 0, 0.3);
        void s.sfx('power_down', P(5, 3, 2.5), 0.8); g.amb.stopPoints();
        g.world.lamps({ lamp: 0, hub: 0, pilot: 0 }); g.world.dark();
        await s.wait(1.6);
        s.tag('switchboard, wood sliding', P(7.1, 3.8, 0.8), 2.6); void s.sfx('wood_slide', AT.wall, 0.7, { muffle: 0.5 });
        await s.wait(2.2);
        await s.say('hn.4.02', { gap: 0.6 });
      },
    },
    {
      id: 'pages', label: 'Sunday, not where he says',
      async run(s) {
        const g = s.g; browse(s, 'sun'); g.ui.hud(true); g.flags.quietCaps = true;
        if ((g.engine.post.u.uFade.value as number) > 0) { g.player.place(P(4.6, 2.0), 0); s.go(s.fade(0, 0.8)); }
        g.setGlasses(true, true); g.glassesLocked = false; s.free();
        s.task('Get away from the wall', 'Out to the hall. F for the flashlight.', P(5.9, 6.9, 1.2));
        await s.wait(1.4);
        await s.say('lo.4.05', { ...pa(AT.kitchen), gap: 1 });
        await s.zone('hall');
        await s.wait(0.8);
        await s.say('hn.4.03', { gap: 0.4 });
        s.task('Get behind the wall', 'The cables come up from the vault. Its door is at the far end of the switch room.', VAULT);
        const lowell = await s.actor('lowell');
        await s.until(() => s.near(P(4.7, 7.0), 1.6) || g.level.current === 'switch' || g.level.current === 'vault'); // she may be well past the hall by the time he has loaded
        await s.say('lo.4.06', { ...pa(AT.paHall), gap: 0.8 });
        void g.amb.score('hunt', 0.4, 5);
        const h = new Hunter(s, lowell, patrol, () => caught(s));
        s.go(s.wait(1).then(() => s.say('lo.4.07', { ...pa(P(2.2, 7.6, 2.5)), gap: 0.5 })));
        await s.wait(5.5);
        await s.say('hn.4.04', { gap: 0.4 });
        s.task('Take the glasses off', 'Press G. The captions say where the speakers are, not where he is.', null);
        g.glassesLocked = false;
        await s.until(() => !g.caps.worn);
        g.glassesLocked = true;
        s.task('Reach the vault stairs', 'Far end of the switch room. Hold C to crouch, F for the light. Light and running give you away.', VAULT);
        await s.say('hn.4.07');
        s.go((async () => { await s.wait(9); await s.say('lo.4.08', { ...pa(AT.paNorth) }); await s.wait(14); await s.say('lo.4.09', { ...pa(AT.paEast) }); })());
        lowPlaces(s);
        await s.until(() => g.player.pos.y < -1.5);
        h.end(); void g.amb.score(null, 0, 5);
        g.doors.set('door_stairs', false); g.doors.lock('door_stairs', 'No. Not back up there.');
        s.task(null);
      },
    },
    {
      id: 'vault', label: 'Sunday, the cable vault',
      async run(s) {
        const g = s.g; g.ui.hud(true); lowPlaces(s); g.glassesLocked = true; g.setGlasses(false, true);
        if ((g.engine.post.u.uFade.value as number) > 0) s.go(s.fade(0, 0.8));
        g.world.dark(); g.world.lamps({ crawl: 1.2, den: 1 }); g.world.unsteady('vlt', 0.6, 'dying');
        // he is overhead, looking for her
        let t = 2; const over = P(4, 9, 0.1);
        s.every((dt) => { if ((t -= dt) < 0) { t = 0.8 + Math.random() * 1.2; over.x += (Math.random() - 0.4) * 1.4; over.z += Math.random() * 0.9; over.x = THREE.MathUtils.clamp(over.x, 1, 9); over.z = Math.min(over.z, -5); g.feel(over.clone(), 0.7); } });
        s.task('Follow the cable south', 'Along the wall, all the way to the far end', P(2.8, 3.6, VZ + 0.7));
        s.look('v_ducts', 'Clay ducts', P(0.95, 16.8, VZ + 1.1), () => s.think('Every line in town came in through a hole the size of a coffee cup.'));
        s.look('v_reel', 'Cable reel', P(2.7, 13.2, VZ + 0.6), () => s.think("Dragged, not rolled. There's a clean track through the dust, and it goes both ways."), 'Look', 0.5);
        await s.until(() => s.near(P(2.0, 4.6), 2.2));
        s.think('The dust stops here. Somebody sweeps.');
        const panel = s.prop('vaultpanel').node;
        s.task('Get past the loose panel', 'Hold to pull it away');
        await s.use('panel', 'Concrete panel', 'Pull it away', panel, { r: 0.45, offset: new THREE.Vector3(-0.05, 0.6, 0), hold: 2.4, onHold: (k) => { panel.position.x = 3.2 - k * 0.07 - Math.random() * 0.005; if (k < 0.02) void s.sfx('scrape', panel, 0.7); } });
        void s.sfx('scrape_big', panel, 0.8);
        await s.tween(1.1, (k) => { panel.position.set(3.13 - 0.22 * k, VZ, -3.6 - 0.95 * k); panel.rotation.y = 0.2 * k; });
        s.task('Go through', 'You crouch by yourself where it is low', P(5.2, 3.6, VZ + 0.5));
        await s.until(() => g.player.pos.x > 4.6);
        s.task(null);
        await s.wait(1.2);
        s.think("A pillow. Three plates, washed and stacked. A pair of woman's shoes, side by side.", 5);
        s.look('a_shoes', "Woman's shoes", P(6.0, 4.32, VZ + 0.1), () => s.think('Size seven. She lined them up herself. You can tell when a thing was done by somebody who was going home.'));
        s.look('a_floor', 'The floor past the bed', P(4.3, 5.2, VZ + 0.05), () => { g.flags.floor = true; s.think("The concrete is newer here. Smooth. He took his time with it. I know what's under it.", 5.4); }, 'Look', 0.35);
        s.look('a_bed', 'Bedding', P(5.2, 5.05, VZ + 0.1), () => s.think('Nine days. "That\'s a good long visit."'), 'Look', 0.4);
        const T = P(5.75, 4.72, VZ + 0.12);
        s.task('Play the tape', 'The announcement machine by the bed');
        await s.use('tape', 'Announcement machine', 'Press play', T, { r: 0.26 });
        void s.sfx('tape_on', T, 0.7); g.amb.point('hiss', 'loop/tape', T, 0.4, 0.8);
        g.glassesLocked = false;
        await s.until(() => g.caps.worn || g.settings.clearDialogue || (g.has.glasses && (g.setGlasses(true), true)));
        g.glassesLocked = true; s.task(null);
        g.names.de = 'SPEAKER 6';
        const de: SayOpts = { at: T, fx: 'phone', gain: 1.1, gap: 1.3 };
        await s.say('de.4.01', de);
        g.names.de = 'Denise';
        await s.lines(['de.4.02', de], ['de.4.03', de], ['de.4.05', { ...de, gap: 1.8 }], ['de.4.04', { ...de, gap: 1.4 }]);
        void s.sfx('tape_off', T, 0.7); g.amb.stopPoint('hiss', 0.1);
        s.tag('tape ends', T, 2);
        await s.wait(1.4);
        g.flags.truth = true;
        await s.say('hn.4.05', { gap: 1.2 });
        s.task('Climb', 'The ladder at the end of the crawlway');
        await s.use('climb', 'Ladder', 'Climb', P(7.75, 3.95, VZ + 0.95), { r: 0.45, reach: 1.6 });
        s.task(null);
        g.player.forceCrouch = false;
        void s.sfx('ladder', undefined, 0.5);
        await s.move(P(7.75, 3.5, VZ), 0, 0.5, 0.7, 1.3);
        const hatch = s.prop('hatch').node;
        await s.move(P(7.75, 3.5, -1.5), 0, 0.7, 2.6, 1.25);
        void s.sfx('hatch', hatch, 0.6);
        s.go(s.tween(1.1, (k) => (hatch.rotation.x = -1.65 * k)));
        await s.move(P(7.75, 3.5, -0.3), 0, 0.1, 1.8, 1.2);
        await s.move(P(7.75, 2.6, 0.02), 180, -0.05, 1.3, 1.6);
        s.go(s.tween(0.9, (k) => (hatch.rotation.x = -1.65 * (1 - k)))); void s.sfx('hatch', hatch, 0.4);
        await s.wait(0.6);
        s.free();
      },
    },
    {
      id: 'den', label: 'Sunday, behind the switchboard',
      async run(s) {
        const g = s.g; g.ui.hud(true); g.setGlasses(false, true); g.glassesLocked = true;
        if (g.player.pos.y < -0.5) g.player.place(P(7.75, 2.6), Math.PI);
        if ((g.engine.post.u.uFade.value as number) > 0) s.go(s.fade(0, 0.8));
        g.world.dark(); g.world.lamps({ den: 1.2, lamp: 0.85, crawl: 0, vlt: 0 }); g.engine.torchOn = false;
        g.player.canCrouch = false;
        s.task('Look around', 'You are behind the switchboard', null);
        const lowell = await s.actor('lowell');
        lowell.place(P(3.4, 3.4, 0.02), 0); lowell.root.rotation.y = 0; lowell.setPose('listen', 0); lowell.look = P(5.22, 0.24, 1.46); lowell.feel({ smile: 0.35 });
        s.look('d_led', 'Ledgers', P(8.2, 0.9, 1.4), () => g.ui.read(docs.denNotebook), 'Read', 0.4);
        s.look('d_new', 'Newest ledger', P(7.34, 2.05, 0.85), () => g.ui.read(docs.denNow), 'Read', 0.16);
        s.look('d_coat', 'A good wool coat', P(8.3, 3.95, 1.4), () => s.think("Woman's, medium. He brushed it. He kept it brushed."), 'Look', 0.3);
        s.look('d_cot', 'Cot', P(7.98, 5.0, 0.6), () => s.think('His head was a hand\'s width from my bookcase. All winter.'), 'Look', 0.5);
        s.look('d_cans', 'Cans', P(8.19, 0.7, 0.45), () => s.think('Mine. All of them mine. I thought I was forgetting what I bought.'), 'Look', 0.3);
        await s.wait(2);
        s.think('Every jack on his side has a hole in it. Light comes through.');
        s.task('Look through', 'A pinhole in the back of the switchboard');
        await s.use('peep', 'Pinhole', 'Look through', P(7.2, 3.2, 1.4), { r: 0.3 });
        s.task(null);
        const back = g.player.pos.clone();
        await s.move(P(7.55, 3.2), 90, 0, 0.7, 1.4);
        await s.fade(1, 0.25);
        const veil = document.createElement('div'); veil.className = 'peep'; document.getElementById('ui')!.append(veil);
        try {
          g.player.pos.copy(P(6.25, 2.9)); g.player.fixedEye = 1.38; g.player.yaw = 80 * D; g.player.pitch = -0.1; g.engine.zoom = 1.6; g.expBias = 1.25;
          await s.fade(0, 0.3);
          await s.wait(1.2);
          await s.say('hn.4.08', { gap: 1.6 });
          lowell.look = P(6.9, 3, 1.4);
          await s.wait(2.4);
          await s.fade(1, 0.15);
        } finally { veil.remove(); g.engine.zoom = 1; g.expBias = 1; }
        g.player.pos.copy(back); g.player.fixedEye = null; s.free();
        await s.fade(0, 0.3);
        s.task('Take his clip off the line', 'Two copper clips on pair 110. Hold.');
        await s.use('tap', 'Two copper clips on pair 110', 'Pull them off', s.prop('tap').node, { r: 0.16, hold: 1.3 });
        s.show('tap', false); void s.sfx('clip', undefined, 0.8);
        await s.wait(0.5);
        s.think('A tap loads the line. That was all. That was the whole reason.');
        s.task('Use the lineman\'s phone', 'Clip it on where his was');
        await s.use('butt', "Lineman's test phone", 'Clip on and lift', s.prop('buttset').node, { r: 0.18 });
        s.show('buttset', false); void s.sfx('clip', undefined, 0.6);
        s.task(null);
        await s.move(P(7.75, 2.95), 0, -0.55, 0.8, 1.05);
        g.player.canLook = true; g.player.lookLimit = [0, 1.2, -0.95, 0.3];
        s.task('Dial 911');
        for (const [i, d] of ['9', '1', '1'].entries()) { await s.use('k' + i, 'Keypad', d, P(7.62, 3.42, 0.72), { r: 0.6 }); void s.sfx('dtmf_' + d, undefined, 0.5, { direct: true, gain: 0.12 }); g.feel(g.player.pos.clone(), 0.25); await s.wait(0.25); }
        s.task(null);
        await s.wait(1.6);
      },
    },
    {
      id: 'blind', label: 'Sunday, the call',
      async run(s) {
        const g = s.g, hatch = s.prop('hatch').node; g.ui.hud(true); g.setGlasses(false, true); g.glassesLocked = true;
        s.show('tap', false); s.show('buttset', false); g.world.dark(); g.world.lamps({ den: 1.2, lamp: 0.85 });
        g.player.place(P(7.75, 2.95), 0, -0.55); g.player.canMove = false; g.player.fixedEye = 1.05; g.player.eye = 1.05; g.player.lookLimit = [0, 1.2, -0.95, 0.3];
        if ((g.engine.post.u.uFade.value as number) > 0) s.go(s.fade(0, 0.6));
        await s.wait(0.6);
        const lw = { gap: 1.1 };
        await s.say('h.4.02', lw);
        await s.say('h.4.03', lw);
        g.feel(P(4.6, 2.5), 0.8); await s.wait(0.7); g.feel(P(5.2, 2.6), 0.9);
        await s.say('h.4.04', lw);
        // he knows
        for (let i = 0; i < 6; i++) { g.feel(P(5.5 + i * 0.3, 5 - i * 0.2), 1); void s.sfx('step_slow_' + (1 + (i % 4)), P(6, 5), 0.5); await s.wait(0.42); }
        await s.say('h.4.05', { gap: 0.6 });
        for (let i = 0; i < 5; i++) { g.feel(P(7.75, 3.5, -2.6 + i * 0.4), 1.1); await s.wait(0.5); }
        // hold it shut
        void g.amb.score('call', 0.5, 6);
        s.task('Hold the hatch shut', 'Look at the hatch and keep the mouse button or E down', P(7.75, 3.55, 0.06));
        let slack = 0, held = 0, push = 0, next = 1.5, over = false;
        const lift = 0.13;
        const H = P(7.75, 3.55, 0.06);
        const off = s.every((dt) => {
          const on = (g.input.mouseHeld || g.input.down.has('use')) && s.facing(H, 0.9);
          if ((next -= dt) < 0) { next = 1.3 + Math.random() * 1.6; push = 1; g.feel(H, 1.3); void s.sfx('hatch_push', H, 0.9); }
          push = Math.max(0, push - dt * 2.4);
          slack = THREE.MathUtils.clamp(slack + (on ? -dt * 1.4 : dt * (0.32 + push * 0.5) * (g.settings.easyLook ? 0.5 : 1)), 0, 1);
          if (on) held += dt;
          hatch.rotation.x = -(slack * 0.6 + push * lift * (on ? 0.35 : 1));
          g.player.pitch += Math.sin(g.engine.time * 40) * push * 0.0016;
          if (slack >= 1 && !over) { over = true; off(); s.task(null); s.go(failSoon(s, 'hn.f.03')); }
        });
        await s.until(() => held > 1.2);
        s.task('Hold the hatch shut', 'Keep the button down. Holly does the talking.', H);
        g.setGlasses(true); // to know what he says: she chooses to read him, once
        const hv: SayOpts = { at: P(7.75, 3.6, -0.3), muffle: 0.55, gain: 1.1, gap: 1 };
        await s.say('lo.4.10', hv);
        await s.say('h.4.07', { gap: 0.8 });
        await s.say('lo.4.11', { ...hv, gap: 1.6 });
        await s.say('h.4.08', { gap: 0.8 });
        await s.say('lo.4.12', { ...hv, gap: 1.4 });
        await s.say('h.4.06', { gap: 1.8 });
        // somebody else is in the building
        void g.amb.score(null, 0, 1.5);
        const W = P(7.1, 3.0, 1.2);
        const hit = async (n: number) => { void s.sfx('sledge_' + n, W, 1.1); g.feel(W, 1.6); s.tag('SOMETHING HITTING THE WALL', W, 1.6, 'hit'); push = 0; const y = g.player.pitch; await s.tween(0.16, (k) => (g.player.pitch = y + 0.05 * Math.sin(k * Math.PI))); };
        await hit(1); next = 99; await s.wait(1.3); await hit(2); await s.wait(1.1);
        off(); s.task(null); hatch.rotation.x = 0;
        await s.lookAt(W, 0.8);
        await hit(3); await s.wait(0.5);
        g.actors.hide();
        await s.fade(0.96, 0.08, '#fff4dc');
        void s.sfx('sledge_break', W, 1.2);
        s.show('switchboard', false); s.show('switchwall', false); g.world.lamps({ living: 1.3, lamp: 1, day: 0.5 });
        const who = await s.actor(g.flags.accused ? 'marcus' : 'dale');
        who.place(P(5.75, 3.0), 0); who.root.rotation.y = Math.PI / 2; who.setPose('sledge', 0); who.feel({ worry: 1, up: 0.6 }); who.look = g.player.cam;
        if (!g.flags.accused) { const sl = s.prop('sledge').node; sl.visible = true; const v = new THREE.Vector3(); s.every(() => { who.hand('R').getWorldPosition(v); sl.position.set(v.x + 0.05, v.y - 0.7, v.z); }); } else s.show('sledge', false);
        await s.fade(0, 1.6, '#fff4dc');
        await s.wait(2.6);
        who.setPose('reach', 0.9);
        await s.wait(2.4);
        await s.fade(1, 1.8);
        g.actors.hide();
        await s.wait(1.2);
      },
    },
  ],
};
let failing = false;
function caught(s: Stage) {
  if (failing) return;
  failing = true;
  s.g.player.canMove = false;
  s.go((async () => {
    try {
      const p = s.g.actors.all.get('lowell')!.headPos();
      await s.lookAt(p, 0.35);
      await s.wait(0.5);
      await s.fade(1, 0.12);
      await failSoon(s, 'hn.f.03');
    } finally { failing = false; }
  })());
}
