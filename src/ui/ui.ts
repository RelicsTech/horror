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

export interface LogEntry { t: string; who?: string; text: string; key?: boolean; lo?: boolean }
export interface LogDay { name: string; entries: LogEntry[] }

/** Everything drawn over the picture. HTML, so text stays sharp, scalable and readable by assistive tech. */
export class Ui {
  private promptEl = h('div', 'prompt', '<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="3"/><circle class="p" cx="22" cy="22" r="18" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="113.1" stroke-dashoffset="113.1"/></svg><span></span>');
  private ring = this.promptEl.querySelector('.p') as SVGCircleElement;
  private promptTxt = this.promptEl.querySelector('span')!;
  private taskEl = h('div', 'task');
  private saveEl = h('div', 'save', 'Checkpoint');
  private battEl = h('div', 'batt');
  private cardEl = h('div', 'card');
  private stack: HTMLElement[] = [];
  private lastPrompt = '';
  /** set by main */
  onMenu: { cont: () => void; fresh: () => void; quit: () => void; chapter: (id: string) => void } = null!;
  resumeGame: () => void = () => {};

  constructor(private g: Game, private root: HTMLElement) {
    root.append(this.promptEl, this.taskEl, this.saveEl, this.battEl, this.cardEl);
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
    this.promptEl.classList.toggle('hide', !on || !!this.choiceEl);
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
  battery(p: number | null) {
    this.battEl.classList.toggle('on', p !== null);
    if (p !== null) { this.battEl.textContent = `Glasses ${Math.round(p)}%`; this.battEl.classList.toggle('low', p < 25); }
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
    for (const [id, n] of [['prologue', 'Console 3'], ['thursday', 'Thursday'], ['friday', 'Friday'], ['saturday', 'Saturday'], ['sunday', 'Sunday'], ['after', 'After']]) {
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
    const el = h('div', 'screen veil', `<div class="panel" style="width:min(calc(560px * var(--ui)),92vw)"><h2>Controls</h2><div class="keys">
      <kbd>W A S D</kbd><span>Walk</span><kbd>Mouse</kbd><span>Look</span><kbd>Click or E</kbd><span>Use, pick up, hold</span><kbd>Shift</kbd><span>Walk faster</span>
      <kbd>C</kbd><span>Crouch, where there is room to</span><kbd>G</kbd><span>Glasses on or off</span><kbd>F</kbd><span>Flashlight</span><kbd>Tab</kbd><span>What to do next, and where</span><kbd>1 2 3</kbd><span>Choose what to say</span><kbd>Esc</kbd><span>Pause</span></div><div class="foot"><button>Go back</button></div></div>`);
    (el.querySelector('.foot button') as HTMLElement).onclick = () => this.close(el);
    this.page(el);
  }
  about() {
    const el = h('div', 'screen veil', `<div class="panel" style="width:min(calc(640px * var(--ui)),92vw)"><h2>About</h2><p>A story about a woman who was paid to listen, and a man who wasn't.</p><p>Contains: a stalker, the death of a woman (not shown), abduction, threat, and grief. There are no jump-scare screams.</p><p>Every sound that matters is captioned. The game can be played to the end without hearing any of it. Text size, caption backgrounds, unfiltered dialogue and a gentler version of the hardest scenes are in Settings under Access.</p><p>All voices are original and computer-generated from written descriptions. They imitate nobody. Scanned props and materials are CC0, from Poly Haven and MakeHuman.</p><div class="foot"><button>Go back</button></div></div>`);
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
      Sound: [['master', 'Overall', '', 'pct'], ['voice', 'Voices', '', 'pct'], ['sfx', 'Effects', '', 'pct'], ['amb', 'Rooms and weather', '', 'pct'], ['music', 'Music', '', 'pct'], ['tinnitus', 'Tinnitus', "The faint ringing in Holly's ears.", 'bool']],
      Picture: [['quality', 'Quality', 'Shadow detail and edge smoothing.', ['low', 'medium', 'high']], ['resolution', 'Picture resolution', 'The intended look is 70%. Lower it for more speed.', [0.4, 1, 0.05, pct]], ['brightness', 'Brightness', 'Dark corners should be just readable.', [0.7, 1.5, 0.05, pct]], ['fov', 'Field of view', '', [55, 90, 1, (v) => `${v}°`]], ['shadows', 'Flashlight shadows', '', 'bool'], ['grain', 'Film grain', '', 'bool'], ['fpsCap', 'Frame rate limit', '', [0, 144, 12, (v) => (v < 24 ? 'None' : `${v}`)]]],
      Controls: [['sensitivity', 'Mouse sensitivity', '', [0.2, 3, 0.05, (v) => v.toFixed(2)]], ['invertY', 'Invert up and down', '', 'bool'], ['bob', 'Head movement', '', 'bool']],
      Access: [['guide', 'Objective marker', 'Auto points the way when a goal is new, when you seem stuck, and when you press Tab. Off leaves only Tab.', ['off', 'auto', 'always']], ['subtitles', 'Subtitles', 'Narration and speech. Captions from the glasses are part of the game and always shown.', 'bool'], ['captionSize', 'Text size', '', [0.8, 1.8, 0.05, pct]], ['captionBg', 'Text background', '', 'bool'], ['clearDialogue', 'Unfiltered dialogue', "Hear every voice clearly, not through Holly's hearing loss.", 'bool'], ['easyLook', 'Gentler composure', 'More forgiving when you must not react, and when you must not be seen.', 'bool'], ['dyslexic', 'Plainer typeface', '', 'bool']],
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
  /** Spoken choice. The world keeps running; number keys or the mouse. */
  choose(opts: string[]): Promise<number> {
    return new Promise((res) => {
      const el = h('div', 'choice');
      const pick = (i: number) => { removeEventListener('keydown', key); this.clearChoice(); this.g.input.enabled = true; this.g.input.lock(); res(i); };
      const key = (e: KeyboardEvent) => { if (this.choiceEl !== el) return removeEventListener('keydown', key); const n = +e.key - 1; if (!this.g.paused && n >= 0 && n < opts.length) pick(n); };
      opts.forEach((o, i) => { const b = h('button', '', `<kbd>${i + 1}</kbd>${esc(o)}`); b.onclick = () => pick(i); el.append(b); });
      el.append(h('p', '', opts.length > 1 ? `Press ${opts.map((_, i) => i + 1).join(opts.length > 2 ? ', ' : ' or ')}` : 'Press 1'));
      addEventListener('keydown', key);
      this.root.append(el);
      this.choiceEl = el;
      this.showHud();
    });
  }
  choiceEl: HTMLElement | null = null;
  clearChoice() { this.choiceEl?.remove(); this.choiceEl = null; this.showHud(); }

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

  /** The hub's history on the tablet. `need` keeps it open until a marked entry has been seen. */
  log(days: LogDay[], o: { count: number; first: string; sync: number; syncText: string; hot?: string; need?: boolean }): Promise<void> {
    return new Promise((res) => {
      this.modal();
      const el = h('div', 'screen tab');
      el.innerHTML = `<div class="slab"><aside><h4>Sidenote Home</h4><div class="sp"><b>Speaker 1 (You)</b><small>First heard Dec 9</small></div><div class="sp hot"><b>${esc(o.hot ?? 'Speaker 2')}</b><small>Heard ${o.count} times<br>First heard ${esc(o.first)}</small></div><div class="sp"><b>Dale</b><small>First heard Dec 11</small></div><div class="sync"><i><b style="width:${o.sync}%"></b></i>${esc(o.syncText)}</div></aside><div class="log" tabindex="0" autofocus>${days
        .map((d) => `<div class="day">${esc(d.name)}</div>` + d.entries.map((e) => `<div class="e ${e.lo ? 'lo' : ''} ${e.key ? 'key' : ''}"><time>${e.t}</time><span>${e.who ? `<b>${esc(e.who)}</b>` : ''}${esc(e.text)}</span></div>`).join(''))
        .join('')}</div></div><div class="hint">${o.need ? 'Read down to the end: mouse wheel, or hold S' : 'Press E to put it down'}</div>`;
      const log = el.querySelector('.log') as HTMLElement, hint = el.querySelector('.hint')!;
      const t0 = performance.now();
      let ok = !o.need;
      const check = () => { if (!ok && log.scrollTop + log.clientHeight > log.scrollHeight - 30) { ok = true; hint.textContent = 'That is all of it. Press E to put it down'; } };
      log.addEventListener('scroll', check);
      setTimeout(check, 600);
      const out = (e: KeyboardEvent | MouseEvent) => {
        if (e instanceof KeyboardEvent && e.code === 'KeyS') log.scrollBy(0, 90);
        if (e instanceof KeyboardEvent && e.code === 'KeyW') log.scrollBy(0, -90);
        if (!ok || performance.now() - t0 < 500 || (e instanceof KeyboardEvent && !['KeyE', 'Escape', 'Enter'].includes(e.code))) return;
        if (e instanceof MouseEvent && (e.target as HTMLElement).closest('.slab')) return;
        el.removeEventListener('click', out); removeEventListener('keydown', out);
        this.close(el); this.unmodal(); res();
      };
      el.addEventListener('click', out); addEventListener('keydown', out);
      this.open(el);
    });
  }

  /** Text thread with Marcus. Returns the index of the reply chosen, or -1 when it is read-only. */
  phone(who: string, sub: string, msgs: { me?: boolean; text: string }[], opts: string[]): Promise<number> {
    return new Promise((res) => {
      this.modal();
      const el = h('div', 'screen phone', `<div class="hand"><header>${esc(who)}<small>${esc(sub)}</small></header><div class="msgs">${msgs.map((m) => `<div class="m ${m.me ? 'me' : ''}">${esc(m.text)}</div>`).join('')}</div><div class="opts"></div></div>`);
      const box = el.querySelector('.opts')!;
      const end = (i: number) => { removeEventListener('keydown', key); this.close(el); this.unmodal(); res(i); };
      const key = (e: KeyboardEvent) => { const n = +e.key - 1; if (n >= 0 && n < opts.length) end(n); };
      addEventListener('keydown', key);
      (opts.length ? opts : ['Put the phone away']).forEach((o, i) => { const b = h('button', '', esc(o)); b.onclick = () => end(opts.length ? i : -1); box.append(b); });
      this.open(el);
    });
  }

  /** Full-screen running transcript for the final recording. */
  transcript() {
    const el = h('div', 'transcript', '<div></div>'), box = el.firstElementChild!;
    this.root.append(el);
    return {
      line: (who: string, text: string) => {
        box.querySelectorAll('p').forEach((p) => p.classList.add('old'));
        const p = h('p', '', `<b>${esc(who)}</b>${esc(text)}`);
        box.append(p);
        while (box.children.length > 4) box.firstElementChild!.remove();
        requestAnimationFrame(() => p.classList.add('v'));
      },
      done: () => { el.style.transition = 'opacity 1.5s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 1600); },
    };
  }

  credits(): Promise<void> {
    return new Promise((res) => {
      this.modal();
      const el = h('div', 'screen credits', `<div class="roll"><h1>inaudible</h1>
        <h4>Holly Kucera</h4><p>who picked up</p><h4>Denise Rezek</h4><p>who called</p><h4>Dale Rezek, Marcus Ibarra, Steph Kucera, Walter and Marjorie Dietz</h4><p>who kept looking</p><h4>Cody Brandt</h4><p>who said it back</p>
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
