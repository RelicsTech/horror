import * as THREE from 'three';
import type { Chapter } from './common';
import { dress } from './common';
import { P, Stage } from './stage';

const PHONE = P(0.62, 0.74, 0.98), CAD = P(-0.32, 0.8, 1.16), RADIO = P(1.15, 0.6, 1.0), EAR = P(0.2, 0.1, 1.2);
const phone = { at: PHONE, fx: 'phone' as const, direct: true, plain: true };

async function answer(s: Stage) {
  const c = s.g.screens.cad;
  c.ring = true; c.line = false;
  s.g.amb.point('ring', 'loop/ring', PHONE, 0.7, 1.4);
  s.g.ui.hud(true);
  s.task('Answer the phone', 'Look at it, then click or press E');
  await s.use('answer', '911, line 2', 'Answer', PHONE, { r: 0.34, reach: 2.2 });
  s.task(null);
  s.g.amb.stopPoint('ring', 0.05);
  void s.sfx('key', PHONE, 0.6, { direct: true });
  c.ring = false; c.line = true;
}
/** Say it back: pick what you just heard. The computer already has it; this is for the caller. */
async function sayBack(s: Stage, right: string, wrong: string[], note: string) {
  const o = [right, ...wrong].map((t, i) => ({ t, k: (i * 7 + 3) % 5 })).sort((a, b) => a.k - b.k);
  for (;;) {
    s.task('Say it back', 'Pick what the caller just told you', null);
    const i = await s.choose(...o.map((x) => x.t));
    if (o[i].t === right) break;
    s.think(note);
    await s.wait(1.4);
  }
  s.task(null);
}

export const prologue: Chapter = {
  id: 'prologue', title: 'Console 3', sub: 'November 12, 2024. 1:34 a.m.',
  setup(s) {
    dress(s, [], { tod: 'night', lamps: { dceil: 1, dtask: 1, dmon: 1 }, hearing: 1 });
    s.g.has = { glasses: false, torch: false };
    s.g.setGlasses(false, true);
    s.g.player.place(s.at('seat'), 0);
    const c = s.g.screens;
    c.cad = { unit: 'ON SCENE', rows: [], call: { live: false, rows: [['LOCATION', 'HWY 30 / MILE 291'], ['TYPE', 'LIVESTOCK IN ROAD'], ['UNIT', '4-12'], ['CLEARED', '01:34']] }, caret: true, clock: '01:34' };
  },
  beats: [
    {
      id: 'shift',
      async run(s) {
        const g = s.g, c = g.screens, cody = await s.actor('cody');
        c.show('scr_cad', c.drawCad, 900, 560, 0.25); c.show('scr_map', c.drawMap, 640, 400, 0.08); c.show('scr_phone', c.drawPhone, 400, 260, 0.06); c.show('scr_radio', c.drawRadio, 400, 260, 1); c.show('scr_cad2', c.drawMap, 640, 400, 0.5);
        cody.place(s.at('cody'), s.yaw('cody')).setPose('aside', 0); cody.look = g.player.cam;
        const seat = s.at('seat');
        await s.sit(seat, 0, { s: 0.01, range: 1.45 });
        s.go(s.fade(0, 3));
        await s.wait(1.2);
        await s.say('ib.p.01', { at: RADIO, fx: 'radio', direct: true });
        void s.sfx('radio_click', RADIO, 0.4, { direct: true });
        c.cad.unit = 'AVAILABLE';
        await s.say('h.p.01');
        cody.feel({ worry: 0.4, smile: 0.3 });
        await s.say('co.p.01', { actor: cody });
        await s.say('h.p.02');
        cody.feel({ smile: 0.9, squint: 0.4 });
        await s.say('co.p.02', { actor: cody, gap: 2.2 });
        cody.feel({ up: 0.3 });
        await s.lines(['co.p.03', { actor: cody }], ['h.p.03', { gap: 0.8 }], ['h.p.04', { gap: 1.2 }]);
        cody.feel({});
        cody.look = P(1.75, 0.95, 1.1);
        await answer(s);
        g.flags.walter = true;
      },
    },
    {
      id: 'walter', label: 'Console 3',
      async run(s) {
        const g = s.g, c = g.screens, cody = await s.actor('cody');
        restage(s, cody);
        await s.sit(s.at('seat'), 0, { s: 0.01, range: 1.45 });
        await s.fade(0, 0.6);
        c.cad.line = true; c.cad.clock = '01:41'; c.cad.rows = []; c.cad.level = 0.9;
        c.cad.call = { live: true, rows: [['ADDRESS', 'QUERYING'], ['NAME', ''], ['CLASS', 'RESIDENCE'], ['PHONE', '308-555-0177']] };
        await s.say('h.p.05', { gap: 0.6 });
        s.go(s.wait(2.4).then(() => { c.cad.pin = [0.66, 0.86]; }));
        await s.say('wa.p.01', phone);
        await sayBack(s, '441 Road 9', ['414 Road 9', '441 Road 19'], "That's not what he said.");
        c.cad.call.rows = [['ADDRESS', '441 ROAD 9', true], ['NAME', 'DIETZ, W + M'], ['CLASS', 'RESIDENCE'], ['PHONE', '308-555-0177'], ['VERIFIED', 'CALLER 01:41']];
        void s.sfx('keys', CAD, 0.5, { direct: true });
        await s.lines('h.p.06', ['wa.p.02', phone], 'h.p.07', ['wa.p.03', phone]);
        c.cad.rows = ['O2 CONCENTRATOR ALARM', 'PT BREATHING NORMAL'];
        await s.lines('h.p.08', ['wa.p.04', phone]);
        await sayBack(s, "Yellow's just the filter", ['Turn the machine off', "I'm sending an ambulance"], "He's in his pajamas, and she's laughing at him. Yellow is the filter.");
        c.cad.rows.push('YELLOW LT = FILTER');
        await s.lines('h.p.09', ['wa.p.05', { ...phone, gap: 0.5 }], 'h.p.10');
        c.cad.rows.push('RESOLVED BY PHONE');
        c.cad.line = false; c.cad.call.live = false; c.cad.pin = undefined;
        void s.sfx('hangup', PHONE, 0.5, { direct: true });
        await s.wait(1);
        cody.look = g.player.cam; cody.setPose('aside', 1.2);
        await s.lines(['co.p.04', { actor: cody }], ['h.p.11', { gap: 1.6 }]);
        // her left ear goes, and comes most of the way back
        void s.sfx('ear_pop', undefined, 0.5, { direct: true });
        g.audio.setHearing(0.42, 0.5); g.audio.tinnitus(0.012);
        await s.wait(1.8);
        await s.say('h.p.12');
        g.audio.setHearing(0.8, 2.5);
        cody.feel({ worry: 0.7 });
        await s.lines(['co.p.05', { actor: cody, plain: true }], 'h.p.13');
        await s.wait(1.5);
      },
    },
    {
      id: 'call', label: 'Console 3',
      async run(s) {
        const g = s.g, c = g.screens, cody = await s.actor('cody'), u = g.engine.post.u;
        restage(s, cody);
        cody.look = P(1.75, 0.95, 1.1); cody.feel({});
        await s.sit(s.at('seat'), 0, { s: 0.01, range: 1.45 });
        g.audio.setHearing(0.8, 0.1); g.audio.tinnitus(0.006);
        await s.fade(0, 0.5);
        c.cad.clock = '01:52'; c.cad.call = null; c.cad.rows = [];
        await s.wait(1.2);
        await answer(s);
        c.cad.level = 0.35; c.cad.clock = '01:52';
        c.cad.call = { live: true, rows: [['ADDRESS', 'QUERYING'], ['NAME', ''], ['CLASS', ''], ['PHONE', '308-555-0110']] };
        s.go(s.wait(3.5).then(() => { c.cad.call!.rows = [['ADDRESS', '110 EXCHANGE ST, ARDITH', true], ['NAME', 'ARDITH VILLAGE OF'], ['CLASS', 'BUSINESS'], ['PHONE', '308-555-0110'], ['VERIFIED', 'NOT VERIFIED']]; c.cad.pin = [0.63, 0.42]; }));
        g.amb.point('line', 'loop/line', EAR, 0.5, 1);
        await s.say('h.p.14', { gap: 0.4 });
        const de = (id: string, text: string, h: number) => { g.audio.setHearing(h, 1.4); return s.say(id, { ...phone, direct: false, text, gain: 0.8 }); };
        await de('de.p.01', "I'm at [inaudible] [inaudible]", 0.42);
        s.task('Say it back', 'As much of it as you caught', null);
        const i = await s.choose("You're at [        ]", '[        ]', 'You are where?');
        s.task(null);
        void i;
        await s.say('h.p.15');
        c.cad.rows = ['FEMALE, WHISPERING', 'CONNECTION POOR'];
        await de('de.p.02', "No. He'll [inaudible] me. There's [inaudible]", 0.32);
        await s.say('h.p.16');
        await de('de.p.03', 'My husband [inaudible] [inaudible]', 0.24);
        c.cad.rows.push('MENTIONS HUSBAND');
        g.audio.tinnitus(0.014);
        await s.say('h.p.17');
        await de('de.p.04', "He [inaudible] He's been [inaudible] me for months. He's [inaudible] right now.", 0.16);
        cody.look = g.player.cam; cody.feel({ worry: 1, up: 0.4 }); cody.setPose('desk', 0.5);
        void s.tween(6, (k) => { u.uPulse.value.set(0.5, 0.5, 0, 0); u.uSat.value = 0.92 - 0.5 * k; });
        g.audio.setHearing(0.08, 2);
        await s.say('h.p.18', { gap: 0.2 });
        await s.say('co.p.06', { actor: cody, text: "Holly, I've got [inaudible] to the address on the screen. [inaudible]", plain: true });
        g.audio.setHearing(0, 2); g.audio.tinnitus(0.02);
        await s.say('co.p.07', { actor: cody, text: '[inaudible]', plain: true, gap: 1.5 });
        c.cad.line = false; c.cad.call!.live = false; c.cad.rows.push('LINE OPEN 0:41', 'DISCONNECT, CALLER END');
        g.amb.stopPoint('line', 0.1);
        await s.wait(1.4);
        g.ui.hud(false);
        await s.fade(1, 2.4);
        g.audio.tinnitus(g.settings.tinnitus ? 0.0035 : 0);
        cody.root.visible = false;
        u.uSat.value = 0.92;
        await s.wait(0.8);
        await s.say('hn.p.01', { gap: 1 });
        await s.say('hn.p.02', { gap: 1.8 });
        await s.hold(g.ui.card('[inaudible]', '', 4));
      },
    },
  ],
};
function restage(s: Stage, cody: { place: (p: THREE.Vector3, y: number) => any }) {
  const c = s.g.screens;
  c.show('scr_cad', c.drawCad, 900, 560, 0.25); c.show('scr_map', c.drawMap, 640, 400, 0.08); c.show('scr_phone', c.drawPhone, 400, 260, 0.06); c.show('scr_radio', c.drawRadio, 400, 260, 1); c.show('scr_cad2', c.drawMap, 640, 400, 0.5);
  cody.place(s.at('cody'), s.yaw('cody')).setPose('aside', 0);
}
