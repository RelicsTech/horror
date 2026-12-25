import * as THREE from 'three';

/**
 * Two systems that must never be confused:
 *
 *  Captions   what the glasses print. An object in the world: anchored to where the sound is,
 *             wrong when the glasses are wrong, gone when they are off. This is gameplay.
 *  Subtitles  ordinary text for Erin's own voice and for what she notices.
 */
export type SoundSource = THREE.Object3D | THREE.Vector3 | null;

interface Cap {
  /** height of the box in pixels */
  h: number;
  w: number;
  el: HTMLElement;
  body: HTMLElement;
  arrow: HTMLElement;
  at: SoundSource;
  words: { t: number; el: HTMLElement }[];
  born: number;
  until: number;
  x: number;
  y: number;
  key: string;
}

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

/** people and things that speak are labelled just above, not across the face */
const LIFT = new THREE.Vector3(0, 0.2, 0);

export class Captions {
  readonly root = document.createElement('div');
  private list: Cap[] = [];
  /** glasses are on Erin's face */
  worn = false;
  size = 1;
  background = true;
  private v = new THREE.Vector3();
  private t = 0;

  constructor(parent: HTMLElement) {
    this.root.className = 'caps';
    parent.append(this.root);
  }

  setWorn(on: boolean) {
    this.worn = on;
    this.root.classList.toggle('on', on);
  }

  /** Speech. `who` null prints no label. Times are word starts in seconds. */
  speech(who: string | null, text: string, at: SoundSource, dur: number, starts?: number[], linger = 1.6) {
    const ws = text.split(' ');
    const total = ws.reduce((n, w) => n + w.length + 2, 0);
    let acc = 0;
    const words = ws.map((w, i) => {
      const t = starts && starts.length === ws.length ? starts[i] : (acc / total) * dur * 0.94;
      acc += w.length + 2;
      return { w, t };
    });
    return this.add(who, words, at, dur + linger, 'say');
  }

  /** Sound tag such as [kettle boiling]. Re-issuing the same tag refreshes it instead of stacking. */
  tag(text: string, at: SoundSource, dur = 2.4, key = text) {
    const old = this.list.find((c) => c.key === key);
    if (old) {
      old.until = this.t + dur;
      old.at = at;
      if (old.body.textContent !== `[${text}]`) old.body.textContent = `[${text}]`;
      return old;
    }
    return this.add(null, [{ w: `[${text}]`, t: 0 }], at, dur, 'tag', key);
  }

  private add(who: string | null, words: { w: string; t: number }[], at: SoundSource, life: number, cls: string, key = '') {
    const el = document.createElement('div');
    el.className = `cap ${cls}`;
    el.innerHTML = `<i class="arr"></i>${who ? `<b>${esc(who)}</b>` : ''}<span></span>`;
    const body = el.querySelector('span')!;
    const ws = words.map(({ w, t }) => {
      const s = document.createElement('span');
      s.textContent = w + ' ';
      s.className = 'w';
      body.append(s);
      return { t, el: s };
    });
    el.style.transform = 'translate(-9999px,0)';
    this.root.append(el);
    const c: Cap = { h: el.offsetHeight || 60, w: el.offsetWidth || 200, el, body, arrow: el.querySelector('.arr')!, at, words: ws, born: this.t, until: this.t + life, x: NaN, y: NaN, key };
    this.list.push(c);
    return c;
  }

  clear() {
    for (const c of this.list) c.el.remove();
    this.list = [];
  }

  relabel(from: string, to: string) {
    for (const c of this.list) {
      const b = c.el.querySelector('b');
      if (b?.textContent === from) b.textContent = to;
    }
  }

  /** Text currently shown, used by tests and by the screen-reader mirror. */
  get text() {
    return this.list.map((c) => c.el.textContent ?? '');
  }

  /** The task line, top left. No caption is ever drawn over it. */
  avoid: HTMLElement | null = null;
  private taken = { r: 0, b: 0, t: -1 };
  /** highest a caption's foot may stand at this x */
  private ceiling(c: Cap, x: number) {
    return x - c.w / 2 < this.taken.r ? this.taken.b + c.h : c.h + 14;
  }

  update(dt: number, cam: THREE.PerspectiveCamera, w: number, h: number) {
    this.t += dt;
    if (this.avoid && this.t - this.taken.t > 0.2) {
      const on = this.avoid.classList.contains('on') && this.list.length > 0, q = on ? this.avoid.getBoundingClientRect() : null;
      this.taken = { r: q ? q.right + 12 : 0, b: q ? q.bottom + 10 : 0, t: this.t };
    }
    const keep: Cap[] = [];
    let edgeRow = 0;
    const low = h * 0.74; // subtitles have the rest
    for (const c of this.list) {
      const age = this.t - c.born;
      if (this.t > c.until + 0.5) {
        c.el.remove();
        continue;
      }
      keep.push(c);
      c.el.classList.toggle('out', this.t > c.until);
      for (const x of c.words) if (age >= x.t) x.el.classList.add('v');
      let x = w / 2, y = h * 0.74, off = 0;
      if (c.at) {
        const p = c.at instanceof THREE.Vector3 ? this.v.copy(c.at) : c.at.getWorldPosition(this.v).add(LIFT);
        p.applyMatrix4(cam.matrixWorldInverse);
        const behind = p.z > -0.05;
        const ang = Math.atan2(p.x, -p.z);
        p.applyMatrix4(cam.projectionMatrix);
        const mx = c.w / 2 + 38;
        x = ((p.x + 1) / 2) * w;
        y = ((1 - p.y) / 2) * h - 26; // the box stands on its source instead of covering a face
        if (behind || p.x < -1.02 || p.x > 1.02) {
          off = ang < 0 ? -1 : 1;
          x = off < 0 ? mx : w - mx;
          y = h * 0.55 + edgeRow++ * 64;
          if (behind) off *= 2;
        }
        x = THREE.MathUtils.clamp(x, mx, w - mx);
        const top = this.ceiling(c, x);
        y = THREE.MathUtils.clamp(y, top, Math.max(top, low));
      }
      const k = isNaN(c.x) ? 1 : 1 - Math.exp(-dt * 11);
      c.x = isNaN(c.x) ? x : c.x + (x - c.x) * k;
      c.y = isNaN(c.y) ? y : c.y + (y - c.y) * k;
      const a = Math.abs(off) === 2 ? (off < 0 ? '↙' : '↘') : off < 0 ? '←' : off > 0 ? '→' : '';
      if (c.arrow.textContent !== a) c.arrow.textContent = a;
      c.el.classList.toggle('r', off > 0);
    }
    this.list = keep;
    // push overlapping captions apart, newest wins its spot
    for (let i = keep.length - 1; i > 0; i--)
      for (let j = i - 1; j >= 0; j--) {
        const a = keep[i], b = keep[j];
        if (Math.abs(a.x - b.x) > (a.w + b.w) / 2 + 8 || a.y <= b.y - b.h - 4 || b.y <= a.y - a.h - 4) continue;
        if (a.y - a.h - 6 > this.ceiling(b, b.x)) b.y = a.y - a.h - 6;
        else if (a.y + b.h + 6 < low) b.y = a.y + b.h + 6;
        else { b.until = Math.min(b.until, this.t - 0.5); b.el.style.opacity = '0'; } // no room for both: the older one has been read
      }
    for (const c of keep) c.el.style.transform = `translate(-50%,-100%) translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px)`;
  }
}

export class Subtitles {
  readonly root = document.createElement('div');
  enabled = true;
  private cur: { el: HTMLElement; timer: number } | null = null;
  constructor(parent: HTMLElement) {
    this.root.className = 'subs';
    this.root.setAttribute('aria-live', 'polite');
    parent.append(this.root);
  }
  show(text: string, dur: number, who = '', cls = '') {
    this.hide();
    if (!this.enabled) return;
    const el = document.createElement('p');
    el.className = cls;
    el.innerHTML = (who ? `<b>${esc(who)}</b> ` : '') + esc(text);
    this.root.append(el);
    requestAnimationFrame(() => el.classList.add('v'));
    this.cur = { el, timer: window.setTimeout(() => this.hide(), dur * 1000 + 500) };
  }
  hide() {
    if (!this.cur) return;
    clearTimeout(this.cur.timer);
    const e = this.cur.el;
    e.classList.remove('v');
    setTimeout(() => e.remove(), 250);
    this.cur = null;
  }
}
