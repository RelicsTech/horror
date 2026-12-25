import type { Game } from '../game/game';
import type { SaveData } from '../game/save';
import { NAMES } from './script';
import type { Chapter } from './common';
import { Cut, Stage } from './stage';
import { prologue } from './prologue';
import { thursday } from './thursday';
import { friday } from './friday';
import { saturday } from './saturday';
import { sunday } from './sunday';
import { after } from './after';

const CHAPTERS: Chapter[] = [prologue, thursday, friday, saturday, sunday, after];
const LEVEL: Record<string, string> = { prologue: 'dispatch', after: 'dispatch' };

/** Runs chapters as a list of beats, saves at the start of each one, and tells a beat again when she gets it wrong. */
export class Director {
  private stage: Stage | null = null;
  private last: SaveData | null = null;
  private run = 0;
  onFinished: () => void = () => {};
  constructor(private g: Game) { g.retry = () => this.stage?.kill(new Cut('retry')); }

  async stop() {
    this.run++;
    this.stage?.kill(new Cut('quit'));
    this.stage = null;
    this.g.playing = false;
    this.g.release(); this.g.use.clear(); this.g.caps.clear(); this.g.subs.hide(); this.g.ui.task(null); this.g.ui.clearChoice();
    this.g.audio.stopAll(0.3); this.g.amb.reset(); this.g.screens.clear(); this.g.setGlasses(false, true);
  }

  /** Begin at a chapter, or pick up from a checkpoint. Resolves when the story ends or is abandoned. */
  async play(from: { chapter: string } | { save: SaveData }) {
    await this.stop();
    const me = this.run, g = this.g;
    let ci: number, bi = 0, save: SaveData | null = null;
    if ('save' in from) { save = from.save; ci = CHAPTERS.findIndex((c) => c.id === save!.chapter); bi = save.beat; if (ci < 0 || !CHAPTERS[ci].beats[bi]) { ci = 0; bi = 0; save = null; } }
    else { ci = CHAPTERS.findIndex((c) => c.id === from.chapter); g.flags = {}; Object.assign(g.names, NAMES); }
    for (; ci < CHAPTERS.length; ci++, bi = 0) {
      const ch = CHAPTERS[ci];
      const bar = g.ui.loading(save ? 'Finding your place' : ch.title);
      g.paused = true; g.engine.post.u.uFade.value = 1; g.engine.post.u.uFadeCol.value.set('#000');
      try {
        if (save) await g.restore(save, zonesFor(save.world.level, ch), (f) => bar.set(f * 0.9));
        else await g.setLevel(LEVEL[ch.id] ?? 'exchange', ch.zones, (f) => bar.set(f * 0.9));
        if (me !== this.run) return;
        g.audio.preload(ch.id);
        bar.set(1);
      } finally { bar.done(); }
      if (me !== this.run) return;
      g.playing = true; g.paused = false; g.input.enabled = true; g.input.lock();
      void g.saves.meta({ ['seen_' + ch.id]: true });
      if (!save) {
        const s = (this.stage = new Stage(g));
        try {
          await ch.setup(s);
          g.ui.hud(false);
          if (ch.id !== 'after') g.player.canMove = g.player.canLook = false;
          await s.hold(g.ui.card(ch.title, ch.sub, ch.id === 'prologue' ? 3.4 : 2.8));
        } catch (e) { if (e instanceof Cut) return; throw e; }
        g.release();
      }
      for (; bi < ch.beats.length; bi++) {
        const beat = ch.beats[bi];
        if (!save) { this.last = g.snapshot(ch.id, bi, beat.label ?? ch.title); await g.saves.write(this.last); if (bi) g.ui.saved(); } else this.last = save;
        save = null;
        for (;;) {
          if (me !== this.run) return;
          const s = (this.stage = new Stage(g));
          g.release(); keepBasics(g);
          try { await beat.run(s); s.kill(new Cut('quit')); break; }
          catch (e) {
            if (!(e instanceof Cut)) { console.error(e); g.ui.fatal('Something in this scene went wrong. Your last checkpoint is safe.'); return; }
            if (e.why === 'quit' || me !== this.run) return;
            await this.again(zonesFor(this.last!.world.level, ch));
          }
        }
        this.tidy();
      }
      g.actors.hide();
    }
    await g.saves.meta({ finished: true });
    await g.saves.clear();
    await this.stop();
    this.onFinished();
  }

  private tidy() { const g = this.g; g.use.clear((u) => g.doors.all.has(u.id)); g.ui.task(null); g.ui.clearChoice(); }

  /** "No. That's not how it went." */
  private async again(zones: string[]) {
    const g = this.g, s = (this.stage = new Stage(g));
    this.tidy(); g.release(); g.caps.clear(); g.subs.hide(); g.audio.stopAll(0.3); g.amb.reset(); g.ui.hud(false);
    g.player.canMove = g.player.canLook = false;
    try {
      await s.fade(1, 0.15);
      await s.say(g.flags.failLine ?? 'hn.f.03', { gap: 0.7 });
      const keep = { failed: true };
      g.actors.hide();
      await g.restore(this.last!, zones);
      Object.assign(g.flags, keep);
      g.engine.post.u.uFade.value = 1;
    } catch (e) { if (!(e instanceof Cut)) throw e; }
  }
}
const zonesFor = (level: string, ch: Chapter) => (level === 'dispatch' ? ['room'] : ch.zones.includes('room') ? ['living'] : ch.zones);
function keepBasics(g: Game) { g.flags.quietCaps = false; g.amb.stopPoints(); g.engine.post.u.uFadeCol.value.set('#000'); }
