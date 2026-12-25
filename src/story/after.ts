import { Chapter, dress, hide } from './common';
import { P, SayOpts } from './stage';
import { transcript } from './docs';

export const after: Chapter = {
  id: 'after', title: 'After', sub: 'January 18, 9:52 p.m. Merrill County 9-1-1',
  setup(s) {
    dress(s, [], { tod: 'night', lamps: { dceil: 0.9, dtask: 1, dmon: 1 }, hearing: 1 });
    s.g.has = { glasses: false, torch: false }; s.g.setGlasses(false, true);
    s.g.player.place(s.at('seat'), 0);
    Object.assign(s.g.names, { h: 'Caller', co: 'Cody' });
  },
  beats: [
    {
      id: 'recording', label: 'After, the same call',
      async run(s) {
        const g = s.g, c = g.screens, PHONE = P(0.62, 0.74, 0.98);
        c.cad = { unit: 'AVAILABLE', rows: [], call: null, caret: true, clock: '21:52' };
        c.show('scr_cad', c.drawCad, 900, 560, 0.25); c.show('scr_map', c.drawMap, 640, 400, 0.08); c.show('scr_phone', c.drawPhone, 400, 260, 0.06); c.show('scr_radio', c.drawRadio, 400, 260, 1); c.show('scr_cad2', c.drawMap, 640, 400, 0.5);
        g.audio.setHearing(1, 0.1);
        g.player.place(s.at('seat'), 0);
        await s.fade(1, 0);
        await s.say('hn.5.01', { gap: 1.4 });
        await s.sit(s.at('seat'), 0, { s: 0.01, range: 1.45 });
        s.go(s.fade(0, 2)); await s.wait(2.2);
        g.ui.hud(true);
        s.task('Answer the phone');
        // the player is Cody now, at the console next to where she used to sit
        c.cad.ring = true; g.amb.point('ring', 'loop/ring', PHONE, 0.7, 1.4);
        await s.use('answer', '911, line 2', 'Answer', PHONE, { r: 0.34, reach: 2.2 });
        s.task(null); g.amb.stopPoint('ring', 0.05); c.cad.ring = false; c.cad.line = true; c.cad.level = 0.8; void s.sfx('key', PHONE, 0.6, { direct: true });
        c.cad.call = { live: true, rows: [['ADDRESS', 'QUERYING'], ['NAME', ''], ['CLASS', ''], ['PHONE', '308-555-0110']] };
        const tr = g.ui.transcript();
        const cody: SayOpts = { direct: true, hidden: true, gap: 0.5 }, h: SayOpts = { fx: 'phone', direct: true, gap: 0.5 };
        const L = async (id: string, who: string, o: SayOpts) => { tr.line(who, g.lineText(id).text); const on = g.subs.enabled; g.subs.enabled = false; try { await s.say(id, o); } finally { g.subs.enabled = on; } };
        try {
          await L('co.5.01', 'Cody', cody);
          await L('h.4.02', 'Caller', h);
          const back = async (right: string, wrong: string, oops: string) => { for (;;) { s.task('Say it back', 'Tell her what you heard', null); const i = await s.choose(right, wrong); if (i === 0) break; s.think(oops); await s.wait(1.6); } s.task(null); };
          await back('110 Exchange Street, Ardith', 'I can barely hear you, ma\'am', 'She came through. Every word.');
          c.cad.call.rows = [['ADDRESS', '110 EXCHANGE ST, ARDITH', true], ['NAME', 'KUCERA, H'], ['CLASS', 'RESIDENCE'], ['PHONE', '308-555-0110'], ['VERIFIED', 'CALLER 21:52']]; c.cad.pin = [0.63, 0.42];
          void s.sfx('keys', P(-0.3, 0.8, 1.1), 0.5, { direct: true });
          await L('co.5.02', 'Cody', cody);
          await L('h.4.03', 'Holly', h);
          c.cad.unit = 'EN ROUTE';
          await L('co.5.03', 'Cody', cody);
          await L('co.5.04', 'Cody', cody);
          await L('h.4.04', 'Holly', h);
          c.cad.rows = ['MALE IN WALL, PRUSS, LOWELL', 'DENISE REZEK AT LOCATION'];
          await back('There\'s a man in the wall. Denise is there.', '[inaudible]', 'Not this time.');
          await L('co.5.05', 'Cody', cody);
          await L('h.4.05', 'Holly', h);
          await L('co.5.06', 'Cody', { ...cody, gap: 1.2 });
          void s.sfx('hatch_push', PHONE, 0.4, { direct: true, fx: 'phone' }); await s.wait(1.2);
          await L('h.4.07', 'Holly', h);
          c.cad.clock = '21:57';
          await L('co.5.07', 'Cody', { ...cody, gap: 1 });
          await L('h.4.08', 'Holly', h);
          await L('co.5.08', 'Cody', cody);
          for (const n of [1, 2, 3]) { void s.sfx('sledge_' + n, PHONE, 0.5, { direct: true, fx: 'phone' }); tr.line('', '[wall breaking]'); await s.wait(1.2); }
          await s.wait(0.8);
          c.cad.unit = 'ON SCENE';
          await L('co.5.09', 'Cody', { ...cody, gap: 1.4 });
          c.cad.line = false; c.cad.call.live = false; c.cad.clock = '22:04'; void s.sfx('hangup', PHONE, 0.5, { direct: true });
          await L('co.5.10', 'Cody', { ...cody, gap: 1.6 });
        } finally { tr.done(); }
        g.ui.hud(false);
        await s.fade(1, 2.2);
      },
    },
    {
      id: 'spring', label: 'After, April',
      async run(s) {
        const g = s.g;
        await s.fade(1, 0);
        await s.hold(g.setLevel('exchange', null));
        g.names.h = 'Holly';
        const none = hide('glasses', 'bowl', 'flyer', 'parcel', 'laptop', 'toner', 'cruiser', 'purse', 'plate3', 'heater', 'sledge', 'switchboard', 'switchwall', 'phone', 'tap', 'headset', 'buttset');
        dress(s, none, { tod: 'spring', lamps: {}, hearing: 0 });
        g.world.lamp('den', 0.5, '#ffe9c8');
        g.names.da = 'Dale';
        g.has = { glasses: true, torch: false }; g.setGlasses(true, true); g.glassesLocked = true; g.flags.quietCaps = false; g.flags.truth = true;
        s.put('photo', P(3.1, 2.45, 0.792), -12); s.show('truck', true);
        const dale = await s.actor('dale');
        dale.place(P(3.4, 3.38, 0.02), 0); dale.root.rotation.y = 0; dale.setPose('table', 0); dale.feel({ worry: 0.5 }); dale.look = g.player.cam;
        g.player.place(P(3.4, 1.62), Math.PI);
        await s.hold(g.ui.card('April', '', 2.4));
        await s.sit(P(3.4, 1.62), 180, { s: 0.01, range: 1.7 });
        // facing him across the table: north
        g.player.yaw = 0; g.player.lookLimit = [0, 1.7, -0.95, 0.6];
        void s.go(g.amb.score('after', 0.45, 4));
        await s.fade(0, 3);
        g.ui.hud(true);
        s.tag('meadowlark', P(2, -2, 1.6), 3); void s.sfx('bird', P(2, -3, 2), 0.7);
        await s.wait(3.4);
        const a: SayOpts = { actor: dale };
        await s.say('da.5.01', a);
        await s.say('h.5.01', { gap: 1.2 });
        dale.feel({ sad: 0.4, worry: 0.6 });
        await s.say(g.flags.accused ? 'da.5.02r' : 'da.5.02n', { ...a, gap: 1.6 });
        dale.look = P(3.1, 2.45, 0.8);
        await s.say('da.5.03', { ...a, gap: 0.8 });
        await s.say('h.5.02', { gap: 0.6 });
        s.task('Read it to him', 'The transcript on the table');
        await s.use('tr', 'Transcript', 'Read it out loud', P(3.4, 2.4, 0.82), { r: 0.45 });
        s.task(null);
        await s.read(transcript(true), 'mono');
        await s.sit(P(3.4, 1.62), 0, { s: 0.3, range: 1.7 });
        dale.look = g.player.cam;
        await s.say('h.5.03', { gap: 1.8 });
        dale.setPose('hat', 0.01); dale.setPose('table', 1); dale.feel({ smile: 1, worry: 1, squint: 0.8 });
        await s.say('da.5.04', { ...a, gap: 2.8 });
        await s.fade(1, 1.6);
        dale.root.visible = false; s.show('truck', false);
        g.world.setTime('dusk'); g.world.lamps({ lamp: 1 }); g.amb.storm = 0.3;
        s.put('tablet', P(3.35, 2.3, 0.789), 0);
        await s.wait(1); await s.fade(0, 2);
        await s.say('hn.5.02', { gap: 1.4 });
        g.screens.show('scr_tablet', (cx, w, hh) => { cx.fillStyle = '#101317'; cx.fillRect(0, 0, w, hh); cx.fillStyle = '#fff'; cx.font = '600 34px "IBM Plex Sans"'; cx.fillText('SPEAKER 2', 36, 110); cx.fillStyle = '#b6bdc6'; cx.font = '400 22px "IBM Plex Sans"'; cx.fillText('Heard 304 times.', 36, 150); cx.strokeStyle = '#ff8a75'; cx.lineWidth = 2; cx.strokeRect(36, 220, 220, 60); cx.fillStyle = '#ff8a75'; cx.font = '600 22px "IBM Plex Sans"'; cx.fillText('Delete speaker', 60, 258); }, 512, 340, 5);
        s.nudge(7, 'Delete Speaker 2', 'On the tablet. Hold.');
        await s.use('del', 'Speaker 2', 'Delete', s.prop('tablet').node, { r: 0.3, reach: 2.4, hold: 2.2 });
        s.task(null);
        void s.sfx('chime', s.prop('tablet').node, 0.4);
        g.screens.show('scr_tablet', (cx, w, hh) => { cx.fillStyle = '#07080a'; cx.fillRect(0, 0, w, hh); }, 512, 340, 5);
        s.free();
        await s.wait(2.6);
        s.tag('room tone', P(3.4, 4.6, 1.5), 5);
        await s.wait(5.4);
        g.ui.hud(false);
        await s.fade(1, 3);
        await s.wait(0.8);
        g.setGlasses(false, true);
        await s.hold(g.ui.credits());
      },
    },
  ],
};
