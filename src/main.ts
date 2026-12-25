import './ui/style.css';
import { Game } from './game/game';
import { Director } from './story/director';
import type { LevelDef } from './core/level';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ui = document.getElementById('ui')!;
const plain = (title: string, text: string) => { ui.innerHTML = `<div class="screen veil on"><div class="panel"><h2>${title}</h2><p>${text}</p></div></div>`; };

async function boot() {
  let g: Game;
  try {
    g = new Game(canvas, ui);
  } catch {
    return plain('This needs WebGL 2', 'Your browser could not start a 3D picture. In Chrome or Edge, open Settings, then System, turn on "Use graphics acceleration when available", and restart the browser.');
  }
  if (import.meta.env.DEV && location.search.includes('level=')) {
    const { dev } = await import('./dev');
    return dev(g, new URLSearchParams(location.search));
  }
  const d = new Director(g);
  // only in the automated-test build (npm run build:qa)
  if (import.meta.env.DEV || import.meta.env.VITE_QA) Object.assign(window, { G: g, DIR: d });
  const bar = g.ui.loading('Loading');
  try {
    await g.init();
    bar.set(0.15);
    await g.setLevel('exchange', ['living'], (f) => bar.set(0.15 + f * 0.8));
  } catch (e) {
    console.error(e);
    return plain('Could not load', 'Part of the game did not download. Check your connection and reload the page.');
  }
  bar.done();
  g.engine.onContextLost = () => g.ui.fatal('The graphics driver reset. Your last checkpoint is safe.');
  g.engine.start();

  const title = async () => {
    await d.stop();
    g.input.unlock();
    g.paused = true;
    if (g.level.def.name !== 'exchange') { const b = g.ui.loading('Loading'); await g.setLevel('exchange', ['living']); b.done(); }
    g.titleShot();
    void g.amb.score('title', 0.5, 3);
    const [save, meta] = await Promise.all([g.saves.read(), g.saves.meta()]);
    const el = g.ui.title(save ? { label: save.data.label, recovered: save.recovered } : null, meta);
    // the room comes up out of black once a few frames have been drawn; whoever sets the fade next takes over
    const fade = g.engine.post.u.uFade; let v = (fade.value = 1), n = 0, t0 = 0;
    const rise = (t: number) => {
      if (fade.value !== v) return;
      if (++n > 8) { t0 ||= t; const k = Math.min(1, (t - t0) / 1600); fade.value = v = 1 - k * k * (3 - 2 * k); }
      if (v > 0) requestAnimationFrame(rise);
    };
    requestAnimationFrame(rise);
    const begin = (f: () => Promise<void>) => { void g.audio.resume(); g.ui.closeAll(); g.input.lock(); /* now, while the click still counts; loading may outlast it */ el.style.pointerEvents = 'none'; void f(); };
    g.ui.onMenu = {
      cont: () => begin(async () => { const s = await g.saves.read(); await d.play(s ? { save: s.data } : { chapter: 'prologue' }); }),
      fresh: () => begin(async () => { await g.saves.clear(); await d.play({ chapter: 'prologue' }); }),
      chapter: (id) => begin(() => d.play({ chapter: id })),
      quit: () => void title(),
    };
  };
  d.onFinished = () => void title();
  // Escape releases the pointer before the page hears about it, so losing the lock is what pauses
  g.input.onLockLost = () => g.ui.pause();
  addEventListener('visibilitychange', () => { if (document.hidden) g.ui.pause(); });
  // browsers hold audio back until the first click or key
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => void g.audio.resume(), { once: true });
  await title();
  // while the menu is up, fetch the rest: the dispatch room first, then every other room of the exchange
  void (async () => {
    const files: string[] = [];
    for (const n of ['dispatch', 'exchange']) { const l = await g.assets.json<LevelDef>(`levels/${n}.json`); files.push('levels/' + l.collision, ...l.zones.flatMap((z) => [z.glb, ...z.lm].map((f) => 'levels/' + f)), ...(l.tex ?? [])); }
    g.assets.prefetch([...new Set(files)]);
  })().catch(() => {});
}
void boot();
