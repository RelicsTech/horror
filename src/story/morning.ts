import * as THREE from 'three';
import { Chapter, D } from './common';
import { P, SayOpts } from './stage';
import { Kit } from '../drive/shapes';

const PHONE = P(0.62, 0.74, 0.98), RADIO = P(1.15, 0.6, 1.0);

export const morning: Chapter = {
  id: 'morn', title: 'Morning', sub: 'December 20, 6:58 a.m. Merrill County dispatch',
  setup(s) {
    const g = s.g, c = g.screens;
    for (const p of g.level.props.values()) p.node.visible = true;
    g.actors.hide(); c.clear(); s.lamps({ dceil: 0.9, dtask: 1, dmon: 1 }); g.world.setTime('dawn');
    g.audio.setHearing(0, 0.1); g.has = { glasses: true, torch: false }; g.setGlasses(true, true); g.glassesLocked = true;
    Object.assign(g.names, { j: 'Jess', t: 'Tom', l: 'Laura', r: 'Roy' });
    g.player.place(s.at('seat'), 0);
  },
  beats: [
    {
      id: 'desk', label: 'Morning',
      async run(s) {
        const g = s.g, c = g.screens;
        c.cad = { unit: 'AT HOSPITAL', rows: ['LAURA CARTER FOUND ALIVE', 'R PALMER IN CUSTODY'], call: { live: false, rows: [['LOCATION', 'MILL CREEK / ROUTE 2'], ['TYPE', 'MISSING PERSON'], ['OPENED', 'DEC 19, LAST YEAR'], ['CLOSED', 'DEC 20, 01:14', true]] }, caret: true, clock: '06:58', line: true, level: 0.08 };
        c.show('scr_cad', c.drawCad, 900, 560, 0.25); c.show('scr_map', c.drawMap, 640, 400, 0.08); c.show('scr_phone', c.drawPhone, 400, 260, 0.06); c.show('scr_radio', c.drawRadio, 400, 260, 1); c.show('scr_cad2', c.drawMap, 640, 400, 0.5);
        g.player.place(s.at('seat'), 0);
        const j = await s.actor('steph'), J: SayOpts = { actor: j };
        j.place(s.at('jess'), s.yaw('jess') * D).setPose('aside', 0); j.look = g.player.cam; j.feel({ worry: 0.4, smile: 0.4 });
        await s.sit(s.at('seat'), 0, { s: 0.01, range: 2.5 }); g.player.yaw = -0.7;
        g.ui.hud(true); void g.amb.score('after', 0.35, 6); s.go(s.fade(0, 3)); await s.wait(3);
        await s.say('j.morn.01', { ...J, gap: 0.7 });
        await s.say('e.morn.01', { gap: 1.2 });
        j.feel({ press: 0.4, sad: 0.4 });
        await s.say('j.morn.02', { ...J, gap: 1.2 });
        await s.say('e.morn.02', { gap: 0.7 });
        await s.say('j.morn.03', { ...J, gap: 1.6 });
        j.feel({ sad: 0.7, smile: 0.2 });
        await s.say('j.morn.04', { ...J, gap: 1.2 });
        await s.say('e.morn.03', { gap: 1.6 });
        // the door is behind her
        const DOOR = s.at('door').clone(), l = await s.actor('denise'), t = await s.actor('dale'), look = g.player.cam;
        s.tag('door opens', DOOR.clone().setY(1.2), 2); void s.sfx('door_wood_open', DOOR, 0.6);
        l.place(DOOR.clone(), 0); t.place(DOOR.clone().add(new THREE.Vector3(-0.5, 0, 0.5)), 0); l.look = t.look = look; l.feel({ smile: 0.5, worry: 0.3 }); t.feel({ smile: 0.3, worry: 0.4 });
        s.go(s.hold(t.walk([P(-2.05, -1.35)], 1.0)).then(() => t.face2(g.player.pos.clone())));
        s.task('Turn round', 'Somebody has come in', l.bones.head);
        await s.hold(l.walk([P(-1.15, -0.95)], 1.0)); l.face2(g.player.pos.clone());
        await s.until(() => s.facing(l.headPos(), 0.6)); s.task(null);
        // the test phone she clipped to her own line, every night
        const K = new Kit(), cube = Array.from({ length: 6 }, () => new THREE.Vector3()); g.level.probes.sample(P(-1, -0.6, 1.1), g.rig, cube);
        K.box('red_paint', 0.055, 0.2, 0.04, 0, 0, 0); K.cyl('plastic_black', 0.032, 0.028, 0.035, 0, 0.085, 0.03, Math.PI / 2); K.cyl('plastic_black', 0.032, 0.028, 0.035, 0, -0.085, 0.03, Math.PI / 2); K.tube('wire_black', [[0, -0.1, 0], [0.03, -0.2, 0.01], [-0.02, -0.3, 0], [0.02, -0.38, 0.02]], 0.004);
        const set = K.build((n) => g.level.litMaterial(n, cube)), v = new THREE.Vector3(); g.level.scene.add(set); l.setPose('reach', 0.8);
        const carry = s.every(() => { l.hand('R').getWorldPosition(v); set.position.copy(v).add(new THREE.Vector3(0, 0.03, 0)); set.rotation.y = l.yaw; });
        try {
          await s.say('l.morn.01', { actor: l, gap: 0.6 });
          s.task('Take the test phone', 'From Laura');
          await s.use('take', 'Test phone', 'Take', set, { r: 0.3, reach: 2.4 });
          s.task(null);
        } finally { carry(); set.removeFromParent(); }
        l.setPose('stand', 0.8);
        await s.lines(['e.morn.04', { gap: 0.6 }], ['l.morn.02', { actor: l, gap: 1.4 }], ['t.morn.01', { actor: t, gap: 0.5 }], ['e.morn.05', { gap: 1 }]);
        l.look = t.look = null;
        const out = DOOR.clone(); s.go(s.hold(t.walk([out], 1.0)).then(() => { t.root.visible = false; })); await s.wait(0.7); await s.hold(l.walk([out], 1.0)); l.root.visible = false;
        s.tag('door closes', DOOR.clone().setY(1.2), 2); void s.sfx('door_wood_close', DOOR, 0.6);
        await s.wait(1.6);
        j.feel({ smile: 0.5 });
        await s.say('j.morn.05', { ...J, gap: 0.8 });
        s.task('Release the Ardith line', 'The lit key on the phone. Hold.');
        await s.use('release', 'Ardith exchange', 'Release', PHONE, { r: 0.34, reach: 2.2, hold: 1.4 });
        s.task(null);
        await s.say('e.morn.06', { gap: 1.4 });
        c.cad.line = false; void s.sfx('relay', PHONE, 0.7); s.tag('click', PHONE, 1.6); await s.wait(1.8);
        s.tag('dial tone ends', RADIO, 2.4); await s.wait(3.2);
        g.ui.hud(false);
        await s.fade(1, 3); await s.wait(0.8);
        g.setGlasses(false, true);
        await s.hold(g.ui.credits());
      },
    },
  ],
};
