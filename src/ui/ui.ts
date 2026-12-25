import type { Game } from '../game/game';
import type { Usable } from '../game/interact';
import { DEFAULTS, Settings } from '../game/settings';
import { url } from '../core/assets';

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
};
export const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);


/** Everything drawn over the picture. HTML, so text stays sharp, scalable and readable by assistive tech. */
export class Ui {
  private promptEl = h('div', 'prompt', '<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="3"/><circle class="p" cx="22" cy="22" r="18" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="113.1" stroke-dashoffset="113.1"/></svg><span></span>');
  private ring = this.promptEl.querySelector('.p') as SVGCircleElement;
  private promptTxt = this.promptEl.querySelector('span')!;
  readonly taskEl = h('div', 'task');
  private saveEl = h('div', 'save', 'Checkpoint');
  private cardEl = h('div', 'card');
  private stack: HTMLElement[] = [];
  private lastPrompt = '';
  /** set by main */
  onMenu: { cont: () => void; fresh: () => void; quit: () => void; chapter: (id: string) => void } = null!;
  resumeGame: () => void = () => {};

  constructor(private g: Game, private root: HTMLElement) {
    root.append(this.promptEl, this.taskEl, this.saveEl, this.cardEl);
    this.hud(false);
    // text is laid out for a 1500 x 860 window and grows with bigger ones
    const fit = () => document.documentElement.style.setProperty('--ui', Math.min(2.6, Math.max(1, Math.min(innerWidth / 1500, innerHeight / 860))).toFixed(3));
    addEventListener('resize', fit); fit();
  }

  applyText(s: Settings) {
    document.documentElement.style.setProperty('--cap', String(s.captionSize));
    this.root.classList.toggle('capbg', s.captionBg);
    document.body.classList.toggle('readable', s.dyslexic);
  }

  // ---------------------------------------------------------------- HUD
  private hudOn = false;
  /** a menu or a sheet of paper is in front of the game */
  private covered = false;
  hud(on: boolean) { this.hudOn = on; this.covered = false; this.showHud(); }
  /** Hides, never forgets: the goal has to be there again when the paper is put down. */
  private showHud() {
    const on = this.hudOn && !this.covered;
    this.root.classList.toggle('nohud', !on);
    this.promptEl.classList.toggle('hide', !on);
  }
  prompt(u: Usable | null, prog: number) {
    const key = u ? `${u.label}|${u.verb}|${u.hold ? 1 : 0}` : '';
    if (key !== this.lastPrompt) {
      this.lastPrompt = key;
      this.promptEl.classList.toggle('on', !!u);
      this.promptEl.classList.toggle('hold', !!u?.hold);
      if (u) this.promptTxt.innerHTML = `<em>${esc(u.label)}</em><i>${u.hold ? 'Hold: ' : ''}${esc(u.verb)}</i>`;
    }
    if (u?.hold) this.ring.style.strokeDashoffset = String(113.1 * (1 - prog / u.hold));
  }
  task(text: string | null, sub = '', tip = false) {
    if (!text) return this.taskEl.classList.remove('on');
    const fresh = !this.taskEl.classList.contains('on') || this.taskEl.dataset.t !== text;
    this.taskEl.dataset.t = text;
    this.taskEl.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : '') + (tip ? '<small class="tip"><kbd>Tab</kbd>Show me where</small>' : '');
    this.taskEl.classList.add('on');
    if (fresh) this.taskPulse();
  }
  /** Catch the eye once. */
  taskPulse() { this.taskEl.animate([{ borderLeftWidth: '9px', filter: 'brightness(1.5)' }, { borderLeftWidth: '2px', filter: 'none' }], { duration: 1400, easing: 'ease-out' }); }
  private clickEl: HTMLElement | null = null;
  needClick(on: boolean) {
    if (on === !!this.clickEl) return;
    if (on) this.root.append((this.clickEl = h('div', 'needclick', 'Click to look around')));
    else { this.clickEl!.remove(); this.clickEl = null; }
  }
  saved() {
    this.saveEl.classList.add('on');
    setTimeout(() => this.saveEl.classList.remove('on'), 1900);
  }
  async card(title: string, sub: string, hold = 3) {
    this.cardEl.innerHTML = `<div><h2>${esc(title)}</h2><p>${esc(sub)}</p></div>`;
    this.cardEl.classList.add('on');
    await this.sleep(hold * 1000);
    this.cardEl.classList.remove('on');
    await this.sleep(900);
  }
  sleep(ms: number) { return new Promise<void>((r) => setTimeout(r, ms)); }

  // ---------------------------------------------------------------- screens
  private open(el: HTMLElement) {
    this.root.append(el);
    this.stack.push(el);
    void el.offsetWidth;
    el.classList.add('on');
    (el.querySelector('[autofocus],button') as HTMLElement | null)?.focus({ preventScroll: true });
    return el;
  }
  private close(el: HTMLElement) {
    this.stack = this.stack.filter((x) => x !== el);
    el.classList.remove('on');
    el.style.pointerEvents = 'none';
    setTimeout(() => el.remove(), 480);
    (this.stack[this.stack.length - 1]?.querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true });
  }
  /** A menu page over another screen: Escape goes back one step. */
  private page(el: HTMLElement) {
    const key = (e: KeyboardEvent) => {
      if (!el.isConnected || !this.stack.includes(el)) removeEventListener('keydown', key);
      else if (e.code === 'Escape' && this.stack[this.stack.length - 1] === el) { removeEventListener('keydown', key); this.close(el); }
    };
    addEventListener('keydown', key);
    this.open(el);
  }
  closeAll() { for (const e of [...this.stack]) this.close(e); }
  get busy() { return this.stack.length > 0; }

  /** Freeze play, show something that needs a cursor, then give control back. */
  private modal() {
    this.g.input.enabled = false;
    this.g.input.release();
    this.g.input.unlock();
    this.covered = true;
    this.showHud();
  }
  private unmodal() {
    this.g.input.enabled = true;
    this.g.input.lock();
    this.covered = false;
    this.showHud();
  }

  loading(text: string) {
    const el = this.open(h('div', 'screen load', `<div><p>${esc(text)}</p><span><i></i></span></div>`));
    const bar = el.querySelector('i')!, p = el.querySelector('p')!;
    return { set: (f: number, t?: string) => { bar.style.width = `${Math.round(f * 100)}%`; if (t) p.textContent = t; }, done: () => this.close(el), el };
  }

  title(save: { label: string; recovered: boolean } | null, meta: Record<string, any>) {
    const el = h('div', 'screen title');
    el.innerHTML = `<h1><i>[</i>inaudible<i>]</i></h1><nav></nav><footer>Headphones recommended</footer>`;
    const nav = el.querySelector('nav')!;
    const add = (t: string, f: () => void, note = '') => {
      const b = h('button', '', esc(t));
      b.onclick = f;
      const w = h('div'); w.append(b); if (note) w.append(h('small', '', esc(note)));
      nav.append(w);
    };
    if (save) add('Continue', () => this.onMenu.cont(), save.label + (save.recovered ? ' (last save was damaged, using the one before)' : ''));
    add('New game', () => (save ? this.confirm('Start again?', 'This replaces your current checkpoint.', 'Start again', () => this.onMenu.fresh()) : this.onMenu.fresh()));
    if (meta.finished) add('Chapters', () => this.chapters());
    add('Settings', () => this.settings());
    add('Controls', () => this.controls());
    add('About', () => this.about());
    this.open(el);
    return el;
  }
  private confirm(t: string, body: string, yes: string, f: () => void) {
    const el = h('div', 'screen veil', `<div class="panel" style="width:min(calc(460px * var(--ui)),92vw)"><h2>${esc(t)}</h2><p>${esc(body)}</p><div class="menu"></div></div>`);
    const m = el.querySelector('.menu')!;
    const a = h('button', '', esc(yes)), b = h('button', '', 'Go back');
    a.onclick = () => { this.close(el); f(); };
    b.onclick = () => this.close(el);
    m.append(b, a);
    this.page(el);
  }
  private chapters() {
    const el = h('div', 'screen veil', `<div class="panel" style="width:min(calc(460px * var(--ui)),92vw)"><h2>Chapters</h2><div class="menu"></div></div>`);
    const m = el.querySelector('.menu')!;
    for (const [id, n] of [['cut', 'The Cut'], ['exc', 'The Exchange'], ['rt2', 'Route 2'], ['end', 'The Other End'], ['brg', 'Mill Creek'], ['morn', 'Morning']]) {
      const b = h('button', '', n); b.onclick = () => { this.close(el); this.onMenu.chapter(id); }; m.append(b);
    }
    const b = h('button', '', 'Go back'); b.style.marginTop = '14px'; b.onclick = () => this.close(el); m.append(b);
    this.page(el);
  }

  pause() {
    if (this.g.paused || !this.g.playing || this.busy) return;
    this.g.paused = true;
    this.modal();
    this.g.audio.suspend(true);
    const el = h('div', 'screen veil', `<div class="panel" style="width:min(calc(460px * var(--ui)),92vw)"><h2>Paused</h2>${this.g.guide.text ? `<div class="goal">${esc(this.g.guide.text)}${this.g.guide.sub ? `<small>${esc(this.g.guide.sub)}</small>` : ''}</div>` : ''}<div class="menu"></div></div>`);
    const m = el.querySelector('.menu')!;
    const back = () => { this.close(el); removeEventListener('keydown', key); this.g.audio.suspend(false); this.g.paused = false; this.unmodal(); };
    // Chrome refuses to re-lock the pointer for a moment after Escape releases it, so ignore Escape briefly
    const t0 = performance.now();
    const key = (e: KeyboardEvent) => { if (e.code === 'Escape' && this.stack[this.stack.length - 1] === el && performance.now() - t0 > 1300) back(); };
    addEventListener('keydown', key);
    const add = (t: string, f: () => void) => { const b = h('button', '', t); b.onclick = f; m.append(b); };
    add('Resume', back);
    add('Settings', () => this.settings());
    add('Controls', () => this.controls());
    add('Quit to title', () => { this.close(el); removeEventListener('keydown', key); this.g.audio.suspend(false); this.onMenu.quit(); });
    this.open(el);
  }

  controls() {
    const el = h('div', 'screen veil', `<div class="panel" style="width:min(calc(860px * var(--ui)),92vw)"><h2>Controls</h2><div class="pair"><div><h3>On foot</h3><div class="keys">
      <kbd>W A S D</kbd><span>Walk</span><kbd>Mouse</kbd><span>Look</span><kbd>Click or E</kbd><span>Use, pick up, hold</span><kbd>Shift</kbd><span>Walk faster</span>
      <kbd>C</kbd><span>Crouch, where there is reason to</span><kbd>G</kbd><span>Glasses on or off</span><kbd>F</kbd><span>Flashlight</span><kbd>Tab</kbd><span>What to do next, and where</span><kbd>Esc</kbd><span>Pause</span></div></div><div><h3>In the truck</h3><div class="keys"><kbd>W</kbd><span>Go</span><kbd>S</kbd><span>Brake, then reverse</span><kbd>A D</kbd><span>Steer</span><kbd>Space</kbd><span>Handbrake</span><kbd>E</kbd><span>Get in or out, when stopped</span><kbd>R</kbd><span>Back onto the road, when stuck</span></div></div></div><div class="foot"><button>Go back</button></div></div>`);
    (el.querySelector('.foot button') as HTMLElement).onclick = () => this.close(el);
    this.page(el);
  }
  about() {
    const el = h('div', 'screen veil', `<div class="panel" style="width:min(calc(640px * var(--ui)),92vw)"><h2>About</h2><p>One night, one job, one building. A line technician who cannot hear switches an old telephone exchange back on, and somebody calls.</p><p>Contains: a woman held captive, threat, a car chase, and a blow heard but not seen. There are no jump-scare screams.</p><p>Every sound that matters is captioned. The game can be played to the end without hearing any of it. Text size, caption backgrounds, unfiltered dialogue and a gentler version of the hardest scenes are in Settings under Access.</p><p>All voices are original and computer-generated from written descriptions. They imitate nobody. Scanned props and materials are CC0, from Poly Haven and MakeHuman.</p><div class="foot"><button>Go back</button></div></div>`);
    (el.querySelector('.foot button') as HTMLElement).onclick = () => this.close(el);
    this.page(el);
  }

  settings() {
    const s = this.g.settings;
    const el = h('div', 'screen veil', `<div class="panel"><h2>Settings</h2><div class="tabs" role="tablist"></div><div class="rows"></div><div class="foot"><button class="b">Go back</button><button class="r">Reset to defaults</button></div></div>`);
    const tabs = el.querySelector('.tabs')!, rows = el.querySelector('.rows')!;
    type R = [keyof Settings, string, string, 'pct' | 'bool' | [number, number, number, (v: number) => string] | string[]];
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    const P: Record<string, R[]> = {
      Sound: [['master', 'Overall', '', 'pct'], ['voice', 'Voices', '', 'pct'], ['sfx', 'Effects', '', 'pct'], ['amb', 'Rooms and weather', '', 'pct'], ['music', 'Music', '', 'pct'], ['tinnitus', 'Tinnitus', "The faint ringing in Erin's ears.", 'bool']],
      Picture: [['quality', 'Quality', 'Shadow detail and edge smoothing.', ['low', 'medium', 'high']], ['resolution', 'Picture resolution', 'The intended look is 70%. Lower it for more speed.', [0.4, 1, 0.05, pct]], ['brightness', 'Brightness', 'Dark corners should be just readable.', [0.7, 1.5, 0.05, pct]], ['fov', 'Field of view', '', [55, 90, 1, (v) => `${v}°`]], ['shadows', 'Flashlight shadows', '', 'bool'], ['grain', 'Film grain', '', 'bool'], ['fpsCap', 'Frame rate limit', '', [0, 144, 12, (v) => (v < 24 ? 'None' : `${v}`)]]],
      Controls: [['sensitivity', 'Mouse sensitivity', '', [0.2, 3, 0.05, (v) => v.toFixed(2)]], ['invertY', 'Invert up and down', '', 'bool'], ['bob', 'Head movement', '', 'bool']],
      Access: [['guide', 'Objective marker', 'Auto points the way when a goal is new, when you seem stuck, and when you press Tab. Off leaves only Tab.', ['off', 'auto', 'always']], ['subtitles', 'Subtitles', 'Narration and speech. Captions from the glasses are part of the game and always shown.', 'bool'], ['captionSize', 'Text size', '', [0.8, 1.8, 0.05, pct]], ['captionBg', 'Text background', '', 'bool'], ['clearDialogue', 'Unfiltered dialogue', "Hear every voice clearly, not as Erin would.", 'bool'], ['easyLook', 'Gentler danger', 'More forgiving when you must not be seen, and when somebody is after you.', 'bool'], ['dyslexic', 'Plainer typeface', '', 'bool']],
    };
    const draw = (tab: string) => {
      tabs.innerHTML = ''; rows.innerHTML = '';
      for (const t of Object.keys(P)) { const b = h('button', '', t); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(t === tab)); b.onclick = () => draw(t); tabs.append(b); }
      for (const [k, name, note, type] of P[tab]) {
        const r = h('div', 'row', `<label>${esc(name)}${note ? `<small>${esc(note)}</small>` : ''}</label><div class="ctl"></div>`), c = r.querySelector('.ctl')!;
        const put = (v: any) => { (s as any)[k] = v; this.g.applySettings(); };
        if (type === 'bool' || Array.isArray(type) && typeof type[0] === 'string') {
          const opts: [string, any][] = type === 'bool' ? [['Off', false], ['On', true]] : (type as string[]).map((x) => [x[0].toUpperCase() + x.slice(1), x]);
          const seg = h('div', 'seg');
          for (const [n, v] of opts) { const b = h('button', '', n); b.setAttribute('aria-pressed', String(s[k] === v)); b.setAttribute('aria-label', `${name}: ${n}`); b.onclick = () => { put(v); seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; seg.append(b); }
          c.append(seg);
        } else {
          const [lo, hi, st, f] = type === 'pct' ? ([0, 1, 0.05, pct] as const) : (type as [number, number, number, (v: number) => string]);
          const i = h('input'), o = h('output', '', f(s[k] as number));
          i.type = 'range'; i.min = String(lo); i.max = String(hi); i.step = String(st); i.value = String(s[k]); i.setAttribute('aria-label', name);
          i.oninput = () => { put(k === 'fpsCap' && +i.value < 24 ? 0 : +i.value); o.textContent = f(+i.value); };
          c.append(i, o);
        }
        rows.append(r);
      }
      if (tab === 'Picture' && document.fullscreenEnabled) {
        const r = h('div', 'row', '<label>Full screen</label><div class="ctl"><div class="seg"></div></div>'), seg = r.querySelector('.seg')!;
        const mark = () => seg.querySelectorAll('button').forEach((x, i) => x.setAttribute('aria-pressed', String(!!document.fullscreenElement === !!i)));
        for (const [n, f] of [['Off', () => document.fullscreenElement && document.exitFullscreen()], ['On', () => document.documentElement.requestFullscreen()]] as const) {
          const b = h('button', '', n); b.setAttribute('aria-label', `Full screen: ${n}`);
          b.onclick = async () => { try { await f(); } catch { /* the browser said no; the switch shows the truth */ } mark(); }; seg.append(b);
        }
        document.onfullscreenchange = mark; mark(); rows.prepend(r);
      }
    };
    draw('Sound');
    (el.querySelector('.b') as HTMLElement).onclick = () => this.close(el);
    (el.querySelector('.r') as HTMLElement).onclick = () => { Object.assign(s, DEFAULTS); this.g.applySettings(); draw('Sound'); };
    this.page(el);
  }

  // ---------------------------------------------------------------- in-story interfaces
  /** A sheet of paper. Resolves when it is put down. */
  read(html: string, cls = ''): Promise<void> {
    return new Promise((res) => {
      this.modal();
      const el = h('div', 'screen doc', `<div class="sheet ${cls}" tabindex="0" autofocus>${html}</div><div class="hint">Click, or press E, to put it down</div>`);
      const t0 = performance.now();
      const out = (e: Event) => {
        if (performance.now() - t0 < 350 || (e instanceof KeyboardEvent && !['KeyE', 'Escape', 'Enter', 'Space'].includes(e.code))) return;
        el.removeEventListener('click', out); removeEventListener('keydown', out);
        this.close(el); this.unmodal(); res();
      };
      el.addEventListener('click', out); addEventListener('keydown', out);
      this.open(el);
    });
  }

  credits(): Promise<void> {
    return new Promise((res) => {
      this.modal();
      const el = h('div', 'screen credits', `<div class="roll"><h1>inaudible</h1>
        <h4>Erin Walsh</h4><p>who picked up</p><h4>Laura Carter</h4><p>who kept trying</p><h4>Tom Carter</h4><p>who kept looking</p><h4>Jess Nolan, Ben Ortiz</h4><p>who came back</p>
        <h4>Written, designed, built, lit, scored and directed by</h4><p>Claude, for Relics</p>
        <h4>Voices</h4><p>Original synthetic performances, designed from written descriptions with VoxCPM2 (Apache 2.0). No real person's voice was used or imitated.</p>
        <h4>Scanned materials and props</h4><p>Poly Haven, CC0</p><h4>Recorded sounds and instruments</h4><p>Freesound contributors, via FSD50K, CC0</p><h4>People</h4><p>MakeHuman community assets, CC0</p><h4>Made with</h4><p>three.js, three-mesh-bvh, Blender, IBM Plex, Libre Caslon</p>
        <h4 style="margin-top:16vh">If something is wrong and you cannot speak, many places let you text the emergency number.<br>If you can only whisper, whisper the address first.</h4><div style="height:40vh"></div></div><div class="hint">Press Escape to skip</div>`);
      this.open(el);
      const roll = el.querySelector('.roll') as HTMLElement;
      const a = roll.animate([{ transform: 'translateY(0)' }, { transform: `translateY(calc(-100% - ${innerHeight}px))` }], { duration: 62000, easing: 'linear' });
      const end = () => { removeEventListener('keydown', key); a.cancel(); this.close(el); res(); };
      const key = (e: KeyboardEvent) => { if (e.code === 'Escape') end(); };
      addEventListener('keydown', key);
      a.onfinish = end;
    });
  }
  static img(n: string) { return url('img/' + n); }

  fatal(msg: string) {
    this.root.append(h('div', 'screen veil on', `<div class="panel" style="width:min(calc(560px * var(--ui)),92vw)"><h2>The picture stopped</h2><p>${esc(msg)}</p><div class="menu"><button onclick="location.reload()">Reload the page</button></div></div>`));
  }
}
